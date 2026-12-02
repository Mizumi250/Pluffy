// ============================================================
// PLUFF PACKAGE GENERATOR: Go modules v1.0
//
//   pkg:source:go:<name>  <name>.go at the module root (or header path:)        pkg:test:go:<name>  <name>_test.go
//   pkg:target:go         module_path (required), major_version, go_version, dependencies
//
// Go has no archive: a module is published by pushing a git tag, so the output folder IS the module. Pluffy never
// tags or pushes.
// Static checks (everywhere): go.mod is well formed, module path and major version agree, every file has a package
// clause and the files agree on it, verify.import symbols are exported in a source.
// With go installed: go vet, go build, go test, and a throwaway module that imports it through a replace directive.
// Supported kind: library.
// ============================================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { run } from '../common/run.js'
import { basics, buildRegistry, safeRel, step, tail, toolVersion, unverifiedTool } from './common.js'

const MODULE_RE = /^[A-Za-z0-9][A-Za-z0-9._~-]*(?:\/[A-Za-z0-9._~-]+)+$/
const pkgClause = text => (text.match(/^\s*package\s+([A-Za-z_][A-Za-z0-9_]*)/m) ?? [])[1]
const declaresType = (text, s) => new RegExp(`\\btype\\s+${s}\\b`).test(text)
const declaresValue = (text, s) => new RegExp(`\\b(?:func|var|const)\\s+${s}\\b|^\\s+${s}\\s*(?:=|[A-Za-z\\[*(])`, 'm').test(text)

function planner({ tatemono, pkg }) {
  const b = basics({ registry: 'go', tatemono, pkg, lang: 'go', kinds: ['library'] })
  const { fail, project, target } = b
  const modulePath = target.module_path
  if (typeof modulePath !== 'string' || !MODULE_RE.test(modulePath)) fail('@arkzen:pkg:target:go needs module_path: for example github.com/owner/repo')
  const major = target.major_version === undefined ? 1 : Number(target.major_version)
  if (!Number.isInteger(major) || major < 1) fail('major_version must be a whole number from 1')
  if (major >= 2 && !modulePath.endsWith(`/v${major}`)) fail(`major_version ${major} needs the module path to end in /v${major} (got ${modulePath})`)
  if (major < 2 && /\/v\d+$/.test(modulePath)) fail('A module path ending in /vN needs major_version: N')

  const files = b.sources.map(s => ({ rel: safeRel(fail, `@arkzen:pkg:source:go:${s.name}`, s.header.path ?? `${s.name}.go`), content: s.raw, test: false }))
  for (const t of b.tests) files.push({ rel: safeRel(fail, `@arkzen:pkg:test:go:${t.name}`, t.header.path ?? `${t.name}_test.go`), content: t.raw, test: true })
  if (new Set(files.map(f => f.rel)).size !== files.length) fail('Two blocks write to the same file')

  const goVersion = String(target.go_version ?? '1.21')
  const requires = Object.entries(target.dependencies ?? {}).map(([m, v]) => `\t${m} ${v}`)
  const mod = [`module ${modulePath}`, '', `go ${goVersion}`, ...(requires.length ? ['', 'require (', ...requires, ')'] : [])].join('\n')
  files.push({ rel: 'go.mod', content: mod })

  return {
    name: modulePath, version: b.version, license: project.license, author: project.author, files, warnings: requires.length ? ['This module has dependencies and no go.sum: run `go mod tidy` before you tag a release.'] : [], symbols: b.symbols, tools: {},
    readme: `# ${modulePath}\n\n${b.description}\n\n## Install\n\n\`\`\`sh\ngo get ${modulePath}\n\`\`\`\n`,
    sourceTexts: files.filter(f => !f.test && f.rel.endsWith('.go')).map(f => f.content),
    staticChecks: [
      ({ plan, steps }) => {
        const problems = []
        const names = new Set()
        for (const f of files.filter(x => x.rel.endsWith('.go'))) {
          const name = pkgClause(f.content)
          if (!name) { problems.push(`${f.rel} has no package clause`); continue }
          if (!f.test) names.add(name)
        }
        if (names.size > 1) problems.push(`the files declare different packages: ${[...names].join(', ')}`)
        for (const f of files.filter(x => x.test)) { const n = pkgClause(f.content); if (n && names.size === 1 && n !== [...names][0] && n !== `${[...names][0]}_test`) problems.push(`${f.rel} declares package ${n}`) }
        step(steps, 'go.mod and package clauses', problems.length ? 'failed' : 'passed', problems.length ? problems.join('; ') : `module ${modulePath}, package ${[...names].join(', ')}`)
      },
      ({ plan, steps }) => {
        if (plan.symbols.length === 0) return
        const lacking = plan.symbols.filter(s => !/^[A-Z]/.test(s) || !plan.sourceTexts.some(t => declaresType(t, s) || declaresValue(t, s)))
        step(steps, 'declared symbols (exported identifiers)', lacking.length ? 'failed' : 'passed', lacking.length ? `not exported by any source (must start with a capital letter): ${lacking.join(', ')}` : plan.symbols.join(', '))
      },
    ],
    toolchain: ({ staging, plan, steps, log }) => {
      const go = toolVersion('go', ['version'])
      plan.tools.go = go
      if (!go) return unverifiedTool(steps, 'go vet, build and test', 'go', 'Install Go from go.dev and build again.')
      log(`building ${modulePath} with ${go}`)
      if (requires.length) {
        const tidy = run('go', ['mod', 'tidy'], { cwd: staging, timeout: 600000 })
        step(steps, 'go mod tidy', tidy.ok ? 'passed' : 'failed', tidy.ok ? 'dependencies resolved, go.sum written' : tail(tidy.stderr || tidy.stdout))
        if (!tidy.ok) return
      }
      for (const [name, args] of [['go vet', ['vet', './...']], ['go build', ['build', './...']], ['go test', ['test', './...']]]) {
        const r = run('go', args, { cwd: staging, timeout: 600000 })
        step(steps, name, r.ok ? 'passed' : 'failed', r.ok ? 'ok' : tail(r.stderr || r.stdout))
        if (!r.ok) return
      }
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-go-consumer-'))
      try {
        const dir = staging.replace(/\\/g, '/')
        fs.writeFileSync(path.join(tmp, 'go.mod'), `module example.com/consumer\n\ngo ${goVersion}\n\nrequire ${modulePath} v0.0.0\n\nreplace ${modulePath} => ${dir}\n`)
        const name = [...new Set(files.filter(f => !f.test).map(f => pkgClause(f.content)))][0] ?? 'pkg'
        const refs = plan.symbols.map(s => (plan.sourceTexts.some(t => declaresType(t, s)) ? `var _ ${name}.${s}` : `var _ = ${name}.${s}`))
        fs.writeFileSync(path.join(tmp, 'main.go'), `package main\n\nimport ${name} ${q(modulePath)}\n\n${refs.join('\n')}\n\nfunc main() {}\n`)
        const r = run('go', ['build', './...'], { cwd: tmp, timeout: 600000 })
        step(steps, 'consumer module compiles', r.ok ? 'passed' : 'failed', r.ok ? 'a module importing it compiles' : tail(r.stderr || r.stdout))
      } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
    },
  }
}
const q = JSON.stringify

export const buildGoPackage = opts => buildRegistry({ ...opts, registry: 'go', planner })
