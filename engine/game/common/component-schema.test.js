import assert from 'node:assert/strict'
import test from 'node:test'
import { parseComponentDeclaration, parseComponentUse, pascalCase, validateValue } from './component-schema.js'

const check = (ok, message) => { if (!ok) throw new Error(message) }
const options = { reserved: ['rotate', 'camera_follow'], scriptExtensions: ['.cs'] }
const declare = (name, declaration, extra = options) => parseComponentDeclaration(name, declaration, `component ${name}`, check, extra)
const context = { nodeNames: new Set(['Player', 'Goblin']), assets: new Map([['sword', 'model'], ['hit', 'audio'], ['icon', 'image']]) }

const health = declare('health', {
  script: 'Assets/Scripts/Health.cs',
  fields: {
    max: { type: 'number', default: 100, min: 1, max: 9999 },
    level: { type: 'integer', default: 1, min: 1 },
    team: { type: 'enum', values: ['player', 'enemy'], default: 'enemy' },
    shielded: 'boolean',
    label: { type: 'string', default: '' },
    tint: { type: 'color', default: '#FF0000' },
    offset: { type: 'vector3', default: [0, 1, 0] },
    flat: { type: 'vector2' },
    target: { type: 'node' },
    weapon: { type: 'asset', kind: 'model' },
    loot: { type: 'list', of: { type: 'asset', kind: 'any' }, max_items: 3 },
    stats: { type: 'list', of: 'number' },
    extra: { type: 'any' },
    owner: { type: 'string', required: true },
  },
})
const use = fields => parseComponentUse({ type: 'health', owner: 'npc', ...fields }, health, 'Goblin.health', check, context)

test('a declaration gets a PascalCase class name and normalized fields', () => {
  assert.equal(pascalCase('fire_ball'), 'FireBall')
  assert.equal(health.class, 'Health')
  assert.equal(declare('fire_ball', { script: 'Assets/Scripts/FireBall.cs' }).class, 'FireBall')
  assert.equal(declare('x_y', { script: 'Assets/Scripts/A.cs', class: 'Custom' }).class, 'Custom')
  assert.deepEqual(health.fields.shielded, { type: 'boolean' })
  assert.deepEqual(health.fields.loot.of, { type: 'asset', kind: 'any' })
  assert.deepEqual(health.fields.stats.of, { type: 'number' })
})

test('a use fills in defaults and keeps what was set', () => {
  const result = use({ max: 40, team: 'player' })
  assert.equal(result.type, 'health')
  assert.equal(result.values.max, 40)
  assert.equal(result.values.team, 'player')
  assert.equal(result.values.level, 1)
  assert.deepEqual(result.values.offset, [0, 1, 0])
  assert.equal(result.values.owner, 'npc')
  assert.equal(Object.hasOwn(result.values, 'target'), false)
  assert.equal(Object.hasOwn(result.values, 'shielded'), false)
})

test('defaults are copied so one use cannot change another', () => {
  const first = use({})
  first.values.offset.push(99)
  assert.deepEqual(use({}).values.offset, [0, 1, 0])
})

test('a use can only set declared fields and says which ones exist', () => {
  assert.throws(() => use({ mana: 5 }), /Goblin\.health has unsupported key "mana"; health declares max, level, team/)
  const empty = declare('marker', { script: 'Assets/Scripts/Marker.cs' })
  assert.throws(() => parseComponentUse({ type: 'marker', size: 1 }, empty, 'x.marker', check), /declares no fields/)
  assert.deepEqual(parseComponentUse({ type: 'marker' }, empty, 'x.marker', check), { type: 'marker', values: {} })
})

test('required fields must be set', () => {
  assert.throws(() => parseComponentUse({ type: 'health' }, health, 'Goblin.health', check, context), /Goblin\.health\.owner is required/)
})

test('numbers, integers and ranges are checked', () => {
  assert.throws(() => use({ max: 0 }), /max must be at least 1/)
  assert.throws(() => use({ max: 10000 }), /max must be at most 9999/)
  assert.throws(() => use({ max: '5' }), /max must be a number/)
  assert.throws(() => use({ level: 1.5 }), /level must be an integer/)
  assert.throws(() => use({ level: 0 }), /level must be at least 1/)
})

