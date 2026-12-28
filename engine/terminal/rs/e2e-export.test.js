// Builds an rs fixture with the real toolchain, makes its release files, and uses them the way a person would:
// extract the archive and run the program with nothing else, build the source archive alone, cargo install the crate.
// Skipped, with the reason, when cargo or the crate registry is not available.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { list, extract } from 'tar'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { generateRs } from './generator.js'
import { installAndBuildRs } from './build.js'
import { exportRs, verifyExportsRs } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-rs-export-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

let cached
async function fixture() {
  cached ??= (async () => {
    const read = await readTatemono('term-rs-features')
    assert.equal(read.valid, true, read.errors.join('\n'))
    const model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
    const out = path.join(tmp, 'term-rs-features')
    generateRs(model, out)
    const steps = await installAndBuildRs(out)
    const bad = steps.find(s => s.status !== 'PASS')
    if (bad && bad.status === 'UNVERIFIED') return { skip: `${bad.name}: ${bad.detail}` }
    assert.equal(bad, undefined, JSON.stringify(bad))
    return { model, out }
  })()
  return cached
}

const failures = steps => steps.filter(s => s.status === 'FAIL')
const names = async file => { const out = []; await list({ file, onReadEntry: e => out.push(e.path) }); return out }

test('rs export: all four formats are made, listed in SHA256SUMS, and pass every check', async t => {
  const f = await fixture()
  if (f.skip) return t.skip(f.skip)
  const result = await exportRs(f.model, f.out, { formats: ['source', 'archive', 'single_binary', 'cargo_install'], outDir: path.join(tmp, 'rel-all') })
  const have = result.artifacts.map(a => a.name)
  assert.ok(have.includes('rsfeatures-2.1.0-source.tar.gz') && have.includes('rsfeatures-2.1.0.crate'))
  assert.equal(have.filter(n => /-unknown-|-apple-|-windows-/.test(n)).length, 2, 'the archive and the single file name the target')
  const steps = await verifyExportsRs(f.model, result, { projectDir: f.out })
  assert.deepEqual(failures(steps), [], JSON.stringify(failures(steps), null, 2))
  assert.ok(steps.filter(s => s.status === 'PASS').length >= 14)
})

test('rs export: the archive runs from a path with spaces and carries no build folder', async t => {
  const f = await fixture()
  if (f.skip) return t.skip(f.skip)
  const result = await exportRs(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-archive') })
  const archive = result.artifacts[0].file
  const all = await names(archive)
  assert.ok(all.every(n => n.startsWith('rsfeatures-2.1.0/')), 'everything is under one folder')
  assert.ok(all.includes('rsfeatures-2.1.0/bin/rsfeatures'))
  assert.equal(all.some(n => /target\/|\.rs$|Cargo/.test(n)), false)
  const dir = path.join(tmp, 'a folder with spaces')
  fs.mkdirSync(dir, { recursive: true })
  await extract({ file: archive, cwd: dir })
  const r = await run(path.join(dir, 'rsfeatures-2.1.0', 'bin', 'rsfeatures'), ['--version'], { cwd: dir })
  assert.equal(r.stdout.trim(), '2.1.0')
})

test('rs export: the output folder must not hide the project, and a second export replaces the first', async t => {
  const f = await fixture()
  if (f.skip) return t.skip(f.skip)
  const out = path.join(tmp, 'rel-twice')
  await exportRs(f.model, f.out, { formats: ['source'], outDir: out })
  const second = await exportRs(f.model, f.out, { formats: ['source'], outDir: out })
  assert.deepEqual(fs.readdirSync(second.outDir).sort(), ['.pluffy-terminal-release.json', 'SHA256SUMS', 'rsfeatures-2.1.0-source.tar.gz'])
  await assert.rejects(() => exportRs(f.model, f.out, { formats: ['source'], outDir: path.join(f.out, 'src') }))
})

test('rs export: a program that was never built is refused', async () => {
  const read = await readTatemono('term-rs-features')
  const model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
  const empty = fs.mkdtempSync(path.join(tmp, 'empty-'))
  await assert.rejects(() => exportRs(model, empty, { formats: ['source'] }), /not built yet/)
})
