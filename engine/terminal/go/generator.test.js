import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateGo, checkSupportedGo, modulePathFor, moduleNames, go } from './generator.js'
import { GenerateError } from '../ts/generator.js'
import { checkGoImports, importPaths } from './checks.js'
import { classifyGoFailure } from './build.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-go-'))
let n = 0
const dir = () => path.join(tmp, `p${n++}`)

async function modelOf(name) {
  const read = await readTatemono(name)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
}

async function modelFromSource(source) {
  const d = dir()
  fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(d, 'core.tsx'), source)
  const read = await readTatemono(d)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: d })
}

const read = (out, rel) => fs.readFileSync(path.join(out, rel), 'utf8')

test('the go fixture generates the layout, the runtime and nothing refers to Pluffy', async () => {
  const out = dir()
  const model = await modelOf('term-go-features')
  const result = generateGo(model, out)
  for (const f of ['go.mod', 'main.go', 'README.md', '.gitignore', 'cli/app.go', 'cli/completions.go', 'term/parse.go', 'term/run.go', 'commands/status/handler.go', 'commands/db_seed_run/handler.go', 'scripts/text.go', 'tests/examples_test.go', 'tests/text_test.go']) {
    assert.ok(fs.existsSync(path.join(out, f)), `${f} is missing`)
  }
  assert.equal(result.module, 'gofeatures')
  assert.deepEqual(checkGoImports(out, { module: result.module }), [])
  for (const f of result.files) assert.doesNotMatch(read(out, f), /arkzen|pluffy/i, f)
})

test('go.mod names the module and the Go version, and asks for no dependencies', async () => {
  const out = dir()
  generateGo(await modelOf('term-go-features'), out)
  assert.equal(read(out, 'go.mod'), 'module gofeatures\n\ngo 1.21\n')
})

test('app.go carries aliases, hidden, deprecated, a switch that is on by default, env, choices and the default command', async () => {
  const out = dir()
  generateGo(await modelOf('term-go-features'), out)
  const app = read(out, 'cli/app.go')
  assert.match(app, /^\/\/ Generated/)
  assert.match(app, /Aliases:\s+\[\]string\{"m"\}/)
  assert.match(app, /Hidden:\s+true/)
  assert.match(app, /Deprecated:\s+"use status instead"/)
  assert.match(app, /Negate: true/)
  assert.match(app, /Env: "GREET_STYLE"/)
  assert.match(app, /Choices: \[\]string\{"plain", "fancy"\}/)
  assert.match(app, /DefaultCommand:\s+"status"/)
})

