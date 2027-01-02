import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateCs, checkSupportedCs, namespaceFor, moduleNames, classNames, splitUsings, cs, targetFor, verifyContextCs } from './generator.js'
import { GenerateError } from '../ts/generator.js'
import { checkCsUsings, usingsOf } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-cs-'))
let n = 0
const dir = () => path.join(tmp, `p${n++}`)
const read = (out, rel) => fs.readFileSync(path.join(out, rel), 'utf8')

async function modelOf(name) {
  const r = await readTatemono(name)
  assert.equal(r.valid, true, r.errors.join('\n'))
  return buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
}

const S = 'src'

test('the cs fixture generates the layout, the runtime and nothing refers to Pluffy', async () => {
  const out = dir()
  const result = generateCs(await modelOf('term-cs-features'), out)
  for (const f of ['README.md', '.gitignore', 'csfeatures.csproj', `${S}/Main.cs`, `${S}/Term/Parse.cs`, `${S}/Term/App.cs`, `${S}/Cli/Program.cs`, `${S}/Cli/Completions.cs`, `${S}/Commands/status/Handler.cs`, `${S}/Commands/db_seed_run/Handler.cs`, `${S}/Scripts/Text.cs`, 'tests/csfeatures.Tests.csproj', 'tests/TextTest.cs', 'tests/ExamplesTest.cs', 'tests/AllTests.cs']) {
    assert.ok(fs.existsSync(path.join(out, f)), `${f} is missing`)
  }
  assert.equal(result.namespace, 'Example.CsFeatures')
  assert.deepEqual(checkCsUsings(out, { namespace: result.namespace }), [])
  for (const f of result.files) assert.doesNotMatch(read(out, f), /arkzen|pluffy|__NS__|__[A-Z]+__/i, f)
  assert.deepEqual(result.launch.prefix, [path.join(out, 'bin', 'Release', 'net8.0', 'csfeatures.dll')])
  assert.equal(result.launch.cmd, 'dotnet')
})

test('the project files have no packages, a fixed framework, and the tests reference the program', async () => {
  const out = dir()
  generateCs(await modelOf('term-cs-features'), out)
  const main = read(out, 'csfeatures.csproj')
  assert.match(main, /<TargetFramework>net8\.0<\/TargetFramework>/)
  assert.match(main, /<Nullable>enable<\/Nullable>/)
  assert.match(main, /<ImplicitUsings>disable<\/ImplicitUsings>/)
  assert.match(main, /<AssemblyName>csfeatures<\/AssemblyName>/)
  assert.match(main, /<Compile Include="src\/\*\*\/\*\.cs" \/>/)
  assert.doesNotMatch(main, /PackageReference/)
  const tests = read(out, 'tests/csfeatures.Tests.csproj')
  assert.match(tests, /<ProjectReference Include="\.\.\/csfeatures\.csproj" \/>/)
  assert.doesNotMatch(tests, /PackageReference/)
})

test('Program.cs carries aliases, hidden, deprecated, a switch that is on by default, env, choices and the default command', async () => {
  const out = dir()
  generateCs(await modelOf('term-cs-features'), out)
  const app = read(out, `${S}/Cli/Program.cs`)
  assert.match(app, /^\/\/ Generated/)
  assert.match(app, /\.Aliases\("m"\)/)
  assert.match(app, /\.Hidden\(\)/)
  assert.match(app, /\.Deprecated\("use status instead"\)/)
  assert.match(app, /\.Negate\(\)/)
  assert.match(app, /\.Env\("GREET_STYLE"\)/)
  assert.match(app, /\.Choices\("plain", "fancy"\)/)
  assert.match(app, /, "status", commands\)/)
  assert.match(app, /\.Handler\(global::Example\.CsFeatures\.Commands\.db_seed_run\.Handler\.Execute\)/)
  assert.match(app, /Completions\.Script\(ctx\.Arg\("shell"\)\.Str\(\)\)/)
})

