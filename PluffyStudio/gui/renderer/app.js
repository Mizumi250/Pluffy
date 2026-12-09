'use strict'
/* global Terminal, FitAddon, MENU, pluffy, icon, WS_API, StudioChat */

const $ = (s, r = document) => r.querySelector(s)
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag)
  let clickHandler = null
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') n.className = v
    else if (k.startsWith('on')) {
      n.addEventListener(k.slice(2), v)
      if (k.toLowerCase() === 'onclick') clickHandler = v
    }
    else if (v === true) n.setAttribute(k, '')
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
function hydrate(root = document) {
  root.querySelectorAll('i[data-icon]').forEach((i) => i.replaceChildren(icon(i.dataset.icon, Number(i.dataset.size) || 16)))
}
function toast(msg, isErr) {
  const t = el('div', { class: 'toast' + (isErr ? ' err' : '') }, msg)
  $('#toasts').append(t)
  setTimeout(() => t.remove(), isErr ? 7000 : 3600)
}
const fail = (r) => { if (r && r.error) { toast(r.error, true); return true } return false }
const byId = (id) => MENU.items.find((i) => i.id === id)

// ======================================================= state
let envInfo = null
let lists = { tatemonos: [], projects: [] }
let ctx = null                      // the tatemono open in the workspace
let current = 'home'
const hanaUiTargets = new Map()
const INTERACTIVE_ROLES = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'combobox', 'listbox', 'option', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'slider', 'spinbutton', 'searchbox', 'textbox', 'treeitem', 'gridcell'])
const INTERACTIVE_SELECTOR = [
  'button', 'a[href]', 'input:not([type="hidden"]):not([type="password"]):not([type="file"])',
  'textarea', 'select', 'summary', 'audio[controls]', 'video[controls]', '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
  '[role="button"]', '[role="link"]', '[role="checkbox"]', '[role="radio"]', '[role="switch"]',
  '[role="combobox"]', '[role="listbox"]', '[role="option"]', '[role="tab"]', '[role="menuitem"]',
  '[role="menuitemcheckbox"]', '[role="menuitemradio"]', '[role="slider"]', '[role="spinbutton"]',
  '[role="searchbox"]', '[role="textbox"]', '[role="treeitem"]', '[role="gridcell"]',
].join(',')

// ======================================================= navigation
const views = ['home', 'tatemono', 'phone', 'extensions', 'engine']
const onShow = { extensions: () => renderExtensions(), engine: () => renderEngine(), phone: () => StudioPhone.show() }

function show(name) {
  if (name === 'chat') { show('home'); return StudioChat.show() }
  if (name === 'tatemono' && !ctx) { HanaOverlay.togglePicker(); return }
  if (!views.includes(name)) { toast(`Unknown Studio page: ${name}`, true); return }
  current = name
  for (const v of views) $('#view-' + v).classList.toggle('hidden', v !== name)
  document.querySelectorAll('.hana-rail [data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === name))
  if (window.HanaOverlay) HanaOverlay.setPage(name)
  if (onShow[name]) return onShow[name]()
}

// Picking a tatemono opens it in its own editor. Unsaved edits are never dropped silently.
async function pickTatemono(n) {
  if (current === 'tatemono' && ctx === n) return
  const WS = WS_API.WS
  if (WS.name && WS.name !== n && !(await WS_API.guardDirty())) return
  ctx = n
  show('tatemono')
  await WS_API.openWorkspace(n)
}

async function refreshLists() { const r = await pluffy.lists(); if (!fail(r)) lists = r }

// ======================================================= home
function activate(it) {
  if (it.repo) return runRepo(it.repo)
  if (it.action === 'chat') return openChat()
  if (it.run) return runCli(it.title, [it.run])
  if (it.form) return openForm(it, ctx ? { t: ctx } : {})
}

function itemButton(it, cls = 'item') {
  return el('button', { class: cls, onclick: () => activate(it) }, icon(it.icon, 18), el('div', {}, el('b', {}, it.title), el('span', {}, it.desc)))
}
async function refreshEnv() {
  const r = await pluffy.env()
  if (fail(r)) return
  envInfo = r
  renderStatus()
}

function renderStatus() {
  const e = envInfo || {}
  const eng = e.engine || {}
  const st = (txt, warn) => el('span', { style: warn ? 'color:var(--warn)' : '' , class: 'grow-none' }, txt)
  $('#status').replaceChildren(
    el('button', { onclick: () => show('engine'), title: 'Engine settings' }, icon('git-branch', 13), eng.commit ? `${eng.commit}  ${eng.source || ''}` : (eng.source || 'engine')),
    st(`Node ${e.node || 'not found'}`, !e.node), st('  '), st(`npm ${e.npm || 'not found'}`, !e.npm),
    el('button', { class: 'sp', onclick: () => show('extensions'), title: 'Extensions' }, icon(e.code ? 'circle-check' : 'circle-alert', 13), e.code ? `VS Code ${e.code}` : 'VS Code not found'))
}

// ======================================================= command palette (Ctrl+K, or "/" in the command bar)
function openPalette(initial = '') {
  $('#commandMenu').classList.add('hidden')
  $('#commandMenu').replaceChildren()
  const box = $('#palette')
  let sel = 0
  let hits = []
  const input = el('input', { placeholder: 'Search commands', spellcheck: 'false', 'aria-label': 'Search commands' })
  const ul = el('ul', { role: 'listbox' })
  const close = () => { box.classList.add('hidden'); box.replaceChildren() }
  const choose = (it) => { close(); if (it) activate(it) }
  function paint() {
    const q = input.value.trim().toLowerCase()
    hits = MENU.items.filter((i) => !q || `${i.title} ${i.desc} ${i.cli}`.toLowerCase().includes(q))
    sel = Math.min(sel, Math.max(hits.length - 1, 0))
    ul.replaceChildren(...(hits.length ? hits.map((i, n) => el('li', {}, el('button', { role: 'option', 'aria-selected': n === sel ? 'true' : 'false', onclick: () => choose(i) },
      icon(i.icon, 16), i.title, el('span', { class: 'cli' }, i.cli)))) : [el('li', { class: 'none' }, 'No command matches.')]))
    const s = ul.querySelector('[aria-selected=true]'); if (s) s.scrollIntoView({ block: 'nearest' })
  }
  input.value = initial
  input.addEventListener('input', () => { sel = 0; paint() })
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, hits.length - 1); paint() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); paint() }
    else if (e.key === 'Enter') { e.preventDefault(); choose(hits[sel]) }
    else if (e.key === 'Escape') close()
  })
  box.onmousedown = (e) => { if (e.target === box) close() }
  box.replaceChildren(el('div', { class: 'pal' }, input, ul))
  box.classList.remove('hidden')
  paint(); input.focus()
}

