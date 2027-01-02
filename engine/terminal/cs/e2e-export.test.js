// Builds a small cs program with the real dotnet SDK, makes its release files for the platform it runs on, and uses them
// the way a person would: extract the archive and run the program with nothing else, build the source archive alone,
// run the single file. Skipped, with the reason, when the .NET SDK is not installed or the computer is not a platform
// the program can be built for. The first real run of this file is in CI. Publishing downloads the runtime pack from
// NuGet, so it needs a network.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { list } from 'tar'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateCs } from './generator.js'
import { installAndBuildCs, findDotnet } from './build.js'
import { exportCs, verifyExportsCs, platformOfHost } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-cs-export-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const source = platform => `/* @arkzen:meta
name: small
version: 0.3.1
description: A small program
auth: false
*/
/* @arkzen:term:project
name: small
binary: small-tool
mode: cli
runtimes: [cs]
*/
/* @arkzen:term:runtime:cs
package_name: SmallTool
*/
/* @arkzen:term:export
platforms: [${platform}]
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
/* @arkzen:term:handler:cs:hello */
static int Run(Ctx ctx)
{
    ctx.Out.Line("hello");
    return 0;
}
/* @arkzen:term:handler:cs:hello:end */
`

let cached
async function built() {
  cached ??= (async () => {
    if (!(await findDotnet())) return { skip: 'the .NET SDK (dotnet) is not installed' }
    const host = platformOfHost()
    if (!host) return { skip: 'this computer is not a platform the program can be built for' }
    const d = path.join(tmp, 'src')
    fs.mkdirSync(d, { recursive: true })
    fs.writeFileSync(path.join(d, 'core.tsx'), source(host))
    const read = await readTatemono(d)
    assert.equal(read.valid, true, read.errors.join('\n'))
    const model = buildModel(read.parsed, { sourceDir: d })
    const out = path.join(tmp, 'small')
    generateCs(model, out)
    const steps = await installAndBuildCs(out)
    assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
    return { model, out, host }
  })()
  return cached
}

const failures = steps => steps.filter(s => s.status === 'FAIL')
const names = async file => { const out = []; await list({ file, onReadEntry: e => out.push(e.path) }); return out }

test('cs export: all three formats are made, listed in SHA256SUMS, and pass every check', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportCs(f.model, f.out, { outDir: path.join(tmp, 'rel-all') })
  const ext = process.platform === 'win32' ? '.exe' : ''
  assert.deepEqual(result.artifacts.map(a => a.name).sort(), [`small-tool-0.3.1-${f.host}.tar.gz`, `small-tool-0.3.1-${f.host}${ext}`, 'small-tool-0.3.1-source.tar.gz'].sort())
  const steps = await verifyExportsCs(f.model, result, { projectDir: f.out })
  assert.deepEqual(failures(steps), [], JSON.stringify(failures(steps), null, 2))
  assert.ok(steps.filter(s => s.status === 'PASS').length >= 12)
})

test('cs export: the archive carries the program and its documents, no sources, under one folder', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportCs(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-archive') })
  const all = await names(result.artifacts[0].file)
  assert.ok(all.every(n => n.startsWith('small-tool-0.3.1/')))
  const exe = process.platform === 'win32' ? 'small-tool.exe' : 'small-tool'
  for (const n of [`bin/${exe}`, 'man/small-tool.1']) assert.ok(all.includes(`small-tool-0.3.1/${n}`), n)
  assert.equal(all.some(n => /\.cs$|\/obj\//.test(n)), false)
})

test('cs export: a project that is not generated yet is refused', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const fresh = path.join(tmp, 'empty')
  fs.mkdirSync(fresh, { recursive: true })
  await assert.rejects(exportCs(f.model, fresh, { outDir: path.join(tmp, 'rel-none') }), /not generated yet/)
})
