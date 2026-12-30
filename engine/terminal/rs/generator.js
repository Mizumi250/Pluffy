// Generates a standalone Rust command line program (clap) from a terminal model.
//
// The output depends on clap and the standard library only. Nothing in it refers to Pluffy (rule 1).
// Behavior and messages match the TypeScript and Python programs.
// Layout of the generated project:
//   Cargo.toml  .gitignore  README.md
//   src/main.rs       calls cli::main
//   src/lib.rs        the modules, so tests can use them
//   src/cli.rs        the clap wiring (generated)
//   src/runtime.rs    ctx, values, JSON, output helpers and errors (generated)
//   src/commands/     one module per term:handler:rs block, kept verbatim
//   src/scripts/      one module per term:script:rs block
//   tests/            term:test:rs blocks, plus examples.rs (generated from the command examples)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { splitArgs } from '../common/shell.js'
import { COMPLETION_EXTENSION, commandArgs, shellsFor } from '../ts/options.js'
import { completionScript } from '../common/completions.js'
import { buildManPage } from '../common/man.js'
import { GenerateError, checkTui } from '../ts/generator.js'
import { listFiles, matchGlobs, cleanAssetPath } from '../common/glob.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const TEMPLATES = path.join(HERE, 'templates')

// clap 4.5.50 and newer need clap_lex 1.x, which is written in Rust edition 2024 (Rust 1.85). Staying below
// that keeps the program building on every Rust from 1.74 on.
export const CLAP_REQUIREMENT = '>=4.5.0, <4.5.50'
export const CLAP_FEATURES = ['std', 'help', 'usage', 'error-context', 'suggestions', 'env']
export const REGEX_REQUIREMENT = '>=1.10, <1.12'
// Like clap, the newest releases of these need Rust 1.85. These ranges build on Rust 1.74 and newer.
export const CTRLC_REQUIREMENT = '>=3.4.0, <3.4.6'
// Every rpassword 7.x asks for any rtoolbox 0.0.x, and rtoolbox 0.0.7 needs Rust 1.85, so it cannot be held back. It is a
// Windows-only dependency (Unix hides a typed answer with stty), and cargo only fetches it when building for Windows.
export const RPASSWORD_REQUIREMENT = '7'
export const MIN_RUST = '1.74'
// The terminal UI. ratatui 0.26 and crossterm 0.27 are the releases that build on Rust 1.74; newer ones move to 1.85.
export const RATATUI_REQUIREMENT = '>=0.26.0, <0.27'
export const CROSSTERM_REQUIREMENT = '>=0.27.0, <0.28'
const hasTui = model => model.project.mode === 'tui' || model.project.mode === 'hybrid'
const hasCommandsMode = model => model.project.mode === 'cli' || model.project.mode === 'hybrid'
// A program that is only a terminal UI has no commands of its own, so the declared ones are left out.
const forMode = model => (hasCommandsMode(model) ? model : { ...model, commands: [], commandTree: [] })
// YAML and TOML settings files. Their newest releases, and the newest serde and indexmap under them, need Rust 1.85.
export const YAML_REQUIREMENT = '0.9'
export const TOML_REQUIREMENT = '>=0.8.0, <0.9'
export const SERDE_REQUIREMENT = '>=1.0.190, <1.0.220'
export const INDEXMAP_REQUIREMENT = '>=2.0, <2.10'

const RS_KEYWORDS = new Set(['as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern', 'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe', 'use', 'where', 'while', 'abstract', 'become', 'box', 'do', 'final', 'macro', 'override', 'priv', 'try', 'typeof', 'unsized', 'virtual', 'yield'])
const RESERVED_CRATES = new Set(['std', 'core', 'alloc', 'test', 'proc_macro', 'clap', 'regex', 'runtime', 'cli', 'commands', 'scripts', 'completions'])

// A Rust string literal. JSON escapes are almost Rust's, except \u0000 style ones.
export function rs(value) {
  let out = '"'
  for (const ch of String(value)) {
    const code = ch.codePointAt(0)
    if (ch === '"') out += '\\"'
    else if (ch === '\\') out += '\\\\'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (code < 0x20 || code === 0x7f) out += `\\u{${code.toString(16)}}`
    else out += ch
  }
  return out + '"'
}

// A raw string literal that can hold any text.
function rawString(text) {
  let hashes = 1
  for (const m of text.matchAll(/"(#*)/g)) hashes = Math.max(hashes, m[1].length + 1)
  const h = '#'.repeat(hashes)
  return `r${h}"${text}"${h}`
}

const snake = name => name.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^(\d)/, '_$1')

// "my-tool" -> "my_tool": the name the library crate is used by in tests.
export function crateNameFor(model) {
  let name = String(model.project.binary).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  if (!name || /^\d/.test(name)) name = `cli_${name}`
  if (RS_KEYWORDS.has(name) || RESERVED_CRATES.has(name)) name = `${name}_cli`
  return name
}

// The name cargo calls the package: lowercase letters, digits, - and _.
export function packageNameFor(model) {
  const raw = model.runtimes.rs?.packageName ?? model.project.binary
  let name = String(raw).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|[-_]+$/g, '')
  if (!name || !/^[a-z]/.test(name)) name = `cli-${name}`.replace(/-$/, '')
  return name
}

// The prompts commands use, and what they need at run time: ctrlc to leave cleanly on Ctrl+C, rpassword for a hidden
// answer, regex for a validate.regex rule.
const promptOf = (model, cmd) => (cmd.prompt && !cmd.builtin ? model.prompts.find(p => p.name === cmd.prompt) : null)
const usedPrompts = model => [...new Set(model.commands.map(c => promptOf(model, c)).filter(Boolean))]
export function runtimeCrates(model) {
  const prompts = usedPrompts(model)
  const steps = prompts.flatMap(p => p.steps)
  const format = model.config?.format
  return {
    ctrlc: prompts.length > 0,
    rpassword: steps.some(st => st.type === 'password'),
    regex: steps.some(st => st.validate?.regex != null) || model.data.some(d => d.fields.some(f => f.validate?.regex != null)),
    yaml: format === 'yaml',
    toml: format === 'toml',
    tui: hasTui(model),
  }
}

// A command that only asks questions and has no handler writes the asset templates (a scaffolder).
const isGenerated = (model, cmd) => !!cmd.prompt && !cmd.builtin && !model.handlers.rs?.[cmd.name] && (model.assets?.templates.length ?? 0) > 0

