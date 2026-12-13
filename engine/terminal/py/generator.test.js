import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generatePy, checkSupportedPy, packageNameFor } from './generator.js'
import { GenerateError } from '../ts/generator.js'
import { checkPyImports, importedModules } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-py-'))
let n = 0
const dir = () => path.join(tmp, `p${n++}`)

async function modelOf(name) {
  const read = await readTatemono(name)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
}

async function modelFromSource(source) {
  const d = dir()
  fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(d, 'core.tsx'), source)
  const read = await readTatemono(d)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: d })
}

const META = '/* @arkzen:meta\nname: t\nversion: 1.0.0\ndescription: t\nauth: false\n*/\n'
const PROJECT = (extra = '') => `/* @arkzen:term:project\nname: tool\nbinary: my-tool\nmode: cli\nruntimes: [py]\n${extra}*/\n`
const CMD = '/* @arkzen:term:command:run\ndescription: Run\n*/\n'
const HANDLER = '/* @arkzen:term:handler:py:run */\ndef handler(ctx):\n    ctx.out.line("hi")\n/* @arkzen:term:handler:py:run:end */\n'
const MINIMAL = META + PROJECT() + CMD + HANDLER

test('the py fixture generates the project layout and nothing refers to Pluffy', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-features'), out)
  for (const f of ['pyproject.toml', 'README.md', '.gitignore', 'src/pyfeatures/cli.py', 'src/pyfeatures/runtime.py', 'src/pyfeatures/__main__.py', 'src/pyfeatures/commands/greet.py', 'src/pyfeatures/commands/db_migrate.py', 'src/pyfeatures/scripts/text.py', 'tests/test_examples.py', 'tests/test_text.py']) {
    assert.ok(result.files.includes(f), `missing ${f}`)
  }
  for (const f of result.files) assert.doesNotMatch(fs.readFileSync(path.join(out, f), 'utf8'), /arkzen|pluffy/i, f)
  assert.deepEqual(checkPyImports(out, { packageName: result.package, declared: result.declared }), [])
})

test('cli.py wires every command, alias, flag and default the way the model says', async () => {
  const out = dir()
  generatePy(await modelOf('term-py-features'), out)
  const cli = fs.readFileSync(path.join(out, 'src/pyfeatures/cli.py'), 'utf8')
  assert.match(cli, /^# Generated from the terminal blocks/)
  assert.match(cli, /default_command="status"/)
  assert.match(cli, /aliases\["m"\] = "migrate"/)
  assert.match(cli, /\["--color\/--no-color"\], is_flag=True, default=True/)   // a switch that is on by default can be turned off
  assert.match(cli, /\["-s", "--shout"\], is_flag=True, default=False/)         // a switch that was not given is False
  assert.match(cli, /multiple=True, default=\[\]/)                               // a repeatable flag is a list
  assert.match(cli, /envvar="GREET_STYLE"/)
  assert.match(cli, /hidden=True/)
  assert.match(cli, /"deprecated": "use status instead"/)
  assert.match(cli, /type=Choices\(\["staging", "prod"\]\), required=True/)
  assert.match(cli, /nargs=-1, required=True/)
})

test('handler bodies are kept verbatim and dotted names become importable modules', async () => {
  const out = dir()
  generatePy(await modelOf('term-py-features'), out)
  assert.match(fs.readFileSync(path.join(out, 'src/pyfeatures/commands/greet.py'), 'utf8'), /from \.\.scripts\.text import shout/)
  assert.ok(fs.existsSync(path.join(out, 'src/pyfeatures/commands/db_seed_run.py')))
})

test('pyproject.toml declares click, the dev tools, the script and the python floor', async () => {
  const out = dir()
  generatePy(await modelOf('term-py-features'), out)
  const toml = fs.readFileSync(path.join(out, 'pyproject.toml'), 'utf8')
  assert.match(toml, /name = "pyfeatures"/)
  assert.match(toml, /dependencies = \["click>=8\.2,<9"\]/)
  assert.match(toml, /dev = \["pytest>=8"\]/)
  assert.match(toml, /pyfeatures = "pyfeatures\.cli:main"/)
  assert.match(toml, /requires-python = ">=3\.10"/)
  assert.match(toml, /license = "MIT"/)
})

test('a min_version below what click needs is raised, with a warning', async () => {
  const model = await modelFromSource(META + PROJECT() + '/* @arkzen:term:runtime:py\nmin_version: "3.8"\n*/\n' + CMD + HANDLER)
  const result = generatePy(model, dir())
  assert.ok(result.warnings.some(w => /raised to 3\.10/.test(w)))
})

test('the examples test carries every example and the completion and man files are written', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-features'), out)
  const test = fs.readFileSync(path.join(out, 'tests/test_examples.py'), 'utf8')
  assert.match(test, /pyfeatures greet -n 2 --tag a --tag b Ada/)
  assert.doesNotMatch(test, /__EXAMPLES__|__BINARY__|__PACKAGE__|__VERSION__/)
  assert.ok(result.files.includes('completions/pyfeatures.bash'))
})

