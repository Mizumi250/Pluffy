// Generates a standalone TypeScript command line program (commander) from a terminal model.
//
// The output depends on commander and Node only. Nothing in it refers to Pluffy (rule 1).
// Layout of the generated project:
//   package.json  tsconfig.json  .gitignore  README.md
//   src/cli.ts       the commander wiring (generated)
//   src/runtime.ts   ctx, value parsers and output helpers (generated)
//   src/commands/    one file per term:handler:ts block, body kept verbatim
//   src/scripts/     one file per term:script:ts block
//   tests/           term:test:ts blocks, plus examples.test.ts (generated from command examples)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { splitArgs } from '../common/shell.js'
import { listFiles, matchGlobs, cleanAssetPath } from '../common/glob.js'
import { COMPLETION_EXTENSION, SHELLS, commandArgs, shellsFor } from './options.js'
import { completionScript } from '../common/completions.js'
import { buildManPage } from '../common/man.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const TEMPLATES = path.join(HERE, 'templates')

export const COMMANDER_VERSION = '15.1.0'
export const INQUIRER_VERSION = '8.8.1'
export const INK_VERSION = '8.0.0'
export const REACT_VERSION = '19.3.0'
const YAML_VERSION = '2.9.1'
const TOML_VERSION = '1.9.1'
const NODE_FLOOR = [22, 12, 0]          // commander 15 requires Node 22.12 or newer
const NODE_FLOOR_PROMPTS = [22, 13, 0]  // @inquirer/prompts 8 requires Node 22.13 or newer

export class GenerateError extends Error {}

const J = value => JSON.stringify(value)

// A prompt command with no handler is generated: it asks the questions and writes the project templates.
function isGenerated(model, cmd) {
  return !!cmd.prompt && !cmd.builtin && !model.handlers.ts?.[cmd.name] && (model.assets?.templates.length ?? 0) > 0
}
// cli: commands only. tui: screens or a game only. hybrid: both, the terminal UI opened with a flag.
const hasTui = model => model.project.mode === 'tui' || model.project.mode === 'hybrid'
const hasCommands = model => model.project.mode === 'cli' || model.project.mode === 'hybrid'
const usesPrompts = model => hasCommands(model) && model.commands.some(c => c.prompt && !c.builtin)
const isTui = model => model.project.mode === 'tui'
const hasCompletionCommand = model => hasCommands(model) && model.commands.some(c => c.builtin === 'completion')
const completionShells = model => (!hasCommands(model) ? [] : model.export?.completions.length ? model.export.completions : hasCompletionCommand(model) ? SHELLS : [])
// A command line program with data or settings hands them to every handler on ctx.
const usesExtras = model => hasCommands(model) && (model.data.length > 0 || !!model.config)

// ── what this generator can and cannot build yet ─────────

// Returns { errors, warnings }. An error means the program would be missing something it
// declares, so nothing is generated.
export function checkSupported(model) {
  const errors = [], warnings = []
  const tui = model.project.mode === 'tui'
  const hybrid = model.project.mode === 'hybrid'
  const generated = model.commands.filter(c => isGenerated(model, c))
  if (generated.length > 1) {
    errors.push(`commands ${generated.map(c => `"${c.name}"`).join(' and ')} would both write the same templates. Give all but one of them a handler.`)
  }
  for (const c of model.commands) {
    if (c.prompt && !c.builtin && !model.prompts.some(p => p.name === c.prompt)) errors.push(`command "${c.name}" uses prompt "${c.prompt}", which is not declared.`)
  }
  if (model.assets) {
    if (!model.sourceDir) errors.push('term:assets needs the tatemono folder to find its files (build the model with sourceDir).')
    if (/(^|[\\/])\.\.([\\/]|$)|^[\\/]|^[A-Za-z]:/.test(model.assets.dest)) errors.push(`term:assets dest "${model.assets.dest}" must be a folder inside the project.`)
  }
  const runtime = model.runtimes.ts
  // a hybrid program uses commander for its commands and Ink for its screens, so it accepts either name
  const accepted = tui ? ['ink'] : hybrid ? ['ink', 'commander'] : ['commander']
  if (runtime && runtime.framework && !accepted.includes(runtime.framework)) {
    errors.push(`ts framework "${runtime.framework}" is not supported for mode ${model.project.mode}. Use ${accepted.join(' or ')}.`)
  }
  if (tui || hybrid) checkTui(model, errors, warnings)
  const d = model.declared
  if (!tui && !hybrid) {
    const unused = []
    if (d.theme) unused.push('theme')
    if (d.keymaps) unused.push('keymaps')
    if (d.screens) unused.push('screens')
    if (d.loops) unused.push('loops')
    if (unused.length) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  }
  return { errors, warnings }
}

