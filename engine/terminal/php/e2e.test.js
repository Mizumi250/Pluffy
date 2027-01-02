// Builds the php fixture, and a small second program, with the real php, then runs them the way a user would.
// Skipped, with the reason, when php (8.1 or newer) is not installed.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyCompletions } from '../common/verify.js'
import { generatePhp } from './generator.js'
import { installAndBuildPhp, testPhp, findPhp } from './build.js'
import { checkPhpImports } from './checks.js'
import { MIN_PHP_ID } from './generator.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-php-e2e-'))
let skipReason = null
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
runtimes: [php]
*/
/* @arkzen:term:runtime:php
package_name: Acme.SmallTool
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
description: Raise an unexpected warning
*/
/* @arkzen:term:command:version
description: Print the version
builtin: version
*/
/* @arkzen:term:command:completion
description: Completions
builtin: completion
*/
/* @arkzen:term:handler:php:hello */
static function run(Ctx $ctx): int
{
    $ctx->out->line('hello ' . $ctx->flag('ratio')->asFloat() . ' ' . ($ctx->flag('loud')->asBool() ? 'true' : 'false') . ' names=[' . implode(', ', $ctx->flag('name')->strs()) . '] labels=[' . implode(', ', $ctx->flag('label')->strs()) . '] who=[' . implode(', ', $ctx->arg('who')->strs()) . ']');
    return 0;
}
/* @arkzen:term:handler:php:hello:end */
/* @arkzen:term:handler:php:oops */
static function run(Ctx $ctx): int
{
    throw new \\Exception('it went wrong');
}
/* @arkzen:term:handler:php:oops:end */
/* @arkzen:term:handler:php:crash */
static function run(Ctx $ctx): int
{
    $none = [];
    return $none[3];
}
/* @arkzen:term:handler:php:crash:end */
`

before(async () => {
  const found = await findPhp()
  if (!found || found.id < MIN_PHP_ID) { skipReason = 'php 8.1 or newer is not installed'; return }
  const load = async source => {
    const d = fs.mkdtempSync(path.join(tmp, 'src-'))
    fs.writeFileSync(path.join(d, 'core.tsx'), source)
    const read = await readTatemono(d)
    assert.equal(read.valid, true, read.errors.join('\n'))
    return buildModel(read.parsed, { sourceDir: d })
  }
  const r = await readTatemono('term-php-features')
  model = buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
  out = path.join(tmp, 'features')
  result = generatePhp(model, out)
  const steps = await installAndBuildPhp(out)
  assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
  smallOut = path.join(tmp, 'small')
  generatePhp(await load(SMALL), smallOut)
  const built = await installAndBuildPhp(smallOut)
  assert.ok(built.every(s => s.status === 'PASS'), JSON.stringify(built))
})

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const opts = () => ({ skip: skipReason ?? false })
const quiet = () => ({ ...process.env, NO_COLOR: '1' })
const call = (outDir, binary, args, input, env = quiet()) => run(path.join(outDir, 'bin', binary), args, { cwd: tmp, env, input })

test('php -l, the launchers and the generated tests pass for the fixture', opts(), async () => {
  const t = await testPhp(out)
  assert.equal(t.status, 'PASS', t.detail)
  assert.deepEqual(checkPhpImports(out, { namespace: result.namespace }), [])
})

test('every command, example and completion script verifies', opts(), async () => {
  const launch = result.launch
  const steps = [...await verifyCli(model, launch), ...await verifyCompletions(model, launch)]
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [])
  assert.ok(steps.filter(s => s.status === 'PASS').length > 30)
})

test('errors and unexpected warnings print "error: message" and exit 1, a usage mistake names the problem', opts(), async () => {
  let r = await call(smallOut, 'small-tool', ['oops'])
  assert.equal(r.code, 1)
  assert.equal(r.stderr.trim(), 'error: it went wrong')
  r = await call(smallOut, 'small-tool', ['crash'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /^error: Undefined array key 3/)
  assert.doesNotMatch(r.stderr + r.stdout, /Stack trace|#0 /)
  r = await call(smallOut, 'small-tool', ['hello', '--ratio', 'abc'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /invalid value 'abc' for '--ratio <RATIO>': Expected a number\./)
  r = await call(smallOut, 'small-tool', ['hello', '--bogus'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /unexpected argument '--bogus' found/)
})

test('DEBUG lets the exception through with its trace', opts(), async () => {
  const r = await call(smallOut, 'small-tool', ['oops'], undefined, { ...quiet(), DEBUG: '1' })
  assert.notEqual(r.code, 0)
  assert.match(r.stderr + r.stdout, /it went wrong/)
  assert.match(r.stderr + r.stdout, /Stack trace|#0 /)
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
  const r = await call(out, 'phpfeatures', ['upper'], 'shout \u00e9\u65e5\n')
  assert.equal(r.stdout, 'SHOUT \u00c9\u65e5\n')
  assert.equal((await call(out, 'phpfeatures', ['fail', '--code', '7'])).code, 7)
  const d = await call(out, 'phpfeatures', ['old'])
  assert.match(d.stderr, /warning: the command "old" is deprecated: use status instead/)
})

test('a program with no arguments runs its default command, and a group with no subcommand prints its help', opts(), async () => {
  assert.match((await call(out, 'phpfeatures', [])).stdout, /"ok": true/)
  const g = await call(out, 'phpfeatures', ['db'])
  assert.equal(g.code, 0)
  assert.match(g.stdout, /migrate +Run migrations \[aliases: m\]/)
})

test('JSON output matches JSON.stringify: key order, numbers, escapes and empty values', opts(), async () => {
  const r = await call(out, 'phpfeatures', ['people', '--json'])
  assert.equal(JSON.stringify(JSON.parse(r.stdout), null, 2) + '\n', r.stdout)
})

test('the launcher works through a symbolic link, and composer accepts composer.json when it is installed', opts(), async () => {
  if (process.platform !== 'win32') {
    const link = path.join(tmp, 'link-to-small')
    fs.symlinkSync(path.join(smallOut, 'bin', 'small-tool'), link)
    assert.equal((await run(link, ['--version'], { cwd: tmp, env: quiet() })).stdout.trim(), '0.3.1')
  }
  const composer = await run('composer', ['--version'], { env: { ...quiet(), COMPOSER_ALLOW_SUPERUSER: '1' }, timeoutMs: 30_000 })
  if (composer.error || composer.code !== 0) return
  const v = await run('composer', ['validate', '--no-check-publish', '--no-interaction'], { cwd: out, env: { ...quiet(), COMPOSER_ALLOW_SUPERUSER: '1' }, timeoutMs: 60_000 })
  assert.equal(v.code, 0, v.stdout + v.stderr)
})
