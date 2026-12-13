// Generates a standalone Python command line program (Click) from a terminal model.
//
// The output depends on click and Python only. Nothing in it refers to Pluffy (rule 1). The plan names Typer;
// this generator writes Click, the library Typer is built on, because commands are generated from data and not
// from type hints. Behavior and messages match the TypeScript program.
// Layout of the generated project:
//   pyproject.toml  .gitignore  README.md
//   src/<package>/cli.py        the click wiring (generated)
//   src/<package>/runtime.py    ctx, value types, output helpers and errors (generated)
//   src/<package>/commands/     one module per term:handler:py block, body kept verbatim
//   src/<package>/scripts/      one module per term:script:py block
//   tests/                      term:test:py blocks, plus test_examples.py (generated from command examples)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { splitArgs } from '../common/shell.js'
import { COMPLETION_EXTENSION, SHELLS, commandArgs, shellsFor } from '../ts/options.js'
import { completionScript } from '../common/completions.js'
import { buildManPage } from '../common/man.js'
import { GenerateError, checkTui } from '../ts/generator.js'
import { listFiles, matchGlobs, cleanAssetPath } from '../common/glob.js'
import { venvPython } from './build.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const TEMPLATES = path.join(HERE, 'templates')

export const CLICK_REQUIREMENT = 'click>=8.2,<9'
export const TEXTUAL_REQUIREMENT = 'textual>=8,<9'
export const RICH_REQUIREMENT = 'rich>=13'
export const PYTEST_REQUIREMENT = 'pytest>=8'
const PYTHON_FLOOR = [3, 10]   // click 8.2 and newer need Python 3.10

const PY_KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield'])
const RESERVED_PACKAGES = new Set(['click', 'tests', 'test', 'src', 'runtime', 'pytest', 'setuptools', 'pip'])

const S = value => JSON.stringify(String(value))   // a JSON string is also a Python string literal

// A JSON value as Python source.
function lit(value) {
  if (value === null || value === undefined) return 'None'
  if (value === true) return 'True'
  if (value === false) return 'False'
  if (Array.isArray(value)) return `[${value.map(lit).join(', ')}]`
  if (typeof value === 'object') return `{${Object.entries(value).map(([k, v]) => `${S(k)}: ${lit(v)}`).join(', ')}}`
  if (typeof value === 'string') return S(value)
  return String(value)
}

const snake = name => name.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^(\d)/, '_$1')

// "my-tool" -> "my_tool": the importable name of the program's package.
export function packageNameFor(model) {
  let name = String(model.project.binary).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  if (!name || /^\d/.test(name)) name = `cli_${name}`
  if (PY_KEYWORDS.has(name) || RESERVED_PACKAGES.has(name)) name = `${name}_cli`
  return name
}

export function distributionName(model, runtime) {
  const raw = runtime.packageName ?? model.project.name
  return String(raw).toLowerCase().replace(/[^a-z0-9._]+/g, '-').replace(/^[-._]+|[-._]+$/g, '') || model.project.binary
}

const hasCompletionCommand = model => model.commands.some(c => c.builtin === 'completion')
const completionShells = model => (!model.commands.length ? [] : model.export?.completions.length ? model.export.completions : hasCompletionCommand(model) ? SHELLS : [])

function parseVersion(text) {
  const m = /^(\d+)(?:\.(\d+))?/.exec(String(text).trim())
  return m ? [Number(m[1]), Number(m[2] ?? 0)] : null
}

function requiresPython(runtime, warnings) {
  const floor = PYTHON_FLOOR
  const asked = runtime.minVersion ? parseVersion(runtime.minVersion) : null
  if (asked && (asked[0] < floor[0] || (asked[0] === floor[0] && asked[1] < floor[1]))) {
    warnings.push(`py min_version ${runtime.minVersion} is below what click needs, so requires-python was raised to ${floor.join('.')}.`)
    return floor.join('.')
  }
  return (asked ?? floor).join('.')
}

// ── what this generator can and cannot build yet ─────────

