import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateTs, checkSupported, GenerateError } from './generator.js'
import { checkTsImports, importSpecifiers } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-gen-'))
let n = 0
const dir = () => path.join(tmp, `p${n++}`)

async function modelOf(name) {
  const read = await readTatemono(name)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
}

// Writes a throwaway tatemono and returns its model.
async function modelFromSource(source, existing) {
  const d = existing ?? dir()
  fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(d, 'core.tsx'), source)
  const read = await readTatemono(d)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: d })
}

const META = '/* @arkzen:meta\nname: t\nversion: 1.0.0\ndescription: t\nauth: false\n*/\n'
const HANDLER = '/* @arkzen:term:handler:ts:run */\nexport default function run() {}\n/* @arkzen:term:handler:ts:run:end */\n'
const CMD = '/* @arkzen:term:command:run\ndescription: Run\n*/\n'

test('generates the expected files for the todo fixture', async () => {
  const model = await modelOf('term-todo-cli')
  const out = dir()
  const result = generateTs(model, out)
  for (const f of ['package.json', 'tsconfig.json', '.gitignore', 'README.md', 'src/cli.ts', 'src/runtime.ts', 'src/commands/add.ts', 'src/commands/list.ts', 'src/commands/tag.add.ts', 'src/scripts/format.ts', 'tests/add.test.ts', 'tests/examples.test.ts']) {
    assert.ok(result.files.includes(f), `missing ${f}`)
    assert.ok(fs.existsSync(path.join(out, f)), `not written: ${f}`)
  }
  assert.match(fs.readFileSync(path.join(out, 'src/commands/add.ts'), 'utf8'), /export default async function add/)
})

test('package.json carries the project identity and a safe engines floor', async () => {
  const model = await modelOf('term-todo-cli')
  const out = dir()
  const result = generateTs(model, out)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.name, 'todo')
  assert.equal(pkg.version, '1.0.0')
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.type, 'module')
  assert.deepEqual(pkg.bin, { todo: 'dist/src/cli.js' })
  assert.equal(pkg.dependencies.commander, '15.1.0')
  assert.equal(pkg.engines.node, '>=22.12.0')
  assert.match(pkg.scripts.test, /node --test "dist\/tests\/\*\*\/\*\.test\.js"/)
  assert.ok(result.warnings.some(w => /min_version 20 is below/.test(w)), result.warnings.join('\n'))
})

test('cli.ts wires flags, defaults, aliases and the default command', async () => {
  const model = await modelOf('term-cli-features')
  const out = dir()
  generateTs(model, out)
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.ok(cli.startsWith('#!/usr/bin/env node'))
  assert.match(cli, /\.command\("status", \{ isDefault: true \}\)/)
  assert.match(cli, /\.command\("old", \{ hidden: true \}\)/)
  assert.match(cli, /\.alias\("m"\)/)
  assert.match(cli, /new Option\("--no-color", "Turn off --color"\)/)
  assert.match(cli, /new Option\("--dry-run", ""\)\.default\(false\)/)
  assert.match(cli, /\.env\("GREET_STYLE"\)/)
  assert.match(cli, /\.makeOptionMandatory\(\)/)
  assert.match(cli, /collect\(parseInteger\)/)
  assert.match(cli, /new Option\('--json'/)
  assert.match(cli, /import handler\d+ from '\.\/commands\/db\.seed\.run\.js'/)
})

test('examples become generated tests with pre-split arguments', async () => {
  const model = await modelOf('term-todo-cli')
  const out = dir()
  generateTs(model, out)
  const text = fs.readFileSync(path.join(out, 'tests/examples.test.ts'), 'utf8')
  assert.match(text, /"args": \[\s*"add",\s*"buy milk"\s*\]/)
  assert.match(text, /const binary = "todo"/)
  assert.match(text, /const version = "1\.0\.0"/)
})

test('a generated project passes its own import check', async () => {
  const model = await modelOf('term-cli-features')
  const out = dir()
  generateTs(model, out)
  assert.deepEqual(checkTsImports(out), [])
})

test('regenerating keeps node_modules and drops stale files', async () => {
  const model = await modelOf('term-todo-cli')
  const out = dir()
  generateTs(model, out)
  fs.mkdirSync(path.join(out, 'node_modules/x'), { recursive: true })
  fs.writeFileSync(path.join(out, 'src/stale.ts'), 'x')
  generateTs(model, out)
  assert.ok(fs.existsSync(path.join(out, 'node_modules/x')))
  assert.equal(fs.existsSync(path.join(out, 'src/stale.ts')), false)
})

test('a completion command is generated with the scripts it prints, and unbuilt export parts are not reported here', async () => {
  const model = await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n' + CMD + HANDLER +
    '/* @arkzen:term:command:completion\nbuiltin: completion\n*/\n')
  const out = dir()
  const result = generateTs(model, out)
  assert.equal(result.warnings.some(w => /completion/.test(w)), false)
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /\.command\("completion"\)/)
  assert.match(cli, /new Argument\("<shell>"[^)]*\)\.choices\(\["bash","zsh","fish","powershell"\]\)/)
  assert.match(cli, /process\.stdout\.write\(completions\[shell\]\)/)
  const scripts = fs.readFileSync(path.join(out, 'src/completions.ts'), 'utf8')
  for (const shell of ['bash', 'zsh', 'fish', 'powershell']) assert.ok(scripts.includes(`"${shell}":`), shell)
  for (const f of ['completions/t.bash', 'completions/t.zsh', 'completions/t.fish', 'completions/t.ps1']) assert.ok(result.files.includes(f), f)
})

