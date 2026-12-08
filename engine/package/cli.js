#!/usr/bin/env node
// ============================================================
// PLUFF PACKAGE CLI v1.0
//
//   node engine/package/cli.js build <tatemono> [--id=<package-id>] [--target=<registry>] [--no-verify]
//                                     [--jsr-dry-run] [--stack=<frontend>] [--backend=<name>] [--api-url=<url>]   (derived kinds)
//   node engine/package/cli.js deps          install the tools (npm install in engine/package)
//   node engine/package/cli.js uninstall     remove engine/package/node_modules and engine/package/.venv
//   node engine/package/cli.js status        which tools are installed
//   node engine/package/cli.js publish <output-path>   publish one built package to its registry
//
// `node mizumi.js export <tatemono> package` and `node mizumi.js deps install package` call this.
// Output: projects/package/<tatemono>/<package-id>/<registry>/   (gitignored)
// Store publishing requires an interactive confirmation and uses native registry credentials.
// Pluffy never stores credentials; Go, Maven Central and Packagist need additional manual setup.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { installPyTools, pyToolchain, toolPython } from './common/pytools.js'
import { npm, npmToolchain, run, TOOL_ROOT } from './common/run.js'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const flag = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const positional = args.slice(1).filter(a => !a.startsWith('--'))
const paint = (code, text) => (process.stdout.isTTY ? `\x1b[${code}m${text}\x1b[0m` : text)
const ICON = { passed: paint(32, 'PASS'), failed: paint(31, 'FAIL'), unverified: paint(33, 'UNVERIFIED'), skipped: paint(90, 'skip') }

const DERIVED_KINDS = ['sdk', 'types', 'validators', 'openapi']

const GENERATORS = {
  npm: async () => (await import('./npm/generator.js')).buildNpmPackage,
  // GitHub Packages are npm packages scoped to their owner, published to npm.pkg.github.com
  github: async () => (await import('./npm/generator.js')).buildNpmPackage,
  // jsr.io publishes TypeScript sources: no build, and its own dry run needs Deno (opt in with --jsr-dry-run)
  jsr: async () => (await import('./npm/jsr.js')).buildJsrPackage,
  // PyPI: hatchling through python -m build, verified in a fresh virtual environment
  pypi: async () => (await import('./pypi/generator.js')).buildPyPackage,
  // crates.io, Go, Maven, NuGet and Packagist: library packages. Static checks everywhere, the language's own toolchain
  // when it is installed (otherwise UNVERIFIED). See registries/common.js.
  crates: async () => (await import('./registries/crates.js')).buildCratesPackage,
  go: async () => (await import('./registries/go.js')).buildGoPackage,
  maven: async () => (await import('./registries/maven.js')).buildMavenPackage,
  nuget: async () => (await import('./registries/nuget.js')).buildNuGetPackage,
  packagist: async () => (await import('./registries/packagist.js')).buildPackagistPackage,
}

function printReport(report) {
  console.log(`\n  ${report.package}@${report.version}  (${report.registry})`)
  for (const s of report.steps) {
    const detail = s.detail ? `  ${paint(90, s.detail.split('\n')[0])}` : ''
    console.log(`    ${(ICON[s.status] ?? s.status).padEnd(18)} ${s.name}${detail}`)
    if (s.status === 'failed' && s.detail.includes('\n')) console.log(s.detail.split('\n').slice(1).map(l => `        ${l}`).join('\n'))
  }
  for (const w of report.warnings) console.log(`    ${paint(33, 'warn')}  ${w}`)
  const verdict = { passed: paint(32, 'VERIFIED: built, packed, installed from the archive and imported'), failed: paint(31, 'FAILED'), unverified: paint(33, 'UNVERIFIED: a tool is missing, nothing was claimed as passed'), skipped: paint(90, 'built and packed, verification skipped') }[report.verified]
  console.log(`\n  ${verdict}`)
}

