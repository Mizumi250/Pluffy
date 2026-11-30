// Unit tests for the support code that is copied into generated projects. They run the template
// sources directly, so no npm install is needed.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { register } from 'tsx/esm/api'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const T = path.join(HERE, 'templates')
let data, keys, theme, layout, config
before(async () => {
  register()
  data = await import(path.join(T, 'data.ts'))
  keys = await import(path.join(T, 'tui/keys.ts'))
  theme = await import(path.join(T, 'tui/theme.ts'))
  layout = await import(path.join(T, 'tui/layout.ts'))
  // the config template has two placeholders; fill them the way the generator does
  const src = fs.readFileSync(path.join(T, 'config.ts'), 'utf8').replace('/*__CONFIG_IMPORTS__*/', '').replace('/*__CONFIG_FORMATS__*/', '')
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-cfg-')), 'config.ts')
  fs.writeFileSync(file, src)
  config = await import(file)
})

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-data-'))
const field = (name, type = 'string', over = {}) => ({ name, type, ...over })
const def = (over = {}) => ({
  name: 'books', storage: 'json', file: 'books.json', location: 'xdg', id: 'auto', sort: null, softDelete: false, seed: [],
  fields: [field('title', 'string', { required: true, searchable: true }), field('author'), field('read', 'bool', { default: false }), field('pages', 'int')],
  ...over,
})

// ── data ─────────────────────────────────────────────────

test('data: records get automatic ids and survive a reload', () => {
  const dir = tmp()
  const store = new data.Store(def(), dir)
  const a = store.add({ title: 'Dune' }).record
  const b = store.add({ title: 'Emma' }).record
  assert.deepEqual([a.id, b.id], [1, 2])
  assert.deepEqual(new data.Store(def(), dir).all().map(r => r.title), ['Dune', 'Emma'])
})

test('data: seed records are written once, on the first load', () => {
  const dir = tmp()
  const d = def({ seed: [{ title: 'Seed' }] })
  assert.equal(new data.Store(d, dir).all().length, 1)
  const again = new data.Store(d, dir)
  again.add({ title: 'Two' })
  assert.equal(new data.Store(d, dir).all().length, 2, 'the seed is not added again')
})

test('data: jsonl keeps one record per line', () => {
  const dir = tmp()
  const d = def({ storage: 'jsonl', file: 'books.jsonl' })
  const store = new data.Store(d, dir)
  store.add({ title: 'A' }); store.add({ title: 'B' })
  const lines = fs.readFileSync(path.join(dir, 'books.jsonl'), 'utf8').trim().split('\n')
  assert.equal(lines.length, 2)
  assert.equal(JSON.parse(lines[1]).title, 'B')
  assert.equal(new data.Store(d, dir).all().length, 2)
})

test('data: validation reports every problem and nothing is saved', () => {
  const dir = tmp()
  const d = def({ fields: [field('title', 'string', { required: true }), field('pages', 'int', { validate: { min: 1, max: 1000 } }), field('kind', 'choice', { choices: ['a', 'b'] }), field('on', 'date'), field('tags', 'tags')] })
  const store = new data.Store(d, dir)
  const r = store.add({ pages: 0, kind: 'z', on: '31/01/2026', tags: [1] })
  assert.equal(r.problems.length, 5, r.problems.join(' | '))
  assert.equal(fs.existsSync(path.join(dir, 'books.json')), false)
  assert.ok(r.problems.some(p => /title is required/.test(p)))
  assert.ok(r.problems.some(p => /at least 1/.test(p)))
  assert.ok(r.problems.some(p => /one of: a, b/.test(p)))
  assert.ok(r.problems.some(p => /date like 2026-01-31/.test(p)))
})

test('data: update keeps the id, remove deletes, and a missing record is reported', () => {
  const store = new data.Store(def(), tmp())
  const { record } = store.add({ title: 'Old' })
  assert.equal(store.update(record.id, { title: 'New', id: 99 }).record.id, record.id)
  assert.equal(store.get(record.id).title, 'New')
  assert.equal(store.remove(record.id), true)
  assert.equal(store.remove(record.id), false)
  assert.deepEqual(store.update(5, { title: 'x' }).problems, ['that record no longer exists'])
})

test('data: soft delete hides the record but keeps it in the file', () => {
  const dir = tmp()
  const d = def({ softDelete: true })
  const store = new data.Store(d, dir)
  const { record } = store.add({ title: 'Keep me' })
  store.remove(record.id)
  assert.equal(store.all().length, 0)
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'books.json'), 'utf8'))[0].deleted, true)
})

