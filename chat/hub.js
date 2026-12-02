'use strict'
// Chat hub (shared by Studio and the phone bridge). One hub owns the chat service and the pending approvals.
// The Studio window talks to it over IPC; the phone bridge can talk to the very same object,
// so a question the AI asks shows up on both screens and whichever one answers first wins.

const path = require('node:path')
const crypto = require('node:crypto')

const APPROVAL_MS = 10 * 60 * 1000

function createChatHub({ getRoot, userDataDir, safeStorage, broadcast }) {
  let svc = null
  let svcRoot = ''
  const pending = new Map()     // approval id -> { resolve, item, timer }

  const secure = {
    available: () => safeStorage.isEncryptionAvailable(),
    encrypt: (text) => safeStorage.encryptString(text).toString('base64'),
    decrypt: (b64) => safeStorage.decryptString(Buffer.from(b64, 'base64')),
  }

  // The AI asks, every screen shows the question, the first answer decides. No answer in 10 minutes means no.
  function confirm({ title, message, detail }) {
    return new Promise((resolve) => {
      const id = crypto.randomUUID()
      const item = { id, title: String(title || 'Confirm'), message: String(message || 'Approve this action?').slice(0, 300), detail: String(detail || '').slice(0, 6000), at: Date.now() }
      const done = (ok) => {
        const p = pending.get(id)
        if (!p) return
        clearTimeout(p.timer); pending.delete(id)
        broadcast({ type: 'chat', evt: { type: 'approval:done', id, ok } })
        resolve(ok === true)
      }
      pending.set(id, { item, resolve: done, timer: setTimeout(() => done(false), APPROVAL_MS) })
      broadcast({ type: 'chat', evt: { type: 'approval', ...item } })
    })
  }

  function ensure() {
    const root = getRoot()
    if (!root) throw new Error('The engine is not ready yet.')
    if (svc && svcRoot === root) return svc
    if (svc) { try { svc.shutdown() } catch { /* ignore */ } }
    // required here so a missing chat/ folder gives a readable message instead of a crash at startup
    let create
    try { ({ createChatService: create } = require(path.join(root, 'chat', 'service.js'))) } catch (err) {
      throw new Error('The chat engine was not found in the engine folder (chat/service.js). Update the engine, then try again.')
    }
    svc = create({
      root, dbPath: path.join(userDataDir, 'pluffy-chat.sqlite'),
      emit: (evt) => broadcast({ type: 'chat', evt }), confirm, secure,
    })
    svcRoot = root
    return svc
  }

  return {
    call(name, ...args) {
      const s = ensure()
      const fn = s.api[name]
      if (!fn) throw new Error('Unknown chat call: ' + name)
      return fn(...args)
    },
    approve(id, ok) { const p = pending.get(id); if (p) p.resolve(ok === true); return { ok: !!p } },
    pending: () => [...pending.values()].map((p) => p.item),
    shutdown() { for (const p of pending.values()) p.resolve(false); if (svc) svc.shutdown(); svc = null },
  }
}

module.exports = { createChatHub }
