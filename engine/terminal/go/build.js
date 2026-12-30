// Builds and checks a generated Go project with its own toolchain (go).
import path from 'node:path'
import fs from 'node:fs'
import { run, looksOffline } from '../common/run.js'
import { MIN_GO } from './generator.js'

const tail = (text, n = 14) => text.trim().split('\n').slice(-n).join('\n')
// A go.mod that asks for a newer Go than this one. The toolchain switch is turned off, so this never downloads one.
const NEEDS_NEWER_GO = /requires go >= ?[\d.]+|go\.mod requires go|toolchain not available/i

const parse = text => String(text).split('.').slice(0, 2).map(n => Number(n) || 0)
const atLeast = (have, want) => have[0] > want[0] || (have[0] === want[0] && have[1] >= want[1])
const env = () => ({ ...process.env, GOTOOLCHAIN: 'local', GOFLAGS: '-mod=mod', CGO_ENABLED: '0', NO_COLOR: '1' })

export async function findGo() {
  const r = await run('go', ['version'], { timeoutMs: 20_000 })
  if (r.error || r.code !== 0) return null
  const m = /go version go(\d+\.\d+(?:\.\d+)?)/.exec(r.stdout)
  return { go: r.stdout.trim(), version: m ? m[1] : null }
}

export function classifyGoFailure(text) {
  if (NEEDS_NEWER_GO.test(text)) return { status: 'UNVERIFIED', hint: 'this Go is older than the go.mod asks for\n' }
  if (looksOffline(text)) return { status: 'UNVERIFIED', hint: 'the module proxy could not be reached\n' }
  return { status: 'FAIL', hint: '' }
}

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function installAndBuildGo(projectDir, { install = true } = {}) {
  const steps = []
  const found = await findGo()
  if (!found) { steps.push({ name: 'go', status: 'UNVERIFIED', detail: 'go was not found on the PATH (install Go: https://go.dev/dl/)' }); return steps }
  const wanted = parse(MIN_GO)
  if (found.version && !atLeast(parse(found.version), wanted)) {
    steps.push({ name: 'go', status: 'UNVERIFIED', detail: `Go ${found.version} is too old, ${MIN_GO} or newer is needed` })
    return steps
  }
  const bin = readBinaryName(projectDir)
  const r = await run('go', ['build', '-o', path.join('bin', bin), '.'], { cwd: projectDir, env: env(), timeoutMs: 280_000 })
  if (r.error || r.code !== 0) {
    const text = r.stdout + r.stderr
    const { status, hint } = classifyGoFailure(text)
    steps.push({ name: 'go build', status, detail: hint + tail(text, 30) })
    return steps
  }
  steps.push({ name: 'go build', status: 'PASS' })
  const vet = await run('go', ['vet', './...'], { cwd: projectDir, env: env(), timeoutMs: 280_000 })
  steps.push(vet.code === 0 ? { name: 'go vet', status: 'PASS' } : { name: 'go vet', status: 'FAIL', detail: tail(vet.stdout + vet.stderr, 30) })
  return steps
}

// The program's name is the one the generator wrote into bin/ via README and cli/app.go.
function readBinaryName(projectDir) {
  const text = fs.readFileSync(path.join(projectDir, 'cli', 'app.go'), 'utf8')
  const m = /const Binary = "([^"]+)"/.exec(text)
  return (m ? m[1] : 'app') + (process.platform === 'win32' ? '.exe' : '')
}

export async function testGo(projectDir) {
  const r = await run('go', ['test', './...'], { cwd: projectDir, env: env(), timeoutMs: 280_000 })
  const name = 'go test (your tests and the generated example tests)'
  return r.code === 0 ? { name, status: 'PASS' } : { name, status: 'FAIL', detail: tail(r.stdout + r.stderr, 30) }
}