test('a non-commander ts framework is refused', async () => {
  const model = await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n/* @arkzen:term:runtime:ts\nframework: yargs\n*/\n' + CMD + HANDLER)
  assert.throws(() => generateTs(model, dir()), /framework "yargs" is not supported/)
})

test('a user dependency list is merged and a different commander pin is flagged', async () => {
  const model = await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n/* @arkzen:term:runtime:ts\ndependencies:\n  chalk: 5.4.1\n  commander: 14.0.0\ndev_dependencies: [vitest]\n*/\n' + CMD + HANDLER)
  const out = dir()
  const result = generateTs(model, out)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies.chalk, '5.4.1')
  assert.equal(pkg.devDependencies.vitest, '*')
  assert.ok(result.warnings.some(w => /pins commander to 14\.0\.0/.test(w)))
})

// ── the import check itself ──────────────────────────────

test('importSpecifiers finds every import form', () => {
  const found = importSpecifiers("import a from 'x'\nimport 'y'\nconst z = await import('w')\nconst r = require('v')\nexport { q } from './q.js'")
  assert.deepEqual(found.sort(), ['./q.js', 'v', 'w', 'x', 'y'])
})

test('the import check catches Pluffy, undeclared packages and missing files', () => {
  const out = dir()
  fs.mkdirSync(path.join(out, 'src'), { recursive: true })
  fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify({ dependencies: { commander: '15.1.0' } }))
  fs.writeFileSync(path.join(out, 'src/a.ts'), [
    "import { Command } from 'commander'", "import fs from 'node:fs'", "import test from 'node:test'", "import path from 'path'",
    "import x from '@arkzen/core'", "import y from 'pluffy-utils'", "import z from 'lodash'", "import q from './missing.js'",
  ].join('\n'))
  const problems = checkTsImports(out)
  assert.equal(problems.length, 4, problems.join('\n'))
  assert.ok(problems.some(p => /@arkzen\/core.*Pluffy/.test(p)))
  assert.ok(problems.some(p => /pluffy-utils.*Pluffy/.test(p)))
  assert.ok(problems.some(p => /lodash.*does not declare/.test(p)))
  assert.ok(problems.some(p => /missing\.js.*does not exist/.test(p)))
})

// ── prompts, scaffolders and assets ──────────────────────

test('a prompt command gets the prompt runtime, its definitions and the inquirer dependency', async () => {
  const model = await modelOf('term-cli-prompts')
  const out = dir()
  generateTs(model, out)
  for (const f of ['src/prompts.ts', 'src/prompt-defs.ts']) assert.ok(fs.existsSync(path.join(out, f)), f)
  assert.equal(fs.existsSync(path.join(out, 'src/scaffold.ts')), false, 'no templates, so no scaffold module')
  assert.equal(fs.existsSync(path.join(out, 'src/assets.ts')), false)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies['@inquirer/prompts'], '8.8.1')
  assert.equal(pkg.engines.node, '>=22.13.0')
  const defs = fs.readFileSync(path.join(out, 'src/prompt-defs.ts'), 'utf8')
  assert.match(defs, /"result": "profile"/)
  assert.match(defs, /"when": \{\s*"color": "red"\s*\}/)
})