test('the package name is an importable identifier', () => {
  const name = binary => packageNameFor({ project: { binary } })
  assert.equal(name('my-tool'), 'my_tool')
  assert.equal(name('3d'), 'cli_3d')
  assert.equal(name('click'), 'click_cli')
  assert.equal(name('class'), 'class_cli')
})

test('a program a py build cannot make is refused with the reason', async () => {
  const DATA = '/* @arkzen:term:data:items\nfields:\n  - name: title\n    type: string\n*/\n'
  const cases = [
    ['sqlite storage', META + PROJECT() + CMD + HANDLER + '/* @arkzen:term:data:items\nstorage: sqlite\nfile: items.db\nfields:\n  - name: title\n    type: string\n*/\n', /uses sqlite/],
    ['soft delete beside a field called deleted', META + PROJECT() + CMD + HANDLER + '/* @arkzen:term:data:items\nsoft_delete: true\nfields:\n  - name: deleted\n    type: bool\n*/\n', /collide/],
  ]
  for (const [label, source, expected] of cases) {
    const { errors } = checkSupportedPy(await modelFromSource(source))
    assert.ok(errors.some(e => expected.test(e)), `${label}: ${errors.join(' | ')}`)
  }
})

test('data, config, prompts and a scaffolder are generated now', async () => {
  for (const name of ['term-py-data', 'term-py-prompts', 'term-py-site']) {
    const model = await modelOf(name)
    assert.deepEqual(checkSupportedPy(model).errors, [], name)
  }
})

test('the data fixture gets a store, a config loader and the extras that hand them to handlers', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-data'), out)
  for (const f of ['src/pytasks/data.py', 'src/pytasks/config.py', 'src/pytasks/extras.py']) assert.ok(result.files.includes(f), f)
  const toml = fs.readFileSync(path.join(out, 'pyproject.toml'), 'utf8')
  assert.match(toml, /"pyyaml>=6"/)                                      // the config file is yaml
  const config = fs.readFileSync(path.join(out, 'src/pytasks/config.py'), 'utf8')
  assert.match(config, /^import yaml$/m)
  assert.match(config, /return yaml\.safe_load\(text\)/)
  assert.doesNotMatch(config, /__CONFIG_/)
  const extras = fs.readFileSync(path.join(out, 'src/pytasks/extras.py'), 'utf8')
  assert.match(extras, /"storage": "jsonl"/)
  assert.match(extras, /"flagsOverride": True/)
  assert.deepEqual(checkPyImports(out, { packageName: result.package, declared: result.declared }), [])
})

test('a toml config declares tomli only for Python before 3.11', async () => {
  const model = await modelFromSource(META + PROJECT() + CMD + HANDLER + '/* @arkzen:term:config\nformat: toml\nfile: t.toml\n*/\n')
  const out = dir()
  generatePy(model, out)
  assert.match(fs.readFileSync(path.join(out, 'pyproject.toml'), 'utf8'), /tomli>=2; python_version < \\"3\.11\\"/)
  assert.match(fs.readFileSync(path.join(out, 'src/my_tool/config.py'), 'utf8'), /import tomli as tomllib/)
})

