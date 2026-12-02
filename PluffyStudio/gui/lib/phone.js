'use strict'
// Phone link inside Studio. The bridge runs in this process, so the phone and this window share the very
// same chat service, approvals, terminals, saved files and theme: what happens on one shows on the other.
//
//   tee(evt)     every Studio event goes through here: the window gets it, and the phone gets the ones it cares about
//   start/stop   run the bridge (bridge/core.js from the engine folder)
//   status()     address, PIN and paired phones, for the Phone page

const path = require('node:path')
const { pathToFileURL } = require('node:url')

const CAP = 200000
const FORWARD = new Set(['chat', 'term:data', 'term:exit', 'tm:changed'])

function createPhone({ getRoot, emit, terms, chatHub, getTheme, setTheme, onChange }) {
  let core = null            // the loaded bridge/core.js module
  let bridge = null
  const bufs = new Map()     // terminal id -> { title, text, base, alive, hidden }
  const taskTerm = new Map() // bridge task id -> terminal id of its read-only tab in Studio
  let n = 0

  const buf = (id) => {
    let b = bufs.get(id)
    if (!b) { b = { title: 'Terminal ' + ++n, text: '', base: 0, alive: true, hidden: false }; bufs.set(id, b) }
    return b
  }
  const push = (b, data) => {
    b.text += data
    if (b.text.length > CAP) { const drop = b.text.length - CAP; b.text = b.text.slice(drop); b.base += drop }
  }

  // Studio -> phone
  function tee(evt) {
    emit(evt)
    if (evt.type === 'term:data') { const b = buf(evt.id); if (!b.hidden) push(b, evt.data) }
    if (evt.type === 'term:exit') { const b = bufs.get(evt.id); if (b) b.alive = false }
    if (bridge && FORWARD.has(evt.type)) {
      if ((evt.type === 'term:data' || evt.type === 'term:exit') && (bufs.get(evt.id) || {}).hidden) return
      bridge.bus.publish(evt)
    }
  }

  const adapter = {
    theme: () => getTheme(),
    setTheme: (mode) => setTheme(mode),
    fileChanged: (name, rel) => emit({ type: 'tm:changed', name, rel, deleted: false }),
    terms: {
      list: () => [...bufs.entries()].filter(([, b]) => !b.hidden).map(([id, b]) => ({ id, title: b.title, alive: b.alive, size: b.base + b.text.length })),
      read(id, since) {
        const b = bufs.get(id)
        if (!b || b.hidden) return null
        const from = Math.max(since, b.base)
        return { id, title: b.title, alive: b.alive, from, text: b.text.slice(from - b.base), next: b.base + b.text.length }
      },
      write: (id, data) => { const b = bufs.get(id); if (b && b.alive && !b.hidden) terms.write(id, String(data).slice(0, 8000)) },
      close(id) { const b = bufs.get(id); if (b && !b.hidden) { terms.kill(id); b.alive = false; emit({ type: 'term:exit', id, code: 0 }) } },
      // a terminal opened from the phone shows up as a tab in Studio too
      open(args) {
        const root = getRoot()
        const id = terms.create({ cwd: root, cols: 100, rows: 24 })
        const b = buf(id)
        if (args && args.length) b.title = 'mizumi ' + args[0]
        emit({ type: 'term:adopt', id, title: b.title })
        if (args && args.length) setTimeout(() => terms.cli(id, [args]), 250)
        bridge && bridge.bus.publish({ type: 'term:new', id, title: b.title })
        return id
      },
    },
    // a command started on the phone gets a read-only tab in Studio with the same output
    mirror: {
      start(t) {
        const id = terms.create({ cwd: getRoot(), log: true })
        bufs.set(id, { title: t.label, text: '', base: 0, alive: true, hidden: true })
        taskTerm.set(t.id, id)
        emit({ type: 'term:adopt', id, title: t.label + ' (phone)' })
      },
      data(t, text) { const id = taskTerm.get(t.id); if (id) emit({ type: 'term:data', id, data: String(text).replace(/\r?\n/g, '\r\n') }) },
      end(t) { const id = taskTerm.get(t.id); if (id) emit({ type: 'term:data', id, data: `\r\n\x1b[90m[${t.status}]\x1b[0m\r\n` }) },
    },
  }

  const status = () => bridge ? { ...bridge.status(), on: true, v: core.VERSION } : { on: false, running: false, devices: [], addresses: [] }
  const changed = () => { try { onChange && onChange(status()) } catch { /* ignore */ } }

  async function start(port) {
    if (bridge) return status()
    const root = getRoot()
    if (!root) throw new Error('The engine is not ready yet.')
    try { core = await import(pathToFileURL(path.join(root, 'bridge', 'core.js')).href) } catch {
      throw new Error('This engine folder has no phone bridge (bridge/core.js). Update the engine, then try again.')
    }
    const b = core.startBridge({
      port: Number(port) || 7471, studio: adapter, chat: chatHub,
      onPin: changed, onPair: changed,
    })
    try { await b.listen() } catch (e) {
      throw new Error(e && e.code === 'EADDRINUSE' ? `Port ${b.port} is already in use. Is "mizumi bridge" running in a terminal? Stop it first.` : String((e && e.message) || e))
    }
    bridge = b
    b.bus.publish({ type: 'studio:up' })
    changed()
    return status()
  }
  function stop() {
    if (!bridge) return status()
    try { bridge.stop() } catch { /* already closed */ }
    bridge = null
    changed()
    return status()
  }

  return {
    tee, start, stop, status,
    running: () => !!bridge,
    revoke(id) { if (core) { core.removeDevice(String(id)); if (bridge) bridge.bus.publish({ type: 'devices' }); changed() } return status() },
    themeChanged(mode) { if (bridge) bridge.bus.publish({ type: 'sync:theme', mode }) },
    bus: () => (bridge ? bridge.bus : null),
  }
}

module.exports = { createPhone }