test('data: a natural key must be unique', () => {
  const d = def({ id: 'title' })
  const store = new data.Store(d, tmp())
  assert.ok(store.add({ title: 'Dune' }).record)
  assert.match(store.add({ title: 'Dune' }).problems[0], /title "Dune" is already used/)
  assert.equal(store.get('Dune').title, 'Dune')
})

test('data: search looks in searchable fields, sort handles numbers, text and direction', () => {
  const store = new data.Store(def(), tmp())
  for (const r of [{ title: 'Beta', author: 'Zed', pages: 10 }, { title: 'alpha', author: 'Ann', pages: 200 }, { title: 'Gamma', pages: 30 }]) store.add(r)
  assert.deepEqual(store.find('ALP').map(r => r.title), ['alpha'])
  assert.deepEqual(store.find('zed').length, 0, 'author is not searchable, title is the only marked field')
  assert.deepEqual(store.find('', 'title').map(r => r.title), ['alpha', 'Beta', 'Gamma'])
  assert.deepEqual(store.find('', '-pages').map(r => r.pages), [200, 30, 10])
  assert.deepEqual(store.find('', 'author').map(r => r.title), ['alpha', 'Beta', 'Gamma'], 'empty values sort last')
})

test('data: a corrupt file is reported with its path, not swallowed', () => {
  const dir = tmp()
  fs.writeFileSync(path.join(dir, 'books.json'), '{not json')
  assert.throws(() => new data.Store(def(), dir), /cannot read .*books\.json/)
})

test('data: input parsing turns typed text into values', () => {
  assert.deepEqual(data.parseInput(field('n', 'int'), ' 42 '), { value: 42 })
  assert.match(data.parseInput(field('n', 'int'), '4.2').error, /whole number/)
  assert.deepEqual(data.parseInput(field('f', 'float'), '2.5'), { value: 2.5 })
  assert.deepEqual(data.parseInput(field('t', 'tags'), 'a, b ,,c'), { value: ['a', 'b', 'c'] })
  assert.deepEqual(data.parseInput(field('b', 'bool'), 'Yes'), { value: true })
  assert.deepEqual(data.parseInput(field('s'), ''), { value: undefined })
})

test('data: the data folder honours the override, the location and XDG', () => {
  assert.equal(data.dataDir('shelf', 'xdg', { SHELF_DATA_DIR: '/x/y' }), path.resolve('/x/y'))
  assert.equal(data.dataDir('my-tool', 'xdg', { MY_TOOL_DATA_DIR: '/z' }), path.resolve('/z'))
  assert.equal(data.dataDir('shelf', 'xdg', { XDG_DATA_HOME: '/data' }), path.join('/data', 'shelf'))
  assert.equal(data.dataDir('shelf', 'cwd', {}), process.cwd())
})

// ── config ───────────────────────────────────────────────

const cdef = (over = {}) => ({ file: 'app.json', format: 'json', location: 'xdg', envPrefix: 'APP_', defaults: { size: 10, name: 'x' }, schema: { size: 'int', loud: 'bool' }, flagsOverride: true, ...over })

test('config: defaults, then the file, then the environment, then flags', () => {
  const dir = tmp()
  fs.writeFileSync(path.join(dir, 'app.json'), JSON.stringify({ size: 20, name: 'file' }))
  const env = { APP_CONFIG_DIR: dir }
  assert.deepEqual(config.loadConfig('app', cdef(), {}, env), { size: 20, name: 'file' })
  assert.equal(config.loadConfig('app', cdef(), {}, { ...env, APP_SIZE: '30' }).size, 30, 'environment values are typed by the schema')
  assert.equal(config.loadConfig('app', cdef(), { size: 40 }, { ...env, APP_SIZE: '30' }).size, 40)
  assert.equal(config.loadConfig('app', cdef({ flagsOverride: false }), { size: 40 }, env).size, 20)
  assert.equal(config.loadConfig('app', cdef(), {}, { ...env, APP_LOUD: 'yes' }).loud, true)
})

test('config: a missing file is fine, a broken one names its path, defaults are not shared', () => {
  const dir = tmp()
  const env = { APP_CONFIG_DIR: dir }
  const first = config.loadConfig('app', cdef(), {}, env)
  first.size = 99
  assert.equal(config.loadConfig('app', cdef(), {}, env).size, 10)
  fs.writeFileSync(path.join(dir, 'app.json'), '{oops')
  assert.throws(() => config.loadConfig('app', cdef(), {}, env), /cannot read .*app\.json/)
  fs.writeFileSync(path.join(dir, 'app.json'), '[1]')
  assert.throws(() => config.loadConfig('app', cdef(), {}, env), /expected a set of settings/)
})

// ── keys ─────────────────────────────────────────────────