test('the prompts fixture gets a flag for every fallback, --no-input, and the questions as data', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-prompts'), out)
  assert.ok(result.files.includes('src/pysurvey/prompts.py') && result.files.includes('src/pysurvey/prompt_defs.py'))
  const cli = fs.readFileSync(path.join(out, 'src/pysurvey/cli.py'), 'utf8')
  assert.match(cli, /\["--ok\/--no-ok"\], default=None/)                    // a yes/no answer can be given either way
  assert.match(cli, /\["--age"\], default=None, type=NUMBER/)
  assert.match(cli, /\["--tags"\], default=None, type=COMMA_LIST/)
  assert.match(cli, /envvar="PYSURVEY_NAME"/)
  assert.match(cli, /\["--no-input"\], is_flag=True/)
  assert.doesNotMatch(cli, /--force/)                                       // only a scaffolder overwrites files
  assert.match(cli, /with_prompt\(PROMPTS\["survey"\]/)
  const defs = fs.readFileSync(path.join(out, 'src/pysurvey/prompt_defs.py'), 'utf8')
  assert.match(defs, /"regex": "\^\[a-z\]\+\$"/)
  assert.match(defs, /"when": \{"color": "red"\}/)
})

test('the scaffolder fixture is generated without a handler and ships its templates', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-site'), out)
  assert.ok(!result.files.some(f => f.includes('commands/create')), 'a generated command has no handler module')
  assert.ok(result.files.includes('src/pycreate_site/scaffold.py'))
  assert.ok(result.files.includes('src/pycreate_site/assets/templates/index.html'))
  const cli = fs.readFileSync(path.join(out, 'src/pycreate_site/cli.py'), 'utf8')
  assert.match(cli, /scaffold_handler\(PROMPTS\["site"\]\["result"\]/)
  assert.match(cli, /\["--force"\], is_flag=True/)
  assert.match(fs.readFileSync(path.join(out, 'pyproject.toml'), 'utf8'), /pycreate_site = \["assets\/\*\*\/\*"\]/)
})

test('embedded assets go into the code instead of beside it', async () => {
  const model = await modelOf('term-py-site')
  model.assets.embed = true
  const out = dir()
  const result = generatePy(model, out)
  assert.equal(result.files.some(f => f.includes('/assets/templates/')), false)
  assert.match(fs.readFileSync(path.join(out, 'src/pycreate_site/assets.py'), 'utf8'), /EMBEDDED: dict\[str, str\] \| None = \{"templates\/index\.html": "/)
})

test('a handler without handler(ctx) is refused', async () => {
  const model = await modelFromSource(META + PROJECT() + CMD + '/* @arkzen:term:handler:py:run */\ndef run(ctx):\n    pass\n/* @arkzen:term:handler:py:run:end */\n')
  assert.throws(() => generatePy(model, dir()), /must define handler\(ctx\)/)
})

test('a command whose py handler is missing from the model is refused (the validator normally catches this first)', async () => {
  const model = await modelFromSource(MINIMAL)
  delete model.handlers.py.run
  assert.throws(() => generatePy(model, dir()), /has no @arkzen:term:handler:py block/)
})

test('it will not write into a folder it did not make', async () => {
  const out = dir()
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'notes.txt'), 'mine')
  const model = await modelOf('term-py-features')
  assert.throws(() => generatePy(model, out), GenerateError)
})

test('rebuilding keeps the virtual environment and replaces the rest', async () => {
  const model = await modelOf('term-py-features')
  const out = dir()
  generatePy(model, out)
  fs.mkdirSync(path.join(out, '.venv'), { recursive: true })
  fs.writeFileSync(path.join(out, '.venv', 'keep'), '1')
  fs.writeFileSync(path.join(out, 'stale.txt'), '1')
  generatePy(model, out)
  assert.ok(fs.existsSync(path.join(out, '.venv', 'keep')))
  assert.equal(fs.existsSync(path.join(out, 'stale.txt')), false)
})

test('the import check names stray imports, missing files and anything pointing at Pluffy', () => {
  const root = dir()
  fs.mkdirSync(path.join(root, 'src', 'app', 'commands'), { recursive: true })
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true })
  fs.writeFileSync(path.join(root, 'src', 'app', '__init__.py'), '')
  fs.writeFileSync(path.join(root, 'src', 'app', 'commands', '__init__.py'), '')
  fs.writeFileSync(path.join(root, 'src', 'app', 'commands', 'a.py'), 'import json\nimport requests\nimport arkzen_core\nfrom .missing import x\nfrom . import __init__\nimport yaml\n')
  const problems = checkPyImports(root, { packageName: 'app', declared: ['click>=8', 'PyYAML>=6'] })
  assert.ok(problems.some(p => /imports "requests", but pyproject\.toml does not declare requests/.test(p)))
  assert.ok(problems.some(p => /imports "arkzen_core", which points at Pluffy/.test(p)))
  assert.ok(problems.some(p => /\.missing/.test(p)))
  assert.equal(problems.some(p => /"json"|"yaml"/.test(p)), false)
})

