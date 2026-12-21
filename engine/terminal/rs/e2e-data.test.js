// Builds the data fixture and a second program (TOML settings, JSON storage, a regex rule, a named key, soft delete)
// with the real toolchain, and uses them across several runs, the way a person does. Skipped, with the reason, when
// cargo or the registry is not available.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { verifyCli } from '../common/verify.js'
import { generateRs } from './generator.js'
import { installAndBuildRs } from './build.js'
import { checkRsImports } from './checks.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-rs-data-'))
let skipReason = null
let tasks, tasksOut, tasksResult, keeper, keeperOut, keeperResult

const KEEPER = `/* @arkzen:meta
name: keeper
version: 1.0.0
description: Keeps books
auth: false
*/
/* @arkzen:term:project
name: keeper
binary: keeper
mode: cli
runtimes: [rs]
*/
/* @arkzen:term:config
file: keeper.toml
format: toml
env_prefix: KEEPER_
defaults:
  limit: 10
schema:
  limit: int
*/
/* @arkzen:term:data:books
storage: json
file: books.json
id: isbn
sort: -year
soft_delete: true
seed:
  - isbn: "111"
    title: Seeded
    year: 1999
fields:
  - name: isbn
    type: string
    required: true
    validate:
      regex: "^[0-9]{3}$"
  - name: title
    type: string
    required: true
    searchable: true
    display:
      label: Title
  - name: year
    type: int
    validate:
      min: 1000
      max: 2100
  - name: published
    type: date
  - name: kind
    type: choice
    choices: [novel, poetry]
  - name: tags
    type: tags
*/
/* @arkzen:term:command:add
description: Add a book
flags:
  - name: isbn
    type: string
  - name: title
    type: string
  - name: year
    type: string
  - name: published
    type: string
  - name: kind
    type: string
  - name: tags
    type: string
*/
/* @arkzen:term:command:find
description: Find books
args:
  - name: text
    type: string
*/
/* @arkzen:term:command:rm
description: Remove a book
args:
  - name: isbn
    type: string
    required: true
*/
/* @arkzen:term:command:settings
description: Show the settings
*/
/* @arkzen:term:handler:rs:add */
use crate::data::parse_input;

pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let mut record = Json::Object(vec![]);
    let fields = ctx.data("books")?.def.fields.clone();
    for f in &fields {
        match parse_input(f, &ctx.flag(f.name).str()) {
            Ok(Some(value)) => record.set(f.name, value),
            Ok(None) => {}
            Err(problem) => {
                ctx.err.line(problem);
                return ctx.exit(2);
            }
        }
    }
    let result = ctx.data("books")?.add(record);
    match result {
        Ok(saved) => {
            ctx.out.json(&saved);
            Ok(0)
        }
        Err(problems) => {
            ctx.err.line(problems.join("; "));
            ctx.exit(1)
        }
    }
}
/* @arkzen:term:handler:rs:add:end */
/* @arkzen:term:handler:rs:find */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let text = ctx.arg("text").str();
    let limit = ctx.config()?.get("limit").map(|v| v.i64()).unwrap_or(10);
    let rows: Vec<Json> = ctx.data("books")?.find(&text, None).into_iter().take(limit as usize).collect();
    ctx.out.json(&Json::Array(rows));
    Ok(0)
}
/* @arkzen:term:handler:rs:find:end */
/* @arkzen:term:handler:rs:rm */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let isbn = ctx.arg("isbn").str();
    if ctx.data("books")?.remove(isbn.as_str()) {
        Ok(0)
    } else {
        ctx.err.line("no such book");
        ctx.exit(1)
    }
}
/* @arkzen:term:handler:rs:rm:end */
/* @arkzen:term:handler:rs:settings */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let config = ctx.config()?.clone();
    ctx.out.json(&config);
    Ok(0)
}
/* @arkzen:term:handler:rs:settings:end */
`

