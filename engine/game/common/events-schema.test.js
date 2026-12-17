import assert from 'node:assert/strict'
import test from 'node:test'
import { BUILTIN_EVENTS, eventConstantName, parseEvents } from './events-schema.js'
import { parseComponentDeclaration, parseComponentUse } from './component-schema.js'

const check = (ok, message) => { if (!ok) throw new Error(message) }

test('no events block means no declared events', () => {
  assert.deepEqual(parseEvents(undefined, 'events', check), [])
  assert.deepEqual(parseEvents(null, 'events', check), [])
})

test('events keep their order and descriptions, and null or empty settings are fine', () => {
  const events = parseEvents({ enemy_died: { description: 'An enemy ran out of health.' }, level_up: {}, quest_done: null }, 'events', check)
  assert.deepEqual(events, [{ name: 'enemy_died', description: 'An enemy ran out of health.' }, { name: 'level_up' }, { name: 'quest_done' }])
})

test('rejects invalid event declarations', () => {
  assert.throws(() => parseEvents([], 'events', check), /must be a mapping of event names to settings/)
  assert.throws(() => parseEvents({ EnemyDied: {} }, 'events', check), /event name "EnemyDied" must use lowercase/)
  assert.throws(() => parseEvents({ 'enemy-died': {} }, 'events', check), /event name "enemy-died" must use lowercase/)
  assert.throws(() => parseEvents({ enemy_died: 'x' }, 'events', check), /enemy_died must be a mapping/)
  assert.throws(() => parseEvents({ enemy_died: { payload: {} } }, 'events', check), /has unsupported key "payload"/)
  assert.throws(() => parseEvents({ enemy_died: { description: 4 } }, 'events', check), /description must be a string/)
})

test('constant names follow each engine style', () => {
  assert.equal(eventConstantName('enemy_died', 'pascal'), 'EnemyDied')
  assert.equal(eventConstantName('enemy_died', 'snake'), 'ENEMY_DIED')
  assert.equal(eventConstantName('level_up', undefined), 'LevelUp')
})

test('an event field only accepts declared event names', () => {
  const declaration = parseComponentDeclaration('health', { script: 'Assets/Scripts/Health.cs', fields: { on_death: { type: 'event' }, watch: { type: 'list', of: 'event' } } }, 'component health', check, { scriptExtensions: ['.cs'] })
  assert.deepEqual(declaration.fields.on_death, { type: 'event' })
  const context = { eventNames: new Set(['enemy_died', 'level_up']) }
  const use = fields => parseComponentUse({ type: 'health', ...fields }, declaration, 'Goblin.health', check, context)
  assert.equal(use({ on_death: 'enemy_died' }).values.on_death, 'enemy_died')
  assert.deepEqual(use({ watch: ['enemy_died', 'level_up'] }).values.watch, ['enemy_died', 'level_up'])
  assert.throws(() => use({ on_death: 'enemy_dead' }), /on_death must name a declared event/)
  assert.throws(() => use({ watch: ['enemy_died', 'nope'] }), /watch\[1\] must name a declared event/)
  assert.throws(() => parseComponentUse({ type: 'health', on_death: 'enemy_died' }, declaration, 'x.health', check, {}), /on_death must name a declared event/)
})

test('an event field cannot have a default, because the name cannot be checked at declaration time', () => {
  assert.throws(() => parseComponentDeclaration('health', { script: 'Assets/Scripts/Health.cs', fields: { on_death: { type: 'event', default: 'enemy_died' } } }, 'component health', check, { scriptExtensions: ['.cs'] }), /default is not allowed for event fields/)
})

test('built-in event names are reserved and cannot be declared again', () => {
  assert.deepEqual(BUILTIN_EVENTS, ['npc_in_range', 'npc_out_of_range', 'dialogue_open', 'dialogue_line', 'dialogue_close'])
  assert.throws(() => parseEvents({ dialogue_open: {} }, 'events', check), /event "dialogue_open" is built in and cannot be declared/)
})
