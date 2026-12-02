#!/usr/bin/env node
// ============================================================
// Pluffy Package plan, Phase 9: free files (@arkzen:file) in packages, the five remaining registries, docs.
//
// Run from the Pluffy repo root:   node engine/package/phase9/apply.mjs   (add --dry to preview)
//
// Engine (small anchored edits, then copied to every stack copy, like the earlier phases):
//   engine-core/file-writer.ts   in a tatemono with @arkzen:pkg:project the watcher checks the file blocks and
//                                writes nothing (they belong inside the package; engine/package builds them in)
//   engine-core/validator.ts     verify.import may be a map by registry / language (Go exports Greet, Java has Greeter)
// Docs and tooling (small insertions, so edits other sessions made to the same files are kept):
//   PLUFF_GUIDELINES_v14.md      Sections 32E (free files) and 32F (the five registries), the registry bullets in 32B,
//                                the "Not implemented yet" paragraph, a cross-reference in the free-file section
//   PLUFF_DSL_CATALOG.md         the package target registries, the @arkzen:file row
//   PLUFFY_PACKAGE_PLAN.md       the status line
//   vscode-extension/lib/snippets.js   target snippets for the five registries
// Safe to run twice (every edit has a marker). If an anchor is missing the script stops BEFORE writing anything and
// says which one. Delete engine/package/phase9/ afterwards.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = process.cwd()
const DRY = process.argv.includes('--dry')
const snip = name => fs.readFileSync(path.join(HERE, 'snippets', name), 'utf8').replace(/\r\n/g, '\n')

const files = new Map()
const log = []
let failed = false

function load(rel) {
  const abs = path.join(ROOT, rel)
  if (files.has(abs)) return files.get(abs)
  if (!fs.existsSync(abs)) return null
  const raw = fs.readFileSync(abs, 'utf8')
  const item = { abs, rel, text: raw.replace(/\r\n/g, '\n'), eol: raw.includes('\r\n') ? '\r\n' : '\n', changed: false }
  files.set(abs, item)
  return item
}

// edit(file, marker, anchor, text, mode): the marker (string or RegExp) is present once the edit is done.
function edit(rel, marker, anchor, text, mode = 'before') {
  const f = load(rel)
  if (!f) { log.push(`  MISSING FILE  ${rel}`); failed = true; return }
  if (marker instanceof RegExp ? marker.test(f.text) : f.text.includes(marker)) { log.push(`  already done  ${rel}  (${String(marker).slice(0, 55)})`); return }
  let at, length
  if (anchor instanceof RegExp) {
    const found = [...f.text.matchAll(new RegExp(anchor.source, anchor.flags.includes('g') ? anchor.flags : anchor.flags + 'g'))]
    if (found.length !== 1) { log.push(`  ANCHOR ${found.length ? 'NOT UNIQUE' : 'NOT FOUND'}  ${rel}\n      ${String(anchor).slice(0, 110)}`); failed = true; return }
    at = found[0].index; length = found[0][0].length
    if (typeof text === 'function') text = text(found[0])
  } else {
    at = f.text.indexOf(anchor); length = anchor.length
    if (at === -1 || f.text.indexOf(anchor, at + 1) !== -1) { log.push(`  ANCHOR ${at === -1 ? 'NOT FOUND' : 'NOT UNIQUE'}  ${rel}\n      ${anchor.split('\n')[0].slice(0, 110)}`); failed = true; return }
  }
  f.text = mode === 'before' ? f.text.slice(0, at) + text + f.text.slice(at)
    : mode === 'replace' ? f.text.slice(0, at) + text + f.text.slice(at + length)
    : f.text.slice(0, at + length) + text + f.text.slice(at + length)
  f.changed = true
  log.push(`  edited        ${rel}  (${String(marker).slice(0, 55)})`)
}

