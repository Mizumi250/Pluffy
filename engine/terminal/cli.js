#!/usr/bin/env node
// Pluffy terminal engine: builds, checks and verifies command line programs from @arkzen:term blocks.
//
//   node engine/terminal/cli.js build <tatemono> [--lang=ts|py|rs|go|java|php|cs] [--out=<dir>] [--no-install] [--no-verify]
//   node engine/terminal/cli.js verify <tatemono> [--lang=ts|py|rs|go|java|php|cs] [--out=<dir>]
//   node engine/terminal/cli.js check <tatemono>
//   node engine/terminal/cli.js deps
import path from 'node:path'
import fs from 'node:fs'
import { readTatemono, ROOT_DIR, TERMINAL_DIR } from './common/read.js'
import { buildModel } from './common/model.js'
import { verifyCli, verifyCompletions, verifyPrompts, verifyTui } from './common/verify.js'
import { runNpm } from './common/run.js'
import { generateTs, GenerateError } from './ts/generator.js'
import { installAndBuild } from './ts/build.js'
import { checkTsImports } from './ts/checks.js'
import { generatePy, verifyContextPy } from './py/generator.js'
import { installAndBuildPy, testPy } from './py/build.js'
import { checkPyImports } from './py/checks.js'
import { generateRs, verifyContextRs } from './rs/generator.js'
import { installAndBuildRs, testRs } from './rs/build.js'
import { checkRsImports } from './rs/checks.js'
import { EXPORT_FORMATS, exportTs, verifyExports } from './ts/export.js'
import { EXPORT_FORMATS_PY, exportPy, verifyExportsPy } from './py/export.js'
import { EXPORT_FORMATS_RS, exportRs, verifyExportsRs } from './rs/export.js'
import { EXPORT_FORMATS_GO, exportGo, verifyExportsGo } from './go/export.js'
import { EXPORT_FORMATS_JAVA, exportJava, verifyExportsJava } from './java/export.js'
import { generateJava, verifyContextJava } from './java/generator.js'
import { installAndBuildJava, testJava } from './java/build.js'
import { checkJavaImports } from './java/checks.js'
import { EXPORT_FORMATS_PHP, exportPhp, verifyExportsPhp } from './php/export.js'
import { generatePhp, verifyContextPhp } from './php/generator.js'
import { installAndBuildPhp, testPhp } from './php/build.js'
import { checkPhpImports } from './php/checks.js'
import { EXPORT_FORMATS_CS, exportCs, verifyExportsCs } from './cs/export.js'
import { generateCs, verifyContextCs } from './cs/generator.js'
import { installAndBuildCs, testCs } from './cs/build.js'
import { checkCsUsings } from './cs/checks.js'
import { generateGo, verifyContextGo } from './go/generator.js'
import { installAndBuildGo, testGo } from './go/build.js'
import { checkGoImports } from './go/checks.js'

const GENERATORS = {
  ts: {
    generate: generateTs, build: installAndBuild, imports: checkTsImports,
    marker: 'package.json',
    isBuilt: outDir => fs.existsSync(path.join(outDir, 'dist')),
    verifyContext: (model, outDir) => ({ files: [], warnings: [], launch: { cmd: process.execPath, prefix: [path.join(outDir, 'dist', 'src', 'cli.js')] } }),
    test: async outDir => {
      const r = await runNpm(['test'], { cwd: outDir })
      const name = 'npm test (your tests and the generated example tests)'
      return r.code === 0 ? { name, status: 'PASS' } : { name, status: 'FAIL', detail: (r.stdout + r.stderr).trim().split('\n').slice(-25).join('\n') }
    },
  },
  py: {
    generate: generatePy, build: installAndBuildPy,
    imports: (outDir, result) => checkPyImports(outDir, { packageName: result.package, declared: result.declared }),
    marker: 'pyproject.toml',
    isBuilt: outDir => fs.existsSync(path.join(outDir, '.venv')),
    verifyContext: verifyContextPy,
    test: testPy,
  },
  rs: {
    generate: generateRs, build: installAndBuildRs,
    imports: (outDir, result) => checkRsImports(outDir, { crateName: result.crate, declared: result.declared }),
    marker: 'Cargo.toml',
    isBuilt: (outDir, result) => (result?.launch ? fs.existsSync(result.launch.cmd) : fs.existsSync(path.join(outDir, 'target'))),
    verifyContext: verifyContextRs,
    test: testRs,
  },
  go: {
    generate: generateGo, build: installAndBuildGo,
    imports: (outDir, result) => checkGoImports(outDir, { module: result.module }),
    marker: 'go.mod',
    isBuilt: outDir => fs.existsSync(path.join(outDir, 'bin')),
    verifyContext: verifyContextGo,
    test: testGo,
  },
  java: {
    generate: generateJava, build: installAndBuildJava,
    imports: (outDir, result) => checkJavaImports(outDir, { package: result.package }),
    marker: 'src',
    isBuilt: outDir => fs.existsSync(path.join(outDir, 'bin')),
    verifyContext: verifyContextJava,
    test: testJava,
  },
  php: {
    generate: generatePhp, build: installAndBuildPhp,
    imports: (outDir, result) => checkPhpImports(outDir, { namespace: result.namespace }),
    marker: 'main.php',
    isBuilt: outDir => fs.existsSync(path.join(outDir, 'bin')),
    verifyContext: verifyContextPhp,
    test: testPhp,
  },
  cs: {
    generate: generateCs, build: installAndBuildCs,
    imports: (outDir, result) => checkCsUsings(outDir, { namespace: result.namespace }),
    marker: 'src',
    isBuilt: outDir => fs.existsSync(path.join(outDir, 'bin')),
    verifyContext: verifyContextCs,
    test: testCs,
  },
}