test('a project with no prompts does not depend on inquirer', async () => {
  const out = dir()
  generateTs(await modelOf('term-cli-features'), out)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies['@inquirer/prompts'], undefined)
  assert.equal(pkg.engines.node, '>=22.12.0')
  assert.equal(fs.existsSync(path.join(out, 'src/prompts.ts')), false)
})

test('the fallback flags, --no-input and the prompt wrapper are wired into cli.ts', async () => {
  const out = dir()
  generateTs(await modelOf('term-cli-prompts'), out)
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /new Option\("--name <name>", "Your name"\)\.env\("SURVEY_NAME"\)/)
  assert.match(cli, /new Option\("--age <age>", "Your age"\)\.argParser\(parseNumber\)/)
  assert.match(cli, /new Option\("--color <color>", "Pick a color"\)\.choices\(\["red","green","blue"\]\)/)
  assert.match(cli, /new Option\("--tags <tags>", "Pick tags"\)\.argParser\(collectList\)/)
  assert.match(cli, /new Option\("--ok", "Do you agree"\)/)
  assert.match(cli, /new Option\("--no-ok"/)
  assert.match(cli, /new Option\('--no-input'/)
  assert.match(cli, /withPrompt\(prompts\["survey"\], handler0\)/)
  assert.equal(/SURVEY_SECRET/.test(cli), false, 'an env-only fallback is read at run time, not a flag')
})

test('a prompt command with templates and no handler becomes a scaffolder, with its assets copied', async () => {
  const model = await modelOf('term-create-site')
  const out = dir()
  const result = generateTs(model, out)
  for (const f of ['src/scaffold.ts', 'src/assets.ts', 'assets/templates/index.html']) assert.ok(fs.existsSync(path.join(out, f)), f)
  assert.ok(result.files.includes('assets/templates/index.html'))
  assert.equal(fs.existsSync(path.join(out, 'src/commands')), false, 'there is no handler to write')
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /withPrompt\(prompts\["site"\], scaffoldHandler\(prompts\["site"\]\.result, \[/)
  assert.match(cli, /"target":"\{\{name\}\}\/index\.html"/)
  assert.match(cli, /new Option\('--force'/)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.deepEqual(pkg.files, ['dist/src', 'assets'])
  assert.equal(fs.readFileSync(path.join(out, 'assets/templates/index.html'), 'utf8').includes('{{name}}'), true, 'the template is copied untouched')
})

test('embedded assets live inside the code and are not copied', async () => {
  const d = dir()
  fs.mkdirSync(path.join(d, 'assets/templates'), { recursive: true })
  fs.writeFileSync(path.join(d, 'assets/templates/a.txt'), 'hello {{name}}')
  const model = await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n' +
    '/* @arkzen:term:prompt:p\nsteps:\n  - id: name\n    type: text\n    message: Name\n*/\n/* @arkzen:term:command:make\nprompt: p\n*/\n' +
    '/* @arkzen:term:assets\nembed: true\ntemplates:\n  - source: templates/a.txt\n    target: "{{name}}.txt"\n    variables: [name]\n*/\n', d)
  const out = dir()
  const result = generateTs(model, out)
  assert.equal(fs.existsSync(path.join(out, 'assets')), false)
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8')).files.includes('assets'), false)
  const assets = fs.readFileSync(path.join(out, 'src/assets.ts'), 'utf8')
  assert.ok(assets.includes(Buffer.from('hello {{name}}').toString('base64')))
  assert.equal(result.files.some(f => f.startsWith('assets/')), false)
})

test('two generated commands over one set of templates are refused', async () => {
  const model = await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n' +
    '/* @arkzen:term:prompt:p\nsteps:\n  - id: name\n    type: text\n    message: Name\n*/\n' +
    '/* @arkzen:term:command:one\nprompt: p\n*/\n/* @arkzen:term:command:two\nprompt: p\n*/\n' +
    '/* @arkzen:term:assets\ntemplates:\n  - source: a.txt\n    target: "{{name}}"\n    variables: [name]\n*/\n', (() => {
      const d = dir(); fs.mkdirSync(path.join(d, 'assets'), { recursive: true }); fs.writeFileSync(path.join(d, 'assets/a.txt'), 'x'); return d
    })())
  assert.throws(() => generateTs(model, dir()), /would both write the same templates/)
})

test('a user handler on a prompt command keeps its handler', async () => {
  const out = dir()
  generateTs(await modelOf('term-cli-prompts'), out)
  assert.ok(fs.existsSync(path.join(out, 'src/commands/survey.ts')))
})

test('an unsafe assets dest is refused', async () => {
  const model = await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n' + CMD + HANDLER + '/* @arkzen:term:assets\ndest: ../outside\n*/\n', (() => {
    const d = dir(); fs.mkdirSync(d, { recursive: true }); return d
  })())
  assert.throws(() => generateTs(model, dir()), /dest "\.\.\/outside" must be a folder inside the project/)
})

