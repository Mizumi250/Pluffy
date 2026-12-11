// Builds the py terminal UI fixtures with the real toolchain and uses them the way a person does: typing into a
// pseudo-terminal, then checking what ended up on disk and how the program exited.
// Skipped, with the reason, when Python 3.10 or newer, the venv module, the package index or a pseudo-terminal is not available.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { runInPty, ptyAvailable, KEY } from '../common/pty.js'
import { verifyCli, verifyTui } from '../common/verify.js'
import { generatePy } from './generator.js'
import { installAndBuildPy, testPy } from './build.js'
import { checkPyImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-py-tui-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const built = new Map()
async function fixture(name) {
  if (!built.has(name)) {
    built.set(name, (async () => {
      const read = await readTatemono(name)
      assert.equal(read.valid, true, read.errors.join('\n'))
      const model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
      const out = path.join(tmp, name)
      const result = generatePy(model, out)
      const steps = await installAndBuildPy(out)
      const bad = steps.find(s => s.status !== 'PASS')
      if (bad && bad.status === 'UNVERIFIED') return { skip: `${bad.name}: ${bad.detail}` }
      assert.equal(bad, undefined, JSON.stringify(bad))
      const can = await ptyAvailable()
      return { model, out, result, skip: can.ok ? null : can.reason }
    })())
  }
  return built.get(name)
}

const envName = f => `${f.model.project.binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_DATA_DIR`
function session(f, steps, { args = [], env = {}, cols = 100, rows = 28 } = {}) {
  const dir = fs.mkdtempSync(path.join(tmp, 'run-'))
  const data = path.join(dir, 'data')
  return runInPty({ cmd: f.result.launch.cmd, args: [...f.result.launch.prefix, ...args], cwd: dir, env: { TERM: 'xterm-256color', [envName(f)]: data, ...env }, cols, rows, timeout: 30, steps })
    .then(r => ({ ...r, data }))
}
const records = file => fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l))

for (const name of ['term-py-notes', 'term-py-shelf', 'term-py-hybrid']) {
  test(`py tui: ${name} passes every check the verifier makes`, async t => {
    const f = await fixture(name)
    if (f.skip) return t.skip(f.skip)
    const steps = [...await verifyCli(f.model, f.result.launch), ...await verifyTui(f.model, f.result.launch)]
    const failed = steps.filter(s => s.status === 'FAIL')
    assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
    assert.ok(steps.some(s => /first screen appears/.test(s.name) && s.status === 'PASS'))
  })
}

test('py tui: a new record typed into the form is saved, and the program then quits cleanly', async t => {
  const f = await fixture('term-py-notes')
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Notes', delay: 0.8, send: ']' },              // the second screen has the form
    { expect: 'Edit notes', delay: 0.4, send: 'n' },
    { expect: 'New record', delay: 0.4, send: 'Buy milk' },
    { delay: 0.4, send: '\t\t\turgent, home' },                // title, body, pinned, then tags
    { delay: 0.4, send: '\u0013' },                            // ctrl+s
    { expect: 'added', delay: 0.4, send: 'q' },
  ])
  assert.equal(r.exitCode, 0, r.text)
  const saved = records(path.join(r.data, 'notes.jsonl')).find(x => x.title === 'Buy milk')
  assert.ok(saved, 'the record is on disk')
  assert.deepEqual(saved.tags, ['urgent', 'home'])
  assert.equal(saved.pinned, false)
})

test('py tui: a form that fails validation says why, and saves nothing', async t => {
  const f = await fixture('term-py-notes')
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Notes', delay: 0.8, send: ']' },
    { expect: 'Edit notes', delay: 0.4, send: 'n' },
    { expect: 'New record', delay: 0.4, send: '\u0013' },     // save with the required title empty
    { expect: 'title is required', delay: 0.4, send: '\u001b' }, // esc leaves the form
    { expect: 'q quit', delay: 0.4, send: 'q' },                 // wait for the key hints to come back: esc followed at once by a key is read as alt+key
  ])
  assert.equal(r.exitCode, 0, r.text)
  assert.equal(records(path.join(r.data, 'notes.jsonl')).length, 2, 'only the two seed records exist')
})

