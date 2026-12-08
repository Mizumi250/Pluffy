// Runs a built command line program the way a user would and reports what happened.
// `launch` is { cmd, prefix }: the program is started as `cmd ...prefix ...args`.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { run } from './run.js'
import { completionScript } from './completions.js'
import { shellsFor, COMPLETION_EXTENSION } from '../ts/options.js'
import { splitArgs, matchesExpectation } from './shell.js'

const clip = text => { const t = text.trim(); return t.length > 400 ? t.slice(0, 400) + ' ...' : t }
const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/

// Every run starts in a fresh empty folder, so a command that writes files cannot disturb the next
// run or the project being verified.
export async function inFreshDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-run-'))
  try { return await fn(dir) } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

// A program that keeps data or settings in files must never touch the real ones while it is verified.
export function sandboxEnv(binary, dir) {
  const name = binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')
  return { [`${name}_DATA_DIR`]: path.join(dir, '.data'), [`${name}_CONFIG_DIR`]: path.join(dir, '.config') }
}

function launcher(launch, env, timeoutMs, binary) {
  return args => inFreshDir(cwd => run(launch.cmd, [...launch.prefix, ...args], { cwd, env: { ...process.env, NO_COLOR: '1', ...(binary ? sandboxEnv(binary, cwd) : {}), ...env }, timeoutMs }))
}

// Returns steps: { name, status: PASS | FAIL, detail }
export async function verifyCli(model, launch, { timeoutMs = 30_000 } = {}) {
  const steps = []
  const exec = launcher(launch, {}, timeoutMs, model.project.binary)
  const add = (name, ok, detail) => steps.push({ name, status: ok ? 'PASS' : 'FAIL', detail: ok ? undefined : detail })

  const help = await exec(['--help'])
  add('--help', help.code === 0 && help.stdout.includes(model.project.binary), `exit ${help.code}\n${clip(help.stdout + help.stderr)}`)

  const version = await exec(['--version'])
  add('--version', version.code === 0 && version.stdout.trim() === model.project.version,
    `expected "${model.project.version}", got exit ${version.code} and "${clip(version.stdout + version.stderr)}"`)

  for (const c of model.commands) {
    const r = await exec([...c.path, '--help'])
    add(`${c.path.join(' ')} --help`, r.code === 0, `exit ${r.code}\n${clip(r.stdout + r.stderr)}`)
  }

  for (const c of model.commands) {
    for (const e of c.examples) {
      const label = `example: ${model.project.binary} ${e.cmd}`
      let args
      try { args = splitArgs(e.cmd) } catch (error) { add(label, false, error.message); continue }
      const r = await exec(args)
      const problems = []
      if (r.timedOut) problems.push('timed out')
      if (r.code !== e.expectExit) problems.push(`exit code ${r.code}, expected ${e.expectExit}`)
      if (e.expectStdout !== null && !matchesExpectation(r.stdout, e.expectStdout)) problems.push(`stdout did not match ${e.expectStdout}`)
      if (e.expectStderr !== null && !matchesExpectation(r.stderr, e.expectStderr)) problems.push(`stderr did not match ${e.expectStderr}`)
      add(label, problems.length === 0, `${problems.join('; ')}\nstdout: ${clip(r.stdout)}\nstderr: ${clip(r.stderr)}`)
    }
  }

  // No terminal, no color, a dumb TERM: the program must still work and must not print escape codes.
  const plain = await launcher(launch, { TERM: 'dumb', CI: '1' }, timeoutMs, model.project.binary)(['--help'])
  add('non-interactive run (no TTY, NO_COLOR, TERM=dumb)', plain.code === 0 && !ANSI.test(plain.stdout + plain.stderr), `exit ${plain.code}${ANSI.test(plain.stdout) ? ', output contains escape codes' : ''}`)

  return steps
}

// ── prompts ──────────────────────────────────────────────

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function whenHolds(step, answers) {
  if (!step.when) return true
  return Object.entries(step.when).every(([id, expected]) => Array.isArray(answers[id]) ? answers[id].includes(expected) : answers[id] === expected)
}

