import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readTatemono } from '../common/read.js'
import { importSymbols } from '../common/verify-import.js'
import { buildCratesPackage } from './crates.js'
import { buildGoPackage } from './go.js'
import { buildMavenPackage } from './maven.js'
import { buildNuGetPackage, consumerProgram } from './nuget.js'
import { buildPackagistPackage } from './packagist.js'

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures')
const BUILDERS = { crates: buildCratesPackage, go: buildGoPackage, maven: buildMavenPackage, nuget: buildNuGetPackage, packagist: buildPackagistPackage }

// Build a fixture (optionally edited) for one registry. No toolchain is assumed: tool steps are UNVERIFIED when the
// tool is missing and real when it is installed, and either is accepted by the tests that do not depend on them.
function build(name, registry, edit = s => s, opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-reg-test-'))
  fs.cpSync(path.join(FIXTURES, name), path.join(dir, name), { recursive: true })
  const file = path.join(dir, name, 'core.tsx')
  fs.writeFileSync(file, edit(fs.readFileSync(file, 'utf8')))
  try {
    const tatemono = readTatemono(file)
    const out = path.join(dir, 'out')
    const report = BUILDERS[registry]({ tatemono, pkg: tatemono.packages[0], outDir: out, verify: opts.verify ?? true })
    return { report, out, dir }
  } catch (error) { fs.rmSync(dir, { recursive: true, force: true }); throw error }
}
const done = r => fs.rmSync(r.dir, { recursive: true, force: true })
const status = (r, name) => r.report.steps.find(s => s.name === name)?.status
const detail = (r, name) => r.report.steps.find(s => s.name === name)?.detail
const staticSteps = r => r.report.steps.filter(s => !/^(cargo|go vet|go mod|go build|go test|mvn|jar|dotnet|php|composer|phpunit|consumer)/.test(s.name))

for (const [fixture, registry] of [['greet-rs', 'crates'], ['greet-go', 'go'], ['greet-java', 'maven'], ['greet-cs', 'nuget'], ['greet-php', 'packagist']]) {
  test(`${registry}: every static check passes; the toolchain step is passed or UNVERIFIED, never failed`, () => {
    const r = build(fixture, registry)
    try {
      assert.ok(staticSteps(r).every(s => s.status === 'passed'), JSON.stringify(r.report.steps, null, 1))
      assert.ok(['passed', 'unverified'].includes(r.report.verified), `verified=${r.report.verified}\n${r.report.steps.filter(s => s.status === 'failed').map(s => `${s.name}: ${s.detail}`).join('\n')}`)
      assert.ok(fs.existsSync(path.join(r.out, 'README.md')) && fs.existsSync(path.join(r.out, 'LICENSE')))
      assert.ok(fs.existsSync(path.join(r.out, 'PLUFFY_REPORT.json')))
    } finally { done(r) }
  })
}

test('nuget: the consumer program imports the package namespaces so bare verify.import symbols resolve', () => {
  const program = consumerProgram(['Greeter'], ['Demo.Greet'])
  assert.ok(program.startsWith('using Demo.Greet;\n'), program)
  assert.ok(program.indexOf('using Demo.Greet;') < program.indexOf('typeof(Greeter)'), program)
  assert.equal(consumerProgram([], []), 'System.Console.WriteLine("ok");\n')
})

test('verify.import: a list, or a map by registry / language / default', () => {
  assert.deepEqual(importSymbols(['a', 'b'], 'npm', 'ts'), ['a', 'b'])
  const map = { default: ['greet'], go: ['Greet'], pypi: ['special'] }
  assert.deepEqual(importSymbols(map, 'crates', 'rs'), ['greet'])
  assert.deepEqual(importSymbols(map, 'go', 'go'), ['Greet'])
  assert.deepEqual(importSymbols(map, 'pypi', 'py'), ['special'])
  assert.deepEqual(importSymbols(undefined, 'npm', 'ts'), [])
})

