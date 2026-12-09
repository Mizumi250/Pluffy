'use strict'
/* global pluffy, icon */
// Chat inside Pluffy Studio. The AI work happens in the main process (chat/service.js);
// this file only draws it and passes the current page's safe, read-only control snapshot.

window.StudioChat = (function () {
  const root = () => document.getElementById('view-chat')
  const S = { sessions: [], currentId: null, messages: [], busy: new Set(), commands: [], settings: { agent: 'off' }, ais: [], kinds: {}, activeAi: '', query: '', sg: 0, approvals: [], inited: false, starting: null, draft: [], voice: false, listening: false }
  let dom = {}

  const h = (tag, props, ...kids) => {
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
  const say = (msg, bad) => {
    const box = document.getElementById('toasts'); if (!box) return
    const t = h('div', { class: 'toast' + (bad ? ' err' : '') }, msg); box.append(t); setTimeout(() => t.remove(), bad ? 7000 : 3600)
  }
  const call = async (name, ...a) => {
    try { return await pluffy.chat(name, ...a) } catch (err) { return { ok: false, error: String((err && err.message) || err) } }
  }
  const bad = (r) => r && (r.error || r.ok === false)
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms) } }
  const day0 = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const fmtTime = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  function fmtSide(ts) {
    const diff = Math.round((day0(new Date()) - day0(new Date(ts))) / 864e5)
    if (diff === 0) return fmtTime(ts)
    if (diff === 1) return 'Yesterday'
    return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' })
  }

  // ------------------------------------------------------------------ rich text (never innerHTML)
  function parseRich(text) {
    if (/^\s*\/\*\s*@arkzen/.test(text)) return [{ code: true, text }]
    const parts = []
    let i = 0
    while (i < text.length) {
      const s = text.indexOf('```', i)
      if (s < 0) { parts.push({ code: false, text: text.slice(i) }); break }
      if (s > i) parts.push({ code: false, text: text.slice(i, s) })
      let nl = text.indexOf('\n', s + 3); if (nl < 0) nl = text.length
      const e = text.indexOf('```', nl + 1)
      if (e < 0) { parts.push({ code: true, text: text.slice(nl + 1) }); break }
      parts.push({ code: true, text: text.slice(nl + 1, e).replace(/\n$/, '') })
      i = e + 3
    }
    return parts.filter((p) => p.code || p.text.trim() !== '')
  }
  function diffLines(text) {
    const pre = h('pre', { class: 'ch-code' })
    for (const line of text.split('\n')) {
      const c = line.startsWith('+') && !line.startsWith('+++') ? 'add' : line.startsWith('-') && !line.startsWith('---') ? 'del' : line.startsWith('@@') ? 'hunk' : ''
      pre.append(h('span', { class: 'ln ' + c }, line + '\n'))
    }
    return pre
  }
  function renderRich(box, text) {
    box.replaceChildren()
    for (const p of parseRich(text)) {
      if (!p.code) { box.append(h('div', { class: 'ch-text' }, p.text.replace(/^\n+|\n+$/g, ''))); continue }
      const isDiff = /^(---|\+\+\+|@@)/m.test(p.text)
      const wrap = h('div', { class: 'ch-codebox' }, isDiff ? diffLines(p.text) : h('pre', { class: 'ch-code' }, p.text))
      const b = h('button', { class: 'ch-copy', type: 'button' }, 'Copy')
      b.onclick = async () => { try { await navigator.clipboard.writeText(p.text); b.textContent = 'Copied' } catch { b.textContent = 'Failed' } setTimeout(() => { b.textContent = 'Copy' }, 1200) }
      wrap.append(b); box.append(wrap)
    }
  }

  // ------------------------------------------------------------------ sessions
  async function loadSessions() {
    const r = await call('sessions:list', S.query)
    S.sessions = Array.isArray(r) ? r : []
    paintSessions()
  }
  const loadSessionsSoon = debounce(loadSessions, 150)
  function paintSessions() {
    const ul = dom.sessions; ul.replaceChildren()
    if (!S.sessions.length) { ul.append(h('li', { class: 'ch-empty-s' }, S.query ? 'No matches' : 'No chats yet')); return }
    for (const s of S.sessions) {
      const li = h('li', null,
        h('button', { type: 'button', class: 'ch-s' + (s.id === S.currentId ? ' active' : ''), onclick: () => selectSession(s.id) },
          h('span', { class: 'ch-s-title' }, s.title),
          h('span', { class: 'ch-s-time' }, fmtSide(s.updated_at)),
          h('span', { class: 'ch-s-prev' }, (s.preview || '').replace(/\s+/g, ' ').slice(0, 70))),
        h('button', { type: 'button', class: 'ch-s-del icon-btn', title: 'Delete chat', 'aria-label': 'Delete chat ' + s.title, onclick: () => removeSession(s) }, icon('trash-2', 14)))
      ul.append(li)
    }
  }
  async function newSession() {
    const s = await call('sessions:create')
    if (!s || !s.id) return say('Could not create a chat.', true)
    S.query = ''; dom.search.value = ''
    await loadSessions(); await selectSession(s.id); dom.input.focus()
  }
  async function selectSession(id) {
    S.currentId = id
    const m = await call('messages:get', id)
    S.messages = Array.isArray(m) ? m : []
    paintSessions(); paintThread(true); paintComposer()
  }
  async function removeSession(s) {
    if (!window.confirm(`Delete "${s.title}"? This removes its messages.`)) return
    await call('sessions:delete', s.id)
    await loadSessions()
    if (S.currentId === s.id) { if (S.sessions.length) await selectSession(S.sessions[0].id); else await newSession() }
  }

  // ------------------------------------------------------------------ thread
  function statusOf(meta) {
    if (!meta || meta.running) return ['Running', 'run']
    if (meta.stopped) return ['Stopped', '']
    if (meta.interrupted) return ['Interrupted', '']
    const r = meta.progress && meta.progress.result
    if (meta.code === 0 && r && r.passed < r.total) return [`${r.passed} of ${r.total} passed`, 'bad']
    return meta.code === 0 ? ['Done', 'ok'] : [`Exit ${meta.code}`, 'bad']
  }
  function buildTerminal(m) {
    const card = h('div', { class: 'ch-card' }); card.dataset.id = m.id
    const chip = h('span', { class: 'ch-chip' }); chip.dataset.role = 'chip'
    const stop = h('button', { type: 'button', class: 'ch-mini', onclick: () => call('term:stop', m.id) }, 'Stop'); stop.dataset.role = 'stop'
    const prog = h('div', { class: 'ch-prog hidden' }); prog.dataset.role = 'prog'
    const body = h('pre', { class: 'ch-card-body' }); body.dataset.role = 'body'
    card.append(h('div', { class: 'ch-card-head' }, icon('square-terminal', 15), h('span', { class: 'ch-card-cmd' }, (m.meta && m.meta.cmd) || 'command'), chip, stop), prog, body)
    paintTerminal(card, m)
    return card
  }
  function paintTerminal(card, m) {
    const [label, cls] = statusOf(m.meta)
    const chip = card.querySelector('[data-role=chip]'); chip.textContent = label; chip.className = 'ch-chip ' + cls
    card.querySelector('[data-role=stop]').classList.toggle('hidden', !(m.meta && m.meta.running))
    const body = card.querySelector('[data-role=body]')
    const near = body.scrollHeight - body.scrollTop - body.clientHeight < 40
    body.textContent = m.content || ''
    if (near) body.scrollTop = body.scrollHeight
    const p = m.meta && m.meta.progress
    const prog = card.querySelector('[data-role=prog]')
    if (p && p.total) {
      prog.classList.remove('hidden'); prog.replaceChildren()
      const done = p.done.length
      const fill = h('span'); fill.style.width = Math.min(100, Math.round((done / p.total) * 100)) + '%'
      let label2 = `${done} of ${p.total} blocks`
      if (p.current) label2 += `, writing ${p.current.tag} (try ${p.current.try})`
      if (p.result) label2 = `${p.result.passed} of ${p.result.total} blocks passed. ${p.result.path}`
      prog.append(h('div', { class: 'ch-bar' }, fill), h('div', { class: 'ch-prog-label' }, label2),
        h('div', { class: 'ch-blocks' }, p.done.map((b) => h('span', { class: 'ch-blk ' + (b.ok ? 'ok' : 'bad') }, b.tag + (b.tries > 1 ? ` x${b.tries}` : '')))))
    } else prog.classList.add('hidden')
  }
  function buildRow(m) {
    if (m.kind === 'terminal') { const row = h('div', { class: 'ch-row them' }, buildTerminal(m)); row.dataset.id = m.id; return row }
    if (m.kind === 'notice') { const row = h('div', { class: 'ch-row note' + (m.meta && m.meta.error ? ' error' : '') }, h('div', { class: 'ch-notice' }, m.content)); row.dataset.id = m.id; return row }
    const me = m.role === 'user'
    const box = h('div'); box.dataset.role = 'content'
    const row = h('div', { class: 'ch-row ' + (me ? 'me' : 'them') }, h('div', { class: 'ch-bubble' + (m.meta && m.meta.error ? ' error' : '') }, box))
    row.dataset.id = m.id
    paintBubble(row, m)
    return row
  }
  function paintBubble(row, m) {
    const box = row.querySelector('[data-role=content]')
    if (m.role === 'user') { box.className = 'ch-text'; box.textContent = m.content; return }
    if (!m.content) { box.replaceChildren(h('div', { class: 'ch-typing', 'aria-label': 'Pluffy is typing' }, h('i'), h('i'), h('i'))); return }
    renderRich(box, m.content)
  }
  function approvalCard(a) {
    const approve = h('button', { type: 'button', class: 'ch-approve', onclick: () => answer(a.id, true) }, icon('check', 15), 'Approve')
    const decline = h('button', { type: 'button', class: 'ch-decline', onclick: () => answer(a.id, false) }, 'Decline')
    const card = h('div', { class: 'ch-ask', role: 'group', 'aria-label': 'Approval needed' },
      h('div', { class: 'ch-ask-head' }, icon('shield-check', 16), h('b', null, a.title)),
      h('p', { class: 'ch-ask-msg' }, a.message),
      a.detail ? (/^---|^@@/m.test(a.detail) ? h('div', { class: 'ch-codebox' }, diffLines(a.detail)) : h('pre', { class: 'ch-code ch-ask-detail' }, a.detail)) : null,
      h('div', { class: 'ch-ask-actions' }, decline, approve))
    card.dataset.id = a.id
    return card
  }
  async function answer(id, ok) {
    S.approvals = S.approvals.filter((a) => a.id !== id)
    paintThread(true)
    await pluffy.chatApprove(id, ok)
  }
  function paintThread(forceBottom) {
    const sc = dom.scroll, th = dom.thread
    const stick = forceBottom || sc.scrollHeight - sc.scrollTop - sc.clientHeight < 90
    th.replaceChildren()
    if (!S.messages.length && !S.approvals.length) {
      th.append(h('div', { class: 'ch-hello' },
        h('h2', null, 'What shall we make?'),
        h('div', { class: 'ch-ideas' }, ['Make me a clinic booking app', 'List my tatemonos', 'Check my newest tatemono'].map((t) => h('button', { type: 'button', class: 'ch-idea', onclick: () => submit(t) }, t)))))
      return
    }
    for (const m of S.messages) th.append(buildRow(m))
    for (const a of S.approvals) th.append(approvalCard(a))
    if (stick) sc.scrollTop = sc.scrollHeight
  }
  function addMessage(m) {
    if (S.messages.some((x) => x.id === m.id)) return
    S.messages.push(m); S.messages.sort((a, b) => a.id - b.id)
    paintThread(m.role === 'user')
  }
  const findMsg = (id) => S.messages.find((m) => m.id === id)
  let raf = 0
  const dirty = new Set()
  function schedule(id) {
    dirty.add(id)
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      const sc = dom.scroll
      const stick = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 90
      for (const pid of dirty) {
        const m = findMsg(pid), row = dom.thread.querySelector(`.ch-row[data-id="${pid}"]`)
        if (!m || !row) continue
        if (m.kind === 'terminal') paintTerminal(row.querySelector('.ch-card'), m); else paintBubble(row, m)
      }
      dirty.clear()
      if (stick) sc.scrollTop = sc.scrollHeight
    })
  }

  // ------------------------------------------------------------------ Hana voice
  function setHanaState(state) {
    if (dom.activity) {
      const active = state === 'listening' || state === 'speaking'
      dom.activity.className = 'ch-activity' + (active ? ' ' + state : ' hidden')
      dom.activity.replaceChildren()
      if (active) {
        dom.activity.append(icon(state === 'listening' ? 'mic' : 'volume-2', 13), document.createTextNode(state === 'listening' ? 'Listening' : 'Speaking'))
      }
    }
    if (window.HanaOverlay) HanaOverlay.setState(state)
  }

  function speak(text) {
    if (!S.voice || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(String(text || '').replace(/^Master Mizumi,?\s*/i, '').slice(0, 4000))
    u.rate = 1.02
    u.pitch = 1.08
    const voices = window.speechSynthesis.getVoices()
    u.voice = voices.find((v) => /English.*(Female|Zira|Samantha|Google)/i.test(`${v.name} ${v.voiceURI}`))
      || voices.find((v) => /^en[-_]/i.test(v.lang))
      || null
    u.onstart = () => setHanaState('speaking')
    u.onend = () => setHanaState('idle')
    u.onerror = () => setHanaState('idle')
    window.speechSynthesis.speak(u)
  }

  function startListening() {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Rec) { say('Voice input is not available in this Electron build.', true); return }
    if (S.listening) { S.recognition && S.recognition.stop(); return }
    const rec = new Rec()
    S.recognition = rec
    rec.continuous = false
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.onstart = () => { S.listening = true; dom.mic.classList.add('listening'); dom.mic.title = 'Listening'; setHanaState('listening') }
    rec.onend = () => { S.listening = false; dom.mic.classList.remove('listening'); dom.mic.title = 'Speak to Hana'; setHanaState('idle') }
    rec.onresult = (e) => {
      let text = ''
      for (let i = e.resultIndex; i < e.results.length; i++) text += e.results[i][0].transcript
      dom.input.value = text
      autosize(); paintComposer()
      if (e.results[e.results.length - 1].isFinal) submit(text)
    }
    rec.onerror = (e) => {
      S.listening = false; dom.mic.classList.remove('listening'); setHanaState('idle')
      say(e.error === 'not-allowed' ? 'Microphone permission was not granted.' : `Voice input stopped: ${e.error}`, true)
    }
    rec.start()
  }

  // ------------------------------------------------------------------ live events from the main process
  function onEvent(e) {
    if (!e) return
    if (e.type === 'approval') { if (!S.approvals.some((a) => a.id === e.id)) { S.approvals.push(e); if (S.inited) paintThread(true) } return }
    if (e.type === 'approval:done') { S.approvals = S.approvals.filter((a) => a.id !== e.id); if (S.inited) paintThread(false); return }
    if (!S.inited) return
    const cur = (sid) => sid === S.currentId
    switch (e.type) {
      case 'session:cleared':
        if (cur(e.sessionId)) {
          S.messages = []
          S.busy.delete(e.sessionId)
          paintThread(true)
          paintComposer()
        }
        loadSessionsSoon()
        break
      case 'message':
        if (cur(e.message.session_id)) {
          addMessage(e.message)
          if (e.message.role === 'assistant') {
            speak(e.message.content)
            setHanaState('idle')
          }
        }
        loadSessionsSoon()
        break
      case 'assistant:start':
        S.busy.add(e.message.session_id)
        if (cur(e.message.session_id)) addMessage(e.message)
        setHanaState('thinking')
        paintComposer()
        break
      case 'assistant:token': {
        if (!cur(e.sessionId)) break
        const m = findMsg(e.id); if (!m) break
        m.content += e.delta; schedule(e.id)
        setHanaState('speaking')
        break
      }
      case 'assistant:done': {
        S.busy.delete(e.sessionId)
        if (cur(e.sessionId)) {
          const m = findMsg(e.id)
          if (m) {
            m.content = e.content
            paintThread(false)
            speak(e.content)
          }
        }
        setHanaState('idle')
        paintComposer(); loadSessionsSoon()
        break
      }
      case 'assistant:remove':
        S.busy.delete(e.sessionId)
        if (cur(e.sessionId)) { S.messages = S.messages.filter((m) => m.id !== e.id); paintThread(false) }
        setHanaState('idle')
        paintComposer()
        break
      case 'term:data': { if (!cur(e.sessionId)) break; const m = findMsg(e.id); if (!m) break; m.content = (m.content + e.text).slice(-30000); schedule(e.id); break }
      case 'term:progress': { if (!cur(e.sessionId)) break; const m = findMsg(e.id); if (!m) break; m.meta = { ...(m.meta || {}), progress: e.progress }; schedule(e.id); break }
      case 'term:end': { if (cur(e.sessionId)) { const m = findMsg(e.id); if (m) { m.meta = e.meta; schedule(e.id) } } loadSessionsSoon(); break }
    }
  }
  // ------------------------------------------------------------------ composer
  function paintComposer() {
    const busy = S.busy.has(S.currentId)
    const send = dom.send
    send.replaceChildren(icon(busy ? 'square' : 'arrow-up', 16))
    send.classList.toggle('busy', busy)
    send.disabled = !busy && !dom.input.value.trim()
    send.title = busy ? 'Stop' : 'Send'; send.setAttribute('aria-label', busy ? 'Stop' : 'Send')
  }
  function autosize() { const i = dom.input; i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 160) + 'px' }
  async function submit(text) {
    text = (text ?? dom.input.value).trim()
    if (!text) return
    if (S.currentId == null) await newSession()
    if (S.busy.has(S.currentId) && !text.startsWith('/')) return say('Wait for the reply, or press stop.')
    dom.input.value = ''; autosize(); hideSuggest(); paintComposer()
    const studioContext = window.HanaStudio && typeof window.HanaStudio.context === 'function'
      ? window.HanaStudio.context()
      : null
    const res = await call('chat:send', S.currentId, text, studioContext)
    if (!res || !res.ok) { say((res && res.error) || 'Could not send.', true); return }
    addMessage(res.message); loadSessionsSoon()
  }
  const matches = () => {
    const v = dom.input.value
    if (!v.startsWith('/') || /\s/.test(v)) return []
    const q = v.slice(1).toLowerCase()
    return S.commands.filter((c) => c.name.startsWith(q))
  }
  function showSuggest() {
    const list = matches(), box = dom.suggest
    if (!list.length) return hideSuggest()
    S.sg = Math.min(S.sg, list.length - 1)
    box.replaceChildren(...list.map((c, i) => {
      const d = h('div', { class: 'ch-sg' + (i === S.sg ? ' sel' : ''), role: 'option' }, h('b', null, '/' + c.name), h('span', null, c.desc))
      d.addEventListener('mousedown', (ev) => { ev.preventDefault(); pick(i) })
      return d
    }))
    box.classList.remove('hidden')
  }
  const hideSuggest = () => { dom.suggest.classList.add('hidden'); S.sg = 0 }
  function pick(i) { const c = matches()[i]; if (!c) return; dom.input.value = '/' + c.name + ' '; hideSuggest(); autosize(); paintComposer(); dom.input.focus() }

  // ------------------------------------------------------------------ AIs: picker, status, settings sheet
  const activeName = () => { const a = S.ais.find((x) => x.id === S.activeAi); return a ? a.name : 'AI' }
  function paintPicker() {
    dom.model.textContent = activeName()
    dom.model.title = 'The shared Studio assistant'
  }
  function applyAis(r) {
    S.ais = r.list; S.kinds = r.kinds; S.activeAi = r.active; paintPicker()
    const active = S.ais.find((ai) => ai.id === S.activeAi)
    if (active) window.dispatchEvent(new CustomEvent('hana:model-status', { detail: { name: active.name } }))
  }
  async function health() {
    const r = await call('server:health')
    const ok = r && r.ok
    dom.status.className = 'ch-status ' + (ok ? 'on' : 'off')
    dom.statusText.textContent = ok ? 'Online' : 'Offline'
    dom.status.setAttribute('aria-label', `Hana server ${ok ? 'online' : 'offline'}; open Engine settings`)
    return r
  }
  window.addEventListener('hana:ai-selected', async () => {
    if (!S.inited) return
    const r = await call('ais:get')
    if (!bad(r)) { applyAis(r); health() }
  })
  const field = (label, input) => h('div', { class: 'ch-field' }, h('label', null, label), input)
  function aiCard(d) {
    const hint = h('p', { class: 'ch-hint' }, 'Use the current Colab serving URL, or a local Ollama-compatible server. Colab URLs change when the runtime restarts.')
    const url = h('input', { class: 'ch-in', spellcheck: 'false', 'aria-label': 'Hana server URL', placeholder: 'https://your-colab-server.example' }); url.value = d.baseUrl
    const model = h('input', { class: 'ch-in', spellcheck: 'false', 'aria-label': 'Hana model name', placeholder: 'hana-v1' }); model.value = d.model || 'hana-v1'
    const msg = h('span', { class: 'ch-test-msg' })
    const test = h('button', { type: 'button', class: 'ch-mini' }, 'Test connection')
    url.oninput = () => { d.baseUrl = url.value }; model.oninput = () => { d.model = model.value }
    test.onclick = async () => {
      msg.className = 'ch-test-msg'; msg.textContent = 'Testing...'; test.disabled = true
      const r = await call('ais:test', { id: d.id, kind: 'pluffy', baseUrl: d.baseUrl, model: d.model })
      test.disabled = false; msg.textContent = (r && (r.message || r.error)) || 'No result.'; msg.className = 'ch-test-msg ' + (r && r.ok ? 'good' : 'bad')
    }
    return h('div', { class: 'ch-ai' },
      h('strong', null, 'Seol-ah Hana'), hint,
      field('Colab or local server URL', url), field('Model name', model),
      h('div', { class: 'ch-ai-row' }, test, msg))
  }
  // ------------------------------------------------------------------ build the view once
  function build() {
    dom.search = h('input', { class: 'ch-search-in', placeholder: 'Search chats', 'aria-label': 'Search chats', autocomplete: 'off', spellcheck: 'false' })
    dom.sessions = h('ul', { class: 'ch-sessions' })
    dom.model = h('span', { class: 'ch-model', 'aria-label': 'Selected AI' })
    dom.statusText = h('span')
    dom.status = h('button', { type: 'button', class: 'ch-status', title: 'Open Hana connection settings in Engine', 'aria-label': 'Hana server status; open Engine settings' }, h('i', { class: 'ch-st-dot' }), dom.statusText)
    dom.activity = h('span', { class: 'ch-activity hidden', role: 'status', 'aria-live': 'polite' })
    dom.thread = h('div', { class: 'ch-thread', role: 'log', 'aria-live': 'polite' })
    dom.scroll = h('div', { class: 'ch-scroll' }, dom.thread)
    dom.input = h('textarea', { class: 'ch-input', rows: '1', placeholder: 'Ask, describe an app, or type / for a command', 'aria-label': 'Message' })
    dom.mic = h('button', { type: 'button', class: 'ch-mic', 'aria-label': 'Speak to Hana', title: 'Speak to Hana', onclick: startListening }, icon('mic', 16))
    dom.voice = h('button', { type: 'button', class: 'ch-voice', 'aria-label': 'Toggle Hana voice', title: 'Turn Hana voice on', 'aria-pressed': 'false', onclick: () => {
      S.voice = !S.voice
      dom.voice.classList.toggle('on', S.voice)
      dom.voice.setAttribute('aria-pressed', S.voice ? 'true' : 'false')
      dom.voice.title = S.voice ? 'Turn Hana voice off' : 'Turn Hana voice on'
      if (!S.voice && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    } }, icon('volume-2', 16))
    dom.send = h('button', { type: 'button', class: 'ch-send', 'aria-label': 'Send' })
    dom.suggest = h('div', { class: 'ch-suggest hidden', role: 'listbox' })
    root().replaceChildren(h('div', { class: 'ch' },
      h('aside', { class: 'ch-side' },
        h('button', { type: 'button', class: 'ch-new', onclick: newSession }, icon('plus', 16), 'New chat'),
        h('label', { class: 'ch-search' }, icon('search', 15), dom.search),
        dom.sessions),
      h('section', { class: 'ch-main' },
        h('header', { class: 'ch-top' },
          h('div', { class: 'ch-top-l' }, h('span', { class: 'ch-lbl' }, dom.model), dom.status, dom.activity),
          h('div', { class: 'ch-top-r' },
            dom.voice)),
        dom.scroll,
        h('div', { class: 'ch-composer' }, dom.suggest,
          h('div', { class: 'ch-box' }, dom.mic, dom.input, dom.send),
            h('p', { class: 'ch-scope' }, 'Hana asks before changing your tatemonos.')))))

    dom.search.oninput = debounce((e) => { S.query = e.target.value; loadSessions() }, 200)
    dom.status.onclick = () => window.HanaStudio && window.HanaStudio.navigate('engine')
    dom.send.onclick = () => { if (S.busy.has(S.currentId)) call('chat:stop', S.currentId); else submit() }
    dom.input.addEventListener('input', () => { autosize(); paintComposer(); showSuggest() })
    dom.input.addEventListener('keydown', (e) => {
      const open = !dom.suggest.classList.contains('hidden')
      if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const n = dom.suggest.children.length; S.sg = (S.sg + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; showSuggest(); return }
      if (open && e.key === 'Tab') { e.preventDefault(); pick(S.sg); return }
      if (e.key === 'Escape') { hideSuggest(); return }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit() }
    })
  }

  async function init() {
    build()
    const [settings, ais, commands, pend] = await Promise.all([call('settings:get'), call('ais:get'), call('commands:list'), pluffy.chatPending().catch(() => [])])
    if (bad(ais)) { root().replaceChildren(h('div', { class: 'ch-hello' }, h('h2', null, 'Chat could not start'), h('p', null, ais.error || 'Unknown error'), h('button', { type: 'button', class: 'ch-approve', onclick: () => { S.inited = false; init() } }, 'Try again'))); return }
    S.settings = settings && !bad(settings) ? settings : { agent: 'off' }
    S.commands = Array.isArray(commands) ? commands : []
    if (Array.isArray(pend)) for (const a of pend) if (!S.approvals.some((x) => x.id === a.id)) S.approvals.push(a)
    applyAis(ais)
    S.inited = true
    await loadSessions()
    if (S.sessions.length) await selectSession(S.sessions[0].id); else await newSession()
    paintComposer(); autosize()
    health().then((r) => {
      if (!r || !r.ok) say(`${activeName()}: ${(r && r.error) || 'not reachable'}. Check the Engine page for connection settings.`, true)
    })
    setInterval(() => { if (root().getClientRects().length) health() }, 20000)
  }

  function initialize() {
    if (!S.inited && !S.starting) S.starting = init().finally(() => { S.starting = null })
    return S.starting || Promise.resolve()
  }

  async function engineSettings() {
    await initialize()
    const section = h('section', { class: 'engine-hana-settings' },
      h('h3', null, 'Hana settings'),
      h('p', { class: 'ch-hint' }, "Configure Hana's Studio actions and connect to her Colab or local server."))
    if (!S.inited) {
      section.append(h('p', { class: 'note warn' }, 'Hana connection settings could not be loaded.'))
      return section
    }

    const edit = h('button', { type: 'button', role: 'switch', class: 'ch-switch', 'aria-label': 'Enable Hana actions' }, h('span', { class: 'ch-knob' }))
    const editMessage = h('span', { class: 'ch-setting-msg', 'aria-live': 'polite' })
    const syncEdit = () => {
      const enabled = S.settings.agent === 'on'
      edit.setAttribute('aria-checked', enabled ? 'true' : 'false')
      edit.classList.toggle('on', enabled)
    }
    edit.onclick = async () => {
      const agent = S.settings.agent === 'on' ? 'off' : 'on'
      edit.disabled = true
      editMessage.classList.remove('bad')
      editMessage.textContent = 'Saving...'
      const result = await call('settings:set', { agent })
      edit.disabled = false
      if (bad(result)) {
        editMessage.classList.add('bad')
        editMessage.textContent = result && result.error || 'Could not update the AI edit setting.'
        return
      }
      S.settings = result.settings
      syncEdit()
      editMessage.textContent = 'Setting saved.'
    }
    syncEdit()
    section.append(
      h('div', { class: 'engine-edit-setting' },
        h('div', {}, h('strong', null, 'Enable Hana actions'), h('p', { class: 'ch-hint' }, 'Hana can use visible Studio controls and supported Pluffy commands. File changes and commands that start or change things ask first.')),
        edit),
      editMessage)

    S.draft = S.ais.map((ai) => ({ ...ai, model: ai.model || 'hana-v1', key: '' }))
    const list = h('div', { class: 'ch-ai-list' }, S.draft.map(aiCard))
    const message = h('span', { class: 'ch-setting-msg', 'aria-live': 'polite' })
    const save = h('button', { type: 'button', class: 'primary', onclick: async () => {
      save.disabled = true
      message.textContent = 'Saving...'
      const result = await call('ais:save', {
        list: S.draft.map((ai) => ({ id: ai.id, name: 'Seol-ah Hana', kind: 'pluffy', baseUrl: ai.baseUrl, model: ai.model, trained: true })),
        active: S.activeAi,
      })
      save.disabled = false
      if (bad(result)) {
        message.textContent = result && result.error || 'Could not save the Hana connection.'
        message.classList.add('bad')
        return
      }
      applyAis(result)
      message.classList.remove('bad')
      message.textContent = 'Hana connection saved.'
      health()
    } }, 'Save connection')
    section.append(list, h('div', { class: 'engine-hana-actions' }, save, message))

    const clearMessage = h('span', { class: 'ch-setting-msg', 'aria-live': 'polite' })
    const clear = h('button', { type: 'button', class: 'btn', onclick: async () => {
      const sessionId = S.currentId
      if (!sessionId) { clearMessage.textContent = 'There is no current chat to clear.'; return }
      if (!window.confirm('Clear the current chat? This removes its messages and stops its active response or terminal commands. Other chats are untouched.')) return
      clear.disabled = true
      clearMessage.classList.remove('bad')
      clearMessage.textContent = 'Clearing...'
      const result = await call('messages:clear', sessionId)
      clear.disabled = false
      if (bad(result)) {
        clearMessage.classList.add('bad')
        clearMessage.textContent = result && result.error || 'Could not clear this chat.'
        return
      }
      await loadSessions()
      await selectSession(sessionId)
      clearMessage.textContent = 'Current chat cleared.'
    } }, 'Clear current chat')
    section.append(
      h('div', { class: 'engine-clear-chat' },
        h('div', {}, h('strong', null, 'Conversation history'), h('p', { class: 'ch-hint' }, 'Clear only the currently selected chat. Other chats are kept.')),
        clear),
      clearMessage)
    return section
  }

  return {
    onEvent,
    initialize,
    engineSettings,
    show() { return initialize().then(() => { if (S.inited && root().getClientRects().length) dom.input && dom.input.focus() }) },
    listen() { return this.show().then(() => { if (S.inited && root().getClientRects().length) startListening() }) },
    stopListening() { if (S.listening && S.recognition) S.recognition.stop() },
  }
})()
