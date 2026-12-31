import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateJava, checkSupportedJava, packageNameFor, moduleNames, classNames, splitImports, jstr } from './generator.js'
import { GenerateError } from '../ts/generator.js'
import { checkJavaImports, importsOf } from './checks.js'
import { launcherScript } from './build.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-java-'))
let n = 0
const dir = () => path.join(tmp, `p${n++}`)
const read = (out, rel) => fs.readFileSync(path.join(out, rel), 'utf8')

async function modelOf(name) {
  const r = await readTatemono(name)
  assert.equal(r.valid, true, r.errors.join('\n'))
  return buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
}

const P = 'src/main/java/com/example/javafeatures'

test('the java fixture generates the layout, the runtime and nothing refers to Pluffy', async () => {
  const out = dir()
  const result = generateJava(await modelOf('term-java-features'), out)
  for (const f of ['README.md', '.gitignore', `${P}/Main.java`, `${P}/term/Parse.java`, `${P}/term/App.java`, `${P}/cli/Program.java`, `${P}/cli/Completions.java`, `${P}/commands/status/Handler.java`, `${P}/commands/db_seed_run/Handler.java`, `${P}/scripts/Text.java`, 'src/test/java/com/example/javafeatures/tests/TextTest.java', 'src/test/java/com/example/javafeatures/tests/ExamplesTest.java', 'src/test/java/com/example/javafeatures/tests/AllTests.java']) {
    assert.ok(fs.existsSync(path.join(out, f)), `${f} is missing`)
  }
  assert.equal(result.package, 'com.example.javafeatures')
  assert.deepEqual(checkJavaImports(out, { package: result.package }), [])
  for (const f of result.files) assert.doesNotMatch(read(out, f), /arkzen|pluffy|__PKG__/i, f)
})

test('Program.java carries aliases, hidden, deprecated, a switch that is on by default, env, choices and the default command', async () => {
  const out = dir()
  generateJava(await modelOf('term-java-features'), out)
  const app = read(out, `${P}/cli/Program.java`)
  assert.match(app, /^\/\/ Generated/)
  assert.match(app, /\.aliases\("m"\)/)
  assert.match(app, /\.hidden\(\)/)
  assert.match(app, /\.deprecated\("use status instead"\)/)
  assert.match(app, /\.negate\(\)/)
  assert.match(app, /\.env\("GREET_STYLE"\)/)
  assert.match(app, /\.choices\("plain", "fancy"\)/)
  assert.match(app, /"status", List\.of|, "status", commands\)/)
})