test('one tatemono for seven registries: the right sources reach the right registry', () => {
  for (const registry of Object.keys(BUILDERS)) {
    const r = build('greet-all', registry)
    try {
      assert.ok(staticSteps(r).every(s => s.status === 'passed'), `${registry}: ${JSON.stringify(r.report.steps, null, 1)}`)
    } finally { done(r) }
  }
})

// ── layout details ──
test('crates: the entry becomes src/lib.rs, tests go to tests/, include lists the shipped files', () => {
  const r = build('greet-rs', 'crates')
  try {
    assert.ok(fs.existsSync(path.join(r.out, 'src/lib.rs')) && fs.existsSync(path.join(r.out, 'tests/greet.rs')))
    assert.match(fs.readFileSync(path.join(r.out, 'Cargo.toml'), 'utf8'), /include = \["src\/\*\*\/\*", "README\.md", "LICENSE", "Cargo\.toml"\]/)
  } finally { done(r) }
})

test('go: files sit at the module root, go.mod carries the module and version', () => {
  const r = build('greet-go', 'go')
  try {
    assert.equal(fs.readFileSync(path.join(r.out, 'go.mod'), 'utf8'), 'module github.com/demo/greet\n\ngo 1.21\n')
    assert.ok(fs.existsSync(path.join(r.out, 'greet.go')) && fs.existsSync(path.join(r.out, 'greet_test.go')))
  } finally { done(r) }
})

test('maven: Java files land in the folder of their package, including a package-private test class', () => {
  const r = build('greet-java', 'maven')
  try {
    assert.ok(fs.existsSync(path.join(r.out, 'src/main/java/com/example/greet/Greeter.java')))
    assert.ok(fs.existsSync(path.join(r.out, 'src/test/java/com/example/greet/GreeterTest.java')))
    const pom = fs.readFileSync(path.join(r.out, 'pom.xml'), 'utf8')
    assert.match(pom, /junit-jupiter<\/artifactId>\s*<version>5\.10\.2/)
    assert.match(pom, /<id>release<\/id>/)
  } finally { done(r) }
})

test('nuget: a library project and a test project, package id and license expression written', () => {
  const r = build('greet-cs', 'nuget')
  try {
    const csproj = fs.readFileSync(path.join(r.out, 'src/Demo.Greet.csproj'), 'utf8')
    assert.match(csproj, /<PackageId>Demo\.Greet<\/PackageId>/)
    assert.match(csproj, /<PackageLicenseExpression>MIT<\/PackageLicenseExpression>/)
    assert.ok(fs.existsSync(path.join(r.out, 'tests/Demo.Greet.Tests.csproj')))
  } finally { done(r) }
})

test('packagist: PSR-4 namespace from the name, no version field, phpunit config', () => {
  const r = build('greet-php', 'packagist')
  try {
    const c = JSON.parse(fs.readFileSync(path.join(r.out, 'composer.json'), 'utf8'))
    assert.deepEqual(c.autoload['psr-4'], { 'Demo\\Greet\\': 'src/' })
    assert.equal(c.version, undefined)
    assert.ok(fs.existsSync(path.join(r.out, 'tests/GreeterTest.php')) && fs.existsSync(path.join(r.out, 'phpunit.xml.dist')))
  } finally { done(r) }
})

// ── static checks have teeth ──
test('crates: a symbol that is not pub fails; bad names and unknown kinds are refused', () => {
  const r = build('greet-rs', 'crates', s => s.replace('import: [greet]', 'import: [greet, ghost]'))
  try { assert.equal(r.report.verified, 'failed'); assert.match(detail(r, 'declared symbols (pub items)'), /ghost/) } finally { done(r) }
  const priv = build('greet-rs', 'crates', s => s.replace('pub fn greet', 'fn greet'))
  try { assert.equal(status(priv, 'declared symbols (pub items)'), 'failed') } finally { done(priv) }
  assert.throws(() => build('greet-rs', 'crates', s => s.replace('name: demo-greet', 'name: 1bad')), /needs name:/)
  assert.throws(() => build('greet-rs', 'crates', s => s.replace('kind: library', 'kind: cli')), /kind: cli on crates is not implemented yet/)
})

