// Boots an image headless in QEMU, captures the serial output and checks it (verification policy, section 10).
//
// Result status:
//   PASS        every expect line matched, nothing forbidden appeared, and (when the guest reports
//               through isa-debug-exit) the guest reported success
//   FAIL        a forbidden line appeared, an expected line is missing, the guest reported failure,
//               QEMU stopped early, or the timeout passed
//   UNVERIFIED  the emulator is not installed, so nothing was run. Never reported as a pass.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import { EXIT_STATUS, KEY_NAME_RE } from './qemu.js'

const MAX_OUTPUT = 20000
const FORBID_GRACE_MS = 400

function compile(list, label) {
  return (list ?? []).map((src, i) => {
    try { return { src, re: new RegExp(src) } } catch (e) { throw new Error(`${label}[${i}] is not a valid regular expression: ${e.message}`) }
  })
}

export function evaluateOutput(output, expect, forbid) {
  const lines = output.split(/\r?\n/)
  const matched = [], missing = [], forbidden = []
  for (const { src, re } of expect) (lines.some(l => re.test(l)) ? matched : missing).push(src)
  for (const { src, re } of forbid) if (lines.some(l => re.test(l))) forbidden.push(src)
  return { matched, missing, forbidden }
}

// exitMode: 'serial' (pass as soon as every expected line appeared), 'isa-debug-exit' (x86) or 'poweroff' (aarch64: QEMU exits with status 0)
// (the guest ends QEMU itself; status 33 is success and 35 is failure).
// Finds a free loopback port for the emulator's monitor.
export function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)) })
  })
}

// Sends keys (QEMU key names) to the guest through the monitor, one sendkey command each.
function sendKeys(port, keys, gapMs = 150) {
  return new Promise(resolve => {
    let socket, tries = 0
    const connect = () => {
      socket = net.createConnection({ host: '127.0.0.1', port })
      socket.on('error', () => { if (++tries < 50) setTimeout(connect, 100); else resolve(false) })
      socket.on('connect', async () => {
        socket.on('data', () => {})
        for (const key of keys) { socket.write(`sendkey ${key}\n`); await new Promise(r => setTimeout(r, gapMs)) }
        socket.end()
        resolve(true)
      })
    }
    connect()
  })
}

