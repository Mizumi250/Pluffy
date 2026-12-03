// Builds the fixtures with the real toolchain (npm install, tsc) in a temp folder, then checks
// behavior the example checks cannot reach. Skipped, with the reason, when the npm registry
// cannot be reached.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { runInPty, ptyAvailable, KEY } from '../common/pty.js'
import { verifyCli, verifyPrompts } from '../common/verify.js'
import { generateTs } from './generator.js'
import { installAndBuild } from './build.js'
import { checkTsImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-e2e-'))
const built = {}
let skipReason = null

async function build(name) {
  const read = await readTatemono(name)
  assert.equal(read.valid, true, read.errors.join('\n'))
  const model = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
  const out = path.join(tmp, 'out', path.basename(name))
  const result = generateTs(model, out)
  const steps = await installAndBuild(out)
  return { model, out, result, steps }
}

before(async () => {
  // a throwaway project: embedded assets (one text template, one binary file), no validation on the name
  const embed = path.join(tmp, 'src-embed')
  fs.mkdirSync(path.join(embed, 'assets/templates'), { recursive: true })
  fs.writeFileSync(path.join(embed, 'assets/templates/a.txt'), 'hello {{name}} {{other}}')
  fs.writeFileSync(path.join(embed, 'assets/templates/bin.dat'), Buffer.from([0, 255, 1, 2, 0, 128]))
  fs.writeFileSync(path.join(embed, 'core.tsx'), [
    '/* @arkzen:meta\nname: embed-demo\nversion: 1.0.0\ndescription: x\nauth: false\n*/',
    '/* @arkzen:term:project\nname: embed-demo\nbinary: embed-demo\nmode: cli\nruntimes: [ts]\n*/',
    '/* @arkzen:term:prompt:p\nsteps:\n  - id: name\n    type: text\n    message: Name\n    required: true\nfallback:\n  name:\n    flag: --name\n*/',
    '/* @arkzen:term:command:make\ndescription: make files\nprompt: p\n*/',
    '/* @arkzen:term:assets\nembed: true\ntemplates:\n  - source: templates/a.txt\n    target: "{{name}}.txt"\n    variables: [name]\n  - source: templates/bin.dat\n    target: "{{name}}.dat"\n    variables: [name]\n*/',
  ].join('\n\n') + '\n')
  // a throwaway project with a TOML config and a JSON data file
  const toml = path.join(tmp, 'src-toml')
  fs.mkdirSync(toml, { recursive: true })
  fs.writeFileSync(path.join(toml, 'core.tsx'), [
    '/* @arkzen:meta\nname: toml-demo\nversion: 1.0.0\ndescription: x\nauth: false\n*/',
    '/* @arkzen:term:project\nname: toml-demo\nbinary: tomlish\nmode: cli\nruntimes: [ts]\n*/',
    '/* @arkzen:term:config\nfile: app.toml\nformat: toml\nenv_prefix: TOMLISH_\ndefaults:\n  depth: 1\nschema:\n  depth: int\n*/',
    '/* @arkzen:term:command:show\ndescription: show settings\n*/',
    '/* @arkzen:term:handler:ts:show */\nexport default function show({ config, out }) { out.json(config) }\n/* @arkzen:term:handler:ts:show:end */',
  ].join('\n\n') + '\n')
  // variants of fixtures: another seed for the game, a hybrid program with a default command
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'tatemonos')
  const snake7 = path.join(tmp, 'src-snake7')
  fs.mkdirSync(snake7, { recursive: true })
  fs.writeFileSync(path.join(snake7, 'core.tsx'), fs.readFileSync(path.join(root, 'term-snake/core.tsx'), 'utf8').replace('seed: 42', 'seed: 7'))
  const hybrid2 = path.join(tmp, 'src-hybrid2')
  fs.mkdirSync(hybrid2, { recursive: true })
  fs.writeFileSync(path.join(hybrid2, 'core.tsx'), fs.readFileSync(path.join(root, 'term-hybrid-shelf/core.tsx'), 'utf8').replace('license: MIT\n', 'license: MIT\ndefault_command: list\n'))
  for (const name of ['term-todo-cli', 'term-cli-features', 'term-cli-prompts', 'term-create-site', 'term-shelf', 'term-tui-notes', 'term-cli-data', 'term-snake', 'term-hybrid-shelf', snake7, hybrid2, embed, toml]) {
    built[path.basename(name)] = await build(name)
    const key = path.basename(name)
    const bad = built[key].steps.find(s => s.status !== 'PASS')
    if (bad && bad.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return }
    assert.equal(bad, undefined, JSON.stringify(bad))
  }
}, { timeout: 600_000 })

const cliOf = name => ({ cmd: process.execPath, prefix: [path.join(built[name].out, 'dist/src/cli.js')] })
const exec = (name, args, opts = {}) => run(process.execPath, [...cliOf(name).prefix, ...args], { env: { ...process.env, NO_COLOR: '1', ...(opts.env ?? {}) }, input: opts.input, timeoutMs: 30_000 })

for (const name of ['term-todo-cli', 'term-cli-features']) {
  test(`${name}: every verification step passes`, async t => {
    if (skipReason) return t.skip(skipReason)
    const steps = await verifyCli(built[name].model, cliOf(name))
    const failed = steps.filter(s => s.status !== 'PASS')
    assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
    assert.ok(steps.length >= 6)
  })
  test(`${name}: npm test passes`, async t => {
    if (skipReason) return t.skip(skipReason)
    const r = await run(process.execPath, [path.join(path.dirname(process.execPath), '..', 'lib/node_modules/npm/bin/npm-cli.js'), 'test'], { cwd: built[name].out })
    assert.equal(r.code, 0, r.stdout + r.stderr)
  })
  test(`${name}: nothing in the output points at Pluffy`, async t => {
    if (skipReason) return t.skip(skipReason)
    assert.deepEqual(checkTsImports(built[name].out), [])
    const text = fs.readFileSync(path.join(built[name].out, 'dist/src/cli.js'), 'utf8')
    assert.equal(/arkzen|pluffy/i.test(text), false)
  })
}

