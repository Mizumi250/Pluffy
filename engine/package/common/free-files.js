// ============================================================
// PLUFF PACKAGE FREE FILES v1.0
//
// @arkzen:file support for package tatemonos, the same freedom the game generators have: write any text file
// into the package by hand, in any language, to do the custom things the generated parts do not cover.
//
//   /* @arkzen:file:<id>
//   path: src/helper.ts
//   registry: npm
//   */
//   ...raw body, written as-is...
//   /* @arkzen:file:<id>:end */
//
// Block shape mirrors engine/shared/arkzen/engine-core/file-writer.ts and engine/game/free-files.js. This file
// is plain JavaScript on purpose: the package tools run with `node` and cannot import the TypeScript engine.
// If the block syntax changes in file-writer.ts, change it here too.
//
// Header keys
//   path:      where the file lands, relative to the package folder (projects/package/<tatemono>/<id>/<registry>/).
//              A leading "/" or a "{package}/" prefix mean the same folder.
//              {frontend} {app} {desktop} {backend} are not available in a package.
//   package:   which package, when the tatemono holds more than one (default: the only package)
//   registry:  one registry or a list (npm, github, jsr, pypi, crates, go, maven, nuget, packagist);
//              default: every registry of the package
//   ship:      true or false: should the file be inside the published archive?
//              default: false under src/, test/, tests/, true everywhere else
//
// Rules
//   - Free files are written AFTER the generator wrote its own files and BEFORE the build, so a TypeScript helper
//     in src/ is part of the build, and a free file with the same path as a generated one replaces it (reported as
//     a warning). Always overwrites, like the web DSL.
//   - Nothing is written unless every block is valid. Ids and paths are unique per registry.
//   - Paths cannot escape the package (.. / drive letters / null bytes) and cannot touch .git, node_modules, .env*,
//     the build output folders, or the manifest the tool derives from the build (package.json, pyproject.toml,
//     Cargo.toml, go.mod, pom.xml, composer.json, jsr.json, *.csproj, *.nuspec, PLUFFY_REPORT.json).
//   - Do not put other @arkzen: blocks inside a file body; the parser would read them.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'
import * as yaml from 'js-yaml'

const OPEN = '/* @arkzen:file:'
const MAX_BYTES = 5 * 1024 * 1024
const BLOCKED_SEGMENTS = new Set(['.git', 'node_modules', 'dist', 'build', 'target', '__pycache__', '.venv'])
const BLOCKED_NAMES = new Set(['package.json', 'pyproject.toml', 'cargo.toml', 'cargo.lock', 'go.mod', 'go.sum', 'pom.xml', 'composer.json', 'jsr.json', 'pluffy_report.json'])
export const REGISTRIES = ['npm', 'github', 'jsr', 'pypi', 'crates', 'go', 'maven', 'nuget', 'packagist']

const fail = message => { throw new Error(`[pkg] ${message}`) }

export function hasFileBlocks(source) {
  return String(source).includes(OPEN)
}

// Mirrors extractFileBlocks() in file-writer.ts, plus the YAML header of this DSL.
export function extractFileBlocks(source) {
  const text = String(source).replace(/\r\n?/g, '\n')
  const blocks = []
  let from = 0
  while (true) {
    const openIdx = text.indexOf(OPEN, from)
    if (openIdx === -1) break
    const afterMarker = openIdx + OPEN.length
    const match = text.slice(afterMarker).match(/^([a-zA-Z0-9_-]+)/)
    if (!match) { from = afterMarker; continue }
    const id = match[1]
    const afterId = afterMarker + id.length
    if (id === 'end' || text.startsWith(':end', afterId)) { from = afterId; continue }
    const headerEnd = text.indexOf('*/', afterId)
    if (headerEnd === -1) fail(`@arkzen:file:${id} - opening comment is never closed (missing */)`)
    const closeMarker = `/* @arkzen:file:${id}:end */`
    const closeIdx = text.indexOf(closeMarker, headerEnd + 2)
    if (closeIdx === -1) fail(`@arkzen:file:${id} - missing closing marker ${closeMarker}`)
    const headerText = text.slice(afterId, headerEnd)
    let header = {}
    try { header = yaml.load(headerText) ?? {} } catch (error) { fail(`@arkzen:file:${id} - invalid header: ${String(error.message).split('\n')[0]}`) }
    if (typeof header !== 'object' || Array.isArray(header)) fail(`@arkzen:file:${id} - the header must be YAML keys such as path:`)
    const body = text.slice(headerEnd + 2, closeIdx).replace(/^\n/, '').replace(/\n$/, '')
    blocks.push({ id, header, body })
    from = closeIdx + closeMarker.length
  }
  return blocks
}

const defaultShip = segments => !['src', 'test', 'tests'].includes(segments[0])

