// Builds a small php program with the real php, makes its release files, and uses them the way a person would:
// extract the archive and run the launcher with nothing else, run the program and its tests from the source archive alone,
// run the single .phar. Skipped, with the reason, when php (8.1 or newer) is not installed.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { list } from 'tar'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generatePhp, MIN_PHP_ID } from './generator.js'
import { installAndBuildPhp, findPhp } from './build.js'
import { exportPhp, verifyExportsPhp } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-php-export-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const SOURCE = `/* @arkzen:meta
name: small
version: 0.3.1
description: A small program
auth: false
*/
/* @arkzen:term:project
name: small
binary: small-tool
mode: cli
runtimes: [php]
*/
/* @arkzen:term:runtime:php
package_name: Acme.SmallTool
*/
/* @arkzen:term:export
platforms: [linux-x64]
formats: [source, archive, single_binary]
completions: [bash]
man_page: true
*/
/* @arkzen:term:command:hello
description: Say hello
examples:
  - cmd: hello
    expect_stdout: hello
*/
/* @arkzen:term:command:version
description: Print the version
builtin: version
*/
/* @arkzen:term:command:completion
description: Completions
builtin: completion
*/
/* @arkzen:term:handler:php:hello */
static function run(Ctx $ctx): int
{
    $ctx->out->line('hello');
    return 0;
}
/* @arkzen:term:handler:php:hello:end */
`

let cached
async function built() {
  cached ??= (async () => {
    const found = await findPhp()
    if (!found || found.id < MIN_PHP_ID) return { skip: 'php 8.1 or newer is not installed' }
    const d = path.join(tmp, 'src')
    fs.mkdirSync(d, { recursive: true })
    fs.writeFileSync(path.join(d, 'core.tsx'), SOURCE)
    const read = await readTatemono(d)
    assert.equal(read.valid, true, read.errors.join('\n'))
    const model = buildModel(read.parsed, { sourceDir: d })
    const out = path.join(tmp, 'small')
    generatePhp(model, out)
    const steps = await installAndBuildPhp(out)
    assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
    return { model, out, found }
  })()
  return cached
}

const failures = steps => steps.filter(s => s.status === 'FAIL')
const names = async file => { const out = []; await list({ file, onReadEntry: e => out.push(e.path) }); return out }

test('php export: all three formats are made, listed in SHA256SUMS, and pass every check', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  if (!f.found.hasPhar) return t.skip('this php has no phar extension')
  const result = await exportPhp(f.model, f.out, { outDir: path.join(tmp, 'rel-all') })
  assert.deepEqual(result.artifacts.map(a => a.name), ['small-tool-0.3.1-source.tar.gz', 'small-tool-0.3.1.phar', 'small-tool-0.3.1.tar.gz'])
  assert.ok(result.warnings.some(w => /not made per platform/.test(w)))
  const steps = await verifyExportsPhp(f.model, result, { projectDir: f.out })
  assert.deepEqual(failures(steps), [], JSON.stringify(failures(steps), null, 2))
  assert.ok(steps.filter(s => s.status === 'PASS').length >= 20)
})

test('php export: the archive carries both launchers and the program, no tests, under one folder', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportPhp(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-archive') })
  const all = await names(result.artifacts[0].file)
  assert.ok(all.every(n => n.startsWith('small-tool-0.3.1/')))
  for (const n of ['bin/small-tool', 'bin/small-tool.cmd', 'main.php', 'autoload.php', 'src/Cli/Program.php', 'man/small-tool.1']) assert.ok(all.includes(`small-tool-0.3.1/${n}`), n)
  assert.equal(all.some(n => /\/tests\//.test(n)), false)
})

test('php export: a rerun into the same folder keeps the files the same', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const formats = f.found.hasPhar ? ['source', 'single_binary'] : ['source']
  const dir = path.join(tmp, 'rel-twice')
  const one = await exportPhp(f.model, f.out, { formats, outDir: dir })
  const two = await exportPhp(f.model, f.out, { formats, outDir: dir })
  assert.deepEqual(one.artifacts.map(a => a.sha256), two.artifacts.map(a => a.sha256))
})

test('php export: a program that is not built yet is refused', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const fresh = path.join(tmp, 'unbuilt')
  generatePhp(f.model, fresh)
  await assert.rejects(exportPhp(f.model, fresh, { outDir: path.join(tmp, 'rel-none') }), /not built yet/)
})
