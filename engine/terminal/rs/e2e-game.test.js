// Builds rs games with the real toolchain and plays them in a pseudo-terminal: the first picture with no terminal, pausing,
// quitting with a code, a game that panics, a terminal that is too small, and the seeded random numbers (the same as the
// TypeScript and Python ones). Skipped, with the reason, when cargo, the crate registry or a pseudo-terminal is not available.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { run } from '../common/run.js'
import { runInPty, ptyAvailable, KEY } from '../common/pty.js'
import { verifyCli, verifyTui } from '../common/verify.js'
import { generateRs, checkSupportedRs } from './generator.js'
import { installAndBuildRs, testRs } from './build.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-rs-game-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

async function modelFromSource(source) {
  const d = fs.mkdtempSync(path.join(tmp, 'src-'))
  fs.writeFileSync(path.join(d, 'core.tsx'), source)
  const read = await readTatemono(d)
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: d })
}

const built = new Map()
async function fixture(key, modelPromise) {
  if (!built.has(key)) {
    built.set(key, (async () => {
      const model = await modelPromise()
      const out = path.join(tmp, key)
      const result = generateRs(model, out)
      const steps = await installAndBuildRs(out)
      const bad = steps.find(s => s.status !== 'PASS')
      if (bad && bad.status === 'UNVERIFIED') return { skip: `${bad.name}: ${bad.detail}` }
      assert.equal(bad, undefined, JSON.stringify(bad))
      const can = await ptyAvailable()
      return { model, out, result, skip: can.ok ? null : can.reason }
    })())
  }
  return built.get(key)
}
const snake = () => fixture('snake', async () => {
  const read = await readTatemono('term-rs-snake')
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
})

const META = '/* @arkzen:meta\nname: g\nversion: 1.0.0\ndescription: g\nauth: false\n*/\n'
const IMPORTS = 'use crate::tui::frame::{Frame, Style};\nuse crate::tui::game_core::{Api, Input};\n'
const GAME = (view, { binary = 'minigame' } = {}) =>
  `${META}/* @arkzen:term:project\nname: ${binary}\nbinary: ${binary}\nmode: tui\nruntimes: [rs]\nalt_screen: true\n*/\n/* @arkzen:term:keymap\nactions:\n  finish: [x]\n  quit: [q, ctrl+c]\n*/\n/* @arkzen:term:loop:g\ntick_rate: 20\nsize:\n  width: 20\n  height: 6\nseed: 1\nfixed_timestep: true\n*/\n/* @arkzen:term:view:rs:g\nkind: loop\n*/\n${IMPORTS}${view}\n/* @arkzen:term:view:rs:g:end */\n`

const session = (f, steps, { cols = 60, rows = 20, env = {} } = {}) => {
  const dir = fs.mkdtempSync(path.join(tmp, 'run-'))
  const prefix = f.model.project.binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')
  return runInPty({ cmd: f.result.launch.cmd, args: [...f.result.launch.prefix], cwd: dir, env: { TERM: 'xterm-256color', [`${prefix}_DATA_DIR`]: path.join(dir, 'data'), ...env }, cols, rows, timeout: 30, steps }).then(r => ({ ...r, dir }))
}

test('rs game: snake passes every check the verifier makes', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const steps = [...await verifyCli(f.model, f.result.launch), ...await verifyTui(f.model, f.result.launch)]
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [], JSON.stringify(steps.filter(s => s.status === 'FAIL'), null, 2))
  assert.ok(steps.some(s => /first picture/.test(s.name) && s.status === 'PASS'))
})

test('rs game: with no terminal it prints the first picture, the same one the TypeScript and Python snakes print for seed 42', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await run(f.result.launch.cmd, [...f.result.launch.prefix], { cwd: f.out, env: { ...process.env, RSSNAKE_DATA_DIR: path.join(tmp, 'pic') } })
  assert.equal(r.code, 0, r.stderr)
  const lines = r.stdout.split('\n')
  assert.equal(lines[0], 'Score 0  Best 0')
  assert.equal(lines[5].indexOf('*'), 18)
  assert.equal(lines[6], '             oo@')
})

