// Generates a standalone Go command line program from a terminal model.
//
// The output uses the standard library only: a small argument parser and help printer written for this
// generator stand where cobra would be (the module proxy is not needed to build it). Nothing in the output refers to
// Pluffy (rule 1). Behavior and messages match the TypeScript, Python and Rust programs.
// Layout of the generated project:
//   go.mod  .gitignore  README.md
//   main.go               calls cli.Main
//   term/                 the runtime: values, JSON, output, the parser and the help printer (generated)
//   cli/app.go            the command table (generated), cli/completions.go
//   commands/<name>/      one package per term:handler:go block, kept verbatim
//   scripts/              one file per term:script:go block (package scripts)
//   tests/                term:test:go blocks, plus examples_test.go (generated from the command examples)
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { splitArgs } from '../common/shell.js'
import { COMPLETION_EXTENSION, commandArgs, shellsFor } from '../ts/options.js'
import { completionScript } from '../common/completions.js'
import { buildManPage } from '../common/man.js'
import { GenerateError } from '../ts/generator.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const TEMPLATES = path.join(HERE, 'templates')
export const MIN_GO = '1.21'

const GO_RESERVED = new Set(['break', 'default', 'func', 'interface', 'select', 'case', 'defer', 'go', 'map', 'struct', 'chan', 'else', 'goto', 'package', 'switch', 'const', 'fallthrough', 'if', 'range', 'type', 'continue', 'for', 'import', 'return', 'var',
  'term', 'cli', 'commands', 'scripts', 'tests', 'main', 'init', 'fmt', 'os', 'io', 'strings', 'testing'])

const hasTui = model => model.project.mode === 'tui' || model.project.mode === 'hybrid'
const hasCompletionCommand = model => model.commands.some(c => c.builtin === 'completion')
const hasHandlerFn = raw => /\bfunc\s+Handler\s*\(/.test(raw)

// A Go string literal. JSON strings are valid Go strings.
export const go = value => JSON.stringify(String(value))

// "my-tool" -> "my-tool": the module path programs are imported by inside their own project.
export function modulePathFor(model) {
  const given = model.runtimes.go?.modulePath
  if (given) return String(given)
  let name = String(model.project.binary).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-._]+|[-._]+$/g, '')
  if (!name) name = 'cli'
  return name
}

const snake = name => name.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^(\d)/, 'cmd_$1')

// "db.migrate" -> "db_migrate": a package name Go can use. Two names that map to one get a number.
export function moduleNames(names) {
  const used = new Set()
  const out = new Map()
  for (const name of names) {
    let base = snake(name).toLowerCase()
    if (GO_RESERVED.has(base)) base = `${base}_`
    let candidate = base
    for (let i = 2; used.has(candidate); i++) candidate = `${base}_${i}`
    used.add(candidate)
    out.set(name, candidate)
  }
  return out
}

// Returns { errors, warnings }. An error means the program would be missing something it declares, so nothing is generated.
export function checkSupportedGo(model) {
  const errors = [], warnings = []
  const later = what => errors.push(`${what} is not generated for go yet. The go runtime makes command line programs (mode: cli) with commands, arguments, flags, subcommands, built-ins and examples, using the standard library only.`)
  const runtime = model.runtimes.go
  if (hasTui(model)) later('A terminal UI or game (mode: tui or hybrid)')
  if (model.prompts.length || model.commands.some(c => c.prompt && !c.builtin)) later('Prompts')
  if (model.data.length) later('term:data')
  if (model.config) later('term:config')
  if (model.assets) later('term:assets')
  if (runtime && Object.keys(runtime.dependencies).length) errors.push(`go dependencies are not supported yet (${Object.keys(runtime.dependencies).join(', ')}): the program uses the standard library only, so it builds without the module proxy.`)
  if (runtime && Object.keys(runtime.devDependencies).length) errors.push(`go dev_dependencies are not supported yet (${Object.keys(runtime.devDependencies).join(', ')}).`)
  if (runtime && runtime.minVersion && !/^\d+\.\d+(\.\d+)?$/.test(runtime.minVersion)) errors.push(`go min_version "${runtime.minVersion}" must be a Go version like 1.21.`)
  if (runtime && runtime.modulePath && !/^[A-Za-z0-9._~/-]+$/.test(runtime.modulePath)) errors.push(`go module_path "${runtime.modulePath}" can only use letters, digits and . _ ~ / -.`)
  const unused = []
  if (model.declared.theme) unused.push('theme')
  if (model.declared.keymaps) unused.push('keymaps')
  if (model.declared.screens) unused.push('screens')
  if (model.declared.loops) unused.push('loops')
  if (unused.length && !hasTui(model)) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  for (const c of model.commands) {
    if (c.builtin) continue
    const handler = model.handlers.go?.[c.name]
    if (!handler) errors.push(`command "${c.name}" has no @arkzen:term:handler:go block`)
    else if (!hasHandlerFn(handler.raw)) errors.push(`@arkzen:term:handler:go:${handler.file} must define "func Handler(ctx *term.Ctx) (int, error)".`)
    else if (/^\s*package\s/m.test(handler.raw)) errors.push(`@arkzen:term:handler:go:${handler.file} must not start with a package line: the generator adds it, and the term import.`)
  }
  for (const s of model.scripts.go ?? []) if (/^\s*package\s/m.test(s.raw)) errors.push(`@arkzen:term:script:go:${s.name} must not start with a package line: the generator adds it (package scripts).`)
  return { errors, warnings }
}

