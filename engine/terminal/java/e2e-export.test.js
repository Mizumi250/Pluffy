// Builds a small java program with the real JDK, makes its release files, and uses them the way a person would:
// extract the archive and run the launcher with nothing else, build the source archive alone and compare the jar,
// run the single jar. Skipped, with the reason, when a JDK is not installed.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { list } from 'tar'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateJava } from './generator.js'
import { installAndBuildJava, findJava } from './build.js'
import { exportJava, verifyExportsJava } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-java-export-'))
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
runtimes: [java]
*/
/* @arkzen:term:runtime:java
package_name: smalltool
*/
/* @arkzen:term:export
platforms: [linux-x64]
formats: [source, archive, single_binary]
completions: [bash]
man_page: true
*/
/* @arkzen:term:command:hello
description: Say hello
*/
/* @arkzen:term:command:version
description: Print the version
builtin: version
*/
/* @arkzen:term:command:completion
description: Completions
builtin: completion
*/
/* @arkzen:term:handler:java:hello */
static int run(Ctx ctx) {
    ctx.out.line("hello");
    return 0;
}
/* @arkzen:term:handler:java:hello:end */
`

let cached
async function built() {
  cached ??= (async () => {
    if (!(await findJava())?.hasJar) return { skip: 'a JDK (javac and jar) is not installed' }
    const d = path.join(tmp, 'src')
    fs.mkdirSync(d, { recursive: true })
    fs.writeFileSync(path.join(d, 'core.tsx'), SOURCE)
    const read = await readTatemono(d)
    assert.equal(read.valid, true, read.errors.join('\n'))
    const model = buildModel(read.parsed, { sourceDir: d })
    const out = path.join(tmp, 'small')
    generateJava(model, out)
    const steps = await installAndBuildJava(out)
    assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
    return { model, out }
  })()
  return cached
}

const failures = steps => steps.filter(s => s.status === 'FAIL')
const names = async file => { const out = []; await list({ file, onReadEntry: e => out.push(e.path) }); return out }

test('java export: all three formats are made, listed in SHA256SUMS, and pass every check', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportJava(f.model, f.out, { outDir: path.join(tmp, 'rel-all') })
  assert.deepEqual(result.artifacts.map(a => a.name), ['small-tool-0.3.1-source.tar.gz', 'small-tool-0.3.1.jar', 'small-tool-0.3.1.tar.gz'])
  assert.ok(result.warnings.some(w => /not made per platform/.test(w)))
  const steps = await verifyExportsJava(f.model, result, { projectDir: f.out })
  assert.deepEqual(failures(steps), [], JSON.stringify(failures(steps), null, 2))
  assert.ok(steps.filter(s => s.status === 'PASS').length >= 18)
})

test('java export: the archive carries the jar, both launchers and no sources, under one folder', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportJava(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-archive') })
  const all = await names(result.artifacts[0].file)
  assert.ok(all.every(n => n.startsWith('small-tool-0.3.1/')))
  for (const n of ['bin/small-tool', 'bin/small-tool.cmd', 'bin/small-tool.jar', 'man/small-tool.1']) assert.ok(all.includes(`small-tool-0.3.1/${n}`), n)
  assert.equal(all.some(n => /\.java$|\/build\//.test(n)), false)
})

test('java export: a rerun into the same folder keeps the files the same', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const dir = path.join(tmp, 'rel-twice')
  const one = await exportJava(f.model, f.out, { formats: ['source', 'single_binary'], outDir: dir })
  const two = await exportJava(f.model, f.out, { formats: ['source', 'single_binary'], outDir: dir })
  assert.deepEqual(one.artifacts.map(a => a.sha256), two.artifacts.map(a => a.sha256))
})

test('java export: a program that is not built yet is refused', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const fresh = path.join(tmp, 'unbuilt')
  generateJava(f.model, fresh)
  await assert.rejects(exportJava(f.model, fresh, { outDir: path.join(tmp, 'rel-none') }), /not built yet/)
})