const key = (over = {}) => ({ upArrow: false, downArrow: false, leftArrow: false, rightArrow: false, pageDown: false, pageUp: false, home: false, end: false, return: false, escape: false, ctrl: false, shift: false, tab: false, backspace: false, delete: false, meta: false, super: false, hyper: false, capsLock: false, numLock: false, ...over })

test('keys: key presses get stable names', () => {
  assert.equal(keys.keyName('q', key()), 'q')
  assert.equal(keys.keyName('G', key()), 'G')
  assert.equal(keys.keyName('', key({ return: true })), 'enter')
  assert.equal(keys.keyName('', key({ escape: true })), 'esc')
  assert.equal(keys.keyName('', key({ tab: true, shift: true })), 'shift+tab')
  assert.equal(keys.keyName('c', key({ ctrl: true })), 'ctrl+c')
  assert.equal(keys.keyName('', key({ upArrow: true })), 'up')
  assert.equal(keys.keyName(' ', key()), 'space')
})

test('keys: keys written in the DSL match the names', () => {
  assert.equal(keys.normalizeKey('Ctrl+C'), 'ctrl+c')
  assert.equal(keys.normalizeKey('Return'), 'enter')
  assert.equal(keys.normalizeKey('Escape'), 'esc')
  assert.equal(keys.normalizeKey('/'), '/')
  assert.equal(keys.normalizeKey('G'), 'G')
})

test('keys: the screen keymap beats the global one, vim adds hjkl, defaults fill the gaps', () => {
  const maps = [
    { scope: 'global', actions: { quit: ['q'], help: ['F1'] }, vim: false, help: true },
    { scope: 'main', actions: { quit: ['x'], new: ['n'] }, vim: true, help: false },
  ]
  const b = keys.bindings(maps, ['main', 'global'])
  assert.equal(b.get('x'), 'quit')
  assert.equal(b.get('n'), 'new')
  assert.equal(b.get('j'), 'down')
  assert.equal(b.get('G'), 'bottom')
  assert.equal(b.get('f1'), 'help')
  assert.equal(b.get('ctrl+c'), 'quit', 'ctrl+c always quits')
  assert.equal(b.get('tab'), 'next_pane')
  assert.equal(keys.bindings([], ['global']).get('j'), undefined, 'no vim keys unless asked')
  assert.equal(keys.keyFor(b, 'new'), 'n')
})

// ── theme ────────────────────────────────────────────────

const tdef = () => ({ palette: { moss: '#7a9a6d', rust: '#c0705a' }, roles: { primary: 'moss', error: { color: 'rust', bold: true }, selection: { color: 'moss', bold: true } }, border: 'rounded', fallback: { moss: 'green', rust: 'red' } })
const opts = (over = {}) => ({ color: 'auto', env: {}, depth: 24, ...over })

test('theme: roles resolve through the palette to hex colors on a truecolor terminal', () => {
  assert.deepEqual(theme.resolveRole(tdef(), 'primary', opts()), { bold: undefined, dim: undefined, underline: undefined, color: '#7a9a6d' })
  assert.equal(theme.resolveRole(tdef(), 'error', opts()).bold, true)
})

test('theme: the fallback colors are used below truecolor, or when color is 16', () => {
  assert.equal(theme.resolveRole(tdef(), 'primary', opts({ depth: 8 })).color, 'green')
  assert.equal(theme.resolveRole(tdef(), 'primary', opts({ color: '16' })).color, 'green')
  assert.equal(theme.resolveRole(tdef(), 'primary', opts({ color: 'truecolor', depth: 8 })).color, '#7a9a6d')
})

test('theme: NO_COLOR and color none remove every color but keep a visible selection', () => {
  for (const o of [opts({ env: { NO_COLOR: '1' } }), opts({ color: 'none' })]) {
    assert.equal(theme.resolveRole(tdef(), 'primary', o).color, undefined)
    assert.equal(theme.resolveRole(tdef(), 'selection', o).inverse, true)
  }
})

test('theme: missing roles get defaults, ansi names are spelled the way Ink wants them', () => {
  assert.equal(theme.resolveRole(theme.EMPTY_THEME, 'success', opts()).color, 'green')
  assert.equal(theme.resolveRole({ ...theme.EMPTY_THEME, roles: { muted: 'bright-blue' } }, 'muted', opts()).color, 'blueBright')
  assert.equal(theme.resolveRole({ ...theme.EMPTY_THEME, roles: { muted: '244' } }, 'muted', opts()).color, 'ansi256(244)')
})

test('theme: border names map to Ink border styles, and ascii mode wins', () => {
  assert.equal(theme.borderStyle({ ...tdef(), border: 'double' }, 'auto'), 'double')
  assert.equal(theme.borderStyle(tdef(), 'auto'), 'round')
  assert.equal(theme.borderStyle(tdef(), 'ascii'), 'classic')
  assert.equal(theme.borderStyle({ ...tdef(), border: 'ascii' }, 'auto'), 'classic')
})

