// ============================================================
// PLUFF PACKAGE GENERATOR: crates.io (Rust) v1.0
//
//   pkg:source:rs:<name>  src/<name>.rs (the entry source is src/lib.rs)      pkg:test:rs:<name>  tests/<name>.rs
//   pkg:target:crates     name, edition, rust_version, dependencies, dev_dependencies, features, keywords, categories
//
// Static checks (everywhere): Cargo.toml parses, crates.io name rules, verify.import symbols are `pub` in a source.
// With cargo installed: cargo test, cargo package (it builds the packed .crate), and a throwaway crate that depends on it.
// Supported kind: library.
// ============================================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parse } from 'smol-toml'
import { run } from '../common/run.js'
import { basics, buildRegistry, entrySource, safeRel, shipTops, step, symbolCheck, tail, toolVersion, unverifiedTool } from './common.js'

const q = JSON.stringify
const NAME_RE = /^[A-Za-z][A-Za-z0-9_-]*$/

function dep(name, value) {
  if (typeof value === 'string') return `${name} = ${q(value)}`
  const parts = Object.entries(value).map(([k, v]) => `${k.replace(/_/g, '-')} = ${q(v)}`)
  return `${name} = { ${parts.join(', ')} }`
}
const depsBlock = (title, map) => (map && Object.keys(map).length ? ['', `[${title}]`, ...Object.entries(map).map(([n, v]) => dep(n, v))] : [])