async function build() {
  const name = positional[0]
  if (!name) { console.error('Usage: node engine/package/cli.js build <tatemono> [--id=<package-id>] [--target=<registry>] [--no-verify]'); return 2 }
  const file = path.join(ROOT_DIR, 'tatemonos', name, 'core.tsx')
  if (!fs.existsSync(file)) { console.error(`[pkg] Unknown tatemono "${name}" (no ${path.relative(ROOT_DIR, file)})`); return 2 }

  let readTatemono
  try {
    ;({ readTatemono } = await import('./common/read.js'))
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
    console.error('[pkg] The package tools are not installed yet. Run: node mizumi.js deps install package')
    return 2
  }
  let tatemono
  try {
    tatemono = readTatemono(file)
  } catch (error) {
    console.error(`\n  ${paint(31, 'ERROR')} ${name}: ${error.message}`)
    return 2
  }
  const wantedId = flag('id')
  const wantedTarget = flag('target')
  let packages = tatemono.packages
  if (wantedId) packages = packages.filter(p => p.id === wantedId)
  if (packages.length === 0) { console.error(`[pkg] No package with id "${wantedId}". Packages in ${name}: ${tatemono.packages.map(p => p.id).join(', ')}`); return 2 }

  let exit = 0
  for (const pkg of packages) {
    if (pkg.project.workspace_only === true) { console.log(`  skip ${pkg.id}: workspace_only`); continue }
    const registries = (Array.isArray(pkg.project.targets) ? pkg.project.targets : []).filter(r => !wantedTarget || r === wantedTarget)
    if (registries.length === 0) { console.error(`[pkg] Package "${pkg.id}" has no target${wantedTarget ? ` "${wantedTarget}"` : ''}`); exit = 2; continue }
    for (const registry of registries) {
      const generator = GENERATORS[registry]
      if (!generator) { console.log(`\n  ${pkg.id} (${registry}): ${paint(33, 'no generator for this registry')}`); continue }
      const outDir = path.join(ROOT_DIR, 'projects', 'package', name, pkg.id, registry)
      try {
        // sdk, types, validators and openapi are generated from the api and database blocks: TypeScript for npm, github and jsr, Python for PyPI
        let derived
        if (DERIVED_KINDS.includes(pkg.project.kind) && ['npm', 'github', 'jsr', 'pypi'].includes(registry)) {
          const { derivePackage } = await import('./derive/index.js')
          derived = derivePackage({ kind: pkg.project.kind, rootDir: ROOT_DIR, tatName: name, pkg, version: tatemono.meta.version, stack: flag('stack'), backend: flag('backend'), apiUrl: flag('api-url'), language: registry === 'pypi' ? 'py' : 'ts' })
        }
        const buildPackage = await generator()
        const report = buildPackage({ tatemono, pkg, outDir, derived, registry, jsrDryRun: args.includes('--jsr-dry-run'), verify: !args.includes('--no-verify'), log: m => console.log(`  ${paint(90, m)}`) })
        printReport(report)
        console.log(`  ${paint(90, 'output')}  ${path.relative(ROOT_DIR, outDir)}`)
        if (report.verified === 'failed') exit = 1
      } catch (error) {
        console.error(`\n  ${paint(31, 'ERROR')} ${pkg.id} (${registry}): ${error.message}`)
        exit = 1
      }
    }
  }
  return exit
}

function status() {
  console.log('\n  Package tools (engine/package)')
  for (const t of [...npmToolchain(), ...pyToolchain()]) console.log(`    ${t.ok ? paint(32, 'ok     ') : paint(31, 'missing')} ${t.name}${t.version ? ` ${t.version}` : ''}`)
  console.log('\n  crates.io, Go, Maven, NuGet and Packagist are built as libraries. Their steps run only where the language\'s own tool is installed; the rest are reported UNVERIFIED.')
  return 0
}

