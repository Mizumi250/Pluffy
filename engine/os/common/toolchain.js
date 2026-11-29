// Finds the tools a build needs and reports what is missing. A missing tool is never an error here:
// the caller marks the result UNVERIFIED instead of claiming a pass (verification policy, section 10).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const probeCache = new Map()

// Runs `cmd args` once. A cold first start of a big toolchain can pass a short timeout, so a
// timeout is retried once with a longer one before the tool is called missing.
export function probe(cmd, args = ['--version']) {
  const key = `${cmd} ${args.join(' ')}`
  if (probeCache.has(key)) return probeCache.get(key)
  let result = { ok: false, output: '' }
  for (const timeout of [4000, 20000]) {
    const r = spawnSync(cmd, args, { encoding: 'utf-8', timeout, windowsHide: true })
    if (!r.error && r.status === 0) { result = { ok: true, output: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }; break }
    if (r.error?.code !== 'ETIMEDOUT') break
  }
  probeCache.set(key, result)
  return result
}

export const hasTool = (cmd, args) => probe(cmd, args).ok
export function resetToolCache() { probeCache.clear() }

const MIN_RUST = [1, 75]

function parseVersion(text) {
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(text ?? '')
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}
const versionAtLeast = (v, min) => !!v && (v[0] > min[0] || (v[0] === min[0] && v[1] >= min[1]))

function rustSrcFor(rustcCmd, prefix = []) {
  const r = probe(rustcCmd, [...prefix, '--print', 'sysroot'])
  if (!r.ok) return { sysroot: null, rustSrc: false }
  const sysroot = r.output.split('\n').pop().trim()
  return { sysroot, rustSrc: fs.existsSync(path.join(sysroot, 'lib', 'rustlib', 'src', 'rust', 'library', 'Cargo.toml')) }
}

function pathCandidates(re) {
  const found = new Map()
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    let names = []
    try { names = fs.readdirSync(dir) } catch { continue }
    for (const n of names) { const m = re.exec(n); if (m && !found.has(n)) found.set(n, Number(m[1])) }
  }
  return [...found.entries()].sort((a, b) => b[1] - a[1])
}

// Picks a Rust toolchain able to build a bare-metal kernel (core is built from source, which needs
// the rust-src component and either a nightly compiler or RUSTC_BOOTSTRAP=1 on a stable one).
// Order: explicit override, rustup nightly, newest versioned rustc-1.N on PATH, plain rustc and cargo.
export function findRust() {
  const missing = []
  const make = (o) => ({ ok: true, missing: [], bootstrap: false, note: '', ...o })

  if (process.env.PLUFFY_OS_CARGO && process.env.PLUFFY_OS_RUSTC) {
    const v = parseVersion(probe(process.env.PLUFFY_OS_RUSTC).output)
    const src = rustSrcFor(process.env.PLUFFY_OS_RUSTC)
    return make({ cargo: { cmd: process.env.PLUFFY_OS_CARGO, prefix: [] }, rustc: process.env.PLUFFY_OS_RUSTC, version: v, bootstrap: true, ...src,
      ok: !!v && src.rustSrc, missing: src.rustSrc ? [] : ['rust-src'], note: 'from PLUFFY_OS_CARGO and PLUFFY_OS_RUSTC' })
  }

  if (hasTool('rustup', ['--version']) && probe('cargo', ['+nightly', '--version']).ok) {
    const src = rustSrcFor('rustc', ['+nightly'])
    return make({ cargo: { cmd: 'cargo', prefix: ['+nightly'] }, rustc: 'rustc', version: parseVersion(probe('rustc', ['+nightly', '--version']).output),
      bootstrap: false, ...src, ok: src.rustSrc, missing: src.rustSrc ? [] : ['rust-src (run: rustup component add rust-src --toolchain nightly)'], note: 'rustup nightly' })
  }

  for (const [name, minor] of pathCandidates(/^rustc-1\.(\d+)$/)) {
    const cargoName = `cargo-1.${minor}`
    if (!hasTool(cargoName)) continue
    const v = parseVersion(probe(name).output)
    if (!versionAtLeast(v, MIN_RUST)) continue
    const src = rustSrcFor(name)
    if (!src.rustSrc) { missing.push(`rust-src for ${name} (package rust-1.${minor}-src)`); continue }
    return make({ cargo: { cmd: cargoName, prefix: [] }, rustc: name, version: v, bootstrap: true, ...src, note: `${name} with RUSTC_BOOTSTRAP=1 (stable compiler, nightly features for build-std)` })
  }

  if (hasTool('cargo') && hasTool('rustc')) {
    const v = parseVersion(probe('rustc').output)
    const src = rustSrcFor('rustc')
    if (!versionAtLeast(v, MIN_RUST)) missing.push(`rustc ${MIN_RUST.join('.')} or newer (found ${v ? v.join('.') : 'unknown'})`)
    else if (!src.rustSrc) missing.push('rust-src for the installed rustc')
    else return make({ cargo: { cmd: 'cargo', prefix: [] }, rustc: 'rustc', version: v, bootstrap: true, ...src, note: 'rustc with RUSTC_BOOTSTRAP=1 (stable compiler, nightly features for build-std)' })
  } else {
    missing.push('Rust (rustc and cargo)')
  }
  return { ok: false, missing: [...new Set(missing)], cargo: null, rustc: null, version: null, bootstrap: false, sysroot: null, rustSrc: false, note: '' }
}

export function toolReport(names) {
  const out = {}
  for (const n of names) out[n] = hasTool(n)
  return out
}