function planner({ tatemono, pkg, free }) {
  const b = basics({ registry: 'crates', tatemono, pkg, lang: 'rs', kinds: ['library'] })
  const { fail, project, target } = b
  if (typeof target.name !== 'string' || !NAME_RE.test(target.name) || target.name.length > 64) fail('@arkzen:pkg:target:crates needs name: letters, digits, - and _, starting with a letter, at most 64 characters')
  const crate = target.name.replace(/-/g, '_')
  const entry = entrySource(b)
  if (!entry) fail('Several sources and no entry: mark one with entry: true or set @arkzen:pkg:exports entries "." <name> (it becomes src/lib.rs)')
  const files = b.sources.map(s => ({ rel: s === entry ? 'src/lib.rs' : safeRel(fail, `@arkzen:pkg:source:rs:${s.name}`, `src/${s.header.path ?? `${s.name}.rs`}`), content: s.raw }))
  for (const t of b.tests) files.push({ rel: safeRel(fail, `@arkzen:pkg:test:rs:${t.name}`, t.header.path ?? `tests/${t.name}.rs`), content: t.raw })
  if (new Set(files.map(f => f.rel)).size !== files.length) fail('Two blocks write to the same file')

  const keywords = Array.isArray(project.keywords) ? project.keywords.slice(0, 5) : []
  const tops = shipTops(free).map(t => (t.includes('.') ? t : `${t}/**`))
  const lines = ['[package]', `name = ${q(target.name)}`, `version = ${q(b.version)}`, `edition = ${q(String(target.edition ?? '2021'))}`]
  if (b.description) lines.push(`description = ${q(b.description)}`)
  if (project.license) lines.push(`license = ${q(project.license)}`)
  if (project.author) lines.push(`authors = [${q(project.author)}]`)
  if (project.repository) lines.push(`repository = ${q(project.repository)}`)
  if (project.homepage) lines.push(`homepage = ${q(project.homepage)}`)
  lines.push('readme = "README.md"')
  if (keywords.length) lines.push(`keywords = [${keywords.map(q).join(', ')}]`)
  if (Array.isArray(target.categories)) lines.push(`categories = [${target.categories.map(q).join(', ')}]`)
  if (target.rust_version) lines.push(`rust-version = ${q(String(target.rust_version))}`)
  lines.push(`include = [${['src/**/*', 'README.md', 'LICENSE', 'Cargo.toml', ...tops].map(q).join(', ')}]`)
  lines.push(...depsBlock('dependencies', target.dependencies), ...depsBlock('dev-dependencies', target.dev_dependencies))
  if (target.features && Object.keys(target.features).length) lines.push('', '[features]', ...Object.entries(target.features).map(([n, list]) => `${n} = [${(Array.isArray(list) ? list : []).map(q).join(', ')}]`))
  files.push({ rel: 'Cargo.toml', content: lines.join('\n') })

  const warnings = []
  if (!b.description) warnings.push('No description: crates.io rejects a package without one.')
  if (!project.license) warnings.push('No license: crates.io needs license or license-file.')
  if ((project.keywords ?? []).length > 5) warnings.push('crates.io allows five keywords; only the first five were written.')
  return {
    name: target.name, version: b.version, license: project.license, author: project.author, files, warnings, symbols: b.symbols, tools: {},
    readme: `# ${target.name}\n\n${b.description}\n\n## Use\n\n\`\`\`toml\n[dependencies]\n${target.name} = ${q(b.version)}\n\`\`\`\n`,
    sourceTexts: b.sources.map(s => s.raw),
    staticChecks: [
      ({ staging, steps }) => {
        try {
          const manifest = parse(fs.readFileSync(path.join(staging, 'Cargo.toml'), 'utf8'))
          const ok = manifest.package?.name === target.name && manifest.package?.version === b.version
          step(steps, 'Cargo.toml parses', ok ? 'passed' : 'failed', ok ? `${manifest.package.name} ${manifest.package.version}` : 'name or version missing from [package]')
        } catch (error) { step(steps, 'Cargo.toml parses', 'failed', String(error.message).split('\n')[0]) }
      },
      symbolCheck('pub items', (text, sym) => new RegExp(`\\bpub\\s+(?:async\\s+|unsafe\\s+|const\\s+)*(?:fn|struct|enum|trait|type|const|static|mod|union)\\s+${sym}\\b|\\bpub\\s+use\\b[^;]*\\b${sym}\\b`).test(text)),
    ],
    toolchain: ({ staging, plan, steps, log }) => {
      const cargo = toolVersion('cargo')
      plan.tools.cargo = cargo
      if (!cargo) return unverifiedTool(steps, 'cargo test and cargo package', 'cargo', 'Install Rust from rustup.rs and build again.')
      log(`building ${target.name} with ${cargo}`)
      const test = run('cargo', ['test', '--quiet'], { cwd: staging, timeout: 900000 })
      step(steps, 'cargo test', test.ok ? 'passed' : 'failed', test.ok ? 'build and tests pass' : tail(test.stderr || test.stdout))
      const packed = run('cargo', ['package', '--allow-dirty', '--quiet'], { cwd: staging, timeout: 900000 })
      step(steps, 'cargo package', packed.ok ? 'passed' : 'failed', packed.ok ? 'the packed .crate builds on its own' : tail(packed.stderr || packed.stdout))
      if (!packed.ok) return
      // a throwaway crate that depends on this one and names every verify.import symbol
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-crate-consumer-'))
      try {
        fs.mkdirSync(path.join(tmp, 'src'))
        fs.writeFileSync(path.join(tmp, 'Cargo.toml'), `[package]\nname = "consumer"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\n${target.name} = { path = ${q(staging.replace(/\\/g, '/'))} }\n`)
        const uses = plan.symbols.length ? `use ${crate}::{${plan.symbols.join(', ')}};\n` : `use ${crate} as _;\n`
        fs.writeFileSync(path.join(tmp, 'src', 'main.rs'), `${uses}fn main() {}\n`)
        const check = run('cargo', ['check', '--quiet'], { cwd: tmp, timeout: 600000 })
        step(steps, 'consumer crate compiles', check.ok ? 'passed' : 'failed', check.ok ? 'a crate depending on it imports the symbols' : tail(check.stderr || check.stdout))
      } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
    },
  }
}

export const buildCratesPackage = opts => buildRegistry({ ...opts, registry: 'crates', planner })
