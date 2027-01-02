// Builds the java fixture, and a small second program, with the real JDK, then runs them the way a user would.
// Skipped, with the reason, when a JDK is not installed.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyCompletions } from '../common/verify.js'
import { generateJava } from './generator.js'
import { installAndBuildJava, testJava, findJava } from './build.js'
import { checkJavaImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-java-e2e-'))
// decided when the file loads: the tests are registered before any before() hook runs
const foundJava = await findJava()
let skipReason = foundJava && foundJava.hasJar ? null : 'a JDK (javac and jar) is not installed'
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
runtimes: [java]
*/
/* @arkzen:term:runtime:java
package_name: smalltool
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
/* @arkzen:term:handler:java:hello */
static int run(Ctx ctx) {
    ctx.out.line("hello " + ctx.flag("ratio").asDouble() + " " + ctx.flag("loud").asBool() + " names=" + ctx.flag("name").strs() + " labels=" + ctx.flag("label").strs() + " who=" + ctx.arg("who").strs());
    return 0;
}
/* @arkzen:term:handler:java:hello:end */
/* @arkzen:term:handler:java:oops */
static int run(Ctx ctx) throws Exception {
    throw new Exception("it went wrong");
}
/* @arkzen:term:handler:java:oops:end */
/* @arkzen:term:handler:java:crash */
static int run(Ctx ctx) {
    int[] none = new int[0];
    return none[3];
}
/* @arkzen:term:handler:java:crash:end */
`

before(async () => {
  if (skipReason) return
  const load = async source => {
    const d = fs.mkdtempSync(path.join(tmp, 'src-'))
    fs.writeFileSync(path.join(d, 'core.tsx'), source)
    const read = await readTatemono(d)
    assert.equal(read.valid, true, read.errors.join('\n'))
    return buildModel(read.parsed, { sourceDir: d })
  }
  const r = await readTatemono('term-java-features')
  model = buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
  out = path.join(tmp, 'features')
  result = generateJava(model, out)
  const steps = await installAndBuildJava(out)
  assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
  smallOut = path.join(tmp, 'small')
  generateJava(await load(SMALL), smallOut)
  const built = await installAndBuildJava(smallOut)
  assert.ok(built.every(s => s.status === 'PASS'), JSON.stringify(built))
})

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const opts = () => ({ skip: skipReason ?? false })
const quiet = () => { const e = { ...process.env, NO_COLOR: '1' }; delete e.JAVA_TOOL_OPTIONS; delete e._JAVA_OPTIONS; return e }
const call = (outDir, binary, args, input) => run(path.join(outDir, 'bin', binary), args, { cwd: tmp, env: quiet(), input })

test('javac, jar and the generated tests pass for the fixture', opts(), async () => {
  const t = await testJava(out)
  assert.equal(t.status, 'PASS', t.detail)
  assert.deepEqual(checkJavaImports(out, { package: result.package }), [])
})

test('every command, example and completion script verifies', opts(), async () => {
  const launch = result.launch
  const steps = [...await verifyCli(model, launch), ...await verifyCompletions(model, launch)]
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [])
  assert.ok(steps.filter(s => s.status === 'PASS').length > 30)
})

test('errors and unexpected exceptions print "error: message" and exit 1, a usage mistake names the problem', opts(), async () => {
  let r = await call(smallOut, 'small-tool', ['oops'])
  assert.equal(r.code, 1)
  assert.equal(r.stderr.trim(), 'error: it went wrong')
  r = await call(smallOut, 'small-tool', ['crash'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /^error: .*(Index 3 out of bounds|ArrayIndexOutOfBounds)/)
  assert.doesNotMatch(r.stderr, /\tat /)
  r = await call(smallOut, 'small-tool', ['hello', '--ratio', 'abc'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /invalid value 'abc' for '--ratio <RATIO>': Expected a number\./)
  r = await call(smallOut, 'small-tool', ['hello', '--bogus'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /unexpected argument '--bogus' found/)
})

test('options: switches that are on by default, repeated values, short flags, --, negative numbers', opts(), async () => {
  const t = async (...args) => (await call(smallOut, 'small-tool', ['hello', ...args])).stdout.trim()
  assert.equal(await t(), 'hello 1.5 true names=[] labels=[] who=[]')
  assert.equal(await t('--no-loud'), 'hello 1.5 false names=[] labels=[] who=[]')
  assert.equal(await t('-n', 'a', '--name=b', 'x', 'y'), 'hello 1.5 true names=[a, b] labels=[] who=[x, y]')
  assert.equal(await t('--label', 'a,b', '--label', 'd'), 'hello 1.5 true names=[] labels=[a,b, d] who=[]')
  assert.equal(await t('--ratio', '-2.5'), 'hello -2.5 true names=[] labels=[] who=[]')
  assert.equal(await t('--', '--no-loud', '-x'), 'hello 1.5 true names=[] labels=[] who=[--no-loud, -x]')
})

test('the built-in version command and --version print the version, completion refuses an unknown shell', opts(), async () => {
  assert.equal((await call(smallOut, 'small-tool', ['version'])).stdout.trim(), '0.3.1')
  assert.equal((await call(smallOut, 'small-tool', ['--version'])).stdout.trim(), '0.3.1')
  const r = await call(smallOut, 'small-tool', ['completion', 'tcsh'])
  assert.notEqual(r.code, 0)
  assert.equal(r.stdout, '')
})

test('standard input, exit codes, non-ASCII text and the deprecated warning', opts(), async () => {
  const r = await call(out, 'javafeatures', ['upper'], 'shout \u00e9\u65e5\n')
  assert.equal(r.stdout, 'SHOUT \u00c9\u65e5\n')
  assert.equal((await call(out, 'javafeatures', ['fail', '--code', '7'])).code, 7)
  const d = await call(out, 'javafeatures', ['old'])
  assert.match(d.stderr, /warning: the command "old" is deprecated: use status instead/)
})

test('a program with no arguments runs its default command, and a group with no subcommand prints its help', opts(), async () => {
  assert.match((await call(out, 'javafeatures', [])).stdout, /"ok": true/)
  const g = await call(out, 'javafeatures', ['db'])
  assert.equal(g.code, 0)
  assert.match(g.stdout, /migrate +Run migrations \[aliases: m\]/)
})

test('the launcher works through a symbolic link', opts(), async () => {
  if (process.platform === 'win32') return
  const link = path.join(tmp, 'link-to-small')
  fs.symlinkSync(path.join(smallOut, 'bin', 'small-tool'), link)
  assert.equal((await run(link, ['--version'], { cwd: tmp, env: quiet() })).stdout.trim(), '0.3.1')
})
