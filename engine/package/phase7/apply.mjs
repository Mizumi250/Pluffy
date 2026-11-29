#!/usr/bin/env node
// ============================================================
// Pluffy Package plan, Phase 7: docs and editor tooling for the pkg family.
//
// Run from the Pluffy repo root:   node engine/package/phase7/apply.mjs   (add --dry to preview)
//
//   PLUFF_GUIDELINES_v14.md   quick lookup row, table of contents entry, Section 3 order list, and a new Part I
//                             (Sections 32, 32B, 32C, 32D) placed before Part H (the generated online index)
//   PLUFF_DSL_CATALOG.md      a "Packages" table
//   README.md                 a "Package it" bullet
//   PLUFFY_RUN_GUIDE.md       section 7B "Build a package"
//   PLUFFY_PACKAGE_PLAN.md    the status line
//   vscode-extension/lib/snippets.js   completions for the pkg blocks and closing tags for pkg code blocks
//
// Small anchored insertions only, so edits other sessions made to the same files are kept. Safe to run twice
// (each edit has a marker). If an anchor is missing the script stops BEFORE writing anything and says which one.
// Delete engine/package/phase7/ afterwards.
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

// edit(file, marker, anchor, text, mode, { optional }): marker is a string that is present once the edit is done.
function edit(rel, marker, anchor, text, mode = 'before', { optional = false } = {}) {
  const f = load(rel)
  if (!f) { log.push(`  ${optional ? 'skipped' : 'MISSING FILE'}  ${rel}`); if (!optional) failed = true; return }
  if (f.text.includes(marker)) { log.push(`  already done  ${rel}  (${marker.slice(0, 50)})`); return }
  let at, length
  if (anchor instanceof RegExp) {
    const found = [...f.text.matchAll(new RegExp(anchor.source, anchor.flags.includes('g') ? anchor.flags : anchor.flags + 'g'))]
    if (found.length !== 1) { log.push(`  ${optional ? 'skipped' : 'ANCHOR ' + (found.length ? 'NOT UNIQUE' : 'NOT FOUND')}  ${rel}\n      ${String(anchor).slice(0, 110)}`); if (!optional) failed = true; return }
    at = found[0].index; length = found[0][0].length
  } else {
    at = f.text.indexOf(anchor); length = anchor.length
    if (at === -1 || f.text.indexOf(anchor, at + 1) !== -1) { log.push(`  ${optional ? 'skipped' : 'ANCHOR ' + (at === -1 ? 'NOT FOUND' : 'NOT UNIQUE')}  ${rel}\n      ${anchor.split('\n')[0].slice(0, 110)}`); if (!optional) failed = true; return }
  }
  f.text = mode === 'before' ? f.text.slice(0, at) + text + f.text.slice(at)
    : mode === 'replace' ? f.text.slice(0, at) + text + f.text.slice(at + length)
    : f.text.slice(0, at + length) + text + f.text.slice(at + length)
  f.changed = true
  log.push(`  edited        ${rel}  (${marker.slice(0, 50)})`)
}

const GL = 'PLUFF_GUIDELINES_v14.md'
const ANCH = {
  part: 'part-i---packages---arkzenpkg-npm-github-packages-jsr-pypi',
  s32: 'section-32---package-tatemonos-overview-commands-verified-status',
  s32b: 'section-32b---the-arkzenpkg-blocks',
  s32c: 'section-32c---kinds-and-registries',
  s32d: 'section-32d---what-is-checked-and-gotchas',
}

// ── guidelines ──
edit(GL, '| Package (npm, PyPI, JSR, GitHub Packages)', /^  \| Game \(Godot \/ Unity \/ Unreal\) \|[^\n]*\n/m,
  `  | Package (npm, PyPI, JSR, GitHub Packages): library, cli, components, config, assets, template, plugin, sdk, types, validators, openapi | [32](#${ANCH.s32}), [32B](#${ANCH.s32b}), [32C](#${ANCH.s32c}), [32D](#${ANCH.s32d}) |\n`, 'after')