const colors = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (code, text) => (colors ? `\u001b[${code}m${text}\u001b[0m` : text)
const MARK = { PASS: paint(32, '✓'), FAIL: paint(31, '✗'), UNVERIFIED: paint(33, '~') }

function parseArgs(argv) {
  const positional = [], flags = {}
  for (const arg of argv) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(arg)
    if (m) flags[m[1]] = m[2] ?? true
    else positional.push(arg)
  }
  return { positional, flags }
}

function printSteps(steps, indent = '    ') {
  for (const s of steps) {
    console.log(`${indent}${MARK[s.status]} ${s.name}${s.status === 'UNVERIFIED' ? paint(33, ' (UNVERIFIED)') : ''}`)
    if (s.detail) for (const line of s.detail.split('\n')) console.log(`${indent}    ${paint(90, line)}`)
  }
}

function outDirFor(tatemono, lang, flags) {
  return flags.out ? path.resolve(flags.out) : path.join(ROOT_DIR, 'projects', 'terminal', tatemono, lang)
}

async function load(target) {
  const read = await readTatemono(target)
  for (const w of read.warnings) console.log(`  ${paint(33, '!')} ${w}`)
  if (!read.valid) {
    console.log(paint(31, `✗ ${target} is not valid:`))
    for (const e of read.errors) console.log(`    ${e}`)
    process.exitCode = 1
    return null
  }
  if (!read.parsed.term) {
    console.log(paint(31, `✗ ${target} has no @arkzen:term blocks`))
    process.exitCode = 1
    return null
  }
  return { ...read, model: buildModel(read.parsed, { sourceDir: path.dirname(read.file) }) }
}

async function cmdCheck(target) {
  const t = await load(target)
  if (!t) return
  const { project, commands } = t.model
  console.log(`${paint(32, '✓')} ${target}: ${project.binary} ${project.version}, mode ${project.mode}, runtimes ${project.runtimes.join(', ')}, ${commands.length} command(s)`)
}