async function build(model, out) {
  const result = generateRs(model, out)
  const steps = await installAndBuildRs(out)
  const bad = steps.find(s => s.status !== 'PASS')
  if (bad?.status === 'UNVERIFIED') { skipReason = `${bad.name}: ${bad.detail}`; return result }
  assert.equal(bad, undefined, JSON.stringify(bad))
  return result
}

before(async () => {
  const read = await readTatemono('term-rs-data')
  assert.equal(read.valid, true, read.errors.join('\n'))
  tasks = buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
  tasksOut = path.join(tmp, 'tasks')
  tasksResult = await build(tasks, tasksOut)
  if (skipReason) return
  const src = path.join(tmp, 'keeper-src')
  fs.mkdirSync(src, { recursive: true })
  fs.writeFileSync(path.join(src, 'core.tsx'), KEEPER)
  const readKeeper = await readTatemono(src)
  assert.equal(readKeeper.valid, true, readKeeper.errors.join('\n'))
  keeper = buildModel(readKeeper.parsed, { sourceDir: src })
  keeperOut = path.join(tmp, 'keeper')
  keeperResult = await build(keeper, keeperOut)
}, { timeout: 290_000 })

after(() => fs.rmSync(tmp, { recursive: true, force: true }))

// every test gets its own data and settings folders
let n = 0
function sandbox(prefix) {
  const root = path.join(tmp, `box${n++}`)
  const data = path.join(root, 'data'), config = path.join(root, 'config')
  fs.mkdirSync(config, { recursive: true })
  return { root, data, config, env: { NO_COLOR: '1', [`${prefix}_DATA_DIR`]: data, [`${prefix}_CONFIG_DIR`]: config } }
}
const exec = (r, box, args, env = {}) => run(r.launch.cmd, [...r.launch.prefix, ...args], { cwd: box.root, env: { ...process.env, ...box.env, ...env } })

test('rs data: the verifier finds nothing wrong in either program', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const [model, result] of [[tasks, tasksResult], [keeper, keeperResult]]) {
    const failed = (await verifyCli(model, result.launch)).filter(s => s.status === 'FAIL')
    assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
  }
})

test('rs data: records are kept between runs, numbered, searched, sorted and written as one JSON line each', async t => {
  if (skipReason) return t.skip(skipReason)
  const box = sandbox('RSTASKS')
  for (const title of ['buy milk', 'Walk dog', 'buy bread']) assert.match((await exec(tasksResult, box, ['add', title])).stdout, /^added \d\n$/)
  assert.equal((await exec(tasksResult, box, ['done', '2'])).stdout, 'done 2\n')
  const list = await exec(tasksResult, box, ['list'])
  assert.equal(list.stdout, 'id  title      done\n3   buy bread  false\n1   buy milk   false\n2   Walk dog   true\n', 'sorted by title, ignoring case')
  assert.equal((await exec(tasksResult, box, ['list', '--find', 'BUY'])).stdout.split('\n').length, 4)
  assert.equal((await exec(tasksResult, box, ['list', '--limit', '1'])).stdout.split('\n').length, 3)
  assert.equal(fs.readFileSync(path.join(box.data, 'tasks.jsonl'), 'utf8'), '{"id":1,"title":"buy milk","done":false}\n{"id":2,"title":"Walk dog","done":true}\n{"id":3,"title":"buy bread","done":false}\n')
  const missing = await exec(tasksResult, box, ['done', '9'])
  assert.equal(missing.code, 1)
  assert.equal(missing.stderr, 'no task 9\n')
})