// ── layout ───────────────────────────────────────────────

test('layout: weights split the space, every part fits, and the last takes the remainder', () => {
  assert.deepEqual(layout.split(30, [2, 1]), [20, 10])
  assert.deepEqual(layout.split(10, [1, 1, 1]), [3, 3, 4])
  for (const total of [9, 10, 20, 33, 80]) {
    const parts = layout.split(total, [3, 2, 1])
    assert.equal(parts.reduce((a, b) => a + b, 0), total, `total ${total}: ${parts}`)
    assert.ok(parts.every(p => p >= 3))
  }
  assert.deepEqual(layout.split(9, [10, 1, 1]), [3, 3, 3], 'the minimum is kept by taking from the largest part')
  assert.equal(layout.split(5, [1, 1, 1]).length, 3, 'too small to fit is allowed to overflow, never throws')
})

test('layout: split and columns place panes side by side, rows stack them, a stack shows one', () => {
  const area = { x: 0, y: 1, width: 80, height: 20 }
  const cols = layout.arrange('split', area, 2, [2, 1], 0)
  assert.deepEqual(cols.map(r => [r.x, r.width]), [[0, 53], [53, 27]])
  assert.ok(cols.every(r => r.y === 1 && r.height === 20))
  const rows = layout.arrange('rows', area, 2, null, 0)
  assert.deepEqual(rows.map(r => [r.y, r.height]), [[1, 10], [11, 10]])
  assert.deepEqual(layout.arrange('stack', area, 3, null, 1), [null, area, null])
  assert.equal(layout.arrange('columns', area, 2, [1], 0).length, 2, 'a weights list of the wrong length is ignored')
})

test('layout: fit cuts with an ellipsis and pads short text', () => {
  assert.equal(layout.fit('abcdef', 4), 'abc…')
  assert.equal(layout.fit('ab', 4), 'ab  ')
  assert.equal(layout.fit('abc', 0), '')
  assert.equal(layout.fit('abc', 1), '…')
})

test('data: a new record gets the field defaults, whoever adds it', () => {
  const store = new data.Store(def({ fields: [field('title', 'string', { required: true }), field('read', 'bool', { default: false }), field('tags', 'tags'), field('kind', 'choice', { choices: ['a', 'b'], default: 'b' })] }), tmp())
  const { record } = store.add({ title: 'X' })
  assert.deepEqual(Object.entries(record), [['id', 1], ['title', 'X'], ['read', false], ['tags', []], ['kind', 'b']], 'fields keep the order they were declared in')
  assert.equal(store.add({ title: 'Y', kind: 'a', read: true }).record.kind, 'a', 'given values win over defaults')
})

test('keys: a paste is cut into the key presses it stands for', () => {
  const none = key()
  const cut = keys.splitInput('Jane\tAusten\r', none)
  assert.deepEqual(cut.map(p => p.input), ['Jane', '', 'Austen', ''])
  assert.deepEqual(cut.map(p => keys.keyName(p.input, p.key)), ['Jane', 'tab', 'Austen', 'enter'])
  assert.equal(keys.splitInput('abc', none).length, 1, 'plain text stays whole')
  assert.equal(keys.splitInput('x', none)[0].input, 'x')
  assert.deepEqual(keys.splitInput('ab\u007f', none).map(p => keys.keyName(p.input, p.key)), ['ab', 'backspace'])
  assert.equal(keys.splitInput('\t\t', none).length, 2)
  const special = key({ return: true })
  assert.equal(keys.splitInput('\r', special).length, 1, 'a key Ink already named is left alone')
})

test('data: find falls back to the declared sort, also when told "no sort"', () => {
  const store = new data.Store(def({ sort: '-title' }), tmp())
  for (const title of ['b', 'c', 'a']) store.add({ title })
  assert.deepEqual(store.find('').map(r => r.title), ['c', 'b', 'a'])
  assert.deepEqual(store.find('', null).map(r => r.title), ['c', 'b', 'a'], 'null means the default, not "by id"')
  assert.deepEqual(store.find('', 'title').map(r => r.title), ['a', 'b', 'c'])
})

test('data: an update is checked as the whole record, so a small change is accepted', () => {
  const store = new data.Store(def(), tmp())
  const { record } = store.add({ title: 'Dune' })
  assert.equal(store.update(record.id, { read: true }).record.read, true, 'no need to repeat the required title')
  assert.equal(store.get(record.id).title, 'Dune')
  assert.match(store.update(record.id, { title: '' }).problems[0], /title is required/, 'but it cannot blank a required field')
})