const PY_HANDLER = /^(?:async\s+def|def)\s+handler\s*\(|^handler\s*=/m

export const YAML_REQUIREMENT = 'pyyaml>=6'
export const TOML_REQUIREMENT = 'tomli>=2; python_version < "3.11"'

// A prompt command with no py handler is generated: it asks the questions and writes the project templates.
const isGenerated = (model, cmd) => !!cmd.prompt && !cmd.builtin && !model.handlers.py?.[cmd.name] && (model.assets?.templates.length ?? 0) > 0
// cli: commands only. tui: screens only. hybrid: both, the terminal UI opened with a flag.
const hasTui = model => model.project.mode === 'tui' || model.project.mode === 'hybrid'
const hasCommands = model => model.project.mode === 'cli' || model.project.mode === 'hybrid'
// A tui program has no commands, so everything built from commands sees none.
const forMode = model => (hasCommands(model) ? model : { ...model, commands: [], commandTree: [] })
const usesPrompts = model => model.commands.some(c => c.prompt && !c.builtin)
const usesExtras = model => model.commands.length > 0 && (model.data.length > 0 || !!model.config)

// Returns { errors, warnings }. An error means the program would be missing something it declares, so nothing is generated.
export function checkSupportedPy(model) {
  const errors = [], warnings = []
  const runtime = model.runtimes.py
  if (hasTui(model)) {
    checkTui(model, errors, warnings)
    const loop = model.loops[0]
    if (loop) {
      const view = model.views.find(v => v.lang === 'py' && v.kind === 'loop' && v.name === loop.name)
      if (!view) errors.push(`loop "${loop.name}" needs a @arkzen:term:view:py:${loop.name} block with kind: loop.`)
      else for (const fn of ['init', 'update', 'draw']) {
        if (!new RegExp(`^def\\s+${fn}\\s*\\(`, 'm').test(view.raw)) errors.push(`@arkzen:term:view:py:${loop.name} must define ${fn}(): "def ${fn}(...):".`)
      }
    }
  } else if (model.views.some(v => v.lang === 'py')) errors.push('term:view blocks are for games, which need mode: tui.')
  const generated = (hasCommands(model) ? model.commands : []).filter(c => isGenerated(model, c))
  if (generated.length > 1) errors.push(`commands ${generated.map(c => `"${c.name}"`).join(' and ')} would both write the same templates. Give all but one of them a handler.`)
  for (const c of hasCommands(model) ? model.commands : []) {
    if (c.prompt && !c.builtin && !model.prompts.some(p => p.name === c.prompt)) errors.push(`command "${c.name}" uses prompt "${c.prompt}", which is not declared.`)
  }
  if (model.assets) {
    if (!model.sourceDir) errors.push('term:assets needs the tatemono folder to find its files (build the model with sourceDir).')
    if (/(^|[\\/])\.\.([\\/]|$)|^[\\/]|^[A-Za-z]:/.test(model.assets.dest)) errors.push(`term:assets dest "${model.assets.dest}" must be a folder inside the project.`)
  }
  for (const d of model.data) {
    if (d.storage === 'sqlite') errors.push(`data "${d.name}" uses sqlite, which is not generated yet (use json or jsonl).`)
    if (d.softDelete && d.fields.some(f => f.name === 'deleted')) errors.push(`data "${d.name}" has soft_delete, so a field called "deleted" would collide with it.`)
  }
  const accepted = { cli: ['typer', 'click'], tui: ['textual'], hybrid: ['textual', 'typer', 'click'] }[model.project.mode]
  if (runtime && runtime.explicit && runtime.framework === 'typer' && hasCommands(model)) {
    warnings.push('py framework "typer": the commands are generated with click, the library Typer is built on. Commands behave the same.')
  } else if (runtime && runtime.framework && !accepted.includes(runtime.framework)) {
    errors.push(`py framework "${runtime.framework}" is not supported for mode ${model.project.mode}. Use ${accepted.join(' or ')}.`)
  }
  const d = model.declared
  const unused = []
  if (d.theme && !hasTui(model)) unused.push('theme')
  if (d.keymaps && !hasTui(model)) unused.push('keymaps')
  if (d.screens && !hasTui(model)) unused.push('screens')
  if (d.loops && !hasTui(model)) unused.push('loops')
  if (unused.length) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  for (const c of hasCommands(model) ? model.commands : []) {
    if (c.builtin) continue
    const handler = model.handlers.py?.[c.name]
    if (handler && !PY_HANDLER.test(handler.raw)) errors.push(`@arkzen:term:handler:py:${handler.file} must define handler(ctx): "def handler(ctx):".`)
  }
  return { errors, warnings }
}

// ── cli.py ───────────────────────────────────────────────

function argumentCode(arg) {
  const parts = [`[${S(arg.name)}]`]
  if (arg.choices) parts.push(`type=Choices(${lit(arg.choices)})`)
  else if (arg.type === 'int') parts.push('type=INTEGER')
  else if (arg.type === 'float') parts.push('type=NUMBER')
  else if (arg.type === 'bool') parts.push('type=BOOLEAN')
  if (arg.variadic) parts.push('nargs=-1')
  parts.push(`required=${lit(arg.required)}`)
  if (!arg.required && arg.default !== undefined) parts.push(`default=${lit(arg.default)}`)
  return `click.Argument(${parts.join(', ')})`
}

function optionCode(flag) {
  const short = flag.short ? [S(`-${flag.short}`)] : []
  const takesValue = flag.type !== 'bool'
  const parts = []
  if (!takesValue) {
    // A switch that was not given is False, never None. One that is on by default can be turned off with --no-<name>.
    const long = flag.default === true ? `--${flag.name}/--no-${flag.name}` : `--${flag.name}`
    parts.push(`[${[...short, S(long)].join(', ')}]`, 'is_flag=True', `default=${lit(flag.default === true)}`)
  } else {
    parts.push(`[${[...short, S(`--${flag.name}`)].join(', ')}]`)
    if (flag.choices) parts.push(`type=Choices(${lit(flag.choices)})`)
    else if (flag.type === 'int') parts.push('type=INTEGER')
    else if (flag.type === 'float') parts.push('type=NUMBER')
    if (flag.repeatable) {
      parts.push('multiple=True', `default=${lit(Array.isArray(flag.default) ? flag.default : flag.default === undefined ? [] : [flag.default])}`)
    } else if (flag.default !== undefined) {
      parts.push(`default=${lit(flag.default)}`, 'show_default=True')
    }
  }
  if (flag.env) parts.push(`envvar=${S(flag.env)}`, 'show_envvar=True')
  if (flag.required) parts.push('required=True')
  parts.push(`help=${S(flag.description)}`)
  return `click.Option(${parts.join(', ')})`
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
    const env = spec.env ? `, envvar=${S(spec.env)}, show_envvar=True` : ''
    if (step.type === 'confirm') {
      codes.push(`click.Option([${S(`--${name}/--no-${name}`)}], default=None, help=${S(step.message)}${env})`)
      continue
    }
    let type = ''
    if (step.type === 'number') type = ', type=NUMBER'
    else if (step.type === 'multiselect') type = ', type=COMMA_LIST'
    else if (step.type === 'select' && step.choices) type = `, type=Choices(${lit(step.choices)})`
    codes.push(`click.Option([${S(`--${name}`)}], default=None${type}, help=${S(step.message)}${env})`)
  }
  return codes
}

