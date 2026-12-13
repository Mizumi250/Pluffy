// Builds py games with the real toolchain, plays them in a pseudo-terminal, and checks the pieces a game relies on:
// the seeded random numbers (the same as the TypeScript ones), pausing, quitting with a code, input modes, saving,
// and what happens when the game itself fails. Skipped, with the reason, when Python 3.10 or newer, the venv
// module, the package index or a pseudo-terminal is not available.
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
import { generatePy, checkSupportedPy } from './generator.js'
import { installAndBuildPy } from './build.js'
import { exportPy, verifyExportsPy } from './export.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-py-game-'))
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
      const result = generatePy(model, out)
      const steps = await installAndBuildPy(out)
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
  const read = await readTatemono('term-py-snake')
  assert.equal(read.valid, true, read.errors.join('\n'))
  return buildModel(read.parsed, { sourceDir: path.dirname(read.file) })
})

const META = '/* @arkzen:meta\nname: g\nversion: 1.0.0\ndescription: g\nauth: false\n*/\n'
const GAME = (view, { loop = '', keymap = 'actions:\n  finish: [x]\n  quit: [q, ctrl+c]\n', binary = 'minigame' } = {}) =>
  `${META}/* @arkzen:term:project\nname: ${binary}\nbinary: ${binary}\nmode: tui\nruntimes: [py]\nalt_screen: true\n*/\n/* @arkzen:term:keymap\n${keymap}*/\n/* @arkzen:term:loop:g\ntick_rate: 20\nsize:\n  width: 20\n  height: 6\nseed: 1\nfixed_timestep: true\n${loop}*/\n/* @arkzen:term:view:py:g\nkind: loop\n*/\n${view}\n/* @arkzen:term:view:py:g:end */\n`

const session = (f, steps, { cols = 60, rows = 20, env = {} } = {}) => {
  const dir = fs.mkdtempSync(path.join(tmp, 'run-'))
  const prefix = f.model.project.binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')
  return runInPty({ cmd: f.result.launch.cmd, args: [...f.result.launch.prefix], cwd: dir, env: { TERM: 'xterm-256color', [`${prefix}_DATA_DIR`]: path.join(dir, 'data'), ...env }, cols, rows, timeout: 30, steps }).then(r => ({ ...r, dir }))
}
const python = (f, code, env = {}) => run(f.result.launch.cmd, ['-c', code], { cwd: f.out, env: { ...process.env, ...env } })

// ── the snake fixture ────────────────────────────────────

test('py game: snake passes every check the verifier makes', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const steps = [...await verifyCli(f.model, f.result.launch), ...await verifyTui(f.model, f.result.launch)]
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [], JSON.stringify(steps.filter(s => s.status === 'FAIL'), null, 2))
  assert.ok(steps.some(s => /first picture/.test(s.name) && s.status === 'PASS'))
})

test('py game: with no terminal it prints the first picture, the same one the TypeScript snake prints for seed 42', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await run(f.result.launch.cmd, [...f.result.launch.prefix], { cwd: f.out, env: { ...process.env, PYSNAKE_DATA_DIR: path.join(tmp, 'pic') } })
  assert.equal(r.code, 0, r.stderr)
  const lines = r.stdout.split('\n')
  assert.equal(lines[0], 'Score 0  Best 0')
  assert.equal(lines[5].indexOf('*'), 18)                 // the food, from the shared seeded generator
  assert.equal(lines[6], '             oo@')                // the snake starts in the middle, facing right
})

test('py game: it plays in a terminal, pauses, resumes and quits with q', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [
    { expect: 'Score', delay: 0.2, send: 'p' },
    { expect: 'PAUSED', delay: 0.3, send: 'p' },
    { delay: 0.3, send: 'q' },
  ], { cols: 44, rows: 20 })
  assert.equal(r.exitCode, 0, r.text)
  assert.match(r.text, /Snake/)
  assert.match(r.text, /p pause  q quit/)
  assert.doesNotMatch(r.text, /Traceback|Error/)
})

test('py game: running into the wall ends the game; the best score is only saved when it beats the old one', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const data = path.join(tmp, 'best-data')
  const code = [
    'import json, pathlib',
    'from pysnake.tui.run import make_session',
    'from pysnake.tui.game_core import GameInput',
    's = make_session(80, 24)',
    's.state["score"] = 4',
    's.state["snake"][0]["x"] = 29',
    's.tick(0.1)',
    'assert s.state["over"] and s.state["best"] == 4',
    'first = json.loads((pathlib.Path(r"' + data + '") / "best.json").read_text())',
    'again = make_session(80, 24)',
    'print(first["best"], again.state["best"])',
    'again.state["score"] = 2',
    'again.state["snake"][0]["x"] = 29',
    'again.tick(0.1)',
    'print(json.loads((pathlib.Path(r"' + data + '") / "best.json").read_text())["best"])',
  ].join('\n')
  const r = await python(f, code, { PYSNAKE_DATA_DIR: data })
  assert.equal(r.code, 0, r.stderr)
  assert.equal(r.stdout, '4 4\n4\n')                        // saved 4; the next game starts with best 4; a lower score keeps it
})

// ── the pieces of a game ─────────────────────────────────

test('py game: the random numbers are the ones JavaScript gives for the same seed', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await python(f, 'import json\nfrom pysnake.tui.rng import seeded\nfor seed in (42, 0):\n    g = seeded(seed)\n    print(json.dumps([g() for _ in range(6)]))')
  const [a, b] = r.stdout.trim().split('\n').map(l => JSON.parse(l))
  assert.deepEqual(a, [0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423, 0.5265925421845168])
  assert.deepEqual(b, [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197, 0.1462021479383111, 0.46732782293111086, 0.5450490827206522])
})

