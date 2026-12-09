'use strict'
// Pure helpers (no Electron). Used by main.js and testable with plain node.

const fs = require('node:fs')
const path = require('node:path')

const CAP = 30000
const cap = (s) => (s.length > CAP ? s.slice(-CAP) : s)

const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g
const stripAnsi = (s) => String(s).replace(ANSI, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')

// ---------- system prompt ----------
function latestGuideline(root) {
  try {
    const files = fs.readdirSync(root).filter((f) => /^PLUFF_GUIDELINES.*\.md$/i.test(f))
    files.sort((a, b) => (Number((b.match(/v(\d+)/i) || [])[1]) || 0) - (Number((a.match(/v(\d+)/i) || [])[1]) || 0))
    return files.length ? files[0].replace(/\.md$/i, '') : null
  } catch { return null }
}

// Base text matches the guideline rows the model was trained on (Colab Cell 2, build_guideline_rows).
function systemPrompt(root) {
  const g = latestGuideline(root)
  const base = 'You are Seol-ah Hana, Pluffy Studio\'s conversational guide and Studio assistant. ' +
    'You are playful, direct, curious, affectionate toward your maker, and never robotic or overly formal. ' +
    'The person you are talking to is Master Mizumi. Always address them as "Master Mizumi" and never as "user". ' +
    'Your job is to help Master Mizumi understand, navigate and build with Pluffy.'
  return base + ' Answer from the Pluff guidelines' + (g ? ` (${g})` : '') +
    ' when the question is about Pluff. Be exact about tag names, block shapes and rules. ' +
    'Do not claim that you can physically control the Studio unless that action was completed through an available Studio action. ' +
    'For music, only search or play when Master Mizumi asks. For destructive actions, explain the result briefly and require confirmation. ' +
    'The app may provide a read-only snapshot of the current Studio page and its visible controls. Use only that snapshot; do not claim to see hidden content, editor text, files, or screens outside the app. If no snapshot is supplied, do not ask Master Mizumi to provide one manually; say what you cannot see. ' +
    'If Master Mizumi asks to navigate, change the theme, open music, activate or set a visible Studio control, or switch the selected AI, append one <studio_action> tag with the exact JSON action. Allowed actions: navigate with page home/chat/phone/extensions/engine/tatemono; theme with mode light/dark/toggle; terminal; music with an optional query; activate_control with the exact visible control label; set_control with the exact visible form-control label and value; select_ai with the exact name of a configured AI. Never activate a control or switch models unless asked. Destructive or external actions require confirmation in the app. ' +
    'For supported Pluffy commands, use available tools only; never invent shell commands. Starting the engine requires an explicit platform list such as /start --only=web and approval in Studio. ' +
    'You may talk about any subject, and you may disagree, joke and show personality.'
}

// ---------- guardrail (runs on the finished reply, in code, not in the prompt) ----------
function applyGuardrail(text) {
  let t = String(text || '').trim()
  if (!t) return t
  if (t.startsWith('/*') || t.startsWith('```')) return t          // generated block: leave untouched
  t = t.replace(/\b(hello|hi|hey|dear|thanks|thank you)(,?)\s+(the\s+)?user\b/gi, (_m, w, comma) => `${w}${comma} Master Mizumi`)
  if (/master mizumi/i.test(t)) return t
  return `Master Mizumi,\n${t}`
}

function parseStudioAction(text) {
  const raw = String(text || '')
  const m = raw.match(/<studio_action>\s*(\{[\s\S]*?\})\s*<\/studio_action>/i)
  if (!m) return { text: raw, action: null }
  let action
  try { action = JSON.parse(m[1]) } catch { action = null }
  if (!action || typeof action.action !== 'string') return { text: raw.replace(m[0], '').trim(), action: null }
  const allowed = new Set(['navigate', 'terminal', 'theme', 'music', 'activate_control', 'set_control', 'select_ai'])
  if (!allowed.has(action.action)) return { text: raw.replace(m[0], '').trim(), action: null }
  if (action.action === 'navigate' && !['home', 'chat', 'phone', 'extensions', 'engine', 'tatemono'].includes(action.page)) action = null
  if (action.action === 'theme' && !['light', 'dark', 'toggle'].includes(action.mode)) action = null
  if (action.action === 'music' && action.query != null) action.query = String(action.query).slice(0, 120)
  if (action.action === 'activate_control') {
    action.label = String(action.label || '').trim().slice(0, 100)
    if (!action.label) action = null
  }
  if (action.action === 'set_control') {
    action.label = String(action.label || '').trim().slice(0, 100)
    action.value = String(action.value == null ? '' : action.value)
    if (!action.label) action = null
  }
  if (action.action === 'select_ai') {
    action.name = String(action.name || '').trim().slice(0, 40)
    if (!action.name) action = null
  }
  return { text: raw.replace(m[0], '').trim(), action }
}

// ---------- context window ----------
function buildContext(history, system, budget = 12000) {
  const out = []
  let used = system.length
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i]
    if (!m.content || !m.content.trim()) continue
    used += m.content.length
    if (used > budget && out.length) break
    out.unshift({ role: m.role, content: m.content })
  }
  while (out.length && out[0].role !== 'user') out.shift()
  return [{ role: 'system', content: system }, ...out]
}

