// Builds the rs fixture, and a small second program, with the real toolchain (cargo and the crates registry), then runs
// them the way a user would. Skipped, with the reason, when cargo or the registry is not available.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyCompletions } from '../common/verify.js'
import { generateRs } from './generator.js'
import { installAndBuildRs, testRs } from './build.js'
import { checkRsImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-rs-e2e-'))
let skipReason = null
let model, out, result
let small, smallOut, smallResult

const SMALL = `/* @arkzen:meta
name: small
version: 0.3.1
description: A small program
auth: false
*/
/* @arkzen:term:project
name: small
binary: small-tool
mode: cli
runtimes: [rs]
*/
/* @arkzen:term:command:hello
description: Say hello
flags:
  - name: ratio
    type: float
    default: 1.5
  - name: loud
    type: bool
    default: true
examples:
  - cmd: hello
    expect_stdout: hello
*/
/* @arkzen:term:command:oops
description: Return an error
*/
/* @arkzen:term:command:crash
description: Panic
*/
/* @arkzen:term:command:version
description: Print the version
builtin: version
*/
/* @arkzen:term:command:completion
description: Completions
builtin: completion
*/
/* @arkzen:term:handler:rs:hello */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.line(format!("hello {} {}", ctx.flag("ratio").f64(), ctx.flag("loud").bool()));
    Ok(0)
}
/* @arkzen:term:handler:rs:hello:end */
/* @arkzen:term:handler:rs:oops */
pub fn handler(_ctx: &mut Ctx) -> Result<i32> {
    Err("it went wrong".into())
}
/* @arkzen:term:handler:rs:oops:end */
/* @arkzen:term:handler:rs:crash */
pub fn handler(_ctx: &mut Ctx) -> Result<i32> {
    let v: Vec<i32> = Vec::new();
    Ok(v[3])
}
/* @arkzen:term:handler:rs:crash:end */
`

before(async () => {
  const read = await readTatemono('term-rs-features')
  assert.equal(read.valid, true, read.errors.join('\n'))
  model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
  out = path.join(tmp, 'out')
  result = generateRs(model, out)
  const steps = await installAndBuildRs(out)
  const bad = steps.find(s => s.status !== 'PASS')
  if (bad && bad.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return }
  assert.equal(bad, undefined, JSON.stringify(bad))

  const dirSmall = path.join(tmp, 'small-src')
  fs.mkdirSync(dirSmall, { recursive: true })
  fs.writeFileSync(path.join(dirSmall, 'core.tsx'), SMALL)
  const readSmall = await readTatemono(dirSmall)
  assert.equal(readSmall.valid, true, readSmall.errors.join('\n'))
  small = buildModel(readSmall.parsed, { sourceDir: dirSmall })
  smallOut = path.join(tmp, 'small-out')
  smallResult = generateRs(small, smallOut)
  const smallSteps = await installAndBuildRs(smallOut)
  assert.equal(smallSteps.find(s => s.status !== 'PASS'), undefined, JSON.stringify(smallSteps))
}, { timeout: 290_000 })

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const exec = (r, args, extra = {}) => run(r.launch.cmd, [...r.launch.prefix, ...args], { cwd: tmp, env: { ...process.env, NO_COLOR: '1' }, ...extra })

test('rs: the verifier finds nothing wrong with the program (help, version, every command, every example)', async t => {
  if (skipReason) return t.skip(skipReason)
  const steps = await verifyCli(model, result.launch)
  const failed = steps.filter(s => s.status === 'FAIL')
  assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
  assert.ok(steps.length > 30)
})

test('rs: the generated cargo tests (examples and the tatemono\'s own test) pass', async t => {
  if (skipReason) return t.skip(skipReason)
  const step = await testRs(out)
  assert.equal(step.status, 'PASS', step.detail)
})

test('rs: usage errors say "error:" and exit 1, the way the ts and py programs do', async t => {
  if (skipReason) return t.skip(skipReason)
  const missing = await exec(result, ['deploy'])
  assert.equal(missing.code, 1)
  assert.match(missing.stderr, /^error: required option not specified: --env <ENV>/m)
  const bad = await exec(result, ['sum', '1', 'x'])
  assert.equal(bad.code, 1)
  assert.match(bad.stderr, /Expected a whole number/)
  const unknown = await exec(result, ['greet', '--bogus'])
  assert.equal(unknown.code, 1)
  assert.match(unknown.stderr, /unexpected argument '--bogus'/)
  const choice = await exec(result, ['deploy', '--env', 'dev'])
  assert.equal(choice.code, 1)
  assert.match(choice.stderr, /possible values: staging, prod/)
})

test('rs: a handler exit code, ctx.exit and a deprecated warning behave', async t => {
  if (skipReason) return t.skip(skipReason)
  assert.equal((await exec(result, ['fail', '--code', '7'])).code, 7)
  const died = await exec(result, ['die'])
  assert.equal(died.code, 4)
  assert.match(died.stderr, /boom/)
  const old = await exec(result, ['old'])
  assert.equal(old.code, 0)
  assert.match(old.stderr, /deprecated: use status instead/)
})

test('rs: standard input, repeatable flags, switches, negative numbers, env and the json flag', async t => {
  if (skipReason) return t.skip(skipReason)
  const upper = await exec(result, ['upper'], { input: 'hello\n' })
  assert.equal(upper.stdout, 'HELLO\n')
  const greet = await exec(result, ['greet', '--tag', 'a', '--tag', 'b', '--no-color', '-n', '2', 'Ada'])
  assert.equal(greet.stdout, 'hello, Ada\nhello, Ada\ntags: a,b\nstyle: plain\ncolor: false\n')
  const people = await exec(result, ['people', '--json'])
  assert.deepEqual(JSON.parse(people.stdout).map(p => p.name), ['Ada', 'Grace'])
  assert.equal((await exec(result, ['sum', '-1', '5'])).stdout, '4\n')
  const fancy = await run(result.launch.cmd, ['greet'], { cwd: tmp, env: { ...process.env, NO_COLOR: '1', GREET_STYLE: 'fancy' } })
  assert.match(fancy.stdout, /style: fancy/)
})

test('rs: the command named by default_command runs with no arguments, a group prints its help, and -h is help', async t => {
  if (skipReason) return t.skip(skipReason)
  assert.equal(JSON.parse((await exec(result, [])).stdout).ok, true)
  const group = await exec(result, ['db'])
  assert.equal(group.code, 0)
  assert.match(group.stdout, /Usage: rsfeatures db \[COMMAND\]/)
  assert.match(group.stdout, /migrate\s+Run migrations \[aliases: m\]/)
  const help = await exec(result, ['-h'])
  assert.equal(help.code, 0)
  assert.match(help.stdout, /Usage: rsfeatures/)
  const hidden = await exec(result, ['--help'])
  assert.doesNotMatch(hidden.stdout, /\bold\b/, 'a hidden command is not listed')
})

test('rs: the completion command prints a script that bash accepts', async t => {
  if (skipReason) return t.skip(skipReason)
  const steps = await verifyCompletions(model, result.launch)
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [])
})