test('enums, booleans, strings, colors and vectors are checked', () => {
  assert.throws(() => use({ team: 'neutral' }), /team must be one of player, enemy/)
  assert.throws(() => use({ shielded: 'yes' }), /shielded must be true or false/)
  assert.throws(() => use({ label: 4 }), /label must be a string/)
  assert.throws(() => use({ tint: 'red' }), /tint must be a #RRGGBB or #RRGGBBAA color/)
  assert.throws(() => use({ offset: [1, 2] }), /offset must be 3 numbers/)
  assert.throws(() => use({ flat: [1, 2, 3] }), /flat must be 2 numbers/)
  assert.deepEqual(use({ flat: [1, 2], tint: '#00112233' }).values.flat, [1, 2])
})

test('node references must name an object in the same scene', () => {
  assert.equal(use({ target: 'Player' }).values.target, 'Player')
  assert.throws(() => use({ target: 'Dragon' }), /target must name an object in the same scene/)
})

test('asset references must name a declared asset of the right kind', () => {
  assert.equal(use({ weapon: 'sword' }).values.weapon, 'sword')
  assert.throws(() => use({ weapon: 'hit' }), /weapon must name a declared model asset/)
  assert.throws(() => use({ weapon: 'axe' }), /weapon must name a declared asset/)
  assert.deepEqual(use({ loot: ['sword', 'icon'] }).values.loot, ['sword', 'icon'])
  assert.throws(() => use({ loot: ['sword', 'nope'] }), /loot\[1\] must name a declared asset/)
})

test('lists check their items and their length', () => {
  assert.deepEqual(use({ stats: [1, 2.5, 3] }).values.stats, [1, 2.5, 3])
  assert.throws(() => use({ stats: [1, 'two'] }), /stats\[1\] must be a number/)
  assert.throws(() => use({ stats: 4 }), /stats must be a list/)
  assert.throws(() => use({ loot: ['sword', 'hit', 'icon', 'sword'] }), /loot must have at most 3 items/)
})

test('any passes plain values through untouched, however they are nested', () => {
  const extra = { skills: [{ id: 'slash', cost: 3, tags: ['melee', null, true] }], cooldown: 1.5 }
  assert.deepEqual(use({ extra }).values.extra, extra)
  assert.equal(use({ extra: 'text' }).values.extra, 'text')
  assert.throws(() => use({ extra: { bad: Number.NaN } }), /extra\.bad must hold only finite numbers/)
  let deep = 1
  for (let index = 0; index < 25; index += 1) deep = { next: deep }
  assert.throws(() => use({ extra: deep }), /nested more than 20 levels deep/)
})

test('rejects invalid declarations', () => {
  assert.throws(() => declare('Health', { script: 'Assets/Scripts/A.cs' }), /name "Health" must use lowercase/)
  assert.throws(() => declare('rotate', { script: 'Assets/Scripts/A.cs' }), /name "rotate" is already a built-in component/)
  assert.throws(() => declare('a', {}), /script must be the path of the script file/)
  assert.throws(() => declare('a', { script: '/etc/a.cs' }), /script must be a safe relative path/)
  assert.throws(() => declare('a', { script: 'Assets/../a.cs' }), /script must be a safe relative path/)
  assert.throws(() => declare('a', { script: 'Assets\\a.cs' }), /script must be a safe relative path/)
  assert.throws(() => declare('a', { script: 'Assets/a.gd' }), /script must end with \.cs/)
  assert.throws(() => declare('a', { script: 'Assets/a.cs', class: '1Bad' }), /class must be a valid class name/)
  assert.throws(() => declare('a', { script: 'Assets/a.cs', color: 'red' }), /has unsupported key "color"/)
  assert.throws(() => declare('a', { script: 'Assets/a.cs', fields: { type: 'number' } }), /cannot use the name "type"/)
  assert.throws(() => declare('a', { script: 'Assets/a.cs', fields: { Hp: 'number' } }), /invalid field name "Hp"/)
})

test('rejects invalid field declarations', () => {
  const field = spec => () => declare('a', { script: 'Assets/a.cs', fields: { value: spec } })
  assert.throws(field('float'), /type must be one of number, integer/)
  assert.throws(field({ type: 'number', values: [1] }), /has unsupported key "values"/)
  assert.throws(field({ type: 'number', min: 5, max: 1 }), /min must not be greater than max/)
  assert.throws(field({ type: 'number', default: 'x' }), /default must be a number/)
  assert.throws(field({ type: 'number', default: 0, min: 1 }), /default must be at least 1/)
  assert.throws(field({ type: 'enum' }), /values must be a non-empty list of strings/)
  assert.throws(field({ type: 'enum', values: ['a', 'a'] }), /values must not repeat a value/)
  assert.throws(field({ type: 'enum', values: ['a'], default: 'b' }), /default must be one of a/)
  assert.throws(field({ type: 'list' }), /\.of must give the type of the list items/)
  assert.throws(field({ type: 'list', of: { type: 'number', default: 1 } }), /default is not allowed here/)
  assert.throws(field({ type: 'asset', kind: 'video' }), /kind must be one of any, image, audio/)
  assert.throws(field({ type: 'node', default: 'Player' }), /default is not allowed for node fields/)
  assert.throws(field({ type: 'asset', default: 'sword' }), /default is not allowed for asset fields/)
  assert.throws(field({ type: 'number', required: true, default: 1 }), /cannot be both required and have a default/)
  assert.throws(field({ type: 'number', required: 'yes' }), /required must be true or false/)
})

test('validateValue is exported for engines that need to check a single value', () => {
  assert.equal(validateValue({ type: 'integer', min: 0 }, 3, 'x', check), 3)
  assert.throws(() => validateValue({ type: 'integer', min: 0 }, -1, 'x', check), /x must be at least 0/)
})