function openCommandMenu(initial = '') {
  $('#palette').classList.add('hidden')
  $('#palette').replaceChildren()
  const box = $('#commandMenu')
  const search = el('input', { type: 'search', placeholder: 'Find a Mizumi command', 'aria-label': 'Find a Mizumi command', spellcheck: 'false' })
  const groups = el('div', { class: 'command-groups' })
  const close = () => { box.classList.add('hidden'); box.replaceChildren() }
  const choose = (it) => { close(); activate(it) }
  function paint() {
    const query = search.value.trim().toLowerCase()
    const sections = MENU.groups.map((group) => {
      const items = MENU.items.filter((it) => it.group === group.id &&
        (!query || `${it.title} ${it.desc} ${it.cli}`.toLowerCase().includes(query)))
      if (!items.length) return null
      return el('section', { class: 'command-group' },
        el('header', {}, el('div', {}, el('h3', {}, group.title), el('p', {}, group.sub))),
        el('div', { class: 'command-cards' }, items.map((it) =>
          el('button', { type: 'button', class: 'command-card', onclick: () => choose(it) },
            icon(it.icon, 18),
            el('div', { class: 'command-card-copy' }, el('b', {}, it.title), el('span', {}, it.desc)),
            el('code', {}, it.cli)))))
    }).filter(Boolean)
    groups.replaceChildren(...(sections.length ? sections : [el('p', { class: 'command-empty' }, 'No commands match.')]))
  }
  search.value = initial
  search.addEventListener('input', paint)
  box.onmousedown = (event) => { if (event.target === box) close() }
  box.onkeydown = (event) => { if (event.key === 'Escape') close() }
  box.replaceChildren(el('section', { class: 'command-browser', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Mizumi commands' },
    el('header', { class: 'command-browser-head' }, el('div', {}, el('h2', {}, 'Mizumi commands'), el('p', {}, 'Choose a command to run it in the terminal.')),
      el('button', { type: 'button', class: 'icon-btn', title: 'Close commands', 'aria-label': 'Close commands', onclick: close }, icon('x', 18))),
    search,
    groups))
  box.classList.remove('hidden')
  paint()
  search.focus()
}
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette('') }
  if (e.key === 'Escape' && !$('#palette').classList.contains('hidden')) { $('#palette').classList.add('hidden'); $('#palette').replaceChildren() }
  if (e.key === 'Escape' && !$('#commandMenu').classList.contains('hidden')) { $('#commandMenu').classList.add('hidden'); $('#commandMenu').replaceChildren() }
})

// ======================================================= top bar
function openChat() { show('home'); return StudioChat.show() }
$('#btnCode').onclick = async () => fail(await pluffy.openVSCode())
$('#btnCmd').onclick = async () => fail(await pluffy.openCmd())