// input: QEMU key names, sent once the guest has printed its first expected line (or after a second when
// there are no expected lines). monitorPort must be the port the emulator was started with.
export function runBootTest({ cmd, args, timeoutSec, expect = [], forbid = [], exitMode = 'serial', serialFile = null, cwd, input = [], monitorPort = null }) {
  for (const key of input) if (typeof key !== 'string' || !KEY_NAME_RE.test(key)) throw new Error(`input key "${key}" is not a valid key name (letters, digits, - and _ only, for example shift-a or ret)`)
  const expectRe = compile(expect, 'expect')
  const forbidRe = compile(forbid, 'forbid')
  const started = Date.now()

  return new Promise(resolve => {
    let output = ''
    let settled = false
    let child
    let poll = null
    let timer = null

    const snapshot = () => {
      if (serialFile) { try { output = fs.readFileSync(serialFile, 'utf-8') } catch { /* not created yet */ } }
      return output
    }
    const finish = (status, reason, exitCode = null) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (poll) clearInterval(poll)
      if (graceTimer) clearTimeout(graceTimer)
      try { child?.kill('SIGKILL') } catch { /* already gone */ }
      const text = snapshot()
      const ev = evaluateOutput(text, expectRe, forbidRe)
      resolve({ status, reason, exitCode, ...ev, output: text.length > MAX_OUTPUT ? text.slice(-MAX_OUTPUT) : text, durationMs: Date.now() - started })
    }
    // A forbidden line fails the test, but the guest is given a moment to finish the line (a panic message
    // arrives in pieces), so the report shows what actually happened instead of half a message.
    let graceTimer = null
    let keysSent = false
    const maybeSendKeys = ev => {
      if (keysSent || !input.length || !monitorPort) return
      if (expectRe.length === 0 || ev.matched.length > 0) { keysSent = true; sendKeys(monitorPort, input) }
    }
    const check = () => {
      if (settled) return
      const ev = evaluateOutput(snapshot(), expectRe, forbidRe)
      maybeSendKeys(ev)
      if (ev.forbidden.length) {
        if (!graceTimer) graceTimer = setTimeout(() => { const f = evaluateOutput(snapshot(), expectRe, forbidRe).forbidden; finish('FAIL', `forbidden output appeared: ${f.join(', ')}`) }, FORBID_GRACE_MS)
        return
      }
      if (exitMode === 'serial' && expectRe.length > 0 && ev.missing.length === 0) return finish('PASS', 'every expected line appeared')
    }

    try {
      child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    } catch (e) {
      return resolve({ status: 'UNVERIFIED', reason: `could not start ${cmd}: ${e.message}`, exitCode: null, matched: [], missing: expect, forbidden: [], output: '', durationMs: 0 })
    }
    let stderr = ''
    child.on('error', e => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (poll) clearInterval(poll)
      resolve({ status: e.code === 'ENOENT' ? 'UNVERIFIED' : 'FAIL', reason: e.code === 'ENOENT' ? `${cmd} is not installed, so the image was not booted` : `could not run ${cmd}: ${e.message}`,
        exitCode: null, matched: [], missing: expect, forbidden: [], output: '', durationMs: Date.now() - started })
    })
    child.stdout.on('data', d => { if (!serialFile) { output += d.toString('utf-8'); check() } })
    child.stderr.on('data', d => { stderr += d.toString('utf-8') })
    if (serialFile) poll = setInterval(check, 100)

    child.on('close', code => {
      if (settled) return
      const ev = evaluateOutput(snapshot(), expectRe, forbidRe)
      if (ev.forbidden.length) return finish('FAIL', `forbidden output appeared: ${ev.forbidden.join(', ')}`, code)
      if (exitMode === 'isa-debug-exit') {
        if (code === EXIT_STATUS.failure) return finish('FAIL', 'the guest reported failure (isa-debug-exit status 35)', code)
        if (code !== EXIT_STATUS.success) return finish('FAIL', `QEMU stopped with status ${code} and the guest did not report success${stderr.trim() ? `: ${stderr.trim().split('\n')[0]}` : ''}`, code)
        if (ev.missing.length) return finish('FAIL', `the guest reported success but these lines never appeared: ${ev.missing.join(', ')}`, code)
        return finish('PASS', 'the guest reported success and every expected line appeared', code)
      }
      if (exitMode === 'poweroff') {
        if (code !== 0) return finish('FAIL', `QEMU stopped with status ${code} and the guest did not power the machine off${stderr.trim() ? `: ${stderr.trim().split('\n')[0]}` : ''}`, code)
        if (ev.missing.length) return finish('FAIL', `the guest powered off but these lines never appeared: ${ev.missing.join(', ')}`, code)
        return finish('PASS', 'the guest powered the machine off and every expected line appeared', code)
      }
      if (expectRe.length > 0 && ev.missing.length === 0) return finish('PASS', 'every expected line appeared', code)
      return finish('FAIL', `QEMU stopped (status ${code}) before every expected line appeared: ${ev.missing.join(', ') || 'no expect lines were declared'}${stderr.trim() ? `. ${stderr.trim().split('\n')[0]}` : ''}`, code)
    })

    timer = setTimeout(() => {
      const ev = evaluateOutput(snapshot(), expectRe, forbidRe)
      finish('FAIL', `timeout after ${timeoutSec}s${ev.missing.length ? `; missing: ${ev.missing.join(', ')}` : ''}`)
    }, Math.max(1, timeoutSec) * 1000)
    if (expectRe.length === 0 && input.length && monitorPort) setTimeout(() => maybeSendKeys({ matched: [] }), 1000)
    check()
  })
}
