// The bridge itself: an HTTP server the phone talks to. Used two ways:
//   node mizumi.js bridge      stand-alone (bridge/server.js), and
//   inside Pluffy Studio       Studio passes its own chat hub and terminals, so laptop and phone are twins.
// Everything that happens (chat messages, approvals, terminals, saves, theme) goes through one event line
// (lib/events.js), and each screen follows it with a long-poll on /api/events.
import http from 'node:http'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { Pairing, addDevice, findByToken, listDevices, removeDevice } from './lib/store.js'
import { Tasks, cliStep } from './lib/tasks.js'
import { describeMenu, buildArgs, parseCommand, listTatemonos, listProjects } from './lib/menu.js'
import * as tm from './lib/tatemono.js'
import * as ed from './lib/editor.js'
import * as repo from './lib/repo.js'
import { Bus } from './lib/events.js'
import { keybox } from './lib/keybox.js'
import { ROOT } from './lib/paths.js'

export const VERSION = 2
export { removeDevice, listDevices }

const err = (message, status = 400, extra = {}) => Object.assign(new Error(message), { status, ...extra })
const json = (res, code, body) => { const s = JSON.stringify(body); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(s) }); res.end(s) }

function body(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = []
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(err('Too big.', 413)); req.destroy() } else chunks.push(c) })
    req.on('end', () => { if (!chunks.length) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch { reject(err('Body must be JSON.')) } })
    req.on('error', reject)
  })
}

function readStacks() {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'arkzen.json'), 'utf8'))
    return [['web', c.activeStack], ['app', c.activeAppStack], ['desktop', c.activeDesktopStack], ['backend', c.activeBackend], ['db', c.activeDatabase ?? 'sqlite']].filter(([, v]) => v).map(([k, v]) => ({ k, v }))
  } catch { return [] }
}

export function addresses(port) {
  const out = []
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family !== 'IPv4' || a.internal) continue
      const tail = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(a.address) ? 'Tailscale' : name
      out.push({ ip: a.address, tail, text: `${a.address}:${port}` })
    }
  }
  return out
}

// Chat calls the phone may make. Keys can only be typed on the laptop: a key sent over plain HTTP could be read on the network.
const CHAT_CALLS = new Set(['sessions:list', 'sessions:create', 'sessions:rename', 'sessions:delete', 'messages:get', 'messages:clear', 'commands:list', 'settings:get', 'settings:set', 'ais:get', 'ais:select', 'ais:save', 'ais:test', 'server:health', 'chat:send', 'chat:stop', 'term:stop'])

function standaloneHub(bus) {
  const require = createRequire(import.meta.url)
  let hub = null
  const get = () => {
    if (hub) return hub
    let make
    try { ({ createChatHub: make } = require(path.join(ROOT, 'chat', 'hub.js'))) } catch { throw err('The chat engine is missing in this folder. Update the engine.', 500) }
    hub = make({ getRoot: () => ROOT, userDataDir: path.join(os.homedir(), '.pluffy'), safeStorage: keybox, broadcast: (e) => bus.publish(e) })
    return hub
  }
  return {
    call: (n, ...a) => get().call(n, ...a),
    approve: (id, ok) => get().approve(id, ok),
    pending: () => (hub ? hub.pending() : []),
    shutdown: () => hub?.shutdown(),
  }
}

