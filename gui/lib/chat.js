'use strict'
// Studio's door to the chat hub. The hub itself lives in the engine (chat/hub.js) so the phone bridge can run
// the very same code. It is loaded from the engine folder the first time chat is used, so a missing or old
// engine gives a readable message instead of a crash at startup.

const path = require('node:path')

function createChatHub(opts) {
  let hub = null, hubRoot = ''
  function get() {
    const root = opts.getRoot()
    if (!root) throw new Error('The engine is not ready yet.')
    if (hub && hubRoot === root) return hub
    if (hub) { try { hub.shutdown() } catch { /* ignore */ } }
    let make
    try { ({ createChatHub: make } = require(path.join(root, 'chat', 'hub.js'))) } catch {
      throw new Error('The chat engine was not found in the engine folder (chat/hub.js). Update the engine, then try again.')
    }
    hub = make(opts); hubRoot = root
    return hub
  }
  return {
    call: (name, ...args) => get().call(name, ...args),
    approve: (id, ok) => get().approve(id, ok),
    pending: () => (hub ? hub.pending() : []),
    shutdown() { if (hub) hub.shutdown(); hub = null },
  }
}

module.exports = { createChatHub }
