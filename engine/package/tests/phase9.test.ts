// Phase 9 (engine) tests: the web watcher's file writer leaves a package tatemono's @arkzen:file blocks alone.
//
// Run from engine/package after `node mizumi.js deps install package`, with one web stack installed:
//   cd engine/package
//   npx tsx --test tests/phase9.test.ts

import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const stacksDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend')
const stack = fs.readdirSync(stacksDir).find(name =>
  fs.existsSync(path.join(stacksDir, name, 'arkzen', 'core', 'file-writer.ts')))
if (!stack) { console.log('SKIPPED: no stack found'); process.exit(0) }
const { writeFreeFiles } = await import(pathToFileURL(path.join(stacksDir, stack, 'arkzen', 'core', 'file-writer.ts')).href)

// A throwaway project: arkzen.json with activeStack, and tatemonos/<name>/core.tsx
function project(name: string, body: string) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-fw-test-'))
  fs.writeFileSync(path.join(root, 'arkzen.json'), JSON.stringify({ activeStack: 'x', stacks: {} }))
  const dir = path.join(root, 'tatemonos', name)
  fs.mkdirSync(dir, { recursive: true })
  const filePath = path.join(dir, 'core.tsx')
  fs.writeFileSync(filePath, `/* @arkzen:meta\nname: ${name}\nversion: 1.0.0\ndescription: t\nauth: false\n*/\n\n${body}`)
  return { root, filePath, tatemono: { filePath, meta: { name } } }
}
const quiet = <T>(fn: () => T): T => { const log = console.log; console.log = () => {}; try { return fn() } finally { console.log = log } }
const block = (id: string, header: string, body = 'x') => `/* @arkzen:file:${id}\n${header}\n*/\n${body}\n/* @arkzen:file:${id}:end */\n`
const PKG = '/* @arkzen:pkg:project\nname: demo\nkind: library\nlicense: MIT\ntargets: [npm]\n*/\n'

test('a plain tatemono still writes its file blocks into custom/<name>/ (unchanged behaviour)', () => {
  const p = project('plain-files', block('a', 'path: src/helper.ts', 'export const a = 1'))
  try {
    const r = quiet(() => writeFreeFiles(p.tatemono))
    assert.deepEqual(r.written, ['custom/plain-files/src/helper.ts'])
    assert.equal(fs.readFileSync(path.join(p.root, 'custom/plain-files/src/helper.ts'), 'utf8'), 'export const a = 1\n')
  } finally { fs.rmSync(p.root, { recursive: true, force: true }) }
})

test('a package tatemono: valid file blocks are checked and nothing is written', () => {
  const p = project('pkg-files', PKG + block('a', 'path: src/helper.ts\nregistry: npm') + block('b', 'path: "{package}/CHANGELOG.md"') + block('c', 'path: /docs/guide.md\nship: false'))
  try {
    const r = quiet(() => writeFreeFiles(p.tatemono))
    assert.deepEqual(r, { written: [], unchanged: [], removed: [] })
    assert.equal(fs.existsSync(path.join(p.root, 'custom')), false, 'nothing under custom/')
  } finally { fs.rmSync(p.root, { recursive: true, force: true }) }
})

test('a package tatemono: unsafe, reserved and unavailable-token paths are reported', () => {
  const bad: Record<string, RegExp> = {
    'path: ../x': /".." is not allowed/, 'path: C:/x': /drive letters/, 'path: "{frontend}/a"': /\{frontend\} is not available in a package/,
    'path: package.json': /manifest is generated/, 'path: App.csproj': /manifest is generated/, 'path: dist/a.js': /"dist" is off limits/, 'path: .env': /off limits/,
    'registry: npm': /missing "path:"/,
  }
  for (const [header, re] of Object.entries(bad)) {
    const p = project('pkg-bad', PKG + block('z', header))
    try { assert.throws(() => quiet(() => writeFreeFiles(p.tatemono)), re, header) } finally { fs.rmSync(p.root, { recursive: true, force: true }) }
  }
  const dup = project('pkg-dup', PKG + block('a', 'path: a.txt') + block('a', 'path: b.txt'))
  try { assert.throws(() => quiet(() => writeFreeFiles(dup.tatemono)), /duplicate block id/) } finally { fs.rmSync(dup.root, { recursive: true, force: true }) }
})

test('turning a tatemono into a package removes what it wrote to custom/ before', () => {
  const p = project('was-plain', block('a', 'path: src/helper.ts', 'export const a = 1'))
  try {
    quiet(() => writeFreeFiles(p.tatemono))
    assert.ok(fs.existsSync(path.join(p.root, 'custom/was-plain/src/helper.ts')))
    fs.writeFileSync(p.filePath, fs.readFileSync(p.filePath, 'utf8') + '\n' + PKG)
    const r = quiet(() => writeFreeFiles(p.tatemono))
    assert.deepEqual(r.removed, ['custom/was-plain/src/helper.ts'])
    assert.equal(fs.existsSync(path.join(p.root, 'custom/was-plain/src/helper.ts')), false)
  } finally { fs.rmSync(p.root, { recursive: true, force: true }) }
})
