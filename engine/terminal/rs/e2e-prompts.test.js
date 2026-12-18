// Builds two programs that ask questions (the prompts fixture and a small one that has defaults for everything) with
// the real toolchain, and answers them the way a person does, in a pseudo-terminal. Skipped, with the reason, when
// cargo, the registry or a pseudo-terminal is not available.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyPrompts } from '../common/verify.js'
import { runInPty, ptyAvailable } from '../common/pty.js'
import { generateRs } from './generator.js'
import { installAndBuildRs } from './build.js'
import { checkRsImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-rs-prompts-'))
let skipReason = null
let survey, surveyOut, surveyResult, ask, askOut, askResult
const E = '\r'

const ASK = `/* @arkzen:meta
name: asker
version: 1.0.0
description: Asks with defaults
auth: false
*/
/* @arkzen:term:project
name: asker
binary: asker
mode: cli
runtimes: [rs]
*/
/* @arkzen:term:prompt:setup
steps:
  - id: title
    type: text
    message: Title
    default: hello
  - id: count
    type: number
    message: How many
    default: 2
  - id: proceed
    type: confirm
    message: Proceed
    default: true
  - id: kind
    type: select
    message: Which kind
    choices: [one, two]
    default: two
  - id: more
    type: text
    message: Tell me more
    when:
      proceed: false
fallback:
  title:
    flag: --title
*/
/* @arkzen:term:command:setup
description: Set things up
prompt: setup
examples:
  - cmd: setup --no-input
    expect_stdout: '/"kind": "two"/'
*/
/* @arkzen:term:handler:rs:setup */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.json(&ctx.answers.to_json());
    Ok(0)
}
/* @arkzen:term:handler:rs:setup:end */
`

async function build(model, out) {
  const result = generateRs(model, out)
  const steps = await installAndBuildRs(out)
  const bad = steps.find(s => s.status !== 'PASS')
  if (bad?.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return result }
  assert.equal(bad, undefined, JSON.stringify(bad))
  return result
}

before(async () => {
  const read = await readTatemono('term-rs-prompts')
  assert.equal(read.valid, true, read.errors.join('\n'))
  survey = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
  surveyOut = path.join(tmp, 'survey')
  surveyResult = await build(survey, surveyOut)
  if (skipReason) return
  const can = await ptyAvailable()
  if (!can.ok) { skipReason = `no pseudo-terminal: ${can.reason}`; return }
  const src = path.join(tmp, 'ask-src')
  fs.mkdirSync(src, { recursive: true })
  fs.writeFileSync(path.join(src, 'core.tsx'), ASK)
  const readAsk = await readTatemono(src)
  assert.equal(readAsk.valid, true, readAsk.errors.join('\n'))
  ask = buildModel(readAsk.parsed, { sourceDir: src })
  askOut = path.join(tmp, 'ask')
  askResult = await build(ask, askOut)
}, { timeout: 290_000 })

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const exec = (r, args, env = {}, extra = {}) => run(r.launch.cmd, [...r.launch.prefix, ...args], { cwd: tmp, env: { ...process.env, NO_COLOR: '1', ...env }, ...extra })
const pty = (r, args, steps, env = {}) => runInPty({ cmd: r.launch.cmd, args: [...r.launch.prefix, ...args], cwd: tmp, env: { NO_COLOR: '1', ...env }, timeout: 25, steps })

test('rs prompts: the verifier finds nothing wrong (examples, no-terminal message, Ctrl+C exits 130, defaults accepted)', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const [model, result] of [[survey, surveyResult], [ask, askResult]]) {
    const steps = [...(await verifyCli(model, result.launch)), ...(await verifyPrompts(model, result.launch))]
    assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [], JSON.stringify(steps.filter(s => s.status === 'FAIL'), null, 2))
  }
  const accepted = (await verifyPrompts(ask, askResult.launch)).find(s => /accepting every default completes/.test(s.name))
  assert.equal(accepted?.status, 'PASS', 'every default is accepted by pressing Enter, so this one is not skipped')
})

test('rs prompts: answers come from flags, then environment variables, then defaults, without a terminal', async t => {
  if (skipReason) return t.skip(skipReason)
  const viaEnv = await exec(surveyResult, ['survey'], { RSSURVEY_NAME: 'ada', RSSURVEY_SECRET: 'hunter2' })
  assert.equal(viaEnv.code, 0, viaEnv.stderr)
  const json = JSON.parse(viaEnv.stdout)
  assert.equal(json.name, 'ada')
  assert.equal(json.secret, '***')
  assert.doesNotMatch(viaEnv.stdout, /hunter2/)
  assert.equal(json.age, 30, 'the default of a number')
  assert.equal(json.ok, true)
  assert.equal(json.color, 'green')
  assert.equal(json.lang, 'ts')
  const flagWins = await exec(surveyResult, ['survey', '--name', 'bob', '--ok', '--age', '1.5'], { RSSURVEY_NAME: 'ada' })
  const flagged = JSON.parse(flagWins.stdout)
  assert.equal(flagged.name, 'bob')
  assert.equal(flagged.age, 1.5)
  assert.deepEqual(JSON.parse((await exec(surveyResult, ['survey', '--name', 'ada', '--tags', 'a,c'])).stdout).tags, ['a', 'c'])
})

