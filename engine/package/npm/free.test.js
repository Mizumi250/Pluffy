import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractFileBlocks, planPackageFiles, shipTops } from '../common/free-files.js'
import { readTatemono } from '../common/read.js'
import { findPython, toolPython } from '../common/pytools.js'
import { toolBin } from '../common/run.js'
import { buildPyPackage } from '../pypi/generator.js'
import { buildNpmPackage } from './generator.js'

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures')
const npmReady = !!(toolBin('tsdown') && toolBin('typescript', 'tsc') && toolBin('tsx'))
const pyReady = !!(findPython() && toolPython())
const slowNpm = { skip: npmReady ? false : 'tools not installed', timeout: 240000 }
const slowPy = { skip: pyReady ? false : 'Python tools not installed', timeout: 300000 }

const block = (id, header, body = 'x') => `/* @arkzen:file:${id}\n${header}\n*/\n${body}\n/* @arkzen:file:${id}:end */\n`
const plan = (text, opts = {}) => planPackageFiles(extractFileBlocks(text), { packageId: 'greet', registry: 'npm', ...opts })

function variant(edit = s => s) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-free-test-'))
  fs.cpSync(path.join(FIXTURES, 'greet-free'), path.join(dir, 'greet-free'), { recursive: true })
  const file = path.join(dir, 'greet-free', 'core.tsx')
  fs.writeFileSync(file, edit(fs.readFileSync(file, 'utf8')))
  return { dir, tatemono: readTatemono(file) }
}

// ── planning ──
test('plan: paths, ship defaults and the {package} / leading slash forms', () => {
  const p = plan(block('a', 'path: src/x.ts') + block('b', 'path: "{package}/CHANGELOG.md"') + block('c', 'path: /docs/g.md') + block('d', 'path: tests/t.js') + block('e', 'path: notes/n.txt\nship: false') + block('f', 'path: src/y.ts\nship: true'))
  assert.deepEqual(p.map(f => [f.rel, f.ship]), [['src/x.ts', false], ['CHANGELOG.md', true], ['docs/g.md', true], ['tests/t.js', false], ['notes/n.txt', false], ['src/y.ts', true]])
  assert.deepEqual(shipTops(p).sort(), ['CHANGELOG.md', 'docs', 'src'])
})

test('plan: registry filter and several packages', () => {
  const text = block('a', 'path: a.txt\nregistry: pypi') + block('b', 'path: b.txt\nregistry: [npm, jsr]') + block('c', 'path: c.txt')
  assert.deepEqual(plan(text).map(f => f.rel), ['b.txt', 'c.txt'])
  assert.deepEqual(plan(text, { registry: 'pypi' }).map(f => f.rel), ['a.txt', 'c.txt'])
  assert.throws(() => plan(block('a', 'path: a.txt'), { packageCount: 2 }), /holds 2 packages: add package/)
  assert.deepEqual(plan(block('a', 'path: a.txt\npackage: other') + block('b', 'path: b.txt\npackage: greet'), { packageCount: 2 }).map(f => f.rel), ['b.txt'])
  assert.throws(() => plan(block('a', 'path: a.txt\npackage: typo')), /package "typo" is not in this tatemono/)
})

test('plan: unsafe and reserved paths are refused with a reason', () => {
  const bad = {
    'path: ../x': /".." is not allowed/, 'path: C:/x': /drive letters/, 'path: "{frontend}/a"': /\{frontend\} is not available in a package/,
    'path: package.json': /manifest is generated/, 'path: Cargo.toml': /manifest is generated/, 'path: App.csproj': /manifest is generated/,
    'path: dist/a.js': /"dist" is off limits/, 'path: node_modules/x/a.js': /"node_modules" is off limits/, 'path: .env': /off limits/,
    'path: /': /does not name a file/, 'registry: npm': /missing "path:"/, 'path: a.txt\nregistry: moon': /registry "moon" is unknown/, 'path: a.txt\nship: maybe': /ship must be true or false/,
  }
  for (const [header, re] of Object.entries(bad)) assert.throws(() => plan(block('z', header)), re, header)
  assert.throws(() => plan(block('a', 'path: a.txt') + block('a', 'path: b.txt')), /duplicate block id/)
  assert.throws(() => plan(block('a', 'path: A.txt') + block('b', 'path: a.txt')), /already writes/)
  assert.throws(() => plan(block('a', 'path: a.txt') + block('b', 'path: x.txt') + block('c', 'path: ../y')), /1 problem/)
})

