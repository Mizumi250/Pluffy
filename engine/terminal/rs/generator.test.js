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
  await refuse(META + PROJECT('', 'tui') + '/* @arkzen:term:screen:main\ntitle: Main\npanes:\n  - widget: status\n*/\n', /mode: tui/)
  await refuse(META + PROJECT('', 'hybrid') + CMD + HANDLER + '/* @arkzen:term:screen:main\ntitle: Main\npanes:\n  - widget: status\n*/\n', /mode: hybrid/)
  await refuse(META + PROJECT() + '/* @arkzen:term:prompt:ask\nsteps:\n  - id: a\n    type: text\n    message: A\n*/\n/* @arkzen:term:command:run\ndescription: Run\nprompt: ask\n*/\n' + HANDLER, /prompts/)
  await refuse(MINIMAL + '/* @arkzen:term:config\nfile: c.json\nformat: json\n*/\n', /term:config/)
  await refuse(MINIMAL + '/* @arkzen:term:data:items\nstorage: json\nfields:\n  - name: title\n    type: string\n*/\n', /term:data/)
  await refuse(META + PROJECT() + CMD + '/* @arkzen:term:handler:rs:run */\nfn run() {}\n/* @arkzen:term:handler:rs:run:end */\n', /pub fn handler\(ctx: &mut Ctx\)/)
  await refuse(META + PROJECT() + '/* @arkzen:term:runtime:rs\nframework: structopt\n*/\n' + CMD + HANDLER, /framework "structopt"/)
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
