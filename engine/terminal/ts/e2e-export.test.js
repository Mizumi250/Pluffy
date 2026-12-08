// Builds two fixtures with the real toolchain, then checks the release files, the completion command and the man page.
// Skipped, with the reason, when the npm registry cannot be reached.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { list } from 'tar'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { buildManPage, lintMan } from '../common/man.js'
import { completionScript } from '../common/completions.js'
import { generateTs } from './generator.js'
import { installAndBuild } from './build.js'
import { exportTs, verifyExports } from './export.js'
import { commandOptions, rootOptions, walkCommands } from './options.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-e2e-export-'))
const built = {}
let skipReason = null

before(async () => {
  for (const name of ['term-todo-cli', 'term-cli-features', 'term-cli-prompts', 'term-create-site', 'term-cli-data', 'term-hybrid-shelf']) {
    const read = await readTatemono(name)
    assert.equal(read.valid, true, read.errors.join('\n'))
    const model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
    const out = path.join(tmp, 'out', name)
    generateTs(model, out)
    const steps = await installAndBuild(out)
    const bad = steps.find(s => s.status !== 'PASS')
    if (bad && bad.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return }
    assert.equal(bad, undefined, JSON.stringify(bad))
    built[name] = { model, out }
  }
}, { timeout: 600_000 })

const cli = name => path.join(built[name].out, 'dist/src/cli.js')
const exec = (name, args, env = {}) => run(process.execPath, [cli(name), ...args], { env: { ...process.env, NO_COLOR: '1', ...env } })

// ── the completion command ───────────────────────────────

test('the completion command prints the script it was generated with, for every shell', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const shell of ['bash', 'zsh', 'fish', 'powershell']) {
    const r = await exec('term-cli-features', ['completion', shell])
    assert.equal(r.code, 0, r.stderr)
    assert.equal(r.stdout, completionScript(built['term-cli-features'].model, shell), shell)
  }
  const restricted = await exec('term-todo-cli', ['completion', 'fish'])
  assert.notEqual(restricted.code, 0, 'todo lists only bash and zsh')
  assert.match(restricted.stderr, /Allowed choices are bash, zsh/)
  assert.equal(restricted.stdout, '')
})

test('the script the program prints really completes in bash', async t => {
  if (skipReason) return t.skip(skipReason)
  if (spawnSync('bash', ['-c', 'true']).status !== 0) return t.skip('bash is not installed')
  const r = await exec('term-cli-features', ['completion', 'bash'])
  const file = path.join(tmp, 'features.bash')
  fs.writeFileSync(file, r.stdout)
  const ask = words => spawnSync('bash', ['-c', `source ${file}; COMP_WORDS=(${words.map(w => `'${w}'`).join(' ')}); COMP_CWORD=${words.length - 1}; _features_completions; printf '%s\\n' "\${COMPREPLY[@]}"`], { encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean).sort()

  assert.deepEqual(ask(['features', 'g']), ['greet'])
  assert.deepEqual(ask(['features', 'greet', '--style', '']), ['fancy', 'plain'])
  assert.deepEqual(ask(['features', 'completion', '']), ['bash', 'fish', 'powershell', 'zsh'])
})

// ── the man page ─────────────────────────────────────────

test('the man page in a generated project is the one the model describes, and is well formed', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const written = fs.readFileSync(path.join(out, 'man/todo.1'), 'utf8')
  assert.deepEqual(lintMan(written), [])
  const body = text => text.split('\n').slice(1).join('\n')
  assert.equal(body(written), body(buildManPage(model)), 'everything but the date line')
})

// ── what the generated --help says matches what completions and man pages say ──

for (const name of ['term-todo-cli', 'term-cli-features', 'term-cli-prompts', 'term-create-site', 'term-cli-data', 'term-hybrid-shelf']) {
  test(`${name}: the options in --help are the options the completions and the man page use`, async t => {
    if (skipReason) return t.skip(skipReason)
    const { model } = built[name]
    const longOptions = text => [...text.matchAll(/^\s+(?:-\w, )?(--[\w-]+)/gm)].map(m => m[1]).sort()
    const root = await exec(name, ['--help'])
    assert.deepEqual(longOptions(root.stdout), rootOptions(model).map(o => o.long).sort(), 'the program itself')
    for (const node of walkCommands(model)) {
      const r = await exec(name, [...node.path, '--help'])
      assert.equal(r.code, 0, r.stderr)
      assert.deepEqual(longOptions(r.stdout), node.options.map(o => o.long).sort(), node.key)
    }
  })
}

