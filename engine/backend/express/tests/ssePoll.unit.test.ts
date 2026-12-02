import assert from 'node:assert/strict'
import { pollBroadcastMessages } from '../src/runtime/ssePoll'

type Row = Record<string, any>

class FakeQuery {
  private groups: Array<Array<[string, string, unknown]>> = []
  private conditions: Array<[string, string, unknown]> = []
  private maximum = Number.POSITIVE_INFINITY

  constructor(private rows: Row[]) {}

  where(fieldOrGroup: string | ((group: FakeQuery) => void), operatorOrValue?: string | unknown, value?: unknown) {
    if (typeof fieldOrGroup === 'function') {
      const group = new FakeQuery([])
      fieldOrGroup(group)
      this.groups.push(group.conditions)
    } else {
      const operator = value === undefined ? '=' : String(operatorOrValue)
      const expected = value === undefined ? operatorOrValue : value
      this.conditions.push([fieldOrGroup, operator, expected])
    }
    return this
  }

  orWhere(field: string, value: unknown) {
    this.conditions.push([field, 'OR=', value])
    return this
  }

  orderBy() { return this }
  limit(value: number) { this.maximum = value; return this }

  async get() {
    const matches = (row: Row, [field, operator, expected]: [string, string, unknown]) => {
      if (operator === '>') return Number(row[field]) > Number(expected)
      if (operator === 'OR=') return row[field] === expected
      return row[field] === expected
    }
    return this.rows
      .filter(row => this.groups.every(group => group.some(condition => matches(row, condition))))
      .filter(row => this.conditions.every(condition => matches(row, condition)))
      .sort((a, b) => Number(a.id) - Number(b.id))
      .slice(0, this.maximum)
      .map(row => ({ toJSON: () => row }))
  }
}

function fakeModel(table: string, rows: Row[], fillable = ['user_id']) {
  return { table, fillable, query: () => new FakeQuery(rows) }
}

function fakeResponse() {
  return {
    json: (body: any, status = 200) => ({ body, status }),
  }
}

function fakeRequest(user: Row | null, query: Record<string, unknown> = {}) {
  return {
    authUser: async () => user,
    query: (key: string, fallback?: unknown) => query[key] ?? fallback,
  }
}

const rows = [
  { id: 1, content: 'Alice private', channel_type: 'private', user_id: 1 },
  { id: 2, content: 'Bob private', channel_type: 'private', user_id: 2 },
  { id: 3, content: 'Presence message', channel_type: 'presence', user_id: 1 },
]
const events = { private: 'broadcast-test.message-sent-private', presence: 'broadcast-test.message-sent-presence' }

const alicePrivate = await pollBroadcastMessages(
  fakeRequest({ id: 1, name: 'Alice' }), fakeResponse(), fakeModel('unit-private', rows), events, 'private',
)
assert.deepEqual(alicePrivate.body.messages.map((message: any) => message.data.content), ['Alice private'])

const bobPrivate = await pollBroadcastMessages(
  fakeRequest({ id: 2, name: 'Bob' }), fakeResponse(), fakeModel('unit-private', rows), events, 'private',
)
assert.deepEqual(bobPrivate.body.messages.map((message: any) => message.data.content), ['Bob private'])

const noOwnerColumn = await pollBroadcastMessages(
  fakeRequest({ id: 1, name: 'Alice' }), fakeResponse(), fakeModel('unit-no-owner', rows, []), events, 'private',
)
assert.equal(noOwnerColumn.status, 501)

const now = Date.now
const alicePresence = await pollBroadcastMessages(
  fakeRequest({ id: 1, name: 'Alice' }, { presence_id: 'alice-device' }),
  fakeResponse(), fakeModel('unit-presence', rows), events, 'presence',
)
assert.deepEqual(alicePresence.body.presence, {
  count: 1,
  ids: ['1'],
  hash: { '1': { name: 'Alice' } },
})

const bobPresence = await pollBroadcastMessages(
  fakeRequest({ id: 2, name: 'Bob' }, { presence_id: 'bob-device' }),
  fakeResponse(), fakeModel('unit-presence', rows), events, 'presence',
)
assert.equal(bobPresence.body.presence.count, 2)

Date.now = () => now() + 31_000
try {
  const refreshedPresence = await pollBroadcastMessages(
    fakeRequest({ id: 1, name: 'Alice' }, { presence_id: 'alice-device' }),
    fakeResponse(), fakeModel('unit-presence', rows), events, 'presence',
  )
  assert.deepEqual(refreshedPresence.body.presence, {
    count: 1,
    ids: ['1'],
    hash: { '1': { name: 'Alice' } },
  })
} finally {
  Date.now = now
}

const missingPresenceId = await pollBroadcastMessages(
  fakeRequest({ id: 1, name: 'Alice' }), fakeResponse(), fakeModel('unit-presence-id', rows), events, 'presence',
)
assert.equal(missingPresenceId.status, 400)