// ── the terminal UI: what can be generated ───────────────

const TUI_LAYOUTS = ['rows', 'columns', 'split', 'stack']
const TUI_WIDGETS = ['table', 'list', 'form', 'text', 'status']
const TUI_ACTIONS = ['up', 'down', 'left', 'right', 'top', 'bottom', 'pageup', 'pagedown', 'select', 'new', 'edit', 'delete', 'search', 'sort', 'quit', 'help', 'save', 'cancel', 'next_pane', 'prev_pane', 'next_screen', 'prev_screen']

export function checkTui(model, errors, warnings) {
  const dataNames = new Set(model.data.map(d => d.name))
  const loops = model.loops.length
  if (model.views.some(v => v.kind !== 'loop')) errors.push('custom screens and widgets (term:view with kind: screen or widget) are not generated yet. Only kind: loop is.')
  if (loops > 1) errors.push(`a program can have one game, and this one declares ${loops} term:loop blocks.`)
  if (loops && model.screens.length) errors.push('a program with a game and declared screens is not generated yet. Use one or the other.')
  if (loops && model.loops[0].size && (!model.loops[0].size.width || !model.loops[0].size.height)) errors.push(`loop "${model.loops[0].name}" size needs both a width and a height.`)
  if (!loops && model.screens.length === 0) errors.push('a terminal UI needs at least one term:screen, or a term:loop, to draw.')
  if (model.screens.length && model.data.length === 0) errors.push('screens read term:data, and this program declares none. Add a term:data block for the screens to show.')
  for (const s of model.screens) {
    if (!TUI_LAYOUTS.includes(s.layout)) errors.push(`screen "${s.name}" uses layout "${s.layout}", which is not generated yet (use ${TUI_LAYOUTS.join(', ')}).`)
    if (s.onStart || s.onKey) errors.push(`screen "${s.name}" has on_start or on_key, which need custom views that are not generated yet.`)
    s.panes.forEach((p, i) => {
      const where = `screen "${s.name}" pane ${i + 1}`
      if (!TUI_WIDGETS.includes(p.widget)) { errors.push(`${where} uses the ${p.widget} widget, which is not generated yet (use ${TUI_WIDGETS.join(', ')}).`); return }
      if (p.widget !== 'status' && !(p.data && dataNames.has(p.data))) errors.push(`${where}: a ${p.widget} widget needs data: naming a term:data block.`)
      if (p.widget === 'text') {
        const def = model.data.find(d => d.name === p.data)
        if (def && !def.fields.some(f => f.name === p.bind)) errors.push(`${where}: a text widget needs bind: naming a field of ${p.data}.`)
      }
    })
  }
  for (const d of model.data) {
    if (d.storage === 'sqlite') errors.push(`data "${d.name}" uses sqlite, which is not generated yet (use json or jsonl).`)
    if (d.softDelete && d.fields.some(f => f.name === 'deleted')) errors.push(`data "${d.name}" has soft_delete, so a field called "deleted" would collide with it.`)
    if (d.fields.some(f => f.display?.format)) warnings.push(`data "${d.name}": display.format is not generated yet and is ignored.`)
  }
  for (const k of model.keymaps) {
    // a game reads any action name from input.actions, so only screens have a fixed list
    if (loops) break
    for (const action of Object.keys(k.actions)) {
      if (!TUI_ACTIONS.includes(action)) warnings.push(`keymap "${k.scope}": the action "${action}" has no behavior in a generated program and does nothing (known actions: ${TUI_ACTIONS.join(', ')}).`)
    }
  }
  if (model.project.mouse || model.keymaps.some(k => k.mouse)) warnings.push('mouse input is not generated yet and is ignored.')
  if (model.project.mode === 'tui' && model.commands.length) warnings.push('commands are not reachable in a mode: tui program and are left out. Use mode: hybrid for commands and a terminal UI.')
  if (model.project.mode === 'tui' && model.config) warnings.push('term:config is read by commands, and a mode: tui program has none, so it is left out.')
  if (model.project.mode === 'hybrid' && !model.commands.length) warnings.push('a hybrid program with no commands is just a terminal UI. Use mode: tui.')
}

// ── small helpers ────────────────────────────────────────

function parseVersion(text) {
  const m = /^\D*(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(text)
  return m ? [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)] : null
}
function atLeast(a, b) {
  for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i] }
  return true
}