function helpAfter(model, cmd) {
  const parts = []
  if (cmd.stdin) parts.push('Reads standard input.')
  const codes = Object.entries(cmd.exitCodes)
  if (codes.length) parts.push('Exit codes:\n' + codes.map(([code, meaning]) => `  ${code}  ${meaning}`).join('\n'))
  if (cmd.examples.length) parts.push('Examples:\n' + cmd.examples.map(e => `  $ ${model.project.binary} ${e.cmd}`).join('\n'))
  return parts.length ? parts.join('\n\n') : ''
}

// "db.migrate" -> "db_migrate": a file name Python can import. Two names that map to one get a number.
function moduleNames(names) {
  const used = new Set()
  const out = new Map()
  for (const name of names) {
    let base = snake(name)
    if (PY_KEYWORDS.has(base)) base = `${base}_`
    let candidate = base
    for (let i = 2; used.has(candidate); i++) candidate = `${base}_${i}`
    used.add(candidate)
    out.set(name, candidate)
  }
  return out
}

function buildCli(model, handlerFiles, pkg, dist) {
  const lines = []
  const imports = []
  let counter = 0
  const emit = (cmd, parentVar) => {
    const v = `c${counter++}`
    const isGroup = cmd.children.length > 0
    const params = []
    for (const arg of commandArgs(model, cmd)) params.push(argumentCode(arg))
    for (const flag of cmd.flags) params.push(optionCode(flag))
    if (cmd.output && !cmd.flags.some(f => f.name === 'json')) params.push('click.Option(["--json"], is_flag=True, default=False, help="Print machine readable JSON")')
    const prompt = cmd.prompt && !cmd.builtin ? model.prompts.find(p => p.name === cmd.prompt) : null
    if (prompt) {
      params.push(...promptOptionCodes(cmd, prompt))
      params.push('click.Option(["--no-input"], is_flag=True, default=False, help="Never ask questions: use flags, environment variables and defaults")')
      if (isGenerated(model, cmd)) params.push('click.Option(["--force"], is_flag=True, default=False, help="Overwrite files that already exist")')
    }
    const spec = { name: cmd.name, args: commandArgs(model, cmd).map(a => snake(a.name.toLowerCase())), output: cmd.output, deprecated: cmd.deprecated, group: isGroup }
    let callback
    if (cmd.builtin === 'help') callback = 'print_help'
    else if (cmd.builtin === 'version') callback = '_print_version_command'
    else if (cmd.builtin === 'completion') callback = '_print_completion'
    else {
      const handler = handlerFiles.get(cmd.name)
      let expr
      if (handler) {
        expr = `handler_${imports.length}`
        imports.push(`from .commands.${handler.module} import handler as ${expr}`)
      } else {
        const templates = model.assets.templates.map(t => ({ source: cleanAssetPath(t.source), target: t.target, variables: t.variables }))
        expr = `scaffold_handler(PROMPTS[${S(prompt.name)}]["result"], ${lit(templates)})`
      }
      if (prompt) expr = `with_prompt(PROMPTS[${S(prompt.name)}], ${expr})`
      if (usesExtras(model)) expr = `with_extras(${expr})`
      callback = `make_action(${lit(spec)}, ${expr})`
    }
    const after = helpAfter(model, cmd)
    const fields = [
      `name=${S(cmd.leaf)}`,
      `help=${S(cmd.description + (cmd.deprecated ? ' (deprecated)' : ''))}`,
      ...(cmd.hidden ? ['hidden=True'] : []),
      ...(after ? [`epilog=${S(after)}`] : []),
      ...(params.length ? [`params=[\n        ${params.join(',\n        ')},\n    ]`] : []),
      ...(isGroup ? ['invoke_without_command=True'] : []),
      `callback=${callback}`,
    ]
    lines.push(`${v} = ${isGroup ? 'Group' : 'Command'}(\n    ${fields.join(',\n    ')},\n)`)
    for (const alias of cmd.aliases) lines.push(`${parentVar}.aliases[${S(alias)}] = ${S(cmd.leaf)}`)
    lines.push('')
    for (const child of cmd.children) emit(child, v)
    lines.push(`${parentVar}.add_command(${v})`, '')
  }
  for (const cmd of model.commandTree) emit(cmd, 'root')
  // a tui program opens its screens when run; a hybrid one does when run with nothing to do (and --tui always does)
  const opensTui = model.project.mode === 'tui' || (model.project.mode === 'hybrid' && !model.project.defaultCommand)

  const usesCompletion = hasCompletionCommand(model)
  const version = model.export && model.export.embedVersion === false
    ? [
        'def _installed_version() -> str:',
        '    from importlib.metadata import version',
        '',
        '    return version(DISTRIBUTION)',
        '',
        '',
        `DISTRIBUTION = ${S(dist)}`,
        'VERSION = _installed_version()',
      ]
    : [`VERSION = ${S(model.project.version)}`]
  return [
    `# Generated from the terminal blocks of your tatemono. Edit the handlers in src/${pkg}/commands.`,
    'from __future__ import annotations',
    '',
    'import sys',
    '',
    'import click',
    '',
    'from .runtime import BOOLEAN, COMMA_LIST, INTEGER, NUMBER, Choices, Command, Group, make_action, print_help, run',
    ...(usesCompletion ? ['from .completions import COMPLETIONS'] : []),
    ...(usesPrompts(model) ? ['from .prompt_defs import PROMPTS', 'from .prompts import with_prompt'] : []),
    ...(usesExtras(model) ? ['from .extras import with_extras'] : []),
    ...(model.commands.some(c => isGenerated(model, c)) ? ['from .scaffold import scaffold_handler'] : []),
    ...(hasTui(model) ? ['from .tui.run import run_tui'] : []),
    ...imports,
    '',
    ...version,
    `BINARY = ${S(model.project.binary)}`,
    '',
    '',
    'def _print_version(ctx: click.Context, param: click.Parameter, value: bool) -> None:',
    '    if value and not ctx.resilient_parsing:',
    '        click.echo(VERSION)',
    '        ctx.exit()',
    '',
    '',
    'def _print_version_command(**_params: object) -> None:',
    '    click.echo(VERSION)',
    '',
    ...(usesCompletion ? [
      '',
      'def _print_completion(**params: object) -> None:',
      '    sys.stdout.write(COMPLETIONS[str(params["shell"])])',
      '',
    ] : []),
    '',
    ...(hasTui(model) ? [
      '',
      'def _open_tui(**_params: object) -> None:',
      '    if click.get_current_context().invoked_subcommand is None:',
      '        code = run_tui()',
      '        if code:',
      '            raise click.exceptions.Exit(code)',
      '',
      ...(model.project.mode === 'hybrid' ? [
        '',
        'def _tui_flag(ctx: click.Context, param: click.Parameter, value: bool) -> None:',
        '    if value and not ctx.resilient_parsing:',
        '        ctx.exit(run_tui())',
        '',
      ] : []),
    ] : []),
    '',
    'root = Group(',
    '    name=BINARY,',
    `    help=${S(model.project.description)},`,
    ...(model.project.defaultCommand ? [`    default_command=${S(model.project.defaultCommand)},`] : []),
    ...(model.project.mode === 'hybrid' ? [`    root_flags=(${S(model.project.tuiFlag)},),`] : []),
    ...(opensTui ? ['    invoke_without_command=True,', '    callback=_open_tui,'] : []),
    '    context_settings={"help_option_names": ["-h", "--help"]},',
    '    params=[',
    '        click.Option(["-V", "--version"], is_flag=True, is_eager=True, expose_value=False, callback=_print_version, help="Print the version"),',
    ...(model.project.mode === 'hybrid' ? [`        click.Option([${S(model.project.tuiFlag)}], is_flag=True, is_eager=True, expose_value=False, callback=_tui_flag, help="Open the terminal UI"),`] : []),
    '    ],',
    ')',
    '',
    ...lines,
    '',
    'def main(argv: list[str] | None = None) -> int:',
    '    return run(root, argv, prog_name=BINARY)',
    '',
    '',
    'if __name__ == "__main__":',
    '    sys.exit(main())',
    '',
  ].join('\n')
}