// Pure: validates every block for one package and one registry, touches no files.
//   blocks         what extractFileBlocks returned
//   packageId      the package being built
//   packageCount   how many packages the tatemono holds (several packages need package: on each block)
//   registry       the registry being built
// Returns [{ id, rel, content, ship }]; throws one error that lists every problem.
export function planPackageFiles(blocks, { packageId, packageCount = 1, registry }) {
  const errors = []
  const plan = []
  const seenIds = new Set()
  const seenPaths = new Map()
  const regs = new Set(REGISTRIES)

  for (const block of blocks) {
    const tag = `@arkzen:file:${block.id}`
    if (seenIds.has(block.id)) { errors.push(`${tag} - duplicate block id`); continue }
    seenIds.add(block.id)

    const h = block.header
    if (typeof h.path !== 'string' || !h.path.trim()) { errors.push(`${tag} - missing "path:" in the header`); continue }

    // which package and registry does the block belong to?
    if (h.package !== undefined && typeof h.package !== 'string') { errors.push(`${tag} - package must be a package id`); continue }
    const owner = h.package ?? (packageCount === 1 ? packageId : undefined)
    if (owner === undefined) { errors.push(`${tag} - this tatemono holds ${packageCount} packages: add package: <id> to say which one the file belongs to`); continue }
    if (owner !== packageId) {
      if (packageCount === 1) { errors.push(`${tag} - package "${owner}" is not in this tatemono (its package is "${packageId}")`); continue }
      continue   // the block belongs to another package of this tatemono
    }
    let registries = null
    if (h.registry !== undefined) {
      registries = Array.isArray(h.registry) ? h.registry : [h.registry]
      const bad = registries.find(r => typeof r !== 'string' || !regs.has(r))
      if (bad !== undefined) { errors.push(`${tag} - registry "${bad}" is unknown. Valid: ${REGISTRIES.join(', ')}`); continue }
      if (!registries.includes(registry)) continue
    }
    if (h.ship !== undefined && typeof h.ship !== 'boolean') { errors.push(`${tag} - ship must be true or false`); continue }

    let raw = h.path.replace(/\\/g, '/').trim()
    if (raw.includes('\0')) { errors.push(`${tag} - path contains a null byte`); continue }
    if (/^[A-Za-z]:/.test(raw)) { errors.push(`${tag} - drive letters are not allowed ("${raw}")`); continue }
    const token = raw.match(/^\{([a-z]+)\}/)
    if (token) {
      if (token[1] !== 'package') { errors.push(`${tag} - {${token[1]}} is not available in a package; use a path inside the package (for example src/helper.ts)`); continue }
      raw = raw.slice('{package}'.length)
    }
    const segments = raw.replace(/^\/+/, '').split('/').filter(s => s !== '' && s !== '.')
    if (segments.length === 0) { errors.push(`${tag} - path "${h.path}" does not name a file`); continue }
    if (segments.includes('..')) { errors.push(`${tag} - ".." is not allowed in "${h.path}"`); continue }
    const hit = segments.find(s => BLOCKED_SEGMENTS.has(s))
    if (hit) { errors.push(`${tag} - cannot write ${segments.join('/')}: "${hit}" is off limits`); continue }
    const base = segments[segments.length - 1]
    if (base.startsWith('.env')) { errors.push(`${tag} - cannot write ${segments.join('/')}: "${base}" is off limits`); continue }
    if (segments.length === 1 && (BLOCKED_NAMES.has(base.toLowerCase()) || /\.(csproj|nuspec)$/i.test(base))) {
      errors.push(`${tag} - cannot write ${base}: the manifest is generated from the package blocks`)
      continue
    }

    const content = block.body.length ? `${block.body}\n` : ''
    if (Buffer.byteLength(content, 'utf8') > MAX_BYTES) { errors.push(`${tag} - body is larger than ${MAX_BYTES / (1024 * 1024)} MB`); continue }
    const rel = segments.join('/')
    const key = rel.toLowerCase()
    if (seenPaths.has(key)) { errors.push(`${tag} - writes ${rel}, which @arkzen:file:${seenPaths.get(key)} already writes`); continue }
    seenPaths.set(key, block.id)
    plan.push({ id: block.id, rel, content, ship: h.ship ?? defaultShip(segments) })
  }
  if (errors.length > 0) throw new Error(`[pkg] @arkzen:file: ${errors.length} problem(s)\n  - ${errors.join('\n  - ')}`)
  return plan
}

// The blocks of one tatemono, planned for one package and one registry. `tatemono.files` is filled by readTatemono().
export function planFor(tatemono, pkg, registry) {
  const blocks = tatemono?.files ?? []
  if (blocks.length === 0) return []
  return planPackageFiles(blocks, { packageId: pkg.id, packageCount: tatemono?.packages?.length ?? 1, registry })
}

// Writes the plan into the staging folder. A file that replaces one the generator wrote is reported, like the game tools do.
export function writeFor(staging, plan, warnings = []) {
  const written = []
  for (const item of plan) {
    const abs = path.join(staging, ...item.rel.split('/'))
    if (fs.existsSync(abs)) warnings.push(`free file ${item.rel} replaced a generated file`)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, item.content, 'utf8')
    written.push(item.rel)
  }
  return written
}

// Top-level names to add to a "files" whitelist for the shipped free files ("CHANGELOG.md", "docs", ...).
export const shipTops = plan => [...new Set(plan.filter(f => f.ship).map(f => f.rel.split('/')[0]))]
