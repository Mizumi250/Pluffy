'use strict'
// Pluffy Studio currently uses Hana's Colab server or a local Ollama-compatible server.

const KINDS = {
  pluffy: {
    label: 'Colab / Ollama',
    url: '', model: 'hana-v1', needsKey: false, small: true,
    hint: 'Paste the URL printed by the Colab serving cell after --server (it changes every run). For local Ollama use http://127.0.0.1:11434.',
  },
}

const MAX_AIS = 1
const MODEL_RE = /^[A-Za-z0-9._:/@+-]{1,120}$/

// "https://x.trycloudflare.com" -> ".../v1" for Pluffy/Ollama. Strips a pasted "/chat/completions".
function normalizeBase(kind, url) {
  let u
  try { u = new URL(String(url || '').trim()) } catch { throw new Error('The URL is not valid. It must start with http:// or https://') }
  if (!/^https?:$/.test(u.protocol)) throw new Error('The URL must start with http:// or https://')
  let p = u.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
  if (kind === 'pluffy' && p === '') p = '/v1'
  return u.origin + p
}

// The origin pluffy-ai.js wants for --server (it adds /v1 itself).
const serverOrigin = (baseUrl) => String(baseUrl || '').replace(/\/+$/, '').replace(/\/v1$/, '')

// Check one AI coming from the settings screen. Returns the clean object or throws a readable Error.
function validateAi(d) {
  if (!d || d.kind !== 'pluffy') throw new Error('Pluffy Studio currently supports Seol-ah Hana through Colab or local Ollama only.')
  const name = 'Seol-ah Hana'
  const kind = 'pluffy'
  let baseUrl
  try { baseUrl = normalizeBase(kind, d.baseUrl) } catch (e) { throw new Error(`${name}: ${e.message}`) }
  const model = String(d.model || '').trim()
  if (!MODEL_RE.test(model)) throw new Error(`${name}: enter a model name (letters, numbers and . _ : / - only).`)
  const id = /^[A-Za-z0-9_-]{1,40}$/.test(String(d.id || '')) ? String(d.id) : 'ai_' + Math.random().toString(36).slice(2, 8)
  return { id, name, kind, baseUrl, model, trained: true }
}

// The Studio has one shared Hana endpoint, not a selectable list of providers.
function validateList(list) {
  if (!Array.isArray(list) || list.length !== 1) throw new Error('Studio uses one Seol-ah Hana model.')
  const out = list.map(validateAi)
  return out
}

// Convert the former fixed server setting to the single Hana endpoint.
function migrate(s) {
  const server = s.server && /^https?:/.test(s.server) ? s.server : 'http://127.0.0.1:11434'
  const list = [{
    id: 'hana', name: 'Seol-ah Hana', kind: 'pluffy', baseUrl: normalizeBase('pluffy', server),
    model: s.model || 'hana-v1', trained: true,
  }]
  return { list, active: 'hana' }
}

// What the agent loop needs. Small local models get small limits (8k context); hosted ones get big ones.
function toProvider(ai, key) {
  const small = !!(KINDS[ai.kind] && KINDS[ai.kind].small)
  return {
    name: ai.kind, label: ai.name, baseUrl: ai.baseUrl, model: ai.model, key,
    nativeTools: true, timeoutMs: 240000,
    maxToolChars: small ? 4000 : 12000, historyChars: small ? 6000 : 60000, ctxChars: small ? 15000 : 300000,
  }
}

module.exports = { KINDS, MAX_AIS, normalizeBase, serverOrigin, validateAi, validateList, migrate, toProvider }