function npmName(model, runtime) {
  const raw = runtime.packageName ?? model.project.name
  const slug = String(raw).toLowerCase().replace(/[^a-z0-9._~-]+/g, '-').replace(/^[-._]+|[-._]+$/g, '')
  return slug || model.project.binary
}

function parserFor(type) {
  return { int: 'parseInteger', float: 'parseNumber', bool: 'parseBoolean' }[type] ?? null
}

// ── cli.ts ───────────────────────────────────────────────

function argumentCode(arg) {
  const inner = arg.variadic ? `${arg.name}...` : arg.name
  const syntax = arg.required ? `<${inner}>` : `[${inner}]`
  let code = `new Argument(${J(syntax)}, ${J(arg.description)})`
  if (arg.choices) code += `.choices(${J(arg.choices)})`
  else {
    const parser = parserFor(arg.type)
    if (arg.variadic) code += `.argParser(collect(${parser ?? ''}))`
    else if (parser) code += `.argParser(${parser})`
  }
  if (arg.default !== undefined) code += `.default(${J(arg.default)})`
  return code
}

function optionCodes(flag) {
  const short = flag.short ? `-${flag.short}, ` : ''
  const takesValue = flag.type !== 'bool'
  const syntax = `${short}--${flag.name}${takesValue ? ` <${flag.name}>` : ''}`
  let code = `new Option(${J(syntax)}, ${J(flag.description)})`
  if (flag.choices) code += `.choices(${J(flag.choices)})`
  if (takesValue && flag.repeatable) {
    code += `.argParser(collect(${parserFor(flag.type) ?? ''}))`
    code += `.default(${J(Array.isArray(flag.default) ? flag.default : flag.default === undefined ? [] : [flag.default])})`
  } else {
    const parser = !flag.choices && takesValue ? parserFor(flag.type) : null
    if (parser) code += `.argParser(${parser})`
    // A switch that was not given is false, never undefined.
    if (flag.default !== undefined) code += `.default(${J(flag.default)})`
    else if (flag.type === 'bool') code += '.default(false)'
  }
  if (flag.env) code += `.env(${J(flag.env)})`
  if (flag.required) code += '.makeOptionMandatory()'
  const codes = [code]
  // A switch that is on by default needs a way to turn it off.
  if (flag.type === 'bool' && flag.default === true) codes.push(`new Option(${J(`--no-${flag.name}`)}, ${J(`Turn off --${flag.name}`)})`)
  return codes
}

// The flags a prompt's fallback names, so each answer can also be given without a terminal.
function promptOptionCodes(cmd, prompt) {
  const taken = new Set(cmd.flags.map(f => f.name))
  const codes = []
  for (const step of prompt.steps) {
    const spec = prompt.fallback[step.id]
    if (!spec?.flag) continue
    const name = spec.flag.replace(/^--/, '')
    if (taken.has(name)) continue
    taken.add(name)
    const env = spec.env ? `.env(${J(spec.env)})` : ''
    if (step.type === 'confirm') {
      codes.push(`new Option(${J(`--${name}`)}, ${J(step.message)})${env}`, `new Option(${J(`--no-${name}`)}, ${J(`Answer no: ${step.message}`)})`)
      continue
    }
    let code = `new Option(${J(`--${name} <${name}>`)}, ${J(step.message)})`
    if (step.type === 'number') code += '.argParser(parseNumber)'
    else if (step.type === 'multiselect') code += '.argParser(collectList)'
    else if (step.type === 'select' && step.choices) code += `.choices(${J(step.choices)})`
    codes.push(code + env)
  }
  return codes
}

function helpAfter(model, cmd) {
  const parts = []
  if (cmd.stdin) parts.push('Reads standard input.')
  const codes = Object.entries(cmd.exitCodes)
  if (codes.length) parts.push('Exit codes:\n' + codes.map(([code, meaning]) => `  ${code}  ${meaning}`).join('\n'))
  if (cmd.examples.length) parts.push('Examples:\n' + cmd.examples.map(e => `  $ ${model.project.binary} ${e.cmd}`).join('\n'))
  return parts.length ? '\n' + parts.join('\n\n') + '\n' : ''
}

