// Builds a small go program with the real toolchain, makes its release files, and uses them the way a person would:
// extract the archive and run the program with nothing else, build the source archive alone, go install the module zip
// from a folder that works like the module proxy. Skipped, with the reason, when go is not installed.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { list } from 'tar'
import { unzipSync } from 'fflate'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { generateGo } from './generator.js'
import { installAndBuildGo, findGo } from './build.js'
import { exportGo, verifyExportsGo, goInstallProblem } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-go-export-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const source = ({ version = '0.3.1', modulePath = 'github.com/acme/small-tool', exportBlock = '' } = {}) => `/* @arkzen:meta
name: small
version: ${version}
description: A small program
auth: false
*/
/* @arkzen:term:project
name: small
binary: small-tool
mode: cli
runtimes: [go]
*/
/* @arkzen:term:runtime:go
framework: cobra
${modulePath ? `module_path: ${modulePath}` : ''}
*/
${exportBlock}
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
/* @arkzen:term:handler:go:hello */
func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Line("hello")
	return 0, nil
}
/* @arkzen:term:handler:go:hello:end */
`

let n = 0
async function program(options) {
  const d = path.join(tmp, `src-${n++}`)
  fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(d, 'core.tsx'), source(options))
  const read = await readTatemono(d)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: d })
}

let cached
async function built() {
  cached ??= (async () => {
    if (!await findGo()) return { skip: 'go is not installed' }
    const model = await program({ exportBlock: '/* @arkzen:term:export\nplatforms: [linux-x64, windows-x64]\nformats: [source, archive, single_binary, go_install]\ncompletions: [bash]\nman_page: true\n*/' })
    const out = path.join(tmp, 'small')
    generateGo(model, out)
    const steps = await installAndBuildGo(out)
    assert.ok(steps.every(s => s.status === 'PASS'), JSON.stringify(steps))
    return { model, out }
  })()
  return cached
}

const failures = steps => steps.filter(s => s.status === 'FAIL')
const names = async file => { const out = []; await list({ file, onReadEntry: e => out.push(e.path) }); return out }

test('go export: all four formats are made, listed in SHA256SUMS, and pass every check, including go install', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportGo(f.model, f.out, { outDir: path.join(tmp, 'rel-all') })
  const have = result.artifacts.map(a => a.name)
  for (const name of ['small-tool-0.3.1-source.tar.gz', 'small-tool-0.3.1-module.zip', 'small-tool-0.3.1-linux-x64.tar.gz', 'small-tool-0.3.1-windows-x64.exe', 'small-tool-0.3.1-windows-x64.tar.gz']) assert.ok(have.includes(name), `${name} is missing: ${have.join(', ')}`)
  const steps = await verifyExportsGo(f.model, result, { projectDir: f.out })
  assert.deepEqual(failures(steps), [], JSON.stringify(failures(steps), null, 2))
  assert.ok(steps.some(s => s.status === 'PASS' && /go install puts a working command/.test(s.name)))
  assert.ok(steps.filter(s => s.status === 'PASS').length >= 25)
})

test('go export: the archive carries no sources and no build folder, and everything sits under one folder', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportGo(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-archive') })
  const all = await names(result.artifacts.find(a => a.name.endsWith('linux-x64.tar.gz')).file)
  assert.ok(all.every(n => n.startsWith('small-tool-0.3.1/')))
  assert.ok(all.includes('small-tool-0.3.1/bin/small-tool'))
  assert.equal(all.some(n => /\.go$|go\.mod/.test(n)), false)
})

test('go export: a Windows program is built from here, and its name ends in .exe inside the archive', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportGo(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-win') })
  assert.ok((await names(result.artifacts.find(a => a.name.includes('windows')).file)).includes('small-tool-0.3.1/bin/small-tool.exe'))
  assert.ok(result.warnings.some(w => /only the .* programs were run here/.test(w)))
})

test('go export: the module zip holds go.mod and the sources, and not what was built', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const result = await exportGo(f.model, f.out, { formats: ['go_install'], outDir: path.join(tmp, 'rel-mod') })
  const files = Object.keys(unzipSync(new Uint8Array(fs.readFileSync(result.artifacts[0].file))))
  assert.ok(files.includes('github.com/acme/small-tool@v0.3.1/go.mod'))
  assert.equal(files.some(n => /\/bin\//.test(n)), false)
})

test('go export: go_install is skipped, with the reason, without a host in the module path or with a major version of 2 or more', async () => {
  const dotless = await program({ modulePath: '' })
  assert.match(goInstallProblem(dotless, 'small-tool'), /needs a module_path with a host/)
  const v2 = await program({ version: '2.0.0' })
  assert.match(goInstallProblem(v2, 'github.com/acme/small-tool'), /has to end in \/v2/)
  assert.equal(goInstallProblem(v2, 'github.com/acme/small-tool/v2'), null)
  assert.equal(goInstallProblem(await program(), 'github.com/acme/small-tool'), null)
})

test('go export: a rerun into the same folder keeps the files the same', async t => {
  const f = await built()
  if (f.skip) return t.skip(f.skip)
  const dir = path.join(tmp, 'rel-twice')
  const one = await exportGo(f.model, f.out, { formats: ['source', 'single_binary'], outDir: dir })
  const two = await exportGo(f.model, f.out, { formats: ['source', 'single_binary'], outDir: dir })
  assert.deepEqual(one.artifacts.map(a => a.sha256), two.artifacts.map(a => a.sha256))
})

test('go export: a program that is not generated yet is refused', async () => {
  await assert.rejects(exportGo(await program(), path.join(tmp, 'nothing')), /not generated yet|ENOENT|no such/)
})

void run