async function cmdBuild(target, flags, { verifyOnly = false } = {}) {
  const t = await load(target)
  if (!t) return
  const { model } = t
  const langs = flags.lang ? String(flags.lang).split(',') : model.project.runtimes
  let failed = false
  console.log(`${verifyOnly ? 'Verifying' : 'Building'} ${paint(1, model.project.binary)} ${model.project.version} (${model.project.mode})`)

  for (const lang of langs) {
    console.log(`\n  ${paint(1, lang)}`)
    if (!model.project.runtimes.includes(lang)) {
      console.log(`    ${paint(31, '✗')} ${lang} is not listed in the project runtimes`)
      failed = true
      continue
    }
    const gen = GENERATORS[lang]
    if (!gen) {
      console.log(`    ${paint(33, '~')} no generator for ${lang} yet ${paint(33, '(UNVERIFIED)')}`)
      continue
    }
    const outDir = outDirFor(target, lang, flags)
    let result
    if (verifyOnly) {
      if (!fs.existsSync(path.join(outDir, gen.marker))) {
        console.log(`    ${paint(31, '✗')} nothing built at ${path.relative(ROOT_DIR, outDir)}. Run build first.`)
        failed = true
        continue
      }
      result = gen.verifyContext(model, outDir)
    } else {
      try { result = gen.generate(model, outDir) } catch (e) {
        if (!(e instanceof GenerateError)) throw e
        console.log(`    ${paint(31, '✗')} cannot generate:`)
        for (const line of e.message.split('\n')) console.log(`        ${line}`)
        failed = true
        continue
      }
      console.log(`    ${paint(32, '✓')} generated ${result.files.length} files in ${path.relative(ROOT_DIR, outDir)}`)
      for (const w of result.warnings) console.log(`    ${paint(33, '!')} ${w}`)
    }

    const steps = []
    if (!verifyOnly) steps.push(...await gen.build(outDir, { install: !flags['no-install'] }))
    const built = steps.every(s => s.status === 'PASS') && gen.isBuilt(outDir, result)
    const problems = gen.imports(outDir, result)
    steps.push(problems.length
      ? { name: 'imports stay inside the project (no Pluffy)', status: 'FAIL', detail: problems.join('\n') }
      : { name: 'imports stay inside the project (no Pluffy)', status: 'PASS' })
    if (!flags['no-verify'] && built) {
      steps.push(...await verifyCli(model, result.launch))
      steps.push(...await verifyPrompts(model, result.launch))
      steps.push(...await verifyCompletions(model, result.launch))
      if (model.project.mode !== 'cli') steps.push(...await verifyTui(model, result.launch))
      steps.push(await gen.test(outDir))
    } else if (!built) {
      steps.push({ name: 'run and verify', status: 'UNVERIFIED', detail: 'the program was not built' })
    }
    printSteps(steps)
    const counts = steps.reduce((acc, s) => ({ ...acc, [s.status]: (acc[s.status] ?? 0) + 1 }), {})
    console.log(`    ${counts.FAIL ? paint(31, 'FAILED') : paint(32, 'OK')}  ${counts.PASS ?? 0} passed, ${counts.FAIL ?? 0} failed, ${counts.UNVERIFIED ?? 0} unverified`)
    if (counts.FAIL) failed = true
  }
  if (failed) process.exitCode = 1
}

// What each runtime can release. The formats are the ones that runtime can make; any other is skipped with a warning.
const EXPORTERS = {
  ts: { formats: EXPORT_FORMATS, export: exportTs, verify: verifyExports },
  py: { formats: EXPORT_FORMATS_PY, export: exportPy, verify: verifyExportsPy },
  rs: { formats: EXPORT_FORMATS_RS, export: exportRs, verify: verifyExportsRs },
  go: { formats: EXPORT_FORMATS_GO, export: exportGo, verify: verifyExportsGo },
  java: { formats: EXPORT_FORMATS_JAVA, export: exportJava, verify: verifyExportsJava },
  php: { formats: EXPORT_FORMATS_PHP, export: exportPhp, verify: verifyExportsPhp },
  cs: { formats: EXPORT_FORMATS_CS, export: exportCs, verify: verifyExportsCs },
}

async function cmdExport(target, flags) {
  const t = await load(target)
  if (!t) return
  const { model } = t
  const formats = flags.format ? String(flags.format).split(',') : (model.export?.formats.length ? model.export.formats : ['archive'])
  const unknown = formats.filter(f => ![...EXPORT_FORMATS, ...EXPORT_FORMATS_PY, ...EXPORT_FORMATS_RS, ...EXPORT_FORMATS_GO, ...EXPORT_FORMATS_JAVA, ...EXPORT_FORMATS_PHP, ...EXPORT_FORMATS_CS].includes(f))
  if (unknown.length) { console.log(paint(31, `✗ unknown format: ${unknown.join(', ')}`)); process.exitCode = 1; return }
  const langs = (flags.lang ? [String(flags.lang)] : model.project.runtimes).filter(l => model.project.runtimes.includes(l))
  console.log(`Exporting ${paint(1, model.project.binary)} ${model.project.version}: ${formats.join(', ')}`)
  const exportable = langs.filter(l => EXPORTERS[l])
  for (const lang of langs.filter(l => !EXPORTERS[l])) console.log(`  ${paint(33, '~')} ${lang}: ${GENERATORS[lang] ? `no release files for ${lang} yet` : `no generator for ${lang} yet`} ${paint(33, '(UNVERIFIED)')}`)
  if (!exportable.length) { console.log(paint(31, `✗ none of the runtimes (${langs.join(', ')}) can be exported yet. Export supports: ${Object.keys(EXPORTERS).join(', ')}`)); process.exitCode = 1; return }
  for (const lang of exportable) {
    if (!await exportOne(model, target, lang, formats, flags, exportable.length > 1)) return
  }
}

