// Builds py fixtures with the real toolchain, makes their release files, and uses the archive the way a person would:
// extract it and run it with nothing but the system Python. Skipped, with the reason, when Python 3.10 or newer,
// the venv module or the package index is not available.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { list } from 'tar'
import { unzipSync } from 'fflate'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { extractTo, listTree } from '../ts/export.js'
import { generatePy } from './generator.js'
import { installAndBuildPy, findPython } from './build.js'
import { exportPy, verifyExportsPy } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-py-export-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const built = new Map()
async function fixture(name) {
  if (!built.has(name)) {
    built.set(name, (async () => {
      const read = await readTatemono(name)
      assert.equal(read.valid, true, read.errors.join('\n'))
      const model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
      const out = path.join(tmp, name)
      generatePy(model, out)
      const steps = await installAndBuildPy(out)
      const bad = steps.find(s => s.status !== 'PASS')
      if (bad && bad.status === 'UNVERIFIED') return { skip: `${bad.name}: ${bad.detail}` }
      assert.equal(bad, undefined, JSON.stringify(bad))
      const system = await findPython()
      return { model, out, system, skip: system && !system.tooOld ? null : 'no usable system Python' }
    })())
  }
  return built.get(name)
}

const failures = steps => steps.filter(s => s.status === 'FAIL')
const names = async file => { const out = []; await list({ file, onReadEntry: e => out.push(e.path) }); return out }

test('py export: source, archive and pip are made, listed in SHA256SUMS, and pass every check', async t => {
  const f = await fixture('term-py-features')
  if (f.skip) return t.skip(f.skip)
  const result = await exportPy(f.model, f.out, { formats: ['source', 'archive', 'pip'], outDir: path.join(tmp, 'rel-all') })
  assert.deepEqual(result.artifacts.map(a => a.name).sort(), ['pyfeatures-2.1.0-py.tar.gz', 'pyfeatures-2.1.0-py3-none-any.whl', 'pyfeatures-2.1.0-source.tar.gz', 'pyfeatures-2.1.0.tar.gz'])
  const steps = await verifyExportsPy(f.model, result, { projectDir: f.out })
  assert.deepEqual(failures(steps), [], JSON.stringify(failures(steps), null, 2))
  assert.ok(steps.filter(s => s.status === 'PASS').length >= 18)
})