test('py tui: an existing record is edited in place', async t => {
  const f = await fixture('term-py-notes')
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Notes', delay: 0.8, send: ']' },
    { expect: 'Edit notes', delay: 0.4, send: 'e' },
    { expect: 'Edit record', delay: 0.4, send: ' (edited)' },  // appended to the title, the first field
    { delay: 0.4, send: '\u0013' },
    { expect: 'saved', delay: 0.4, send: 'q' },
  ])
  assert.equal(r.exitCode, 0, r.text)
  const all = records(path.join(r.data, 'notes.jsonl'))
  assert.equal(all.length, 2)
  assert.ok(all.some(x => x.title === 'Another note (edited)'))
})

test('py tui: deleting asks first, any key but y cancels, y deletes (soft delete keeps the line)', async t => {
  const f = await fixture('term-py-notes')
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Notes', delay: 0.8, send: ']' },
    { expect: 'Edit notes', delay: 0.4, send: 'd' },
    { expect: 'Delete this notes record', delay: 0.3, send: 'n' },   // cancels
    { delay: 0.4, send: 'd' },
    { expect: 'Delete this notes record', delay: 0.3, send: 'y' },
    { expect: 'deleted', delay: 0.4, send: 'q' },
  ])
  assert.equal(r.exitCode, 0, r.text)
  const all = records(path.join(r.data, 'notes.jsonl'))
  assert.equal(all.length, 2, 'soft delete keeps both lines')
  assert.equal(all.filter(x => x.deleted).length, 1)
  assert.equal(all.find(x => x.deleted).title, 'Another note')
})

test('py tui: search narrows the list as you type, and escape clears it', async t => {
  const f = await fixture('term-py-notes')
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Notes', delay: 0.8, send: ']' },
    { expect: 'Edit notes', delay: 0.4, send: '/' },
    { expect: 'enter keeps the filter', delay: 0.3, send: 'zzz' },
    { expect: 'nothing here yet', delay: 0.4, send: '\u001b' },
    { expect: 'q quit', delay: 0.4, send: 'q' },                 // the hints come back once esc has cleared the filter
  ])
  assert.equal(r.exitCode, 0, r.text)
})

test('py tui: ? shows the keys and any key goes back; the second screen is reached with ] and left with [', async t => {
  const f = await fixture('term-py-notes')
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Notes', delay: 0.8, send: '?' },
    { expect: 'press any key to go back', delay: 0.3, send: 'x' },
    { delay: 0.4, send: ']' },
    { expect: 'Edit notes', delay: 0.3, send: '[' },
    { delay: 0.4, send: 'q' },
  ])
  assert.equal(r.exitCode, 0, r.text)
})

test('py tui: it works with colors turned off, and Ctrl+C quits the shelf', async t => {
  const f = await fixture('term-py-shelf')
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [{ expect: 'Shelf|shelf|books', delay: 0.8, send: KEY.ctrlC }], { env: { NO_COLOR: '1' } })
  assert.equal(r.exitCode, 0, r.text)
  assert.doesNotMatch(r.text, /Traceback|Error/)
})

test('py tui: the hybrid program runs commands, opens the UI with --tui, and shows the data with no terminal', async t => {
  const f = await fixture('term-py-hybrid')
  if (f.skip) return t.skip(f.skip)
  const dir = fs.mkdtempSync(path.join(tmp, 'hyb-'))
  const env = { ...process.env, NO_COLOR: '1', [envName(f)]: path.join(dir, 'data') }
  const exec = args => run(f.result.launch.cmd, [...f.result.launch.prefix, ...args], { cwd: dir, env })
  assert.equal((await exec(['add', 'Dune', '--author', 'Herbert'])).stdout, 'added 1\n')
  assert.match((await exec(['list'])).stdout, /1\s+Dune\s+Herbert/)
  const plain = await exec([])                                    // no terminal: the data, not a hang
  assert.equal(plain.code, 0)
  assert.match(plain.stdout, /Dune\s+Herbert/)
  const flagged = await exec(['--tui'])
  assert.equal(flagged.code, 0)
  assert.match(flagged.stdout, /Dune\s+Herbert/)
  const r = await session(f, [{ expect: 'Shelf', delay: 0.8, send: 'q' }], { args: ['--tui'], env: { [envName(f)]: path.join(dir, 'data') } })
  assert.equal(r.exitCode, 0, r.text)
})

test('py tui: the generated pytest suite passes and nothing imports outside the project', async t => {
  const f = await fixture('term-py-notes')
  if (f.skip) return t.skip(f.skip)
  assert.equal((await testPy(f.out)).status, 'PASS')
  assert.deepEqual(checkPyImports(f.out, { packageName: f.result.package, declared: f.result.declared }), [])
})
