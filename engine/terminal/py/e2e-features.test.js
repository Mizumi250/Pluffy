// Builds the py prompts, data and scaffolder fixtures with the real toolchain and uses them the way a person would:
// typing answers into a pseudo-terminal, adding and finding records, layering settings, and writing files from templates.
// Skipped, with the reason, when Python 3.10 or newer, the venv module or the package index is not available.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { runInPty, ptyAvailable } from '../common/pty.js'
import { verifyCli, verifyPrompts } from '../common/verify.js'
import { generatePy } from './generator.js'
import { installAndBuildPy, testPy } from './build.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-py-features-'))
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
      return { model, out, result, skip: null }
    })())
  }
  return built.get(name)
}

function program(f, env = {}) {
  const dirs = fs.mkdtempSync(path.join(tmp, 'run-'))
  const prefix = f.model.project.binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')
  const baseEnv = { ...process.env, NO_COLOR: '1', [`${prefix}_DATA_DIR`]: path.join(dirs, 'data'), [`${prefix}_CONFIG_DIR`]: path.join(dirs, 'config'), ...env }
  return {
    dirs,
    exec: (args, extra = {}) => run(f.result.launch.cmd, [...f.result.launch.prefix, ...args], { cwd: dirs, env: { ...baseEnv, ...extra.env }, input: extra.input }),
  }
}

// ── prompts ──────────────────────────────────────────────

test('py prompts: the verifier passes (examples, no terminal, Ctrl+C exits 130)', async t => {
  const f = await fixture('term-py-prompts')
  if (f.skip) return t.skip(f.skip)
  const steps = [...await verifyCli(f.model, f.result.launch), ...await verifyPrompts(f.model, f.result.launch)]
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [], JSON.stringify(steps.filter(s => s.status === 'FAIL'), null, 2))
})

test('py prompts: a person can answer every kind of question, and a rejected answer is asked again', async t => {
  const f = await fixture('term-py-prompts')
  if (f.skip) return t.skip(f.skip)
  const can = await ptyAvailable()
  if (!can.ok) return t.skip(can.reason)
  const { dirs } = program(f)
  const r = await runInPty({
    cmd: f.result.launch.cmd, args: [...f.result.launch.prefix, 'survey'], cwd: dirs, env: { NO_COLOR: '1' }, timeout: 30,
    steps: [
      { expect: 'Your name', send: 'BAD\r' },                       // fails the pattern
      { expect: 'does not match', send: '' },
      { expect: 'Your name', send: 'ada\r' },                       // asked again
      { expect: 'A secret word', send: 'hunter2\r' },               // typed without being shown
      { expect: 'Your age', send: '\r' },                           // Enter takes the default, 30
      { expect: 'Do you agree', send: 'y\r' },
      { expect: 'Pick a color', send: '1\r' },                      // the first choice, red
      { expect: 'Why red', send: 'bored\r' },                       // only asked because the color is red
      { expect: 'Pick tags', send: '1,c\r' },                       // a number and a name
      { expect: 'Where to look', send: '\r' },
      { expect: 'Pick a language', send: 'py\r' },
    ],
  })
  assert.equal(r.exitCode, 0, r.text)
  assert.equal(r.text.includes('hunter2'), false, 'the password must not be echoed')
  const json = JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1))
  assert.deepEqual(json, { name: 'ada', secret: '***', age: 30, ok: true, color: 'red', extra: 'bored', tags: ['a', 'c'], where: '.', lang: 'py' })
})

test('py prompts: a step whose "when" is false is never asked', async t => {
  const f = await fixture('term-py-prompts')
  if (f.skip) return t.skip(f.skip)
  const { exec } = program(f)
  const r = await exec(['survey', '--name', 'ada', '--color', 'green'])
  assert.equal(r.code, 0, r.stderr)
  assert.equal('extra' in JSON.parse(r.stdout), false)
})

// ── data and config ──────────────────────────────────────