// ── release files ────────────────────────────────────────

const release = name => path.join(tmp, `release-${name}-${Math.random().toString(36).slice(2, 6)}`)

test('export: source, archive and npm package are made, listed in SHA256SUMS, and every check passes', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const result = await exportTs(model, out, { formats: ['source', 'archive', 'npm_bin'], outDir: release('all') })
  assert.deepEqual(result.artifacts.map(a => a.name), ['todo-1.0.0-node.tar.gz', 'todo-1.0.0-source.tar.gz', 'todo-1.0.0.tgz'])
  assert.deepEqual(fs.readFileSync(path.join(result.outDir, 'SHA256SUMS'), 'utf8').trim().split('\n').map(l => l.split('  ')[1]), result.artifacts.map(a => a.name))
  const steps = await verifyExports(model, result, { projectDir: out })
  assert.deepEqual(steps.filter(s => s.status !== 'PASS'), [], JSON.stringify(steps.filter(s => s.status !== 'PASS'), null, 2))
  assert.ok(steps.length >= 15)
})

test('export: a source archive does not include earlier artifacts from the same release run', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const result = await exportTs(model, out, { formats: ['archive', 'source'], outDir: path.join(out, 'release') })
  const source = result.artifacts.find(a => a.format === 'source')
  const entries = []
  await list({ file: source.file, onReadEntry: e => entries.push(e.path) })
  assert.equal(entries.some(name => name.includes('.pluffy-terminal-release-')), false)
  assert.equal(entries.some(name => name.endsWith('-node.tar.gz')), false)
})

test('export: the same program gives the same bytes, whatever the clock or the file times', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const first = await exportTs(model, out, { formats: ['source', 'archive', 'npm_bin'], outDir: release('rep1') })
  await new Promise(r => setTimeout(r, 1200))
  for (const f of ['package.json', 'src/cli.ts', 'dist/src/cli.js']) fs.utimesSync(path.join(out, f), new Date(), new Date())
  const second = await exportTs(model, out, { formats: ['source', 'archive', 'npm_bin'], outDir: release('rep2') })
  assert.deepEqual(second.artifacts.map(a => [a.name, a.sha256]), first.artifacts.map(a => [a.name, a.sha256]))
  const dated = await exportTs(model, out, { formats: ['source'], outDir: release('rep3'), env: { SOURCE_DATE_EPOCH: '1767225600' } })
  assert.notEqual(dated.artifacts[0].sha256, first.artifacts.find(a => a.format === 'source').sha256, 'a different SOURCE_DATE_EPOCH is a different file')
})

test('export: the archive holds exactly a runnable program, with fixed owners and times', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const result = await exportTs(model, out, { formats: ['archive'], outDir: release('arc') })
  const entries = []
  await list({ file: result.artifacts[0].file, onReadEntry: e => entries.push({ path: e.path, mode: e.mode, uid: e.uid, mtime: e.mtime?.getTime(), type: e.type }) })
  const names = entries.map(e => e.path)
  for (const need of ['todo-1.0.0/bin/todo', 'todo-1.0.0/dist/src/cli.js', 'todo-1.0.0/package.json', 'todo-1.0.0/man/todo.1', 'todo-1.0.0/completions/todo.bash', 'todo-1.0.0/node_modules/commander/package.json']) assert.ok(names.includes(need), need)
  assert.equal(names.some(n => /\/(src|tests)\//.test(n.replace('/dist/src/', '/dist-src/')) || n.includes('dist/tests')), false)
  assert.deepEqual(names, [...names].sort((a, b) => (a < b ? -1 : 1)), 'entries are in a fixed order')
  assert.ok(entries.every(e => e.uid === 0 || e.uid === undefined), 'no owner of the machine that built it')
  assert.ok(entries.every(e => e.mtime === 0), 'no build time')
  assert.equal(entries.find(e => e.path === 'todo-1.0.0/bin/todo').mode & 0o111, 0o111, 'the launcher can run')
  assert.equal(entries.find(e => e.path === 'todo-1.0.0/dist/src/cli.js').mode & 0o111, 0, 'ordinary files cannot')
})

test('export: a windows platform adds a zip with a .cmd launcher and no symbolic links', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const withWindows = structuredClone(model)
  withWindows.export.platforms = ['linux-x64', 'windows-x64']
  const result = await exportTs(withWindows, out, { formats: ['archive'], outDir: release('zip') })
  assert.deepEqual(result.artifacts.map(a => a.name), ['todo-1.0.0-node.tar.gz', 'todo-1.0.0-node.zip'])
  const steps = await verifyExports(withWindows, result, { projectDir: out })
  assert.deepEqual(steps.filter(s => s.status !== 'PASS'), [])
  assert.ok(steps.some(s => /zip/.test(s.name)))
})