test('go: a lowercase symbol, mismatched package clauses and a wrong major version are caught', () => {
  const lower = build('greet-go', 'go', s => s.replace('import: [Greet]', 'import: [greet]'))
  try { assert.equal(status(lower, 'declared symbols (exported identifiers)'), 'failed') } finally { done(lower) }
  const mismatch = build('greet-go', 'go', s => s.replace('/* @arkzen:pkg:test:go:greet\n*/\npackage greet', '/* @arkzen:pkg:test:go:greet\n*/\npackage other'))
  try { assert.equal(status(mismatch, 'go.mod and package clauses'), 'failed') } finally { done(mismatch) }
  assert.throws(() => build('greet-go', 'go', s => s.replace('go_version: "1.21"', 'major_version: 2')), /needs the module path to end in \/v2/)
  assert.throws(() => build('greet-go', 'go', s => s.replace('module_path: github.com/demo/greet', 'module_path: nope')), /needs module_path/)
})

test('maven: a missing package line, a folder that disagrees with it, bad coordinates, XML-special text', () => {
  assert.throws(() => build('greet-java', 'maven', s => s.replace('package com.example.greet;\n\npublic final class Greeter', 'public final class Greeter')), /has no "package/)
  const odd = build('greet-java', 'maven', s => s.replace('description: Greeting helper', 'description: "Greets <people> & pets"'))
  try { assert.equal(status(odd, 'pom.xml is well-formed'), 'passed'); assert.match(fs.readFileSync(path.join(odd.out, 'pom.xml'), 'utf8'), /Greets &lt;people&gt; &amp; pets/) } finally { done(odd) }
  assert.throws(() => build('greet-java', 'maven', s => s.replace('group_id: com.example', 'group_id: 1bad')), /needs group_id/)
  const wrong = build('greet-java', 'maven', s => s.replace('/* @arkzen:pkg:source:java:greeter\n*/', '/* @arkzen:pkg:source:java:greeter\npath: com/other/Greeter.java\n*/'))
  try { assert.equal(status(wrong, 'package lines match the folders'), 'failed') } finally { done(wrong) }
})

test('nuget: a missing public type fails; framework and id rules are enforced', () => {
  const r = build('greet-cs', 'nuget', s => s.replace('import: [Greeter]', 'import: [Greeter, Ghost]'))
  try { assert.equal(r.report.verified, 'failed'); assert.match(detail(r, 'declared symbols (public types)'), /Ghost/) } finally { done(r) }
  assert.throws(() => build('greet-cs', 'nuget', s => s.replace('target_framework: net8.0', 'target_framework: banana')), /target_frameworks must look like/)
  assert.throws(() => build('greet-cs', 'nuget', s => s.replace('name: Demo.Greet', 'name: "bad id!"')), /needs name:/)
})

test('packagist: a wrong namespace and a bad name fail', () => {
  const r = build('greet-php', 'packagist', s => s.replace('namespace Demo\\Greet;', 'namespace Other\\Space;'))
  try { assert.equal(status(r, 'PHP files and PSR-4 namespace'), 'failed') } finally { done(r) }
  assert.throws(() => build('greet-php', 'packagist', s => s.replace('name: demo/greet', 'name: NoVendor')), /needs name: vendor\/package/)
})

test('free files with a registry filter reach only that registry', () => {
  const edit = s => s + '\n/* @arkzen:file:only-go\npath: doc.txt\nregistry: go\n*/\nfor go only\n/* @arkzen:file:only-go:end */\n'
  const go = build('greet-all', 'go', edit)
  const rs = build('greet-all', 'crates', edit)
  try {
    assert.ok(fs.existsSync(path.join(go.out, 'doc.txt')))
    assert.equal(fs.existsSync(path.join(rs.out, 'doc.txt')), false)
  } finally { done(go); done(rs) }
})

test('--no-verify skips the toolchain step and reports it', () => {
  const r = build('greet-go', 'go', s => s, { verify: false })
  try { assert.equal(r.report.verified, 'skipped'); assert.equal(status(r, 'verify'), 'skipped') } finally { done(r) }
})