function buildCli(model, handlerFiles) {
  const lines = []
  const imports = []
  let counter = 0
  const emit = (cmd, parentVar) => {
    const v = `c${counter++}`
    const opts = []
    if (model.project.defaultCommand === cmd.name) opts.push('isDefault: true')
    if (cmd.hidden) opts.push('hidden: true')
    lines.push(`const ${v} = ${parentVar}.command(${J(cmd.leaf)}${opts.length ? `, { ${opts.join(', ')} }` : ''})`)
    lines.push(`${v}.description(${J(cmd.description + (cmd.deprecated ? ' (deprecated)' : ''))})`)
    for (const alias of cmd.aliases) lines.push(`${v}.alias(${J(alias)})`)
    for (const arg of commandArgs(model, cmd)) lines.push(`${v}.addArgument(${argumentCode(arg)})`)
    for (const flag of cmd.flags) for (const code of optionCodes(flag)) lines.push(`${v}.addOption(${code})`)
    if (cmd.output && !cmd.flags.some(f => f.name === 'json')) lines.push(`${v}.addOption(new Option('--json', 'Print machine readable JSON'))`)
    const prompt = cmd.prompt && !cmd.builtin ? model.prompts.find(p => p.name === cmd.prompt) : null
    if (prompt) {
      for (const code of promptOptionCodes(cmd, prompt)) lines.push(`${v}.addOption(${code})`)
      lines.push(`${v}.addOption(new Option('--no-input', 'Never ask questions: use flags, environment variables and defaults'))`)
      if (isGenerated(model, cmd)) lines.push(`${v}.addOption(new Option('--force', 'Overwrite files that already exist'))`)
    }
    const after = helpAfter(model, cmd)
    if (after) lines.push(`${v}.addHelpText('after', ${J(after)})`)

    if (cmd.builtin === 'help') {
      lines.push(`${v}.action(() => ${v}.help())`)
    } else if (cmd.builtin === 'version') {
      lines.push(`${v}.action(() => { process.stdout.write(VERSION + '\\n') })`)
    } else if (cmd.builtin === 'completion') {
      lines.push(`${v}.action((shell: string) => { process.stdout.write(completions[shell]) })`)
    } else {
      const handler = handlerFiles.get(cmd.name)
      let expr
      if (handler) {
        expr = `handler${imports.length}`
        imports.push(`import ${expr} from './commands/${handler.file}.js'`)
      } else {
        const templates = model.assets.templates.map(t => ({ source: cleanAssetPath(t.source), target: t.target, variables: t.variables }))
        expr = `scaffoldHandler(prompts[${J(prompt.name)}].result, ${J(templates)})`
      }
      if (prompt) expr = `withPrompt(prompts[${J(prompt.name)}], ${expr})`
      if (usesExtras(model)) expr = `withExtras(${expr})`
      const spec = { name: cmd.name, args: cmd.args.map(a => a.prop), output: cmd.output, deprecated: cmd.deprecated }
      lines.push(`${v}.action(createAction(${J(spec)}, ${expr}))`)
    }
    lines.push('')
    for (const child of cmd.children) emit(child, v)
  }
  const launchTui = ['  const { runTui } = await import(\'./tui/run.js\')', '  await runTui()']
  if (isTui(model)) {
    // a terminal UI is the program's one action; Ink is loaded only when it is needed, so --help stays quick
    lines.push('program.action(async () => {', ...launchTui, '})', '')
  } else {
    for (const cmd of model.commandTree) emit(cmd, 'program')
    // a hybrid program opens its terminal UI with a flag, or when run with nothing to do
    if (model.project.mode === 'hybrid' && !model.project.defaultCommand) lines.push('program.action(async () => {', ...launchTui, '})', '')
  }

  return [
    '#!/usr/bin/env node',
    '// Generated from the terminal blocks of your tatemono. Edit the handlers in src/commands.',
    "import { Argument, Command, Option } from 'commander'",
    "import { collect, collectList, createAction, parseBoolean, parseInteger, parseNumber, reportError } from './runtime.js'",
    ...(usesPrompts(model) ? ["import { withPrompt } from './prompts.js'", "import { prompts } from './prompt-defs.js'"] : []),
    ...(usesExtras(model) ? ["import { withExtras } from './extras.js'"] : []),
    ...(hasCompletionCommand(model) ? ["import { completions } from './completions.js'"] : []),
    ...(model.export && model.export.embedVersion === false ? ["import fs from 'node:fs'"] : []),
    ...(model.commands.some(c => isGenerated(model, c)) ? ["import { scaffoldHandler } from './scaffold.js'"] : []),
    ...imports,
    '',
    model.export && model.export.embedVersion === false
      ? "const VERSION = (JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }).version"
      : `const VERSION = ${J(model.project.version)}`,
    '',
    'const program = new Command()',
    ...(model.project.mode === 'hybrid' ? [`const TUI_FLAG = ${J(model.project.tuiFlag)}`] : []),
    `program.name(${J(model.project.binary)})`,
    `program.description(${J(model.project.description)})`,
    "program.version(VERSION, '-V, --version', 'Print the version')",
    ...(model.project.mode === 'hybrid' ? ["program.addOption(new Option(TUI_FLAG, 'Open the terminal UI'))"] : []),
    '',
    ...lines,
    ...(model.project.mode === 'hybrid' ? [
      'try {',
      '  if (process.argv.slice(2).includes(TUI_FLAG)) {',
      "    const { runTui } = await import('./tui/run.js')",
      '    await runTui()',
      '  } else {',
      '    await program.parseAsync(process.argv)',
      '  }',
      '} catch (error) {',
      '  reportError(error)',
      '}',
      '',
    ] : [
      'try {',
      '  await program.parseAsync(process.argv)',
      '} catch (error) {',
      '  reportError(error)',
      '}',
      '',
    ]),
  ].join('\n')
}

