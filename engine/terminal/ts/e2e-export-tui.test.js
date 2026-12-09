// Ink has @types/react as an optional peer. That dev-only package must not land in a production release archive.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { list } from 'tar'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateTs } from './generator.js'
import { installAndBuild } from './build.js'
import { exportTs, verifyExports } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-e2e-tui-'))
let skipReason = null
let model, out

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

before(async () => {
  const read = await readTatemono('term-shelf')
  assert.equal(read.valid, true, read.errors.join('\n'))
  model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
  out = path.join(tmp, 'out')
  generateTs(model, out)
  const steps = await installAndBuild(out)
  const bad = steps.find(s => s.status !== 'PASS')
  if (bad && bad.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return }
  assert.equal(bad, undefined, JSON.stringify(bad))
}, { timeout: 300_000 })

test('export: a terminal UI archive excludes development packages and passes verification', async t => {
  if (skipReason) return t.skip(skipReason)
  const result = await exportTs(model, out, { formats: ['archive'], outDir: path.join(tmp, 'release') })
  const names = []
  await list({ file: result.artifacts[0].file, onReadEntry: entry => names.push(entry.path) })
  assert.ok(names.some(name => /\/node_modules\/ink\/package\.json$/.test(name)), 'Ink is inside')
  assert.equal(names.some(name => /\/node_modules\/@types\//.test(name)), false, 'no @types package is inside')
  assert.equal(names.some(name => /\/node_modules\/(typescript|tsx)\//.test(name)), false, 'no build tools are inside')
  const checks = await verifyExports(model, result, { projectDir: out })
  const failed = checks.filter(check => check.status === 'FAIL')
  assert.deepEqual(failed, [], JSON.stringify(failed))
})

test('export: repeated terminal UI archives are byte-for-byte reproducible', async t => {
  if (skipReason) return t.skip(skipReason)
  const a = await exportTs(model, out, { formats: ['archive'], outDir: path.join(tmp, 'release-a') })
  const b = await exportTs(model, out, { formats: ['archive'], outDir: path.join(tmp, 'release-b') })
  assert.equal(a.artifacts[0].sha256, b.artifacts[0].sha256)
})
