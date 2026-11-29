#!/usr/bin/env node
// ============================================================
// Pluffy Package plan, Phase 8: GUI cards for packages.
//
// Run from the Pluffy repo root:   node engine/package/phase8/apply.mjs   (add --dry to preview)
//
// Adds to gui/renderer/menu.js (cards only; each card just builds the `node mizumi.js ...` command line):
//   "Export package"       node mizumi.js export <tatemono> package [--target=<registry>] [--no-verify]
//   "Package tools"        node mizumi.js deps install package
//   "package" template in the New tatemono card (node mizumi.js new <name> --template=package)
// Small anchored insertions; safe to run twice; stops before writing if an anchor is missing.
// Delete engine/package/phase8/ afterwards.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DRY = process.argv.includes('--dry')
const rel = 'gui/renderer/menu.js'
const file = path.join(ROOT, rel)
if (!fs.existsSync(file)) { console.error(`Run this from the Pluffy repo root (${rel} not found).`); process.exit(1) }

const raw = fs.readFileSync(file, 'utf8')
const eol = raw.includes('\r\n') ? '\r\n' : '\n'
let text = raw.replace(/\r\n/g, '\n')
const log = []
let failed = false

function edit(marker, anchor, replacement, mode) {
  if (marker instanceof RegExp ? marker.test(text) : text.includes(marker)) { log.push(`  already done  ${String(marker)}`); return }
  const found = anchor instanceof RegExp ? [...text.matchAll(new RegExp(anchor.source, anchor.flags.includes('g') ? anchor.flags : anchor.flags + 'g'))] : (() => { const i = text.indexOf(anchor); return i === -1 ? [] : [{ index: i, 0: anchor }] })()
  if (found.length !== 1) { log.push(`  ANCHOR ${found.length ? 'NOT UNIQUE' : 'NOT FOUND'}  ${String(marker)}`); failed = true; return }
  const at = found[0].index
  const len = found[0][0].length
  const out = typeof replacement === 'function' ? replacement(found[0]) : replacement
  text = mode === 'before' ? text.slice(0, at) + out + text.slice(at) : mode === 'replace' ? text.slice(0, at) + out + text.slice(at + len) : text.slice(0, at + len) + out + text.slice(at + len)
  log.push(`  edited        ${String(marker)}`)
}

// 1. template list of the "New tatemono" card
edit(/const TEMPLATES = \[[^\]]*'package'/, /const TEMPLATES = \[[^\]]*\]/, m => m[0].replace(/\]$/, ", 'package']"), 'replace')

// 2. cards
edit("id: 'export-package'", /    \{\n      id: 'publish', group: 'take'/, `    {
      id: 'export-package', group: 'take', icon: 'package', title: 'Export package', desc: 'Build, pack and verify an npm, GitHub Packages, JSR or PyPI package from a tatemono.', cli: 'mizumi export <name> package',
      form: {
        fields: [
          tatemono(), { id: 'registry', type: 'select', label: 'Registry', optional: true, optionalLabel: '(every registry the tatemono lists)', options: [{ v: 'npm', l: 'npm' }, { v: 'github', l: 'GitHub Packages' }, { v: 'jsr', l: 'JSR' }, { v: 'pypi', l: 'PyPI' }] },
          { id: 'noverify', type: 'check', label: 'Skip verification (build and pack only)' },
        ],
        build: (v) => ['export', v.t, 'package', ...(v.registry ? ['--target=' + v.registry] : []), ...(v.noverify ? ['--no-verify'] : [])],
      },
    },
`, 'before')
edit("id: 'deps-package'", "    { id: 'stack-now', group: 'stack'", "    { id: 'deps-package', group: 'stack', icon: 'download', title: 'Package tools', desc: 'Install what Export package needs: tsdown, typescript, tsx and the Python build tools.', cli: 'mizumi deps install package', run: ['deps', 'install', 'package'] },\n", 'before')

if (failed) { console.error('\nPhase 8 NOT applied. Nothing was written.\n' + log.join('\n') + '\n\nSend this output back: gui/renderer/menu.js changed since this patch was made.'); process.exit(1) }
if (!DRY) fs.writeFileSync(file, eol === '\r\n' ? text.replace(/\n/g, '\r\n') : text)
console.log(log.join('\n'))
console.log(`\nPhase 8 ${DRY ? 'dry run ok' : 'applied'}.`)
