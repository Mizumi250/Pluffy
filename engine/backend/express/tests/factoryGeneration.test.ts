import assert from 'node:assert/strict'
import { generate } from '../src/engine/generate'

const payload = {
  name: 'factory-test',
  databases: [{
    table: 'users',
    columns: {
      id: { type: 'integer', primary: true },
      name: { type: 'string' },
      email: { type: 'string' },
      active: { type: 'boolean' },
      created_at: { type: 'timestamp' },
    },
  }],
  apis: [{
    model: 'User',
    controller: 'UserController',
    factory: true,
    endpoints: {},
  }],
}

const enabled = generate(payload)
const factorySource = enabled.files['factories.ts']
assert.ok(factorySource)
assert.match(factorySource, /class|factoryFor/)
assert.match(factorySource, /user.*example\.test/)
assert.match(factorySource, /index % 2 === 0/)
assert.doesNotMatch(factorySource, /"id":/)
assert.doesNotMatch(factorySource, /"created_at":/)

const disabled = generate({
  ...payload,
  apis: [{ ...payload.apis[0], factory: false }],
})
assert.equal(disabled.files['factories.ts'], undefined)