edit(GL, '[PART I - PACKAGES', /^  - \*\*\[PART H - ONLINE TATEMONO INDEX \(GENERATED\)\]/m,
  [
    `  - **[PART I - PACKAGES - @arkzen:pkg (npm, GitHub Packages, JSR, PyPI)](#${ANCH.part})**`,
    `    - [SECTION 32 - PACKAGE TATEMONOS: OVERVIEW, COMMANDS, VERIFIED STATUS](#${ANCH.s32})`,
    `    - [SECTION 32B - THE @arkzen:pkg BLOCKS](#${ANCH.s32b})`,
    `    - [SECTION 32C - KINDS AND REGISTRIES](#${ANCH.s32c})`,
    `    - [SECTION 32D - WHAT IS CHECKED, AND GOTCHAS](#${ANCH.s32d})`,
    '',
  ].join('\n'), 'before')
edit(GL, '## PART I - PACKAGES', /^## PART H - ONLINE TATEMONO INDEX \(GENERATED\)/m, snip('guideline-part.md'), 'before')
edit(GL, '--- Package (npm / GitHub Packages / JSR / PyPI', /^ {2,3}--- Unreal Engine game \(separate export target[^\n]*\n(?: {2,3}@arkzen:unreal:[^\n]*\n)+(?= {2,3}```\n\n {2,3}\* \* \*)/m, [
  '  --- Package (npm / GitHub Packages / JSR / PyPI; see Part I) ---',
  '  @arkzen:pkg:project[:id]          (once per package; required for a package tatemono)',
  '  @arkzen:pkg:target:<registry>     (one per registry in targets)',
  '  @arkzen:pkg:exports / build / verify   (optional, once per package)',
  '  @arkzen:pkg:sdk / types / validators / openapi / assets / template / plugin   (once each, by kind)',
  '  @arkzen:pkg:source:<lang>:<name>  (REPEAT; code block, must close with :end)',
  '  @arkzen:pkg:test:<lang>:<name>    (optional, REPEAT; code block, must close with :end)',
  '  @arkzen:pkg:readme                (optional; code block, must close with :end)',
  '',
].join('\n'), 'after', { optional: true })

// ── catalog, README, run guide, plan ──
edit('PLUFF_DSL_CATALOG.md', '@arkzen:pkg:project[:id]', '## Related conventions (not block markers)', snip('catalog-table.md'), 'before')
edit('README.md', '**Package it**', '**Choose your stack**', snip('readme-section.md'), 'before')
edit('PLUFFY_RUN_GUIDE.md', '## 7B. Build a package', '## 8. Common errors and fixes', snip('runguide-section.md'), 'before')
edit('PLUFFY_PACKAGE_PLAN.md', 'Status: partly implemented', 'Status: plan only. Nothing here is implemented.',
  'Status: partly implemented (updated 2026-11-29). Done: the pkg DSL (parser, validator, scaffold), kinds library, cli, components, config, assets, template, plugin, sdk, types, validators and openapi on npm, GitHub Packages and (library) JSR, and PyPI for library, cli, sdk, types, validators and openapi, each verified from the installed archive. Not implemented: kind backend, crates.io, Go, Maven, NuGet and Packagist, types_only, assets optimize, the {package} prefix of @arkzen:file, the --only=package watcher and the GUI menu entries. See PLUFF_GUIDELINES_v14.md Part I.', 'replace', { optional: true })

// ── VS Code completions ──
const VS = 'vscode-extension/lib/snippets.js'
edit(VS, 'function packageItems()', 'function frontendItems() {', snip('vscode-items.js.txt'), 'before')
edit(VS, '...packageItems()', '...frontendItems(), ...backendItems(), ...gameItems()]', '...frontendItems(), ...backendItems(), ...gameItems(), ...packageItems()]', 'replace')
edit(VS, 'pkg:(?:source|test):', '|file:[A-Za-z0-9_-]+)$/.test(tag)', '|file:[A-Za-z0-9_-]+|pkg:(?:source|test):[A-Za-z0-9_-]+:[A-Za-z0-9_-]+|pkg:readme(?::[A-Za-z0-9_-]+)?)$/.test(tag)', 'replace')

if (failed) {
  console.error('\nPhase 7 NOT applied. Nothing was written.\n' + log.join('\n'))
  console.error('\nSend this output back and the anchor will be fixed. The file changed since this patch was made.')
  process.exit(1)
}
let written = 0
for (const f of files.values()) {
  if (!f.changed) continue
  if (!DRY) fs.writeFileSync(f.abs, f.eol === '\r\n' ? f.text.replace(/\n/g, '\r\n') : f.text)
  written++
}
console.log(log.join('\n'))
console.log(`\nPhase 7 ${DRY ? 'dry run ok' : 'applied'}: ${written} file(s) edited.`)