test('rs prompts: a missing answer says which flag or variable gives it, and --no-input never asks', async t => {
  if (skipReason) return t.skip(skipReason)
  const missing = await exec(surveyResult, ['survey'])
  assert.equal(missing.code, 1)
  assert.equal(missing.stderr, 'error: missing value for "name": pass --name or set RSSURVEY_NAME\n')
  const noInput = await pty(surveyResult, ['survey', '--no-input'], [], {})
  assert.equal(noInput.exitCode, 1, 'in a terminal, --no-input still refuses to ask')
  assert.match(noInput.text, /missing value for "name"/)
  assert.doesNotMatch(noInput.text, /\? Your name/)
  assert.match((await exec(surveyResult, ['survey', '--name', 'ada', '--age', 'x'])).stderr, /Expected a number/)
})

test('rs prompts: a typed session checks every answer, hides the secret, picks choices by number or start, runs the editor', async t => {
  if (skipReason) return t.skip(skipReason)
  const editor = path.join(tmp, 'editor.sh')
  fs.writeFileSync(editor, '#!/bin/sh\necho "typed in the editor" > "$1"\n', { mode: 0o755 })
  const r = await pty(surveyResult, ['survey'], [
    { expect: 'Your name', send: 'BAD' + E },
    { expect: 'does not match', send: 'ada' + E },
    { expect: 'A secret word', send: 'hunter2' + E },
    { expect: 'Your age', send: 'abc' + E },
    { expect: 'must be a number', send: '500' + E },
    { expect: 'at most 120', send: '40' + E },
    { expect: 'Do you agree', send: 'maybe' + E },
    { expect: 'answer yes or no', send: 'n' + E },
    { expect: 'Pick a color', send: '3' + E },
    { expect: 'Pick tags', send: 'a,b,a' + E },
    { expect: 'Where to look', send: E },
    { expect: 'Pick a language', send: 'r' + E },
    { expect: 'Notes', send: '' },
  ], { EDITOR: editor })
  assert.equal(r.exitCode, 0, r.text)
  assert.doesNotMatch(r.text, /hunter2/, 'the secret is not echoed')
  const json = JSON.parse(r.text.slice(r.text.indexOf('{')))
  assert.deepEqual(json, { name: 'ada', age: 40, ok: false, color: 'blue', tags: ['a', 'b'], where: '.', lang: 'rs', notes: 'typed in the editor', secret: '***' })
})

test('rs prompts: Ctrl+C at a hidden question exits 130 and gives the terminal its echo back', async t => {
  if (skipReason) return t.skip(skipReason)
  const python = await run('python3', ['--version'], { timeoutMs: 10_000 })
  if (python.error || python.code !== 0) return t.skip('python3 is not available to read the terminal settings')
  const code = `
import os, pty, select, termios, time
pid, fd = pty.fork()
if pid == 0:
    os.execv(${JSON.stringify(surveyResult.launch.cmd)}, ['x', 'survey', '--name', 'ada'])
seen = b''
end = time.time() + 8
while b'secret word' not in seen and time.time() < end:
    if select.select([fd], [], [], 0.2)[0]:
        seen += os.read(fd, 4096)
time.sleep(0.3)
hidden = not (termios.tcgetattr(fd)[3] & termios.ECHO)
os.write(fd, b'\\x03')
time.sleep(0.8)
code = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1])
print(hidden, code, bool(termios.tcgetattr(fd)[3] & termios.ECHO))
`
  const out = await run('python3', ['-c', code], { timeoutMs: 30_000 })
  assert.equal(out.stdout.trim(), 'True 130 True', out.stderr)
})

test('rs prompts: the generated unit tests of the prompt logic run with cargo test, and nothing refers to Pluffy', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const [dir, result] of [[surveyOut, surveyResult], [askOut, askResult]]) {
    const tested = await run('cargo', ['test', '--quiet', '--color', 'never'], { cwd: dir, timeoutMs: 280_000 })
    assert.equal(tested.code, 0, tested.stdout + tested.stderr)
    assert.match(tested.stdout, /test result: ok\. 6 passed/, 'the six tests inside prompts.rs ran')
    assert.deepEqual(checkRsImports(dir, { crateName: result.crate, declared: result.declared }), [])
  }
})

test('rs prompts: both variants of prompts.rs (with and without hidden input and regex) build with no compiler warning', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const dir of [surveyOut, askOut]) {
    fs.utimesSync(path.join(dir, 'src', 'lib.rs'), new Date(), new Date())
    const built = await run('cargo', ['build', '--color', 'never'], { cwd: dir, timeoutMs: 280_000 })
    assert.equal(built.code, 0, built.stderr)
    assert.doesNotMatch(built.stderr, /warning/, built.stderr)
  }
})