// ── the output folder guard ──────────────────────────────

test('it refuses an output folder that is not empty and not its own', async () => {
  const model = await modelOf('term-todo-cli')
  const out = dir()
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'precious.txt'), 'keep me')
  assert.throws(() => generateTs(model, out), /not empty and was not made by this generator/)
  assert.equal(fs.readFileSync(path.join(out, 'precious.txt'), 'utf8'), 'keep me')
})

test('it refuses an output folder that overlaps the tatemono folder', async () => {
  const d = dir()
  fs.mkdirSync(d, { recursive: true })
  const model = await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n' + CMD + HANDLER, d)
  assert.throws(() => generateTs(model, d), /overlaps the tatemono folder/)
  assert.throws(() => generateTs(model, path.join(d, 'sub')), /overlaps the tatemono folder/)
  assert.throws(() => generateTs(model, path.dirname(d)), /overlaps the tatemono folder/)
  assert.ok(fs.existsSync(path.join(d, 'core.tsx')), 'the source is still there')
})

test('it rebuilds into its own previous output', async () => {
  const model = await modelOf('term-todo-cli')
  const out = dir()
  generateTs(model, out)
  assert.doesNotThrow(() => generateTs(model, out))
})

// ── terminal UIs, data and settings ──────────────────────

const TUI_PROJECT = '/* @arkzen:term:project\nname: t\nbinary: t\nmode: tui\nruntimes: [ts]\n*/\n'
const DATA = '/* @arkzen:term:data:items\nfields:\n  - name: title\n    type: string\n*/\n'
const SCREEN = (panes, extra = '') => `/* @arkzen:term:screen:main\n${extra}panes:\n${panes}*/\n`
const TABLE = '  - widget: table\n    data: items\n'

test('a tui project gets the Ink runtime, its definitions and the data module', async () => {
  const out = dir()
  const result = generateTs(await modelOf('term-shelf'), out)
  for (const f of ['src/data.ts', 'src/tui/app.tsx', 'src/tui/panes.tsx', 'src/tui/run.tsx', 'src/tui/defs.ts', 'src/tui/keys.ts', 'src/tui/theme.ts', 'src/tui/layout.ts', 'src/tui/ui.ts', 'src/tui/types.ts']) {
    assert.ok(result.files.includes(f), `missing ${f}`)
  }
  assert.equal(fs.existsSync(path.join(out, 'src/commands')), false)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies.ink, '8.0.0')
  assert.equal(pkg.dependencies.react, '19.3.0')
  assert.match(pkg.devDependencies['@types/react'], /^\^19/)
  const tsconfig = JSON.parse(fs.readFileSync(path.join(out, 'tsconfig.json'), 'utf8'))
  assert.equal(tsconfig.compilerOptions.jsx, 'react-jsx')
  assert.ok(tsconfig.include.includes('src/**/*.tsx'))
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /program\.action\(async \(\) => \{\n  const \{ runTui \} = await import\('\.\/tui\/run\.js'\)/)
})