test('rs game: it plays in a terminal, pauses, resumes and quits with q', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Score', delay: 0.2, send: 'p' },
    { expect: 'PAUSED', delay: 0.3, send: 'p' },
    { delay: 0.3, send: 'q' },
  ], { cols: 44, rows: 20 })
  assert.equal(r.exitCode, 0, r.text)
  assert.match(r.text, /Snake/)
  assert.match(r.text, /p pause\s+q quit/)
  assert.doesNotMatch(r.text, /panicked/)
})

test('rs game: running into the wall ends the game, r starts again, and a game with no score to beat saves nothing', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'GAME OVER', delay: 0.3, send: 'r' },    // 15 steps at 12 a second reach the wall
    { delay: 0.6, send: 'q' },
  ], { cols: 44, rows: 20 })
  assert.equal(r.exitCode, 0, r.text)
  assert.match(r.text, /press r to restart/)
  assert.equal(fs.existsSync(path.join(r.dir, 'data', 'best.json')), false)
})

test('rs game: the unit tests in the tatemono pass, and the random numbers are the ones JavaScript gives for the same seed', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const test = path.join(f.out, 'tests', 'seed.rs')
  fs.writeFileSync(test, `use rssnake::tui::rng::Rng;\n#[test]\nfn the_same_numbers_as_javascript() {\n    let mut a = Rng::new(42);\n    let got: Vec<f64> = (0..6).map(|_| a.next()).collect();\n    assert_eq!(got, vec![0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423, 0.5265925421845168]);\n    let mut b = Rng::new(0);\n    assert_eq!(b.next(), 0.26642920868471265);\n}\n`)
  const step = await testRs(f.out)
  assert.equal(step.status, 'PASS', JSON.stringify(step))
})

test('rs game: api.quit(code) ends the game with that exit code', async t => {
  const f = await fixture('quit', () => modelFromSource(GAME('pub struct State;\n\npub fn init(_api: &mut Api) -> State {\n    State\n}\n\npub fn update(_s: &mut State, input: &Input, _dt: f64, api: &mut Api) {\n    if input.has("finish") {\n        api.quit(3);\n    }\n}\n\npub fn draw(_s: &State, frame: &mut Frame) {\n    frame.text(0, 0, "playing", Style::NONE);\n}\n')))
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [{ expect: 'playing', delay: 0.3, send: 'x' }])
  assert.equal(r.exitCode, 3, r.text)
})

test('rs game: a panic in the game leaves the alternate screen first, and the exit code is not 0', async t => {
  const f = await fixture('boom', () => modelFromSource(GAME('pub struct State;\n\npub fn init(_api: &mut Api) -> State {\n    State\n}\n\npub fn update(_s: &mut State, input: &Input, _dt: f64, _api: &mut Api) {\n    if input.has("finish") {\n        panic!("boom");\n    }\n}\n\npub fn draw(_s: &State, frame: &mut Frame) {\n    frame.text(0, 0, "ready", Style::NONE);\n}\n', { binary: 'boomgame' })))
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [{ expect: 'ready', delay: 0.3, send: 'x' }])
  assert.notEqual(r.exitCode, 0, r.text)
  assert.match(r.text, /boom/)
  assert.ok(r.output.lastIndexOf('\u001b[?1049l') > r.output.lastIndexOf('\u001b[?1049h'), 'the alternate screen was left')
})

test('rs game: a terminal that is too small says so, and q still quits', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [{ expect: 'Terminal too small', delay: 0.3, send: KEY.ctrlC }], { cols: 20, rows: 8 })
  assert.equal(r.exitCode, 0, r.text)
  assert.match(r.text.replace(/\s+/g, ' '), /Terminal too small: 32x16 needed, this is 20x8\. Enlarge it, or press q to quit\./)
})

test('rs game: a game that does not define State, init, update and draw is refused', async () => {
  const model = await modelFromSource(GAME('pub fn init(_api: &mut Api) {}\n'))
  const { errors } = checkSupportedRs(model)
  assert.ok(errors.some(e => /must define the game's state/.test(e)) && errors.some(e => /must define update\(\)/.test(e)) && errors.some(e => /must define draw\(\)/.test(e)), errors.join(' | '))
})