test('the default command runs when no command is given', async t => {
  if (skipReason) return t.skip(skipReason)
  const r = await exec('term-cli-features', [])
  assert.equal(r.code, 0, r.stderr)
  assert.match(r.stdout, /"ok": true/)
})

test('an alias reaches the command', async t => {
  if (skipReason) return t.skip(skipReason)
  const r = await exec('term-todo-cli', ['ls'])
  assert.equal(r.code, 0, r.stderr)
  assert.match(r.stdout, /open items/)
})

test('a nested command and a help-only group work', async t => {
  if (skipReason) return t.skip(skipReason)
  const nested = await exec('term-todo-cli', ['tag', 'add', '1', 'urgent'])
  assert.equal(nested.code, 0, nested.stderr)
  assert.match(nested.stdout, /tagged 1 with urgent/)
  const group = await exec('term-todo-cli', ['tag'])
  assert.match(group.stdout, /Usage: todo tag/)
  assert.match(group.stdout, /add/)
})

test('a missing required argument is a usage error', async t => {
  if (skipReason) return t.skip(skipReason)
  const r = await exec('term-todo-cli', ['add'])
  assert.notEqual(r.code, 0)
  assert.match(r.stderr, /missing required argument 'title'/)
})

test('standard input reaches the handler', async t => {
  if (skipReason) return t.skip(skipReason)
  const r = await exec('term-cli-features', ['upper'], { input: 'hello there' })
  assert.equal(r.code, 0, r.stderr)
  assert.equal(r.stdout, 'HELLO THERE')
})

test('a flag can come from its environment variable, and a bad value is rejected', async t => {
  if (skipReason) return t.skip(skipReason)
  const ok = await exec('term-cli-features', ['greet'], { env: { GREET_STYLE: 'fancy' } })
  assert.match(ok.stdout, /style: fancy/)
  const flagWins = await exec('term-cli-features', ['greet', '--style', 'plain'], { env: { GREET_STYLE: 'fancy' } })
  assert.match(flagWins.stdout, /style: plain/)
  const bad = await exec('term-cli-features', ['greet'], { env: { GREET_STYLE: 'weird' } })
  assert.notEqual(bad.code, 0)
})

test('boolean flags are real booleans, and a default-on switch can be turned off', async t => {
  if (skipReason) return t.skip(skipReason)
  const on = await exec('term-cli-features', ['greet'])
  assert.match(on.stdout, /color: true/)
  const off = await exec('term-cli-features', ['greet', '--no-color'])
  assert.match(off.stdout, /color: false/)
  const migrate = await exec('term-cli-features', ['db', 'migrate'])
  assert.match(migrate.stdout, /dry=false/)
})

test('repeatable flags collect and typed values are parsed', async t => {
  if (skipReason) return t.skip(skipReason)
  const r = await exec('term-cli-features', ['greet', '--tag', 'x', '--tag', 'y', '-n', '2'])
  assert.match(r.stdout, /tags: x,y/)
  assert.equal(r.stdout.match(/hello, world/g).length, 2)
  const bad = await exec('term-cli-features', ['greet', '-n', 'many'])
  assert.notEqual(bad.code, 0)
  assert.match(bad.stderr, /Expected a whole number/)
})

test('a hidden command is not in the help but still runs', async t => {
  if (skipReason) return t.skip(skipReason)
  const help = await exec('term-cli-features', ['--help'])
  assert.equal(/\bold\b/.test(help.stdout), false, help.stdout)
  assert.match(help.stdout, /greet/)
  const r = await exec('term-cli-features', ['old'])
  assert.equal(r.code, 0)
  assert.match(r.stderr, /deprecated: use status instead/)
})

test('help carries the examples, the exit codes and the stdin note', async t => {
  if (skipReason) return t.skip(skipReason)
  const deploy = await exec('term-cli-features', ['deploy', '--help'])
  assert.match(deploy.stdout, /Exit codes:/)
  assert.match(deploy.stdout, /1 {2}usage error/)
  assert.match(deploy.stdout, /\$ features deploy --env prod/)
  const upper = await exec('term-cli-features', ['upper', '--help'])
  assert.match(upper.stdout, /Reads standard input\./)
})

test('declared output kinds: table by default, JSON with --json', async t => {
  if (skipReason) return t.skip(skipReason)
  const table = await exec('term-cli-features', ['people'])
  assert.match(table.stdout, /^name +age\n/)
  const json = await exec('term-cli-features', ['people', '--json'])
  assert.deepEqual(JSON.parse(json.stdout), [{ name: 'Ada', age: 36 }, { name: 'Grace', age: 45 }])
})

test('an exit code can be returned or set with ctx.exit', async t => {
  if (skipReason) return t.skip(skipReason)
  assert.equal((await exec('term-cli-features', ['fail'])).code, 3)
  assert.equal((await exec('term-cli-features', ['die'])).code, 4)
})

test('a closed pipe is not an error', async t => {
  if (skipReason) return t.skip(skipReason)
  const r = await exec('term-cli-features', ['--help'])
  assert.equal(r.code, 0)
})

// ── prompts and scaffolders ──────────────────────────────

const ptyOf = (name, args, steps, opts = {}) => {
  const cwd = opts.cwd ?? fs.mkdtempSync(path.join(tmp, 'cwd-'))
  return runInPty({ cmd: process.execPath, args: [...cliOf(name).prefix, ...args], cwd, env: { NO_COLOR: '1', ...(opts.env ?? {}) }, cols: opts.cols ?? 80, rows: opts.rows ?? 24, timeout: opts.timeout ?? 40, steps })
    .then(r => ({ ...r, cwd }))
}
async function needPty(t) {
  if (skipReason) { t.skip(skipReason); return false }
  const can = await ptyAvailable()
  if (!can.ok) { t.skip(can.reason); return false }
  return true
}
const lastJson = text => JSON.parse(text.slice(text.indexOf('{\n')))

