import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { exportTs } from './export.js'

const model = { project: { binary: 'safe', version: '1.0.0' } }

function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-export-safety-'))
  fs.mkdirSync(path.join(dir, 'dist', 'src'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'dist', 'src', 'cli.js'), '')
  return dir
}

test('export refuses to replace an unrelated non-empty destination', async () => {
  const source = project()
  const destination = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-user-files-'))
  const sentinel = path.join(destination, 'keep.txt')
  fs.writeFileSync(sentinel, 'user data')
  try {
    await assert.rejects(exportTs(model, source, { formats: [], outDir: destination }), /not empty and was not created by this exporter/)
    assert.equal(fs.readFileSync(sentinel, 'utf8'), 'user data')
  } finally {
    fs.rmSync(source, { recursive: true, force: true })
    fs.rmSync(destination, { recursive: true, force: true })
  }
})

test('export refuses destinations that overlap the built project', async () => {
  const source = project()
  const sentinel = path.join(source, 'keep.txt')
  fs.writeFileSync(sentinel, 'project data')
  try {
    await assert.rejects(exportTs(model, source, { formats: [], outDir: source }), /cannot contain the built project/)
    await assert.rejects(exportTs(model, source, { formats: [], outDir: path.dirname(source) }), /cannot contain the built project/)
    assert.equal(fs.readFileSync(sentinel, 'utf8'), 'project data')
  } finally {
    fs.rmSync(source, { recursive: true, force: true })
  }
})

test('the default release directory can be safely regenerated', async () => {
  const source = project()
  const destination = path.join(source, 'release')
  try {
    const first = await exportTs(model, source, { formats: [] })
    assert.equal(first.outDir, destination)
    const second = await exportTs(model, source, { formats: [] })
    assert.equal(second.outDir, destination)
    const renamed = await exportTs({ project: { binary: 'renamed', version: '2.0.0' } }, source, { formats: [] })
    assert.equal(renamed.outDir, destination)
    assert.deepEqual(fs.readdirSync(destination).sort(), ['.pluffy-terminal-release.json', 'SHA256SUMS'])
  } finally {
    fs.rmSync(source, { recursive: true, force: true })
  }
})

test('regeneration refuses to delete files added to a managed release directory', async () => {
  const source = project()
  const destination = path.join(source, 'release')
  const userFile = path.join(destination, 'notes.txt')
  try {
    await exportTs(model, source, { formats: [] })
    fs.writeFileSync(userFile, 'keep this')
    await assert.rejects(exportTs(model, source, { formats: [] }), /contains files not listed by this exporter/)
    assert.equal(fs.readFileSync(userFile, 'utf8'), 'keep this')
    assert.equal(fs.existsSync(path.join(destination, 'SHA256SUMS')), true)
  } finally {
    fs.rmSync(source, { recursive: true, force: true })
  }
})