// ── the rest of the project ──────────────────────────────

function pyproject(model, runtime, pkg, warnings) {
  const deps = [CLICK_REQUIREMENT, ...(hasTui(model) ? [TEXTUAL_REQUIREMENT, RICH_REQUIREMENT] : []), ...(model.config?.format === 'yaml' ? [YAML_REQUIREMENT] : model.config?.format === 'toml' ? [TOML_REQUIREMENT] : []), ...Object.entries(runtime.dependencies).map(([n, v]) => (v === '*' ? n : `${n}${/^[<>=!~]/.test(v) ? v : `==${v}`}`))]
  const dev = [PYTEST_REQUIREMENT, ...Object.entries(runtime.devDependencies).map(([n, v]) => (v === '*' ? n : `${n}${/^[<>=!~]/.test(v) ? v : `==${v}`}`))]
  const p = model.project
  const list = items => `[${items.map(S).join(', ')}]`
  return [
    '[build-system]',
    'requires = ["setuptools>=77"]',
    'build-backend = "setuptools.build_meta"',
    '',
    '[project]',
    `name = ${S(distributionName(model, runtime))}`,
    `version = ${S(p.version)}`,
    `description = ${S(p.description)}`,
    'readme = "README.md"',
    `requires-python = ${S(`>=${requiresPython(runtime, warnings)}`)}`,
    ...(p.license ? [`license = ${S(p.license)}`] : []),
    ...(p.author ? [`authors = [{ name = ${S(p.author)} }]`] : []),
    `dependencies = ${list(deps)}`,
    '',
    '[project.optional-dependencies]',
    `dev = ${list(dev)}`,
    '',
    ...(p.homepage ? ['[project.urls]', `Homepage = ${S(p.homepage)}`, ''] : []),
    '[project.scripts]',
    `${p.binary} = ${S(`${pkg}.cli:main`)}`,
    '',
    '[tool.setuptools.packages.find]',
    'where = ["src"]',
    '',
    ...(model.assets && !model.assets.embed ? ['[tool.setuptools.package-data]', `${pkg} = [${S(`${model.assets.dest}/**/*`)}]`, ''] : []),
    '[tool.pytest.ini_options]',
    'testpaths = ["tests"]',
    '',
  ].join('\n')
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
    ? lit(Object.fromEntries(assetFiles.map(f => [f.rel, fs.readFileSync(f.abs).toString('base64')])))
    : 'None'
  return fs.readFileSync(path.join(TEMPLATES, 'assets.py'), 'utf8')
    .replace('None  # __EMBEDDED__', () => embedded)
    .replace('[]  # __NAMES__', () => lit(assetFiles.map(f => f.rel)))
    .replace('"assets"  # __DEST__', () => S(model.assets.dest))
}