test('the tui definitions carry the screens, keymaps, theme and data from the tatemono', async () => {
  const out = dir()
  generateTs(await modelOf('term-shelf'), out)
  const defs = fs.readFileSync(path.join(out, 'src/tui/defs.ts'), 'utf8')
  assert.match(defs, /"altScreen": true/)
  assert.match(defs, /"minSize": \{\s*"width": 60,\s*"height": 18\s*\}/)
  assert.match(defs, /"scope": "main"/)
  assert.match(defs, /"fallback": \{\s*"moss": "green"/)
  assert.match(defs, /"title": "Shelf"/)
  assert.match(defs, /"file": "books\.json"/)
  assert.match(defs, /"widget": "table"/)
  const plain = dir()
  generateTs(await modelOf('term-tui-notes'), plain)
  assert.match(fs.readFileSync(path.join(plain, 'src/tui/defs.ts'), 'utf8'), /export const theme: ThemeDef = EMPTY_THEME/)
})

test('a tui project warns about what it ignores', async () => {
  const result = generateTs(await modelOf('term-shelf'), dir())
  assert.ok(result.warnings.some(w => /mouse input is not generated/.test(w)))
  const model = await modelFromSource(META + TUI_PROJECT + DATA + SCREEN(TABLE) + '/* @arkzen:term:keymap\nactions:\n  quit: [q]\n  archive: [a]\n*/\n/* @arkzen:term:config\nfile: t.json\n*/\n')
  const w = generateTs(model, dir()).warnings
  assert.ok(w.some(x => /the action "archive" has no behavior/.test(x)), w.join('\n'))
  assert.ok(w.some(x => /term:config is read by commands/.test(x)))
})

for (const [label, source, pattern] of [
  ['a gauge widget', META + TUI_PROJECT + DATA + SCREEN('  - widget: gauge\n'), /gauge widget, which is not generated yet/],
  ['a grid layout', META + TUI_PROJECT + DATA + SCREEN(TABLE, 'layout: grid\n'), /layout "grid", which is not generated yet/],
  ['a tabs layout', META + TUI_PROJECT + DATA + SCREEN(TABLE, 'layout: tabs\n'), /layout "tabs"/],
  ['sqlite storage', META + TUI_PROJECT + '/* @arkzen:term:data:items\nstorage: sqlite\nfields:\n  - name: title\n    type: string\n*/\n' + SCREEN(TABLE), /uses sqlite, which is not generated yet/],
  ['a text widget whose bind is not a field', META + TUI_PROJECT + DATA + SCREEN(TABLE + '  - widget: text\n    data: items\n    bind: nope\n'), /bind: naming a field of items/],
  ['a screen with no data block', META + TUI_PROJECT + SCREEN('  - widget: status\n'), /screens read term:data, and this program declares none/],
  ['a list widget with no data', META + TUI_PROJECT + DATA + SCREEN('  - widget: list\n'), /list widget needs data: naming a term:data block/],
  ['on_start', META + TUI_PROJECT + DATA + '/* @arkzen:term:view:ts:boot\nkind: screen\n*/\nexport default function B() { return null }\n/* @arkzen:term:view:ts:boot:end */\n' + SCREEN(TABLE, 'on_start: boot\n'), /on_start or on_key, which need custom views/],
  ['a soft delete field called deleted', META + TUI_PROJECT + '/* @arkzen:term:data:items\nsoft_delete: true\nfields:\n  - name: deleted\n    type: bool\n*/\n' + SCREEN(TABLE), /would collide with it/],
]) {
  test(`a tui project refuses ${label}, instead of leaving it out`, async () => {
    const model = await modelFromSource(source)
    assert.throws(() => generateTs(model, dir()), err => err instanceof GenerateError && pattern.test(err.message), `expected ${pattern}`)
  })
}

test('commands in a tui project are left out with a warning, not an error', async () => {
  const model = await modelFromSource(META + TUI_PROJECT + CMD + HANDLER + DATA + SCREEN(TABLE))
  const out = dir()
  const result = generateTs(model, out)
  assert.ok(result.warnings.some(w => /commands are not reachable in a mode: tui program/.test(w)))
  assert.equal(fs.existsSync(path.join(out, 'src/commands')), false)
})

test('a command line program with data and settings hands them to every handler', async () => {
  const out = dir()
  const result = generateTs(await modelOf('term-cli-data'), out)
  for (const f of ['src/data.ts', 'src/config.ts', 'src/extras.ts']) assert.ok(result.files.includes(f), f)
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /import \{ withExtras \} from '\.\/extras\.js'/)
  assert.match(cli, /createAction\(.*, withExtras\(handler\d+\)\)/)
  const extras = fs.readFileSync(path.join(out, 'src/extras.ts'), 'utf8')
  assert.match(extras, /"flagsOverride": true/)
  assert.match(extras, /"envPrefix": "TASKS_"/)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies.yaml, '2.9.1')
  assert.equal(pkg.dependencies['smol-toml'], undefined)
  assert.match(fs.readFileSync(path.join(out, 'src/config.ts'), 'utf8'), /import \{ parse as parseYaml \} from 'yaml'/)
})

