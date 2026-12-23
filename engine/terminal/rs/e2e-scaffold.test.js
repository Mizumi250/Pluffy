// Builds the two scaffolder fixtures with the real toolchain and uses them the way a person does. Skipped, with the
// reason, when cargo, the registry or a pseudo-terminal is not available.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli, verifyPrompts } from '../common/verify.js'
import { runInPty, ptyAvailable } from '../common/pty.js'
import { generateRs } from './generator.js'
import { installAndBuildRs } from './build.js'
import { checkRsImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-rs-scaffold-'))
let skipReason = null
let site, siteOut, siteResult, builder, builderOut, builderResult
let sourceAssets

async function load(name) {
  const read = await readTatemono(name)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
}

async function build(model, out) {
  const result = generateRs(model, out)
  const steps = await installAndBuildRs(out)
  const bad = steps.find(s => s.status !== 'PASS')
  if (bad?.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return result }
  assert.equal(bad, undefined, JSON.stringify(bad))
  return result
}

before(async () => {
  site = await load('term-rs-site')
  siteOut = path.join(tmp, 'site')
  siteResult = await build(site, siteOut)
  if (skipReason) return
  builder = await load('term-rs-assets')
  sourceAssets = path.join(builder.sourceDir, 'assets')
  builderOut = path.join(tmp, 'builder')
  builderResult = await build(builder, builderOut)
}, { timeout: 290_000 })

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

let n = 0
const folder = () => { const d = path.join(tmp, `cwd${n++}`); fs.mkdirSync(d, { recursive: true }); return d }
const exec = (r, cwd, args, env = {}) => run(r.launch.cmd, [...r.launch.prefix, ...args], { cwd, env: { ...process.env, NO_COLOR: '1', ...env } })
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8')

test('rs scaffold: the verifier finds nothing wrong in either program', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const [model, result] of [[site, siteResult], [builder, builderResult]]) {
    const steps = [...(await verifyCli(model, result.launch)), ...(await verifyPrompts(model, result.launch))]
    assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [], JSON.stringify(steps.filter(s => s.status === 'FAIL'), null, 2))
  }
})

test('rs scaffold: files are rendered from the answers, existing files are refused, --force overwrites', async t => {
  if (skipReason) return t.skip(skipReason)
  const cwd = folder()
  const first = await exec(siteResult, cwd, ['create', '--name', 'demo'])
  assert.equal(first.stdout, 'created demo/index.html\n')
  assert.equal(read(cwd, 'demo/index.html'), '<!doctype html>\n<html data-style="plain">\n  <head><title></title></head>\n  <body><h1>demo</h1></body>\n</html>\n')
  const again = await exec(siteResult, cwd, ['create', '--name', 'demo', '--style', 'dark'])
  assert.equal(again.code, 1)
  assert.equal(again.stderr, 'error: already exists: demo/index.html (use --force to overwrite)\n')
  assert.match(read(cwd, 'demo/index.html'), /data-style="plain"/, 'the file was left alone')
  const forced = await exec(siteResult, cwd, ['create', '--name', 'demo', '--style', 'dark', '--force'])
  assert.equal(forced.code, 0)
  assert.match(read(cwd, 'demo/index.html'), /data-style="dark"/)
  const bad = await exec(siteResult, cwd, ['create', '--name', 'Bad_Name'])
  assert.equal(bad.code, 1)
  assert.ok(!fs.existsSync(path.join(cwd, 'Bad_Name')))
})

test('rs scaffold: nested templates, spaces in a placeholder, a list answer, an unlisted placeholder and a binary file', async t => {
  if (skipReason) return t.skip(skipReason)
  const cwd = folder()
  const made = await exec(builderResult, cwd, ['make', '--no-input', '--tags', 'a,c', '--title', 'My Title', '--dir', 'site'])
  assert.equal(made.stdout, 'created site/page.txt\ncreated site/sub/My Title.txt\ncreated site/logo.bin\n')
  assert.equal(read(cwd, 'site/page.txt'), 'Title: My Title\nTags: a, c\nDir: site\nUntouched: {{other}}\n')
  assert.equal(read(cwd, 'site/sub/My Title.txt'), 'deep My Title in site\n')
  assert.deepEqual(fs.readFileSync(path.join(cwd, 'site/logo.bin')), fs.readFileSync(path.join(sourceAssets, 'static/logo.bin')), 'a binary template is copied byte for byte, its {{dir}} included')
})