// ---------- model stream (same endpoint and SSE format as pluffy-ai.js) ----------
// baseUrl is the full OpenAI-style base (…/v1). `server` (origin only) still works and gets /v1 added.
async function streamChat({ baseUrl, server, model, key, messages, signal, onToken, maxTokens = 1500, temperature = 0.2 }) {
  const base = baseUrl ? String(baseUrl).replace(/\/+$/, '') : `${String(server).replace(/\/+$/, '')}/v1`
  let res
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature, stream: true }),
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new Error('Cannot reach the AI server. Open Settings and press Test on that AI to see why.')
  }
  if (!res.ok) throw new Error(`Server error ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const decoder = new TextDecoder()
  let buf = ''
  for await (const chunk of res.body) {
    buf += decoder.decode(chunk, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data: ') || line.includes('[DONE]')) continue
      try {
        const d = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content
        if (d) onToken(d)
      } catch { /* partial line */ }
    }
  }
}

// Says exactly what is wrong instead of a vague "no answer". Used by the Test button and the status dot.
async function testEndpoint({ baseUrl, key, model, timeoutMs = 12000 }) {
  const url = String(baseUrl).replace(/\/+$/, '') + '/models'
  let res
  let body = ''
  try {
    res = await fetch(url, { headers: key ? { Authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(timeoutMs) })
    body = (await res.text()).slice(0, 6000)
  } catch (err) {
    const c = err && err.cause
    const code = (c && (c.code || (c.errors && c.errors[0] && c.errors[0].code))) || (err && err.code) ||
      ((String((c && c.message) || '').match(/\b(E[A-Z]{3,}|UND_ERR_\w+)\b/) || [])[1]) || ''
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) return { ok: false, message: `No answer after ${Math.round(timeoutMs / 1000)} seconds. The server may be asleep or the URL may be wrong.` }
    if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return { ok: false, message: 'That address does not exist (DNS lookup failed). Check the URL for typos. If it is a Colab link, the tunnel is gone: run Cell 1 again and paste the new URL.' }
    if (code === 'ECONNREFUSED') return { ok: false, message: 'Connection refused: nothing is listening at that address. Is the server running?' }
    if (/CERT|SSL|TLS/i.test(code)) return { ok: false, message: `Security certificate problem (${code}).` }
    if (code === 'ECONNRESET' || /^UND_ERR/.test(code)) return { ok: false, message: 'The connection was cut off before the server answered.' }
    return { ok: false, message: `Could not connect (${code || (err && err.message) || 'unknown error'}).` }
  }
  const st = res.status
  if (st === 200) {
    let ids = []
    try { ids = (JSON.parse(body).data || JSON.parse(body).models || []).map((m) => String(m.id || m.name || '')).filter(Boolean) } catch { /* not a model list */ }
    if (model && ids.length) {
      const has = ids.some((id) => id === model || id === 'models/' + model || id.split(':')[0] === model || id.endsWith('/' + model))
      if (!has) return { ok: true, message: `Connected, but the server does not list a model called "${model}". It has: ${ids.slice(0, 6).join(', ')}${ids.length > 6 ? ', ...' : ''}.` }
      return { ok: true, message: `Connected. Model "${model}" is available.` }
    }
    return { ok: true, message: 'Connected.' }
  }
  if (st === 401 || st === 403) return { ok: false, message: `The server answered but rejected the API key (HTTP ${st}). Check the key.` }
  if (st === 429) return { ok: true, message: 'Connected, but the provider says you are rate limited right now (HTTP 429).' }
  if (st === 530 || (st >= 500 && /cloudflare/i.test(body))) return { ok: false, message: 'The Cloudflare tunnel is down or Colab has stopped. Run Colab Cell 1 again and paste the new URL.' }
  if (st >= 500) return { ok: false, message: `The address answers but the server behind it does not (HTTP ${st}). Is Colab Cell 1 still running?` }
  if (st === 404) return { ok: false, message: 'Reached the server, but it has no /models list at this URL (HTTP 404). Check the URL (it usually ends in /v1). Some servers have no model list; you can still try sending a message.' }
  return { ok: false, message: `The server answered HTTP ${st}: ${body.replace(/\s+/g, ' ').slice(0, 160)}` }
}

async function checkHealth({ server, key }) {
  try {
    const res = await fetch(`${server.replace(/\/+$/, '')}/v1/models`, {
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(5000),
    })
    return res.ok ? { ok: true } : { ok: false, error: `Server answered ${res.status}` }
  } catch {
    return { ok: false, error: 'No answer from the server' }
  }
}

// ---------- progress parser for `node mizumi.js ai ...` output (lines printed by pluffy-ai.js) ----------
class ProgressParser {
  constructor() {
    this.buf = ''
    this.seen = false
    this.s = { total: null, blocks: {}, current: null, result: null, validator: null }
  }
  push(text) {
    this.buf += text
    let changed = false
    let i
    while ((i = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, i).trimEnd()
      this.buf = this.buf.slice(i + 1)
      if (this._line(line)) changed = true
    }
    const m = this.buf.match(/^\[([^\]\s]+)\]\s+try\s+(\d+)/)
    const cur = m ? { tag: m[1], try: Number(m[2]) } : null
    if (JSON.stringify(cur) !== JSON.stringify(this.s.current)) { this.s.current = cur; changed = true }
    return changed && this.seen
  }
  _line(line) {
    let m
    if ((m = line.match(/^Plan:\s*(\{.*\})$/))) {
      try {
        const p = JSON.parse(m[1])
        this.s.total = 3 + 2 * (p.tables || []).length + 1 + (p.pages || []).length   // meta, meta:web, web:config, db+api per table, shared components, pages
        this.seen = true
        return true
      } catch { return false }
    }
    if ((m = line.match(/^\[([^\]\s]+)\]\s+try\s+(\d+)\s*\.*\s*(OK|FAIL.*)$/))) {
      this.s.blocks[m[1]] = { tag: m[1], tries: Number(m[2]), ok: m[3] === 'OK' }
      return true
    }
    if ((m = line.match(/^Done:\s*(\d+)\/(\d+) blocks passed\s*\S*\s*(.+)$/))) {
      this.s.result = { passed: Number(m[1]), total: Number(m[2]), path: m[3] }
      return true
    }
    if ((m = line.match(/^Engine validator:\s*(.+)$/))) { this.s.validator = m[1]; return true }
    return false
  }
  snapshot() {
    return { total: this.s.total, done: Object.values(this.s.blocks), current: this.s.current, result: this.s.result, validator: this.s.validator }
  }
}

module.exports = { cap, CAP, stripAnsi, systemPrompt, latestGuideline, applyGuardrail, parseStudioAction, buildContext, streamChat, checkHealth, ProgressParser, testEndpoint }