// ── project files ────────────────────────────────────────

function packageJson(model, runtime, warnings) {
  const prompts = usesPrompts(model)
  const required = prompts ? NODE_FLOOR_PROMPTS : NODE_FLOOR
  let floor = required
  if (runtime.minVersion) {
    const wanted = parseVersion(runtime.minVersion)
    if (!wanted) warnings.push(`ts min_version "${runtime.minVersion}" is not a version number and was ignored.`)
    else if (atLeast(wanted, required)) floor = wanted
    else warnings.push(`ts min_version ${runtime.minVersion} is below what ${prompts ? `commander ${COMMANDER_VERSION} and @inquirer/prompts ${INQUIRER_VERSION}` : `commander ${COMMANDER_VERSION}`} need, so engines.node was raised to ${required.join('.')}.`)
  }
  const pkg = {
    name: npmName(model, runtime),
    version: model.project.version,
    description: model.project.description || undefined,
    license: model.project.license ?? undefined,
    author: model.project.author ?? undefined,
    homepage: model.project.homepage ?? undefined,
    type: 'module',
    bin: { [model.project.binary]: 'dist/src/cli.js' },
    files: ['dist/src', ...(model.assets && !model.assets.embed ? [model.assets.dest] : []), ...(model.export?.manPage ? ['man'] : []), ...(completionShells(model).length ? ['completions'] : [])],
    man: model.export?.manPage ? [`./man/${model.project.binary}.1`] : undefined,
    engines: { node: `>=${floor.join('.')}` },
    scripts: { build: 'tsc', test: 'npm run build && node --test \"dist/tests/**/*.test.js\"', start: 'node dist/src/cli.js' },
    dependencies: {
      commander: COMMANDER_VERSION,
      ...(prompts ? { '@inquirer/prompts': INQUIRER_VERSION } : {}),
      ...(hasTui(model) ? { ink: INK_VERSION, react: REACT_VERSION } : {}),
      ...(model.config && hasCommands(model) && model.config.format === 'yaml' ? { yaml: YAML_VERSION } : {}),
      ...(model.config && hasCommands(model) && model.config.format === 'toml' ? { 'smol-toml': TOML_VERSION } : {}),
      ...runtime.dependencies,
    },
    devDependencies: { '@types/node': '^22.0.0', ...(hasTui(model) ? { '@types/react': '^19.3.0' } : {}), typescript: '^5.9.0', ...runtime.devDependencies },
  }
  if (runtime.dependencies.commander && runtime.dependencies.commander !== COMMANDER_VERSION) {
    warnings.push(`ts dependencies pins commander to ${runtime.dependencies.commander}. The generated code was written for ${COMMANDER_VERSION}.`)
  }
  return JSON.stringify(pkg, null, 2) + '\n'
}

function tsconfigFor(model) {
  const tui = hasTui(model)
  return {
    ...TSCONFIG,
    compilerOptions: { ...TSCONFIG.compilerOptions, ...(tui ? { jsx: 'react-jsx' } : {}) },
    include: tui ? ['src/**/*.ts', 'src/**/*.tsx', 'tests/**/*.ts'] : TSCONFIG.include,
  }
}

const TSCONFIG = {
  compilerOptions: {
    target: 'ES2023',
    module: 'NodeNext',
    moduleResolution: 'NodeNext',
    strict: true,
    // Handler bodies are written as plain functions, so their parameters are not annotated.
    noImplicitAny: false,
    outDir: 'dist',
    rootDir: '.',
    skipLibCheck: true,
    types: ['node'],
  },
  include: ['src/**/*.ts', 'tests/**/*.ts'],
}

// The asset files this project ships: everything the include globs match, plus every template source.
function resolveAssets(model) {
  const dir = path.join(model.sourceDir, 'assets')
  const all = listFiles(dir)
  const wanted = new Set(matchGlobs(all, model.assets.include))
  for (const t of model.assets.templates) {
    const rel = cleanAssetPath(t.source)
    if (!all.includes(rel)) throw new GenerateError(`template source "${t.source}" does not exist under ${path.relative(process.cwd(), dir) || dir}`)
    wanted.add(rel)
  }
  return [...wanted].sort().map(rel => ({ rel, abs: path.join(dir, rel) }))
}

