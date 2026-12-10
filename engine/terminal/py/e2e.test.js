// Builds the py fixture with the real toolchain (a virtual environment and pip), then runs the program the way a user
// would. Skipped, with the reason, when Python 3.10 or newer, the venv module or the package index is not available.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyCompletions } from '../common/verify.js'
import { generatePy } from './generator.js'
import { installAndBuildPy, testPy } from './build.js'
import { checkPyImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-py-e2e-'))
let skipReason = null
let model, out, result

before(async () => {
  const read = await readTatemono('term-py-features')
  assert.equal(read.valid, true, read.errors.join('\n'))
  model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
  out = path.join(tmp, 'out')
  result = generatePy(model, out)
  const steps = await installAndBuildPy(out)
  const bad = steps.find(s => s.status !== 'PASS')
  if (bad && bad.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return }
  assert.equal(bad, undefined, JSON.stringify(bad))
}, { timeout: 280_000 })

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const exec = args => run(result.launch.cmd, [...result.launch.prefix, ...args], { cwd: tmp, env: { ...process.env, NO_COLOR: '1' } })

test('py: the verifier finds nothing wrong with the program (help, version, every command, every example)', async t => {
  if (skipReason) return t.skip(skipReason)
  const steps = await verifyCli(model, result.launch)
  const failed = steps.filter(s => s.status === 'FAIL')
  assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
  assert.ok(steps.length > 30)
})

test('py: the generated pytest suite (examples and the tatemono\'s own test) passes', async t => {
  if (skipReason) return t.skip(skipReason)
  const step = await testPy(out)
  assert.equal(step.status, 'PASS', step.detail)
})

test('py: usage errors say "error:" and exit 1, the way the ts program does', async t => {
  if (skipReason) return t.skip(skipReason)
  const missing = await exec(['deploy'])
  assert.equal(missing.code, 1)
  assert.match(missing.stderr, /^error: required option '--env <env>' not specified/m)
  const bad = await exec(['sum', '1', 'x'])
  assert.equal(bad.code, 1)
  assert.match(bad.stderr, /Expected a whole number/)
  const unknown = await exec(['greet', '--bogus'])
  assert.equal(unknown.code, 1)
  assert.match(unknown.stderr, /unknown option '--bogus'/)
})

test('py: a handler exit code, ctx.exit and a deprecated warning behave', async t => {
  if (skipReason) return t.skip(skipReason)
  assert.equal((await exec(['fail', '--code', '7'])).code, 7)
  const died = await exec(['die'])
  assert.equal(died.code, 4)
  assert.match(died.stderr, /boom/)
  const old = await exec(['old'])
  assert.equal(old.code, 0)
  assert.match(old.stderr, /deprecated: use status instead/)
})

test('py: standard input, repeatable flags, switches and the json flag', async t => {
  if (skipReason) return t.skip(skipReason)
  const upper = await run(result.launch.cmd, [...result.launch.prefix, 'upper'], { cwd: tmp, input: 'hello\n' })
  assert.equal(upper.stdout, 'HELLO\n')
  const greet = await exec(['greet', '--tag', 'a', '--tag', 'b', '--no-color', '-n', '2', 'Ada'])
  assert.equal(greet.stdout, 'hello, Ada\nhello, Ada\ntags: a,b\nstyle: plain\ncolor: false\n')
  const people = await exec(['people', '--json'])
  assert.deepEqual(JSON.parse(people.stdout).map(p => p.name), ['Ada', 'Grace'])
})

test('py: a command with a default value of its own runs when none is named, and -h is help', async t => {
  if (skipReason) return t.skip(skipReason)
  assert.equal(JSON.parse((await exec([])).stdout).ok, true)
  const help = await exec(['-h'])
  assert.equal(help.code, 0)
  assert.match(help.stdout, /Usage: pyfeatures/)
})

test('py: the completion command prints a script that bash accepts', async t => {
  if (skipReason) return t.skip(skipReason)
  const steps = await verifyCompletions(model, result.launch)
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [])
})

test('py: the project imports only itself, Python and what pyproject.toml declares', t => {
  if (skipReason) return t.skip(skipReason)
  assert.deepEqual(checkPyImports(out, { packageName: result.package, declared: result.declared }), [])
})