test('a manifest-named file is allowed in a sub-folder (only the root manifest is generated)', () => {
  assert.deepEqual(plan(block('a', 'path: examples/package.json')).map(f => f.rel), ['examples/package.json'])
})

// ── full runs ──
test('npm: the helper is built into the package, shipped files are in the archive, dev notes are not', slowNpm, () => {
  const v = variant()
  try {
    const out = path.join(v.dir, 'out')
    const r = buildNpmPackage({ tatemono: v.tatemono, pkg: v.tatemono.packages[0], outDir: out, registry: 'npm' })
    assert.equal(r.verified, 'passed', JSON.stringify(r.steps, null, 1))
    assert.equal(r.steps.find(s => s.name === 'free files shipped').status, 'passed')
    const pm = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
    assert.ok(pm.files.includes('CHANGELOG.md') && pm.files.includes('docs'))
    assert.equal(pm.files.includes('notes'), false)
    assert.match(fs.readFileSync(path.join(out, 'dist/index.mjs'), 'utf8'), /toUpperCase/, 'src/helper.ts was part of the build')
    assert.ok(fs.existsSync(path.join(out, 'notes/dev.txt')), 'the build folder keeps it')
    const listed = fs.readdirSync(out).find(f => f.endsWith('.tgz'))
    assert.ok(listed)
  } finally { fs.rmSync(v.dir, { recursive: true, force: true }) }
})

test('npm: a free helper with a type error fails the run', slowNpm, () => {
  const v = variant(s => s.replace("text.toUpperCase() + '!'", 'text.length'))
  try {
    const r = buildNpmPackage({ tatemono: v.tatemono, pkg: v.tatemono.packages[0], outDir: path.join(v.dir, 'out'), registry: 'npm' })
    assert.equal(r.verified, 'failed')
    assert.equal(r.steps.find(s => s.name === 'type check sources').status, 'failed')
  } finally { fs.rmSync(v.dir, { recursive: true, force: true }) }
})

test('a free file that replaces a generated one is reported; an invalid block stops the build before writing', slowNpm, () => {
  const v = variant(s => s.replace('/* @arkzen:file:dev-notes', '/* @arkzen:file:readme\npath: README.md\n*/\n# Custom readme\n/* @arkzen:file:readme:end */\n\n/* @arkzen:file:dev-notes'))
  try {
    const out = path.join(v.dir, 'out')
    const r = buildNpmPackage({ tatemono: v.tatemono, pkg: v.tatemono.packages[0], outDir: out, registry: 'npm', verify: false })
    assert.ok(r.warnings.some(w => /free file README\.md replaced a generated file/.test(w)))
    assert.match(fs.readFileSync(path.join(out, 'README.md'), 'utf8'), /Custom readme/)
  } finally { fs.rmSync(v.dir, { recursive: true, force: true }) }
  const bad = variant(s => s.replace('path: notes/dev.txt', 'path: ../escape.txt'))
  try {
    const out = path.join(bad.dir, 'out')
    assert.throws(() => buildNpmPackage({ tatemono: bad.tatemono, pkg: bad.tatemono.packages[0], outDir: out, registry: 'npm' }), /".." is not allowed/)
    assert.equal(fs.existsSync(out), false)
    assert.deepEqual(fs.readdirSync(bad.dir), ['greet-free'])
  } finally { fs.rmSync(bad.dir, { recursive: true, force: true }) }
})

test('pypi: the helper and data file ship in the wheel, the changelog in the sdist, only the pypi blocks apply', slowPy, () => {
  const v = variant()
  try {
    const out = path.join(v.dir, 'out')
    const r = buildPyPackage({ tatemono: v.tatemono, pkg: v.tatemono.packages[0], outDir: out })
    assert.equal(r.verified, 'passed', JSON.stringify(r.steps, null, 1))
    assert.equal(r.steps.find(s => s.name === 'pack contents').status, 'passed')
    assert.ok(fs.existsSync(path.join(out, 'src/demo_greet_free/helper.py')))
    assert.ok(fs.existsSync(path.join(out, 'src/demo_greet_free/data.json')))
    assert.ok(fs.existsSync(path.join(out, 'CHANGELOG.md')))
    assert.equal(fs.existsSync(path.join(out, 'src/helper.ts')), false, 'the npm-only helper is not written for pypi')
    assert.match(fs.readFileSync(path.join(out, 'pyproject.toml'), 'utf8'), /"\/CHANGELOG\.md"/)
  } finally { fs.rmSync(v.dir, { recursive: true, force: true }) }
})