function assetsModule(model, assetFiles) {
  const embedded = model.assets.embed
    ? JSON.stringify(Object.fromEntries(assetFiles.map(f => [f.rel, fs.readFileSync(f.abs).toString('base64')])), null, 2)
    : 'null'
  return fs.readFileSync(path.join(TEMPLATES, 'assets.ts'), 'utf8')
    .replace("/*__EMBEDDED__*/ null", () => embedded)
    .replace("/*__NAMES__*/ []", () => JSON.stringify(assetFiles.map(f => f.rel)))
    .replace("/*__DEST__*/ 'assets'", () => J(model.assets.dest))
}

function configModule(model) {
  const format = model.config.format
  return fs.readFileSync(path.join(TEMPLATES, 'config.ts'), 'utf8')
    .replace('/*__CONFIG_IMPORTS__*/', () => format === 'yaml' ? "import { parse as parseYaml } from 'yaml'" : format === 'toml' ? "import { parse as parseToml } from 'smol-toml'" : '')
    .replace('/*__CONFIG_FORMATS__*/', () => format === 'yaml' ? "if (format === 'yaml') return parseYaml(text)" : format === 'toml' ? "if (format === 'toml') return parseToml(text)" : '')
}

function extrasModule(model) {
  const data = Object.fromEntries(model.data.map(d => [d.name, d]))
  return [
    '// Generated: gives every command handler its data and settings on ctx.',
    ...(model.data.length ? ["import { Store, dataDir } from './data.js'", "import type { DataDef } from './data.js'"] : []),
    ...(model.config ? ["import { loadConfig } from './config.js'", "import type { ConfigDef } from './config.js'"] : []),
    "import type { Handler } from './runtime.js'",
    '',
    `const BINARY = ${J(model.project.binary)}`,
    ...(model.data.length ? [`const DATA: Record<string, DataDef> = ${JSON.stringify(data, null, 2)}`] : []),
    ...(model.config ? [`const CONFIG: ConfigDef = ${JSON.stringify({ file: model.config.file, format: model.config.format, location: model.config.location, envPrefix: model.config.envPrefix, defaults: model.config.defaults, schema: model.config.schema, flagsOverride: model.config.flagsOverride }, null, 2)}`] : []),
    '',
    '/** ctx.data.<name> is opened the first time it is used. ctx.config is read the first time it is used. */',
    'export function withExtras(handler: Handler): Handler {',
    '  return ctx => {',
    ...(model.data.length ? [
      '    const opened: Record<string, Store> = {}',
      '    const data: Record<string, Store> = {}',
      '    for (const def of Object.values(DATA)) {',
      '      Object.defineProperty(data, def.name, { enumerable: true, get: () => (opened[def.name] ??= new Store(def, dataDir(BINARY, def.location))) })',
      '    }',
      '    ctx.data = data',
    ] : []),
    ...(model.config ? [
      '    let settings: Record<string, any> | undefined',
      "    Object.defineProperty(ctx, 'config', { enumerable: true, configurable: true, get: () => (settings ??= loadConfig(BINARY, CONFIG, ctx.flags)) })",
    ] : []),
    '    return handler(ctx)',
    '  }',
    '}',
    '',
  ].join('\n')
}

