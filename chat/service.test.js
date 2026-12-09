'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const agent = require('./agent')
const lib = require('./lib')
const { openDb } = require('./db')
const { createChatService } = require('./service')

test('Actions mode routes the trained active Hana model through Studio tools', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-chat-routing-'))
  const originalRunAgent = agent.runAgent
  const originalStreamChat = lib.streamChat
  let observedProvider
  let observedTools
  let observedStudioContext
  let studioToolResult
  agent.runAgent = async ({ provider, tools, studioContext }) => {
    observedProvider = provider
    observedTools = tools
    observedStudioContext = studioContext
    studioToolResult = await tools.run('studio_action', { action: 'inspect_ui', offset: 0, limit: 10 })
    return { text: 'Hello, Master Mizumi.' }
  }
  lib.streamChat = async ({ onToken }) => { onToken('Hello, Master Mizumi.') }
  let resolveReply
  const reply = new Promise((resolve) => { resolveReply = resolve })
  let service
  service = createChatService({
    root: path.resolve(__dirname, '..'),
    dbPath: path.join(tempDir, 'chat.sqlite'),
    emit: (event) => {
      if (event.type === 'hana:action') {
        service.api['hana:action-result'](event.requestId, {
          ok: true,
          page: 'engine',
          offset: 0,
          total: 1,
          controls: [{ id: 'c1', role: 'button', name: 'Start', kind: 'button', checked: null, options: [] }],
        })
      }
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
      kind: 'pluffy',
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'hana-v1',
      trained: true,
    }],
    active: 'hana',
  })
  assert.equal(saved.ok, true)
  assert.equal(saved.list.length, 1)
  assert.equal(saved.list[0].name, 'Seol-ah Hana')
  assert.equal(saved.list[0].keySet, undefined)
  const rejected = await service.api['ais:save']({
    list: [{ id: 'gemini', name: 'Gemini', kind: 'gemini', baseUrl: 'https://example.test/v1', model: 'model' }],
  })
  assert.equal(rejected.ok, false)
  await service.api['settings:set']({ agent: 'on' })
  const session = await service.api['sessions:create']()

  const sent = await service.api['chat:send'](session.id, 'Hi Hana', {
    page: 'engine',
    theme: 'dark',
    controls: [{ id: 'c1', role: 'button', name: 'Start', kind: 'button', checked: null, options: [] }],
    hiddenContent: 'must not reach Hana',
  })
  assert.equal(sent.ok, true)
  let timeout
  const response = await Promise.race([
    reply,
    new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Hana did not reply')), 5000) }),
  ]).finally(() => clearTimeout(timeout))

  assert.equal(response.content, 'Hello, Master Mizumi.')
  assert.equal(observedProvider.model, 'hana-v1')
  assert.ok(observedTools.schemas.some((tool) => tool.function.name === 'studio_action'))
  assert.ok(observedTools.schemas.some((tool) => tool.function.name === 'run_command'))
  assert.match(studioToolResult, /Visible controls on engine/)
  assert.match(studioToolResult, /"name":"Start"/)
  assert.deepEqual(JSON.parse(observedStudioContext), {
    page: 'engine',
    theme: 'dark',
    selectedTatemono: null,
    controls: [{ id: 'c1', role: 'button', name: 'Start', kind: 'button', checked: null, options: [] }],
  })
})

test('existing provider settings migrate to one Hana endpoint and clear stored keys', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-hana-migration-'))
  const dbPath = path.join(tempDir, 'chat.sqlite')
  const seeded = openDb(dbPath)
  seeded.setSettings({
    ais: JSON.stringify([
      { id: 'hana', name: 'Hana', kind: 'custom', baseUrl: 'https://hana.trycloudflare.com/v1', model: 'hana-v1', trained: true, key: 'enc:old-key' },
      { id: 'gemini', name: 'Gemini', kind: 'gemini', baseUrl: 'https://example.test/v1', model: 'gemini', trained: false, key: 'enc:old-gemini-key' },
    ]),
    activeAi: 'gemini',
    provider: 'gemini',
    key: 'legacy-key',
    gemKey: 'enc:legacy-gemini-key',
  })
  seeded.close()

  const service = createChatService({
    root: path.resolve(__dirname, '..'),
    dbPath,
    emit: () => {},
    confirm: async () => true,
    secure: { available: () => true, encrypt: (value) => value, decrypt: (value) => value },
  })
  t.after(() => {
    service.shutdown()
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  const configured = await service.api['ais:get']()
  assert.equal(configured.list.length, 1)
  assert.equal(configured.active, 'hana')
  assert.equal(configured.list[0].kind, 'pluffy')
  assert.equal(configured.list[0].baseUrl, 'https://hana.trycloudflare.com/v1')
  const saved = openDb(dbPath)
  const settings = saved.getSettings()
  saved.close()
  assert.equal(settings.provider, 'pluffy')
  assert.equal(settings.key, '')
  assert.equal(settings.gemKey, '')
})

test('new Hana setup defaults to hana-v1 and clearing chat keeps its session', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-chat-clear-'))
  const dbPath = path.join(tempDir, 'chat.sqlite')
  const service = createChatService({
    root: path.resolve(__dirname, '..'),
    dbPath,
    emit: () => {},
    confirm: async () => true,
    secure: { available: () => true, encrypt: (value) => value, decrypt: (value) => value },
  })
  t.after(() => {
    service.shutdown()
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  const configured = await service.api['ais:get']()
  assert.equal(configured.list[0].model, 'hana-v1')
  const session = await service.api['sessions:create']()
  const seeded = openDb(dbPath)
  seeded.addMessage(session.id, 'user', 'text', 'Keep the session, remove this message.')
  seeded.close()

  const result = await service.api['messages:clear'](session.id)
  assert.equal(result.ok, true)
  assert.deepEqual(await service.api['messages:get'](session.id), [])
  assert.equal((await service.api['sessions:list']()).some((item) => item.id === session.id), true)
})
