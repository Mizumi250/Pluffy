import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

test('store publishing cannot proceed without an interactive confirmation', () => {
  const packageRoot = path.join(ROOT_DIR, 'projects', 'package')
  fs.mkdirSync(packageRoot, { recursive: true })
  const testRoot = fs.mkdtempSync(path.join(packageRoot, 'publish-check-'))
  const outputDir = path.join(testRoot, 'test-package', 'npm')
  const relativePath = path.relative(path.join(ROOT_DIR, 'projects'), outputDir)

  try {
    fs.mkdirSync(path.join(outputDir, 'dist'), { recursive: true })
    fs.writeFileSync(path.join(outputDir, 'package.json'), JSON.stringify({ name: '@test/package', version: '0.0.1' }))
    fs.writeFileSync(path.join(outputDir, 'dist', 'index.mjs'), 'export {}\n')
    fs.writeFileSync(path.join(outputDir, 'PLUFFY_REPORT.json'), JSON.stringify({
      package: '@test/package',
      version: '0.0.1',
      registry: 'npm',
      verified: 'passed',
    }))

    const result = spawnSync(process.execPath, [
      path.join(ROOT_DIR, 'engine', 'package', 'cli.js'),
      'publish',
      relativePath,
    ], { cwd: ROOT_DIR, encoding: 'utf8', timeout: 30000 })
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
    assert.equal(result.status, 0, output)
    assert.match(output, /interactive terminal for the final confirmation/)
    assert.doesNotMatch(output, /Published @test\/package@0\.0\.1 to npm/)
  } finally {
    fs.rmSync(testRoot, { recursive: true, force: true })
  }
})
