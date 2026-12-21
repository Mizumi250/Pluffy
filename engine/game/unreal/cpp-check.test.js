import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { generateUnrealProject } from './generator.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(HERE, '..', '..', '..')
const hasCompiler = (() => { try { return spawnSync('g++', ['--version'], { encoding: 'utf8' }).status === 0 } catch { return false } })()

const chunk = (id, body, { pad = true } = {}) => {
  const size = Buffer.alloc(4); size.writeUInt32LE(body.length)
  return Buffer.concat([Buffer.from(id), size, body, pad && body.length % 2 === 1 ? Buffer.from([0]) : Buffer.alloc(0)])
}
const fmt = ({ format = 1, channels = 1, rate = 8000, bits = 16, extra = 0 } = {}) => {
  const body = Buffer.alloc(16 + extra)
  body.writeUInt16LE(format, 0); body.writeUInt16LE(channels, 2); body.writeUInt32LE(rate, 4)
  body.writeUInt32LE(rate * channels * bits / 8, 8); body.writeUInt16LE(channels * bits / 8, 12); body.writeUInt16LE(bits, 14)
  return chunk('fmt ', body)
}
const wav = (...chunks) => { const body = Buffer.concat([Buffer.from('WAVE'), ...chunks]); const size = Buffer.alloc(4); size.writeUInt32LE(body.length); return Buffer.concat([Buffer.from('RIFF'), size, body]) }
const data = bytes => chunk('data', Buffer.from(bytes))

// name -> [file contents, expected output of the parser]
const CASES = {
  mono: [wav(fmt(), data([7, 0, 2, 0])), 'ok channels=1 rate=8000 bytes=4 first=7'],
  stereo: [wav(fmt({ channels: 2, rate: 44100 }), data([1, 0, 2, 0, 3, 0, 4, 0])), 'ok channels=2 rate=44100 bytes=8 first=1'],
  extra_chunk_before_data: [wav(fmt(), chunk('LIST', Buffer.from('INFOx')), data([9, 0])), 'ok channels=1 rate=8000 bytes=2 first=9'],
  extended_fmt: [wav(fmt({ extra: 2 }), data([5, 0, 6, 0])), 'ok channels=1 rate=8000 bytes=4 first=5'],
  data_longer_than_file: [(() => { const file = wav(fmt(), data([3, 0, 4, 0])); file.writeUInt32LE(100, file.indexOf('data') + 4); return file })(), 'ok channels=1 rate=8000 bytes=4 first=3'],
  eight_bit: [wav(fmt({ bits: 8 }), data([1, 2])), 'fail'],
  float_format: [wav(fmt({ format: 3, bits: 32 }), data([0, 0, 0, 0])), 'fail'],
  adpcm_format: [wav(fmt({ format: 2 }), data([0, 0])), 'fail'],
  three_channels: [wav(fmt({ channels: 3 }), data([0, 0, 0, 0, 0, 0])), 'fail'],
  no_data: [wav(fmt()), 'fail'],
  data_before_format: [wav(data([1, 0]), fmt()), 'fail'],
  empty_data: [wav(fmt(), data([])), 'fail'],
  huge_chunk_size: [(() => { const file = wav(fmt(), chunk('JUNK', Buffer.from([1, 2, 3, 4])), data([1, 0])); file.writeUInt32LE(0xfffffff0, file.indexOf('JUNK') + 4); return file })(), 'fail'],
  truncated_fmt: [wav(fmt()).subarray(0, 26), 'fail'],
  not_riff: [Buffer.from('this is definitely not a wav file'), 'fail'],
  too_short: [Buffer.from('RIFF'), 'fail'],
  empty_file: [Buffer.alloc(0), 'fail'],
}

test('the generated Unreal .wav parser reads real files and rejects bad ones without crashing', { skip: !hasCompiler && 'needs g++', timeout: 120000 }, () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluff-cpp-'))
  try {
    const tatemonoDir = path.join(temp, 'unreal-scene-starter')
    fs.mkdirSync(tatemonoDir)
    fs.copyFileSync(path.join(ROOT_DIR, 'tatemonos', 'unreal-scene-starter', 'core.tsx'), path.join(tatemonoDir, 'core.tsx'))
    const outputDir = path.join(temp, 'project')
    generateUnrealProject({ tatemonoPath: path.join(tatemonoDir, 'core.tsx'), outputDir })
    const source = fs.readFileSync(path.join(outputDir, 'Source', 'UnrealSceneStarter', 'PluffComponents.cpp'), 'utf8')

    // The parser lives in an anonymous namespace; take exactly that text from the generated file.
    const start = source.indexOf('namespace\n{\n    bool ReadLittle16')
    const end = source.indexOf('void UPluffGameSubsystem::LoadManifest()')
    assert.ok(start >= 0 && end > start, 'the .wav parser was not found in the generated PluffComponents.cpp')
    fs.writeFileSync(path.join(temp, 'wav_extracted.inc'), source.slice(start, end))
    fs.copyFileSync(path.join(HERE, 'cpp-check', 'ue_shim.h'), path.join(temp, 'ue_shim.h'))
    fs.copyFileSync(path.join(HERE, 'cpp-check', 'wav_main.cpp'), path.join(temp, 'wav_main.cpp'))
    const compiled = spawnSync('g++', ['-std=c++17', '-Wall', '-Wextra', '-fsanitize=address,undefined', '-g', '-o', path.join(temp, 'wav_main'), path.join(temp, 'wav_main.cpp')], { encoding: 'utf8', cwd: temp })
    assert.equal(compiled.status, 0, `the generated parser does not compile:\n${compiled.stderr}`)

    for (const [name, [contents, expected]] of Object.entries(CASES)) {
      const file = path.join(temp, `${name}.wav`)
      fs.writeFileSync(file, contents)
      const ran = spawnSync(path.join(temp, 'wav_main'), [file], { encoding: 'utf8', timeout: 10000 })
      assert.equal(ran.status, 0, `${name}: the parser crashed or hung\n${ran.stdout}${ran.stderr}`)
      assert.equal(ran.stdout.trim(), expected, `${name}: wrong result`)
      assert.equal(ran.stderr.trim(), '', `${name}: the sanitizers reported a problem\n${ran.stderr}`)
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
})