test('rs scaffold: an answer that would leave the folder writes nothing, and one existing file stops all of them', async t => {
  if (skipReason) return t.skip(skipReason)
  const root = folder()
  const cwd = path.join(root, 'inner')
  fs.mkdirSync(cwd)
  const escape = await exec(builderResult, cwd, ['make', '--no-input', '--dir', '../evil'])
  assert.equal(escape.code, 1)
  assert.equal(escape.stderr, 'error: refusing to write "../evil/page.txt": it is outside the current folder\n')
  assert.deepEqual(fs.readdirSync(root), ['inner'])
  fs.mkdirSync(path.join(cwd, 'out'))
  fs.writeFileSync(path.join(cwd, 'out/logo.bin'), 'mine')
  const clash = await exec(builderResult, cwd, ['make', '--no-input'])
  assert.equal(clash.code, 1)
  assert.match(clash.stderr, /already exists: out\/logo\.bin/)
  assert.ok(!fs.existsSync(path.join(cwd, 'out/page.txt')), 'nothing is half written')
})

test('rs scaffold: the assets are inside the program, so it works when copied somewhere with no assets folder', async t => {
  if (skipReason) return t.skip(skipReason)
  const lone = folder()
  const copy = path.join(lone, process.platform === 'win32' ? 'rsbuilder.exe' : 'rsbuilder')
  fs.copyFileSync(builderResult.launch.cmd, copy)
  fs.chmodSync(copy, 0o755)
  const list = await run(copy, ['assets'], { cwd: lone, env: { ...process.env, NO_COLOR: '1' } })
  assert.equal(list.stdout, 'static/logo.bin\nstatic/readme.txt\ntemplates/page.txt\ntemplates/sub/deep.txt\n', 'the include glob adds static/**; the other templates are there because a template needs them')
  assert.equal((await run(copy, ['make', '--no-input'], { cwd: lone, env: { ...process.env, NO_COLOR: '1' } })).code, 0)
  assert.equal((await exec(builderResult, lone, ['assets', 'static/logo.bin'])).stdout, '10 bytes\n')
  assert.equal((await exec(builderResult, lone, ['assets', './static\\readme.txt'])).stdout, '24 bytes\n', 'a ./ prefix and backslashes mean the same asset')
  const missing = await exec(builderResult, lone, ['assets', 'nope.txt'])
  assert.equal(missing.code, 1)
  assert.equal(missing.stderr, 'error: no such asset: nope.txt\n')
})

test('rs scaffold: a typed session answers the questions and writes the files', async t => {
  if (skipReason) return t.skip(skipReason)
  const cwd = folder()
  const r = await runInPty({
    cmd: builderResult.launch.cmd, args: ['make'], cwd, env: { NO_COLOR: '1' }, timeout: 25,
    steps: [
      { expect: 'Folder', send: 'typed\r' },
      { expect: 'Title', send: 'Typed Title\r' },
      { expect: 'Tags', send: 'b,c\r' },
    ],
  })
  assert.equal(r.exitCode, 0, r.text)
  assert.match(r.text, /created typed\/page\.txt/)
  assert.equal(read(cwd, 'typed/page.txt'), 'Title: Typed Title\nTags: b, c\nDir: typed\nUntouched: {{other}}\n')
})

test('rs scaffold: the program\'s own cargo tests (scaffold, prompts) pass, nothing refers to Pluffy, and there are no warnings', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const [dir, result] of [[siteOut, siteResult], [builderOut, builderResult]]) {
    const tested = await run('cargo', ['test', '--quiet', '--color', 'never'], { cwd: dir, timeoutMs: 280_000 })
    assert.equal(tested.code, 0, tested.stdout + tested.stderr)
    assert.match(tested.stdout, /test result: ok. 11 passed/, 'six tests in prompts.rs and five in scaffold.rs')
    assert.deepEqual(checkRsImports(dir, { crateName: result.crate, declared: result.declared }), [])
    fs.utimesSync(path.join(dir, 'src', 'lib.rs'), new Date(), new Date())
    const built = await run('cargo', ['build', '--color', 'never'], { cwd: dir, timeoutMs: 280_000 })
    assert.doesNotMatch(built.stderr, /warning/, built.stderr)
  }
})