test('importedModules reads plain, aliased, comma and relative imports and ignores comments', () => {
  const found = importedModules('import os, sys as s\nfrom a.b import c\nfrom ..x import y\n# import nope\n')
  assert.deepEqual(found.map(f => `${'.'.repeat(f.level)}${f.module}`), ['os', 'sys', 'a.b', '..x'])
})

// ── terminal UIs ─────────────────────────────────────────

test('a tui fixture gets the screens, a data store, its definitions and no command modules', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-notes'), out)
  for (const f of ['src/pynotes/tui/app.py', 'src/pynotes/tui/keys.py', 'src/pynotes/tui/theme.py', 'src/pynotes/tui/panes.py', 'src/pynotes/tui/run.py', 'src/pynotes/tui/defs.py', 'src/pynotes/data.py']) {
    assert.ok(result.files.includes(f), `missing ${f}`)
  }
  assert.equal(result.files.some(f => f.includes('/commands/') && f.endsWith('.py') && !f.endsWith('__init__.py')), false)
  assert.equal(result.files.some(f => f.startsWith('completions/') || f.startsWith('man/')), false)
  const toml = fs.readFileSync(path.join(out, 'pyproject.toml'), 'utf8')
  assert.match(toml, /"textual>=8,<9"/)
  assert.match(toml, /"rich>=13"/)
  const defs = fs.readFileSync(path.join(out, 'src/pynotes/tui/defs.py'), 'utf8')
  assert.match(defs, /"altScreen": False/)
  assert.match(defs, /"unicode": "ascii"/)
  assert.match(defs, /"layout": "rows"/)
  assert.match(defs, /^theme: dict\[str, Any\] = EMPTY_THEME$/m)
  assert.deepEqual(checkPyImports(out, { packageName: result.package, declared: result.declared }), [])
  for (const f of result.files) assert.doesNotMatch(fs.readFileSync(path.join(out, f), 'utf8'), /arkzen|pluffy/i, f)
})

test('a tui program opens its screens when run, and the terminal library is loaded only then', async () => {
  const out = dir()
  generatePy(await modelOf('term-py-notes'), out)
  const cli = fs.readFileSync(path.join(out, 'src/pynotes/cli.py'), 'utf8')
  assert.match(cli, /invoke_without_command=True,\n    callback=_open_tui/)
  assert.match(cli, /from \.tui\.run import run_tui/)
  assert.doesNotMatch(cli, /textual/i)                        // only run.py's run_tui() imports it, so --help stays quick
  assert.match(fs.readFileSync(path.join(out, 'src/pynotes/tui/run.py'), 'utf8'), /from \.app import TuiApp/)
})