test('rs data: settings come from defaults, then the YAML file, then the environment, then flags', async t => {
  if (skipReason) return t.skip(skipReason)
  const box = sandbox('RSTASKS')
  assert.deepEqual(JSON.parse((await exec(tasksResult, box, ['settings'])).stdout), { limit: 5, greeting: 'hello' })
  fs.writeFileSync(path.join(box.config, 'rstasks.yaml'), 'limit: 2\ngreeting: howdy\nextra:\n  - a\n  - b\n')
  assert.deepEqual(JSON.parse((await exec(tasksResult, box, ['settings'])).stdout), { limit: 2, greeting: 'howdy', extra: ['a', 'b'] })
  const env = JSON.parse((await exec(tasksResult, box, ['settings'], { RSTASKS_LIMIT: '1', RSTASKS_LOUD: 'yes' })).stdout)
  assert.equal(env.limit, 1)
  assert.equal(env.loud, true)
  for (const title of ['a', 'b', 'c', 'd']) await exec(tasksResult, box, ['add', title])
  assert.equal((await exec(tasksResult, box, ['list'])).stdout.trim().split('\n').length, 3, 'the file limit of 2 plus the header')
  assert.equal((await exec(tasksResult, box, ['list', '--limit', '3'], { RSTASKS_LIMIT: '1' })).stdout.trim().split('\n').length, 4, 'a flag beats the environment')
})

test('rs data: a broken settings file or data file is named in the error and exits 1', async t => {
  if (skipReason) return t.skip(skipReason)
  const box = sandbox('RSTASKS')
  fs.writeFileSync(path.join(box.config, 'rstasks.yaml'), 'limit: [oops')
  const badConfig = await exec(tasksResult, box, ['settings'])
  assert.equal(badConfig.code, 1)
  assert.match(badConfig.stderr, new RegExp(`^error: cannot read ${path.join(box.config, 'rstasks.yaml').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: `))
  fs.writeFileSync(path.join(box.config, 'rstasks.yaml'), 'limit: 3\n')
  fs.mkdirSync(box.data, { recursive: true })
  fs.writeFileSync(path.join(box.data, 'tasks.jsonl'), '{bad')
  const badData = await exec(tasksResult, box, ['list'])
  assert.equal(badData.code, 1)
  assert.match(badData.stderr, /^error: cannot read .*tasks\.jsonl: /)
})

test('rs data: with no override the files go where the platform keeps them (XDG)', async t => {
  if (skipReason) return t.skip(skipReason)
  const box = sandbox('RSTASKS')
  const xdgData = path.join(box.root, 'xdg-data'), xdgConfig = path.join(box.root, 'xdg-config')
  fs.mkdirSync(path.join(xdgConfig, 'rstasks'), { recursive: true })
  fs.writeFileSync(path.join(xdgConfig, 'rstasks', 'rstasks.yaml'), 'greeting: from xdg\n')
  const env = { XDG_DATA_HOME: xdgData, XDG_CONFIG_HOME: xdgConfig, RSTASKS_DATA_DIR: '', RSTASKS_CONFIG_DIR: '' }
  await exec(tasksResult, box, ['add', 'x'], env)
  assert.ok(fs.existsSync(path.join(xdgData, 'rstasks', 'tasks.jsonl')))
  assert.equal(JSON.parse((await exec(tasksResult, box, ['settings'], env)).stdout).greeting, 'from xdg')
})

