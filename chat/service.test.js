'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const agent = require('./agent')
const lib = require('./lib')
const { createChatService } = require('./service')

test('Actions mode routes the trained active Hana model through Studio tools', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-chat-routing-'))
  const originalRunAgent = agent.runAgent
  const originalStreamChat = lib.streamChat
  let observedProvider
  let observedTools
  agent.runAgent = async ({ provider, tools }) => {
    observedProvider = provider
    observedTools = tools
    return { text: 'Hello, Master Mizumi.' }
  }
  lib.streamChat = async ({ onToken }) => { onToken('Hello, Master Mizumi.') }
  let resolveReply
  const reply = new Promise((resolve) => { resolveReply = resolve })
  const service = createChatService({
    root: path.resolve(__dirname, '..'),
    dbPath: path.join(tempDir, 'chat.sqlite'),
    emit: (event) => {
      if (event.type === 'message' && event.message.role === 'assistant') resolveReply(event.message)
    },
    confirm: async () => true,
    secure: { available: () => true, encrypt: (value) => value, decrypt: (value) => value },
  })
  t.after(async () => {
    service.shutdown()
    agent.runAgent = originalRunAgent
    lib.streamChat = originalStreamChat
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  const saved = await service.api['ais:save']({
    list: [{
      id: 'hana',
      name: 'Seol-ah Hana',
      kind: 'custom',
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'hana-v1',
      trained: true,
    }],
    active: 'hana',
  })
  assert.equal(saved.ok, true)
  await service.api['settings:set']({ agent: 'on' })
  const session = await service.api['sessions:create']()

  const sent = await service.api['chat:send'](session.id, 'Hi Hana')
  assert.equal(sent.ok, true)
  let timeout
  const response = await Promise.race([
    reply,
    new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Hana did not reply')), 5000) }),
  ]).finally(() => clearTimeout(timeout))

  assert.equal(response.content, 'Hello, Master Mizumi.')
  assert.equal(observedProvider.model, 'hana-v1')
  assert.ok(observedTools.schemas.some((tool) => tool.function.name === 'studio_action'))
})
