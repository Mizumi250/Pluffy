// Editor helpers for the phone: the same linter, block outline, quick fixes and "Add block" planner the
// Studio desktop editor uses, taken from the engine's own vscode-extension/lib/scaffold.mjs (so the
// phone, Studio, VS Code and `mizumi check` can never disagree).
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ROOT, TATEMONOS } from './paths.js'
import { dirOf } from './tatemono.js'

const fail = (message, status = 400) => Object.assign(new Error(message), { status })
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const PAGE_KEYS = ['web:page', 'native:page', 'lynx:page']
const LAYOUT_KEYS = ['web:layout', 'native:layout', 'lynx:layout']

let cache = null
async function api() {
  const file = path.join(ROOT, 'vscode-extension', 'lib', 'scaffold.mjs')
  let st
  try { st = fs.statSync(file) } catch { throw fail('The block registry is missing in this folder. Update the engine.', 500) }
  if (!cache || cache.mtime !== st.mtimeMs) cache = { mtime: st.mtimeMs, mod: import(pathToFileURL(file).href + '?v=' + Math.floor(st.mtimeMs)) }
  return cache.mod
}

function diskWarnings(name, text, a) {
  if (!a.scanSource) return []
  const out = []
  for (const o of a.scanSource(text).openers) {
    if (o.tag !== 'meta:web') continue
    const m = /^\s*favicon:\s*(\S+)/m.exec(o.yaml || '')
    const fav = m && /^\/tatemonos\/[^/]+\/assets\/(.+)$/.exec(m[1].replace(/^["']|["']$/g, ''))
    if (fav && !fs.existsSync(path.join(TATEMONOS, name, 'assets', fav[1]))) out.push({ msg: `favicon assets/${fav[1]} does not exist yet (meta:web points at it)`, line: o.line })
  }
  return out
}

export async function info() {
  const a = await api()
  return { backends: [{ k: 'auto', label: 'Auto' }, ...(a.BACKENDS || []).map((k) => ({ k, label: a.BACKEND_LABEL?.[k] || k }))] }
}

export async function lint(name, text, variant = null) {
  dirOf(name)
  const a = await api()
  const r = a.lintSource(String(text ?? ''), { variant: variant && variant !== 'auto' ? variant : null, slug: name })
  const map = (f, level) => ({ level, line: f.line || 1, message: f.msg })
  return { problems: [...r.errors.map((f) => map(f, 'error')), ...[...r.warnings, ...diskWarnings(name, text, a)].map((f) => map(f, 'warning'))].sort((x, y) => x.line - y.line), errors: r.errors.length, warnings: r.warnings.length }
}

export async function outline(name, text) {
  dirOf(name)
  const a = await api()
  const src = String(text ?? ''), lines = src.split(/\r?\n/)
  const blocks = []
  for (const o of a.scanSource(src).openers) {
    if (o.decl !== undefined || /^(import|resolved):/.test(o.tag)) continue
    const start = o.line - 1
    const endRe = new RegExp('^\\s*/\\*\\s*@arkzen:' + escapeRe(o.tag) + ':end\\s*\\*/')
    let end = -1
    for (let i = start; i < lines.length; i++) if (endRe.test(lines[i])) { end = i; break }
    blocks.push({ tag: o.tag, line: o.line, end: (end < 0 ? start : end) + 1 })
  }
  return { blocks }
}

// Quick fixes: the same three the desktop editor offers. Edits are line/column ranges the phone applies to its text.
export function fixes(text, issues = []) {
  const lines = String(text ?? '').split(/\r?\n/)
  const OPENER_RE = /^\s*\/\*\s*@arkzen:(?!import:|resolved:)(?![^\s*]*:page:(?:lynx:)?layout:)([A-Za-z0-9:_+.{}-]+)/
  const isOpener = (l) => { const m = OPENER_RE.exec(l); return !!m && !m[1].endsWith(':end') }
  const out = []
  ;(Array.isArray(issues) ? issues : []).forEach((d, issue) => {
    const row = Math.min(Math.max((d.line || 1) - 1, 0), Math.max(lines.length - 1, 0))
    const msg = String(d.message || '')
    let m
    if ((m = /^@arkzen:(\S+) is missing its closing \/\* @arkzen:\S+:end \*\/$/.exec(msg))) {
      let next = lines.length
      for (let j = row + 1; j < lines.length; j++) if (isOpener(lines[j])) { next = j; break }
      let k = next - 1
      while (k > row && !lines[k].trim()) k--
      const c = (lines[k] || '').length
      out.push({ issue, title: `Add closing /* @arkzen:${m[1]}:end */`, edits: [{ sl: k, sc: c, el: k, ec: c, text: `\n/* @arkzen:${m[1]}:end */` }] })
    } else if (/^@arkzen:oauth requires auth: true/.test(msg)) {
      const open = lines.findIndex((l) => /^\s*\/\*\s*@arkzen:meta\s*$/.test(l))
      if (open < 0) return
      let close = open + 1
      while (close < lines.length && !lines[close].includes('*/')) close++
      let edit = null
      for (let i = open + 1; i < close; i++) if (/^\s*auth:/.test(lines[i])) { edit = { sl: i, sc: 0, el: i, ec: lines[i].length, text: 'auth: true' }; break }
      if (!edit) {
        let at = open
        for (let i = open + 1; i < close; i++) if (/^\s*name:/.test(lines[i])) { at = i; break }
        edit = { sl: at, sc: lines[at].length, el: at, ec: lines[at].length, text: '\nauth: true' }
      }
      out.push({ issue, title: 'Set auth: true in @arkzen:meta', edits: [edit] })
    } else if ((m = /^@arkzen:(\S+?): .*Did you mean "([^"]+)"\?/.exec(msg))) {
      const tag = m[1], fixed = tag.slice(0, tag.lastIndexOf(':') + 1) + m[2], edits = []
      const opener = new RegExp(escapeRe('@arkzen:' + tag) + '(?![\\w:+-])').exec(lines[row] || '')
      if (opener) edits.push({ sl: row, sc: opener.index, el: row, ec: opener.index + opener[0].length, text: '@arkzen:' + fixed })
      const closeRe = new RegExp(escapeRe('@arkzen:' + tag + ':end'))
      for (let i = row + 1; i < lines.length; i++) { const c = closeRe.exec(lines[i]); if (c) { edits.push({ sl: i, sc: c.index, el: i, ec: c.index + c[0].length, text: '@arkzen:' + fixed + ':end' }); break } }
      if (edits.length) out.push({ issue, title: `Rename block to @arkzen:${fixed}`, edits })
    }
  })
  return { fixes: out }
}

const gameKind = (t) => (/@arkzen:godot:project/.test(t) ? 'godot' : /@arkzen:unity:project/.test(t) ? 'unity' : /@arkzen:unreal:project/.test(t) ? 'unreal' : null)

export async function catalog(name, text) {
  dirOf(name)
  const a = await api()
  if (!a.BLOCKS) throw fail('The block registry is missing. Update the engine.', 500)
  const src = String(text ?? ''), game = gameKind(src)
  const blocks = a.BLOCKS.filter((b) => (game ? b.game === game : !b.game)).map((b) => {
    let problem = null
    try { problem = b.needs ? b.needs(src) || null : null } catch { /* ignore */ }
    return {
      key: b.key, group: b.group, sub: b.sub, once: !!b.once, composite: !!b.composite, problem,
      variants: b.variants ? { list: b.variants.list, optional: !!b.variants.optional, labels: b.variants.labels || null, backend: !!b.variants.backend } : null,
      name: b.name ? { prompt: b.name.prompt, def: b.name.def ?? '', choices: b.name.choices || null } : null,
      extra: b.extra ? { key: b.extra.key, prompt: b.extra.prompt, def: b.extra.def ?? '' } : null,
      pageLayout: PAGE_KEYS.includes(b.key), layoutParent: LAYOUT_KEYS.includes(b.key),
    }
  })
  return { game, blocks }
}

export async function candidates(name, text, key, variant) {
  dirOf(name)
  const a = await api()
  const block = a.blockByKey(key)
  if (!block) throw fail(`Unknown block "${key}".`)
  if (!block.name && !block.composite) return { names: null }
  const c = a.candidatesFor(block, a.scanSource(String(text ?? '')), variant || null)
  if (!c) return { names: null }
  if (c.missing) throw fail(c.missing)
  const open = c.all.filter((n) => !c.done.has(n))
  return { names: open, what: c.what, allDone: open.length === 0 }
}

// Builds the new text exactly like `mizumi block`: validated, and it reports new errors the block would cause.
export async function plan(name, text, { key, variant = null, names = [null], flags = {}, lintVariant = null }) {
  dirOf(name)
  const a = await api()
  text = String(text ?? '')
  const block = a.blockByKey(key)
  if (!block) throw fail(`Unknown block "${key}".`)
  if (block.needs) { const p = block.needs(text); if (p) throw fail(p) }
  flags = { ...flags }
  if (block.key === 'file') {
    const p = String(flags.path || '').replace(/\\/g, '/')
    if (!p || p.split('/').includes('..') || /^[A-Za-z]:/.test(p)) throw fail(`path "${flags.path || ''}" is not allowed: use a relative path without .. or a drive letter.`)
    flags.path = p
  }
  for (const k of ['layout', 'parent']) if (typeof flags[k] === 'string') { flags[k] = flags[k].trim(); if (!flags[k] || flags[k] === 'none') delete flags[k] }
  if (flags.mode !== 'scene') delete flags.mode
  const eol = a.eolOf(text), trimmedLength = text.replace(/\s*$/, '').length
  let candidate = text
  const written = [], notes = []
  const work = block.composite ? names.flatMap((n) => block.composite.map((k) => [a.blockByKey(k), n])) : names.map((n) => [block, n])
  for (const [b, raw] of work) {
    let bname = null
    if (b.name) {
      const r = a.normalizeName(b, raw, flags)
      if (r.error) throw fail(r.error)
      bname = r.value
      if (r.note && !notes.includes(r.note)) notes.push(r.note)
      if (b.name.choices && !b.name.choices.includes(bname)) throw fail(`"${bname}" is not a valid ${b.key} choice. Use: ${b.name.choices.join(', ')}.`)
    }
    const model = a.scanSource(candidate)
    const problem = a.crossCheck(b, bname, variant, model, false)
    if (problem) throw fail(problem)
    const f = { ...flags }
    if (b.key === 'web:page' && !f.layout && /^true$/i.test((model.meta && model.meta.auth) || '')) {
      const guard = /^(login|register|signup|sign-in|sign-up|forgot-password|reset-password)$/.test(bname) ? '+guest' : /^(dashboard|account|profile|settings|admin)$/.test(bname) ? '+auth' : null
      if (guard) { f.layout = guard; notes.push(`page "${bname}": added layout ${guard} because auth is on`) }
    }
    const tag = b.tag(bname, variant)
    if (a.hasTag(candidate, tag)) throw fail(`@arkzen:${tag} already exists in this file.`)
    candidate = candidate.replace(/\s*$/, '') + eol + eol + b.build({ name: bname, slug: name, variant, flags: f }).replace(/\n/g, eol)
    written.push(tag)
  }
  const lv = lintVariant && lintVariant !== 'auto' ? lintVariant : null
  const before = a.lintSource(text, { variant: lv, slug: name }), after = a.lintSource(candidate, { variant: lv, slug: name })
  const known = new Set(before.errors.map((e) => e.msg))
  return { insertion: candidate.slice(trimmedLength), trimmedLength, written, notes, fresh: after.errors.filter((e) => !known.has(e.msg)).map((e) => e.msg) }
}
