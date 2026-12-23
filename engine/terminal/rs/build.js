// Builds and checks a generated Rust project with its own toolchain (cargo).
import fs from 'node:fs'
import path from 'node:path'
import { run, looksOffline } from '../common/run.js'
import { MIN_RUST } from './generator.js'

const tail = (text, n = 14) => text.trim().split('\n').slice(-n).join('\n')
// A dependency whose newest release needs a newer Rust than this one is a real failure, not a network problem. The error
// text says "failed to download" too, so it is checked first.
const NEEDS_NEWER_RUST = /edition2024|requires rustc|is not supported by the .*rustc|rust-version/i

// 'FAIL' with a hint, 'UNVERIFIED' when the registry could not be reached, otherwise 'FAIL'.
export function classifyCargoFailure(text) {
  if (NEEDS_NEWER_RUST.test(text)) return { status: 'FAIL', hint: 'a dependency needs a newer Rust than this one: hold it below that release in Cargo.toml\n' }
  if (CARGO_OFFLINE.test(text) || looksOffline(text)) return { status: 'UNVERIFIED', hint: 'the crate registry could not be reached\n' }
  return { status: 'FAIL', hint: '' }
}

const CARGO_OFFLINE = /failed to download|failed to get|Could not resolve host|Couldn't resolve host|network failure|spurious network error|Connection refused|timed out|failed to query replaced source|Temporary failure in name resolution|unable to update registry/i

// "1.75.0" -> [1, 75]
const parse = text => String(text).split('.').slice(0, 2).map(n => Number(n) || 0)
const atLeast = (have, want) => have[0] > want[0] || (have[0] === want[0] && have[1] >= want[1])

export async function findRust() {
  const cargo = await run('cargo', ['--version'], { timeoutMs: 20_000 })
  if (cargo.error || cargo.code !== 0) return null
  const rustc = await run('rustc', ['--version'], { timeoutMs: 20_000 })
  const m = /rustc (\d+\.\d+\.\d+)/.exec(rustc.stdout)
  return { cargo: cargo.stdout.trim(), rustc: m ? m[1] : null }
}

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function installAndBuildRs(projectDir, { install = true } = {}) {
  const steps = []
  const found = await findRust()
  if (!found) { steps.push({ name: 'cargo', status: 'UNVERIFIED', detail: 'cargo was not found on the PATH (install Rust: https://rustup.rs)' }); return steps }
  const wanted = parse(MIN_RUST)
  if (found.rustc && !atLeast(parse(found.rustc), wanted)) {
    steps.push({ name: 'rustc', status: 'UNVERIFIED', detail: `Rust ${found.rustc} is too old, ${MIN_RUST} or newer is needed` })
    return steps
  }
  if (!install && !fs.existsSync(path.join(projectDir, 'Cargo.lock'))) {
    steps.push({ name: 'cargo build', status: 'UNVERIFIED', detail: 'skipped and the dependencies were never fetched (no Cargo.lock)' })
    return steps
  }
  const r = await run('cargo', ['build', '--quiet', '--color', 'never', ...(install ? [] : ['--offline'])], { cwd: projectDir, env: { ...process.env, CARGO_TERM_COLOR: 'never' }, timeoutMs: 280_000 })
  if (r.error || r.code !== 0) {
    const text = r.stdout + r.stderr
    const { status, hint } = classifyCargoFailure(text)
    steps.push({ name: 'cargo build', status, detail: hint + tail(text, 30) })
    return steps
  }
  steps.push({ name: 'cargo build', status: 'PASS' })
  return steps
}

export async function testRs(projectDir) {
  const r = await run('cargo', ['test', '--quiet', '--color', 'never'], { cwd: projectDir, env: { ...process.env, CARGO_TERM_COLOR: 'never', NO_COLOR: '1' }, timeoutMs: 280_000 })
  const name = 'cargo test (your tests and the generated example tests)'
  return r.code === 0 ? { name, status: 'PASS' } : { name, status: 'FAIL', detail: tail(r.stdout + r.stderr, 30) }
}
