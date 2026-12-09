import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateTs, checkSupported } from './generator.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const made = []
let counter = 0
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-scaffold-'))

after(() => {
  for (const name of made) fs.rmSync(path.join(ROOT, 'tatemonos', name), { recursive: true, force: true })
  fs.rmSync(tmp, { recursive: true, force: true })
})

function scaffold(template) {
  const name = `zz-scaffold-${template}-${process.pid}-${counter++}`
  const target = path.join(ROOT, 'tatemonos', name)
  if (fs.existsSync(target)) throw new Error(`Refusing to overwrite existing test fixture: ${target}`)
  made.push(name)
  execFileSync(process.execPath, [path.join(ROOT, 'mizumi.js'), 'new', name, `--template=${template}`], { cwd: ROOT, stdio: 'pipe' })
  return name
}

for (const [template, mode] of [['cli', 'cli'], ['tui', 'tui'], ['records', 'tui'], ['game', 'tui']]) {
  test(`the ${template} starter parses, passes generator checks and generates`, async () => {
    const name = scaffold(template)
    const read = await readTatemono(name)
    assert.equal(read.valid, true, read.errors.join('\n'))
    const model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
    assert.equal(model.project.mode, mode)
    const { errors } = checkSupported(model)
    assert.deepEqual(errors, [])
    const out = path.join(tmp, template)
    const result = generateTs(model, out)
    assert.ok(result.files.includes('package.json'))
  })
}

test('the game starter draws a frame and binds direction keys', () => {
  const name = scaffold('game')
  const source = fs.readFileSync(path.join(ROOT, 'tatemonos', name, 'core.tsx'), 'utf8')
  assert.match(source, /frame\.put\(/)
  assert.match(source, /left: \[left, a\]/)
})

test('a terminal screen cannot be added without its required data block', () => {
  const name = scaffold('cli')
  let output = ''
  try {
    output = execFileSync(process.execPath, [path.join(ROOT, 'mizumi.js'), 'block', name, 'term:screen'], { cwd: ROOT, stdio: 'pipe' }).toString()
  } catch (error) {
    output = String(error.stdout) + String(error.stderr)
  }
  assert.match(output, /Add @arkzen:term:data first/)
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'tatemonos', name, 'core.tsx'), 'utf8'), /term:screen/)
})