const TYPE_OF = { string: 'Str', path: 'Str', text: 'Str', date: 'Str', choice: 'Str', int: 'Int', float: 'Float', bool: 'Bool', tags: 'Tags' }
const tyOf = type => `term.${TYPE_OF[type] ?? 'Str'}`
const defaultText = value => (value === true ? 'true' : value === false ? 'false' : Array.isArray(value) ? value.join(',') : String(value))
const hasDefault = v => v !== undefined && v !== null

function helpAfter(model, cmd) {
  const parts = []
  if (cmd.stdin) parts.push('Reads standard input.')
  const codes = Object.entries(cmd.exitCodes)
  if (codes.length) parts.push('Exit codes:\n' + codes.map(([code, meaning]) => `  ${code}  ${meaning}`).join('\n'))
  if (cmd.examples.length) parts.push('Examples:\n' + cmd.examples.map(e => `  $ ${model.project.binary} ${e.cmd}`).join('\n'))
  return parts.join('\n\n')
}

function strList(items) {
  return `[]string{${items.map(go).join(', ')}}`
}

function argLiteral(arg) {
  const parts = [`Name: ${go(arg.name)}`, `Ty: ${tyOf(arg.type)}`]
  if (arg.required) parts.push('Required: true')
  if (arg.variadic) parts.push('Variadic: true')
  if (arg.choices?.length) parts.push(`Choices: ${strList(arg.choices)}`)
  if (hasDefault(arg.default)) parts.push(`Default: ${go(defaultText(arg.default))}`, 'HasDefault: true')
  if (arg.description) parts.push(`Help: ${go(arg.description)}`)
  return `{${parts.join(', ')}}`
}

function flagLiteral(flag) {
  const parts = [`Name: ${go(flag.name)}`]
  if (flag.short) parts.push(`Short: ${go(flag.short)}`)
  parts.push(`Ty: ${tyOf(flag.type)}`)
  if (flag.required) parts.push('Required: true')
  if (flag.repeatable) parts.push('Repeatable: true')
  if (flag.choices?.length) parts.push(`Choices: ${strList(flag.choices)}`)
  if (hasDefault(flag.default)) parts.push(`Default: ${go(defaultText(flag.default))}`, 'HasDefault: true')
  if (flag.env) parts.push(`Env: ${go(flag.env)}`)
  if (flag.description) parts.push(`Help: ${go(flag.description)}`)
  if (flag.type === 'bool' && flag.default === true) parts.push('Negate: true')
  return `{${parts.join(', ')}}`
}