// opts: { port, host, quiet, chat, studio }
//   chat:   { call(name,...args), approve(id,ok), pending() }   (default: its own hub)
//   studio: { terms: {list(), read(id,since), write(id,data), open(args)}, setTheme(mode), theme() }   (only inside Studio)
export function startBridge(opts = {}) {
  const PORT = opts.port || 7471, HOST = opts.host || '0.0.0.0'
  const bus = opts.bus || new Bus()
  const tasks = new Tasks()
  const studio = opts.studio || null
  const chat = opts.chat || standaloneHub(bus)
  const pairing = new Pairing((pin) => opts.onPin?.(pin))
  let theme = studio?.theme?.() || 'light'

  const hello = () => ({ ok: true, bridge: 'pluffy', v: VERSION, name: os.hostname(), t: Date.now(), studio: !!studio })

  tasks.hooks.start = (t) => { bus.publish({ type: 'task', id: t.id, status: 'running' }); studio?.mirror?.start(t) }
  tasks.hooks.data = (t, text) => studio?.mirror?.data(t, text)
  tasks.hooks.end = (t) => { bus.publish({ type: 'task', id: t.id, status: t.status }); studio?.mirror?.end(t) }

  async function route(req, res, url, dev) {
    const m = req.method, p = url.pathname
    let r

    if (m === 'GET' && p === '/api/ping') return json(res, 200, dev ? { ...hello(), paired: true, running: tasks.running().length, stacks: readStacks() } : hello())
    if (m === 'POST' && p === '/api/pair') {
      const b = await body(req, 4096)
      const ip = req.socket.remoteAddress || '?'
      const c = pairing.check(ip, String(b.pin ?? ''))
      if (c.locked) throw err(`Too many wrong PINs. Try again in ${c.locked} seconds.`, 429, { retryIn: c.locked })
      if (!c.ok) throw err('That PIN is not right. Check the one on the laptop.', 401)
      const d = addDevice({ name: b.name, platform: b.platform })
      opts.onPair?.(d, b)
      bus.publish({ type: 'devices' })
      return json(res, 200, { ok: true, token: d.token, id: d.id, name: os.hostname() })
    }
    if (!dev) throw err('Pair this phone first.', 401)

    if (m === 'GET' && p === '/api/state') return json(res, 200, { ...hello(), platform: process.platform, node: process.version, folder: path.basename(ROOT), uptime: Math.round(process.uptime()), stacks: readStacks(), running: tasks.running().length })
    if (m === 'GET' && p === '/api/menu') return json(res, 200, describeMenu())
    if (m === 'GET' && p === '/api/lists') return json(res, 200, { tatemonos: listTatemonos(), projects: listProjects() })

    // ---- one event line for everything ----
    if (m === 'GET' && p === '/api/events') {
      const since = Math.max(0, Number(url.searchParams.get('since')) || 0)
      const wait = Math.min(25, Math.max(0, Number(url.searchParams.get('wait')) || 0)) * 1000
      let gone = false; req.on('close', () => { gone = true })
      const out = await bus.read(since, wait, () => gone)
      return gone ? undefined : json(res, 200, out)
    }

    // ---- things both screens share ----
    if (m === 'GET' && p === '/api/sync') return json(res, 200, { theme, studio: !!studio, seq: bus.seq, terms: studio?.terms?.list() ?? [] })
    if (m === 'PUT' && p === '/api/sync') {
      const b = await body(req, 2048)
      if (b.theme === 'light' || b.theme === 'dark') {
        if (b.theme !== theme) { theme = b.theme; try { studio?.setTheme?.(theme) } catch { /* Studio will catch up */ } bus.publish({ type: 'sync:theme', mode: theme, by: dev.id }) }
      }
      return json(res, 200, { ok: true, theme })
    }

    // ---- chat: the same service Studio uses ----
    if (m === 'POST' && p === '/api/chat/call') {
      const b = await body(req)
      const name = String(b.name || '')
      if (!CHAT_CALLS.has(name)) throw err('Unknown chat call.', 404)
      let args = Array.isArray(b.args) ? b.args : []
      if (name === 'ais:save' && args[0] && Array.isArray(args[0].list)) args = [{ ...args[0], list: args[0].list.map((a) => ({ ...a, key: '' })) }]
      let out
      try { out = await chat.call(name, ...args) } catch (e) { throw err(String(e?.message || e).slice(0, 300), 500) }
      return json(res, 200, { result: out ?? null })
    }
    if (m === 'GET' && p === '/api/chat/pending') return json(res, 200, { pending: chat.pending() })
    if (m === 'POST' && p === '/api/chat/approve') {
      const b = await body(req, 2048)
      return json(res, 200, chat.approve(String(b.id || ''), b.ok === true))
    }

    // ---- Studio terminals (only when the bridge runs inside Studio) ----
    if (studio?.terms) {
      if (m === 'GET' && p === '/api/terms') return json(res, 200, { terms: studio.terms.list() })
      if (m === 'POST' && p === '/api/terms/new') {
        const b = await body(req, 8192)
        const args = Array.isArray(b.args) ? b.args.map(String) : (typeof b.command === 'string' ? parseCommand(b.command) : null)
        return json(res, 200, { ok: true, id: studio.terms.open(args) })
      }
      if ((r = /^\/api\/terms\/(t\d+)(\/write|\/close)?$/.exec(p))) {
        if (m === 'GET' && !r[2]) {
          const out = studio.terms.read(r[1], Math.max(0, Number(url.searchParams.get('since')) || 0))
          if (!out) throw err('That terminal is closed.', 404)
          return json(res, 200, out)
        }
        if (m === 'POST' && r[2] === '/write') { const b = await body(req, 16384); studio.terms.write(r[1], String(b.data ?? '')); return json(res, 200, { ok: true }) }
        if (m === 'POST' && r[2] === '/close') { studio.terms.close(r[1]); return json(res, 200, { ok: true }) }
      }
    }

    if (m === 'POST' && p === '/api/build') {
      const b = await body(req)
      const { item, lists } = buildArgs(String(b.id), b.values)
      return json(res, 200, { lists, preview: lists.map((l) => `mizumi ${l.join(' ')}`).join('\n'), title: item.title })
    }
    if (m === 'POST' && p === '/api/run') {
      const b = await body(req)
      let lists, label
      if (typeof b.command === 'string') { const a = parseCommand(b.command); lists = [a]; label = `mizumi ${a[0]}` }
      else { const x = buildArgs(String(b.id), b.values); lists = x.lists; label = x.item.title }
      const t = tasks.start(label, lists.map(cliStep))
      return json(res, 200, { ok: true, task: tasks.brief(t) })
    }

    if (m === 'GET' && p === '/api/tasks') return json(res, 200, { tasks: tasks.list(), running: tasks.running().length })
    if ((r = /^\/api\/tasks\/(t\d+)(\/stop)?$/.exec(p))) {
      const t = tasks.get(r[1])
      if (!t) throw err('That command is gone. The bridge was restarted or it was cleared.', 404)
      if (m === 'GET' && !r[2]) {
        const since = Math.max(0, Number(url.searchParams.get('since')) || 0)
        const wait = Math.min(25, Math.max(0, Number(url.searchParams.get('wait')) || 0)) * 1000
        let gone = false; req.on('close', () => { gone = true })
        const out = await tasks.read(t, since, wait)
        return gone ? undefined : json(res, 200, out)
      }
      if (m === 'POST' && r[2]) { tasks.stop(t); return json(res, 200, { ok: true }) }
      if (m === 'DELETE' && !r[2]) { tasks.remove(t); bus.publish({ type: 'task', id: t.id, status: 'removed' }); return json(res, 200, { ok: true }) }
    }

    if ((r = /^\/api\/tatemono\/([^/]+)\/(files|file|check)$/.exec(p))) {
      const name = decodeURIComponent(r[1])
      if (m === 'GET' && r[2] === 'files') return json(res, 200, { files: tm.files(name) })
      if (m === 'GET' && r[2] === 'file') return json(res, 200, tm.read(name, url.searchParams.get('path')))
      if (m === 'PUT' && r[2] === 'file') {
        const b = await body(req)
        const rel = url.searchParams.get('path')
        const out = tm.write(name, rel, b.text, b.baseMtime)
        bus.publish({ type: 'tm:changed', name, rel: String(rel || 'core.tsx'), by: dev.id })
        studio?.fileChanged?.(name, String(rel || 'core.tsx'))
        return json(res, 200, out)
      }
      if (m === 'POST' && r[2] === 'check') return json(res, 200, await tm.check(name))
    }

    // ---- editor helpers: the same checks and Add block rules Studio's editor uses ----
    if (m === 'GET' && p === '/api/editor/info') return json(res, 200, await ed.info())
    if ((r = /^\/api\/tatemono\/([^/]+)\/(stat|lint|outline|fixes|catalog|candidates|plan)$/.exec(p))) {
      const name = decodeURIComponent(r[1]), op = r[2]
      if (m === 'GET' && op === 'stat') {
        const x = tm.read(name, url.searchParams.get('path'))
        return json(res, 200, { mtime: x.mtime, size: x.size })
      }
      if (m === 'POST' && op !== 'stat') {
        const b = await body(req)
        if (op === 'lint') return json(res, 200, await ed.lint(name, b.text, b.variant))
        if (op === 'outline') return json(res, 200, await ed.outline(name, b.text))
        if (op === 'fixes') return json(res, 200, ed.fixes(b.text, b.issues))
        if (op === 'catalog') return json(res, 200, await ed.catalog(name, b.text))
        if (op === 'candidates') return json(res, 200, await ed.candidates(name, b.text, String(b.key || ''), b.variant))
        if (op === 'plan') return json(res, 200, await ed.plan(name, b.text, { key: String(b.key || ''), variant: b.variant || null, names: Array.isArray(b.names) && b.names.length ? b.names : [null], flags: b.flags || {}, lintVariant: b.lintVariant || null }))
      }
    }

    if (m === 'GET' && p === '/api/repo') return json(res, 200, repo.info())
    if ((r = /^\/api\/repo\/(push|pull)$/.exec(p)) && m === 'POST') {
      const { label, steps } = repo.steps(r[1])
      return json(res, 200, { ok: true, task: tasks.brief(tasks.start(label, steps)) })
    }

    if (m === 'GET' && p === '/api/devices') return json(res, 200, { devices: listDevices(), you: dev.id })
    if (m === 'DELETE' && (r = /^\/api\/devices\/([a-f0-9]+)$/.exec(p))) { const ok = removeDevice(r[1]) > 0; bus.publish({ type: 'devices' }); return json(res, 200, { ok }) }

    throw err('Not found.', 404)
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x')
      const auth = /^Bearer (.+)$/.exec(req.headers.authorization || '')
      await route(req, res, url, findByToken(auth?.[1]))
    } catch (e) {
      if (res.headersSent) return
      json(res, e.status || 500, { ok: false, error: e.status ? e.message : 'Something went wrong on the laptop.', ...(e.retryIn ? { retryIn: e.retryIn } : {}), ...(e.mtime ? { mtime: e.mtime } : {}) })
      if (!e.status) console.error(e)
    }
  })
  server.requestTimeout = 0
  server.headersTimeout = 15_000

  return {
    server, bus, tasks, pairing, port: PORT, host: HOST,
    listen: () => new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(PORT, HOST, () => { server.off('error', reject); resolve() })
    }),
    status: () => ({ running: server.listening, port: PORT, host: HOST, pin: pairing.pin, pinExpires: pairing.expires, addresses: (HOST === '0.0.0.0' ? addresses(PORT) : [{ ip: HOST, tail: 'local' }]).map((a) => ({ ip: a.ip, tail: a.tail, text: `${a.ip}:${PORT}` })), devices: listDevices() }),
    stop() { tasks.stopAll(); server.closeAllConnections?.(); server.close() },
    chat,
  }
}