async function exportOne(model, target, lang, formats, flags, several) {
  const exporter = EXPORTERS[lang]
  const gen = GENERATORS[lang]
  const outDir = outDirFor(target, lang, flags)
  const mine = formats.filter(f => exporter.formats.includes(f))
  if (several) console.log(`\n  ${paint(1, lang)}`)
  for (const skipped of formats.filter(f => !exporter.formats.includes(f))) console.log(`  ${paint(33, '!')} ${skipped} is not a ${lang} format, so it was skipped for ${lang}.`)
  if (!mine.length) { console.log(`  ${paint(33, '~')} nothing to make for ${lang}`); return true }

  if (!flags['no-build']) {
    let generated
    try { generated = gen.generate(model, outDir) } catch (e) {
      if (!(e instanceof GenerateError)) throw e
      console.log(paint(31, '✗ cannot generate:')); for (const line of e.message.split('\n')) console.log(`    ${line}`)
      process.exitCode = 1
      return false
    }
    for (const w of generated.warnings) console.log(`  ${paint(33, '!')} ${w}`)
    const built = await gen.build(outDir, { install: !flags['no-install'] })
    printSteps(built, '  ')
    if (built.some(s => s.status !== 'PASS')) { process.exitCode = 1; return false }
  } else if (!gen.isBuilt(outDir)) {
    console.log(paint(31, `✗ nothing built at ${path.relative(ROOT_DIR, outDir)}. Run build first, or leave out --no-build.`)); process.exitCode = 1; return false
  }

  let result
  try { result = await exporter.export(model, outDir, { formats: mine, outDir: flags.release ? path.resolve(String(flags.release), ...(several ? [lang] : [])) : undefined }) } catch (e) {
    console.log(paint(31, `✗ ${e instanceof Error ? e.message : e}`)); process.exitCode = 1; return false
  }
  for (const w of result.warnings) console.log(`  ${paint(33, '!')} ${w}`)
  console.log(`  ${paint(32, '✓')} wrote ${result.artifacts.length} file(s) to ${path.relative(ROOT_DIR, result.outDir)}`)
  for (const a of result.artifacts) console.log(`      ${a.name}  ${(a.bytes / 1024).toFixed(0)} KB  ${a.sha256.slice(0, 12)}`)
  if (flags['no-verify']) return true
  const steps = await exporter.verify(model, result, { projectDir: outDir })
  printSteps(steps, '  ')
  const counts = steps.reduce((acc, s) => ({ ...acc, [s.status]: (acc[s.status] ?? 0) + 1 }), {})
  console.log(`  ${counts.FAIL ? paint(31, 'FAILED') : paint(32, 'OK')}  ${counts.PASS ?? 0} passed, ${counts.FAIL ?? 0} failed, ${counts.UNVERIFIED ?? 0} unverified`)
  if (counts.FAIL) { process.exitCode = 1; return false }
  return true
}

async function cmdDeps() {
  const r = await runNpm(['install'], { cwd: TERMINAL_DIR })
  process.stdout.write(r.stdout + r.stderr)
  process.exitCode = r.code === 0 ? 0 : 1
}

const HELP = `Pluffy terminal engine

  build <tatemono>    generate, build and verify the command line program
  export <tatemono>   build it, then make the release files (source, archive, npm package) and check them
  verify <tatemono>   run the checks again on what build produced
  check <tatemono>    parse and validate only
  deps                install this engine's own dependencies

  --lang=ts|py|rs|go|java|php|cs  build one runtime (default: every runtime the project lists)
  --out=<dir>         write somewhere else (default: projects/terminal/<tatemono>/<lang>)
  --no-install        reuse node_modules (ts) or .venv (py) in the output folder
  --no-verify         build only
  --format=a,b        export: which release files (ts: source, archive, npm_bin. py: source, archive, pip. rs: source, archive, single_binary, cargo_install). Default: the formats in term:export, else archive
  --release=<dir>     export: where the release files go (default: <output>/release)
  --no-build          export: use what build already made
`

const { positional, flags } = parseArgs(process.argv.slice(2))
const [command, target] = positional
try {
  if (command === 'build' && target) await cmdBuild(target, flags)
  else if (command === 'export' && target) await cmdExport(target, flags)
  else if (command === 'verify' && target) await cmdBuild(target, flags, { verifyOnly: true })
  else if (command === 'check' && target) await cmdCheck(target)
  else if (command === 'deps') await cmdDeps()
  else { console.log(HELP); process.exitCode = command ? 1 : 0 }
} catch (error) {
  console.error(paint(31, `✗ ${error instanceof Error ? error.message : error}`))
  process.exitCode = 1
}