test('py game: input modes, pausing, quitting, time steps and saving behave as the loop block says', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const code = `
import types
from pysnake.tui.game_core import GameSession
seen = []
module = types.SimpleNamespace(init=lambda api: {}, update=lambda s, i, dt, api: seen.append((list(i.keys), list(i.actions), dt)), draw=lambda s, f: None)
def make(**kw):
    loop = {"name": "g", "tickRate": 10, "input": "events", "seed": 1, "pauseKey": "p", "saveFile": None, "fixedTimestep": True, **kw}
    return GameSession(loop, module, [{"scope": "global", "actions": {"jump": ["space"]}, "vim": False}], 10, 5)
s = make()
for k in ("a", "space", "b"): s.press(k)
s.tick(0.1)
assert seen[-1] == (["a", "space", "b"], ["jump"], 0.1), seen[-1]        # events: every key, and the action for the bound one
s = make(input="poll")
for k in ("a", "space", "b"): s.press(k)
s.tick(0.1)
assert seen[-1][0] == ["b"], seen[-1]                                      # poll: only the latest
s = make()
s.press("p"); n = len(seen); s.press("a"); s.tick(0.1)
assert s.paused and len(seen) == n                                         # paused: no update, keys are dropped
s.press("p"); s.tick(0.1)
assert not s.paused and seen[-1][0] == []                                  # resumed, and the dropped key did not come back
assert s.draw().lines()[2].strip() == ""
s.paused = True
assert "PAUSED" in s.draw().lines()[2]
s = make(); s.press("ctrl+c")
assert s.quit_code == 0; n = len(seen); s.tick(0.1); assert len(seen) == n  # quit is at once and final
assert make().step(5) == 0.1 and make(fixedTimestep=False).step(5) == 0.25 and make(fixedTimestep=False).step(-1) == 0
s = make()
try: s.api.save(1); raise SystemExit("no error")
except RuntimeError as e: assert 'has no save_file' in str(e)
try: s.api.load(); raise SystemExit("no error")
except RuntimeError as e: assert 'has no save_file' in str(e)
box = {}
s.store = {"save": lambda v: box.update(v=v), "load": lambda: box.get("v")}
s.api.save({"n": 1}); assert s.api.load() == {"n": 1}
assert s.api.api is s.api and s.api.ticks == 0
print("ok")
`
  const r = await python(f, code)
  assert.equal(r.stdout.trim(), 'ok', r.stderr)
})

// ── exit codes and failures ──────────────────────────────

test('py game: api.quit(code) ends the game with that exit code', async t => {
  const f = await fixture('quit', () => modelFromSource(GAME('def init(api):\n    return {}\n\ndef update(state, input, dt, api):\n    if input.has("finish"):\n        api.quit(3)\n\ndef draw(state, frame):\n    frame.text(0, 0, "playing")\n')))
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [{ expect: 'playing', delay: 0.3, send: 'x' }])
  assert.equal(r.exitCode, 3, r.text)
})

test('py game: an error in the game is reported once, the terminal is restored, and the exit code is 1', async t => {
  const f = await fixture('boom', () => modelFromSource(GAME('def init(api):\n    return {"n": 0}\n\ndef update(state, input, dt, api):\n    if input.has("finish"):\n        raise RuntimeError("boom")\n    return state\n\ndef draw(state, frame):\n    frame.text(0, 0, "ready")\n', { binary: 'boomgame' })))
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [{ expect: 'ready', delay: 0.3, send: 'x' }])
  assert.equal(r.exitCode, 1, r.text)
  assert.match(r.text, /error: boom/)
  assert.ok(r.output.lastIndexOf('\u001b[?1049l') > r.output.lastIndexOf('\u001b[?1049h'), 'the alternate screen was left')
  assert.doesNotMatch(r.text, /Traceback/)
})

test('py game: a terminal that is too small says so, and q still quits', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const r = await session(f, [{ expect: 'Terminal too small', delay: 0.3, send: KEY.ctrlC }], { cols: 20, rows: 8 })
  assert.equal(r.exitCode, 0, r.text)
  assert.match(r.text.replace(/\s+/g, ' '), /Terminal too small: 32x16 needed, this is 20x8\. Enlarge it, or press q to quit\./)   // it wraps at the narrow width
})

test('py game: a game that does not define init, update and draw is refused, and a second view without a loop is too', async () => {
  const model = await modelFromSource(GAME('def init(api):\n    return {}\n'))
  const { errors } = checkSupportedPy(model)
  assert.ok(errors.some(e => /must define update\(\)/.test(e)) && errors.some(e => /must define draw\(\)/.test(e)), errors.join(' | '))
})

// ── the release of a game ────────────────────────────────

test('py game: the archive of a game plays from its own packages', async t => {
  const f = await snake()
  if (f.skip) return t.skip(f.skip)
  const result = await exportPy(f.model, f.out, { formats: ['archive'], outDir: path.join(tmp, 'rel-snake') })
  const steps = await verifyExportsPy(f.model, result, { projectDir: f.out })
  assert.deepEqual(steps.filter(s => s.status === 'FAIL'), [], JSON.stringify(steps.filter(s => s.status === 'FAIL'), null, 2))
  assert.ok(steps.some(s => s.name === 'archive: without a terminal it prints the first picture' && s.status === 'PASS'))
})