test('a handler file hoists the usings, wraps the block in class Handler and exposes Execute', async () => {
  const out = dir()
  generateCs(await modelOf('term-cs-features'), out)
  const text = read(out, `${S}/Commands/greet/Handler.cs`)
  assert.match(text, /^using System;\nusing System\.Collections\.Generic;\nusing Example\.CsFeatures\.Term;\nusing Example\.CsFeatures\.Scripts;\n\nnamespace Example\.CsFeatures\.Commands\.greet;\n\npublic static class Handler\n\{/)
  assert.match(text, /public static int Execute\(Ctx ctx\)\n    \{\n        return Run\(ctx\);/)
  assert.match(text, /static int Run\(Ctx ctx\)/)
})

test('a using the generator already writes is not repeated', () => {
  const r = splitUsings('using System;\nusing System.Linq;\n\nstatic int Run(Ctx ctx) { return 0; }')
  assert.deepEqual(r.usings, ['using System;', 'using System.Linq;'])
})

test('test and script files get their namespace and class', async () => {
  const out = dir()
  generateCs(await modelOf('term-cs-features'), out)
  const script = read(out, `${S}/Scripts/Text.cs`)
  assert.match(script, /namespace Example\.CsFeatures\.Scripts;\n\npublic static class Text\n\{/)
  const test = read(out, 'tests/TextTest.cs')
  assert.match(test, /namespace Example\.CsFeatures\.Tests;\n\npublic static class TextTest\n\{/)
  assert.match(test, /using Example\.CsFeatures\.Scripts;/)
  const all = read(out, 'tests/AllTests.cs')
  assert.match(all, /typeof\(ExamplesTest\),\n        typeof\(TextTest\),/)
  const examples = read(out, 'tests/ExamplesTest.cs')
  assert.match(examples, /new ExampleCase\("csfeatures sum 1 2 3", new string\[\] \{ "sum", "1", "2", "3" \}, 0, "6", null\)/)
  assert.match(examples, /const string BinaryName = "csfeatures";/)
})

test('without package_name the namespace is the binary name in Pascal case', async () => {
  const model = await modelOf('term-cs-features')
  model.runtimes.cs.packageName = null
  assert.equal(namespaceFor(model), 'Csfeatures')
  model.project.binary = 'my-tool'
  assert.equal(namespaceFor(model), 'MyTool')
  model.project.binary = '2go'
  assert.equal(namespaceFor(model), 'App2go')
})

test('what the cs runtime cannot do yet is refused with the reason', async () => {
  for (const name of ['term-rs-prompts', 'term-rs-data', 'term-rs-snake', 'term-rs-assets']) {
    const model = await modelOf(name)
    model.runtimes.cs = { lang: 'cs', framework: null, dependencies: {}, devDependencies: {}, minVersion: null, packageName: null, modulePath: null }
    model.project.runtimes = ['cs']
    const { errors } = checkSupportedCs(model)
    assert.ok(errors.length > 0, `${name} should be refused`)
    assert.match(errors.join('\n'), /not generated for cs yet/)
    assert.throws(() => generateCs(model, dir()), GenerateError)
  }
})

test('a handler without Run, with a namespace line or with its own class Handler is refused', async () => {
  const model = await modelOf('term-cs-features')
  model.handlers.cs.status.raw = 'static void Other() {}'
  assert.match(checkSupportedCs(model).errors.join('\n'), /must define "static int Run\(Ctx ctx\)/)
  model.handlers.cs.status.raw = 'namespace X;\nstatic int Run(Ctx ctx) { return 0; }'
  assert.match(checkSupportedCs(model).errors.join('\n'), /must not declare a namespace/)
  model.handlers.cs.status.raw = 'class Handler { static int Run(Ctx ctx) { return 0; } }'
  assert.match(checkSupportedCs(model).errors.join('\n'), /must not declare class Handler/)
})

test('dependencies, a bad namespace and a too old min_version are refused', async () => {
  const model = await modelOf('term-cs-features')
  model.runtimes.cs.dependencies = { 'Newtonsoft.Json': '13.0.3' }
  assert.match(checkSupportedCs(model).errors.join('\n'), /dependencies are not supported yet/)
  model.runtimes.cs.dependencies = {}
  model.runtimes.cs.packageName = 'Example.class'
  assert.match(checkSupportedCs(model).errors.join('\n'), /package_name/)
  model.runtimes.cs.packageName = '1Bad'
  assert.match(checkSupportedCs(model).errors.join('\n'), /package_name/)
  model.runtimes.cs.packageName = 'Example.Ok'
  model.runtimes.cs.minVersion = '6'
  assert.match(checkSupportedCs(model).errors.join('\n'), /min_version/)
  model.runtimes.cs.minVersion = '9'
  assert.deepEqual(checkSupportedCs(model).errors, [])
  assert.equal(targetFor(model), 'net9.0')
})

test('a folder that is not ours is left alone, and the tatemono folder is never the output', async () => {
  const model = await modelOf('term-cs-features')
  const foreign = dir()
  fs.mkdirSync(foreign, { recursive: true })
  fs.writeFileSync(path.join(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generateCs(model, foreign), /not empty and was not made by this generator/)
  assert.equal(read(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generateCs(model, model.sourceDir), /overlaps the tatemono folder/)
})

test('a rebuild into our own folder keeps bin and obj and removes stale files', async () => {
  const model = await modelOf('term-cs-features')
  const out = dir()
  generateCs(model, out)
  for (const d of ['bin', 'obj']) {
    fs.mkdirSync(path.join(out, d), { recursive: true })
    fs.writeFileSync(path.join(out, d, 'keep'), 'x')
  }
  fs.writeFileSync(path.join(out, 'stale.cs'), 'x')
  generateCs(model, out)
  assert.ok(fs.existsSync(path.join(out, 'bin', 'keep')))
  assert.ok(fs.existsSync(path.join(out, 'obj', 'keep')))
  assert.ok(!fs.existsSync(path.join(out, 'stale.cs')))
})

test('namespace and class names avoid keywords and clashes', () => {
  const m = moduleNames(['new', 'db.seed', 'db_seed', '2fa', 'class'])
  assert.equal(m.get('new'), 'new_')
  assert.equal(m.get('class'), 'class_')
  assert.equal(m.get('db.seed'), 'db_seed')
  assert.equal(m.get('db_seed'), 'db_seed_2')
  assert.equal(m.get('2fa'), 'cmd_2fa')
  const c = classNames(['my-script', 'my_script', 'string', 'main', 'term'])
  assert.equal(c.get('my-script'), 'MyScript')
  assert.equal(c.get('my_script'), 'MyScript2')
  assert.equal(c.get('string'), 'StringScript')
  assert.equal(c.get('main'), 'MainScript')
  assert.equal(c.get('term'), 'TermScript')
  assert.equal(classNames(['text'], 'Test').get('text'), 'TextTest')
})

test('usings at the top of a block are separated from the body', () => {
  const r = splitUsings('\n// a note\nusing System.Linq;\nusing static System.Math;\nusing Json = System.Text.Json.JsonSerializer;\n\nstatic int Run(Ctx ctx) { return 0; }')
  assert.deepEqual(r.usings, ['using System.Linq;', 'using static System.Math;', 'using Json = System.Text.Json.JsonSerializer;'])
  assert.match(r.body, /^\/\/ a note\nstatic int Run/)
  assert.equal(splitUsings('static int Run(Ctx c) { return 0; }').usings.length, 0)
  assert.equal(splitUsings('using (var x = Open()) { }\nstatic int Run(Ctx c) { return 0; }').usings.length, 0)
})

test('cs writes a C# string literal, and keeps the characters C# treats as line ends out of it', () => {
  assert.equal(cs('a"b\\c\nd'), '"a\\"b\\\\c\\nd"')
  assert.equal(cs('\u001b[0m'), '"\\u001b[0m"')
  assert.equal(cs('a\u2028b\u0085c\u2029'), '"a\\u2028b\\u0085c\\u2029"')
  assert.equal(cs('日本'), '"日本"')
  assert.equal(cs('{x}'), '"{x}"')
})

test('using checks: Pluffy and other libraries are found, the BCL and the project are fine', () => {
  const out = dir()
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'A.cs'), 'using System;\nusing System.Text;\nusing Mine.Term;\nusing Newtonsoft.Json;\nusing X.Arkzen.Engine;\nusing J = System.Text.Json.JsonSerializer;\n')
  const problems = checkCsUsings(out, { namespace: 'Mine' })
  assert.equal(problems.length, 2)
  assert.match(problems.join('\n'), /Newtonsoft/)
  assert.match(problems.join('\n'), /points at Pluffy/)
  assert.deepEqual(usingsOf('using System.IO;\nusing static A.B.C;\nusing X = Y.Z;\n// using No.Way;\n').map(u => u.name), ['System.IO', 'A.B.C', 'Y.Z'])
})

test('the verify context points dotnet at the built dll', async () => {
  const model = await modelOf('term-cs-features')
  const ctx = verifyContextCs(model, '/x/out')
  assert.equal(ctx.launch.cmd, 'dotnet')
  assert.deepEqual(ctx.launch.prefix, [path.join('/x/out', 'bin', 'Release', 'net8.0', 'csfeatures.dll')])
})

test('every generated C# file has balanced braces and no leftover placeholders', async () => {
  const out = dir()
  const result = generateCs(await modelOf('term-cs-features'), out)
  for (const f of result.files.filter(f => f.endsWith('.cs'))) {
    const text = read(out, f)
    // strip strings, chars and comments before counting
    const code = text.replace(/'(?:\\.|[^'\\])'/g, "''").replace(/\/\/.*$/gm, '').replace(/"(?:\\.|[^"\\])*"/g, '""')
    const open = (code.match(/\{/g) ?? []).length
    const close = (code.match(/\}/g) ?? []).length
    assert.equal(open, close, `${f}: { and } do not match`)
    const parens = [(code.match(/\(/g) ?? []).length, (code.match(/\)/g) ?? []).length]
    assert.equal(parens[0], parens[1], `${f}: ( and ) do not match`)
    assert.doesNotMatch(text, /__[A-Z]+__/, f)
    assert.ok(!text.includes('\r'), f)
  }
})

test('the version built-in prints the version constant', async () => {
  const d = fs.mkdtempSync(path.join(tmp, 'src-'))
  fs.writeFileSync(path.join(d, 'core.tsx'), `/* @arkzen:meta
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
/* @arkzen:term:command:version
description: Print the version
builtin: version
*/
`)
  const r = await readTatemono(d)
  assert.equal(r.valid, true, r.errors.join('\n'))
  const out = dir()
  generateCs(buildModel(r.parsed, { sourceDir: d }), out)
  assert.match(read(out, `${S}/Cli/Program.cs`), /ctx\.Out\.Line\(Version\)/)
  assert.match(read(out, `${S}/Cli/Program.cs`), /const string Version = "0\.3\.1"/)
  assert.match(read(out, `${S}/Cli/Completions.cs`), /return null;/)
})