const hasHandlerFn = raw => /\bpub\s+fn\s+handler\s*[(<]/.test(raw)
const hasCompletionCommand = model => model.commands.some(c => c.builtin === 'completion')
const needsRegex = model => model.commands.some(c => c.examples.some(e => [e.expectStdout, e.expectStderr].some(x => x && x.length > 2 && x.startsWith('/') && x.endsWith('/'))))

// Returns { errors, warnings }. An error means the program would be missing something it declares, so nothing is generated.
export function checkSupportedRs(model) {
  const errors = [], warnings = []
  const runtime = model.runtimes.rs
  const later = what => errors.push(`${what} is not generated for rs yet. The rs runtime makes command line programs (mode: cli) with commands, arguments, flags, subcommands, prompts, built-ins and examples.`)
  if (hasTui(model)) {
    checkTui(model, errors, warnings)
    const loop = model.loops[0]
    if (loop) {
      const view = model.views.find(v => v.lang === 'rs' && v.kind === 'loop' && v.name === loop.name)
      if (!view) errors.push(`loop "${loop.name}" needs a @arkzen:term:view:rs:${loop.name} block with kind: loop.`)
      else {
        if (!/\bpub\s+(struct|enum|type)\s+State\b/.test(view.raw)) errors.push(`@arkzen:term:view:rs:${loop.name} must define the game's state: "pub struct State { ... }".`)
        const sigs = { init: /\bpub\s+fn\s+init\s*\(/, update: /\bpub\s+fn\s+update\s*\(/, draw: /\bpub\s+fn\s+draw\s*\(/ }
        for (const [fn, re] of Object.entries(sigs)) if (!re.test(view.raw)) errors.push(`@arkzen:term:view:rs:${loop.name} must define ${fn}(): "pub fn ${fn}(...)".`)
      }
    }
  } else if (model.views.some(v => v.lang === 'rs')) errors.push('term:view blocks are for games, which need mode: tui or mode: hybrid.')
  const generated = (hasCommandsMode(model) ? model.commands : []).filter(c => isGenerated(model, c))
  if (generated.length > 1) errors.push(`commands ${generated.map(c => `"${c.name}"`).join(' and ')} would both write the same templates. Give all but one of them a handler.`)
  for (const c of hasCommandsMode(model) ? model.commands : []) if (c.prompt && !c.builtin && !model.prompts.some(p => p.name === c.prompt)) errors.push(`command "${c.name}" uses prompt "${c.prompt}", which is not declared.`)
  if (model.assets) {
    if (!model.sourceDir) errors.push('term:assets needs the tatemono folder to find its files (build the model with sourceDir).')
    if (/(^|[\\/])\.\.([\\/]|$)|^[\\/]|^[A-Za-z]:/.test(model.assets.dest)) errors.push(`term:assets dest "${model.assets.dest}" must be a folder inside the project.`)
  }
  for (const d of model.data) {
    if (d.storage === 'sqlite') errors.push(`data "${d.name}" uses sqlite, which is not generated yet (use json or jsonl).`)
    if (d.softDelete && d.fields.some(f => f.name === 'deleted')) errors.push(`data "${d.name}" has soft_delete, so a field called "deleted" would collide with it.`)
    if (d.fields.some(f => f.display?.format)) warnings.push(`data "${d.name}": display.format is not generated yet and is ignored.`)
  }
  if (runtime && runtime.framework && !(hasTui(model) ? ['ratatui', 'clap'] : ['clap']).includes(runtime.framework)) errors.push(`rs framework "${runtime.framework}" is not supported. Use ${hasTui(model) ? 'ratatui' : 'clap'}.`)
  if (runtime && runtime.minVersion && !/^\d+(\.\d+){0,2}$/.test(runtime.minVersion)) errors.push(`rs min_version "${runtime.minVersion}" must be a Rust version like 1.74.`)
  const unused = []
  if (model.declared.theme && !hasTui(model)) unused.push('theme')
  if (model.declared.keymaps && !hasTui(model)) unused.push('keymaps')
  if (model.declared.screens && !hasTui(model)) unused.push('screens')
  if (model.declared.loops && !hasTui(model)) unused.push('loops')
  if (unused.length) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  for (const c of hasCommandsMode(model) ? model.commands : []) {
    if (c.builtin || isGenerated(model, c)) continue
    const handler = model.handlers.rs?.[c.name]
    if (!handler) errors.push(`command "${c.name}" has no @arkzen:term:handler:rs block`)
    else if (!hasHandlerFn(handler.raw)) errors.push(`@arkzen:term:handler:rs:${handler.file} must define "pub fn handler(ctx: &mut Ctx) -> Result<i32>".`)
  }
  for (const [name, dep] of Object.entries(runtime?.dependencies ?? {})) if (name === 'clap') warnings.push(`rs dependency "clap" is already declared by the generator (${CLAP_REQUIREMENT}); yours is ignored.`)
  return { errors, warnings }
}

// ── cli.rs ───────────────────────────────────────────────

const TYPE_OF = { string: 'Str', path: 'Str', text: 'Str', date: 'Str', choice: 'Str', int: 'Int', float: 'Float', bool: 'Bool', tags: 'Tags' }
const tyOf = type => TYPE_OF[type] ?? 'Str'
const valueName = name => name.toUpperCase().replace(/-/g, '_')
const defaultText = value => (value === true ? 'true' : value === false ? 'false' : String(value))

// The clap value parser for a type, or nothing when text is fine.
function parserCode(type, choices) {
  if (choices?.length) return `.value_parser(PossibleValuesParser::new([${choices.map(c => rs(c)).join(', ')}]))`
  if (type === 'int') return '.value_parser(parse_int)'
  if (type === 'float') return '.value_parser(parse_float)'
  if (type === 'bool') return '.value_parser(parse_bool)'
  return ''
}

function argumentCode(arg) {
  const parts = [`Arg::new(${rs(arg.name)})`, `.value_name(${rs(valueName(arg.name))})`]
  if (arg.description) parts.push(`.help(${rs(arg.description)})`)
  if (arg.variadic) parts.push(`.num_args(${arg.required ? '1..' : '0..'})`, '.action(ArgAction::Append)')
  if (arg.required) parts.push('.required(true)')
  if (arg.type === 'int' || arg.type === 'float') parts.push('.allow_negative_numbers(true)')
  const parser = parserCode(arg.type, arg.choices)
  if (parser) parts.push(parser)
  if (arg.type === 'tags') parts.push('.value_delimiter(\',\')')
  if (arg.default !== undefined && arg.default !== null) parts.push(`.default_value(${rs(defaultText(arg.default))})`)
  return parts.join('')
}

// A switch is one clap argument. One that is on by default also gets --no-<name>.
function flagCodes(flag) {
  const base = [`Arg::new(${rs(flag.name)})`, `.long(${rs(flag.name)})`]
  if (flag.short) base.push(`.short(${rs(flag.short).replace(/^"|"$/g, "'")})`)
  if (flag.type === 'bool') {
    base.push('.action(ArgAction::SetTrue)')
    if (flag.description) base.push(`.help(${rs(flag.description)})`)
    if (flag.env) base.push(`.env(${rs(flag.env)})`)
    const codes = [base.join('')]
    if (flag.default === true) {
      codes.push(`Arg::new(${rs(`no-${flag.name}`)}).long(${rs(`no-${flag.name}`)}).action(ArgAction::SetTrue).overrides_with(${rs(flag.name)}).help(${rs(`Turn off --${flag.name}`)})`)
    }
    return codes
  }
  base.push(`.value_name(${rs(valueName(flag.name))})`)
  if (flag.description) base.push(`.help(${rs(flag.description)})`)
  if (flag.repeatable || flag.type === 'tags') base.push('.action(ArgAction::Append)')
  if (flag.type === 'tags') base.push(".value_delimiter(',')")
  if (flag.required) base.push('.required(true)')
  const parser = parserCode(flag.type, flag.choices)
  if (parser) base.push(parser)
  if (flag.env) base.push(`.env(${rs(flag.env)})`)
  if (flag.default !== undefined && flag.default !== null) base.push(`.default_value(${rs(defaultText(flag.default))})`)
  return [base.join('')]
}

// The flags a prompt's fallback names, so each answer can also be given without a terminal.
// Returns { codes, specs } for clap and for the runtime table.
function promptFlags(cmd, prompt) {
  const taken = new Set([...cmd.flags.map(f => f.name), ...cmd.args.map(a => a.name), 'json', 'no-input'])
  const codes = []
  const specs = []
  for (const step of prompt.steps) {
    const fb = prompt.fallback[step.id]
    if (!fb?.flag) continue
    const name = fb.flag.replace(/^--/, '')
    if (taken.has(name)) continue
    taken.add(name)
    const env = fb.env ? `.env(${rs(fb.env)})` : ''
    const help = `.help(${rs(step.message)})`
    if (step.type === 'confirm') {
      codes.push(`Arg::new(${rs(name)}).long(${rs(name)}).action(ArgAction::SetTrue)${help}${env}`)
      codes.push(`Arg::new(${rs(`no-${name}`)}).long(${rs(`no-${name}`)}).action(ArgAction::SetTrue).overrides_with(${rs(name)}).help(${rs(`Turn off --${name}`)})`)
      specs.push(`FlagSpec { name: ${rs(name)}, ty: Ty::Bool, repeatable: false, negate: Some(${rs(`no-${name}`)}), tristate: true }`)
      continue
    }
    const ty = step.type === 'number' ? 'Float' : step.type === 'multiselect' ? 'Tags' : 'Str'
    const parser = step.type === 'number' ? parserCode('float') : step.type === 'select' && step.choices ? parserCode('choice', step.choices) : ''
    const tags = step.type === 'multiselect' ? ".action(ArgAction::Append).value_delimiter(',')" : ''
    codes.push(`Arg::new(${rs(name)}).long(${rs(name)}).value_name(${rs(valueName(name))})${tags}${parser}${help}${env}`)
    specs.push(`FlagSpec { name: ${rs(name)}, ty: Ty::${ty}, repeatable: false, negate: None, tristate: false }`)
  }
  codes.push(`Arg::new("no-input").long("no-input").action(ArgAction::SetTrue).help("Never ask questions: use flags, environment variables and defaults")`)
  specs.push('FlagSpec { name: "no-input", ty: Ty::Bool, repeatable: false, negate: None, tristate: false }')
  return { codes, specs }
}

function helpAfter(model, cmd) {
  const parts = []
  if (cmd.stdin) parts.push('Reads standard input.')
  const codes = Object.entries(cmd.exitCodes)
  if (codes.length) parts.push('Exit codes:\n' + codes.map(([code, meaning]) => `  ${code}  ${meaning}`).join('\n'))
  if (cmd.examples.length) parts.push('Examples:\n' + cmd.examples.map(e => `  $ ${model.project.binary} ${e.cmd}`).join('\n'))
  return parts.join('\n\n')
}

// "db.migrate" -> "db_migrate": a module name Rust can use. Two names that map to one get a number.
function moduleNames(names) {
  const used = new Set()
  const out = new Map()
  for (const name of names) {
    let base = snake(name).toLowerCase()
    if (RS_KEYWORDS.has(base) || base === 'mod') base = `${base}_`
    let candidate = base
    for (let i = 2; used.has(candidate); i++) candidate = `${base}_${i}`
    used.add(candidate)
    out.set(name, candidate)
  }
  return out
}

function buildCli(model, handlerModules) {
  const specs = []
  const wrappers = []
  const clap = cmd => {
    const isGroup = cmd.children.length > 0
    const args = commandArgs(model, cmd)
    const params = [
      ...args.map(argumentCode),
      ...cmd.flags.flatMap(flagCodes),
    ]
    if (cmd.output && !cmd.flags.some(f => f.name === 'json')) params.push('Arg::new("json").long("json").action(ArgAction::SetTrue).help("Print machine readable JSON")')
    const prompt = promptOf(model, cmd)
    const asked = prompt ? promptFlags(cmd, prompt) : { codes: [], specs: [] }
    const generated = isGenerated(model, cmd)
    if (generated) {
      asked.codes.push('Arg::new("force").long("force").action(ArgAction::SetTrue).help("Overwrite files that already exist")')
      asked.specs.push('FlagSpec { name: "force", ty: Ty::Bool, repeatable: false, negate: None, tristate: false }')
    }
    params.push(...asked.codes)
    const after = helpAfter(model, cmd)
    const chain = [
      `Command::new(${rs(cmd.leaf)})`,
      `.about(${rs(cmd.description + (cmd.deprecated ? ' (deprecated)' : ''))})`,
      ...cmd.aliases.map(a => `.visible_alias(${rs(a)})`),
      ...(cmd.hidden ? ['.hide(true)'] : []),
      ...(after ? [`.after_help(${rs(after)})`] : []),
      ...(isGroup ? ['.disable_help_subcommand(true)'] : []),
      ...params.map(p => `.arg(${p})`),
      ...cmd.children.map(child => `.subcommand(${clap(child)})`),
    ]
    let handler = 'None'
    if (cmd.builtin === 'version') handler = 'Some(builtin_version)'
    else if (cmd.builtin === 'completion') handler = 'Some(builtin_completion)'
    else if (cmd.builtin === 'help') handler = 'None'
    else if (generated) {
      const wrapper = `scaffolded_${snake(cmd.name).toLowerCase()}`
      const templates = model.assets.templates.map(t => `Template { source: ${rs(cleanAssetPath(t.source))}, target: ${rs(t.target)}, variables: &[${t.variables.map(v => rs(v)).join(', ')}] }`)
      wrappers.push(`fn ${wrapper}(ctx: &mut Ctx) -> Result<i32> {\n    ctx.answers = prompts::run_prompt(&prompt_defs::${snake(prompt.name).toLowerCase()}(), ctx)?;\n    scaffold::run(ctx, &[${templates.join(', ')}])\n}\n`)
      handler = `Some(${wrapper})`
    }
    else if (handlerModules.has(cmd.name)) {
      handler = `Some(commands::${handlerModules.get(cmd.name)}::handler)`
      if (prompt) {
        const wrapper = `prompted_${handlerModules.get(cmd.name)}`
        wrappers.push(`fn ${wrapper}(ctx: &mut Ctx) -> Result<i32> {\n    ctx.answers = prompts::run_prompt(&prompt_defs::${snake(prompt.name).toLowerCase()}(), ctx)?;\n    commands::${handlerModules.get(cmd.name)}::handler(ctx)\n}\n`)
        handler = `Some(${wrapper})`
      }
    }
    const deprecated = cmd.deprecated === null ? 'None' : `Some(${rs(cmd.deprecated === true ? '' : cmd.deprecated)})`
    const argSpecs = args.map(a => `ArgSpec { name: ${rs(a.name)}, ty: Ty::${tyOf(a.type)}, variadic: ${a.variadic} }`)
    const flagSpecs = [...cmd.flags.map(f => `FlagSpec { name: ${rs(f.name)}, ty: Ty::${tyOf(f.type)}, repeatable: ${f.repeatable}, negate: ${f.type === 'bool' && f.default === true ? `Some(${rs(`no-${f.name}`)})` : 'None'}, tristate: false }`), ...asked.specs]
    specs.push(`    CommandSpec { name: ${rs(cmd.name)}, args: &[${argSpecs.join(', ')}], flags: &[${flagSpecs.join(', ')}], output: ${cmd.output ? `Some(${rs(cmd.output)})` : 'None'}, deprecated: ${deprecated}, handler: ${handler} },`)
    return chain.join('\n        ')
  }
  const subcommands = model.commandTree.map(c => `        .subcommand(${clap(c)})`)
  const usesCommands = handlerModules.size > 0
  const completion = hasCompletionCommand(model)
  const code = [
    '// Generated from the terminal blocks of your tatemono. Edit the handlers in src/commands.',
    'use clap::builder::PossibleValuesParser;',
    'use clap::{Arg, ArgAction, Command};',
    '',
    ...(usesCommands ? ['use crate::commands;'] : []),
    ...(usedPrompts(model).length ? ['use crate::prompt_defs;', 'use crate::prompts;'] : []),
    ...(model.commands.some(c => isGenerated(model, c)) ? ['use crate::scaffold::{self, Template};'] : []),
    ...(completion ? ['use crate::completions;'] : []),
    'use crate::runtime::*;',
    '',
    `pub const BINARY: &str = ${rs(model.project.binary)};`,
    `pub const VERSION: &str = ${rs(model.project.version)};`,
    '',
    'static SPECS: &[CommandSpec] = &[',
    ...specs,
    '];',
    '',
    ...wrappers.flatMap(w => [w]),
    ...(model.commands.some(c => c.builtin === 'version') ? [
      'fn builtin_version(ctx: &mut Ctx) -> Result<i32> {',
      '    ctx.out.line(VERSION);',
      '    Ok(0)',
      '}',
      '',
    ] : []),
    ...(completion ? [
      'fn builtin_completion(ctx: &mut Ctx) -> Result<i32> {',
      '    match completions::script(&ctx.arg("shell").str()) {',
      '        Some(script) => {',
      '            ctx.out.write(script);',
      '            Ok(0)',
      '        }',
      '        None => Err("unknown shell".into()),',
      '    }',
      '}',
      '',
    ] : []),
    'pub fn build() -> Command {',
    `    Command::new(BINARY)`,
    `        .about(${rs(model.project.description)})`,
    '        .disable_version_flag(true)',
    '        .disable_help_subcommand(true)',
    '        .arg(Arg::new("version").short(\'V\').long("version").action(ArgAction::SetTrue).help("Print the version"))',
    ...(model.project.mode === 'hybrid' ? [`        .arg(Arg::new("tui").long(${rs(model.project.tuiFlag.replace(/^--/, ''))}).action(ArgAction::SetTrue).help("Open the terminal UI"))`] : []),
    ...subcommands,
    '}',
    '',
    'pub fn main() -> i32 {',
    ...(model.project.mode === 'tui' ? ['    let args: Vec<String> = std::env::args().skip(1).collect();', '    if args.is_empty() {', '        return crate::tui::run::run_tui();', '    }'] : []),
    ...(model.project.mode === 'hybrid' ? ['    let args: Vec<String> = std::env::args().skip(1).take_while(|a| a != "--").collect();', `    if args.iter().any(|a| a == ${rs(model.project.tuiFlag)}) {`, '        return crate::tui::run::run_tui();', '    }'
      , ...(!model.project.defaultCommand ? ['    if args.is_empty() {', '        return crate::tui::run::run_tui();', '    }'] : [])] : []),
    '    run(&App {',
    '        binary: BINARY,',
    '        version: VERSION,',
    '        build,',
    '        specs: SPECS,',
    `        default_command: ${model.project.defaultCommand ? `Some(${rs(model.project.defaultCommand)})` : 'None'},`,
    '    })',
    '}',
    '',
  ].join('\n')
  // the import is only there when a choice list uses it, so the program builds without a warning
  return /PossibleValuesParser::new\(/.test(code) ? code : code.replace('use clap::builder::PossibleValuesParser;\n', '')
}

// ── the rest of the project ──────────────────────────────

// Value::... code for a literal from a tatemono (a default, or the value a `when` waits for).
function valueCode(v) {
  if (v === undefined || v === null) return 'Value::None'
  if (typeof v === 'string') return `Value::Str(${rs(v)}.to_string())`
  if (typeof v === 'boolean') return `Value::Bool(${v})`
  if (typeof v === 'number') return Number.isInteger(v) ? `Value::Int(${v})` : `Value::Float(${v})`
  if (Array.isArray(v)) return `Value::List(vec![${v.map(valueCode).join(', ')}])`
  return 'Value::None'
}

const KIND = { text: 'Text', path: 'Path', password: 'Password', number: 'Number', confirm: 'Confirm', select: 'Select', multiselect: 'Multiselect', autocomplete: 'Autocomplete', editor: 'Editor' }
const optNum = n => (n === undefined || n === null ? 'None' : `Some(${Number.isInteger(n) ? `${n}.0` : n})`)

function promptDefsModule(model) {
  const fns = usedPrompts(model).map(prompt => {
    const steps = prompt.steps.map(st => {
      const rules = st.validate ?? {}
      const when = st.when ? Object.entries(st.when).map(([id, expected]) => `(${rs(id)}, ${valueCode(expected)})`).join(', ') : ''
      return `            Step { id: ${rs(st.id)}, kind: Kind::${KIND[st.type] ?? 'Text'}, message: ${rs(st.message)}, default: ${valueCode(st.default)}, choices: &[${(st.choices ?? []).map(c => rs(c)).join(', ')}], required: ${st.required === true}, min: ${optNum(rules.min)}, max: ${optNum(rules.max)}, length: ${rules.length == null ? 'None' : `Some(${rules.length})`}, regex: ${rules.regex == null ? 'None' : `Some(${rs(rules.regex)})`}, when: vec![${when}] },`
    })
    const fallback = Object.entries(prompt.fallback).map(([id, fb]) => `            Fallback { id: ${rs(id)}, flag: ${fb.flag ? `Some(${rs(fb.flag.replace(/^--/, ''))})` : 'None'}, env: ${fb.env ? `Some(${rs(fb.env)})` : 'None'} },`)
    return [`pub fn ${snake(prompt.name).toLowerCase()}() -> PromptDef {`, '    PromptDef {', '        steps: vec![', ...steps, '        ],', '        fallback: vec![', ...fallback, '        ],', '    }', '}', ''].join('\n')
  })
  return ['// Generated from the prompt blocks of your tatemono.', 'use crate::prompts::*;', 'use crate::runtime::*;', '', ...fns].join('\n')
}

// Json::... code for a literal from a tatemono (a seed record, a default, a setting).
function jsonCode(v) {
  if (v === undefined || v === null) return 'Json::Null'
  if (typeof v === 'string') return `Json::Str(${rs(v)}.to_string())`
  if (typeof v === 'boolean') return `Json::Bool(${v})`
  if (typeof v === 'number') return Number.isInteger(v) ? `Json::Int(${v})` : `Json::Float(${v})`
  if (Array.isArray(v)) return `Json::Array(vec![${v.map(jsonCode).join(', ')}])`
  return `Json::Object(vec![${Object.entries(v).map(([k, x]) => `(${rs(k)}.to_string(), ${jsonCode(x)})`).join(', ')}])`
}

const FIELD_TYPE = { string: 'String', text: 'Text', int: 'Int', float: 'Float', bool: 'Bool', date: 'Date', choice: 'Choice', tags: 'Tags' }
const LOCATION = { xdg: 'Xdg', home: 'Home', cwd: 'Cwd' }

function dataDefsModule(model) {
  const fns = model.data.map(d => {
    const fields = d.fields.map(f => {
      const v = f.validate ?? {}
      return `            Field { name: ${rs(f.name)}, ty: FieldType::${FIELD_TYPE[f.type] ?? 'String'}, required: ${f.required}, default: ${jsonCode(f.default)}, choices: &[${(f.choices ?? []).map(c => rs(c)).join(', ')}], searchable: ${f.searchable}, sortable: ${f.sortable}, label: ${f.display?.label ? `Some(${rs(f.display.label)})` : 'None'}, regex: ${v.regex == null ? 'None' : `Some(${rs(v.regex)})`}, min: ${optNum(v.min)}, max: ${optNum(v.max)}, length: ${v.length == null ? 'None' : `Some(${v.length})`} },`
    })
    return [
      `fn ${snake(d.name).toLowerCase()}() -> DataDef {`,
      '    DataDef {',
      `        name: ${rs(d.name)},`,
      `        storage: Storage::${d.storage === 'jsonl' ? 'Jsonl' : 'Json'},`,
      `        file: ${rs(d.file)},`,
      `        location: Location::${LOCATION[d.location] ?? 'Xdg'},`,
      '        fields: vec![', ...fields, '        ],',
      `        id: ${rs(d.id)},`,
      `        sort: ${d.sort ? `Some(${rs(d.sort)})` : 'None'},`,
      `        soft_delete: ${d.softDelete},`,
      `        seed: vec![${d.seed.map(jsonCode).join(', ')}],`,
      '    }', '}', '',
    ].join('\n')
  })
  const arms = model.data.map(d => `        ${rs(d.name)} => Some(${snake(d.name).toLowerCase()}()),`)
  return ['// Generated from the data blocks of your tatemono.', 'use crate::data::*;', 'use crate::runtime::*;', '', 'pub fn def(name: &str) -> Option<DataDef> {', '    match name {', ...arms, '        _ => None,', '    }', '}', '', ...fns].join('\n')
}

const opt = (v, f = x => x) => (v === undefined || v === null ? 'None' : `Some(${f(v)})`)
const float = n => (Number.isInteger(n) ? `${n}.0` : String(n))

// The definitions the terminal UI is drawn from: the project, theme, keymaps and screens.
function tuiDefs(model) {
  const p = model.project
  const game = model.loops[0] ?? null
  const roles = Object.entries(model.theme?.roles ?? {}).map(([name, raw]) => {
    const r = typeof raw === 'string' ? { color: raw } : raw ?? {}
    return `        (${rs(name)}, RoleDef { color: ${opt(r.color, rs)}, bold: ${r.bold === true}, dim: ${r.dim === true}, underline: ${r.underline === true}, inverse: ${r.inverse === true}, short: ${typeof raw === 'string'} }),`
  })
  const pairs = obj => Object.entries(obj ?? {}).map(([k, v]) => `(${rs(k)}, ${rs(String(v))})`).join(', ')
  const keymaps = model.keymaps.map(k => `        Keymap { scope: ${rs(k.scope)}, actions: vec![${Object.entries(k.actions).map(([a, keys]) => `(${rs(a)}, vec![${[].concat(keys).map(x => rs(String(x))).join(', ')}])`).join(', ')}], vim: ${k.vim} },`)
  const screens = model.screens.map(s => [
    '        Screen {',
    `            name: ${rs(s.name)}, title: ${rs(s.title)}, layout: ${rs(s.layout)}, size: vec![${(s.size ?? []).join(', ')}],`,
    `            description: ${opt(s.description, rs)}, footer_hint: ${opt(s.footerHint, rs)},`,
    '            panes: vec![',
    ...s.panes.map(q => `                Pane { widget: ${rs(q.widget)}, data: ${opt(q.data, rs)}, columns: vec![${(q.columns ?? []).map(c => rs(c)).join(', ')}], bind: ${opt(q.bind, rs)}, focus: ${opt(q.focus)}, keymap: ${opt(q.keymap, rs)}, refresh: ${opt(q.refresh, float)} },`),
    '            ],',
    '        },',
  ].join('\n'))
  return [
    '// Generated from the terminal blocks of your tatemono.',
    'use super::types::*;',
    ...(game ? ['use super::game_core::{GameSession, LoopDef};'] : ['use crate::data::DataDef;']),
    '',
    'pub fn project() -> Project {',
    '    Project {',
    `        binary: ${rs(p.binary)}, name: ${rs(p.name)}, version: ${rs(p.version)}, alt_screen: ${p.altScreen},`,
    `        min_size: ${p.minSize ? `Some((${p.minSize.width}, ${p.minSize.height}))` : 'None'}, color: ${rs(p.color)}, unicode: ${rs(p.unicode)}, title: ${opt(p.title, rs)},`,
    '    }',
    '}',
    '',
    'pub fn theme() -> Theme {',
    '    Theme {',
    `        palette: vec![${pairs(model.theme?.palette)}],`,
    '        roles: vec![', ...roles, '        ],',
    `        border: ${rs(model.theme?.border ?? 'rounded')},`,
    `        fallback: vec![${pairs(model.theme?.fallback)}],`,
    '    }',
    '}',
    '',
    'pub fn keymaps() -> Vec<Keymap> {', '    vec![', ...keymaps, '    ]', '}', '',
    ...(game ? gameDefs(model, game) : [
      'pub fn screens() -> Vec<Screen> {', '    vec![', ...screens, '    ]', '}', '',
      'pub fn datas() -> Vec<DataDef> {',
      `    [${model.data.map(d => rs(d.name)).join(', ')}].iter().filter_map(|n| crate::data_defs::def(n)).collect()`,
      '}', '',
    ]),
  ].join('\n')
}

// The loop block, and the function that makes the game's session from the terminal size.
function gameDefs(model, loop) {
  const view = moduleNames([loop.name]).get(loop.name)
  const seed = loop.seed === 'random' ? 'None' : `Some(${Number(BigInt.asUintN(32, BigInt(Math.trunc(Number(loop.seed))))) })`
  const size = loop.size ? `Some((${loop.size.width}, ${loop.size.height}))` : 'None'
  return [
    'pub static LOOP: LoopDef = LoopDef {',
    `    name: ${rs(loop.name)}, tick_rate: ${Number.isInteger(loop.tickRate) ? `${loop.tickRate}.0` : loop.tickRate}, render: ${rs(loop.render)}, size: ${size}, poll: ${loop.input === 'poll'},`,
    `    seed: ${seed}, pause_key: ${opt(loop.pauseKey, rs)}, save_file: ${opt(loop.saveFile, rs)}, fixed_timestep: ${loop.fixedTimestep},`,
    '};', '',
    `/// A new game, as big as the loop block says, or as the terminal less the border and the status lines.`,
    `pub fn session(size: (u16, u16)) -> GameSession<crate::views::${view}::State> {`,
    '    let p = project();',
    '    let (w, h) = match LOOP.size {',
    '        Some((w, h)) => (w as i32, h as i32),',
    '        None => (size.0 as i32 - 2, size.1 as i32 - 4),',
    '    };',
    `    GameSession::new(&LOOP, p.binary, &keymaps(), w, h, p.unicode == "ascii", crate::views::${view}::init, crate::views::${view}::update, crate::views::${view}::draw)`,
    '}', '',
  ]
}

function gameRun() {
  return [
    '// Generated support code: starts the game, or prints its first picture when there is no terminal.',
    'use std::io::{self, IsTerminal};',
    '',
    'use super::{defs, game};',
    '',
    '/// Plays the game.',
    'pub fn run_tui() -> i32 {',
    '    let size = crossterm::terminal::size().unwrap_or((80, 24));',
    '    let mut session = defs::session(size);',
    '    if !(io::stdout().is_terminal() && io::stdin().is_terminal()) {',
    '        let lines: Vec<String> = session.draw().lines().iter().map(|l| l.trim_end().to_string()).collect();',
    '        println!("{}", lines.join("\n"));',
    '        return 0;',
    '    }',
    '    match game::run(&mut session, &defs::project(), &defs::theme()) {',
    '        Ok(code) => code,',
    '        Err(e) => {',
    '            eprintln!("error: {}", e);',
    '            1',
    '        }',
    '    }',
    '}',
    '',
  ].join('\n')
}

function configDefModule(model) {
  const c = model.config
  const format = { json: 'Json', yaml: 'Yaml', toml: 'Toml' }[c.format] ?? 'Json'
  return [
    '// Generated from the config block of your tatemono.',
    'use crate::config::*;',
    'use crate::runtime::*;',
    '',
    'pub fn def() -> ConfigDef {',
    '    ConfigDef {',
    `        file: ${rs(c.file)},`,
    `        format: ConfigFormat::${format},`,
    `        location: ConfigLocation::${LOCATION[c.location] ?? 'Xdg'},`,
    `        env_prefix: ${c.envPrefix ? `Some(${rs(c.envPrefix)})` : 'None'},`,
    `        defaults: ${jsonCode(c.defaults ?? {})},`,
    `        schema: vec![${Object.entries(c.schema ?? {}).map(([k, t]) => `(${rs(k)}, ${rs(t)})`).join(', ')}],`,
    `        flags_override: ${c.flagsOverride === true},`,
    '    }',
    '}',
    '',
  ].join('\n')
}

// Keeps or drops the //#name ... //#end sections of a template.
function sections(text, keep) {
  return text.replace(/^[ \t]*\/\/#(\w+)\n([\s\S]*?)^[ \t]*\/\/#end\n/gm, (_m, name, body) => (keep[name] ? body : ''))
}

function cargoToml(model, runtime, crate) {
  const pkg = packageNameFor(model)
  const min = runtime.minVersion ?? MIN_RUST
  const extra = Object.entries(runtime.dependencies).filter(([n]) => !['clap', 'ctrlc', 'rpassword', 'regex', 'serde_yaml', 'toml', 'serde', 'indexmap'].includes(n))
  const extraDev = Object.entries(runtime.devDependencies).filter(([n]) => n !== 'regex')
  const need = runtimeCrates(model)
  const dep = ([name, version]) => `${name} = ${version === '*' ? '"*"' : rs(version)}`
  return [
    '[package]',
    `name = ${rs(pkg)}`,
    `version = ${rs(model.project.version)}`,
    'edition = "2021"',
    `rust-version = ${rs(min)}`,
    ...(model.project.description ? [`description = ${rs(model.project.description)}`] : []),
    ...(model.project.license ? [`license = ${rs(model.project.license)}`] : []),
    ...(model.project.homepage ? [`homepage = ${rs(model.project.homepage)}`] : []),
    ...(model.project.author ? [`authors = [${rs(model.project.author)}]`] : []),
    'readme = "README.md"',
    '',
    '[lib]',
    `name = ${rs(crate)}`,
    'path = "src/lib.rs"',
    '',
    '[[bin]]',
    `name = ${rs(model.project.binary)}`,
    'path = "src/main.rs"',
    '',
    '[dependencies]',
    `clap = { version = ${rs(CLAP_REQUIREMENT)}, default-features = false, features = [${CLAP_FEATURES.map(f => rs(f)).join(', ')}] }`,
    ...(need.ctrlc ? [`ctrlc = ${rs(CTRLC_REQUIREMENT)}`] : []),
    ...(need.regex ? [`regex = ${rs(REGEX_REQUIREMENT)}`] : []),
    ...(need.tui ? [`ratatui = { version = ${rs(RATATUI_REQUIREMENT)}, default-features = false, features = ["crossterm"] }`, `crossterm = ${rs(CROSSTERM_REQUIREMENT)}`] : []),
    ...(need.yaml ? [`serde_yaml = ${rs(YAML_REQUIREMENT)}`] : []),
    ...(need.toml ? [`toml = { version = ${rs(TOML_REQUIREMENT)}, features = ["preserve_order"] }`] : []),
    ...(need.yaml || need.toml ? [
      '# Held below the releases that need Rust 1.85, so the settings file reader builds on Rust 1.74 and newer.',
      `serde = ${rs(SERDE_REQUIREMENT)}`,
      `indexmap = ${rs(INDEXMAP_REQUIREMENT)}`,
    ] : []),
    ...extra.map(dep),
    '',
    ...(need.rpassword ? ["[target.'cfg(windows)'.dependencies]", '# Hides a typed answer on Windows. It needs Rust 1.85 or newer there; on other systems it is not built.', `rpassword = ${rs(RPASSWORD_REQUIREMENT)}`, ''] : []),
    '[dev-dependencies]',
    ...(needsRegex(model) && !need.regex ? [`regex = ${rs(REGEX_REQUIREMENT)}`] : []),
    ...extraDev.map(dep),
    '',
    '[profile.release]',
    'opt-level = "z"',
    'lto = true',
    'strip = true',
    '',
  ].join('\n')
}

function readmeFor(model, crate) {
  if (model.readme) return model.readme.replace(/^\/\*\s*@arkzen:term:readme\s*\n?/, '').replace(/\n?\/\*\s*@arkzen:term:readme:end\s*\*\/\s*$/, '').trim() + '\n'
  const b = model.project.binary
  return [
    `# ${model.project.name}`,
    '',
    model.project.description,
    '',
    '```',
    `cargo build --release     the program is target/release/${b}`,
    'cargo test                your tests and the generated example tests',
    '```',
    '',
    `Handlers are in \`src/commands\`. The library crate is \`${crate}\`.`,
    '',
    `clap is held below 4.5.50 so the program builds on Rust ${MIN_RUST} and newer.`,
    '',
  ].join('\n')
}

function examplesTest(model) {
  const rows = []
  for (const c of model.commands) {
    for (const e of c.examples) {
      rows.push(`    Example { label: ${rs(`${model.project.binary} ${e.cmd}`)}, args: &[${splitArgs(e.cmd).map(a => rs(a)).join(', ')}], expect_exit: ${e.expectExit}, expect_stdout: ${e.expectStdout === null ? 'None' : `Some(${rs(e.expectStdout)})`}, expect_stderr: ${e.expectStderr === null ? 'None' : `Some(${rs(e.expectStderr)})`} },`)
    }
  }
  let text = fs.readFileSync(path.join(TEMPLATES, 'examples_test.rs'), 'utf8')
    .replace('__EXE__', `CARGO_BIN_EXE_${model.project.binary}`)
    .replace('"__BINARY__"', rs(model.project.binary))
    .replace('"__ENVPREFIX__"', rs(model.project.binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')))
    .replace('"__VERSION__"', rs(model.project.version))
    .replace('__EXAMPLES__', rows.join('\n'))
  // without a regular expression in any example, the test needs no regex crate
  if (!needsRegex(model)) {
    text = text.replace(/\/\/\/ An expectation written as[\s\S]*?\n}\n/, '/// An expectation is a substring.\nfn matches(text: &str, expectation: &str) -> bool {\n    text.contains(expectation)\n}\n')
  }
  return text
}

function completionsModule(model) {
  const arms = shellsFor(model).map(s => `        ${rs(s)} => Some(${rawString(completionScript(model, s))}),`)
  return ['// Generated: the shell completion scripts, printed by the completion command.', 'pub fn script(shell: &str) -> Option<&\'static str> {', '    match shell {', ...arms, '        _ => None,', '    }', '}', ''].join('\n')
}

// The asset files this project carries: everything the include globs match, plus every template source.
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

// The files are copied into the project and compiled into the program with include_bytes!, so the program is one file.
function assetsModule(model, assetFiles) {
  const dest = model.assets.dest.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '')
  return [
    '// Generated: the files your program carries with it. They are compiled into the program.',
    '#![allow(dead_code)]',
    '',
    'use crate::runtime::*;',
    '',
    'static ASSETS: &[(&str, &[u8])] = &[',
    ...assetFiles.map(f => `    (${rs(f.rel)}, include_bytes!(${rs(`../${dest}/${f.rel}`)})),`),
    '];',
    '',
    '/// The names of all assets, relative to the assets folder.',
    'pub fn asset_names() -> Vec<&\'static str> {',
    '    ASSETS.iter().map(|(name, _)| *name).collect()',
    '}',
    '',
    '/// Reads an asset, for example `read_asset("templates/index.html")`.',
    'pub fn read_asset(name: &str) -> Result<&\'static [u8]> {',
    '    let clean = name.replace(\'\\\\\', "/");',
    '    let clean = clean.strip_prefix("./").unwrap_or(&clean);',
    '    match ASSETS.iter().find(|(known, _)| *known == clean) {',
    '        Some((_, bytes)) => Ok(*bytes),',
    '        None => Err(format!("no such asset: {}", clean).into()),',
    '    }',
    '}',
    '',
  ].join('\n')
}

function modFile(names) {
  return names.map(n => `pub mod ${n};`).join('\n') + (names.length ? '\n' : '')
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
  const cli = path.join(out, 'src', 'cli.rs')
  const ours = fs.existsSync(path.join(out, 'Cargo.toml')) && fs.existsSync(cli) && /^\/\/ Generated/.test(fs.readFileSync(cli, 'utf8'))
  if (!ours) throw new GenerateError(`the output folder ${out} is not empty and was not made by this generator, so it was left alone. Choose an empty folder.`)
}

// Removes the previous output but keeps the build folder and the lock file, so a rebuild stays quick.
function clean(outDir) {
  if (!fs.existsSync(outDir)) return
  for (const entry of fs.readdirSync(outDir)) {
    if (entry === 'target' || entry === 'Cargo.lock') continue
    fs.rmSync(path.join(outDir, entry), { recursive: true, force: true })
  }
}

function write(outDir, rel, text, files) {
  const target = path.join(outDir, rel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
  files.push(rel)
}

export const builtBinary = (outDir, binary) => path.join(outDir, 'target', 'debug', process.platform === 'win32' ? `${binary}.exe` : binary)

// What running and checking a built project needs, without generating it again (used by `verify`).
export function verifyContextRs(model, outDir) {
  return {
    outDir, files: [], warnings: [], crate: crateNameFor(model),
    declared: ['clap', ...Object.entries(runtimeCrates(model)).filter(([, on]) => on).flatMap(([name]) => (name === 'tui' ? ['ratatui', 'crossterm'] : name === 'yaml' ? ['serde_yaml', 'serde', 'indexmap'] : name === 'toml' ? ['toml', 'serde', 'indexmap'] : [name])), ...Object.keys(model.runtimes.rs?.dependencies ?? {}), ...Object.keys(model.runtimes.rs?.devDependencies ?? {}), ...(needsRegex(model) ? ['regex'] : [])],
    launch: { cmd: builtBinary(outDir, model.project.binary), prefix: [] },
  }
}

// Returns { outDir, files, warnings, launch, crate, declared } or throws GenerateError.
export function generateRs(rawModel, outDir) {
  const model = forMode(rawModel)
  const runtime = model.runtimes.rs
  if (!runtime) throw new GenerateError('this tatemono does not list rs in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupportedRs(model)
  if (errors.length) throw new GenerateError(errors.join('\n'))
  const crate = crateNameFor(model)

  const commandModules = moduleNames(model.commands.filter(c => !c.builtin && !isGenerated(model, c)).map(c => c.name))
  const handlerModules = new Map()
  for (const c of model.commands) if (!c.builtin && !isGenerated(model, c)) handlerModules.set(c.name, commandModules.get(c.name))
  const scriptModules = moduleNames((model.scripts.rs ?? []).map(s => s.name))
  const testModules = moduleNames((model.tests.rs ?? []).map(t => t.name))

  assertSafeOutDir(outDir, model.sourceDir)
  clean(outDir)
  fs.mkdirSync(outDir, { recursive: true })
  const files = []
  const hasCommands = handlerModules.size > 0

  write(outDir, 'Cargo.toml', cargoToml(model, runtime, crate), files)
  write(outDir, '.gitignore', 'target/\nrelease/\n', files)
  write(outDir, 'README.md', readmeFor(model, crate), files)
  write(outDir, 'src/main.rs', `fn main() {\n    std::process::exit(${crate}::cli::main());\n}\n`, files)
  write(outDir, 'src/lib.rs', [
    ...(hasCommands ? ['pub mod commands;'] : []),
    ...(hasCompletionCommand(model) ? ['pub mod completions;'] : []),
    'pub mod cli;',
    ...(model.assets ? ['pub mod assets;'] : []),
    ...(model.config ? ['pub mod config;', 'pub mod config_def;'] : []),
    ...(model.data.length ? ['pub mod data;', 'pub mod data_defs;'] : []),
    ...(hasTui(model) ? ['pub mod tui;'] : []),
    ...(model.loops.length ? ['pub mod views;'] : []),
    ...(usedPrompts(model).length ? ['pub mod prompt_defs;', 'pub mod prompts;'] : []),
    'pub mod runtime;',
    ...(model.commands.some(c => isGenerated(model, c)) ? ['pub mod scaffold;'] : []),
    'pub mod scripts;',
    '',
  ].join('\n'), files)
  write(outDir, 'src/runtime.rs', fs.readFileSync(path.join(TEMPLATES, 'runtime.rs'), 'utf8'), files)
  write(outDir, 'src/cli.rs', buildCli(model, handlerModules), files)
  {
    const need = runtimeCrates(model)
    if (model.data.length) {
      write(outDir, 'src/data.rs', sections(fs.readFileSync(path.join(TEMPLATES, 'data.rs'), 'utf8'), { regex: need.regex }), files)
      write(outDir, 'src/data_defs.rs', dataDefsModule(model), files)
    }
    if (model.config) {
      write(outDir, 'src/config.rs', sections(fs.readFileSync(path.join(TEMPLATES, 'config.rs'), 'utf8'), { yaml: need.yaml, toml: need.toml }), files)
      write(outDir, 'src/config_def.rs', configDefModule(model), files)
    }
  }
  if (model.assets) {
    const assetFiles = resolveAssets(model)
    write(outDir, 'src/assets.rs', assetsModule(model, assetFiles), files)
    for (const f of assetFiles) {
      const target = path.join(outDir, model.assets.dest, f.rel)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(f.abs, target)
      files.push(`${model.assets.dest.replace(/\\/g, '/')}/${f.rel}`)
    }
  }
  if (hasTui(model)) {
    const tui = f => write(outDir, `src/tui/${f}.rs`, fs.readFileSync(path.join(TEMPLATES, 'tui', `${f}.rs`), 'utf8'), files)
    if (model.loops.length) {
      for (const f of ['types', 'keys', 'theme', 'frame', 'rng', 'game_core', 'game']) tui(f)
      write(outDir, 'src/tui/run.rs', gameRun(), files)
      write(outDir, 'src/tui/defs.rs', tuiDefs(model), files)
      write(outDir, 'src/tui/mod.rs', ['pub mod defs;', 'pub mod frame;', 'pub mod game;', 'pub mod game_core;', 'pub mod keys;', 'pub mod rng;', 'pub mod run;', 'pub mod theme;', 'pub mod types;', ''].join('\n'), files)
      const gameViews = model.views.filter(v => v.lang === 'rs' && v.kind === 'loop')
      const viewModules = moduleNames(gameViews.map(v => v.name))
      for (const v of gameViews) write(outDir, `src/views/${viewModules.get(v.name)}.rs`, v.raw + '\n', files)
      write(outDir, 'src/views/mod.rs', modFile([...viewModules.values()]), files)
    } else {
      for (const f of ['types', 'keys', 'theme', 'panes', 'app', 'run']) tui(f)
      write(outDir, 'src/tui/defs.rs', tuiDefs(model), files)
      write(outDir, 'src/tui/mod.rs', ['pub mod app;', 'pub mod defs;', 'pub mod keys;', 'pub mod panes;', 'pub mod run;', 'pub mod theme;', 'pub mod types;', ''].join('\n'), files)
    }
  }
  if (model.commands.some(c => isGenerated(model, c))) write(outDir, 'src/scaffold.rs', fs.readFileSync(path.join(TEMPLATES, 'scaffold.rs'), 'utf8'), files)
  if (usedPrompts(model).length) {
    const need = runtimeCrates(model)
    write(outDir, 'src/prompts.rs', sections(fs.readFileSync(path.join(TEMPLATES, 'prompts.rs'), 'utf8'), { hidden: need.rpassword, regex: need.regex }), files)
    write(outDir, 'src/prompt_defs.rs', promptDefsModule(model), files)
  }
  if (hasCommands) write(outDir, 'src/commands/mod.rs', modFile([...handlerModules.values()]), files)
  write(outDir, 'src/scripts/mod.rs', modFile((model.scripts.rs ?? []).map(s => scriptModules.get(s.name))), files)
  if (hasCompletionCommand(model)) write(outDir, 'src/completions.rs', completionsModule(model), files)
  for (const shell of shellsFor(model)) {
    if (model.export?.completions?.length || hasCompletionCommand(model)) write(outDir, `completions/${model.project.binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  }
  if (model.export?.manPage && model.commands.length) write(outDir, `man/${model.project.binary}.1`, buildManPage(model), files)
  for (const [name, module] of handlerModules) {
    const handler = model.handlers.rs[name]
    write(outDir, `src/commands/${module}.rs`, `#![allow(unused_imports)]\nuse crate::runtime::*;\n${model.config ? 'use crate::config::CtxConfig as _;\n' : ''}${model.data.length ? 'use crate::data::CtxData as _;\n' : ''}\n${handler.raw}\n`, files)
  }
  for (const s of model.scripts.rs ?? []) write(outDir, `src/scripts/${scriptModules.get(s.name)}.rs`, s.raw + '\n', files)
  for (const t of model.tests.rs ?? []) write(outDir, `tests/${testModules.get(t.name).replace(/^test_/, '')}.rs`, t.raw + '\n', files)
  write(outDir, 'tests/examples.rs', examplesTest(model), files)

  return { ...verifyContextRs(model, outDir), files, warnings }
}