test('rs: the project imports only itself, Rust and what Cargo.toml declares', t => {
  if (skipReason) return t.skip(skipReason)
  assert.deepEqual(checkRsImports(out, { crateName: result.crate, declared: result.declared }), [])
  assert.deepEqual(checkRsImports(smallOut, { crateName: smallResult.crate, declared: smallResult.declared }), [])
})

test('rs: the second program has a version command, a float flag, an error and a panic that end cleanly', async t => {
  if (skipReason) return t.skip(skipReason)
  assert.equal((await exec(smallResult, ['--version'])).stdout, '0.3.1\n')
  assert.equal((await exec(smallResult, ['version'])).stdout, '0.3.1\n')
  assert.equal((await exec(smallResult, ['-V'])).stdout, '0.3.1\n')
  assert.equal((await exec(smallResult, ['hello', '--ratio', '2.25'])).stdout, 'hello 2.25 true\n')
  assert.equal((await exec(smallResult, ['hello', '--no-loud'])).stdout, 'hello 1.5 false\n')
  const bad = await exec(smallResult, ['hello', '--ratio', 'abc'])
  assert.equal(bad.code, 1)
  assert.match(bad.stderr, /Expected a number/)
  const oops = await exec(smallResult, ['oops'])
  assert.equal(oops.code, 1)
  assert.equal(oops.stderr, 'error: it went wrong\n')
  const crash = await exec(smallResult, ['crash'])
  assert.equal(crash.code, 1)
  assert.match(crash.stderr, /^error: /)
  assert.doesNotMatch(crash.stderr, /RUST_BACKTRACE|panicked at/)
  const verified = await verifyCli(small, smallResult.launch)
  assert.deepEqual(verified.filter(s => s.status === 'FAIL'), [])
})

test('rs: the generated project builds without a single compiler warning', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const dir of [out, smallOut]) {
    fs.utimesSync(path.join(dir, 'src', 'lib.rs'), new Date(), new Date())
    const built = await run('cargo', ['build', '--color', 'never'], { cwd: dir, timeoutMs: 280_000 })
    assert.equal(built.code, 0, built.stderr)
    assert.doesNotMatch(built.stderr, /warning/, built.stderr)
  }
})