test('a handler file hoists the imports, wraps the block in class Handler and exposes execute', async () => {
  const out = dir()
  generateJava(await modelOf('term-java-features'), out)
  const text = read(out, `${P}/commands/greet/Handler.java`)
  assert.match(text, /^package com\.example\.javafeatures\.commands\.greet;\n\nimport com\.example\.javafeatures\.term\.\*;\nimport java\.util\.List;\nimport com\.example\.javafeatures\.scripts\.Text;\n\npublic final class Handler \{/)
  assert.match(text, /public static int execute\(Ctx ctx\) throws Exception \{\n        return run\(ctx\);/)
})

test('without package_name the package is the binary name', async () => {
  const model = await modelOf('term-java-features')
  model.runtimes.java.packageName = null
  assert.equal(packageNameFor(model), 'javafeatures')
  model.project.binary = 'my-tool'
  assert.equal(packageNameFor(model), 'my_tool')
  model.project.binary = '2go'
  assert.equal(packageNameFor(model), 'app_2go')
})

test('what the java runtime cannot do yet is refused with the reason', async () => {
  for (const name of ['term-rs-prompts', 'term-rs-data', 'term-rs-snake', 'term-rs-assets']) {
    const model = await modelOf(name)
    model.runtimes.java = { lang: 'java', framework: null, dependencies: {}, devDependencies: {}, minVersion: null, packageName: null, modulePath: null }
    model.project.runtimes = ['java']
    const { errors } = checkSupportedJava(model)
    assert.ok(errors.length > 0, `${name} should be refused`)
    assert.match(errors.join('\n'), /not generated for java yet/)
    assert.throws(() => generateJava(model, dir()), GenerateError)
  }
})

test('a handler without run, with a package line or with its own class Handler is refused', async () => {
  const model = await modelOf('term-java-features')
  model.handlers.java.status.raw = 'static void other() {}'
  assert.match(checkSupportedJava(model).errors.join('\n'), /must define "static int run\(Ctx ctx\)/)
  model.handlers.java.status.raw = 'package x;\nstatic int run(Ctx ctx) { return 0; }'
  assert.match(checkSupportedJava(model).errors.join('\n'), /must not start with a package line/)
  model.handlers.java.status.raw = 'class Handler { static int run(Ctx ctx) { return 0; } }'
  assert.match(checkSupportedJava(model).errors.join('\n'), /must not declare class Handler/)
})

test('dependencies, a bad package name and a too old min_version are refused', async () => {
  const model = await modelOf('term-java-features')
  model.runtimes.java.dependencies = { 'info.picocli:picocli': '4.7.6' }
  assert.match(checkSupportedJava(model).errors.join('\n'), /dependencies are not supported yet/)
  model.runtimes.java.dependencies = {}
  model.runtimes.java.packageName = 'Com.Example'
  assert.match(checkSupportedJava(model).errors.join('\n'), /package_name/)
  model.runtimes.java.packageName = 'com.new.app'
  assert.match(checkSupportedJava(model).errors.join('\n'), /package_name/)
  model.runtimes.java.packageName = 'com.example.ok'
  model.runtimes.java.minVersion = '11'
  assert.match(checkSupportedJava(model).errors.join('\n'), /min_version/)
})

test('a folder that is not ours is left alone, and the tatemono folder is never the output', async () => {
  const model = await modelOf('term-java-features')
  const foreign = dir()
  fs.mkdirSync(foreign, { recursive: true })
  fs.writeFileSync(path.join(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generateJava(model, foreign), /not empty and was not made by this generator/)
  assert.equal(read(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generateJava(model, model.sourceDir), /overlaps the tatemono folder/)
})

test('a rebuild into our own folder keeps bin and removes stale files', async () => {
  const model = await modelOf('term-java-features')
  const out = dir()
  generateJava(model, out)
  fs.mkdirSync(path.join(out, 'bin'), { recursive: true })
  fs.writeFileSync(path.join(out, 'bin', 'keep'), 'x')
  fs.writeFileSync(path.join(out, 'stale.java'), 'x')
  generateJava(model, out)
  assert.ok(fs.existsSync(path.join(out, 'bin', 'keep')))
  assert.ok(!fs.existsSync(path.join(out, 'stale.java')))
})

test('package and class names avoid keywords and clashes', () => {
  const m = moduleNames(['new', 'db.seed', 'db_seed', '2fa'])
  assert.equal(m.get('new'), 'new_')
  assert.equal(m.get('db.seed'), 'db_seed')
  assert.equal(m.get('db_seed'), 'db_seed_2')
  assert.equal(m.get('2fa'), 'cmd_2fa')
  const c = classNames(['my-script', 'my_script', 'string', 'main'])
  assert.equal(c.get('my-script'), 'MyScript')
  assert.equal(c.get('my_script'), 'MyScript2')
  assert.equal(c.get('string'), 'StringScript')
  assert.equal(c.get('main'), 'MainScript')
  assert.equal(classNames(['text'], 'Test').get('text'), 'TextTest')
})

test('imports at the top of a block are separated from the body', () => {
  const r = splitImports('\n// a note\nimport java.util.List;\nimport static java.lang.Math.max;\n\nstatic int run(Ctx ctx) { return 0; }')
  assert.deepEqual(r.imports, ['import java.util.List;', 'import static java.lang.Math.max;'])
  assert.match(r.body, /^\/\/ a note\nstatic int run/)
  assert.equal(splitImports('static int run(Ctx c) { return 0; }').imports.length, 0)
})

test('jstr writes a Java string literal', () => {
  assert.equal(jstr('a"b\\c\nd'), '"a\\"b\\\\c\\nd"')
  assert.equal(jstr('\u001b[0m'), '"\\u001b[0m"')
})

test('import checks: Pluffy and other libraries are found, the JDK and the project are fine', () => {
  const out = dir()
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'A.java'), 'package mine;\n\nimport java.util.List;\nimport mine.term.*;\nimport picocli.CommandLine;\nimport x.arkzen.Engine;\n')
  const problems = checkJavaImports(out, { package: 'mine' })
  assert.equal(problems.length, 2)
  assert.match(problems.join('\n'), /picocli/)
  assert.match(problems.join('\n'), /points at Pluffy/)
  assert.deepEqual(importsOf('import java.io.*;\nimport static a.B.c;\n// import no.Way;\n').map(i => i.name), ['java.io.*', 'a.B.c'])
})

test('the launcher follows symbolic links and honours JAVA_HOME', () => {
  const text = launcherScript('tool')
  assert.match(text, /^#!\/bin\/sh/)
  assert.match(text, /readlink/)
  assert.match(text, /JAVA_HOME/)
  assert.match(text, /exec "\$java" -jar "\$dir\/tool\.jar" "\$@"/)
})