test('py data: add, list, find and update records, with validation and a stable id', async t => {
  const f = await fixture('term-py-data')
  if (f.skip) return t.skip(f.skip)
  const { exec, dirs } = program(f)
  assert.equal((await exec(['add', 'buy milk'])).stdout, 'added 1\n')
  assert.equal((await exec(['add', 'Call Ada'])).stdout, 'added 2\n')
  const empty = await exec(['add', ''])
  assert.equal(empty.code, 1)
  assert.match(empty.stderr, /title is required/)
  const found = JSON.parse((await exec(['list', '--find', 'ada', '--json'])).stdout)
  assert.deepEqual(found.map(r => r.id), [2])
  assert.equal((await exec(['done', '2'])).stdout, 'done 2\n')
  const missing = await exec(['done', '99'])
  assert.equal(missing.code, 1)
  assert.match(missing.stderr, /no task 99/)
  const lines = fs.readFileSync(path.join(dirs, 'data', 'tasks.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))
  assert.deepEqual(lines, [{ id: 1, title: 'buy milk', done: false }, { id: 2, title: 'Call Ada', done: true }])
})

test('py config: defaults, then the file, then the environment, then flags', async t => {
  const f = await fixture('term-py-data')
  if (f.skip) return t.skip(f.skip)
  const { exec, dirs } = program(f)
  const settings = async env => JSON.parse((await exec(['settings'], { env })).stdout)
  assert.deepEqual(await settings({}), { limit: 5, greeting: 'hello' })
  fs.mkdirSync(path.join(dirs, 'config'), { recursive: true })
  fs.writeFileSync(path.join(dirs, 'config', 'tasks.yaml'), 'limit: 2\ngreeting: hi\n')
  assert.deepEqual(await settings({}), { limit: 2, greeting: 'hi' })
  assert.deepEqual(await settings({ PYTASKS_LIMIT: '7' }), { limit: 7, greeting: 'hi' })   // typed as the schema says
  for (const title of ['a', 'b', 'c']) await exec(['add', title])
  assert.equal(JSON.parse((await exec(['list', '--json'], { env: { PYTASKS_LIMIT: '7' } })).stdout).length, 3)
  assert.equal(JSON.parse((await exec(['list', '--limit', '1', '--json'], { env: { PYTASKS_LIMIT: '7' } })).stdout).length, 1)
})

test('py config: a broken file is reported with its path and the program exits 1', async t => {
  const f = await fixture('term-py-data')
  if (f.skip) return t.skip(f.skip)
  const { exec, dirs } = program(f)
  fs.mkdirSync(path.join(dirs, 'config'), { recursive: true })
  fs.writeFileSync(path.join(dirs, 'config', 'tasks.yaml'), 'limit: [oops\n')
  const r = await exec(['settings'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /^error: cannot read .*tasks\.yaml/m)
})

test('py data and config: the program verifies and its own pytest passes', async t => {
  const f = await fixture('term-py-data')
  if (f.skip) return t.skip(f.skip)
  const failed = (await verifyCli(f.model, f.result.launch)).filter(s => s.status === 'FAIL')
  assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
  assert.equal((await testPy(f.out)).status, 'PASS')
})

// ── scaffolder ───────────────────────────────────────────

test('py scaffolder: writes the templates, refuses to overwrite, and --force overwrites', async t => {
  const f = await fixture('term-py-site')
  if (f.skip) return t.skip(f.skip)
  const { exec, dirs } = program(f)
  const made = await exec(['create', '--name', 'demo'])
  assert.equal(made.stdout, 'created demo/index.html\n')
  assert.match(fs.readFileSync(path.join(dirs, 'demo', 'index.html'), 'utf8'), /<h1>demo<\/h1>/)
  const again = await exec(['create', '--name', 'demo'])
  assert.equal(again.code, 1)
  assert.match(again.stderr, /already exists: demo\/index\.html \(use --force to overwrite\)/)
  const forced = await exec(['create', '--name', 'demo', '--style', 'dark', '--force'])
  assert.equal(forced.code, 0)
  assert.match(fs.readFileSync(path.join(dirs, 'demo', 'index.html'), 'utf8'), /data-style="dark"/)
})

test('py scaffolder: a missing or invalid name stops it before anything is written', async t => {
  const f = await fixture('term-py-site')
  if (f.skip) return t.skip(f.skip)
  const { exec, dirs } = program(f)
  const missing = await exec(['create'])
  assert.equal(missing.code, 1)
  assert.match(missing.stderr, /missing value for "name": pass --name or set PYSITE_NAME/)
  assert.equal((await exec(['create', '--name', 'Bad_Name'])).code, 1)
  assert.deepEqual(fs.readdirSync(dirs).filter(n => n !== 'data' && n !== 'config'), [])
})

test('py scaffolder: it will not write outside the current folder, whatever the template says', async t => {
  const f = await fixture('term-py-site')
  if (f.skip) return t.skip(f.skip)
  const { dirs } = program(f)
  const script = [
    'import sys',
    'from pycreate_site.runtime import Ctx, Bag, Out, Err, Stdin',
    'from pycreate_site.scaffold import scaffold_handler',
    'handler = scaffold_handler("answers", [{"source": "templates/index.html", "target": "../escaped.html", "variables": []}])',
    'ctx = Ctx("create", Bag(), Bag(), Out(None, False), Err(), Stdin())',
    'ctx.answers = Bag()',
    'try:',
    '    handler(ctx)',
    'except ValueError as error:',
    '    print(error)',
    '    sys.exit(0)',
    'sys.exit(1)',
  ].join('\n')
  const r = await run(f.result.launch.cmd, ['-c', script], { cwd: dirs })
  assert.equal(r.code, 0, r.stderr)
  assert.match(r.stdout, /refusing to write "\.\.\/escaped\.html": it is outside the current folder/)
  assert.equal(fs.existsSync(path.join(path.dirname(dirs), 'escaped.html')), false)
})

test('py scaffolder: the program verifies', async t => {
  const f = await fixture('term-py-site')
  if (f.skip) return t.skip(f.skip)
  const failed = [...await verifyCli(f.model, f.result.launch), ...await verifyPrompts(f.model, f.result.launch)].filter(s => s.status === 'FAIL')
  assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
})
