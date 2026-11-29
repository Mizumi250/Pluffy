// Builds the generated kernel with Cargo. The cargo target folder lives outside the exported project
// (a cache folder), so replacing the project does not throw the build away.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export function cargoBuild({ rust, projectDir, targetDir, triple, crate, release = true, timeoutMs = 900000 }) {
  const env = { ...process.env, CARGO_TARGET_DIR: targetDir }
  if (rust.bootstrap) { env.RUSTC = rust.rustc; env.RUSTC_BOOTSTRAP = '1' }
  const args = [...rust.cargo.prefix, 'build', ...(release ? ['--release'] : [])]
  const started = Date.now()
  const r = spawnSync(rust.cargo.cmd, args, { cwd: projectDir, env, encoding: 'utf-8', timeout: timeoutMs, windowsHide: true, maxBuffer: 64 * 1024 * 1024 })
  const output = `${r.stdout ?? ''}${r.stderr ?? ''}`
  const artifact = path.join(targetDir, triple, release ? 'release' : 'debug', crate)
  const ok = !r.error && r.status === 0 && fs.existsSync(artifact)
  const tail = output.trim().split('\n').slice(-40).join('\n')
  return { ok, artifact, durationMs: Date.now() - started, output: ok ? '' : tail, command: `${rust.cargo.cmd} ${args.join(' ')}`, error: r.error?.message ?? null }
}
