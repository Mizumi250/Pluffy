import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generateRs, checkSupportedRs, crateNameFor, packageNameFor, rs, CLAP_REQUIREMENT } from './generator.js'
import { GenerateError } from '../ts/generator.js'
import { checkRsImports, usedRoots } from './checks.js'
import { classifyCargoFailure } from './build.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-rs-'))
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
const PROJECT = (extra = '', mode = 'cli') => `/* @arkzen:term:project\nname: tool\nbinary: my-tool\nmode: ${mode}\nruntimes: [rs]\n${extra}*/\n`
const CMD = '/* @arkzen:term:command:run\ndescription: Run\n*/\n'
const HANDLER = '/* @arkzen:term:handler:rs:run */\npub fn handler(ctx: &mut Ctx) -> Result<i32> {\n    ctx.out.line("hi");\n    Ok(0)\n}\n/* @arkzen:term:handler:rs:run:end */\n'
const MINIMAL = META + PROJECT() + CMD + HANDLER

test('the rs fixture generates the project layout and nothing refers to Pluffy', async () => {
  const out = dir()
  const result = generateRs(await modelOf('term-rs-features'), out)
  for (const f of ['Cargo.toml', 'README.md', '.gitignore', 'src/main.rs', 'src/lib.rs', 'src/cli.rs', 'src/runtime.rs', 'src/commands/greet.rs', 'src/commands/db_migrate.rs', 'src/commands/mod.rs', 'src/scripts/text.rs', 'src/scripts/mod.rs', 'src/completions.rs', 'tests/examples.rs', 'tests/text.rs']) {
    assert.ok(fs.existsSync(path.join(out, f)), `${f} should exist`)
    assert.ok(result.files.includes(f), `${f} should be listed`)
  }
  for (const f of result.files) {
    const text = fs.readFileSync(path.join(out, f), 'utf8')
    assert.doesNotMatch(text, /arkzen|pluffy/i, `${f} refers to Pluffy`)
  }
  assert.deepEqual(checkRsImports(out, { crateName: result.crate, declared: result.declared }), [])
})

test('Cargo.toml pins clap below the edition 2024 release and names the lib and the bin', async () => {
  const out = dir()
  generateRs(await modelOf('term-rs-features'), out)
  const toml = fs.readFileSync(path.join(out, 'Cargo.toml'), 'utf8')
  assert.ok(toml.includes(`version = "${CLAP_REQUIREMENT}"`))
  assert.match(toml, /default-features = false/)
  assert.match(toml, /\[\[bin\]\]\nname = "rsfeatures"/)
  assert.match(toml, /\[lib\]\nname = "rsfeatures"/)
  assert.match(toml, /rust-version = "1\.74"/)
  assert.match(toml, /regex = /, 'this fixture has /regex/ expectations')
})

test('cli.rs carries aliases, hidden, deprecated, a switch that is on by default, env, choices and the default command', async () => {
  const out = dir()
  generateRs(await modelOf('term-rs-features'), out)
  const cli = fs.readFileSync(path.join(out, 'src/cli.rs'), 'utf8')
  assert.match(cli, /\.visible_alias\("m"\)/)
  assert.match(cli, /\.hide\(true\)/)
  assert.match(cli, /deprecated: Some\("use status instead"\)/)
  assert.match(cli, /Arg::new\("no-color"\)\.long\("no-color"\)/)
  assert.match(cli, /negate: Some\("no-color"\)/)
  assert.match(cli, /\.env\("GREET_STYLE"\)/)
  assert.match(cli, /PossibleValuesParser::new\(\["staging", "prod"\]\)/)
  assert.match(cli, /default_command: Some\("status"\)/)
  assert.match(cli, /handler: Some\(commands::db_migrate::handler\)/)
  assert.match(cli, /^\/\/ Generated/)
})