function buildCli(model, handlerModules, mod) {
  const imports = []
  const literal = (cmd, depth) => {
    const pad = '\t'.repeat(depth)
    const lines = [`${pad}{`]
    const add = text => lines.push(`${pad}\t${text},`)
    add(`Name: ${go(cmd.leaf)}`)
    add(`Path: ${go(cmd.name)}`)
    add(`Help: ${go(cmd.description)}`)
    if (cmd.aliases.length) add(`Aliases: ${strList(cmd.aliases)}`)
    if (cmd.hidden) add('Hidden: true')
    if (cmd.deprecated !== null) add(`Deprecated: ${go(cmd.deprecated === true ? '' : cmd.deprecated)}`), add('IsDeprecated: true')
    const after = helpAfter(model, cmd)
    if (after) add(`After: ${go(after)}`)
    const args = commandArgs(model, cmd)
    if (args.length) add(`Args: []term.ArgSpec{${args.map(argLiteral).join(', ')}}`)
    if (cmd.flags.length) add(`Flags: []term.FlagSpec{${cmd.flags.map(flagLiteral).join(', ')}}`)
    if (cmd.output) add(`Output: ${go(cmd.output)}`)
    if (cmd.builtin === 'version') add('Handler: builtinVersion')
    else if (cmd.builtin === 'completion') add('Handler: builtinCompletion')
    else if (!cmd.builtin && handlerModules.has(cmd.name)) {
      const module = handlerModules.get(cmd.name)
      imports.push(`cmd_${module} ${go(`${mod}/commands/${module}`)}`)
      add(`Handler: cmd_${module}.Handler`)
    }
    if (cmd.children.length) {
      lines.push(`${pad}\tChildren: []*term.Command{`)
      for (const child of cmd.children) lines.push(literal(child, depth + 2) + ',')
      lines.push(`${pad}\t},`)
    }
    lines.push(`${pad}}`)
    return lines.join('\n')
  }
  const tree = model.commandTree.map(c => literal(c, 3) + ',')
  const completion = hasCompletionCommand(model)
  return [
    '// Generated from the terminal blocks of your tatemono. Edit the handlers in commands/.',
    'package cli',
    '',
    'import (',
    ...[...new Set(imports)].map(i => `\t${i}`),
    ...(imports.length ? [''] : []),
    `\t${go(`${mod}/term`)}`,
    ')',
    '',
    `const Binary = ${go(model.project.binary)}`,
    `const Version = ${go(model.project.version)}`,
    '',
    ...(model.commands.some(c => c.builtin === 'version') ? ['func builtinVersion(ctx *term.Ctx) (int, error) {', '\tctx.Out.Line(Version)', '\treturn 0, nil', '}', ''] : []),
    ...(completion ? [
      'func builtinCompletion(ctx *term.Ctx) (int, error) {',
      '\tscript, ok := completionScript(ctx.Arg("shell").Str())',
      '\tif !ok {',
      '\t\treturn 1, term.Errorf("unknown shell")',
      '\t}',
      '\tctx.Out.Write(script)',
      '\treturn 0, nil',
      '}',
      '',
    ] : []),
    '// App is the whole program: its commands, and what runs when none is given.',
    'func App() *term.App {',
    '\treturn &term.App{',
    '\t\tBinary:         Binary,',
    '\t\tVersion:        Version,',
    `\t\tDescription:    ${go(model.project.description)},`,
    `\t\tDefaultCommand: ${go(model.project.defaultCommand ?? '')},`,
    '\t\tCommands: []*term.Command{',
    ...tree,
    '\t\t},',
    '\t}',
    '}',
    '',
    '// Main runs the program with the real input and output and returns its exit code.',
    'func Main() int {',
    '\treturn App().Main()',
    '}',
    '',
  ].join('\n')
}

function completionsModule(model) {
  const arms = shellsFor(model).map(s => `\tcase ${go(s)}:\n\t\treturn ${go(completionScript(model, s))}, true`)
  return ['// Generated: the shell completion scripts, printed by the completion command.', 'package cli', '', 'func completionScript(shell string) (string, bool) {', '\tswitch shell {', ...arms, '\t}', '\treturn "", false', '}', ''].join('\n')
}

function cleanDir(outDir) {
  if (!fs.existsSync(outDir)) return
  for (const entry of fs.readdirSync(outDir)) {
    if (entry === 'bin') continue
    fs.rmSync(path.join(outDir, entry), { recursive: true, force: true })
  }
}

function assertSafeOutDir(outDir, sourceDir) {
  const out = path.resolve(outDir)
  if (sourceDir) {
    const src = path.resolve(sourceDir)
    const rel = path.relative(src, out)
    const inside = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
    const contains = !path.relative(out, src).startsWith('..') && !path.isAbsolute(path.relative(out, src))
    if (inside || contains) throw new GenerateError(`the output folder ${out} overlaps the tatemono folder ${src}. Choose another --out.`)
  }
  if (!fs.existsSync(out) || fs.readdirSync(out).length === 0) return
  const cli = path.join(out, 'cli', 'app.go')
  const ours = fs.existsSync(path.join(out, 'go.mod')) && fs.existsSync(cli) && /^\/\/ Generated/.test(fs.readFileSync(cli, 'utf8'))
  if (!ours) throw new GenerateError(`the output folder ${out} is not empty and was not made by this generator, so it was left alone. Choose an empty folder.`)
}