function configModule(model) {
  const format = model.config.format
  const imports = format === 'yaml' ? 'import yaml'
    : format === 'toml' ? 'if sys.version_info >= (3, 11):\n    import tomllib\nelse:\n    import tomli as tomllib'
      : ''
  const formats = format === 'yaml' ? '    if fmt == "yaml":\n        return yaml.safe_load(text)'
    : format === 'toml' ? '    if fmt == "toml":\n        return tomllib.loads(text)'
      : ''
  return fs.readFileSync(path.join(TEMPLATES, 'config.py'), 'utf8')
    .replace('# __CONFIG_IMPORTS__', () => imports)
    .replace('    # __CONFIG_FORMATS__', () => formats)
}

function extrasModule(model) {
  const data = Object.fromEntries(model.data.map(d => [d.name, d]))
  const config = model.config ? { file: model.config.file, format: model.config.format, location: model.config.location, envPrefix: model.config.envPrefix, defaults: model.config.defaults, schema: model.config.schema, flagsOverride: model.config.flagsOverride } : null
  return [
    '# Generated: gives every command handler its data and settings on ctx.',
    'from __future__ import annotations',
    '',
    'from typing import Any, Callable',
    '',
    ...(model.data.length ? ['from .data import Store, data_dir'] : []),
    ...(model.config ? ['from .config import load_config'] : []),
    'from .runtime import Ctx',
    '',
    `BINARY = ${S(model.project.binary)}`,
    ...(model.data.length ? [`DATA: dict[str, dict[str, Any]] = ${lit(data)}`] : []),
    ...(model.config ? [`CONFIG: dict[str, Any] = ${lit(config)}`] : []),
    '',
    ...(model.data.length ? [
      '',
      'class _Stores:',
      '    """ctx.data.<name> is opened the first time it is used."""',
      '',
      '    def __init__(self) -> None:',
      '        self._opened: dict[str, Store] = {}',
      '',
      '    def __getattr__(self, name: str) -> Store:',
      '        if name.startswith("_") or name not in DATA:',
      '            raise AttributeError(name)',
      '        if name not in self._opened:',
      '            self._opened[name] = Store(DATA[name], data_dir(BINARY, DATA[name]["location"]))',
      '        return self._opened[name]',
      '',
      '    def __getitem__(self, name: str) -> Store:',
      '        return getattr(self, name)',
      '',
    ] : []),
    '',
    'def with_extras(handler: Callable[[Ctx], Any]) -> Callable[[Ctx], Any]:',
    '    def wrapped(ctx: Ctx) -> Any:',
    ...(model.data.length ? ['        ctx.data = _Stores()'] : []),
    ...(model.config ? ['        ctx._config_loader = lambda: load_config(BINARY, CONFIG, ctx.flags.as_dict())'] : []),
    '        return handler(ctx)',
    '',
    '    return wrapped',
    '',
  ].join('\n')
}

