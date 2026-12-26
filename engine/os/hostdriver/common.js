// Shared by the Windows and macOS host driver generators. Neither toolchain exists on Linux, so what Pluffy can
// check here is structure only: well formed XML, the sections an INF needs, the entry point in the source.
import fs from 'node:fs'
import path from 'node:path'
import { licenseText } from '../common/license.js'

export const HOST_ARCH = 'host'

/** The C or C++ files of the project with their safe relative paths. */
export function collectSources(tat, { exts, defaultExt, parts, label, E }) {
  const files = []
  for (const s of tat.sources) {
    const rel = String(s.header?.path ?? `${s.name}${defaultExt}`).replace(/\\/g, '/')
    if (rel.startsWith('/') || rel.split('/').includes('..') || /^[A-Za-z]:/.test(rel)) { E(`source ${s.lang}:${s.name} path "${rel}" must be a relative path inside the project.`); continue }
    if (!exts.some(x => rel.endsWith(x))) { E(`source ${s.lang}:${s.name} path "${rel}" must end in ${exts.join(', ')}.`); continue }
    if (!parts.includes(s.header?.part ?? 'driver')) E(`source ${s.lang}:${s.name} has part: ${s.header?.part}; a ${label} uses part: ${parts.join(' or ')}.`)
    files.push({ name: s.name, rel, raw: s.raw, lang: s.lang })
  }
  if (new Set(files.map(f => f.rel)).size !== files.length) E('two sources write the same file.')
  return files
}

export const xmlEscape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A small well formedness check: tags balance and attributes are quoted. Returns an error text or null. */
export function xmlProblem(text) {
  const body = text.replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/gi, '')
  const stack = []
  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g
  let m, last = 0
  while ((m = re.exec(body))) {
    const between = body.slice(last, m.index)
    if (/</.test(between)) return `stray "<" near "${between.trim().slice(0, 40)}"`
    last = re.lastIndex
    if (m[4]) continue
    if (m[1]) { const top = stack.pop(); if (top !== m[2]) return `</${m[2]}> closes ${top ? `<${top}>` : 'nothing'}` }
    else stack.push(m[2])
  }
  if (/</.test(body.slice(last))) return 'a tag is not closed or is malformed'
  if (stack.length) return `<${stack[stack.length - 1]}> is not closed`
  return null
}

export function writeFiles(files, outDir) {
  if (!outDir) return
  for (const [rel, { text, exec }] of files) {
    const dest = path.join(outDir, rel)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, text)
    if (exec) { try { fs.chmodSync(dest, 0o755) } catch { /* not supported on this file system */ } }
  }
}

export function makePut(files) {
  return (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })
}

export function addLicense(plan, put, notes, year) {
  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }
}