// ── engine ──
const FW = 'engine/shared/arkzen/engine-core/file-writer.ts'
edit(FW, 'function checkPackageFileBlocks(', 'export function writeFreeFiles(', snip('file-writer-package.ts.txt'), 'before')
edit(FW, "content.includes('/* @arkzen:pkg:project')", '  const name    = tatemono.meta.name\n', `
  // A package tatemono keeps its file blocks inside the package: check them, write nothing here (see checkPackageFileBlocks).
  if (content.includes('/* @arkzen:pkg:project')) {
    if (hasFileBlocks(content)) {
      const problems = checkPackageFileBlocks(content)
      if (problems.length > 0) throw new Error(\`[Arkzen Files] \${name}: \${problems.length} problem(s)\\n  - \${problems.join('\\n  - ')}\`)
    }
    const projectRoot = findProjectRoot(tatemono.filePath)
    if (projectRoot) {
      cleanupStale(projectRoot, name, new Set(), result)   // forget anything an earlier version wrote under custom/
      writeManifest(projectRoot, name, [])
      logRemoved(name, result)
    }
    return result
  }
`, 'after')
const VAL = 'engine/shared/arkzen/engine-core/validator.ts'
edit(VAL, "key === 'import' && isMap(d[key])", /for \(const key of \['import', 'pack_contents', 'consumers'\] as const\) \{\n      if \(d\[key\] !== undefined && !isTexts\(d\[key\]\)\)/,
  m => `${m[0].slice(0, -1)} && !(key === 'import' && isMap(d[key]) && Object.values(d[key]).every(v => isTexts(v))))`, 'replace')

// ── docs and tooling ──
const GL = 'PLUFF_GUIDELINES_v14.md'
edit(GL, '## SECTION 32E - FREE FILES IN A PACKAGE', /^## PART H - ONLINE TATEMONO INDEX \(GENERATED\)/m, snip('guideline-free-files.md'), 'before')
edit(GL, '[SECTION 32E - FREE FILES IN A PACKAGE', /^    - \[SECTION 32D - WHAT IS CHECKED, AND GOTCHAS\]\([^\n]*\n/m,
  '    - [SECTION 32E - FREE FILES IN A PACKAGE (@arkzen:file)](#section-32e---free-files-in-a-package-arkzenfile)\n    - [SECTION 32F - crates.io, GO, MAVEN CENTRAL, NUGET AND PACKAGIST](#section-32f---cratesio-go-maven-central-nuget-and-packagist)\n', 'after')
edit(GL, '  - `crates` (crates.io)', /^  - `pypi`: [^\n]*\n/m, [
  '  - `crates` (crates.io): `name`, `edition`, `rust_version`, `dependencies`, `dev_dependencies`, `features`, `categories`. Section 32F.',
  '  - `go`: `module_path` (required), `major_version`, `go_version`, `dependencies`. Section 32F.',
  '  - `maven`: `group_id`, `artifact_id` (required), `java_version`, `packaging`, `name`, `url`, `dependencies`. Section 32F.',
  '  - `nuget`: `name` (the package id), `target_framework` / `target_frameworks`, `authors`, `tags`, `dependencies`. Section 32F.',
  '  - `packagist`: `name` (`vendor/package`), `php`, `require`, `require_dev`, `namespace`. Section 32F.',
  '',
].join('\n'), 'after')
edit(GL, 'a generated backend module imports the Pluffy runtime', /\*\*Not implemented yet\*\* \(the build prints "not implemented yet" instead of guessing\): kind `backend`, registries crates\.io, Go, Maven, NuGet and Packagist, `types_only`, `assets` `optimize`, and the `\{package\}` prefix of `@arkzen:file`\./,
  '**Not implemented yet** (the build prints "not implemented yet" instead of guessing): kind `backend` (a generated backend module imports the Pluffy runtime of its backend, which is not published as a package, so there is nothing honest to ship until the runtimes are packaged), `types_only` and `assets` `optimize`. The registries crates.io, Go, Maven, NuGet and Packagist are implemented as libraries (Section 32F), and `@arkzen:file` works in packages (Section 32E).', 'replace')
edit(GL, '**In package tatemonos**', /^## PART C - BACKEND - BACKENDS, DATABASE, API, REALTIME, JOBS, MAIL/m, snip('guideline-free-files-crossref.md'), 'before')

const CAT = 'PLUFF_DSL_CATALOG.md'
edit(CAT, 'for `npm`, `github`, `jsr`, `pypi`, `crates`', 'Registry-specific fields for `npm`, `github`, `jsr` or `pypi`.', 'Registry-specific fields for `npm`, `github`, `jsr`, `pypi`, `crates`, `go`, `maven`, `nuget` or `packagist`.', 'replace')
edit(CAT, 'package tatemonos, where `path:`', 'Also works in Godot and Unity tatemonos, where `path:` is relative to the generated game project.', 'Also works in Godot and Unity tatemonos, where `path:` is relative to the generated game project, and in package tatemonos, where `path:` is relative to the package folder (optional `package:`, `registry:` and `ship:` keys).', 'replace')

edit('PLUFFY_PACKAGE_PLAN.md', 'Status: implemented, with one kind left out', /^Status: partly implemented \(updated 2026-11-29\)\.[^\n]*/m, snip('plan-status.txt').trim(), 'replace')

edit('vscode-extension/lib/snippets.js', 'pkg:target:crates', /^    yaml\('pkg:target:pypi'[^\n]*\n/m, [
  "    yaml('pkg:target:crates', 'pkg:target:crates', 'name: ${1:my-crate}\\nedition: \"2021\"'),",
  "    yaml('pkg:target:go', 'pkg:target:go', 'module_path: ${1:github.com/owner/repo}\\ngo_version: \"1.21\"'),",
  "    yaml('pkg:target:maven', 'pkg:target:maven', 'group_id: ${1:com.example}\\nartifact_id: ${2:my-library}\\njava_version: 17'),",
  "    yaml('pkg:target:nuget', 'pkg:target:nuget', 'name: ${1:Company.Library}\\ntarget_framework: net8.0'),",
  "    yaml('pkg:target:packagist', 'pkg:target:packagist', 'name: ${1:vendor/package}\\nphp: \"^8.1\"'),",
  '',
].join('\n'), 'after')

if (failed) {
  console.error('\nPhase 9 NOT applied. Nothing was written.\n' + log.join('\n'))
  console.error('\nSend this output back and the anchor will be fixed. The file changed since this patch was made.')
  process.exit(1)
}

// the stack copies of the two engine-core files (shared-sync.ts would copy them on the next engine start anyway)
const copies = { 'file-writer.ts': files.get(path.join(ROOT, FW)), 'validator.ts': files.get(path.join(ROOT, VAL)) }
const found = []
const scan = dir => {
  if (!fs.existsSync(dir)) return
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (d.name === 'node_modules' || d.name === '.git') continue
    const p = path.join(dir, d.name)
    if (d.isDirectory()) scan(p)
    else if (copies[d.name] && p.includes(`${path.sep}arkzen${path.sep}core${path.sep}`)) found.push({ p, src: copies[d.name] })
  }
}
scan(path.join(ROOT, 'engine', 'frontend'))
scan(path.join(ROOT, 'engine', 'backend'))

let written = 0
for (const f of files.values()) {
  if (!f.changed) continue
  if (!DRY) fs.writeFileSync(f.abs, f.eol === '\r\n' ? f.text.replace(/\n/g, '\r\n') : f.text)
  written++
}
for (const { p, src } of found) {
  if (!src.changed) continue
  const eol = fs.readFileSync(p, 'utf8').includes('\r\n') ? '\r\n' : '\n'
  if (!DRY) fs.writeFileSync(p, eol === '\r\n' ? src.text.replace(/\n/g, '\r\n') : src.text)
  log.push(`  synced copy   ${path.relative(ROOT, p)}`)
}
console.log(log.join('\n'))
console.log(`\nPhase 9 ${DRY ? 'dry run ok' : 'applied'}: ${written} file(s) edited.`)