test('rs data: JSON storage with seed records, a named key, validation, soft delete and a descending sort', async t => {
  if (skipReason) return t.skip(skipReason)
  const box = sandbox('KEEPER')
  const first = JSON.parse((await exec(keeperResult, box, ['find'])).stdout)
  assert.deepEqual(first, [{ isbn: '111', title: 'Seeded', year: 1999, tags: [] }], 'the seed is written on first use, with the declared defaults')
  assert.ok(fs.readFileSync(path.join(box.data, 'books.json'), 'utf8').startsWith('[\n  {\n    "isbn": "111"'), 'a JSON file is a pretty-printed list')
  const added = await exec(keeperResult, box, ['add', '--isbn', '222', '--title', 'Second', '--year', '2005', '--published', '2005-02-28', '--kind', 'novel', '--tags', 'a, b'])
  assert.equal(added.code, 0, added.stderr)
  assert.deepEqual(JSON.parse(added.stdout), { isbn: '222', title: 'Second', year: 2005, published: '2005-02-28', kind: 'novel', tags: ['a', 'b'] })
  const years = JSON.parse((await exec(keeperResult, box, ['find'])).stdout).map(b => b.year)
  assert.deepEqual(years, [2005, 1999], 'sort: -year')
  const refuse = async (args, message, code = 1) => {
    const r = await exec(keeperResult, box, ['add', ...args])
    assert.equal(r.code, code, r.stdout)
    assert.match(r.stderr, message)
  }
  await refuse(['--isbn', 'abc', '--title', 'T'], /isbn does not match \^\[0-9\]\{3\}\$/)
  await refuse(['--isbn', '333'], /Title is required/)
  await refuse(['--isbn', '333', '--title', 'T', '--year', '3000'], /year must be at most 2100/)
  await refuse(['--isbn', '333', '--title', 'T', '--year', 'x'], /year must be a whole number/, 2)
  await refuse(['--isbn', '333', '--title', 'T', '--published', '2026-02-30'], /published must be a date like 2026-01-31/)
  await refuse(['--isbn', '333', '--title', 'T', '--kind', 'essay'], /kind must be one of: novel, poetry/)
  await refuse(['--isbn', '111', '--title', 'T'], /isbn "111" is already used/)
  assert.equal((await exec(keeperResult, box, ['rm', '111'])).code, 0)
  assert.equal((await exec(keeperResult, box, ['rm', '111'])).code, 1, 'a removed book is gone')
  assert.deepEqual(JSON.parse((await exec(keeperResult, box, ['find'])).stdout).map(b => b.isbn), ['222'])
  assert.match(fs.readFileSync(path.join(box.data, 'books.json'), 'utf8'), /"deleted": true/, 'soft delete keeps the record in the file')
  assert.equal((await exec(keeperResult, box, ['add', '--isbn', '111', '--title', 'Again'])).code, 0, 'the key of a deleted book can be used again')
})

test('rs data: TOML settings keep their order and the environment sets a typed setting', async t => {
  if (skipReason) return t.skip(skipReason)
  const box = sandbox('KEEPER')
  fs.writeFileSync(path.join(box.config, 'keeper.toml'), 'zebra = 1\nlimit = 3\n\n[table]\nname = "x"\n')
  const settings = (await exec(keeperResult, box, ['settings'])).stdout
  assert.deepEqual(Object.keys(JSON.parse(settings)), ['limit', 'zebra', 'table'])
  assert.equal(JSON.parse(settings).limit, 3)
  assert.equal(JSON.parse((await exec(keeperResult, box, ['settings'], { KEEPER_LIMIT: '8' })).stdout).limit, 8)
  fs.writeFileSync(path.join(box.config, 'keeper.toml'), 'limit = ')
  assert.equal((await exec(keeperResult, box, ['settings'])).code, 1)
})

test('rs data: the program\'s own cargo tests (data, config, prompts of both variants) pass and nothing refers to Pluffy', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const [dir, result] of [[tasksOut, tasksResult], [keeperOut, keeperResult]]) {
    const tested = await run('cargo', ['test', '--quiet', '--color', 'never'], { cwd: dir, timeoutMs: 280_000 })
    assert.equal(tested.code, 0, tested.stdout + tested.stderr)
    assert.match(tested.stdout, /test result: ok\. \d+ passed/)
    assert.deepEqual(checkRsImports(dir, { crateName: result.crate, declared: result.declared }), [])
  }
})

test('rs data: both programs build with no compiler warning', async t => {
  if (skipReason) return t.skip(skipReason)
  for (const dir of [tasksOut, keeperOut]) {
    fs.utimesSync(path.join(dir, 'src', 'lib.rs'), new Date(), new Date())
    const built = await run('cargo', ['build', '--color', 'never'], { cwd: dir, timeoutMs: 280_000 })
    assert.equal(built.code, 0, built.stderr)
    assert.doesNotMatch(built.stderr, /warning/, built.stderr)
  }
})