function deps() {
  console.log(`  npm install in ${path.relative(ROOT_DIR, TOOL_ROOT)}`)
  const r = npm(['install', '--no-audit', '--no-fund'], { cwd: TOOL_ROOT, inherit: true, timeout: 900000 })
  // Python tools for the PyPI generator live in engine/package/.venv. Missing Python only affects PyPI packages.
  const py = installPyTools({ log: m => console.log(`  ${m}`) })
  if (!py.ok) console.log(`  ${paint(33, 'note')}  Python tools were not installed: ${py.error}`)
  return r.ok ? 0 : 1
}

function uninstall() {
  let removed = false
  for (const dir of [path.join(TOOL_ROOT, 'node_modules'), path.join(TOOL_ROOT, '.venv')]) {
    if (!fs.existsSync(dir)) continue
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch (error) {
      console.error(`[pkg] Could not remove ${path.relative(ROOT_DIR, dir)}: ${error.message}`)
      return 1
    }
    console.log(`  Removed ${path.relative(ROOT_DIR, dir)}`)
    removed = true
  }
  if (!removed) console.log('  Package tools are already uninstalled.')
  return 0
}

const STORE_LABELS = {
  npm: 'npm',
  github: 'GitHub Packages',
  jsr: 'JSR',
  pypi: 'PyPI',
  crates: 'crates.io',
  go: 'Go modules',
  maven: 'Maven Central',
  nuget: 'NuGet',
  packagist: 'Packagist',
}

function packagePublishTarget(relativePath) {
  const projectsDir = path.resolve(ROOT_DIR, 'projects')
  const packageRoot = path.join(projectsDir, 'package')
  const outputDir = path.resolve(projectsDir, relativePath)
  const fromProjects = path.relative(projectsDir, outputDir)
  const parts = path.relative(packageRoot, outputDir).split(path.sep)
  if (!fromProjects || fromProjects === '..' || fromProjects.startsWith(`..${path.sep}`) || path.isAbsolute(fromProjects) ||
      parts.length !== 3 || parts.some(part => !part || part === '..')) {
    throw new Error('Expected package/<tatemono>/<package-id>/<registry> inside projects/.')
  }
  return { outputDir, registry: parts[2] }
}

function publishGuidance(registry, report) {
  console.log(`\n  ${report.package}@${report.version} (${STORE_LABELS[registry]})`)
  if (registry === 'go') {
    console.log('  Go modules are published from Git tags, not uploaded as archives.')
    console.log('  Push this package folder to a GitHub repository matching the module path in go.mod, then create and push its version tag.')
    console.log(`  Suggested tag: v${report.version}`)
    console.log('  For a v2+ module, the module path and tag must use the matching major version.')
  } else if (registry === 'packagist') {
    console.log('  Packagist reads Composer packages from Git repositories.')
    console.log('  Push this package folder to GitHub, tag the release, then submit the repository URL at https://packagist.org.')
    console.log(`  composer.json package name: ${report.package}`)
    console.log(`  Suggested tag: v${report.version}`)
  } else if (registry === 'maven') {
    console.log('  Maven Central requires a verified namespace, signing key and Central Portal publishing configuration.')
    console.log('  This generated pom.xml has a release profile for source, javadoc and GPG signing, but no deployment endpoint.')
    console.log('  Configure the Central publishing plugin and credentials in your Maven settings before running: mvn -Prelease deploy')
  }
}

async function confirmStorePublish(report, registry) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('[pkg] Store publishing requires an interactive terminal for the final confirmation.')
    return false
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  let answer
  try {
    answer = await new Promise(resolve => rl.question(
      `\nType "publish" to publish ${report.package}@${report.version} to ${STORE_LABELS[registry]}: `,
      resolve,
    ))
  } finally {
    rl.close()
  }
  return answer.trim().toLowerCase() === 'publish'
}