function write(outDir, rel, text, files) {
  const target = path.join(outDir, rel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
  files.push(rel)
}

function goMod(model, runtime, mod) {
  return [`module ${mod}`, '', `go ${runtime.minVersion ?? MIN_GO}`, ''].join('\n')
}

function readmeFor(model, mod) {
  if (model.readme) return model.readme.replace(/^\/\*\s*@arkzen:term:readme\s*\n?/, '').replace(/\n?\/\*\s*@arkzen:term:readme:end\s*\*\/\s*$/, '').trim() + '\n'
  const b = model.project.binary
  return [
    `# ${model.project.name}`,
    '',
    model.project.description,
    '',
    '```',
    `go build -o bin/${b} .      the program is bin/${b}`,
    'go test ./...                your tests and the generated example tests',
    '```',
    '',
    `Handlers are in \`commands/\`, one package each. The module is \`${mod}\`, so a handler imports a script with \`import "${mod}/scripts"\`.`,
    '',
    'The program uses the Go standard library only. It has no dependencies to download.',
    '',
  ].join('\n')
}

function examplesTest(model, mod) {
  const rows = []
  for (const c of model.commands) {
    for (const e of c.examples) {
      rows.push(`\t{label: ${go(`${model.project.binary} ${e.cmd}`)}, args: []string{${splitArgs(e.cmd).map(go).join(', ')}}, expectExit: ${e.expectExit}, stdout: ${e.expectStdout === null ? '""' : go(e.expectStdout)}, hasStdout: ${e.expectStdout !== null}, stderr: ${e.expectStderr === null ? '""' : go(e.expectStderr)}, hasStderr: ${e.expectStderr !== null}},`)
    }
  }
  const text = fs.readFileSync(path.join(TEMPLATES, 'examples_test.go'), 'utf8')
    .replaceAll('__MODULE__', mod)
    .replace('__BINARY__', go(model.project.binary))
    .replace('__VERSION__', go(model.project.version))
    .replace('__EXAMPLES__', rows.join('\n'))
  return text
}

export const builtBinary = (outDir, binary) => path.join(outDir, 'bin', process.platform === 'win32' ? `${binary}.exe` : binary)

// What running and checking a built project needs, without generating it again (used by `verify`).
export function verifyContextGo(model, outDir) {
  return {
    outDir, files: [], warnings: [], module: modulePathFor(model), declared: [],
    launch: { cmd: builtBinary(outDir, model.project.binary), prefix: [] },
  }
}

const tidy = file => { try { spawnSync('gofmt', ['-w', file], { timeout: 20_000 }) } catch { /* gofmt is only for tidiness */ } }

// Returns { outDir, files, warnings, launch, module, declared } or throws GenerateError.
export function generateGo(model, outDir) {
  const runtime = model.runtimes.go
  if (!runtime) throw new GenerateError('this tatemono does not list go in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupportedGo(model)
  if (errors.length) throw new GenerateError(errors.join('\n'))
  const mod = modulePathFor(model)

  const handlerModules = new Map()
  const names = moduleNames(model.commands.filter(c => !c.builtin).map(c => c.name))
  for (const c of model.commands) if (!c.builtin) handlerModules.set(c.name, names.get(c.name))
  const scriptNames = moduleNames((model.scripts.go ?? []).map(s => s.name))
  const testNames = moduleNames((model.tests.go ?? []).map(t => t.name))

  assertSafeOutDir(outDir, model.sourceDir)
  cleanDir(outDir)
  fs.mkdirSync(outDir, { recursive: true })
  const files = []

  write(outDir, 'go.mod', goMod(model, runtime, mod), files)
  write(outDir, '.gitignore', 'bin/\nrelease/\n', files)
  write(outDir, 'README.md', readmeFor(model, mod), files)
  write(outDir, 'main.go', `package main\n\nimport (\n\t"os"\n\n\t${go(`${mod}/cli`)}\n)\n\nfunc main() {\n\tos.Exit(cli.Main())\n}\n`, files)
  for (const f of fs.readdirSync(path.join(TEMPLATES, 'term')).sort()) write(outDir, `term/${f}`, fs.readFileSync(path.join(TEMPLATES, 'term', f), 'utf8'), files)
  write(outDir, 'cli/app.go', buildCli(model, handlerModules, mod), files)
  tidy(path.join(outDir, 'cli/app.go'))
  if (hasCompletionCommand(model)) write(outDir, 'cli/completions.go', completionsModule(model), files)
  for (const shell of shellsFor(model)) {
    if (model.export?.completions?.length || hasCompletionCommand(model)) write(outDir, `completions/${model.project.binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  }
  if (model.export?.manPage && model.commands.length) write(outDir, `man/${model.project.binary}.1`, buildManPage(model), files)
  for (const [name, module] of handlerModules) {
    const handler = model.handlers.go[name]
    write(outDir, `commands/${module}/handler.go`, `package ${module}\n\nimport term ${go(`${mod}/term`)}\n\n${handler.raw}\n`, files)
  }
  for (const s of model.scripts.go ?? []) write(outDir, `scripts/${scriptNames.get(s.name)}.go`, `package scripts\n\n${s.raw}\n`, files)
  for (const t of model.tests.go ?? []) write(outDir, `tests/${testNames.get(t.name).replace(/^test_/, '')}_test.go`, `package tests\n\n${t.raw}\n`, files)
  write(outDir, 'tests/examples_test.go', examplesTest(model, mod), files)

  return { ...verifyContextGo(model, outDir), files, warnings }
}