test('prompt commands pass their automatic checks', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const name of ['term-cli-prompts', 'term-create-site']) {
    const steps = await verifyPrompts(built[name].model, cliOf(name))
    assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [], JSON.stringify(steps, null, 2))
    assert.ok(steps.some(s => /names the missing input/.test(s.name) && s.status === 'PASS'))
  }
})

test('survey: every question type works in a terminal', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-cli-prompts', ['survey'], [
    { expect: 'Your name', send: 'ada\r' },
    { expect: 'A secret word', send: 'hunter2\r' },
    { expect: 'Your age', send: KEY.enter },
    { expect: 'Do you agree', send: KEY.enter },
    { expect: 'Pick a color', send: KEY.down + KEY.enter },
    { expect: 'Pick tags', send: KEY.space + KEY.down + KEY.space + KEY.enter },
    { expect: 'Where to look', send: KEY.enter },
    { expect: 'Pick a language', send: 'p' },
    // the list shows py before the filter has been applied, so give the filter a moment
    { expect: 'py', delay: 0.7, send: KEY.enter },
  ])
  assert.equal(r.error, null)
  assert.equal(r.exitCode, 0)
  assert.deepEqual(lastJson(r.text), { name: 'ada', secret: '***', age: 30, ok: true, color: 'blue', tags: ['a', 'b'], where: '.', lang: 'py' })
  assert.equal(r.text.includes('hunter2'), false, 'the password must not be echoed')
})

test('survey: a "when" question appears only when its condition holds', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-cli-prompts', ['survey'], [
    { expect: 'Your name', send: 'ada\r' },
    { expect: 'A secret word', send: KEY.enter },
    { expect: 'Your age', send: KEY.enter },
    { expect: 'Do you agree', send: KEY.enter },
    { expect: 'Pick a color', send: KEY.up + KEY.enter },
    { expect: 'Why red', send: 'too bright\r' },
    { expect: 'Pick tags', send: KEY.enter },
    { expect: 'Where to look', send: KEY.enter },
    { expect: 'Pick a language', send: KEY.enter },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  const out = lastJson(r.text)
  assert.equal(out.color, 'red')
  assert.equal(out.extra, 'too bright')
  assert.equal('notes' in out, false)
})

test('survey: an invalid answer is refused with the reason, and the person can fix it', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-cli-prompts', ['survey'], [
    { expect: 'Your name', send: 'BAD\r' },
    { expect: 'does not match \\^\\[a-z\\]\\+\\$', send: KEY.backspace.repeat(3) + 'ada\r' },
    { expect: 'A secret word', send: KEY.enter },
    { expect: 'Your age', send: '200\r' },
    { expect: 'must be at most 120', send: KEY.backspace.repeat(3) + '40\r' },
    { expect: 'Do you agree', send: KEY.enter },
    { expect: 'Pick a color', send: KEY.enter },
    { expect: 'Pick tags', send: KEY.enter },
    { expect: 'Where to look', send: KEY.enter },
    { expect: 'Pick a language', send: KEY.enter },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  const out = lastJson(r.text)
  assert.equal(out.name, 'ada')
  assert.equal(out.age, 40)
})

test('survey: answering no opens the notes editor', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-cli-prompts', ['survey', '--name', 'ada'], [
    { expect: 'A secret word', send: KEY.enter },
    { expect: 'Your age', send: KEY.enter },
    { expect: 'Do you agree', send: 'n\r' },
    { expect: 'Pick a color', send: KEY.enter },
    { expect: 'Pick tags', send: KEY.enter },
    { expect: 'Where to look', send: KEY.enter },
    { expect: 'Pick a language', send: KEY.enter },
    { expect: 'Notes', send: KEY.enter },
  ], { env: { EDITOR: 'true', VISUAL: 'true' } })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(lastJson(r.text).ok, false)
  assert.equal(/Your name/.test(r.text), false, 'a value given on the command line is not asked again')
})

test('survey: Ctrl+C part way through exits with 130 and prints nothing more', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-cli-prompts', ['survey'], [
    { expect: 'Your name', send: 'ada\r' },
    { expect: 'A secret word', send: KEY.ctrlC },
  ])
  assert.equal(r.exitCode, 130)
  assert.equal(/"name"/.test(r.text), false)
})

test('survey: --no-input never asks, even in a terminal', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-cli-prompts', ['survey', '--name', 'ada', '--no-input'], [])
  assert.equal(r.exitCode, 0, r.text)
  assert.equal(/Your age/.test(r.text), false)
  assert.equal(lastJson(r.text).age, 30)
  const missing = await ptyOf('term-cli-prompts', ['survey', '--no-input'], [])
  assert.equal(missing.exitCode, 1)
  assert.match(missing.text, /missing value for "name": pass --name or set SURVEY_NAME/)
})

test('survey: an environment variable supplies a value without a flag', async t => {
  if (skipReason) return t.skip(skipReason)
  const r = await exec('term-cli-prompts', ['survey'], { env: { SURVEY_NAME: 'grace', SURVEY_SECRET: 'x' } })
  assert.equal(r.code, 0, r.stderr)
  const out = JSON.parse(r.stdout)
  assert.equal(out.name, 'grace')
  assert.equal(out.secret, '***')
})

test('scaffolder: answering in a terminal writes the files with the answers filled in', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-create-site', ['create'], [
    { expect: 'Project name', send: 'my-site\r' },
    { expect: 'Pick a style', send: KEY.down + KEY.enter },
    { expect: 'Page title', send: 'My Site\r' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0)
  assert.match(r.text, /created my-site\/index\.html/)
  const html = fs.readFileSync(path.join(r.cwd, 'my-site/index.html'), 'utf8')
  assert.match(html, /data-style="dark"/)
  assert.match(html, /<title>My Site<\/title>/)
  assert.match(html, /<h1>my-site<\/h1>/)
})