function tuiDefs(model, viewModules) {
  const p = model.project
  const loop = model.loops[0] ?? null
  const view = loop ? model.views.find(v => v.lang === 'py' && v.kind === 'loop' && v.name === loop.name) : null
  const project = { binary: p.binary, name: p.name, version: p.version, altScreen: p.altScreen, minSize: p.minSize, color: p.color, unicode: p.unicode, title: p.title ?? null }
  const keymaps = model.keymaps.map(k => ({ scope: k.scope, actions: k.actions, vim: k.vim, help: k.help }))
  const datas = Object.fromEntries(model.data.map(d => [d.name, d]))
  const screens = model.screens.map(s => ({
    name: s.name, title: s.title, layout: s.layout, size: s.size, panes: s.panes,
    ...(s.description ? { description: s.description } : {}),
    ...(s.footerHint ? { footerHint: s.footerHint } : {}),
  }))
  return [
    '# Generated from the terminal blocks of your tatemono.',
    'from __future__ import annotations',
    '',
    'from typing import Any',
    '',
    ...(view ? [`from ..views import ${viewModules.get(view.name)} as game_module`] : []),
    ...(model.theme ? [] : ['from .theme import EMPTY_THEME', '']),
    `project: dict[str, Any] = ${lit(project)}`,
    '',
    `theme: dict[str, Any] = ${model.theme ? lit(model.theme) : 'EMPTY_THEME'}`,
    '',
    `keymaps: list[dict[str, Any]] = ${lit(keymaps)}`,
    '',
    `datas: dict[str, dict[str, Any]] = ${lit(datas)}`,
    '',
    `screens: list[dict[str, Any]] = ${lit(screens)}`,
    '',
    `loop: dict[str, Any] | None = ${loop ? lit(loop) : 'None'}`,
    '',
    `game: Any = ${view ? 'game_module' : 'None'}`,
    '',
  ].join('\n')
}

function promptDefs(model) {
  const used = new Set(model.commands.filter(c => c.prompt && !c.builtin).map(c => c.prompt))
  const defs = Object.fromEntries(model.prompts.filter(p => used.has(p.name)).map(p => [p.name, {
    name: p.name,
    result: p.result,
    steps: p.steps.map(({ id, type, message, default: def, choices, required, validate, when }) => ({ id, type, message, default: def, choices, required, validate, when })),
    fallback: p.fallback,
  }]))
  return `# Generated from the prompt blocks of your tatemono.\nfrom __future__ import annotations\n\nfrom typing import Any\n\nPROMPTS: dict[str, dict[str, Any]] = ${lit(defs)}\n`
}