test('a handler file keeps the block verbatim under the runtime import', async () => {
  const out = dir()
  generateRs(await modelOf('term-rs-features'), out)
  const greet = fs.readFileSync(path.join(out, 'src/commands/greet.rs'), 'utf8')
  assert.match(greet, /^#!\[allow\(unused_imports\)\]\nuse crate::runtime::\*;/)
  assert.match(greet, /use crate::scripts::text::shout;/)
  assert.match(greet, /pub fn handler\(ctx: &mut Ctx\) -> Result<i32>/)
})

test('without a /regex/ expectation the example test needs no regex crate', async () => {
  const model = await modelFromSource(META + PROJECT() + '/* @arkzen:term:command:run\ndescription: Run\nexamples:\n  - cmd: run\n    expect_stdout: hi\n*/\n' + HANDLER)
  const out = dir()
  generateRs(model, out)
  assert.doesNotMatch(fs.readFileSync(path.join(out, 'Cargo.toml'), 'utf8'), /regex/)
  const test = fs.readFileSync(path.join(out, 'tests/examples.rs'), 'utf8')
  assert.doesNotMatch(test, /regex::/)
  assert.match(test, /text\.contains\(expectation\)/)
  assert.match(test, /env!\("CARGO_BIN_EXE_my-tool"\)/)
})

test('the completion command gets a script module, and a man page is written when asked for', async () => {
  const model = await modelFromSource(META + PROJECT() + CMD + HANDLER + '/* @arkzen:term:command:completion\ndescription: Completions\nbuiltin: completion\n*/\n/* @arkzen:term:export\nplatforms: [linux-x64]\nformats: [source]\nman_page: true\n*/\n')
  const out = dir()
  const result = generateRs(model, out)
  assert.ok(result.files.includes('man/my-tool.1'))
  assert.ok(result.files.includes('completions/my-tool.bash'))
  const mod = fs.readFileSync(path.join(out, 'src/completions.rs'), 'utf8')
  for (const shell of ['bash', 'zsh', 'fish', 'powershell']) assert.match(mod, new RegExp(`"${shell}" => Some\\(r#+"`))
  assert.match(fs.readFileSync(path.join(out, 'src/cli.rs'), 'utf8'), /fn builtin_completion/)
  assert.doesNotMatch(fs.readFileSync(path.join(out, 'src/cli.rs'), 'utf8'), /fn builtin_version/)
})

test('what the rs runtime cannot do yet is refused with the reason, not left out silently', async () => {
  const refuse = async (source, pattern) => {
    const model = await modelFromSource(source)
    const { errors } = checkSupportedRs(model)
    assert.ok(errors.some(e => pattern.test(e)), `expected ${pattern}, got ${JSON.stringify(errors)}`)
    assert.throws(() => generateRs(model, dir()), error => error instanceof GenerateError && pattern.test(error.message))
  }
  await refuse(META + PROJECT('', 'tui') + '/* @arkzen:term:screen:main\ntitle: Main\npanes:\n  - widget: status\n*/\n', /screens read term:data/)
  await refuse(META + PROJECT('', 'hybrid') + CMD + HANDLER + '/* @arkzen:term:screen:main\ntitle: Main\npanes:\n  - widget: status\n*/\n', /screens read term:data/)
  await refuse(MINIMAL + '/* @arkzen:term:data:items\nstorage: sqlite\nfields:\n  - name: title\n    type: string\n*/\n', /sqlite/)
  await refuse(META + PROJECT() + CMD + '/* @arkzen:term:handler:rs:run */\nfn run() {}\n/* @arkzen:term:handler:rs:run:end */\n', /pub fn handler\(ctx: &mut Ctx\)/)
  await refuse(META + PROJECT() + '/* @arkzen:term:runtime:rs\nframework: structopt\n*/\n' + CMD + HANDLER, /framework "structopt"/)
})

test('a terminal UI is generated: ratatui in Cargo.toml, the tui modules, and a main that opens it', async () => {
  const data = '/* @arkzen:term:data:items\nstorage: json\nfile: items.json\nfields:\n  - name: title\n    type: string\n*/\n'
  const screen = '/* @arkzen:term:screen:main\ntitle: Main\nlayout: rows\npanes:\n  - widget: table\n    data: items\n*/\n'
  const model = await modelFromSource(META + PROJECT('', 'tui') + data + screen)
  const out = dir()
  const result = generateRs(model, out)
  for (const f of ['src/tui/app.rs', 'src/tui/defs.rs', 'src/tui/run.rs', 'src/tui/mod.rs']) assert.ok(result.files.includes(f), f)
  assert.match(fs.readFileSync(path.join(out, 'Cargo.toml'), 'utf8'), /ratatui = /)
  assert.match(fs.readFileSync(path.join(out, 'src/cli.rs'), 'utf8'), /run_tui\(\)/)
  assert.match(fs.readFileSync(path.join(out, 'src/lib.rs'), 'utf8'), /pub mod tui;/)
  assert.ok(result.declared.includes('ratatui') && result.declared.includes('crossterm'))
  const cli = await modelFromSource(MINIMAL)
  assert.doesNotMatch(fs.readFileSync(path.join(generateRs(cli, dir()).outDir, 'Cargo.toml'), 'utf8'), /ratatui/)
})

test('a folder that is not ours is left alone, and the tatemono folder is never the output', async () => {
  const model = await modelFromSource(MINIMAL)
  const foreign = dir()
  fs.mkdirSync(foreign, { recursive: true })
  fs.writeFileSync(path.join(foreign, 'keep.txt'), 'mine')
  assert.throws(() => generateRs(model, foreign), /not empty and was not made by this generator/)
  assert.equal(fs.readFileSync(path.join(foreign, 'keep.txt'), 'utf8'), 'mine')
  assert.throws(() => generateRs(model, model.sourceDir), /overlaps the tatemono folder/)
})

test('a rebuild into our own folder keeps target and Cargo.lock and removes stale files', async () => {
  const model = await modelFromSource(MINIMAL)
  const out = dir()
  generateRs(model, out)
  fs.mkdirSync(path.join(out, 'target'), { recursive: true })
  fs.writeFileSync(path.join(out, 'target', 'x'), 'x')
  fs.writeFileSync(path.join(out, 'Cargo.lock'), 'lock')
  fs.writeFileSync(path.join(out, 'src', 'stale.rs'), 'stale')
  generateRs(model, out)
  assert.ok(fs.existsSync(path.join(out, 'target', 'x')))
  assert.ok(fs.existsSync(path.join(out, 'Cargo.lock')))
  assert.ok(!fs.existsSync(path.join(out, 'src', 'stale.rs')))
})

test('names: the crate and package are valid for hyphens, digits and reserved words', async () => {
  const named = async binary => modelFromSource(META + PROJECT().replace('binary: my-tool', `binary: ${binary}`) + CMD + HANDLER)
  assert.equal(crateNameFor(await named('my-tool')), 'my_tool')
  assert.equal(crateNameFor({ project: { binary: '2fast' } }), 'cli_2fast')
  assert.equal(crateNameFor(await named('std')), 'std_cli')
  assert.equal(crateNameFor(await named('clap')), 'clap_cli')
  assert.equal(packageNameFor(await named('my-tool')), 'my-tool')
})

test('rs() writes a Rust string literal for quotes, backslashes, newlines and control characters', () => {
  assert.equal(rs('a"b'), '"a\\"b"')
  assert.equal(rs('a\\b'), '"a\\\\b"')
  assert.equal(rs('l1\nl2\t'), '"l1\\nl2\\t"')
  assert.equal(rs('\u0001'), '"\\u{1}"')
  assert.equal(rs('日本語 ✓'), '"日本語 ✓"')
})

test('import checks: Pluffy, undeclared crates and missing modules are found', () => {
  assert.deepEqual(usedRoots('use std::io;\nuse crate::runtime::*;\n// use hidden::x;\nuse {serde, clap::Arg};\nextern crate regex;\n'), ['std', 'crate', 'serde', 'clap', 'regex'])
  const d = dir()
  fs.mkdirSync(path.join(d, 'src'), { recursive: true })
  fs.writeFileSync(path.join(d, 'src', 'a.rs'), 'use std::io;\nuse clap::Arg;\nuse serde::Serialize;\nuse pluffy_engine::x;\nmod inner;\nuse inner::y;\n')
  const problems = checkRsImports(d, { crateName: 'tool', declared: ['clap'] })
  assert.equal(problems.length, 2, problems.join('\n'))
  assert.ok(problems.some(p => /serde/.test(p)))
  assert.ok(problems.some(p => /pluffy_engine.*points at Pluffy/.test(p)))
})

const ASK = META + PROJECT() + '/* @arkzen:term:prompt:ask\nsteps:\n  - id: a\n    type: text\n    message: A\n    default: x\nfallback:\n  a:\n    flag: --a\n*/\n/* @arkzen:term:command:run\ndescription: Run\nprompt: ask\n*/\n' + HANDLER

test('prompts are generated: runtime, definitions, flags, a wrapper that asks before the handler', async () => {
  const model = await modelOf('term-rs-prompts')
  assert.deepEqual(checkSupportedRs(model).errors, [])
  const out = dir()
  const result = generateRs(model, out)
  for (const f of ['src/prompts.rs', 'src/prompt_defs.rs']) assert.ok(result.files.includes(f), f)
  assert.match(fs.readFileSync(path.join(out, 'src/lib.rs'), 'utf8'), /pub mod prompt_defs;\npub mod prompts;/)
  const cli = fs.readFileSync(path.join(out, 'src/cli.rs'), 'utf8')
  assert.match(cli, /fn prompted_survey\(ctx: &mut Ctx\) -> Result<i32> \{\n    ctx\.answers = prompts::run_prompt\(&prompt_defs::survey\(\), ctx\)\?;/)
  assert.match(cli, /handler: Some\(prompted_survey\)/)
  assert.match(cli, /Arg::new\("no-input"\)\.long\("no-input"\)/)
  assert.match(cli, /negate: Some\("no-ok"\), tristate: true/)
  assert.match(cli, /Arg::new\("age"\)\.long\("age"\)[^\n]*parse_float/)
  assert.match(cli, /Arg::new\("tags"\)\.long\("tags"\)[^\n]*value_delimiter/)
  assert.match(cli, /\.env\("RSSURVEY_NAME"\)/)
  assert.match(cli, /PossibleValuesParser::new\(\["red", "green", "blue"\]\)/)
  const defs = fs.readFileSync(path.join(out, 'src/prompt_defs.rs'), 'utf8')
  assert.match(defs, /pub fn survey\(\) -> PromptDef/)
  assert.match(defs, /default: Value::Int\(30\)/)
  assert.match(defs, /regex: Some\("\^\[a-z\]\+\$"\)/)
  assert.match(defs, /when: vec!\[\("color", Value::Str\("red"\.to_string\(\)\)\)\]/)
  assert.match(defs, /Fallback \{ id: "secret", flag: None, env: Some\("RSSURVEY_SECRET"\) \}/)
  assert.deepEqual(checkRsImports(out, { crateName: result.crate, declared: result.declared }), [])
})

test('only the crates a prompt needs are added: ctrlc always, rpassword for a password, regex for a regex rule', async () => {
  const toml = dir => fs.readFileSync(path.join(dir, 'Cargo.toml'), 'utf8')
  const full = dir(); generateRs(await modelOf('term-rs-prompts'), full)
  assert.match(toml(full), /ctrlc = ">=3\.4\.0, <3\.4\.6"/)
  assert.match(toml(full), /\[target\.'cfg\(windows\)'\.dependencies\]\n[^\n]*\nrpassword = "7"/, 'rpassword is for Windows only')
  assert.doesNotMatch(toml(full).split("[target.'cfg(windows)'.dependencies]")[0], /rpassword|rtoolbox/, 'and is not a dependency anywhere else')
  assert.match(toml(full), /\[dependencies\][\s\S]*regex = /)
  assert.doesNotMatch(toml(full).split('[dev-dependencies]')[1], /regex/, 'a runtime regex is not also a dev-dependency')
  assert.match(fs.readFileSync(path.join(full, 'src/prompts.rs'), 'utf8'), /#\[cfg\(windows\)\]\nfn read_hidden_without_stty\(\) -> String \{\n    rpassword::read_password\(\)/)

  const lean = dir(); generateRs(await modelFromSource(ASK), lean)
  assert.match(toml(lean), /ctrlc = /)
  assert.doesNotMatch(toml(lean), /rpassword|regex/)
  const prompts = fs.readFileSync(path.join(lean, 'src/prompts.rs'), 'utf8')
  assert.doesNotMatch(prompts, /rpassword::|regex::|HIDDEN|\/\/#/)

  const none = dir(); generateRs(await modelFromSource(MINIMAL), none)
  assert.doesNotMatch(toml(none), /ctrlc|rpassword/)
  assert.ok(!fs.existsSync(path.join(none, 'src/prompts.rs')))
  assert.doesNotMatch(fs.readFileSync(path.join(none, 'src/lib.rs'), 'utf8'), /prompts/)
})

test('a prompt flag that collides with a declared flag or argument is left out instead of breaking clap', async () => {
  const model = await modelFromSource(META + PROJECT() + '/* @arkzen:term:prompt:ask\nsteps:\n  - id: a\n    type: text\n    message: A\n    default: x\nfallback:\n  a:\n    flag: --taken\n*/\n/* @arkzen:term:command:run\ndescription: Run\nprompt: ask\nflags:\n  - name: taken\n    type: string\n*/\n' + HANDLER)
  const out = dir(); generateRs(model, out)
  const cli = fs.readFileSync(path.join(out, 'src/cli.rs'), 'utf8')
  assert.equal((cli.match(/Arg::new\("taken"\)/g) ?? []).length, 1)
})

test('the PossibleValuesParser import is only written when a choice list uses it', async () => {
  const withChoices = dir(); generateRs(await modelOf('term-rs-features'), withChoices)
  assert.match(fs.readFileSync(path.join(withChoices, 'src/cli.rs'), 'utf8'), /use clap::builder::PossibleValuesParser;/)
  const without = dir(); generateRs(await modelFromSource(MINIMAL), without)
  assert.doesNotMatch(fs.readFileSync(path.join(without, 'src/cli.rs'), 'utf8'), /PossibleValuesParser/)
})

const DATA = '/* @arkzen:term:data:items\nstorage: jsonl\nfields:\n  - name: title\n    type: string\n    required: true\n    validate:\n      regex: "^[a-z]+$"\n*/\n'
const CONFIG = format => `/* @arkzen:term:config\nfile: c.${format}\nformat: ${format}\ndefaults:\n  limit: 5\n*/\n`

test('data and config are generated: modules, definitions, and the traits a handler imports', async () => {
  const model = await modelOf('term-rs-data')
  assert.deepEqual(checkSupportedRs(model).errors, [])
  const out = dir()
  const result = generateRs(model, out)
  for (const f of ['src/data.rs', 'src/data_defs.rs', 'src/config.rs', 'src/config_def.rs']) assert.ok(result.files.includes(f), f)
  assert.match(fs.readFileSync(path.join(out, 'src/lib.rs'), 'utf8'), /pub mod config;\npub mod config_def;\npub mod data;\npub mod data_defs;/)
  const defs = fs.readFileSync(path.join(out, 'src/data_defs.rs'), 'utf8')
  assert.match(defs, /"tasks" => Some\(tasks\(\)\)/)
  assert.match(defs, /storage: Storage::Jsonl,\n\s+file: "tasks.jsonl"/)
  assert.match(defs, /sort: Some\("title"\)/)
  assert.match(defs, /Field \{ name: "done", ty: FieldType::Bool, required: false, default: Json::Bool\(false\)/)
  const config = fs.readFileSync(path.join(out, 'src/config_def.rs'), 'utf8')
  assert.match(config, /format: ConfigFormat::Yaml/)
  assert.match(config, /env_prefix: Some\("RSTASKS_"\)/)
  assert.match(config, /defaults: Json::Object\(vec!\[\("limit"\.to_string\(\), Json::Int\(5\)\)/)
  const handler = fs.readFileSync(path.join(out, 'src/commands/add.rs'), 'utf8')
  assert.match(handler, /use crate::config::CtxConfig as _;\nuse crate::data::CtxData as _;/)
  assert.deepEqual(checkRsImports(out, { crateName: result.crate, declared: result.declared }), [])
  const examples = fs.readFileSync(path.join(out, 'tests/examples.rs'), 'utf8')
  assert.match(examples, /const ENV_PREFIX: &str = "RSTASKS";/)
  assert.match(examples, /_DATA_DIR/)
})

test('the crates for settings files and rules are added only when used, with the transitive pins', async () => {
  const toml = d => fs.readFileSync(path.join(d, 'Cargo.toml'), 'utf8')
  const yaml = dir(); generateRs(await modelFromSource(MINIMAL + CONFIG('yaml')), yaml)
  assert.match(toml(yaml), /serde_yaml = "0\.9"/)
  assert.match(toml(yaml), /serde = ">=1\.0\.190, <1\.0\.220"/)
  assert.match(toml(yaml), /indexmap = ">=2\.0, <2\.10"/)
  assert.doesNotMatch(toml(yaml), /toml = |regex/)
  const toml1 = dir(); generateRs(await modelFromSource(MINIMAL + CONFIG('toml')), toml1)
  assert.match(toml(toml1), /toml = \{ version = ">=0\.8\.0, <0\.9", features = \["preserve_order"\] \}/)
  assert.doesNotMatch(toml(toml1), /serde_yaml/)
  const json = dir(); generateRs(await modelFromSource(MINIMAL + CONFIG('json')), json)
  assert.doesNotMatch(toml(json), /serde|indexmap|toml =/, 'JSON settings are read by the generated parser')
  const rule = dir(); generateRs(await modelFromSource(MINIMAL + DATA), rule)
  assert.match(toml(rule), /\[dependencies\][\s\S]*regex = /)
  assert.match(fs.readFileSync(path.join(rule, 'src/data.rs'), 'utf8'), /regex::Regex::new/)
  const plain = dir(); generateRs(await modelFromSource(MINIMAL + DATA.replace(/    validate:\n      regex: "\^\[a-z\]\+\$"\n/, '')), plain)
  assert.doesNotMatch(toml(plain), /regex/)
  assert.doesNotMatch(fs.readFileSync(path.join(plain, 'src/data.rs'), 'utf8'), /regex::|\/\/#/)
  const cfgText = fs.readFileSync(path.join(json, 'src/config.rs'), 'utf8')
  assert.doesNotMatch(cfgText, /serde_yaml::|toml::|\/\/#/)
})

test('a program with no data and no config has neither module', async () => {
  const out = dir(); generateRs(await modelFromSource(MINIMAL), out)
  for (const f of ['data.rs', 'data_defs.rs', 'config.rs', 'config_def.rs']) assert.ok(!fs.existsSync(path.join(out, 'src', f)), f)
  assert.doesNotMatch(fs.readFileSync(path.join(out, 'src/commands/run.rs'), 'utf8'), /CtxData|CtxConfig/)
})

test('a scaffolder is generated: assets compiled in, a wrapper that asks then renders, and --force', async () => {
  const model = await modelOf('term-rs-site')
  assert.deepEqual(checkSupportedRs(model).errors, [])
  const out = dir()
  const result = generateRs(model, out)
  for (const f of ['src/assets.rs', 'src/scaffold.rs', 'assets/templates/index.html']) assert.ok(result.files.includes(f), f)
  assert.match(fs.readFileSync(path.join(out, 'src/lib.rs'), 'utf8'), /pub mod assets;[\s\S]*pub mod scaffold;/)
  assert.match(fs.readFileSync(path.join(out, 'src/assets.rs'), 'utf8'), /\("templates\/index\.html", include_bytes!\("\.\.\/assets\/templates\/index\.html"\)\)/)
  assert.equal(fs.readFileSync(path.join(out, 'assets/templates/index.html'), 'utf8'), fs.readFileSync(path.join(model.sourceDir, 'assets/templates/index.html'), 'utf8'))
  const cli = fs.readFileSync(path.join(out, 'src/cli.rs'), 'utf8')
  assert.match(cli, /use crate::scaffold::\{self, Template\};/)
  assert.match(cli, /fn scaffolded_create\(ctx: &mut Ctx\) -> Result<i32> \{\n    ctx\.answers = prompts::run_prompt\(&prompt_defs::site\(\), ctx\)\?;\n    scaffold::run\(ctx, &\[Template \{ source: "templates\/index\.html", target: "\{\{name\}\}\/index\.html", variables: &\["name", "style", "title"\] \}\]\)/)
  assert.match(cli, /Arg::new\("force"\)\.long\("force"\)/)
  assert.match(cli, /handler: Some\(scaffolded_create\)/)
  assert.ok(!fs.existsSync(path.join(out, 'src/commands')), 'a scaffolder has no handler file')
  assert.deepEqual(checkRsImports(out, { crateName: result.crate, declared: result.declared }), [])
})

test('a program with a handler for its prompting command does not scaffold, and one without assets has no assets module', async () => {
  const withHandler = dir(); generateRs(await modelFromSource(ASK), withHandler)
  assert.ok(!fs.existsSync(path.join(withHandler, 'src/scaffold.rs')))
  assert.ok(!fs.existsSync(path.join(withHandler, 'src/assets.rs')))
  assert.doesNotMatch(fs.readFileSync(path.join(withHandler, 'src/lib.rs'), 'utf8'), /assets|scaffold/)
})

test('scaffolder mistakes are refused with the reason, like the other runtimes', async () => {
  const fresh = async change => {
    const model = structuredClone(await modelOf('term-rs-site'))
    change(model)
    return model
  }
  const twice = await fresh(m => m.commands.push({ ...structuredClone(m.commands[0]), name: 'other', leaf: 'other' }))
  assert.throws(() => generateRs(twice, dir()), /commands "create" and "other" would both write the same templates/)
  const missing = await fresh(m => { m.assets.templates[0].source = 'templates/nope.html' })
  assert.throws(() => generateRs(missing, dir()), /template source "templates\/nope\.html" does not exist/)
  const outside = await fresh(m => { m.assets.dest = '../elsewhere' })
  assert.throws(() => generateRs(outside, dir()), /dest "\.\.\/elsewhere" must be a folder inside the project/)
  const undeclared = await fresh(m => { m.commands[0].prompt = 'nothing' })
  assert.throws(() => generateRs(undeclared, dir()), /uses prompt "nothing", which is not declared/)
})

test('a dependency that needs a newer Rust is a failure, and only a network problem is "unverified"', () => {
  const tooNew = 'error: failed to download `rtoolbox v0.0.7`\n\nCaused by:\n  failed to download replaced source registry `crates-io`\n\nCaused by:\n  feature `edition2024` is required'
  assert.equal(classifyCargoFailure(tooNew).status, 'FAIL')
  assert.match(classifyCargoFailure(tooNew).hint, /needs a newer Rust/)
  assert.equal(classifyCargoFailure('error: failed to get `clap` as a dependency\n  Could not resolve host: index.crates.io').status, 'UNVERIFIED')
  assert.equal(classifyCargoFailure('error[E0308]: mismatched types').status, 'FAIL')
})