test('scaffolder: a skipped question leaves its placeholder empty', async t => {
  if (!await needPty(t)) return
  const r = await ptyOf('term-create-site', ['create'], [
    { expect: 'Project name', send: 'plain-one\r' },
    { expect: 'Pick a style', send: KEY.enter },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(/Page title/.test(r.text), false)
  assert.match(fs.readFileSync(path.join(r.cwd, 'plain-one/index.html'), 'utf8'), /<title><\/title>/)
})

test('scaffolder: it will not overwrite without --force', async t => {
  if (skipReason) return t.skip(skipReason)
  const cwd = fs.mkdtempSync(path.join(tmp, 'cwd-'))
  const run1 = await run(process.execPath, [...cliOf('term-create-site').prefix, 'create', '--name', 'twice'], { cwd })
  assert.equal(run1.code, 0, run1.stderr)
  fs.writeFileSync(path.join(cwd, 'twice/index.html'), 'edited by hand')
  const run2 = await run(process.execPath, [...cliOf('term-create-site').prefix, 'create', '--name', 'twice'], { cwd })
  assert.equal(run2.code, 1)
  assert.match(run2.stderr, /already exists: twice\/index\.html \(use --force to overwrite\)/)
  assert.equal(fs.readFileSync(path.join(cwd, 'twice/index.html'), 'utf8'), 'edited by hand')
  const run3 = await run(process.execPath, [...cliOf('term-create-site').prefix, 'create', '--name', 'twice', '--force'], { cwd })
  assert.equal(run3.code, 0, run3.stderr)
  assert.match(fs.readFileSync(path.join(cwd, 'twice/index.html'), 'utf8'), /<h1>twice<\/h1>/)
})

test('embedded assets: text templates are filled in, other braces stay, binary files are copied byte for byte', async t => {
  if (skipReason) return t.skip(skipReason)
  const cwd = fs.mkdtempSync(path.join(tmp, 'cwd-'))
  const r = await run(process.execPath, [...cliOf('src-embed').prefix, 'make', '--name', 'demo'], { cwd })
  assert.equal(r.code, 0, r.stderr)
  assert.equal(fs.readFileSync(path.join(cwd, 'demo.txt'), 'utf8'), 'hello demo {{other}}')
  assert.deepEqual([...fs.readFileSync(path.join(cwd, 'demo.dat'))], [0, 255, 1, 2, 0, 128])
  assert.equal(fs.existsSync(path.join(built['src-embed'].out, 'assets')), false, 'nothing is shipped beside the code')
})

test('a template can never write outside the current folder', async t => {
  if (skipReason) return t.skip(skipReason)
  const cwd = fs.mkdtempSync(path.join(tmp, 'cwd-'))
  fs.mkdirSync(path.join(cwd, 'inner'))
  const r = await run(process.execPath, [...cliOf('src-embed').prefix, 'make', '--name', '../escaped'], { cwd: path.join(cwd, 'inner') })
  assert.equal(r.code, 1)
  assert.match(r.stderr, /outside the current folder/)
  assert.equal(fs.existsSync(path.join(cwd, 'escaped.txt')), false)
})

// ── terminal UIs ─────────────────────────────────────────

const dataDirFor = (binary, over = {}) => ({ [`${binary.toUpperCase()}_DATA_DIR`]: over.dir })
const freshData = () => fs.mkdtempSync(path.join(tmp, 'data-'))
const book = (id, title, extra = {}) => ({ id, title, author: '', read: false, shelf: 'home', ...extra })
const seedBooks = (dir, titles) => fs.writeFileSync(path.join(dir, 'books.json'), JSON.stringify(titles.map((t, i) => book(i + 1, t))))
const readBooks = dir => JSON.parse(fs.readFileSync(path.join(dir, 'books.json'), 'utf8'))
const CTRL_S = '\u0013'

async function shelf(steps, { dir = freshData(), env = {}, rows = 30, cols = 100 } = {}) {
  const r = await ptyOf('term-shelf', [], steps, { env: { SHELF_DATA_DIR: dir, TERM: 'xterm-256color', ...env }, cols, rows })
  return { ...r, dir }
}
const withSize = (cols, rows) => ({ cols, rows })

test('shelf: add a record with the form, and it is saved to the file', async t => {
  if (!await needPty(t)) return
  const r = await shelf([
    { expect: 'books \\(1\\)', delay: 0.4, send: 'n' },
    { expect: 'New record', send: 'Emma' },
    { expect: 'Emma', send: '\t' },
    { expect: 'author', send: 'Jane Austen\t' },
    { expect: 'Jane Austen', send: ' ' },
    { expect: '\\[x\\] yes', send: '\t' },
    { expect: 'shelf', send: KEY.right },
    { expect: 'library', send: CTRL_S },
    { expect: 'added', delay: 0.3, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0)
  const rows = readBooks(r.dir)
  assert.equal(rows.length, 2)
  assert.deepEqual(rows[1], { id: 2, title: 'Emma', author: 'Jane Austen', read: true, shelf: 'library' })
})

test('shelf: an invalid record is refused with the reason and fixed in place', async t => {
  if (!await needPty(t)) return
  const r = await shelf([
    { expect: 'books \\(1\\)', delay: 0.4, send: 'n' },
    { expect: 'New record', send: CTRL_S },
    { expect: 'title is required', send: 'Fixed' },
    { expect: 'Fixed', send: CTRL_S },
    { expect: 'added', delay: 0.3, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.deepEqual(readBooks(r.dir).map(b => b.title), ['Dune', 'Fixed'])
})

test('shelf: edit changes a record and keeps its id, both with e and with enter', async t => {
  if (!await needPty(t)) return
  const r = await shelf([
    { expect: 'books \\(1\\)', delay: 0.4, send: 'e' },
    { expect: 'Edit record', send: KEY.backspace.repeat(4) + 'Dune II' },
    { expect: 'Dune II', send: CTRL_S },
    { expect: 'saved', delay: 0.3, send: '\r' },
    { expect: 'Edit record', send: KEY.escape },
    { expect: 'books \\(1\\)', delay: 0.3, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.deepEqual(readBooks(r.dir).map(b => [b.id, b.title]), [[1, 'Dune II']])
})

test('shelf: delete asks first, n keeps the record, y removes it', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  seedBooks(dir, ['Keep', 'Drop'])
  const r = await shelf([
    { expect: 'books \\(2\\)', delay: 0.4, send: 'd' },
    { expect: 'Delete this books record', send: 'n' },
    { expect: 'books \\(2\\)', delay: 0.3, send: 'd' },
    { expect: 'Delete this books record', send: 'y' },
    { expect: 'deleted', delay: 0.3, send: 'q' },
  ], { dir })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.deepEqual(readBooks(dir).map(b => b.title), ['Keep'])
})

test('shelf: search filters the table live, enter keeps the filter, esc clears it', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  seedBooks(dir, ['Alpha', 'Beta', 'Gamma'])
  const r = await shelf([
    { expect: 'books \\(3\\)', delay: 0.4, send: '/' },
    { expect: 'enter keeps the filter', send: 'bet' },
    { expect: 'filter \"bet\"', send: '\r' },
    { expect: 'books \\(1\\) · filter', delay: 0.3, send: '/' },
    { expect: 'enter keeps the filter', send: KEY.escape },
    { expect: 'books \\(3\\)', delay: 0.3, send: 'q' },
  ], { dir })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0)
})

test('shelf: sort cycles through the sortable fields and directions', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  seedBooks(dir, ['Beta', 'Alpha', 'Gamma'])
  const r = await shelf([
    { expect: 'books \\(3\\)', delay: 0.4, send: 's' },
    { expect: 'sorted by title ascending', send: 's' },
    { expect: 'sorted by title descending', delay: 0.2, send: 'e' },
    { expect: 'Gamma', send: KEY.escape },
    { expect: 'books', delay: 0.3, send: 's' },
    { expect: 'sorted the default way', delay: 0.2, send: 'q' },
  ], { dir })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
})

test('shelf: vim keys move the selection, and g and G jump to the ends', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  seedBooks(dir, ['Alpha', 'Beta', 'Gamma'])
  const r = await shelf([
    { expect: 'books \\(3\\)', delay: 0.4, send: 'G' },
    { expect: 'books', delay: 0.3, send: 'e' },
    { expect: 'Gamma', send: KEY.escape },
    { expect: 'books', delay: 0.3, send: 'g' },
    { expect: 'books', delay: 0.3, send: 'j' },
    { expect: 'books', delay: 0.3, send: 'e' },
    { expect: 'Beta', send: KEY.escape },
    { expect: 'books', delay: 0.3, send: 'k' },
    { expect: 'books', delay: 0.3, send: 'e' },
    { expect: 'Alpha', send: KEY.escape },
    { expect: 'books', delay: 0.3, send: 'q' },
  ], { dir })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
})

test('shelf: the help overlay lists the keys, any key closes it', async t => {
  if (!await needPty(t)) return
  const r = await shelf([
    { expect: 'books \\(1\\)', delay: 0.4, send: '?' },
    { expect: 'Keys', send: 'x' },
    { expect: 'books', delay: 0.3, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  const overlay = r.text.slice(r.text.indexOf('Keys'))
  assert.match(overlay, /new\s+n/)
  assert.match(overlay, /quit\s+q\s+ctrl\+c/)
  assert.match(overlay, /down\s+j down/)
})

test('shelf: the help overlay fits a small terminal', async t => {
  if (!await needPty(t)) return
  const r = await shelf([
    { expect: 'books \\(1\\)', delay: 0.4, send: '?' },
    { expect: 'Keys', delay: 0.3, send: 'x' },
    { expect: 'books', delay: 0.3, send: 'q' },
  ], { rows: 20, cols: 64 })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  const frame = r.text.slice(r.text.indexOf('Keys'))
  assert.match(frame, /quit/)
  assert.match(frame, /press any key/)
})

test('shelf: ctrl+c quits, and so does tab to the form and back', async t => {
  if (!await needPty(t)) return
  const r = await shelf([
    { expect: 'books \\(1\\)', delay: 0.4, send: '\t' },
    { expect: 'books', delay: 0.3, send: '\u001b[Z' },
    { expect: 'books', delay: 0.3, send: '\u0003' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0)
  assert.ok(r.output.includes('\u001b[?1049l'), 'the alternate screen was left')
})

test('shelf: color follows the terminal: truecolor, the 16 color fallback, and NO_COLOR', async t => {
  if (!await needPty(t)) return
  const quit = [{ expect: 'books \\(1\\)', delay: 0.5, send: 'q' }]
  const rich = await shelf(quit, { env: { COLORTERM: 'truecolor', TERM: 'xterm-256color', NO_COLOR: null } })
  assert.ok(rich.output.includes('38;2;122;154;109'), 'the primary role is moss, #7a9a6d')
  const basic = await shelf(quit, { env: { COLORTERM: null, TERM: 'xterm', NO_COLOR: null } })
  assert.ok(basic.output.includes('\u001b[32m'), 'the fallback for moss is green')
  assert.equal(basic.output.includes('38;2;'), false)
  const none = await shelf(quit, { env: { NO_COLOR: '1', COLORTERM: 'truecolor' } })
  assert.equal(/\u001b\[3[0-8]/.test(none.output), false, 'no color codes at all')
  assert.match(none.text, /▸ Dune/, 'the selection is still visible')
})

test('shelf: a damaged data file is reported, not overwritten', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  fs.writeFileSync(path.join(dir, 'books.json'), '{oops')
  const r = await shelf([], { dir })
  assert.equal(r.exitCode, 1)
  assert.match(r.text, /cannot read .*books\.json/)
  assert.equal(fs.readFileSync(path.join(dir, 'books.json'), 'utf8'), '{oops')
})

test('shelf: without a terminal it prints the records', async t => {
  if (skipReason) return t.skip(skipReason)
  const dir = freshData()
  seedBooks(dir, ['Alpha', 'Beta'])
  const r = await exec('term-shelf', [], { env: { SHELF_DATA_DIR: dir } })
  assert.equal(r.code, 0, r.stderr)
  assert.match(r.stdout, /^title +author +read\n/)
  assert.match(r.stdout, /Alpha/)
  assert.match(r.stdout, /Beta/)
})

// ── the notes fixture: lists, text, two screens, ascii, no alternate screen, jsonl, soft delete ──

const notesDir = () => fs.mkdtempSync(path.join(tmp, 'notes-'))
async function notes(steps, { dir = notesDir(), env = {} } = {}) {
  const r = await ptyOf('term-tui-notes', [], steps, { env: { NOTES_DATA_DIR: dir, ...env }, cols: 100, rows: 30 })
  return { ...r, dir }
}
const readNotes = dir => fs.readFileSync(path.join(dir, 'notes.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))

test('notes: ascii borders and marker, and the alternate screen is not used', async t => {
  if (!await needPty(t)) return
  const r = await notes([{ expect: 'Notes', delay: 0.5, send: 'q' }])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.match(r.text, /\+-{10,}\+/)
  assert.equal(/[╭╮╰╯─│]/.test(r.text), false, 'no box drawing characters')
  assert.match(r.text, /> Another note/)
  assert.equal(r.output.includes('\u001b[?1049h'), false)
})

test('notes: the list picks a note and the text pane shows its body', async t => {
  if (!await needPty(t)) return
  const r = await notes([
    { expect: 'Second body', delay: 0.4, send: KEY.down },
    { expect: 'Hello from the seed', send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
})

test('notes: next_screen and prev_screen switch screens', async t => {
  if (!await needPty(t)) return
  const r = await notes([
    { expect: 'Notes', delay: 0.4, send: ']' },
    { expect: 'Edit notes', send: '[' },
    { expect: 'Notes', delay: 0.3, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.match(r.text, /\(1\/2\)/)
})

test('notes: new on a screen with no form says so instead of failing', async t => {
  if (!await needPty(t)) return
  const r = await notes([
    { expect: 'Notes', delay: 0.4, send: 'n' },
    { expect: 'this screen has no form for notes', send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
})

test('notes: every field type is checked, errors are listed, and a fixed record is saved', async t => {
  if (!await needPty(t)) return
  const r = await notes([
    { expect: 'Notes', delay: 0.4, send: ']' },
    { expect: 'Edit notes', send: 'n' },
    { expect: 'New record', send: 'Third\t' },
    { expect: 'body', send: 'some text\t' },
    { expect: 'pinned', send: ' \t' },
    { expect: 'tags', send: 'a, b\t' },
    { expect: 'due', send: '31/01/2026\t' },
    { expect: 'count', send: '12' + CTRL_S },
    { expect: 'date like 2026-01-31', send: '' },
    { expect: 'at most 9', send: '\u0015' + '3' + '\u001b[Z' + '\u0015' + '2026-01-31' + CTRL_S },
    { expect: 'added', delay: 0.3, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  const saved = readNotes(r.dir).find(n => n.title === 'Third')
  assert.deepEqual({ ...saved, id: undefined }, { id: undefined, title: 'Third', body: 'some text', pinned: true, tags: ['a', 'b'], due: '2026-01-31', count: 3 })
})

test('notes: soft delete keeps the record in the file but hides it', async t => {
  if (!await needPty(t)) return
  const r = await notes([
    { expect: 'Notes', delay: 0.4, send: ']' },
    { expect: 'Edit notes', send: 'd' },
    { expect: 'Delete this notes record', send: 'y' },
    { expect: 'deleted', delay: 0.3, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  const lines = readNotes(r.dir)
  assert.equal(lines.length, 2, 'both records are still in the file')
  assert.equal(lines.filter(n => n.deleted).length, 1)
  assert.match(r.text, /notes \(1\)/)
})

// ── command line programs with data and settings ─────────

function dirs() {
  const base = fs.mkdtempSync(path.join(tmp, 'tasks-'))
  const data = path.join(base, 'data'), config = path.join(base, 'config')
  fs.mkdirSync(data); fs.mkdirSync(config)
  return { data, config, env: { TASKS_DATA_DIR: data, TASKS_CONFIG_DIR: config } }
}

test('tasks: records are added, listed, found, updated and kept in a jsonl file', async t => {
  if (skipReason) return t.skip(skipReason)
  const d = dirs()
  assert.match((await exec('term-cli-data', ['add', 'buy milk'], { env: d.env })).stdout, /added 1/)
  assert.match((await exec('term-cli-data', ['add', 'call mum'], { env: d.env })).stdout, /added 2/)
  const list = await exec('term-cli-data', ['list'], { env: d.env })
  assert.match(list.stdout, /^id +title +done\n/, list.stdout)
  assert.match(list.stdout, /buy milk/)
  assert.match(list.stdout, /call mum/)
  assert.equal((await exec('term-cli-data', ['list', '--find', 'MUM'], { env: d.env })).stdout.includes('buy milk'), false)
  assert.match((await exec('term-cli-data', ['done', '1'], { env: d.env })).stdout, /done 1/)
  const lines = fs.readFileSync(path.join(d.data, 'tasks.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))
  assert.deepEqual(lines.map(l => [l.id, l.title, l.done]), [[1, 'buy milk', true], [2, 'call mum', false]])
  const missing = await exec('term-cli-data', ['done', '99'], { env: d.env })
  assert.equal(missing.code, 1)
  assert.match(missing.stderr, /no task 99/)
  const refused = await exec('term-cli-data', ['add', ''], { env: d.env })
  assert.equal(refused.code, 1)
  assert.match(refused.stderr, /title is required/)
})

test('tasks: settings come from defaults, then the yaml file, then the environment, then flags', async t => {
  if (skipReason) return t.skip(skipReason)
  const d = dirs()
  for (const n of ['a', 'b', 'c']) await exec('term-cli-data', ['add', n], { env: d.env })
  const rows = async (args, env = {}) => (await exec('term-cli-data', ['list', ...args], { env: { ...d.env, ...env } })).stdout.trim().split('\n').length - 1
  assert.equal(await rows([]), 3, 'the default limit of 5 shows all three')
  fs.writeFileSync(path.join(d.config, 'tasks.yaml'), 'limit: 2\ngreeting: hi\n')
  assert.equal(await rows([]), 2, 'the file lowers it')
  assert.equal(await rows([], { TASKS_LIMIT: '1' }), 1, 'the environment beats the file')
  assert.equal(await rows(['--limit', '3'], { TASKS_LIMIT: '1' }), 3, 'a flag beats the environment')
  const settings = JSON.parse((await exec('term-cli-data', ['settings'], { env: { ...d.env, TASKS_LOUD: 'yes' } })).stdout)
  assert.deepEqual(settings, { limit: 2, greeting: 'hi', loud: true })
})

test('tasks: a broken settings file is reported by path, and data is only opened when used', async t => {
  if (skipReason) return t.skip(skipReason)
  const d = dirs()
  fs.writeFileSync(path.join(d.config, 'tasks.yaml'), 'limit: [1\n')
  const bad = await exec('term-cli-data', ['settings'], { env: d.env })
  assert.equal(bad.code, 1)
  assert.match(bad.stderr, /cannot read .*tasks\.yaml/)
  fs.writeFileSync(path.join(d.config, 'tasks.yaml'), 'limit: 4\n')
  fs.writeFileSync(path.join(d.data, 'tasks.jsonl'), 'not json\n')
  const settings = await exec('term-cli-data', ['settings'], { env: d.env })
  assert.equal(settings.code, 0, 'settings does not touch the damaged data file')
  assert.equal(JSON.parse(settings.stdout).limit, 4)
  const list = await exec('term-cli-data', ['list'], { env: d.env })
  assert.equal(list.code, 1)
  assert.match(list.stderr, /cannot read .*tasks\.jsonl/)
})

test('toml settings are read, typed by the schema, and overridden by the environment', async t => {
  if (skipReason) return t.skip(skipReason)
  const cfg = fs.mkdtempSync(path.join(tmp, 'toml-'))
  fs.writeFileSync(path.join(cfg, 'app.toml'), 'depth = 3\nname = "from toml"\n[nested]\nok = true\n')
  const env = { TOMLISH_CONFIG_DIR: cfg }
  const r = await exec('src-toml', ['show'], { env })
  assert.equal(r.code, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), { depth: 3, name: 'from toml', nested: { ok: true } })
  assert.equal(JSON.parse((await exec('src-toml', ['show'], { env: { ...env, TOMLISH_DEPTH: '9' } })).stdout).depth, 9)
})

// ── a game ───────────────────────────────────────────────

const snakeEnv = (dir, extra = {}) => ({ SNAKE_DATA_DIR: dir, ...extra })
async function snake(steps, { dir = freshData(), cols = 60, rows = 24, env = {}, name = 'term-snake' } = {}) {
  const r = await ptyOf(name, [], steps, { env: snakeEnv(dir, env), cols, rows, timeout: 25 })
  return { ...r, dir }
}

test('snake: it draws a bordered playfield with a title, the score and the keys', async t => {
  if (!await needPty(t)) return
  const r = await snake([{ expect: 'Score 0', delay: 0.2, send: 'q' }])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0)
  assert.match(r.text, /Snake/)
  assert.match(r.text, /╭─{30}╮/)
  assert.match(r.text, /Score 0  Best 0/)
  assert.match(r.text, /@/)
  assert.match(r.text, /\*/)
  assert.match(r.text, /p pause {2}q quit/)
})

test('snake: left alone it runs into the wall, says game over, and restarts with r', async t => {
  if (!await needPty(t)) return
  const r = await snake([
    { expect: 'Score 0', send: '' },
    { expect: 'GAME OVER', send: '' },
    { expect: 'press r to restart', delay: 0.3, send: 'r' },
    { expect: 'GAME OVER', send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0, 'the second game over came from a fresh game')
})

test('snake: pause really stops the game, and the picture says so', async t => {
  if (!await needPty(t)) return
  // left alone the snake hits the wall in about 1.3 seconds, so 2.5 seconds paused would show GAME OVER if it still ran
  const r = await snake([
    { expect: 'Score 0', send: 'p' },
    { expect: 'PAUSED', delay: 2.5, send: 'q' },
  ])
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0)
  assert.equal(r.text.includes('GAME OVER'), false, 'the game kept running while paused')
})

test('snake: quit with q or ctrl+c, and the terminal is put back', async t => {
  if (!await needPty(t)) return
  for (const key of ['q', '\u0003']) {
    const r = await snake([{ expect: 'Score 0', delay: 0.2, send: key }])
    assert.equal(r.error, null, `${r.error}\n${r.text}`)
    assert.equal(r.exitCode, 0)
    assert.ok(r.output.lastIndexOf('\u001b[?1049l') > r.output.lastIndexOf('\u001b[?1049h'), 'the alternate screen was left')
    assert.ok(r.output.lastIndexOf('\u001b[?25h') > r.output.lastIndexOf('\u001b[?25l'), 'the cursor is back')
  }
})

test('snake: a terminal smaller than the playfield says how big it must be', async t => {
  if (!await needPty(t)) return
  const r = await snake([{ expect: 'Terminal too small: 32x16', send: '\u0003' }], { cols: 31, rows: 20 })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
})

test('snake: without a terminal it prints the first picture, the same every time for one seed', async t => {
  if (skipReason) return t.skip(skipReason)
  const first = await exec('term-snake', [], { env: snakeEnv(freshData()) })
  const again = await exec('term-snake', [], { env: snakeEnv(freshData()) })
  assert.equal(first.code, 0, first.stderr)
  assert.equal(first.stdout, again.stdout, 'a seeded game starts the same way')
  const lines = first.stdout.split('\n')
  assert.match(lines[0], /^Score 0 {2}Best 0/)
  assert.equal(lines.filter(l => l.includes('@')).length, 1)
  assert.equal((first.stdout.match(/\*/g) ?? []).length, 1, 'one piece of food')
  assert.match(first.stdout, /oo@/)
  const other = await exec('src-snake7', [], { env: snakeEnv(freshData()) })
  assert.notEqual(first.stdout, other.stdout, 'a different seed puts the food somewhere else')
})

test('snake: the compiled game can be played to the food, and its best score is saved and loaded', async t => {
  if (skipReason) return t.skip(skipReason)
  const dist = path.join(built['term-snake'].out, 'dist/src')
  const { GameSession } = await import(pathToFileURL(path.join(dist, 'tui/game-core.js')).href)
  const { game, loop, keymaps } = await import(pathToFileURL(path.join(dist, 'tui/defs.js')).href)
  const file = path.join(freshData(), 'best.json')
  const store = { load: () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined), save: v => fs.writeFileSync(file, JSON.stringify(v)) }
  const play = () => new GameSession({ loop, module: game, keymaps, width: loop.size.width, height: loop.size.height, store })
  const s = play()
  assert.equal(s.state.best, 0)
  // steer toward the food: first the row, then the column
  for (let i = 0; i < 80 && s.state.score === 0 && !s.state.over; i++) {
    const { snake, food } = s.state
    const head = snake[0]
    s.press(head.y !== food.y ? (food.y < head.y ? 'up' : 'down') : (food.x < head.x ? 'left' : 'right'))
    s.tick(s.step(0))
  }
  assert.equal(s.state.score, 1, 'it ate the first piece of food')
  assert.equal(s.state.snake.length, 4, 'and grew')
  assert.equal(fs.existsSync(file), false, 'nothing is saved while the game is still on')
  for (let i = 0; i < 80 && !s.state.over; i++) s.tick(s.step(0))
  assert.equal(s.state.over, true, 'left alone it hits a wall')
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { best: 1 })
  assert.equal(play().state.best, 1, 'the next game starts knowing the best score')
  s.press('r'); s.tick(s.step(0))
  assert.equal(s.state.over, false, 'r starts again')
  assert.equal(s.state.score, 0)
  assert.equal(s.state.best, 1)
})

test('snake: it cannot turn back on itself', async t => {
  if (skipReason) return t.skip(skipReason)
  const dist = path.join(built['term-snake'].out, 'dist/src')
  const { GameSession } = await import(pathToFileURL(path.join(dist, 'tui/game-core.js')).href)
  const { game, loop, keymaps } = await import(pathToFileURL(path.join(dist, 'tui/defs.js')).href)
  const s = new GameSession({ loop, module: game, keymaps, width: 30, height: 12, store: { load: () => undefined, save: () => {} } })
  s.press('left'); s.tick(s.step(0))
  assert.equal(s.state.dir, 'right', 'a reversal is ignored')
  s.press('up'); s.tick(s.step(0))
  assert.equal(s.state.dir, 'up')
  assert.equal(s.state.over, false)
})

// ── hybrid: commands and a terminal UI over the same data ──

const hybridEnv = (dir, extra = {}) => ({ HSHELF_DATA_DIR: dir, ...extra })

test('hybrid: the commands and the terminal UI share one data file', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  const add = await exec('term-hybrid-shelf', ['add', 'Dune', '--author', 'Herbert'], { env: hybridEnv(dir) })
  assert.equal(add.code, 0, add.stderr)
  assert.match(add.stdout, /added 1/)
  const list = await exec('term-hybrid-shelf', ['list'], { env: hybridEnv(dir) })
  assert.match(list.stdout, /title +author/)
  assert.match(list.stdout, /Dune +Herbert/)
  const r = await ptyOf('term-hybrid-shelf', ['--tui'], [
    { expect: 'books \\(1\\)', delay: 0.4, send: 'e' },
    { expect: 'Edit record', send: KEY.backspace.repeat(4) + 'Dune II' },
    { expect: 'Dune II', send: CTRL_S },
    { expect: 'saved', delay: 0.3, send: 'q' },
  ], { env: hybridEnv(dir), cols: 100, rows: 30 })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.equal(r.exitCode, 0)
  assert.match(r.text, /Dune/)
  const after = await exec('term-hybrid-shelf', ['list'], { env: hybridEnv(dir) })
  assert.match(after.stdout, /Dune II +Herbert/, 'the command sees what the terminal UI saved')
})

test('hybrid: running with nothing to do opens the terminal UI, and --help lists the flag', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  await exec('term-hybrid-shelf', ['add', 'Emma'], { env: hybridEnv(dir) })
  const r = await ptyOf('term-hybrid-shelf', [], [{ expect: 'books \\(1\\)', delay: 0.4, send: 'q' }], { env: hybridEnv(dir), cols: 100, rows: 30 })
  assert.equal(r.error, null, `${r.error}\n${r.text}`)
  assert.ok(r.output.includes('\u001b[?1049h'), 'it opened the terminal UI')
  const help = await exec('term-hybrid-shelf', ['--help'])
  assert.match(help.stdout, /--tui +Open the terminal UI/)
  assert.match(help.stdout, /add \[options\] <title>/)
})

test('hybrid: without a terminal the flag prints the data, like a terminal UI program does', async t => {
  if (skipReason) return t.skip(skipReason)
  const dir = freshData()
  await exec('term-hybrid-shelf', ['add', 'Emma'], { env: hybridEnv(dir) })
  const r = await exec('term-hybrid-shelf', ['--tui'], { env: hybridEnv(dir) })
  assert.equal(r.code, 0, r.stderr)
  assert.match(r.stdout, /^title +author\n/)
  assert.match(r.stdout, /Emma/)
})

test('hybrid: with a default command, running with nothing runs it, and the flag still opens the terminal UI', async t => {
  if (!await needPty(t)) return
  const dir = freshData()
  await exec('src-hybrid2', ['add', 'Kim'], { env: hybridEnv(dir) })
  const plain = await ptyOf('src-hybrid2', [], [], { env: hybridEnv(dir), cols: 100, rows: 30 })
  assert.equal(plain.exitCode, 0, plain.text)
  assert.match(plain.text, /Kim/)
  assert.equal(plain.output.includes('\u001b[?1049h'), false, 'the default command ran, not the terminal UI')
  const tui = await ptyOf('src-hybrid2', ['--tui'], [{ expect: 'books \\(1\\)', delay: 0.4, send: 'q' }], { env: hybridEnv(dir), cols: 100, rows: 30 })
  assert.equal(tui.error, null, `${tui.error}\n${tui.text}`)
  assert.ok(tui.output.includes('\u001b[?1049h'))
})