function readmeFor(model, pkg) {
  if (model.readme) return model.readme.trim() + '\n'
  const name = model.project.binary
  const rows = model.commands.filter(c => !c.hidden && c.builtin !== 'completion')
    .map(c => `- \`${name} ${c.path.join(' ')}\`: ${c.description || 'no description'}`)
  return [
    `# ${model.project.name}`, '',
    model.project.description || '', '',
    '## Build', '', '```', 'python -m venv .venv', '.venv/bin/pip install -e ".[dev]"', '```', '',
    '## Use', '', '```', `.venv/bin/${name} --help`, `.venv/bin/python -m ${pkg} --help`, ...(model.project.mode === 'tui' ? [`.venv/bin/${name}    # opens the terminal UI`] : model.project.mode === 'hybrid' ? [`.venv/bin/${name} ${model.project.tuiFlag}    # opens the terminal UI`] : []), '```', '',
    ...(rows.length ? ['## Commands', '', ...rows, ''] : []),
    ...(model.project.license ? ['## License', '', model.project.license, ''] : []),
  ].join('\n')
}

function examplesTest(model, pkg) {
  const examples = []
  for (const c of model.commands) {
    for (const e of c.examples) {
      examples.push({ label: `${model.project.binary} ${e.cmd}`, args: splitArgs(e.cmd), expectExit: e.expectExit, expectStdout: e.expectStdout, expectStderr: e.expectStderr })
    }
  }
  return fs.readFileSync(path.join(TEMPLATES, 'examples_test.py'), 'utf8')
    .replace('"__BINARY__"', S(model.project.binary))
    .replace('"__PACKAGE__"', S(pkg))
    .replace('"__VERSION__"', S(model.project.version))
    .replace('__EXAMPLES__', S(JSON.stringify(examples)))
}

// Rebuilding deletes the old output, so refuse any folder that is not clearly ours to delete.
function assertSafeOutDir(outDir, sourceDir, pkg) {
  const out = path.resolve(outDir)
  if (sourceDir) {
    const src = path.resolve(sourceDir)
    const rel = path.relative(src, out)
    const inside = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
    const contains = !path.relative(out, src).startsWith('..') && !path.isAbsolute(path.relative(out, src))
    if (inside || contains) throw new GenerateError(`the output folder ${out} overlaps the tatemono folder ${src}. Choose another --out.`)
  }
  if (!fs.existsSync(out) || fs.readdirSync(out).length === 0) return
  const cli = path.join(out, 'src', pkg, 'cli.py')
  const ours = fs.existsSync(path.join(out, 'pyproject.toml')) && fs.existsSync(cli) && /^# Generated/.test(fs.readFileSync(cli, 'utf8'))
  if (!ours) throw new GenerateError(`the output folder ${out} is not empty and was not made by this generator, so it was left alone. Choose an empty folder.`)
}

// Removes the previous output but keeps the virtual environment, so a rebuild stays quick.
function clean(outDir) {
  if (!fs.existsSync(outDir)) return
  for (const entry of fs.readdirSync(outDir)) {
    if (entry === '.venv') continue
    fs.rmSync(path.join(outDir, entry), { recursive: true, force: true })
  }
}