async function publishStore() {
  const relativePath = positional[0]
  if (!relativePath) {
    console.error('Usage: node engine/package/cli.js publish package/<tatemono>/<package-id>/<registry>')
    return 2
  }

  let target
  try {
    target = packagePublishTarget(relativePath)
  } catch (error) {
    console.error(`[pkg] ${error.message}`)
    return 2
  }
  const { outputDir, registry } = target
  if (!STORE_LABELS[registry]) {
    console.error(`[pkg] Unsupported package registry "${registry}".`)
    return 2
  }
  if (!fs.existsSync(outputDir) || !fs.statSync(outputDir).isDirectory()) {
    console.error(`[pkg] Package output not found: ${path.relative(ROOT_DIR, outputDir)}`)
    return 2
  }

  const reportPath = path.join(outputDir, 'PLUFFY_REPORT.json')
  if (!fs.existsSync(reportPath)) {
    console.error(`[pkg] Build report not found: ${path.relative(ROOT_DIR, reportPath)}. Export and verify the package first.`)
    return 2
  }
  let report
  try {
    report = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
  } catch (error) {
    console.error(`[pkg] Could not read the package build report: ${error.message}`)
    return 2
  }
  if (report.registry !== registry || typeof report.package !== 'string' || typeof report.version !== 'string') {
    console.error('[pkg] The package report does not match the selected registry output.')
    return 2
  }
  if (!['passed', 'failed', 'unverified', 'skipped'].includes(report.verified)) {
    console.error('[pkg] The package report has no recognized verification status.')
    return 2
  }
  if (report.verified === 'failed') {
    console.error('[pkg] This package failed its checks. Fix it and export again before publishing.')
    return 1
  }

  const distDir = path.join(outputDir, 'dist')
  const distFiles = fs.existsSync(distDir) ? fs.readdirSync(distDir) : []
  let command
  let commandArgs
  let interactiveNpm = false

  switch (registry) {
    case 'npm':
    case 'github': {
      const manifestPath = path.join(outputDir, 'package.json')
      if (!fs.existsSync(manifestPath)) {
        console.error('[pkg] package.json is missing from this package output.')
        return 2
      }
      let manifest
      try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
      } catch (error) {
        console.error(`[pkg] Could not read package.json: ${error.message}`)
        return 2
      }
      if (manifest.name !== report.package || manifest.version !== report.version) {
        console.error('[pkg] package.json does not match the name and version in the build report.')
        return 2
      }
      if (registry === 'github' && manifest.publishConfig?.registry !== 'https://npm.pkg.github.com') {
        console.error('[pkg] This output is not configured for the GitHub Packages registry.')
        return 2
      }
      if (!fs.existsSync(distDir)) {
        console.error('[pkg] The built dist/ directory is missing. Export and verify the package again.')
        return 2
      }
      commandArgs = ['publish', '--ignore-scripts']
      interactiveNpm = true
      break
    }
    case 'jsr': {
      const jsrPath = path.join(outputDir, 'jsr.json')
      if (!fs.existsSync(jsrPath)) {
        console.error('[pkg] jsr.json is missing from this package output.')
        return 2
      }
      let jsrManifest
      try {
        jsrManifest = JSON.parse(fs.readFileSync(jsrPath, 'utf8'))
      } catch (error) {
        console.error(`[pkg] Could not read jsr.json: ${error.message}`)
        return 2
      }
      if (jsrManifest.name !== report.package || jsrManifest.version !== report.version) {
        console.error('[pkg] jsr.json does not match the name and version in the build report.')
        return 2
      }
      commandArgs = ['exec', '--yes', 'jsr', '--', 'publish', '--allow-dirty']
      interactiveNpm = true
      break
    }
    case 'pypi': {
      const artifacts = distFiles.filter(file => file.endsWith('.whl') || file.endsWith('.tar.gz')).map(file => path.join('dist', file))
      if (!artifacts.some(file => file.endsWith('.whl')) || !artifacts.some(file => file.endsWith('.tar.gz'))) {
        console.error('[pkg] PyPI output must contain a wheel and source archive in dist/. Export and verify again.')
        return 2
      }
      command = toolPython()
      if (!command) {
        console.error('[pkg] PyPI tools are missing. Run: node mizumi.js deps install package')
        return 2
      }
      const twine = run(command, ['-m', 'twine', '--version'], { timeout: 30000 })
      if (!twine.ok) {
        console.error(`[pkg] Twine is unavailable in the managed package environment: ${(twine.stderr || twine.stdout).trim()}`)
        return 2
      }
      commandArgs = ['-m', 'twine', 'upload', ...artifacts]
      break
    }
    case 'crates':
      if (!fs.existsSync(path.join(outputDir, 'Cargo.toml'))) {
        console.error('[pkg] Cargo.toml is missing from this crates.io package output.')
        return 2
      }
      command = 'cargo'
      commandArgs = ['publish', '--allow-dirty']
      break
    case 'nuget': {
      const nupkg = distFiles.find(file => file.endsWith('.nupkg'))
      if (!nupkg) {
        console.error('[pkg] NuGet output has no .nupkg in dist/. Export and verify again.')
        return 2
      }
      if (!process.env.NUGET_API_KEY) {
        console.error('[pkg] Set NUGET_API_KEY in the environment before publishing to NuGet.')
        return 2
      }
      command = 'dotnet'
      commandArgs = ['nuget', 'push', path.join('dist', nupkg), '--api-key', process.env.NUGET_API_KEY, '--source', 'https://api.nuget.org/v3/index.json']
      break
    }
    case 'go':
    case 'maven':
    case 'packagist':
      publishGuidance(registry, report)
      return 0
    default:
      console.error(`[pkg] No publish workflow is configured for ${registry}.`)
      return 2
  }

  console.log(`\n  ${report.package}@${report.version} (${STORE_LABELS[registry]})`)
  if (report.verified !== 'passed') console.warn(`  Warning: build status is "${report.verified ?? 'unknown'}", not fully verified.`)
  if (interactiveNpm) {
    const npmInfo = npm(['--version'], { timeout: 30000 })
    if (!npmInfo.ok) {
      console.error(`[pkg] npm is unavailable: ${(npmInfo.stderr || npmInfo.stdout).trim()}`)
      return 2
    }
  } else {
    const tool = registry === 'pypi' ? 'Python with Twine' : registry === 'nuget' ? 'dotnet' : 'cargo'
    const available = registry === 'pypi'
      ? true
      : run(command, ['--version'], { timeout: 30000 }).ok
    if (!available) {
      console.error(`[pkg] Required publishing tool "${tool}" is unavailable.`)
      return 2
    }
  }

  if (!await confirmStorePublish(report, registry)) {
    console.log('[pkg] Store publish cancelled.')
    return 0
  }

  const result = interactiveNpm
    ? npm(commandArgs, { cwd: outputDir, inherit: true, timeout: 900000 })
    : run(command, commandArgs, { cwd: outputDir, inherit: true, timeout: 900000 })
  if (!result.ok) {
    console.error(`[pkg] ${STORE_LABELS[registry]} publish failed${result.code === null ? '' : ` (exit code ${result.code})`}.`)
    const detail = (result.stderr || result.stdout).trim()
    if (detail) console.error(detail)
    return 1
  }
  console.log(`\n[pkg] Published ${report.package}@${report.version} to ${STORE_LABELS[registry]}.`)
  return 0
}

const command = args[0]
const code = command === 'build' ? await build() : command === 'deps' ? deps() : command === 'uninstall' ? uninstall() : command === 'status' ? status() : command === 'publish' ? await publishStore()
  : (console.log('Usage: node engine/package/cli.js <build <tatemono> | deps | uninstall | status | publish <package-output>>'), 2)
process.exit(code)
