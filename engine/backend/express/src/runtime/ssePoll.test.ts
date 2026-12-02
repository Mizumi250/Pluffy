import assert from 'node:assert/strict'
import { test } from 'node:test'
import { streamBroadcastMessages } from './ssePoll'

test('broadcast stream writes SSE frames with cursor and event envelope', async () => {
  const chunks: string[] = []
  const headers: Record<string, string> = {}
  let close: (() => void) | undefined

  const response: any = {
    status() { return this },
    setHeader(name: string, value: string) { headers[name] = value },
    flushHeaders() {},
    on(event: string, listener: () => void) { if (event === 'close') close = listener },
    write(chunk: string) {
      chunks.push(chunk)
      if (chunk.includes('event: message')) close?.()
    },
    end() {},
    destroy(error?: Error) { throw error ?? new Error('unexpected stream failure') },
    writableEnded: false,
  }

  const row = { id: 4, channel_type: 'public', content: 'hello', toJSON() { return this } }
  const query = {
    cursor: 0,
    where(...args: any[]) {
      if (typeof args[0] === 'function') args[0](this)
      else if (args[0] === 'id') this.cursor = args[2]
      return this
    },
    orWhere() { return this },
    orderBy() { return this },
    limit() { return this },
    async get() { return this.cursor < row.id ? [row] : [] },
  }
  const model = { fillable: ['channel_type', 'user_id'], query: () => query }
  const request = {
    header: () => null,
    query: (_key: string, fallback: number) => fallback,
    authUser: async () => null,
  }

  await streamBroadcastMessages(request, response, model, { public: 'broadcast.message' }, 'public')

  assert.equal(headers['Content-Type'], 'text/event-stream')
  assert.equal(headers['X-Accel-Buffering'], 'no')
  assert.equal(chunks[0], ': connected\n\n')
  assert.equal(
    chunks[1],
    'id: 4\nevent: message\ndata: {"event":"broadcast.message","data":{"id":4,"channel_type":"public","content":"hello"}}\n\n',
  )
})