// Walks a prompt the way a person who only accepts defaults would, and says which questions come up,
// whether every one of them can be answered by pressing Enter, and what the first unanswerable one is.
export function simulateDefaults(prompt, { interactive }) {
  const answers = {}
  const asked = []
  let blocker = null
  for (const step of prompt.steps) {
    if (!whenHolds(step, answers)) continue
    asked.push(step)
    let value
    if (step.default !== undefined) value = step.default
    else if (interactive && step.type === 'confirm') value = true
    else if (interactive && (step.type === 'select' || step.type === 'autocomplete') && step.choices?.length) value = step.choices[0]
    if (step.type === 'autocomplete' && step.choices?.length && interactive) value = step.choices[0]
    if (value === undefined && step.type === 'multiselect' && interactive && !step.required) value = []
    if (value === undefined && step.required) { blocker ??= { step, reason: `"${step.id}" has no default and needs a typed answer` }; continue }
    if (interactive && step.type === 'editor') { blocker ??= { step, reason: `"${step.id}" opens an editor` }; continue }
    if (value !== undefined) answers[step.id] = value
  }
  return { asked, blocker }
}

const needsInput = c => c.args.some(a => a.required) || c.flags.some(f => f.required)

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function verifyPrompts(model, launch, { timeoutMs = 30_000 } = {}) {
  const steps = []
  const { runInPty, ptyAvailable, KEY } = await import('./pty.js')
  for (const c of model.commands) {
    const prompt = c.prompt && !c.builtin ? model.prompts.find(p => p.name === c.prompt) : null
    if (!prompt) continue
    const label = c.path.join(' ')
    const add = (what, status, detail) => steps.push({ name: `${label}: ${what}`, status, detail: status === 'PASS' ? undefined : detail })
    if (needsInput(c)) {
      add('prompt checks', 'UNVERIFIED', 'the command has required arguments or flags, so it cannot be started without them')
      continue
    }

    // 1. No terminal and no answers: it must not hang, and it must say what is missing.
    const plain = simulateDefaults(prompt, { interactive: false })
    const r = await inFreshDir(cwd => run(launch.cmd, [...launch.prefix, ...c.path], { cwd, env: { ...process.env, NO_COLOR: '1', ...sandboxEnv(model.project.binary, cwd) }, timeoutMs }))
    if (plain.blocker) {
      const ok = !r.timedOut && r.code !== 0 && r.stderr.includes(`missing value for "${plain.blocker.step.id}"`)
      add('without a terminal it names the missing input', ok ? 'PASS' : 'FAIL', `expected a non-zero exit and "missing value for \\"${plain.blocker.step.id}\\"", got exit ${r.code}${r.timedOut ? ' (timed out)' : ''}\nstderr: ${clip(r.stderr)}`)
    } else {
      add('without a terminal it runs on defaults', !r.timedOut && r.code === 0 ? 'PASS' : 'FAIL', `exit ${r.code}${r.timedOut ? ' (timed out)' : ''}\nstderr: ${clip(r.stderr)}`)
    }

    // 2 and 3. In a terminal: the first question appears and Ctrl+C leaves cleanly; then accept every default.
    const can = await ptyAvailable()
    const interactive = simulateDefaults(prompt, { interactive: true })
    if (!can.ok) { add('interactive run', 'UNVERIFIED', can.reason); continue }
    if (interactive.asked.length === 0) { add('interactive run', 'UNVERIFIED', 'no question applies without answers'); continue }
    const first = interactive.asked[0]
    const cancel = await inFreshDir(cwd => runInPty({ cmd: launch.cmd, args: [...launch.prefix, ...c.path], cwd, env: { NO_COLOR: '1', ...sandboxEnv(model.project.binary, cwd) }, timeout: timeoutMs / 1000, steps: [{ expect: escapeRegExp(first.message), send: KEY.ctrlC }] }))
    add('the first question appears and Ctrl+C exits with 130', cancel.ok ? (cancel.exitCode === 130 && !cancel.error ? 'PASS' : 'FAIL') : 'UNVERIFIED',
      cancel.ok ? `exit ${cancel.exitCode}${cancel.error ? `, ${cancel.error}` : ''}\n${clip(cancel.text)}` : cancel.unavailable)
    if (interactive.blocker) { add('accepting every default', 'UNVERIFIED', interactive.blocker.reason); continue }
    const full = await inFreshDir(cwd => runInPty({
      cmd: launch.cmd, args: [...launch.prefix, ...c.path], cwd, env: { NO_COLOR: '1', ...sandboxEnv(model.project.binary, cwd) }, timeout: timeoutMs / 1000,
      steps: interactive.asked.map(s => ({ expect: escapeRegExp(s.message), send: KEY.enter })),
    }))
    add('accepting every default completes', full.ok ? (full.exitCode === 0 && !full.error ? 'PASS' : 'FAIL') : 'UNVERIFIED',
      full.ok ? `exit ${full.exitCode}${full.error ? `, ${full.error}` : ''}\n${clip(full.text)}` : full.unavailable)
  }
  return steps
}