test('py export: the archive runs with only the system Python, from a path with spaces, and carries nothing it should not', async t => {
  const f = await fixture('term-py-features')
  if (f.skip) return t.skip(f.skip)
  const result = await exportPy(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-archive') })
  const archive = result.artifacts[0].file
  const all = await names(archive)
  assert.ok(all.every(n => n.startsWith('pyfeatures-2.1.0/')), 'everything is under one folder')
  assert.ok(all.includes('pyfeatures-2.1.0/bin/pyfeatures') && all.includes('pyfeatures-2.1.0/lib/click/__init__.py') && all.includes('pyfeatures-2.1.0/lib/pyfeatures/cli.py'))
  assert.equal(all.some(n => /pytest|_pytest|pluggy|\.venv|__pycache__|\.pyc$|\/lib\/bin\//.test(n)), false)
  const files = all.filter(n => !n.endsWith('/'))
  assert.deepEqual(files, [...files].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)), 'the files are in sorted order, so the archive repeats')
  // extract into a folder with a space in its name and run it
  const dir = path.join(tmp, 'a folder with spaces')
  fs.mkdirSync(dir, { recursive: true })
  const { extract } = await import('tar')
  await extract({ file: archive, cwd: dir })
  const launcher = path.join(dir, 'pyfeatures-2.1.0', 'bin', 'pyfeatures')
  assert.equal(fs.statSync(launcher).mode & 0o777, 0o755)
  const env = { ...process.env, NO_COLOR: '1', PYTHONNOUSERSITE: '1', PYTHON: f.system.cmd }
  const greet = await run('sh', [launcher, 'greet', 'Ada', '-n', '2'], { cwd: dir, env })
  assert.equal(greet.code, 0, greet.stderr)
  assert.match(greet.stdout, /^hello, Ada\nhello, Ada\n/)
  const failing = await run('sh', [launcher, 'fail', '--code', '7'], { cwd: dir, env })
  assert.equal(failing.code, 7)                               // the exit code survives the launcher
  const piped = await run('sh', [launcher, 'upper'], { cwd: dir, env, input: 'abc\n' })
  assert.equal(piped.stdout, 'ABC\n')                         // standard input does too
})

test('py export: a program with YAML config carries PyYAML and reads its config from the archive alone', async t => {
  const f = await fixture('term-py-data')
  if (f.skip) return t.skip(f.skip)
  const result = await exportPy(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-data') })
  const dir = await extractTo(result.artifacts[0].file)
  try {
    const root = path.join(dir, 'pytasks-1.0.0')
    assert.ok(fs.existsSync(path.join(root, 'lib', 'yaml', '__init__.py')), 'PyYAML is inside')
    const cfg = path.join(dir, 'cfg')
    fs.mkdirSync(cfg)
    fs.writeFileSync(path.join(cfg, 'tasks.yaml'), 'limit: 3\ngreeting: hi\n')
    const env = { ...process.env, NO_COLOR: '1', PYTHONNOUSERSITE: '1', PYTHON: f.system.cmd, PYTASKS_CONFIG_DIR: cfg, PYTASKS_DATA_DIR: path.join(dir, 'data') }
    const r = await run('sh', [path.join(root, 'bin', 'pytasks'), 'settings'], { cwd: dir, env })
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(JSON.parse(r.stdout), { limit: 3, greeting: 'hi' })
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('py export: a terminal UI opens from its archive, and the checks the build made pass again there', async t => {
  const f = await fixture('term-py-shelf')
  if (f.skip) return t.skip(f.skip)
  const result = await exportPy(f.model, f.out, { formats: ['archive', 'pip'], outDir: path.join(tmp, 'rel-shelf') })
  const steps = await verifyExportsPy(f.model, result, { projectDir: f.out })
  assert.deepEqual(failures(steps), [], JSON.stringify(failures(steps), null, 2))
  assert.ok(steps.some(s => s.name === 'archive: the first screen appears and "q" quits' && s.status === 'PASS'))
  assert.ok(steps.some(s => s.name === 'archive: it uses the alternate screen and puts the terminal back' && s.status === 'PASS'))
})

test('py export: a windows platform adds a zip with a .cmd launcher and the same packages', async t => {
  const f = await fixture('term-py-features')
  if (f.skip) return t.skip(f.skip)
  const model = structuredClone(f.model)
  model.export = { ...(model.export ?? { formats: [], completions: [], manPage: false, embedVersion: true }), platforms: ['linux-x64', 'windows-x64'] }
  const result = await exportPy(model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-win') })
  assert.deepEqual(result.artifacts.map(a => a.name).sort(), ['pyfeatures-2.1.0-py.tar.gz', 'pyfeatures-2.1.0-py.zip'])
  const entries = unzipSync(new Uint8Array(fs.readFileSync(result.artifacts.find(a => a.name.endsWith('.zip')).file)))
  assert.ok('pyfeatures-2.1.0/bin/pyfeatures.cmd' in entries && 'pyfeatures-2.1.0/lib/click/__init__.py' in entries)
  assert.match(Buffer.from(entries['pyfeatures-2.1.0/bin/pyfeatures.cmd']).toString(), /python -m pyfeatures %\*/)
  assert.deepEqual(failures(await verifyExportsPy(model, result, { projectDir: f.out })), [])
})

test('py export: formats that are not python ones are skipped with a warning, and a stray folder is never overwritten', async t => {
  const f = await fixture('term-py-features')
  if (f.skip) return t.skip(f.skip)
  const result = await exportPy(f.model, f.out, { formats: ['source', 'npm_bin', 'single_binary'], outDir: path.join(tmp, 'rel-skip') })
  assert.deepEqual(result.artifacts.map(a => a.name), ['pyfeatures-2.1.0-source.tar.gz'])
  assert.ok(result.warnings.some(w => /npm_bin needs a different runtime than py/.test(w)))
  assert.ok(result.warnings.some(w => /single_binary is not generated for Python yet/.test(w)))
  const stray = path.join(tmp, 'stray')
  fs.mkdirSync(stray)
  fs.writeFileSync(path.join(stray, 'notes.txt'), 'mine')
  await assert.rejects(() => exportPy(f.model, f.out, { formats: ['source'], outDir: stray }), /not empty and was not created by this exporter/)
  assert.equal(fs.readFileSync(path.join(stray, 'notes.txt'), 'utf8'), 'mine')
})

test('py export: releasing again replaces the old files, and SOURCE_DATE_EPOCH sets the dates inside', async t => {
  const f = await fixture('term-py-features')
  if (f.skip) return t.skip(f.skip)
  const out = path.join(tmp, 'rel-again')
  const env = { ...process.env, SOURCE_DATE_EPOCH: '1700000000' }
  const first = await exportPy(f.model, f.out, { formats: ['source', 'archive'], outDir: out, env })
  const second = await exportPy(f.model, f.out, { formats: ['source', 'archive'], outDir: out, env })
  assert.deepEqual(first.artifacts.map(a => a.sha256), second.artifacts.map(a => a.sha256))
  assert.deepEqual(fs.readdirSync(out).sort(), ['.pluffy-terminal-release.json', 'SHA256SUMS', 'pyfeatures-2.1.0-py.tar.gz', 'pyfeatures-2.1.0-source.tar.gz'])
  const times = new Set()
  await list({ file: first.artifacts.find(a => a.name.endsWith('-source.tar.gz')).file, onReadEntry: e => times.add(e.mtime.getTime()) })
  assert.deepEqual([...times], [1700000000 * 1000])
})

test('py export: a program that was never built is refused with a clear message', async t => {
  const f = await fixture('term-py-features')
  if (f.skip) return t.skip(f.skip)
  const empty = path.join(tmp, 'never-built')
  fs.mkdirSync(empty)
  await assert.rejects(() => exportPy(f.model, empty, { formats: ['source'] }), /the program is not built yet: there is no \.venv/)
})
