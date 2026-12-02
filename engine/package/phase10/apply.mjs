#!/usr/bin/env node
// ============================================================
// Pluffy Package plan, Phase 10: the interactive export wizard offers "Package".
//
// Run from the Pluffy repo root:   node engine/package/phase10/apply.mjs   (add --dry to preview)
//
// `node mizumi.js export` with no arguments lists your tatemonos and then the platforms each one can be exported for.
// A tatemono with an @arkzen:pkg:project block now gets a "Package" entry that builds, packs and verifies its packages
// (the same as `node mizumi.js export <tatemono> package`). Small anchored edits in mizumi.js and the run guide;
// safe to run twice; stops before writing if an anchor is missing. Delete engine/package/phase10/ afterwards.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DRY = process.argv.includes('--dry')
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

function edit(rel, marker, anchor, text, mode) {
  const f = load(rel)
  if (!f) { log.push(`  MISSING FILE  ${rel}`); failed = true; return }
  if (f.text.includes(marker)) { log.push(`  already done  ${rel}  (${marker.slice(0, 55)})`); return }
  const found = [...f.text.matchAll(new RegExp(anchor.source, anchor.flags.includes('g') ? anchor.flags : anchor.flags + 'g'))]
  if (found.length !== 1) { log.push(`  ANCHOR ${found.length ? 'NOT UNIQUE' : 'NOT FOUND'}  ${rel}\n      ${String(anchor).slice(0, 110)}`); failed = true; return }
  const at = found[0].index
  const len = found[0][0].length
  const out = typeof text === 'function' ? text(found[0]) : text
  f.text = mode === 'before' ? f.text.slice(0, at) + out + f.text.slice(at) : mode === 'replace' ? f.text.slice(0, at) + out + f.text.slice(at + len) : f.text.slice(0, at + len) + out + f.text.slice(at + len)
  f.changed = true
  log.push(`  edited        ${rel}  (${marker.slice(0, 55)})`)
}

const M = 'mizumi.js'
// 1. which tatemonos are packages (same idea as listExtensionTatemonoNames)
edit(M, 'function listPackageTatemonoNames()', /^\/\/ Backends that setup\.js \/ deps know how to install today\./m, `// Tatemonos that describe a package (an @arkzen:pkg:project block): the export wizard offers "Package" for them.
function listPackageTatemonoNames() {
  const dir = path.join(ROOT_DIR, 'tatemonos')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .filter(d => {
      const file = path.join(dir, d.name, 'core.tsx')
      return fs.existsSync(file) && /@arkzen:pkg:project\\b/.test(fs.readFileSync(file, 'utf8'))
    })
    .map(d => d.name)
}

`, 'before')
// 2. the list of tatemonos the wizard shows
edit(M, '...listExtensionTatemonoNames(), ...listPackageTatemonoNames()', /\.\.\.listExtensionTatemonoNames\(\)\]\)\]/, '...listExtensionTatemonoNames(), ...listPackageTatemonoNames()])]', 'replace')
// 3. the platform entry
edit(M, "value: 'package' })", /    if \(listExtensionTatemonoNames\(\)\.includes\(tatName\)\) \{\n      platforms\.push\(\{ label: 'Browser extension'[^\n]*\n    \}\n/,
  `    if (listPackageTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Package', sub: 'build, pack and verify its packages (npm, PyPI, JSR, crates.io, Go, Maven, NuGet, Packagist)', value: 'package' })
    }
`, 'after')
// 4. what choosing it does
edit(M, "platform.value === 'package'", /    \} else if \(platform\.value === 'extension'\) \{/, `    } else if (platform.value === 'package') {
      runPackageCli(['build', tatName])
      return
    } else if (platform.value === 'extension') {`, 'replace')
// 5. run guide
edit('PLUFFY_RUN_GUIDE.md', 'and pick Package.', /^See PLUFF_GUIDELINES_v14\.md, Part I\./m, 'You can also run `node mizumi.js export` with no arguments and pick Package for a package tatemono.\nSee PLUFF_GUIDELINES_v14.md, Part I.', 'replace')

if (failed) { console.error('\nPhase 10 NOT applied. Nothing was written.\n' + log.join('\n') + '\n\nSend this output back and the anchor will be fixed. The file changed since this patch was made.'); process.exit(1) }
let written = 0
for (const f of files.values()) {
  if (!f.changed) continue
  if (!DRY) fs.writeFileSync(f.abs, f.eol === '\r\n' ? f.text.replace(/\n/g, '\r\n') : f.text)
  written++
}
console.log(log.join('\n'))
console.log(`\nPhase 10 ${DRY ? 'dry run ok' : 'applied'}: ${written} file(s) edited.`)
