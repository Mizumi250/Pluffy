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
import { GenerateError } from '../ts/generator.js'
import { venvPython } from './build.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const TEMPLATES = path.join(HERE, 'templates')

export const CLICK_REQUIREMENT = 'click>=8.2,<9'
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

function distributionName(model, runtime) {
  const raw = runtime.packageName ?? model.project.name
  return String(raw).toLowerCase().replace(/[^a-z0-9._]+/g, '-').replace(/^[-._]+|[-._]+$/g, '') || model.project.binary
}

const hasCompletionCommand = model => model.commands.some(c => c.builtin === 'completion')
const completionShells = model => (model.export?.completions.length ? model.export.completions : hasCompletionCommand(model) ? SHELLS : [])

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

// Returns { errors, warnings }. An error means the program would be missing something it declares, so nothing is generated.
export function checkSupportedPy(model) {
  const errors = [], warnings = []
  const runtime = model.runtimes.py
  if (model.project.mode !== 'cli') errors.push(`py generates command line programs only (mode: cli). Mode ${model.project.mode} needs a terminal UI, which is not generated for py yet.`)
  const unsupported = []
  if (model.prompts.length || model.commands.some(c => c.prompt && !c.builtin)) unsupported.push('prompts (term:prompt)')
  if (model.assets) unsupported.push('assets and scaffolder commands (term:assets)')
  if (model.data.length) unsupported.push('data (term:data)')
  if (model.config) unsupported.push('config (term:config)')
  if (unsupported.length) errors.push(`not generated for py yet: ${unsupported.join(', ')}. Remove them from the py build, or build this tatemono with ts.`)
  if (model.views.some(v => v.lang === 'py')) errors.push('term:view blocks need a terminal UI, which is not generated for py yet.')
  if (runtime && runtime.explicit && runtime.framework === 'typer') {
    warnings.push('py framework "typer": the program is generated with click, the library Typer is built on. Commands behave the same.')
  } else if (runtime && runtime.framework && !['typer', 'click'].includes(runtime.framework)) {
    errors.push(`py framework "${runtime.framework}" is not supported for a command line program. Use typer or click.`)
  }
  const d = model.declared
  const unused = []
  if (d.theme) unused.push('theme')
  if (d.keymaps) unused.push('keymaps')
  if (d.screens) unused.push('screens')
  if (d.loops) unused.push('loops')
  if (unused.length) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  for (const c of model.commands) {
    if (c.builtin) continue
    const handler = model.handlers.py?.[c.name]
    if (handler && !PY_HANDLER.test(handler.raw)) errors.push(`@arkzen:term:handler:py:${handler.file} must define handler(ctx): "def handler(ctx):".`)
  }
  return { errors, warnings }
}

// ── cli.py ───────────────────────────────────────────────

function argumentCode(arg) {
  const parts = [`[${S(arg.name)}]`]
  if (arg.choices) parts.push(`type=click.Choice(${lit(arg.choices)})`)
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
    if (flag.choices) parts.push(`type=click.Choice(${lit(flag.choices)})`)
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
    if (cmd.output && !cmd.flags.some(f => f.name === 'json')) params.push("click.Option(['--json'], is_flag=True, default=False, help='Print machine readable JSON')")
    const spec = { name: cmd.name, args: commandArgs(model, cmd).map(a => snake(a.name.toLowerCase())), output: cmd.output, deprecated: cmd.deprecated, group: isGroup }
    let callback
    if (cmd.builtin === 'help') callback = 'print_help'
    else if (cmd.builtin === 'version') callback = '_print_version_command'
    else if (cmd.builtin === 'completion') callback = '_print_completion'
    else {
      const handler = handlerFiles.get(cmd.name)
      const name = `handler_${imports.length}`
      imports.push(`from .commands.${handler.module} import handler as ${name}`)
      callback = `make_action(${lit(spec)}, ${name})`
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
    'from .runtime import BOOLEAN, INTEGER, NUMBER, Command, Group, make_action, print_help, run',
    ...(usesCompletion ? ['from .completions import COMPLETIONS'] : []),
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
    'root = Group(',
    '    name=BINARY,',
    `    help=${S(model.project.description)},`,
    ...(model.project.defaultCommand ? [`    default_command=${S(model.project.defaultCommand)},`] : []),
    '    context_settings={"help_option_names": ["-h", "--help"]},',
    '    params=[',
    "        click.Option(['-V', '--version'], is_flag=True, is_eager=True, expose_value=False, callback=_print_version, help='Print the version'),",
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
  const deps = [CLICK_REQUIREMENT, ...Object.entries(runtime.dependencies).map(([n, v]) => (v === '*' ? n : `${n}${/^[<>=!~]/.test(v) ? v : `==${v}`}`))]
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
    '[tool.pytest.ini_options]',
    'testpaths = ["tests"]',
    '',
  ].join('\n')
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
    '## Use', '', '```', `.venv/bin/${name} --help`, `.venv/bin/python -m ${pkg} --help`, '```', '',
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
    declared: [CLICK_REQUIREMENT, PYTEST_REQUIREMENT, ...Object.keys(runtime?.dependencies ?? {}), ...Object.keys(runtime?.devDependencies ?? {})],
    launch: { cmd: venvPython(outDir), prefix: ['-m', pkg] },
  }
}

// Returns { outDir, files, warnings, launch, package, declared } or throws GenerateError.
export function generatePy(model, outDir) {
  const runtime = model.runtimes.py
  if (!runtime) throw new GenerateError('this tatemono does not list py in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupportedPy(model)
  if (errors.length) throw new GenerateError(errors.join('\n'))
  const pkg = packageNameFor(model)

  const commandModules = moduleNames(model.commands.filter(c => !c.builtin).map(c => c.name))
  const handlerFiles = new Map()
  for (const c of model.commands) {
    if (c.builtin) continue
    const handler = model.handlers.py?.[c.name]
    if (!handler) throw new GenerateError(`command "${c.name}" has no @arkzen:term:handler:py block`)
    handlerFiles.set(c.name, { ...handler, module: commandModules.get(c.name) })
  }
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
  for (const shell of completionShells(model)) write(outDir, `completions/${model.project.binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  if (hasCompletionCommand(model)) {
    const scripts = Object.fromEntries(shellsFor(model).map(s => [s, completionScript(model, s)]))
    write(outDir, `${src}/completions.py`, `# Generated: the shell completion scripts, printed by the completion command.\nCOMPLETIONS = ${lit(scripts)}\n`, files)
  }
  if (model.export?.manPage) write(outDir, `man/${model.project.binary}.1`, buildManPage(model), files)
  for (const handler of handlerFiles.values()) write(outDir, `${src}/commands/${handler.module}.py`, handler.raw + '\n', files)
  for (const s of model.scripts.py ?? []) write(outDir, `${src}/scripts/${scriptModules.get(s.name)}.py`, s.raw + '\n', files)
  for (const t of model.tests.py ?? []) write(outDir, `tests/test_${testModules.get(t.name).replace(/^test_/, '')}.py`, t.raw + '\n', files)
  write(outDir, 'tests/test_examples.py', examplesTest(model, pkg), files)

  const context = verifyContextPy(model, outDir)
  return { ...context, files, warnings }
}
