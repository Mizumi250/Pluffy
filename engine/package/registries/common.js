// ============================================================
// PLUFF PACKAGE REGISTRIES: shared harness v1.0
//
// crates.io (Rust), Go modules, Maven Central, NuGet and Packagist are built by the same flow:
//
//   1. plan      a registry planner turns the package blocks into files (manifest, sources, tests, README ...)
//   2. write     the files, LICENSE, then the tatemono's @arkzen:file blocks (free files replace generated files)
//   3. check     static checks that need no toolchain: the manifest parses, sources sit where the registry
//                expects them, verify.import symbols are declared in the sources
//   4. toolchain build, test, pack and consume the package with the language's own tools, when they are installed
//
// HONESTY RULE (the same as everywhere in this tool): a step whose tool is missing is UNVERIFIED, never passed.
// Static checks are real but they are not a build. The planners were written without these toolchains available
// to the author: treat the first run on a machine that has them as the real test.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'
import { planFor as planFreeFiles, shipTops, writeFor as writeFreeFiles } from '../common/free-files.js'
import { importSymbols } from '../common/verify-import.js'
import { licenseText } from '../common/license.js'
import { run } from '../common/run.js'

export { shipTops }
export const isMap = v => typeof v === 'object' && v !== null && !Array.isArray(v)
export const step = (steps, name, status, detail = '') => { steps.push({ name, status, detail }); return status }
export const tail = (text, n = 8) => String(text).trim().split('\n').slice(-n).join('\n')
export const pascal = text => String(text).replace(/(^|[^A-Za-z0-9]+)([A-Za-z0-9])/g, (_, __, c) => c.toUpperCase()).replace(/[^A-Za-z0-9]/g, '')
export const write = (root, rel, content) => {
  const abs = path.join(root, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, content.endsWith('\n') || content === '' ? content : content + '\n')
}
const failer = registry => message => { throw new Error(`[pkg:${registry}] ${message}`) }

// The first line of `<cmd> --version`, or null when the tool is not installed.
export function toolVersion(cmd, args = ['--version']) {
  const r = run(cmd, args, { timeout: 30000 })
  return r.ok ? (r.stdout || r.stderr).trim().split('\n')[0] : null
}

// What every planner needs from the blocks. `lang` picks the sources and tests; kinds are the supported kinds.
export function basics({ registry, tatemono, pkg, lang, kinds }) {
  const fail = failer(registry)
  const project = pkg.project
  const target = pkg.targets[registry]
  if (!target) fail(`Package "${pkg.id}" has no @arkzen:pkg:target:${registry} block`)
  if (!kinds.includes(project.kind)) fail(`kind: ${project.kind} on ${registry} is not implemented yet (supported now: ${kinds.join(', ')})`)
  const sources = pkg.sources.filter(s => s.lang === lang)
  if (sources.length === 0) fail(`A ${project.kind} needs at least one @arkzen:pkg:source:${lang}:<name> block`)
  const exp = pkg.exports ?? {}
  const entries = isMap(exp.entries) ? exp.entries : {}
  // A tatemono can hold sources in several languages that share one exports block, so an entry name only has to
  // exist somewhere; class-based languages (Java, C#, PHP) do not use entries at all.
  for (const [subpath, ref] of Object.entries(entries)) {
    if (typeof ref !== 'string' || !pkg.sources.some(s => s.name === ref)) fail(`@arkzen:pkg:exports entries "${subpath}" must name an @arkzen:pkg:source block (found ${JSON.stringify(ref)})`)
  }
  return {
    fail, project, target, sources, entries,
    tests: pkg.tests.filter(t => t.lang === lang),
    version: String(project.version ?? tatemono.meta.version ?? '0.0.0'),
    description: project.description ?? tatemono.meta.description ?? '',
    readme: pkg.readme, verifySpec: pkg.verify ?? {},
    symbols: importSymbols(pkg.verify?.import, registry, lang),
  }
}

// Which source is the entry: exports entries ".", else entry: true, else the only source.
export function entrySource(b) {
  return b.sources.find(s => s.name === b.entries['.']) ?? b.sources.find(s => s.header.entry === true) ?? (b.sources.length === 1 ? b.sources[0] : null)
}

export function safeRel(fail, what, rel) {
  const clean = String(rel).replace(/\\/g, '/')
  if (clean.includes('..') || path.isAbsolute(clean) || /^[A-Za-z]:/.test(clean)) fail(`${what} path must stay inside the package (got ${JSON.stringify(rel)})`)
  return clean
}

export function buildRegistry({ registry, tatemono, pkg, outDir, verify = true, log = () => {}, planner }) {
  const free = planFreeFiles(tatemono, pkg, registry)                  // validated before anything is written
  const plan = planner({ tatemono, pkg, free })
  const steps = []
  const warnings = [...(plan.warnings ?? [])]
  const staging = `${outDir}.building-${process.pid}`
  fs.rmSync(staging, { recursive: true, force: true })
  fs.mkdirSync(staging, { recursive: true })
  try {
    for (const f of plan.files) write(staging, f.rel, f.content)
    if (!plan.files.some(f => f.rel === 'README.md')) write(staging, 'README.md', plan.readme)
    if (plan.license) {
      const lic = licenseText(plan.license, { holder: plan.author ?? 'The authors' })
      if (!plan.files.some(f => f.rel === 'LICENSE')) write(staging, 'LICENSE', lic.text)
      if (!lic.complete) warnings.push(`LICENSE for ${plan.license} is a placeholder (the full text is not bundled). Replace it before publishing.`)
    } else warnings.push('No license: set in @arkzen:pkg:project, so no LICENSE file was written.')
    writeFreeFiles(staging, free, warnings)
    step(steps, 'write', 'passed', `${plan.files.length} generated file(s)${free.length ? `, ${free.length} free file(s)` : ''}, README${plan.license ? ', LICENSE' : ''}`)

    for (const check of plan.staticChecks ?? []) check({ staging, plan, steps, warnings })
    if (verify) plan.toolchain?.({ staging, plan, steps, log, warnings })
    else step(steps, 'verify', 'skipped', '--no-verify')
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true })
    throw error
  }
  const failed = steps.some(s => s.status === 'failed')
  const unverified = steps.some(s => s.status === 'unverified')
  const verified = failed ? 'failed' : unverified ? 'unverified' : verify ? 'passed' : 'skipped'
  warnings.push(`The ${registry} steps that need its toolchain run only where that toolchain is installed; static checks are not a build.`)
  const report = { package: plan.name, version: plan.version, registry, verified, steps, warnings, archive: null, tools: plan.tools ?? {} }
  fs.writeFileSync(path.join(staging, 'PLUFFY_REPORT.json'), JSON.stringify(report, null, 2) + '\n')
  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(outDir), { recursive: true })
  fs.renameSync(staging, outDir)
  return { ...report, outDir, archivePath: null }
}

// Every verify.import symbol must be declared in some source. `declares(source, symbol)` is the language's regex.
export function symbolCheck(label, declares) {
  return ({ plan, steps }) => {
    if (plan.symbols.length === 0) return
    const missing = plan.symbols.filter(s => !plan.sourceTexts.some(t => declares(t, s)))
    step(steps, `declared symbols (${label})`, missing.length ? 'failed' : 'passed', missing.length ? `not declared in any source: ${missing.join(', ')}` : plan.symbols.join(', '))
  }
}

export const unverifiedTool = (steps, name, tool, hint) => step(steps, name, 'unverified', `${tool} is not installed, so this step did not run. ${hint}`)
