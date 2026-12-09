'use strict'
/* global pluffy, icon */
// The Phone page: turn the phone link on, see the address and PIN, and manage paired phones.
// While it is on, the phone shows exactly what this window shows (chats, approvals, terminals, files, theme).

window.StudioPhone = (function () {
  const root = () => document.getElementById('view-phone')
  let st = null

  const h = (tag, props, ...kids) => {
    const n = document.createElement(tag)
    let clickHandler = null
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') n.className = v
      else if (k.startsWith('on')) {
        n.addEventListener(k.slice(2), v)
        if (k.toLowerCase() === 'onclick') clickHandler = v
      }
      else if (v !== false && v != null) n.setAttribute(k, v)
    }
    if (clickHandler && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(n.tagName)) {
      if (!n.hasAttribute('role')) n.setAttribute('role', 'button')
      if (!n.hasAttribute('tabindex')) n.tabIndex = 0
      n.addEventListener('keydown', (event) => {
        if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
          event.preventDefault()
          n.click()
        }
      })
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c))
    return n
  }
  const fmt = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  const toast = (m, bad) => { const box = document.getElementById('toasts'); if (!box) return; const t = h('div', { class: 'toast' + (bad ? ' err' : '') }, m); box.append(t); setTimeout(() => t.remove(), bad ? 7000 : 3600) }

  async function run(fn) {
    const r = await fn()
    if (r && r.error) { toast(r.error, true); return }
    st = r; paint()
  }

  function paint() {
    const box = root(); if (!box || !st) return
    const on = !!st.on
    const pin = (st.pin || '').replace(/(\d{3})(\d{3})/, '$1 $2')
    const kids = [
      h('h1', null, 'Phone'),
      h('p', { class: 'sub' }, 'Link your phone and it becomes a twin of this window: chats, approvals, terminals, saved files and the theme all show on both.'),
      h('div', { class: 'ph-card' },
        h('div', { class: 'ph-row' },
          h('span', { class: 'ph-dot' + (on ? ' on' : '') }),
          h('b', null, on ? 'Phone link is on' : 'Phone link is off'),
          h('span', { class: 'grow' }),
          h('button', { type: 'button', class: 'btn', onclick: () => run(on ? pluffy.phoneStop : pluffy.phoneStart) }, on ? 'Turn off' : 'Turn on')),
        on ? h('div', { class: 'ph-body' },
          h('div', null, h('span', { class: 'ph-k' }, 'Type one of these in the app'),
            ...(st.addresses && st.addresses.length ? st.addresses.map((a) => h('div', { class: 'ph-addr' }, h('b', null, a.text), h('span', null, a.tail))) : [h('div', { class: 'ph-none' }, 'No network found. Connect to Wi-Fi or Tailscale.')])),
          h('div', null, h('span', { class: 'ph-k' }, 'Pairing PIN (works once, 10 minutes)'), h('div', { class: 'ph-pin' }, pin))) : null),
      h('h2', null, 'Paired phones'),
      h('div', { class: 'ph-card' }, ...((st.devices || []).length
        ? st.devices.map((d) => h('div', { class: 'ph-row' }, icon('smartphone', 16), h('div', null, h('b', null, d.name), h('div', { class: 'ph-k' }, `${d.platform || 'phone'} · last seen ${fmt(d.lastSeen)}`)), h('span', { class: 'grow' }),
            h('button', { type: 'button', class: 'btn', onclick: () => { if (window.confirm(`Remove ${d.name}? It must pair again.`)) run(() => pluffy.phoneRevoke(d.id)) } }, 'Remove')))
        : [h('div', { class: 'ph-none' }, on ? 'No phone is paired yet.' : 'Turn the link on to pair a phone.')])),
      h('p', { class: 'note' }, 'The phone reaches this computer over your Wi-Fi or Tailscale, in plain HTTP. API keys are only ever typed here, never on the phone.'),
    ]
    box.replaceChildren(h('div', { class: 'col phone-page' }, ...kids))
  }

  return {
    async show() { const r = await pluffy.phoneStatus(); if (r && !r.error) st = r; else st = st || { on: false, devices: [], addresses: [] }; paint() },
    onStatus(s) { st = { ...(st || {}), ...s }; if (!root().classList.contains('hidden')) paint() },
  }
})()