test('export: the zip is the same in every timezone', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const withWindows = structuredClone(model)
  withWindows.export.platforms = ['windows-x64']
  const hashes = []
  for (const tz of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles']) {
    const r = await exportTs(withWindows, out, { formats: ['archive'], outDir: release(`tz-${tz.replace('/', '-')}`), env: { ...process.env, TZ: tz } })
    hashes.push(r.artifacts.find(a => a.name.endsWith('.zip')).sha256)
  }
  assert.equal(new Set(hashes).size, 1, hashes.join(' '))
})

test('export: single_binary and other runtimes are skipped with a reason, not faked', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const result = await exportTs(model, out, { formats: ['single_binary', 'pip', 'source'], outDir: release('skip') })
  assert.deepEqual(result.artifacts.map(a => a.format), ['source'])
  assert.ok(result.warnings.some(w => /single_binary is not generated for TypeScript yet/.test(w)))
  assert.ok(result.warnings.some(w => /pip needs a different runtime/.test(w)))
})

test('export: the default is the formats in term:export, else the archive', async t => {
  if (skipReason) return t.skip(skipReason)
  const features = built['term-cli-features']
  const result = await exportTs(features.model, features.out, { outDir: release('default') })
  assert.deepEqual(result.artifacts.map(a => a.format), ['archive'])
  const todo = built['term-todo-cli']
  assert.deepEqual((await exportTs(todo.model, todo.out, { outDir: release('declared') })).artifacts.map(a => a.format).sort(), ['archive', 'npm_bin', 'source'])
})

test('export: a program that is not built is refused with a clear message', async t => {
  if (skipReason) return t.skip(skipReason)
  const empty = fs.mkdtempSync(path.join(tmp, 'empty-'))
  await assert.rejects(exportTs(built['term-todo-cli'].model, empty, { formats: ['source'], outDir: release('none') }), /not built yet: there is no dist\/src\/cli\.js/)
})

test('export: the checks can fail, a wrong checksum is caught', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const result = await exportTs(model, out, { formats: ['source'], outDir: release('bad') })
  fs.writeFileSync(path.join(result.outDir, 'SHA256SUMS'), `${'0'.repeat(64)}  ${result.artifacts[0].name}\n`)
  const steps = await verifyExports(model, result, { projectDir: out })
  assert.equal(steps.find(s => /SHA256SUMS/.test(s.name)).status, 'FAIL')
})

test('export: the checks can fail, an npm package that carries tests is caught', async t => {
  if (skipReason) return t.skip(skipReason)
  const { model, out } = built['term-todo-cli']
  const copy = path.join(tmp, 'leaky')
  fs.cpSync(out, copy, { recursive: true, filter: s => !s.includes(`${path.sep}release`) })
  const pkg = JSON.parse(fs.readFileSync(path.join(copy, 'package.json'), 'utf8'))
  pkg.files = ['dist']
  fs.writeFileSync(path.join(copy, 'package.json'), JSON.stringify(pkg, null, 2))
  const result = await exportTs(model, copy, { formats: ['npm_bin'], outDir: release('leaky') })
  const steps = await verifyExports(model, result, { projectDir: copy })
  assert.equal(steps.find(s => /nothing else it should not/.test(s.name)).status, 'FAIL')
})