function write(outDir, rel, text, files) {
  const target = path.join(outDir, rel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
  files.push(rel)
}

// What running and checking a built project needs, without generating it again (used by `verify`).
export function verifyContextPy(model, outDir) {
  const runtime = model.runtimes.py
  const pkg = packageNameFor(model)
  return {
    outDir, files: [], warnings: [], package: pkg,
    declared: [CLICK_REQUIREMENT, PYTEST_REQUIREMENT, ...(hasTui(model) ? [TEXTUAL_REQUIREMENT, RICH_REQUIREMENT] : []), ...(model.config?.format === 'yaml' ? [YAML_REQUIREMENT] : model.config?.format === 'toml' ? [TOML_REQUIREMENT] : []), ...Object.keys(runtime?.dependencies ?? {}), ...Object.keys(runtime?.devDependencies ?? {})],
    launch: { cmd: venvPython(outDir), prefix: ['-m', pkg] },
  }
}

// Returns { outDir, files, warnings, launch, package, declared } or throws GenerateError.
export function generatePy(rawModel, outDir) {
  const runtime = rawModel.runtimes.py
  if (!runtime) throw new GenerateError('this tatemono does not list py in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupportedPy(rawModel)
  if (errors.length) throw new GenerateError(errors.join('\n'))
  const model = forMode(rawModel)
  const pkg = packageNameFor(model)

  const commandModules = moduleNames(model.commands.filter(c => !c.builtin).map(c => c.name))
  const handlerFiles = new Map()
  for (const c of model.commands) {
    if (c.builtin) continue
    const handler = model.handlers.py?.[c.name]
    if (!handler) {
      if (isGenerated(model, c)) continue
      throw new GenerateError(`command "${c.name}" has no @arkzen:term:handler:py block`)
    }
    handlerFiles.set(c.name, { ...handler, module: commandModules.get(c.name) })
  }
  const assetFiles = model.assets ? resolveAssets(model) : []
  const scriptModules = moduleNames((model.scripts.py ?? []).map(s => s.name))
  const testModules = moduleNames((model.tests.py ?? []).map(t => t.name))

  assertSafeOutDir(outDir, model.sourceDir, pkg)
  clean(outDir)
  fs.mkdirSync(outDir, { recursive: true })
  const files = []
  const src = `src/${pkg}`

  write(outDir, 'pyproject.toml', pyproject(model, runtime, pkg, warnings), files)
  write(outDir, '.gitignore', '.venv/\n__pycache__/\n*.egg-info/\nbuild/\ndist/\nrelease/\n.pytest_cache/\n', files)
  write(outDir, 'README.md', readmeFor(model, pkg), files)
  write(outDir, `${src}/__init__.py`, `"""${model.project.description || model.project.name}"""\n`, files)
  write(outDir, `${src}/__main__.py`, `import sys\n\nfrom .cli import main\n\nsys.exit(main())\n`, files)
  write(outDir, `${src}/runtime.py`, fs.readFileSync(path.join(TEMPLATES, 'runtime.py'), 'utf8'), files)
  write(outDir, `${src}/cli.py`, buildCli(model, handlerFiles, pkg, distributionName(model, runtime)), files)
  write(outDir, `${src}/commands/__init__.py`, '', files)
  write(outDir, `${src}/scripts/__init__.py`, '', files)
  if (hasTui(model)) {
    const tui = path.join(TEMPLATES, 'tui')
    write(outDir, `${src}/tui/__init__.py`, '', files)
    const loopViews = model.views.filter(v => v.lang === 'py' && v.kind === 'loop')
    const viewModules = moduleNames(loopViews.map(v => v.name))
    for (const f of ['keys', 'theme', 'panes', 'app', 'run', 'frame', 'rng', 'game_core', 'game']) write(outDir, `${src}/tui/${f}.py`, fs.readFileSync(path.join(tui, `${f}.py`), 'utf8'), files)
    write(outDir, `${src}/tui/defs.py`, tuiDefs(model, viewModules), files)
    write(outDir, `${src}/views/__init__.py`, '', files)
    for (const v of loopViews) write(outDir, `${src}/views/${viewModules.get(v.name)}.py`, v.raw + '\n', files)
  }
  for (const shell of completionShells(model)) write(outDir, `completions/${model.project.binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  if (hasCompletionCommand(model)) {
    const scripts = Object.fromEntries(shellsFor(model).map(s => [s, completionScript(model, s)]))
    write(outDir, `${src}/completions.py`, `# Generated: the shell completion scripts, printed by the completion command.\nCOMPLETIONS = ${lit(scripts)}\n`, files)
  }
  if (model.export?.manPage && model.commands.length) write(outDir, `man/${model.project.binary}.1`, buildManPage(model), files)
  if (model.data.length || hasTui(model)) write(outDir, `${src}/data.py`, fs.readFileSync(path.join(TEMPLATES, 'data.py'), 'utf8'), files)
  if (model.config && model.commands.length) write(outDir, `${src}/config.py`, configModule(model), files)
  if (usesExtras(model)) write(outDir, `${src}/extras.py`, extrasModule(model), files)
  if (usesPrompts(model)) {
    write(outDir, `${src}/prompts.py`, fs.readFileSync(path.join(TEMPLATES, 'prompts.py'), 'utf8'), files)
    write(outDir, `${src}/prompt_defs.py`, promptDefs(model), files)
  }
  if (model.commands.some(c => isGenerated(model, c))) write(outDir, `${src}/scaffold.py`, fs.readFileSync(path.join(TEMPLATES, 'scaffold.py'), 'utf8'), files)
  if (model.assets) {
    write(outDir, `${src}/assets.py`, assetsModule(model, assetFiles), files)
    if (!model.assets.embed) {
      for (const f of assetFiles) {
        const target = path.join(outDir, src, model.assets.dest, f.rel)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.copyFileSync(f.abs, target)
        files.push(`${src}/${model.assets.dest}/${f.rel}`)
      }
    }
  }
  for (const handler of handlerFiles.values()) write(outDir, `${src}/commands/${handler.module}.py`, handler.raw + '\n', files)
  for (const s of model.scripts.py ?? []) write(outDir, `${src}/scripts/${scriptModules.get(s.name)}.py`, s.raw + '\n', files)
  for (const t of model.tests.py ?? []) write(outDir, `tests/test_${testModules.get(t.name).replace(/^test_/, '')}.py`, t.raw + '\n', files)
  write(outDir, 'tests/test_examples.py', examplesTest(model, pkg), files)

  const context = verifyContextPy(model, outDir)
  return { ...context, files, warnings }
}