function tuiDefs(model) {
  const p = model.project
  const project = { binary: p.binary, name: p.name, version: p.version, altScreen: p.altScreen, minSize: p.minSize, color: p.color, unicode: p.unicode, title: p.title }
  const loop = model.loops[0] ?? null
  const view = loop ? model.views.find(v => v.lang === 'ts' && v.kind === 'loop' && v.name === loop.name) : null
  const keymaps = model.keymaps.map(k => ({ scope: k.scope, actions: k.actions, vim: k.vim, help: k.help }))
  const datas = Object.fromEntries(model.data.map(d => [d.name, d]))
  const screens = model.screens.map(s => ({
    name: s.name, title: s.title, layout: s.layout, size: s.size, panes: s.panes,
    ...(s.description ? { description: s.description } : {}),
    ...(s.footerHint ? { footerHint: s.footerHint } : {}),
  }))
  return [
    '// Generated from the terminal blocks of your tatemono.',
    "import type { DataDef } from '../data.js'",
    "import type { KeymapDef } from './keys.js'",
    "import { EMPTY_THEME } from './theme.js'",
    "import type { ThemeDef } from './theme.js'",
    "import type { LoopDef, ProjectDef, ScreenDef } from './types.js'",
    "import type { GameModule } from './game-core.js'",
    ...(view ? [`import * as loopModule from '../views/${view.name}.js'`] : []),
    '',
    `export const project: ProjectDef = ${JSON.stringify(project, null, 2)}`,
    '',
    `export const theme: ThemeDef = ${model.theme ? JSON.stringify(model.theme, null, 2) : 'EMPTY_THEME'}`,
    '',
    `export const keymaps: KeymapDef[] = ${JSON.stringify(keymaps, null, 2)}`,
    '',
    `export const datas: Record<string, DataDef> = ${JSON.stringify(datas, null, 2)}`,
    '',
    `export const screens: ScreenDef[] = ${JSON.stringify(screens, null, 2)}`,
    '',
    `export const loop: LoopDef | null = ${loop ? JSON.stringify(loop, null, 2) : 'null'}`,
    '',
    `export const game: GameModule | null = ${view ? 'loopModule' : 'null'}`,
    '',
  ].join('\n')
}

function promptDefs(model) {
  const used = new Set(model.commands.filter(c => c.prompt && !c.builtin).map(c => c.prompt))
  const defs = Object.fromEntries(model.prompts.filter(p => used.has(p.name)).map(p => [p.name, {
    name: p.name,
    result: p.result,
    steps: p.steps.map(({ id, prop, type, message, default: def, choices, required, validate, when }) => ({ id, prop, type, message, default: def, choices, required, validate, when })),
    fallback: p.fallback,
  }]))
  return [
    '// Generated from the prompt blocks of your tatemono.',
    "import type { PromptDef } from './prompts.js'",
    '',
    `export const prompts: Record<string, PromptDef> = ${JSON.stringify(defs, null, 2)}`,
    '',
  ].join('\n')
}

function readmeFor(model, runtime) {
  if (model.readme) return model.readme.trim() + '\n'
  const name = model.project.binary
  const rows = (hasCommands(model) ? model.commands : []).filter(c => !c.hidden && c.builtin !== 'completion')
    .map(c => `- \`${name} ${c.path.join(' ')}\`: ${c.description || 'no description'}`)
  return [
    `# ${model.project.name}`, '',
    model.project.description || '', '',
    '## Build', '', '```', 'npm install', 'npm run build', '```', '',
    '## Use', '', '```', `node dist/src/cli.js --help`, '```', '',
    ...(rows.length ? ['## Commands', '', ...rows, ''] : []),
    ...(model.project.license ? ['## License', '', model.project.license, ''] : []),
  ].join('\n')
}

function examplesTest(model) {
  const examples = []
  for (const c of hasCommands(model) ? model.commands : []) {
    for (const e of c.examples) {
      examples.push({ label: `${model.project.binary} ${e.cmd}`, args: splitArgs(e.cmd), expectExit: e.expectExit, expectStdout: e.expectStdout, expectStderr: e.expectStderr })
    }
  }
  return fs.readFileSync(path.join(TEMPLATES, 'examples.test.ts'), 'utf8')
    .replace("/*__BINARY__*/ ''", J(model.project.binary))
    .replace("/*__VERSION__*/ ''", J(model.project.version))
    .replace('/*__EXAMPLES__*/ []', JSON.stringify(examples, null, 2))
}

// Rebuilding deletes the old output, so refuse any folder that is not clearly ours to delete: it must
// be empty, or hold a project this generator wrote, and it must not be (or contain, or sit inside)
// the tatemono's own folder.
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
  const cli = path.join(out, 'src', 'cli.ts')
  const ours = fs.existsSync(path.join(out, 'package.json')) && fs.existsSync(cli) && /^#!.*\n\/\/ Generated/.test(fs.readFileSync(cli, 'utf8'))
  if (!ours) throw new GenerateError(`the output folder ${out} is not empty and was not made by this generator, so it was left alone. Choose an empty folder.`)
}

// Removes the previous output but keeps node_modules and the lock file, so a rebuild stays quick.
function clean(outDir) {
  if (!fs.existsSync(outDir)) return
  for (const entry of fs.readdirSync(outDir)) {
    if (entry === 'node_modules' || entry === 'package-lock.json') continue
    fs.rmSync(path.join(outDir, entry), { recursive: true, force: true })
  }
}

