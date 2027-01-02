// Builds the go fixture, and a small second program, with the real toolchain, then runs them the way a user would.
// Skipped, with the reason, when go is not installed.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyCompletions } from '../common/verify.js'
import { generateGo } from './generator.js'
import { installAndBuildGo, testGo, findGo } from './build.js'
import { checkGoImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-go-e2e-'))
// decided when the file loads: the tests are registered before any before() hook runs
const foundGo = await findGo()
let skipReason = foundGo ? null : 'go is not installed'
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
runtimes: [go]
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
/* @arkzen:term:handler:go:hello */
import "fmt"

func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Line(fmt.Sprintf("hello %v %t names=%v labels=%v who=%v", ctx.Flag("ratio").Float(), ctx.Flag("loud").Bool(), ctx.Flag("name").Strs(), ctx.Flag("label").Strs(), ctx.Arg("who").Strs()))
	return 0, nil
}
/* @arkzen:term:handler:go:hello:end */
/* @arkzen:term:handler:go:oops */
func Handler(ctx *term.Ctx) (int, error) {
	return 0, term.Errorf("it went wrong")
}
/* @arkzen:term:handler:go:oops:end */
/* @arkzen:term:handler:go:crash */
func Handler(ctx *term.Ctx) (int, error) {
	var m map[string]int
	m["x"] = 1
	return 0, nil
}
/* @arkzen:term:handler:go:crash:end */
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
  const r = await readTatemono('term-go-features')
  model = buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
  out = path.join(tmp, 'features')
  result = generateGo(model, out)
  const steps = await installAndBuildGo(out)
  assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
  small = await load(SMALL)
  smallOut = path.join(tmp, 'small')
  smallResult = generateGo(small, smallOut)
  const built = await installAndBuildGo(smallOut)
  assert.ok(built.every(s => s.status === 'PASS'), JSON.stringify(built))
})

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const opts = () => ({ skip: skipReason ?? false })
const exe = (outDir, binary) => path.join(outDir, 'bin', binary)
const call = (outDir, binary, args, input) => run(exe(outDir, binary), args, { cwd: tmp, env: { ...process.env, NO_COLOR: '1' }, input })

test('go build, go vet and go test pass for the fixture', opts(), async () => {
  const t = await testGo(out)
  assert.equal(t.status, 'PASS', t.detail)
  assert.deepEqual(checkGoImports(out, { module: result.module }), [])
})

test('every command, example and completion script verifies', opts(), async () => {
  const launch = result.launch
  const steps = [...await verifyCli(model, launch), ...await verifyCompletions(model, launch)]
  const bad = steps.filter(s => s.status === 'FAIL')
  assert.deepEqual(bad, [])
  assert.ok(steps.filter(s => s.status === 'PASS').length > 30)
})

test('errors and panics print "error: message" and exit 1, a usage mistake names the problem', opts(), async () => {
  let r = await call(smallOut, 'small-tool', ['oops'])
  assert.equal(r.code, 1)
  assert.equal(r.stderr.trim(), 'error: it went wrong')
  r = await call(smallOut, 'small-tool', ['crash'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /^error: .*nil map/)
  assert.doesNotMatch(r.stderr, /goroutine/)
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
  assert.equal(await t('-n', 'a', '--name=b', 'x', 'y'), 'hello 1.5 true names=[a b] labels=[] who=[x y]')
  assert.equal(await t('--label', 'a,b', '--label', 'd'), 'hello 1.5 true names=[] labels=[a,b d] who=[]')
  assert.equal(await t('--ratio', '-2.5'), 'hello -2.5 true names=[] labels=[] who=[]')
  assert.equal(await t('--', '--no-loud', '-x'), 'hello 1.5 true names=[] labels=[] who=[--no-loud -x]')
})

test('the built-in version command and --version print the version, completion refuses an unknown shell', opts(), async () => {
  assert.equal((await call(smallOut, 'small-tool', ['version'])).stdout.trim(), '0.3.1')
  assert.equal((await call(smallOut, 'small-tool', ['--version'])).stdout.trim(), '0.3.1')
  const r = await call(smallOut, 'small-tool', ['completion', 'tcsh'])
  assert.notEqual(r.code, 0)
  assert.equal(r.stdout, '')
})

test('standard input, exit codes and the deprecated warning', opts(), async () => {
  const r = await call(out, 'gofeatures', ['upper'], 'shout\n')
  assert.equal(r.stdout, 'SHOUT\n')
  assert.equal((await call(out, 'gofeatures', ['fail', '--code', '7'])).code, 7)
  const d = await call(out, 'gofeatures', ['old'])
  assert.match(d.stderr, /warning: the command "old" is deprecated: use status instead/)
})

test('a program with no arguments runs its default command, and a group with no subcommand prints its help', opts(), async () => {
  assert.match((await call(out, 'gofeatures', [])).stdout, /"ok": true/)
  const g = await call(out, 'gofeatures', ['db'])
  assert.equal(g.code, 0)
  assert.match(g.stdout, /migrate +Run migrations \[aliases: m\]/)
})