test('a themed tui keeps the theme in its definitions', async () => {
  const out = dir()
  generatePy(await modelOf('term-py-shelf'), out)
  const defs = fs.readFileSync(path.join(out, 'src/pyshelf/tui/defs.py'), 'utf8')
  assert.match(defs, /"palette": \{/)
  assert.match(defs, /"minSize": \{"width": 60, "height": 18\}/)
  assert.doesNotMatch(defs, /EMPTY_THEME/)
})

test('a hybrid program has commands, a --tui flag, and opens the UI when run with nothing to do', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-hybrid'), out)
  const cli = fs.readFileSync(path.join(out, 'src/hshelf/cli.py'), 'utf8')
  assert.match(cli, /root_flags=\("--tui",\)/)
  assert.match(cli, /click\.Option\(\["--tui"\], is_flag=True, is_eager=True, expose_value=False, callback=_tui_flag/)
  assert.match(cli, /invoke_without_command=True,\n    callback=_open_tui/)
  assert.ok(result.files.some(f => f.endsWith('commands/add.py')) && result.files.includes('src/hshelf/tui/app.py'))
  assert.ok(result.files.includes('src/hshelf/extras.py'), 'handlers still get ctx.data')
})

test('a hybrid program with a default command runs it instead of opening the UI', async () => {
  const model = await modelOf('term-py-hybrid')
  model.project.defaultCommand = 'list'
  const out = dir()
  generatePy(model, out)
  const cli = fs.readFileSync(path.join(out, 'src/hshelf/cli.py'), 'utf8')
  assert.match(cli, /default_command="list"/)
  assert.doesNotMatch(cli, /callback=_open_tui/)
})

test('what a py terminal UI cannot do yet is refused with the reason', async () => {
  const DATA = '/* @arkzen:term:data:items\nfields:\n  - name: title\n    type: string\n*/\n'
  const TUI = META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: tui\nruntimes: [py]\n*/\n'
  const SCREEN = '/* @arkzen:term:screen:main\npanes:\n  - widget: list\n    data: items\n*/\n'
  const cases = [
    ['screens with no data', TUI + SCREEN, /screens read term:data/],
    ['a widget that is not generated', TUI + DATA + '/* @arkzen:term:screen:main\npanes:\n  - widget: tabs\n    data: items\n*/\n', /tabs widget, which is not generated yet/],
  ]
  for (const [label, source, expected] of cases) {
    const { errors } = checkSupportedPy(await modelFromSource(source))
    assert.ok(errors.some(e => expected.test(e)), `${label}: ${errors.join(' | ')}`)
  }
})

test('the snake game gets its view module, the game files and a loop in the definitions', async () => {
  const out = dir()
  const result = generatePy(await modelOf('term-py-snake'), out)
  for (const f of ['src/pysnake/tui/frame.py', 'src/pysnake/tui/rng.py', 'src/pysnake/tui/game_core.py', 'src/pysnake/tui/game.py', 'src/pysnake/views/snake.py', 'src/pysnake/views/__init__.py', 'src/pysnake/data.py', 'tests/test_rules.py']) {
    assert.ok(result.files.includes(f), `missing ${f}`)
  }
  const defs = fs.readFileSync(path.join(out, 'src/pysnake/tui/defs.py'), 'utf8')
  assert.match(defs, /^from \.\.views import snake as game_module$/m)
  assert.match(defs, /^game: Any = game_module$/m)
  assert.match(defs, /"tickRate": 12/)
  assert.match(defs, /"fixedTimestep": True/)
  assert.match(defs, /"saveFile": "best\.json"/)
  assert.match(fs.readFileSync(path.join(out, 'src/pysnake/views/snake.py'), 'utf8'), /^def update\(state, input, dt, api\):$/m)
  assert.deepEqual(checkPyImports(out, { packageName: result.package, declared: result.declared }), [])
  for (const f of result.files) assert.doesNotMatch(fs.readFileSync(path.join(out, f), 'utf8'), /arkzen|pluffy/i, f)
})

test('a program without a game defines no loop, so the definitions say None', async () => {
  const out = dir()
  generatePy(await modelOf('term-py-notes'), out)
  const defs = fs.readFileSync(path.join(out, 'src/pynotes/tui/defs.py'), 'utf8')
  assert.match(defs, /^loop: dict\[str, Any\] \| None = None$/m)
  assert.match(defs, /^game: Any = None$/m)
})

test('a game must define init, update and draw, and needs a view for its loop', async () => {
  const LOOP = '/* @arkzen:term:loop:g\ntick_rate: 10\n*/\n'
  const TUI = META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: tui\nruntimes: [py]\n*/\n'
  const view = body => `/* @arkzen:term:view:py:g\nkind: loop\n*/\n${body}\n/* @arkzen:term:view:py:g:end */\n`
  const missing = checkSupportedPy(await modelFromSource(TUI + LOOP + view('def init(api):\n    return {}\n'))).errors
  assert.ok(missing.some(e => /must define update\(\)/.test(e)) && missing.some(e => /must define draw\(\)/.test(e)), missing.join(' | '))
  const complete = checkSupportedPy(await modelFromSource(TUI + LOOP + view('def init(api):\n    return {}\ndef update(s, i, dt, api):\n    return s\ndef draw(s, f):\n    pass')))
  assert.deepEqual(complete.errors, [])
})
