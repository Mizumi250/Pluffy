'use strict'

const assert = require('node:assert/strict')
const path = require('node:path')
const test = require('node:test')
const { parseCommand } = require('./commands')
const lib = require('./lib')
const { createTools } = require('./tools')

test('engine startup requires an explicit allow-listed platform selection', () => {
  const parsed = parseCommand('/start --only=web', { root: process.cwd() })
  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.args, ['start', '--only=web'])
  assert.match(parsed.display, /node mizumi\.js start --only=web/)
  assert.match(parsed.confirm, /keep running/)

  assert.equal(parseCommand('/start', { root: process.cwd() }).ok, false)
  assert.equal(parseCommand('/start --only=web;whoami', { root: process.cwd() }).ok, false)
})

test('AI can launch an approved web-only engine without waiting for it to exit', async () => {
  let approved
  let runOptions
  const tools = createTools({
    root: path.resolve(__dirname, '..'),
    confirm: async (request) => { approved = request; return true },
    runCommand: async (_parsed, options) => { runOptions = options; return { started: true } },
    getColab: () => null,
  })

  const result = await tools.run('run_command', { command: '/start --only=web' })
  assert.match(approved.message, /Start only web/)
  assert.deepEqual(runOptions, { returnOnSpawn: true })
  assert.match(result, /still running in its terminal card/)
})

test('plain chat Studio actions can set a visible form control', () => {
  const parsed = lib.parseStudioAction('<studio_action>{"action":"set_control","label":"Search","value":"music"}</studio_action>')
  assert.deepEqual(parsed.action, { action: 'set_control', label: 'Search', value: 'music' })
  assert.equal(parsed.text, '')
})

test('Studio inspection forwards pagination and supports media controls', async () => {
  const requests = []
  const tools = createTools({
    root: path.resolve(__dirname, '..'),
    confirm: async () => true,
    runCommand: async () => ({ started: true }),
    getColab: () => null,
    runStudioAction: async (request) => {
      requests.push(request)
      return request.action === 'inspect_ui'
        ? { ok: true, page: 'engine', offset: request.offset, total: 25, controls: [{ id: 'c11', role: 'media', name: 'Audio', kind: 'audio' }], hasMore: true }
        : { ok: true, message: 'Started playback for Audio.' }
    },
  })

  const inspection = await tools.run('studio_action', { action: 'inspect_ui', offset: 10, limit: 5 })
  assert.deepEqual(requests[0], { action: 'inspect_ui', offset: 10, limit: 5 })
  assert.match(inspection, /10-11 of 25/)
  assert.match(inspection, /More controls are available/)

  const playback = await tools.run('studio_action', { action: 'interact', targetId: 'c11', operation: 'play' })
  assert.deepEqual(requests[1], { action: 'interact', targetId: 'c11', operation: 'play', value: '' })
  assert.match(playback, /Started playback for Audio/)
})