function write(outDir, rel, text, files) {
  const target = path.join(outDir, rel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
  files.push(rel)
}

// Returns { outDir, files, warnings, launch } or throws GenerateError.
export function generateTs(model, outDir) {
  const runtime = model.runtimes.ts
  if (!runtime) throw new GenerateError('this tatemono does not list ts in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupported(model)
  if (errors.length) throw new GenerateError(errors.join('\n'))

  const handlerFiles = new Map()
  // a mode: tui program has one action, the screens; its commands (already warned about) are left out
  for (const c of hasCommands(model) ? model.commands : []) {
    if (c.builtin) continue
    const handler = model.handlers.ts?.[c.name]
    if (!handler) {
      if (isGenerated(model, c)) continue
      throw new GenerateError(`command "${c.name}" has no @arkzen:term:handler:ts block`)
    }
    handlerFiles.set(c.name, handler)
  }
  const assetFiles = model.assets ? resolveAssets(model) : []

  assertSafeOutDir(outDir, model.sourceDir)
  clean(outDir)
  fs.mkdirSync(outDir, { recursive: true })
  const files = []

  write(outDir, 'package.json', packageJson(model, runtime, warnings), files)
  write(outDir, 'tsconfig.json', JSON.stringify(tsconfigFor(model), null, 2) + '\n', files)
  write(outDir, '.gitignore', 'node_modules/\ndist/\nrelease/\n', files)
  write(outDir, 'README.md', readmeFor(model, runtime), files)
  write(outDir, 'src/runtime.ts', fs.readFileSync(path.join(TEMPLATES, 'runtime.ts'), 'utf8'), files)
  write(outDir, 'src/cli.ts', buildCli(model, handlerFiles), files)
  for (const shell of completionShells(model)) write(outDir, `completions/${model.project.binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  if (hasCompletionCommand(model)) {
    const scripts = Object.fromEntries(shellsFor(model).map(s => [s, completionScript(model, s)]))
    write(outDir, 'src/completions.ts', `// Generated: the shell completion scripts, printed by the completion command.\nexport const completions: Record<string, string> = ${JSON.stringify(scripts, null, 2)}\n`, files)
  }
  if (model.export?.manPage) write(outDir, `man/${model.project.binary}.1`, buildManPage(model), files)
  if (model.data.length || model.loops.length) write(outDir, 'src/data.ts', fs.readFileSync(path.join(TEMPLATES, 'data.ts'), 'utf8'), files)
  if (model.config && hasCommands(model)) write(outDir, 'src/config.ts', configModule(model), files)
  if (usesExtras(model)) write(outDir, 'src/extras.ts', extrasModule(model), files)
  if (hasTui(model)) {
    for (const f of ['keys.ts', 'theme.ts', 'layout.ts', 'ui.ts', 'types.ts', 'panes.tsx', 'app.tsx', 'run.tsx', 'frame.ts', 'random.ts', 'game-core.ts', 'game.tsx']) {
      write(outDir, `src/tui/${f}`, fs.readFileSync(path.join(TEMPLATES, 'tui', f), 'utf8'), files)
    }
    write(outDir, 'src/tui/defs.ts', tuiDefs(model), files)
    for (const v of model.views.filter(v => v.lang === 'ts' && v.kind === 'loop')) write(outDir, `src/views/${v.name}.ts`, v.raw + '\n', files)
  }
  if (usesPrompts(model)) {
    write(outDir, 'src/prompts.ts', fs.readFileSync(path.join(TEMPLATES, 'prompts.ts'), 'utf8'), files)
    write(outDir, 'src/prompt-defs.ts', promptDefs(model), files)
  }
  if (model.commands.some(c => isGenerated(model, c))) write(outDir, 'src/scaffold.ts', fs.readFileSync(path.join(TEMPLATES, 'scaffold.ts'), 'utf8'), files)
  if (model.assets) {
    write(outDir, 'src/assets.ts', assetsModule(model, assetFiles), files)
    if (!model.assets.embed) {
      for (const f of assetFiles) {
        const target = path.join(outDir, model.assets.dest, f.rel)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.copyFileSync(f.abs, target)
        files.push(`${model.assets.dest}/${f.rel}`)
      }
    }
  }
  for (const handler of handlerFiles.values()) write(outDir, `src/commands/${handler.file}.ts`, handler.raw + '\n', files)
  for (const s of model.scripts.ts ?? []) write(outDir, `src/scripts/${s.name}.ts`, s.raw + '\n', files)
  for (const t of model.tests.ts ?? []) write(outDir, `tests/${t.name}.test.ts`, t.raw + '\n', files)
  write(outDir, 'tests/examples.test.ts', examplesTest(model), files)

  return {
    outDir, files, warnings,
    launch: { cmd: process.execPath, prefix: [path.join(outDir, 'dist', 'src', 'cli.js')] },
  }
}