test('a handler file keeps the block verbatim under the package line and the term import', async () => {
  const out = dir()
  generateGo(await modelOf('term-go-features'), out)
  const text = read(out, 'commands/status/handler.go')
  assert.match(text, /^package status\n\nimport term "gofeatures\/term"\n\nfunc Handler\(ctx \*term\.Ctx\) \(int, error\) \{/)
})

test('module_path decides the import root', async () => {
  const model = await modelFromSource(`/* @arkzen:meta
name: mp
version: 1.0.0
description: x
auth: false
*/
/* @arkzen:term:project
name: mp
binary: mp
mode: cli
runtimes: [go]
*/
/* @arkzen:term:runtime:go
framework: cobra
module_path: github.com/acme/mp
*/
/* @arkzen:term:command:hi
description: Hi
*/
/* @arkzen:term:handler:go:hi */
func Handler(ctx *term.Ctx) (int, error) { return 0, nil }
/* @arkzen:term:handler:go:hi:end */
`)
  assert.equal(modulePathFor(model), 'github.com/acme/mp')
  const out = dir()
  const result = generateGo(model, out)
  assert.match(read(out, 'go.mod'), /^module github.com\/acme\/mp\n/)
  assert.match(read(out, 'main.go'), /"github.com\/acme\/mp\/cli"/)
  assert.deepEqual(checkGoImports(out, { module: result.module }), [])
})

test('what the go runtime cannot do yet is refused with the reason', async () => {
  for (const name of ['term-rs-prompts', 'term-rs-data', 'term-rs-snake', 'term-rs-assets']) {
    const model = await modelOf(name)
    model.runtimes.go = { lang: 'go', framework: 'cobra', dependencies: {}, devDependencies: {}, minVersion: null, modulePath: null }
    model.project.runtimes = ['go']
    const { errors } = checkSupportedGo(model)
    assert.ok(errors.length > 0, `${name} should be refused`)
    assert.match(errors.join('\n'), /not generated for go yet/)
    assert.throws(() => generateGo(model, dir()), GenerateError)
  }
})

test('a handler without func Handler, or with its own package line, is refused', async () => {
  const model = await modelOf('term-go-features')
  model.handlers.go.status.raw = 'func other() {}'
  assert.match(checkSupportedGo(model).errors.join('\n'), /must define "func Handler/)
  model.handlers.go.status.raw = 'package x\nfunc Handler(ctx *term.Ctx) (int, error) { return 0, nil }'
  assert.match(checkSupportedGo(model).errors.join('\n'), /must not start with a package line/)
})

test('go dependencies are refused, because the program builds without the module proxy', async () => {
  const model = await modelOf('term-go-features')
  model.runtimes.go.dependencies = { 'github.com/spf13/cobra': 'v1.8.0' }
  assert.match(checkSupportedGo(model).errors.join('\n'), /dependencies are not supported yet/)
})

test('a folder that is not ours is left alone, and the tatemono folder is never the output', async () => {
  const model = await modelOf('term-go-features')
  const foreign = dir()
  fs.mkdirSync(foreign, { recursive: true })
  fs.writeFileSync(path.join(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generateGo(model, foreign), /not empty and was not made by this generator/)
  assert.equal(read(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generateGo(model, model.sourceDir), /overlaps the tatemono folder/)
})

test('a rebuild into our own folder keeps bin and removes stale files', async () => {
  const model = await modelOf('term-go-features')
  const out = dir()
  generateGo(model, out)
  fs.mkdirSync(path.join(out, 'bin'), { recursive: true })
  fs.writeFileSync(path.join(out, 'bin', 'keep'), 'x')
  fs.writeFileSync(path.join(out, 'stale.go'), 'package x')
  generateGo(model, out)
  assert.ok(fs.existsSync(path.join(out, 'bin', 'keep')))
  assert.ok(!fs.existsSync(path.join(out, 'stale.go')))
})

test('package names avoid keywords and the names the generator uses', () => {
  const m = moduleNames(['type', 'term', 'db.seed', 'db_seed', '2fa'])
  assert.equal(m.get('type'), 'type_')
  assert.equal(m.get('term'), 'term_')
  assert.equal(m.get('db.seed'), 'db_seed')
  assert.equal(m.get('db_seed'), 'db_seed_2')
  assert.equal(m.get('2fa'), 'cmd_2fa')
})

test('go() writes a Go string literal', () => {
  assert.equal(go('a"b\\c\nd'), '"a\\"b\\\\c\\nd"')
  assert.equal(go('\u001b[0m'), '"\\u001b[0m"')
})

test('import checks: Pluffy and modules the project does not declare are found, the standard library is fine', () => {
  const out = dir()
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'a.go'), 'package a\n\nimport (\n\t"fmt"\n\t"mine/term"\n\t"github.com/spf13/cobra"\n\t"x/arkzen/engine"\n)\n')
  const problems = checkGoImports(out, { module: 'mine' })
  assert.equal(problems.length, 2)
  assert.match(problems.join('\n'), /cobra/)
  assert.match(problems.join('\n'), /points at Pluffy/)
  assert.deepEqual(importPaths('import "os"\nimport x "io"\n// import "no"\n'), ['os', 'io'])
})

test('a Go that is too old for go.mod is unverified, a compile error is a failure', () => {
  assert.equal(classifyGoFailure('go: go.mod requires go >= 1.22 (running go 1.21; GOTOOLCHAIN=local)').status, 'UNVERIFIED')
  assert.equal(classifyGoFailure('./x.go:3:1: undefined: y').status, 'FAIL')
})