// ======================================================= forms
async function openForm(it, preset = {}) {
  const r = await pluffy.lists()
  if (!fail(r)) lists = r
  const form = it.form
  const values = {}
  // a big landscape dialog: header on top, the fields in two columns, preview and buttons at the bottom
  const grid = el('div', { class: 'form-grid' })
  const sheet = el('div', { class: 'sheet-modal sheet-form', role: 'dialog', 'aria-label': it.title }, el('h2', {}, it.title), el('p', {}, it.desc), grid)
  const preview = el('div', { class: 'preview' })
  const err = el('div', { class: 'err' })

  const optList = (f) => {
    let opts = f.options || []
    if (f.type === 'tatemono') opts = lists.tatemonos || []
    if (f.type === 'project') opts = lists.projects || []
    opts = opts.map((o) => (typeof o === 'string' ? { v: o, l: o } : o))
    if (f.optional) opts = [{ v: '', l: f.optionalLabel || '(none)' }, ...opts]
    return opts
  }

  for (const f of form.fields) {
    const initial = preset[f.id] !== undefined ? preset[f.id] : f.value
    const wrap = el('div', { class: 'field' })
    if (f.type !== 'check') wrap.append(el('label', { class: 'l' }, f.label + (f.required ? ' *' : '')))
    let input
    if (f.type === 'text') {
      input = el('input', { type: 'text', placeholder: f.placeholder || '', spellcheck: 'false' }); input.value = initial || ''
      values[f.id] = () => input.value.trim()
    } else if (f.type === 'textarea') {
      input = el('textarea', { placeholder: f.placeholder || '' }); input.value = initial || ''
      values[f.id] = () => input.value
    } else if (['select', 'tatemono', 'project'].includes(f.type)) {
      const opts = optList(f)
      input = el('select', {}, opts.map((o) => el('option', { value: o.v }, o.l)))
      if (initial && opts.some((o) => o.v === initial)) input.value = initial
      values[f.id] = () => input.value
      if (f.type === 'tatemono' && !(lists.tatemonos || []).length) wrap.append(el('div', { class: 'help' }, 'No tatemonos yet. Create one first.'))
    } else if (f.type === 'multi') {
      input = el('div', { class: 'opts' })
      for (const o of f.options) {
        const cb = el('input', { type: 'checkbox', value: o }); cb.checked = (initial || []).includes(o)
        cb.addEventListener('change', refresh)
        input.append(el('label', { class: 'opt' }, cb, o))
      }
      values[f.id] = () => [...input.querySelectorAll('input:checked')].map((c) => c.value)
    } else if (f.type === 'check') {
      input = el('input', { type: 'checkbox' })
      values[f.id] = () => input.checked
      wrap.append(el('label', { class: 'opt' }, input, f.label))
    }
    if (f.type !== 'check') wrap.append(input)
    if (f.hint) wrap.append(el('div', { class: 'help' }, f.hint))
    input.addEventListener('input', refresh); input.addEventListener('change', refresh)
    if (['textarea', 'multi'].includes(f.type) || form.fields.length === 1) wrap.classList.add('wide')
    grid.append(wrap)
  }

  const collect = () => { const v = {}; for (const f of form.fields) v[f.id] = values[f.id](); return v }
  const lines = (v) => { const x = form.build(v); return Array.isArray(x[0]) ? x : [x] }
  const problem = (v) => {
    for (const f of form.fields) {
      if (f.required && !(Array.isArray(v[f.id]) ? v[f.id].length : v[f.id])) return `${f.label} is required.`
      if (f.pattern && v[f.id] && !f.pattern.test(v[f.id])) return `${f.label} is not valid.`
    }
    return form.validate ? form.validate(v) : ''
  }
  function refresh() {
    try { preview.textContent = lines(collect()).map((a) => ['mizumi', ...a.map((x) => (/[\s"']/.test(x) ? JSON.stringify(x) : x))].join(' ')).join('\n') } catch { preview.textContent = '' }
    err.textContent = ''
  }
  const run = () => {
    const v = collect(); const p = problem(v)
    if (p) { err.textContent = p; return }
    closeModal(); runCli(it.title, lines(v))
  }
  sheet.append(preview, err, el('div', { class: 'foot' }, el('button', { class: 'btn', onclick: closeModal }, 'Cancel'), el('button', { class: 'primary', onclick: run }, 'Run')))
  sheet.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') { e.preventDefault(); run() } })
  refresh()
  $('#modal').replaceChildren(sheet); $('#modal').classList.remove('hidden')
  const first = sheet.querySelector('input[type=text], select, textarea'); if (first) first.focus()
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal').replaceChildren() }
$('#modal').addEventListener('mousedown', (e) => { if (e.target.id === 'modal') closeModal() })
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').classList.contains('hidden')) closeModal() })

// ======================================================= terminal dock
const dock = $('#dock')
const terms = new Map()          // id -> { term, fit, box, tab, dead }
const pending = new Map()        // output that arrived before its tab existed
let activeTerm = null
let termCount = 0

const XTERM_LIGHT = {
  // a light terminal in the app's palette. mizumi.js paints headings "white", so ANSI white is a dark ink on purpose.
  background: '#f8f3f1', foreground: '#212121', cursor: '#e07a7a', cursorAccent: '#f8f3f1', selectionBackground: '#f99e9e66',
  black: '#212121', red: '#c93c3c', green: '#2d7a58', yellow: '#946000', blue: '#3d62b8', magenta: '#a23f7d', cyan: '#1f7a8c', white: '#3a302d',
  brightBlack: '#6c625f', brightRed: '#de4d4d', brightGreen: '#38916c', brightYellow: '#a86d00', brightBlue: '#5176cc', brightMagenta: '#b85093', brightCyan: '#2a8fa3', brightWhite: '#1a1414',
}
const XTERM_DARK = {
  // ANSI white is a light ink here, so mizumi.js headings stay readable.
  background: '#222427', foreground: '#f0f1f3', cursor: '#f99e9e', cursorAccent: '#222427', selectionBackground: '#f99e9e55',
  black: '#191a1c', red: '#ff8a8a', green: '#7fd4a8', yellow: '#f2c46b', blue: '#8fb0f2', magenta: '#f0a0cf', cyan: '#7fd0e0', white: '#d3d5d9',
  brightBlack: '#898d95', brightRed: '#ffa3a3', brightGreen: '#9be6bf', brightYellow: '#f8d58a', brightBlue: '#a9c2f8', brightMagenta: '#f7b8dc', brightCyan: '#9be0ec', brightWhite: '#fff',
}
const xtermTheme = () => (window.theme.get() === 'dark' ? XTERM_DARK : XTERM_LIGHT)

function syncPlaceholder() {
  const ph = $('#termPh')
  if (terms.size) { if (ph) ph.remove() } else if (!ph) $('#termTabs').append(el('button', { id: 'termPh', class: 'active', onclick: toggleDock }, 'Terminal'))
}

async function newTerminal(title, opts = {}) {
  openDock()
  const box = el('div', { class: 'term' })
  $('#termBody').append(box)
  const term = new Terminal({ fontFamily: 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace', fontSize: 13, lineHeight: 1.15, cursorBlink: true, theme: xtermTheme(), scrollback: 5000, allowProposedApi: true })
  const fit = new FitAddon.FitAddon()
  term.loadAddon(fit)
  for (const t of terms.values()) t.box.classList.add('hidden')
  term.open(box)
  try { fit.fit() } catch { /* not visible yet */ }
  const id = opts.id || await pluffy.termCreate({ cols: term.cols, rows: term.rows, log: !!opts.log })
  if (fail(id)) { box.remove(); term.dispose(); return null }

  if (terms.has(id)) { box.remove(); term.dispose(); return id }
  const tab = el('button', { role: 'tab', onclick: () => focusTerm(id) }, title || 'Terminal ' + ++termCount,
    el('span', { class: 'x', title: 'Close', onclick: (e) => { e.stopPropagation(); closeTerm(id) } }, icon('x', 12)))
  $('#termTabs').append(tab)
  const t = { term, fit, box, tab, dead: false }
  terms.set(id, t)

  term.onData((d) => { if (!t.dead) pluffy.termWrite(id, d) })
  term.onResize(({ cols, rows }) => pluffy.termResize(id, cols, rows))
  term.attachCustomKeyEventHandler((e) => {
    if (e.type === 'keydown' && e.ctrlKey && e.key.toLowerCase() === 'c' && term.hasSelection()) { navigator.clipboard.writeText(term.getSelection()); return false }
    return true
  })
  if (pending.has(id)) { pending.get(id).forEach((d) => term.write(d)); pending.delete(id) }
  syncPlaceholder()
  focusTerm(id)
  return id
}

function focusTerm(id) {
  activeTerm = id
  for (const [k, t] of terms) {
    t.box.classList.toggle('hidden', k !== id)
    t.tab.classList.toggle('active', k === id)
    t.tab.setAttribute('aria-selected', k === id ? 'true' : 'false')
  }
  const t = terms.get(id)
  if (t) requestAnimationFrame(() => { try { t.fit.fit() } catch { /* ignore */ } t.term.focus() })
}

function closeTerm(id) {
  const t = terms.get(id); if (!t) return
  pluffy.termKill(id)
  t.term.dispose(); t.box.remove(); t.tab.remove(); terms.delete(id)
  if (activeTerm === id) { const next = [...terms.keys()].pop(); if (next) focusTerm(next); else activeTerm = null }
  syncPlaceholder()
}

async function runCli(title, lists_) {
  const id = await newTerminal(title)
  if (id) { await pluffy.termCli(id, lists_); setTimeout(refreshLists, 4000) }
}

// ======================================================= repo commands (install, push, pull, uninstall)
// The work happens in the main process (lib/repo.js); its output shows in a text-only terminal tab.
const REPO_TEXT = {
  install: { title: 'Install repo' },
  push: { title: 'Push repo' },
  pull: { title: 'Pull repo', word: 'YES', warn: 'This throws away ALL local changes that are not pushed.' },
  uninstall: { title: 'Uninstall repo', word: 'DELETE', warn: 'This permanently deletes the folder and skips the Recycle Bin. Anything not pushed to GitHub will be lost.' },
}

function confirmWord(title, where, warn, word) {
  return new Promise((resolve) => {
    const done = (v) => { closeModal(); resolve(v) }
    const input = el('input', { type: 'text', placeholder: word, spellcheck: 'false', autocomplete: 'off' })
    const go = el('button', { class: 'primary', disabled: true, onclick: () => done(true) }, title)
    input.addEventListener('input', () => { go.disabled = input.value.trim().toUpperCase() !== word })
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !go.disabled) done(true)
      else if (e.key === 'Escape') done(false)
    })
    $('#modal').replaceChildren(el('div', { class: 'sheet-modal', role: 'dialog', 'aria-label': title },
      el('h2', {}, title), el('p', {}, warn), el('div', { class: 'preview' }, where),
      el('div', { class: 'field' }, el('label', { class: 'l' }, `Type ${word} to continue`), input),
      el('div', { class: 'foot' }, el('button', { class: 'btn', onclick: () => done(false) }, 'Cancel'), go)))
    $('#modal').classList.remove('hidden')
    input.focus()
  })
}

async function runRepo(op) {
  const t = REPO_TEXT[op]
  const info = await pluffy.repoInfo()
  if (fail(info)) return
  if (t.word) {
    if (!(await WS_API.guardDirty())) return                      // unsaved editor tabs would be lost
    if (!(await confirmWord(t.title, info.dir, t.warn, t.word))) return
  }
  const id = await newTerminal(t.title, { log: true })
  if (!id) return
  const r = await pluffy.repoRun(op, id)
  fail(r)
  if (!r.error && op === 'uninstall') { ctx = null; if (current === 'tatemono') show('home') }
  await Promise.all([refreshEnv(), refreshLists()])
  if (current === 'engine') renderEngine()
  if (!r.error) toast(`${t.title}: done`)
}

function openDock() {
  dock.classList.remove('collapsed')
  document.body.classList.add('terminal-open')
  document.body.classList.remove('terminal-collapsed')
  localStorage.setItem('dockOpen', '1')
  refit()
}
function refit() { requestAnimationFrame(() => { const t = terms.get(activeTerm); if (t) try { t.fit.fit() } catch { /* ignore */ } }) }
$('#termNew').onclick = () => newTerminal()
function toggleDock() {
  const collapsed = dock.classList.toggle('collapsed')
  document.body.classList.toggle('terminal-open', !collapsed)
  document.body.classList.toggle('terminal-collapsed', collapsed)
  localStorage.setItem('dockOpen', collapsed ? '0' : '1')
  if (!collapsed) { if (terms.size) refit(); else newTerminal('Terminal') }
}
$('#termToggle').onclick = toggleDock
new ResizeObserver(refit).observe($('#termBody'))

{
  const handle = $('#dockResize')
  document.documentElement.style.setProperty('--dock-h', (parseInt(localStorage.getItem('dockH') || '300', 10)) + 'px')
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    if (dock.classList.contains('collapsed')) {
      if (!terms.size) { newTerminal('Terminal'); return }
      dock.classList.remove('collapsed')
      document.body.classList.add('terminal-open')
      document.body.classList.remove('terminal-collapsed')
      localStorage.setItem('dockOpen', '1')
    }
    const startY = e.clientY, startH = dock.offsetHeight
    const move = (m) => {
      const max = Math.max(120, window.innerHeight - 220)
      const height = Math.min(Math.max(startH + startY - m.clientY, 120), max)
      document.documentElement.style.setProperty('--dock-h', height + 'px')
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      localStorage.setItem('dockH', String(dock.offsetHeight))
      refit()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  })
}

// ======================================================= extensions
async function renderExtensions() {
  const root = $('#view-extensions')
  const r = await pluffy.extList()
  if (fail(r)) return
  const rows = el('div', { class: 'rows' })
  if (!r.items.length) rows.append(el('div', { class: 'row' }, el('span', { class: 'muted' }, 'No .vsix files yet. Import one below.')))
  for (const x of r.items) {
    const btn = el('button', { class: 'btn', onclick: async () => {
      btn.disabled = true; btn.textContent = 'Installing'
      const res = await pluffy.extInstall(x.file)
      if (res.ok) toast(`Installed ${x.name}`); else toast(res.error, true)
      renderExtensions()
    } }, x.installed ? 'Reinstall' : 'Install')
    rows.append(el('div', { class: 'row' },
      el('div', { class: 'grow' }, el('div', {}, el('b', { style: 'font-weight:500' }, x.name), el('span', { class: 'muted' }, '  ' + x.version)), el('div', { class: 'k mono', style: 'font-size:12px' }, x.file)),
      el('span', { class: 'tag' }, x.kind), x.installed ? el('span', { class: 'tag ok' }, 'Installed') : null, btn))
  }
  const tm = await pluffy.tmAssets()
  const src = tm && tm.source
  const editorRow = el('div', { class: 'row' },
    el('div', { class: 'grow' }, el('div', { class: 'k' }, 'Tatemono editor (built into this app)'),
      el('div', { class: 'v' }, src ? `${src.name} ${src.version || ''} · ${src.kind === 'vsix' ? 'from the .vsix' : 'from the engine files in vscode-extension/'}` : 'No Pluff Tatemono extension found')),
    el('span', { class: 'tag' + (tm && tm.ready ? ' ok' : '') }, tm && tm.ready ? 'Ready' : 'Not ready'))
  const col = el('div', { class: 'col' },
    el('h2', {}, 'Extensions'),
    el('p', { class: 'lede' }, 'The Pluff Tatemono extension ships with the engine. Import any other .vsix file; no marketplace is needed.'),
    el('div', { class: 'rows' }, editorRow),
    src && src.staleVsix ? el('p', { class: 'note warn' }, `${src.staleVsix} is older than the files in vscode-extension/, so the editor uses the newer engine files. Rebuild the .vsix with "npx @vscode/vsce package" inside vscode-extension/ to bring them back in sync.`) : null,
    tm && tm.problems && tm.problems.length ? el('p', { class: 'note warn' }, tm.problems.join(' ')) : null,
    r.hasCode ? null : el('p', { class: 'note warn' }, 'VS Code was not found, so extensions cannot be installed yet. Install VS Code and check that the "code" command works in a terminal.'),
    el('div', { class: 'toolbar' },
      el('button', { class: 'primary', onclick: async () => {
        const res = await pluffy.extImport(); if (fail(res)) return
        for (const x of res.results) { if (x.ok) toast('Installed ' + x.file); else toast(`${x.file}: ${x.error}`, true) }
        renderExtensions()
      } }, 'Import .vsix'),
      el('button', { class: 'btn', onclick: () => pluffy.extFolder() }, 'Open imported folder')),
    rows,
    el('p', { class: 'note' }, 'Extensions are installed into your VS Code, which is the place for engine work. The tatemono editor in this app reads the Pluff Tatemono extension directly.'))
  root.replaceChildren(col)
}

// ======================================================= engine
async function renderEngine() {
  const root = $('#view-engine')
  const i = await pluffy.engineInfo()
  if (fail(i)) return
  const hanaSettings = await StudioChat.engineSettings()
  const row = (k, v) => el('div', { class: 'row' }, el('div', { class: 'grow' }, el('div', { class: 'k' }, k), el('div', { class: 'v' }, v || 'unknown')))
  const status = el('p', { class: 'note', id: 'engineStatus' })
  const busy = (b) => root.querySelectorAll('button').forEach((x) => { x.disabled = b })
  const version = [i.commit, i.date && new Date(i.date).toLocaleDateString()].filter(Boolean).join(', ')
  root.replaceChildren(el('div', { class: 'col' },
    el('h2', {}, 'Engine'),
    el('p', { class: 'lede' }, 'The Pluffy repo that the CLI runs from. The app ships a snapshot and can fetch the latest from GitHub.'),
    el('div', { class: 'rows' }, row('Location', i.root), row('Version', version), row('Source', i.source)),
    el('div', { class: 'toolbar' },
      el('button', { class: 'primary', onclick: async () => {
        busy(true); const r = await pluffy.engineUpdate(); busy(false)
        if (!fail(r)) toast('Engine updated' + (r.commit ? ' to ' + r.commit : ''))
        renderEngine(); refreshEnv(); refreshLists()
      } }, 'Update from GitHub'),
      el('button', { class: 'btn', onclick: async () => { busy(true); const r = await pluffy.engineResync(); busy(false); if (!fail(r)) toast('Re-synced'); renderEngine() } }, 'Re-sync bundled copy'),
      el('button', { class: 'btn', onclick: () => pluffy.openFolder() }, 'Open folder')),
    el('div', { class: 'toolbar' }, ['install', 'push', 'pull', 'uninstall'].map((op) => {
      const it = byId('repo-' + op)
      return el('button', { class: 'btn', title: it.desc, onclick: () => runRepo(op) }, icon(it.icon, 15), REPO_TEXT[op].title)
    })),
    hanaSettings,
    status,
    el('p', { class: 'note' }, i.live ? 'This is a git checkout, so the app never overwrites it. Update it with git pull.' : 'Updating keeps your tatemonos, arkzen.json and AI settings. Only engine files are replaced.')))
}

// ======================================================= events
function runHanaActionLegacy(action) {
  if (!action) return
  if (action.action === 'navigate') show(action.page)
  else if (action.action === 'terminal') newTerminal('Terminal')
  else if (action.action === 'theme') {
    const mode = action.mode === 'toggle' ? (window.theme.get() === 'dark' ? 'light' : 'dark') : action.mode
    window.theme.set(mode)
  } else if (action.action === 'music') {
    if (window.HanaStudio) window.HanaStudio.music(action.query)
  } else if (action.action === 'select_ai') {
    pluffy.chat('ais:get').then((ais) => {
      if (!ais || !Array.isArray(ais.list)) throw new Error(ais && ais.error || 'Could not load configured AIs.')
      const selected = ais.list.find((ai) => ai.name.toLowerCase() === String(action.name || '').trim().toLowerCase())
      if (!selected) throw new Error(`No configured AI is named "${action.name}".`)
      return pluffy.chat('ais:select', selected.id).then((result) => {
        if (!result || !result.ok) throw new Error(result && result.error || 'Could not select that AI.')
        window.dispatchEvent(new CustomEvent('hana:ai-selected', { detail: { name: selected.name } }))
        toast(`Hana selected ${selected.name}.`)
      })
    }).catch((error) => toast(error.message || 'Could not select an AI.', true))
  } else if (action.action === 'activate_control') {
    const label = String(action.label || '').trim().replace(/\s+/g, ' ')
    const view = $('#view-' + current)
    const candidates = [
      ...(view ? view.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]') : []),
      ...document.querySelectorAll('.hana-rail button, #status button, .titlebar button'),
    ]
      .filter((node) => !node.disabled && node.getClientRects().length > 0)
      .filter((node) => {
        const name = (node.getAttribute('aria-label') || node.title || node.innerText || node.value || node.textContent || '').trim().replace(/\s+/g, ' ')
        return name.toLowerCase() === label.toLowerCase()
      })
    if (candidates.length !== 1) {
      toast(candidates.length ? `More than one visible control is called "${label}".` : `No visible control called "${label}" was found.`, true)
      return
    }
    if (/\b(delete|remove|reset|clear|overwrite|install|uninstall|update|submit|send|publish|push|pull|commit|deploy|execute|start|stop|connect|disconnect|save|apply)\b/i.test(label) &&
      !window.confirm(`Allow Hana to activate "${label}"?`)) return
    candidates[0].click()
    toast(`Hana activated "${label}".`)
  } else if (action.action === 'set_control') {
    const label = String(action.label || '').trim().replace(/\s+/g, ' ')
    const value = String(action.value == null ? '' : action.value)
    const view = $('#view-' + current)
    const controls = view ? Array.from(view.querySelectorAll('input:not([type="password"]):not([type="file"]):not([type="hidden"]),textarea,select')) : []
    const candidates = controls
      .filter((node) => !node.disabled && node.getClientRects().length > 0)
      .filter((node) => {
        const labels = node.labels ? Array.from(node.labels).map((item) => item.innerText).join(' ') : ''
        const parentLabel = node.closest('label')
        const name = (node.getAttribute('aria-label') || node.title || labels || (parentLabel && parentLabel.innerText) || node.name || '').trim().replace(/\s+/g, ' ')
        return name.toLowerCase() === label.toLowerCase()
      })
    if (candidates.length !== 1) {
      toast(candidates.length ? `More than one visible control is called "${label}".` : `No visible form control called "${label}" was found.`, true)
      return
    }
    const control = candidates[0]
    if (value.length > 2000) { toast('Hana can enter up to 2000 characters in a control.', true); return }
    if (/\b(delete|remove|reset|clear|overwrite|install|uninstall|update|submit|send|publish|push|pull|commit|deploy|execute|start|stop|connect|disconnect|save|apply)\b/i.test(label) &&
      !window.confirm(`Allow Hana to change "${label}"?`)) return
    if (control instanceof HTMLInputElement && ['checkbox', 'radio'].includes(control.type)) {
      if (value !== 'true' && value !== 'false') { toast('For a checkbox or radio control, set the value to true or false.', true); return }
      control.checked = value === 'true'
    } else if (control instanceof HTMLSelectElement) {
      if (!Array.from(control.options).some((option) => option.value === value)) { toast(`"${value}" is not an available option for "${label}".`, true); return }
      control.value = value
    } else {
      control.value = value
      if (control.value !== value) { toast(`"${value}" is not valid for "${label}".`, true); return }
    }
    control.dispatchEvent(new Event('input', { bubbles: true }))
    control.dispatchEvent(new Event('change', { bubbles: true }))
    toast(`Hana updated "${label}".`)
  }
}

function isVisibleHanaControl(node) {
  if (!node.isConnected || node.disabled || node.getAttribute('aria-disabled') === 'true' || node.closest('[aria-hidden="true"]')) return false
  const style = getComputedStyle(node)
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && node.getClientRects().length > 0
}

function hanaControlRole(node) {
  const explicit = node.getAttribute('role')
  if (explicit && INTERACTIVE_ROLES.has(explicit)) return explicit
  if (node instanceof HTMLInputElement) {
    if (node.type === 'checkbox' || node.type === 'radio' || node.type === 'range' || node.type === 'number' || node.type === 'search') {
      return { checkbox: 'checkbox', radio: 'radio', range: 'slider', number: 'spinbutton', search: 'searchbox' }[node.type]
    }
    if (['button', 'submit', 'reset'].includes(node.type)) return 'button'
    return 'textbox'
  }
  if (node instanceof HTMLSelectElement) return 'combobox'
  if (node instanceof HTMLTextAreaElement || node.isContentEditable) return 'textbox'
  if (node instanceof HTMLAnchorElement && node.href) return 'link'
  if (node.matches('button,summary')) return 'button'
  if (node.matches('audio[controls],video[controls]')) return 'media'
  return 'button'
}

function hanaControlName(node) {
  const labelledBy = (node.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
    .map((id) => document.getElementById(id)).filter(Boolean).map((item) => item.innerText || item.textContent || '').join(' ')
  const labels = node.labels ? Array.from(node.labels).map((item) => item.innerText || item.textContent || '').join(' ') : ''
  const parentLabel = node.closest('label')
  const role = hanaControlRole(node)
  const controlText = ['textbox', 'searchbox', 'spinbutton', 'slider'].includes(role) ? '' : node.innerText || node.textContent
  return String(node.getAttribute('aria-label') || labelledBy || labels || (parentLabel && parentLabel.innerText) ||
    node.title || node.placeholder || node.alt || controlText || '')
    .trim().replace(/\s+/g, ' ').slice(0, 160)
}

function inspectHanaUi({ offset = 0, limit = 80 } = {}) {
  const start = Math.max(0, Math.floor(Number(offset) || 0))
  const size = Math.max(1, Math.min(100, Math.floor(Number(limit) || 80)))
  const found = Array.from(document.querySelectorAll(INTERACTIVE_SELECTOR))
    .filter(isVisibleHanaControl)
    .map((node) => ({ node, kind: 'dom' }))

  const ws = window.WS_API && window.WS_API.WS
  const editor = current === 'tatemono' && ws && ws.ed && ws.active ? document.querySelector('#view-tatemono .monaco-editor') : null
  if (editor && isVisibleHanaControl(editor)) found.push({ node: editor, kind: 'monaco', name: `Tatemono editor: ${ws.active}` })

  hanaUiTargets.clear()
  const pageControls = found.map(({ node, kind, name: explicitName }) => {
    const id = `c${hanaUiTargets.size + 1}`
    const role = kind === 'monaco' ? 'textbox' : hanaControlRole(node)
    const name = explicitName || hanaControlName(node) || `Unnamed ${role}`
    const options = node instanceof HTMLSelectElement
      ? Array.from(node.options).map((option) => ({ label: (option.label || option.textContent || '').trim(), value: option.value })).slice(0, 40)
      : []
    const checked = node instanceof HTMLInputElement && ['checkbox', 'radio'].includes(node.type)
      ? node.checked
      : ['checkbox', 'radio', 'switch'].includes(role) && ['true', 'false', 'mixed'].includes(node.getAttribute('aria-checked'))
        ? node.getAttribute('aria-checked') === 'true'
        : null
    hanaUiTargets.set(id, { node, kind, role, name })
    return { id, role, name, kind: kind === 'monaco' ? 'editor' : node instanceof HTMLInputElement ? node.type : node.tagName.toLowerCase(), checked, options }
  })
  return {
    page: current,
    theme: window.theme.get(),
    selectedTatemono: ctx || null,
    total: pageControls.length,
    offset: start,
    limit: size,
    hasMore: start + size < pageControls.length,
    controls: pageControls.slice(start, start + size),
  }
}

function hanaNeedsConfirmation(node, name) {
  const riskyLabel = /\b(delete|remove|reset|clear|overwrite|install|uninstall|update|submit|send|publish|push|pull|commit|deploy|execute|run|launch|restart|shutdown|start|stop|connect|disconnect|save|apply|revoke|share|purchase|payment)\b/i.test(name)
  const submit = node.matches('button[type="submit"],input[type="submit"]')
  const external = node instanceof HTMLAnchorElement && (() => {
    try { return new URL(node.href).origin !== location.origin } catch { return false }
  })()
  return riskyLabel || submit || external || node.hasAttribute('data-hana-confirm')
}

function confirmHanaInteraction(node, name, operation) {
  return !hanaNeedsConfirmation(node, name) || window.confirm(`Allow Hana to ${operation} "${name}"?`)
}

function dispatchInputChange(node) {
  node.dispatchEvent(new Event('input', { bubbles: true }))
  node.dispatchEvent(new Event('change', { bubbles: true }))
}

async function interactWithHanaControl(action) {
  const targetId = String(action.targetId || '')
  const target = hanaUiTargets.get(targetId)
  if (!target || !isVisibleHanaControl(target.node)) return { ok: false, error: 'That control is stale or no longer visible. Inspect the current page again.' }
  const { node, kind, role, name } = target
  const operation = String(action.operation || '')
  const value = String(action.value == null ? '' : action.value)
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

  if (operation === 'click' || operation === 'double_click') {
    if (!confirmHanaInteraction(node, name, 'activate')) return { ok: false, error: 'Master Mizumi declined that UI action.' }
    if (operation === 'click') node.click()
    else node.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window }))
    await frame()
    return { ok: true, message: `Activated ${name}.` }
  }
  if (operation === 'focus') {
    node.focus()
    return { ok: true, message: `Focused ${name}.` }
  }
  if (operation === 'scroll_into_view') {
    node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' })
    return { ok: true, message: `Scrolled ${name} into view.` }
  }
  if (operation === 'play' || operation === 'pause' || operation === 'seek') {
    if (!(node instanceof HTMLMediaElement)) return { ok: false, error: `${name} is not a media control.` }
    if (operation === 'play') {
      try { await node.play() } catch (error) { return { ok: false, error: error.message || 'Media playback was blocked.' } }
    } else if (operation === 'pause') node.pause()
    else {
      const seconds = Number(value)
      if (!Number.isFinite(seconds) || seconds < 0 || (Number.isFinite(node.duration) && seconds > node.duration)) return { ok: false, error: 'The seek position is outside the media duration.' }
      node.currentTime = seconds
    }
    return { ok: true, message: `${operation === 'seek' ? 'Moved playback' : operation === 'play' ? 'Started playback' : 'Paused playback'} for ${name}.` }
  }
  if (operation === 'fill') {
    if (value.length > 30000) return { ok: false, error: 'UI values are limited to 30000 characters.' }
    if (kind === 'monaco') {
      if (!confirmHanaInteraction(node, name, 'edit')) return { ok: false, error: 'Master Mizumi declined that editor change.' }
      const changed = window.WS_API && window.WS_API.editActive(value)
      return changed ? { ok: true, message: `Edited ${name}; the file is unsaved.` } : { ok: false, error: 'The active editor could not be changed.' }
    }
    if (node instanceof HTMLInputElement) {
      if (!['text', 'search', 'email', 'url', 'tel', 'number', 'range', 'date', 'time', 'datetime-local', 'month', 'week'].includes(node.type)) return { ok: false, error: `Cannot fill an input of type ${node.type}.` }
      if (node.maxLength >= 0 && value.length > node.maxLength) return { ok: false, error: `${name} allows at most ${node.maxLength} characters.` }
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(node, value)
    } else if (node instanceof HTMLTextAreaElement) {
      if (node.maxLength >= 0 && value.length > node.maxLength) return { ok: false, error: `${name} allows at most ${node.maxLength} characters.` }
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(node, value)
    } else if (node.isContentEditable || role === 'textbox' && !('value' in node)) {
      if (!confirmHanaInteraction(node, name, 'edit')) return { ok: false, error: 'Master Mizumi declined that text change.' }
      node.textContent = value
    } else return { ok: false, error: `${name} is not a fillable control.` }
    dispatchInputChange(node)
    await frame()
    return { ok: true, message: `Updated ${name}.` }
  }
  if (operation === 'select') {
    if (!(node instanceof HTMLSelectElement)) return { ok: false, error: `${name} is not a native select. Inspect and click one of its visible options instead.` }
    const matches = Array.from(node.options).filter((option) => option.value === value || (option.label || option.textContent || '').trim() === value)
    if (matches.length !== 1) return { ok: false, error: matches.length ? `The option "${value}" is ambiguous.` : `No option "${value}" exists in ${name}.` }
    node.value = matches[0].value
    dispatchInputChange(node)
    await frame()
    return { ok: true, message: `Selected ${matches[0].label || matches[0].textContent} in ${name}.` }
  }
  if (operation === 'check' || operation === 'uncheck') {
    const desired = operation === 'check'
    if (node instanceof HTMLInputElement && ['checkbox', 'radio'].includes(node.type)) {
      if (!desired && node.type === 'radio') return { ok: false, error: 'A radio choice cannot be unchecked; select another choice instead.' }
      if (node.checked !== desired) node.click()
      return { ok: true, message: `${name} is ${desired ? 'checked' : 'unchecked'}.` }
    }
    if (!['checkbox', 'switch', 'radio'].includes(role)) return { ok: false, error: `${name} is not a checkable control.` }
    const checked = node.getAttribute('aria-checked') === 'true'
    if (checked !== desired) node.click()
    await frame()
    const after = node.getAttribute('aria-checked') === 'true'
    return after === desired
      ? { ok: true, message: `${name} is ${desired ? 'checked' : 'unchecked'}.` }
      : { ok: false, error: `Studio did not confirm the requested state for ${name}.` }
  }
  if (operation === 'press') {
    const allowedKeys = new Set(['Enter', 'Escape', 'Tab', 'Shift+Tab', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Space', 'Backspace', 'Delete', 'Home', 'End'])
    if (!allowedKeys.has(value)) return { ok: false, error: 'That key is not supported.' }
    if (value === 'Tab' || value === 'Shift+Tab') {
      const controls = [...hanaUiTargets.entries()].filter(([, item]) => isVisibleHanaControl(item.node))
      const index = controls.findIndex(([id]) => id === targetId)
      const next = controls[index + (value === 'Tab' ? 1 : -1)]
      if (next) { next[1].node.focus(); return { ok: true, message: `Moved focus to ${next[1].name}.` } }
    }
    if (value === 'Enter' && node.matches('button,a[href],[role="button"],[role="link"]')) {
      if (!confirmHanaInteraction(node, name, 'activate')) return { ok: false, error: 'Master Mizumi declined that UI action.' }
      node.click()
    } else {
      node.focus()
      const key = value === 'Space' ? ' ' : value === 'Shift+Tab' ? 'Tab' : value
      const init = { key, bubbles: true, cancelable: true, shiftKey: value === 'Shift+Tab' }
      node.dispatchEvent(new KeyboardEvent('keydown', init))
      node.dispatchEvent(new KeyboardEvent('keyup', init))
    }
    await frame()
    return { ok: true, message: `Pressed ${value} on ${name}.` }
  }
  return { ok: false, error: 'Unsupported Studio interaction.' }
}

async function runHanaAction(action) {
  if (!action) return { ok: false, error: 'Missing Studio action.' }
  if (action.action === 'inspect_ui') return { ok: true, ...inspectHanaUi(action) }
  if (action.action === 'interact') return interactWithHanaControl(action)
  if (action.action === 'navigate') {
    await Promise.resolve(show(action.page))
    return { ok: true, message: `Opened the ${action.page} page.` }
  }
  if (action.action === 'terminal') {
    const id = await newTerminal('Terminal')
    return id ? { ok: true, message: 'Opened Terminal.' } : { ok: false, error: 'Could not open Terminal.' }
  }
  if (action.action === 'theme') {
    const mode = action.mode === 'toggle' ? (window.theme.get() === 'dark' ? 'light' : 'dark') : action.mode
    window.theme.set(mode)
    return { ok: true, message: `Set the theme to ${mode}.` }
  }
  if (action.action === 'music') {
    if (!window.HanaStudio) return { ok: false, error: 'Studio music controls are unavailable.' }
    show('home')
    await Promise.resolve(window.HanaStudio.music(action.query))
    return { ok: true, message: action.query ? `Searched music for ${action.query}.` : 'Opened the music player.' }
  }
  if (action.action === 'select_ai') {
    const ais = await pluffy.chat('ais:get')
    if (!ais || !Array.isArray(ais.list)) return { ok: false, error: ais && ais.error || 'Could not load configured AIs.' }
    const selected = ais.list.find((ai) => ai.name.toLowerCase() === String(action.name || '').trim().toLowerCase())
    if (!selected) return { ok: false, error: `No configured AI is named "${action.name}".` }
    const result = await pluffy.chat('ais:select', selected.id)
    if (!result || !result.ok) return { ok: false, error: result && result.error || 'Could not select that AI.' }
    window.dispatchEvent(new CustomEvent('hana:ai-selected', { detail: { name: selected.name } }))
    return { ok: true, message: `Selected ${selected.name}.` }
  }
  if (action.action === 'activate_control' || action.action === 'set_control') {
    inspectHanaUi({ limit: 100 })
    const label = String(action.label || '').trim().replace(/\s+/g, ' ').toLowerCase()
    const matches = [...hanaUiTargets.entries()].filter(([, target]) => target.name.toLowerCase() === label)
    if (matches.length !== 1) return { ok: false, error: matches.length ? `More than one visible control is called "${action.label}".` : `No visible control called "${action.label}" was found.` }
    const [targetId, target] = matches[0]
    const operation = action.action === 'activate_control' ? 'click'
      : target.node instanceof HTMLSelectElement ? 'select'
        : target.node instanceof HTMLInputElement && ['checkbox', 'radio'].includes(target.node.type) ? (String(action.value) === 'true' ? 'check' : 'uncheck')
          : 'fill'
    return interactWithHanaControl({ targetId, operation, value: action.value })
  }
  return { ok: false, error: 'Unknown Studio action.' }
}

async function deliverHanaAction(action, requestId) {
  let result
  try { result = await runHanaAction(action) } catch (error) {
    result = { ok: false, error: String(error && error.message || error) }
  }
  if (requestId) {
    const response = await pluffy.chat('hana:action-result', requestId, result)
    if (!response || !response.ok) toast(response && response.error || 'Could not return Hana’s action result.', true)
  } else if (!result.ok) toast(result.error, true)
}

pluffy.onEvent((e) => {
  switch (e.type) {
    case 'chat':
      if (e.evt && e.evt.type === 'hana:action') {
        deliverHanaAction(e.evt.action, e.evt.requestId)
      } else StudioChat.onEvent(e.evt)
      break
    case 'hana:action':
      deliverHanaAction(e.action, e.requestId)
      break
    case 'phone': StudioPhone.onStatus(e.status); break
    case 'term:adopt': newTerminal(e.title, { id: e.id, log: true }); break      // a terminal or command started on the phone
    case 'sync:theme': if (window.theme.get() !== e.mode) window.theme.set(e.mode); break
    case 'boot': $('#bootMsg').textContent = e.msg; break
    case 'term:data': {
      const t = terms.get(e.id)
      if (t) t.term.write(e.data)
      else { if (!pending.has(e.id)) pending.set(e.id, []); pending.get(e.id).push(e.data) }
      break
    }
    case 'term:exit': {
      const t = terms.get(e.id)
      if (t) { t.dead = true; t.tab.classList.add('dead'); t.term.write('\r\n\x1b[90m[shell closed]\x1b[0m\r\n') }
      break
    }
    case 'tm:changed': WS_API.workspaceChanged(e); break
    case 'engine:progress': { const s = $('#engineStatus'); if (s) s.textContent = e.msg; break }
    case 'toast': toast(e.msg); break
  }
})

// ======================================================= window dots and theme
document.querySelectorAll('.light').forEach((b) => { b.onclick = () => pluffy.winControl(b.dataset.act) })
window.addEventListener('blur', () => document.body.classList.add('blur'))
window.addEventListener('focus', () => document.body.classList.remove('blur'))

function paintTheme() {
  const dark = window.theme.get() === 'dark'
  const b = $('#btnTheme')
  b.replaceChildren(icon(dark ? 'sun' : 'moon', 16))
  b.title = dark ? 'Switch to light' : 'Switch to dark'
}
$('#btnTheme').onclick = () => window.theme.toggle()
window.theme.onChange((mode) => {
  paintTheme()
  for (const t of terms.values()) t.term.options.theme = xtermTheme()
  if (window.PluffEditor && PluffEditor.setTheme) PluffEditor.setTheme(mode === 'dark')
  pluffy.setTheme(mode)
})

// ======================================================= start
async function start() {
  if (pluffy.platform === 'darwin') document.body.classList.add('mac')
  hydrate()
  if (window.HanaOverlay) HanaOverlay.init()
  window.HanaStudio = {
    navigate: show,
    terminal: () => newTerminal('Terminal'),
    talk: openChat,
    listen: () => StudioChat.listen().catch((error) => toast(error.message || 'Could not start voice input.', true)),
    tatemonos: () => (lists.tatemonos || []).slice(),
    openTatemono: (name) => pickTatemono(name).catch((error) => toast(error.message || 'Could not open that tatemono.', true)),
    newTatemono: () => activate(byId('new')),
    palette: () => openPalette(),
    menu: () => openCommandMenu(),
    context: () => inspectHanaUi({ limit: 80 }),
    music: async (query) => {
      await Promise.resolve(show('home'))
      if (query) return HanaOverlay.searchMusic(query)
      return HanaOverlay.music()
    },
  }
  show(current)
  paintTheme()
  const r = await pluffy.ready()
  $('#boot').classList.add('gone')
  setTimeout(() => $('#boot').remove(), 400)
  if (r && r.error) toast(r.error, true)
  refreshLists(); refreshEnv()
  StudioChat.initialize().catch((error) => toast(error.message || 'Hana chat could not start.', true))
  WS_API.initEditor()                       // warm up Monaco and the grammar in the background
  if (localStorage.getItem('dockOpen') === '1') newTerminal('Terminal')
  else { dock.classList.add('collapsed'); document.body.classList.add('terminal-collapsed'); syncPlaceholder() }
}
start()

window.addEventListener('beforeunload', (e) => { if (WS_API.hasDirty()) { e.preventDefault(); e.returnValue = '' } })