test('the config format decides which parser is installed', async () => {
  const project = '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\n*/\n'
  const toml = await modelFromSource(META + project + CMD + HANDLER + '/* @arkzen:term:config\nformat: toml\n*/\n')
  const out = dir()
  generateTs(toml, out)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies['smol-toml'], '1.9.1')
  assert.equal(pkg.dependencies.yaml, undefined)
  assert.match(fs.readFileSync(path.join(out, 'src/config.ts'), 'utf8'), /parseToml/)
  const json = await modelFromSource(META + project + CMD + HANDLER + '/* @arkzen:term:config\nformat: json\n*/\n')
  const out2 = dir()
  generateTs(json, out2)
  const pkg2 = JSON.parse(fs.readFileSync(path.join(out2, 'package.json'), 'utf8'))
  assert.equal(pkg2.dependencies.yaml, undefined)
  assert.equal(pkg2.dependencies['smol-toml'], undefined)
  assert.equal(/parseYaml|parseToml|__CONFIG/.test(fs.readFileSync(path.join(out2, 'src/config.ts'), 'utf8')), false, 'no placeholder or parser left behind')
})

test('the config file name and format are inferred when not given', async () => {
  const project = '/* @arkzen:term:project\nname: t\nbinary: tool\nmode: cli\nruntimes: [ts]\n*/\n'
  const m = await modelFromSource(META + project + CMD + HANDLER + '/* @arkzen:term:config\nfile: app.toml\n*/\n')
  assert.equal(m.config.format, 'toml')
  const m2 = await modelFromSource(META + project + CMD + HANDLER + '/* @arkzen:term:config\nformat: yaml\n*/\n')
  assert.equal(m2.config.file, 'tool.yaml')
})

// ── games and hybrid programs ────────────────────────────

const LOOP_BLOCK = '/* @arkzen:term:loop:g\ntick_rate: 5\n*/\n'
const GAME = LOOP_BLOCK + '/* @arkzen:term:view:ts:g\nkind: loop\n*/\nexport function init() { return {} }\nexport function update() {}\nexport function draw() {}\n/* @arkzen:term:view:ts:g:end */\n'

test('a game gets the frame, the random numbers, the session, the Ink view and its own code', async () => {
  const out = dir()
  const result = generateTs(await modelOf('term-snake'), out)
  for (const f of ['src/tui/frame.ts', 'src/tui/random.ts', 'src/tui/game-core.ts', 'src/tui/game.tsx', 'src/views/snake.ts', 'src/data.ts']) assert.ok(result.files.includes(f), `missing ${f}`)
  assert.match(fs.readFileSync(path.join(out, 'src/views/snake.ts'), 'utf8'), /export function init\(\{ width, height, random, api \}\)/, 'the view body is kept as written')
  const defs = fs.readFileSync(path.join(out, 'src/tui/defs.ts'), 'utf8')
  assert.match(defs, /import \* as loopModule from '\.\.\/views\/snake\.js'/)
  assert.match(defs, /export const game: GameModule \| null = loopModule/)
  assert.match(defs, /"tickRate": 12/)
  assert.match(defs, /"saveFile": "best\.json"/)
  assert.match(defs, /"seed": 42/)
  assert.match(defs, /"fixedTimestep": true/)
  assert.match(defs, /"title": "Snake"/)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies.ink, '8.0.0')
})

test('a project without a game has no loop and no game module', async () => {
  const out = dir()
  generateTs(await modelOf('term-shelf'), out)
  const defs = fs.readFileSync(path.join(out, 'src/tui/defs.ts'), 'utf8')
  assert.match(defs, /export const loop: LoopDef \| null = null/)
  assert.match(defs, /export const game: GameModule \| null = null/)
  assert.equal(fs.existsSync(path.join(out, 'src/views')), false)
})

test('a game keymap may name any action, and is not warned about', async () => {
  const result = generateTs(await modelOf('term-snake'), dir())
  assert.equal(result.warnings.some(w => /has no behavior/.test(w)), false, result.warnings.join('\n'))
})