// ── terminal UIs ─────────────────────────────────────────

const CRASH = /TypeError|ReferenceError|RangeError|SyntaxError|Unhandled|ERR_|\bat [^\n]*\.(?:js|tsx?):\d+/

// The bytes that press a key written the way the DSL writes it ("q", "esc", "ctrl+c").
export function keyBytes(spec) {
  const s = spec.toLowerCase()
  if (spec.length === 1) return spec
  if (s === 'esc' || s === 'escape') return '\u001b'
  if (s === 'enter' || s === 'return') return '\r'
  if (s === 'tab') return '\t'
  if (s === 'space') return ' '
  const ctrl = /^ctrl\+([a-z])$/.exec(s)
  if (ctrl) return String.fromCharCode(ctrl[1].charCodeAt(0) - 96)
  return null
}

// The key this program quits with: the first binding of the quit action that can be typed.
export function quitKey(model) {
  const first = model.screens[0]?.name ?? model.loops?.[0]?.name
  const maps = [...model.keymaps.filter(k => k.scope === first), ...model.keymaps.filter(k => k.scope === 'global')]
  const keys = maps.flatMap(k => k.actions.quit ?? []).filter(k => keyBytes(k) !== null)
  return keys.find(k => !/^ctrl\+/i.test(k)) ?? keys[0] ?? 'ctrl+c'
}

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function verifyTui(model, launch, { timeoutMs = 30_000 } = {}) {
  const steps = []
  const add = (name, status, detail) => steps.push({ name, status, detail: status === 'PASS' ? undefined : detail })
  const { runInPty, ptyAvailable } = await import('./pty.js')
  const envName = `${model.project.binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_DATA_DIR`
  const first = model.screens[0] ?? { title: model.project.title ?? model.project.name, panes: [] }
  const isGame = model.loops.length > 0
  const lists = isGame || first.panes.some(p => p.data && (p.widget === 'table' || p.widget === 'list'))
  // a hybrid program opens its terminal UI with a flag
  const tuiArgs = model.project.mode === 'hybrid' ? [model.project.tuiFlag] : []

  await inFreshDir(async data => {
    // 1. No terminal: print the data, or say a terminal is needed. Never hang.
    const plain = await inFreshDir(cwd => run(launch.cmd, [...launch.prefix, ...tuiArgs], { cwd, env: { ...process.env, NO_COLOR: '1', [envName]: data }, timeoutMs }))
    const ok = lists ? (plain.code === 0 && plain.stdout.trim() !== '') : (plain.code !== 0 && /needs a terminal/.test(plain.stderr))
    add(isGame ? 'without a terminal it prints the first picture' : lists ? 'without a terminal it prints the data' : 'without a terminal it says a terminal is needed', plain.timedOut ? 'FAIL' : ok ? 'PASS' : 'FAIL',
      `exit ${plain.code}${plain.timedOut ? ' (timed out)' : ''}\nstdout: ${clip(plain.stdout)}\nstderr: ${clip(plain.stderr)}`)

    const can = await ptyAvailable()
    if (!can.ok) { add('terminal run', 'UNVERIFIED', can.reason); return }
    const min = model.project.minSize
    const size = { cols: Math.max(100, min?.width ?? 0), rows: Math.max(30, min?.height ?? 0) }
    const quit = quitKey(model)
    const env = { [envName]: data, TERM: 'xterm-256color' }

    // 2. A terminal: the first screen appears, the quit key leaves cleanly, the terminal is put back.
    const r = await inFreshDir(cwd => runInPty({ cmd: launch.cmd, args: [...launch.prefix, ...tuiArgs], cwd, env, ...size, timeout: timeoutMs / 1000,
      steps: [{ expect: escapeRegExp(first.title), delay: 0.8, send: keyBytes(quit) }] }))
    if (!r.ok) { add('terminal run', 'UNVERIFIED', r.unavailable); return }
    add(`the first screen appears and "${quit}" quits`, !r.error && r.exitCode === 0 && !CRASH.test(r.text) ? 'PASS' : 'FAIL',
      `exit ${r.exitCode}${r.error ? `, ${r.error}` : ''}\n${clip(r.text)}`)
    if (model.project.altScreen) {
      const entered = r.output.includes('\u001b[?1049h'), left = r.output.lastIndexOf('\u001b[?1049l') > r.output.lastIndexOf('\u001b[?1049h')
      const hidden = r.output.lastIndexOf('\u001b[?25l'), shown = r.output.lastIndexOf('\u001b[?25h')
      add('it uses the alternate screen and puts the terminal back', entered && left && shown > hidden ? 'PASS' : 'FAIL',
        `entered the alternate screen: ${entered}, left it: ${left}, cursor shown again: ${shown > hidden}`)
    }

    // 3. Smaller than min_size: say so instead of drawing a broken screen.
    if (min && min.width > 1) {
      const small = await inFreshDir(cwd => runInPty({ cmd: launch.cmd, args: [...launch.prefix, ...tuiArgs], cwd, env, cols: min.width - 1, rows: Math.max(min.height, 10), timeout: timeoutMs / 1000,
        steps: [{ expect: 'Terminal too small', delay: 0.5, send: '\u0003' }] }))
      add(`below ${min.width}x${min.height} it says the terminal is too small`, small.ok ? (!small.error ? 'PASS' : 'FAIL') : 'UNVERIFIED',
        small.ok ? `${small.error ?? ''}\n${clip(small.text)}` : small.unavailable)
    }
  })
  return steps
}


