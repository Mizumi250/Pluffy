import assert from 'node:assert/strict'
import test from 'node:test'
import { parseProperties } from './properties-schema.js'

const check = (ok, message) => { if (!ok) throw new Error(message) }

test('no properties means nothing to apply', () => {
  assert.equal(parseProperties(undefined, 'node.properties', check), undefined)
})

test('properties keep their targets, names and plain values, and are copied', () => {
  const input = { Light: { range: 25, shadowStrength: 0.6, color: '#FFAA00', direction: [0, -1, 0] }, GameObject: { tag: 'Enemy', isStatic: true } }
  const result = parseProperties(input, 'node.properties', check)
  assert.deepEqual(result, input)
  result.Light.range = 1
  assert.equal(input.Light.range, 25)
})

test('property values can be any plain value, including nested data', () => {
  const result = parseProperties({ Config: { table: { rows: [1, 2, { name: 'x' }], enabled: null } } }, 'node.properties', check)
  assert.deepEqual(result.Config.table.rows[2], { name: 'x' })
})

test('rejects properties with the wrong shape', () => {
  assert.throws(() => parseProperties({}, 'node.properties', check), /must be a mapping of targets to property mappings/)
  assert.throws(() => parseProperties([1], 'node.properties', check), /must be a mapping of targets/)
  assert.throws(() => parseProperties('Light', 'node.properties', check), /must be a mapping of targets/)
  assert.throws(() => parseProperties({ Light: 5 }, 'node.properties', check), /Light must be a non-empty mapping of property names to values/)
  assert.throws(() => parseProperties({ Light: {} }, 'node.properties', check), /Light must be a non-empty mapping/)
})

test('rejects invalid target and property names', () => {
  assert.throws(() => parseProperties({ 'Light.range': { a: 1 } }, 'node.properties', check), /invalid target name "Light\.range"/)
  assert.throws(() => parseProperties({ Light: { 'a b': 1 } }, 'node.properties', check), /invalid property name "a b"/)
  assert.throws(() => parseProperties({ Light: { '1range': 1 } }, 'node.properties', check), /invalid property name "1range"/)
})

test('rejects values that are not plain data', () => {
  assert.throws(() => parseProperties({ Light: { range: Number.NaN } }, 'node.properties', check), /range must hold only finite numbers/)
  assert.throws(() => parseProperties({ Light: { range: () => 1 } }, 'node.properties', check), /range must hold only plain values/)
})