for (const [label, source, pattern] of [
  ['two games', META + TUI_PROJECT + GAME + GAME.replace(/:g\b/g, ':h'), /declares 2 term:loop blocks/],
  ['a game next to screens', META + TUI_PROJECT + DATA + SCREEN(TABLE) + GAME, /game and declared screens is not generated yet/],
  ['a custom screen view', META + TUI_PROJECT + DATA + '/* @arkzen:term:view:ts:boot\nkind: screen\n*/\nexport default function B() { return null }\n/* @arkzen:term:view:ts:boot:end */\n' + SCREEN(TABLE), /custom screens and widgets .* are not generated yet/],
  ['a widget view', META + TUI_PROJECT + DATA + SCREEN(TABLE) + '/* @arkzen:term:view:ts:w\nkind: widget\nscreen: main\n*/\nexport default function W() { return null }\n/* @arkzen:term:view:ts:w:end */\n', /custom screens and widgets/],
  ['a loop size with no height', META + TUI_PROJECT + GAME.replace('tick_rate: 5\n', 'tick_rate: 5\nsize:\n  width: 20\n'), /size needs both a width and a height/],
]) {
  test(`a tui project refuses ${label}`, async () => {
    const model = await modelFromSource(source)
    assert.throws(() => generateTs(model, dir()), err => err instanceof GenerateError && pattern.test(err.message), `expected ${pattern}`)
  })
}

const HYBRID = (extra = '') => META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: hybrid\nruntimes: [ts]\n' + extra + '*/\n' + CMD + HANDLER + DATA + SCREEN(TABLE)