// ── shell completion ─────────────────────────────────────

// How each shell is asked to check a script without running it. Missing shells are reported, not skipped.
const SYNTAX = {
  bash: { cmd: 'bash', args: file => ['-n', file] },
  zsh: { cmd: 'zsh', args: file => ['-n', file] },
  fish: { cmd: 'fish', args: file => ['--no-execute', file] },
  powershell: { cmd: 'pwsh', args: file => ['-NoProfile', '-Command', `$t = $null; $e = $null; [System.Management.Automation.Language.Parser]::ParseFile('${file.replace(/'/g, "''")}', [ref]$t, [ref]$e) | Out-Null; if ($e.Count) { $e | ForEach-Object { $_.Message }; exit 1 }`] },
}

async function installed(cmd) {
  const r = await run(cmd, ['--version'], { timeoutMs: 10_000 })
  return !r.error && r.code === 0
}

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function verifyCompletions(model, launch, { timeoutMs = 30_000 } = {}) {
  const steps = []
  if (!model.commands.some(c => c.builtin === 'completion')) return steps
  const add = (name, status, detail) => steps.push({ name, status, detail: status === 'PASS' ? undefined : detail })
  const sandbox = { ...process.env, NO_COLOR: '1' }
  for (const shell of shellsFor(model)) {
    const r = await inFreshDir(cwd => run(launch.cmd, [...launch.prefix, 'completion', shell], { cwd, env: { ...sandbox, ...sandboxEnv(model.project.binary, cwd) }, timeoutMs }))
    const wanted = completionScript(model, shell)
    add(`completion ${shell}: prints the script`, r.code === 0 && r.stdout === wanted ? 'PASS' : 'FAIL',
      `exit ${r.code}${r.stdout === wanted ? '' : ', and the output is not the generated script'}\n${clip(r.stderr)}`)
    if (r.code !== 0 || r.stdout !== wanted) continue
    const check = SYNTAX[shell]
    if (!await installed(check.cmd)) { add(`completion ${shell}: the script is valid ${shell}`, 'UNVERIFIED', `${check.cmd} is not installed here, so the script was generated but not checked`); continue }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-compl-'))
    try {
      const file = path.join(dir, `script.${COMPLETION_EXTENSION[shell]}`)
      fs.writeFileSync(file, r.stdout)
      const s = await run(check.cmd, check.args(file), { timeoutMs })
      add(`completion ${shell}: the script is valid ${shell}`, s.code === 0 ? 'PASS' : 'FAIL', `${check.cmd} said:\n${clip(s.stdout + s.stderr)}`)
    } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  }
  const bad = await inFreshDir(cwd => run(launch.cmd, [...launch.prefix, 'completion', 'tcsh'], { cwd, env: { ...sandbox, ...sandboxEnv(model.project.binary, cwd) }, timeoutMs }))
  add('completion: an unknown shell is refused', bad.code !== 0 && bad.stdout === '' ? 'PASS' : 'FAIL', `exit ${bad.code}\nstdout: ${clip(bad.stdout)}`)
  return steps
}
