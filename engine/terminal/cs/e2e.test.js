// Builds the cs fixture, and a small second program, with the real dotnet SDK, then runs them the way a user would.
// Skipped, with the reason, when the .NET SDK is not installed (the SDK is not installed where this was written, so
// the first real run of this file is in CI).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyCompletions } from '../common/verify.js'
import { generateCs } from './generator.js'
import { installAndBuildCs, testCs, findDotnet, dotnetEnv, builtDll } from './build.js'
import { checkCsUsings } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-cs-e2e-'))
// Decided when the file loads, because the tests are registered before any setup runs.
const probe = spawnSync('dotnet', ['--version'], { stdio: 'ignore' })
const skipReason = probe.error || probe.status !== 0 ? 'the .NET SDK (dotnet) is not installed' : null
let model, out, result
let smallOut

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
runtimes: [cs]
*/
/* @arkzen:term:runtime:cs
package_name: SmallTool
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
  - name: name
    type: string
    short: n
    repeatable: true
  - name: label
    type: string
    repeatable: true
args:
  - name: who
    type: string
    variadic: true
examples:
  - cmd: hello
    expect_stdout: hello
*/
/* @arkzen:term:command:oops
description: Return an error
*/
/* @arkzen:term:command:crash
description: Throw an unexpected exception
*/
/* @arkzen:term:command:version
description: Print the version
builtin: version
*/
/* @arkzen:term:command:completion
description: Completions
builtin: completion
*/
/* @arkzen:term:handler:cs:hello */
static int Run(Ctx ctx)
{
    ctx.Out.Line("hello " + ctx.Flag("ratio").Str() + " " + ctx.Flag("loud").Str() + " names=[" + string.Join(", ", ctx.Flag("name").Strs()) + "] labels=[" + string.Join(", ", ctx.Flag("label").Strs()) + "] who=[" + string.Join(", ", ctx.Arg("who").Strs()) + "]");
    return 0;
}
/* @arkzen:term:handler:cs:hello:end */
/* @arkzen:term:handler:cs:oops */
static int Run(Ctx ctx)
{
    throw new Exception("it went wrong");
}
/* @arkzen:term:handler:cs:oops:end */
/* @arkzen:term:handler:cs:crash */
static int Run(Ctx ctx)
{
    int[] none = new int[0];
    return none[3];
}
/* @arkzen:term:handler:cs:crash:end */
`

before(async () => {
  if (skipReason || !(await findDotnet())) return
  const load = async source => {
    const d = fs.mkdtempSync(path.join(tmp, 'src-'))
    fs.writeFileSync(path.join(d, 'core.tsx'), source)
    const read = await readTatemono(d)
    assert.equal(read.valid, true, read.errors.join('\n'))
    return buildModel(read.parsed, { sourceDir: d })
  }
  const r = await readTatemono('term-cs-features')
  model = buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
  out = path.join(tmp, 'features')
  result = generateCs(model, out)
  const steps = await installAndBuildCs(out)
  assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
  smallOut = path.join(tmp, 'small')
  generateCs(await load(SMALL), smallOut)
  const built = await installAndBuildCs(smallOut)
  assert.ok(built.every(s => s.status === 'PASS'), JSON.stringify(built))
})

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const opts = () => ({ skip: skipReason ?? false })
const call = (dir, args, input) => run('dotnet', [builtDll(dir), ...args], { cwd: tmp, env: dotnetEnv(), input })

test('dotnet build and the generated tests pass for the fixture', opts(), async () => {
  const t = await testCs(out)
  assert.equal(t.status, 'PASS', t.detail)
  assert.deepEqual(checkCsUsings(out, { namespace: result.namespace }), [])
})

test('every command, example and completion script verifies', opts(), async () => {
  const launch = result.launch
  const steps = [...await verifyCli(model, launch), ...await verifyCompletions(model, launch)]
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [])
  assert.ok(steps.filter(s => s.status === 'PASS').length > 30)
})

test('errors and unexpected exceptions print "error: message" and exit 1, a usage mistake names the problem', opts(), async () => {
  let r = await call(smallOut, ['oops'])
  assert.equal(r.code, 1)
  assert.equal(r.stderr.trim(), 'error: it went wrong')
  r = await call(smallOut, ['crash'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /^error: Index was outside the bounds of the array/)
  assert.doesNotMatch(r.stderr, /\n\s+at /)
  r = await call(smallOut, ['hello', '--ratio', 'abc'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /invalid value 'abc' for '--ratio <RATIO>': Expected a number\./)
  r = await call(smallOut, ['hello', '--bogus'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /unexpected argument '--bogus' found/)
})

test('options: switches that are on by default, repeated values, short flags, --, negative numbers', opts(), async () => {
  const t = async (...args) => (await call(smallOut, ['hello', ...args])).stdout.trim()
  assert.equal(await t(), 'hello 1.5 true names=[] labels=[] who=[]')
  assert.equal(await t('--no-loud'), 'hello 1.5 false names=[] labels=[] who=[]')
  assert.equal(await t('-n', 'a', '--name=b', 'x', 'y'), 'hello 1.5 true names=[a, b] labels=[] who=[x, y]')
  assert.equal(await t('--label', 'a,b', '--label', 'd'), 'hello 1.5 true names=[] labels=[a,b, d] who=[]')
  assert.equal(await t('--ratio', '-2.5'), 'hello -2.5 true names=[] labels=[] who=[]')
  assert.equal(await t('--', '--no-loud', '-x'), 'hello 1.5 true names=[] labels=[] who=[--no-loud, -x]')
})

test('the built-in version command and --version print the version, completion refuses an unknown shell', opts(), async () => {
  assert.equal((await call(smallOut, ['version'])).stdout.trim(), '0.3.1')
  assert.equal((await call(smallOut, ['--version'])).stdout.trim(), '0.3.1')
  const r = await call(smallOut, ['completion', 'tcsh'])
  assert.notEqual(r.code, 0)
  assert.equal(r.stdout, '')
})

test('standard input, exit codes, non-ASCII text and the deprecated warning', opts(), async () => {
  const r = await call(out, ['upper'], 'shout \u00e9\u65e5\n')
  assert.equal(r.stdout, 'SHOUT \u00c9\u65e5\n')
  assert.equal((await call(out, ['fail', '--code', '7'])).code, 7)
  const d = await call(out, ['old'])
  assert.match(d.stderr, /warning: the command "old" is deprecated: use status instead/)
})

test('a program with no arguments runs its default command, and a group with no subcommand prints its help', opts(), async () => {
  assert.match((await call(out, [])).stdout, /"ok": true/)
  const g = await call(out, ['db'])
  assert.equal(g.code, 0)
  assert.match(g.stdout, /migrate +Run migrations \[aliases: m\]/)
})