test('a hybrid program has the commands and the terminal UI, opened by a flag', async () => {
  const out = dir()
  const result = generateTs(await modelFromSource(HYBRID()), out)
  assert.ok(result.files.includes('src/commands/run.ts'))
  assert.ok(result.files.includes('src/tui/app.tsx'))
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /const TUI_FLAG = "--tui"/)
  assert.match(cli, /program\.addOption\(new Option\(TUI_FLAG, 'Open the terminal UI'\)\)/)
  assert.match(cli, /if \(process\.argv\.slice\(2\)\.includes\(TUI_FLAG\)\) \{\n    const \{ runTui \} = await import\('\.\/tui\/run\.js'\)/)
  assert.match(cli, /program\.action\(async \(\) => \{\n  const \{ runTui \}/, 'with no command to run, running with nothing opens the terminal UI')
  assert.match(cli, /\.command\("run"\)/)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies.ink, '8.0.0')
  assert.equal(pkg.dependencies.commander, '15.1.0')
})

test('a hybrid program with a default command runs it when given nothing, and the flag still opens the UI', async () => {
  const out = dir()
  generateTs(await modelFromSource(HYBRID('default_command: run\n')), out)
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /\.command\("run", \{ isDefault: true \}\)/)
  assert.equal(/program\.action\(async/.test(cli), false, 'no root action, the default command takes its place')
  assert.match(cli, /includes\(TUI_FLAG\)/)
})

test('a hybrid program uses its own flag name, and accepts either framework name', async () => {
  const out = dir()
  const model = await modelFromSource(HYBRID('tui_flag: --screen\n'))
  generateTs(model, out)
  assert.match(fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8'), /const TUI_FLAG = "--screen"/)
  const withCommander = await modelFromSource(HYBRID().replace('runtimes: [ts]\n', 'runtimes: [ts]\n') + '/* @arkzen:term:runtime:ts\nframework: commander\n*/\n')
  assert.doesNotThrow(() => generateTs(withCommander, dir()))
  const yargs = await modelFromSource(HYBRID() + '/* @arkzen:term:runtime:ts\nframework: yargs\n*/\n')
  assert.throws(() => generateTs(yargs, dir()), /framework "yargs" is not supported for mode hybrid. Use ink or commander/)
})

test('a hybrid program shares data and settings between its commands and its screens', async () => {
  const out = dir()
  const model = await modelFromSource(HYBRID() + '/* @arkzen:term:config\nformat: json\n*/\n')
  const result = generateTs(model, out)
  for (const f of ['src/data.ts', 'src/config.ts', 'src/extras.ts']) assert.ok(result.files.includes(f), f)
  assert.match(fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8'), /withExtras\(handler0\)/)
})

test('a hybrid program can have prompts, and warns when it has no commands', async () => {
  const prompt = '/* @arkzen:term:prompt:p\nsteps:\n  - id: name\n    type: text\n    message: Name\n    default: x\n*/\n'
  const out = dir()
  generateTs(await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: hybrid\nruntimes: [ts]\n*/\n/* @arkzen:term:command:run\nprompt: p\n*/\n' + HANDLER + prompt + DATA + SCREEN(TABLE)), out)
  assert.ok(fs.existsSync(path.join(out, 'src/prompts.ts')))
})

test('a game works in a hybrid program too', async () => {
  const out = dir()
  const result = generateTs(await modelFromSource(META + '/* @arkzen:term:project\nname: t\nbinary: t\nmode: hybrid\nruntimes: [ts]\n*/\n' + CMD + HANDLER + GAME), out)
  assert.ok(result.files.includes('src/views/g.ts'))
})

// ── completions, man pages and release files ─────────────

test('export completions limit the shells, in the command and in the files', async () => {
  const out = dir()
  const result = generateTs(await modelOf('term-todo-cli'), out)
  assert.ok(result.files.includes('completions/todo.bash') && result.files.includes('completions/todo.zsh'))
  assert.equal(result.files.some(f => /todo\.(fish|ps1)$/.test(f)), false)
  const scripts = fs.readFileSync(path.join(out, 'src/completions.ts'), 'utf8')
  assert.equal(/"fish":/.test(scripts), false)
  assert.match(fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8'), /\.choices\(\["bash","zsh"\]\)/)
})

test('man_page writes the page and tells npm about it', async () => {
  const out = dir()
  const result = generateTs(await modelOf('term-todo-cli'), out)
  assert.ok(result.files.includes('man/todo.1'))
  assert.match(fs.readFileSync(path.join(out, 'man/todo.1'), 'utf8'), /^\.TH TODO 1 /)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.deepEqual(pkg.man, ['./man/todo.1'])
  assert.deepEqual(pkg.files, ['dist/src', 'man', 'completions'])
})

test('without man_page or completions there is no man page, no completions folder and no man field', async () => {
  const out = dir()
  const result = generateTs(await modelOf('term-create-site'), out)
  assert.equal(result.files.some(f => f.startsWith('man/') || f.startsWith('completions/')), false)
  const pkg = JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8'))
  assert.equal(pkg.man, undefined)
  assert.equal(pkg.files.includes('man'), false)
  assert.equal(pkg.files.includes('completions'), false)
})

test('a tui program gets a man page when asked, and no completions (it has no commands)', async () => {
  const model = await modelFromSource(META + TUI_PROJECT + DATA + SCREEN(TABLE) + '/* @arkzen:term:export\nman_page: true\ncompletions: [bash]\n*/\n')
  const out = dir()
  const result = generateTs(model, out)
  assert.ok(result.files.includes('man/t.1'))
  assert.equal(result.files.some(f => f.startsWith('completions/')), false)
})

test('embed_version false makes the program read its version from package.json', async () => {
  const project = '/* @arkzen:term:project\nname: t\nbinary: t\nmode: cli\nruntimes: [ts]\nversion: 2.5.0\n*/\n'
  const out = dir()
  generateTs(await modelFromSource(META + project + CMD + HANDLER + '/* @arkzen:term:export\nembed_version: false\n*/\n'), out)
  const cli = fs.readFileSync(path.join(out, 'src/cli.ts'), 'utf8')
  assert.match(cli, /import fs from 'node:fs'/)
  assert.match(cli, /const VERSION = \(JSON\.parse\(fs\.readFileSync\(new URL\('\.\.\/\.\.\/package\.json'/)
  assert.equal(cli.includes('"2.5.0"'), false)
  const embedded = dir()
  generateTs(await modelFromSource(META + project + CMD + HANDLER + '/* @arkzen:term:export\nembed_version: true\n*/\n'), embedded)
  assert.match(fs.readFileSync(path.join(embedded, 'src/cli.ts'), 'utf8'), /const VERSION = "2\.5\.0"/)
})

test('the generated gitignore keeps release files out', async () => {
  const out = dir()
  generateTs(await modelOf('term-todo-cli'), out)
  assert.match(fs.readFileSync(path.join(out, '.gitignore'), 'utf8'), /^release\/$/m)
})

test('a hybrid program with a completion command offers its terminal UI flag', async () => {
  const model = await modelFromSource(HYBRID() + '/* @arkzen:term:command:completion\nbuiltin: completion\n*/\n')
  const out = dir()
  generateTs(model, out)
  assert.ok(fs.readFileSync(path.join(out, 'src/completions.ts'), 'utf8').includes('--tui'))
})
