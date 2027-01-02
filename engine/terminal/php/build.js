// Builds and checks a generated PHP project with `php` itself: every file is syntax checked (php -l), the launchers are
// written, and the tests run. Nothing is installed or downloaded: the program has no dependencies.
import path from 'node:path'
import fs from 'node:fs'
import { run } from '../common/run.js'
import { MIN_PHP, MIN_PHP_ID } from './generator.js'

const tail = (text, n = 14) => text.trim().split('\n').slice(-n).join('\n')
const env = () => ({ ...process.env, NO_COLOR: '1' })

export function phpFiles(dir, skip = ['bin', 'build', 'release', 'vendor']) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.includes(entry.name)) continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...phpFiles(p, []))
    else if (entry.name.endsWith('.php')) out.push(p)
  }
  return out.sort()
}

export async function findPhp() {
  const r = await run('php', ['-r', 'echo PHP_VERSION_ID, " ", PHP_VERSION, " ", extension_loaded("phar") ? "phar" : "nophar";'], { timeoutMs: 30_000 })
  if (r.error || r.code !== 0) return null
  const m = /^(\d+) (\S+) (phar|nophar)/.exec(r.stdout.trim())
  if (!m) return null
  return { id: Number(m[1]), version: m[2], hasPhar: m[3] === 'phar' }
}

const readBinary = projectDir => {
  const text = fs.readFileSync(path.join(projectDir, 'src', 'Cli', 'Program.php'), 'utf8')
  return /BINARY = "([^"]+)"/.exec(text)[1]
}

export const launcherScript = binary => `#!/bin/sh
# Runs ${binary} with the PHP on the PATH, or the one PHP_BIN names.
self="$0"
while [ -h "$self" ]; do
  dir="$(cd "$(dirname "$self")" && pwd)"
  link="$(readlink "$self")"
  case "$link" in
    /*) self="$link" ;;
    *) self="$dir/$link" ;;
  esac
done
dir="$(cd "$(dirname "$self")" && pwd)"
exec "\${PHP_BIN:-php}" "$dir/../main.php" "$@"
`

export const launcherCmd = () => `@echo off\r\nif defined PHP_BIN (\r\n  "%PHP_BIN%" "%~dp0..\\main.php" %*\r\n) else (\r\n  php "%~dp0..\\main.php" %*\r\n)\r\n`

// Writes the launchers into binDir. They start main.php one folder up.
export function writeLaunchers(binDir, binary) {
  fs.mkdirSync(binDir, { recursive: true })
  fs.writeFileSync(path.join(binDir, binary), launcherScript(binary), { mode: 0o755 })
  fs.chmodSync(path.join(binDir, binary), 0o755)
  fs.writeFileSync(path.join(binDir, `${binary}.cmd`), launcherCmd())
}

// php -l on every file, a few at a time. Returns steps.
export async function syntaxCheck(projectDir) {
  const files = phpFiles(projectDir)
  const bad = []
  for (let i = 0; i < files.length; i += 8) {
    const results = await Promise.all(files.slice(i, i + 8).map(async f => ({ f, r: await run('php', ['-l', f], { cwd: projectDir, env: env(), timeoutMs: 60_000 }) })))
    for (const { f, r } of results) if (r.error || r.code !== 0) bad.push(`${path.relative(projectDir, f)}: ${tail(r.stdout + r.stderr, 4)}`)
  }
  return bad.length ? [{ name: 'php -l', status: 'FAIL', detail: bad.slice(0, 6).join('\n') }] : [{ name: 'php -l', status: 'PASS' }]
}

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function installAndBuildPhp(projectDir) {
  const found = await findPhp()
  if (!found) return [{ name: 'php', status: 'UNVERIFIED', detail: `php was not found on the PATH (install PHP ${MIN_PHP} or newer)` }]
  if (found.id < MIN_PHP_ID) return [{ name: 'php', status: 'UNVERIFIED', detail: `PHP ${found.version} is too old, ${MIN_PHP} or newer is needed` }]
  const steps = await syntaxCheck(projectDir)
  if (steps.every(s => s.status === 'PASS')) {
    writeLaunchers(path.join(projectDir, 'bin'), readBinary(projectDir))
    steps.push({ name: 'launchers', status: 'PASS' })
  }
  return steps
}

export async function testPhp(projectDir) {
  const name = 'php tests (your tests and the generated example tests)'
  const r = await run('php', [path.join(projectDir, 'tests', 'run.php')], { cwd: projectDir, env: env(), timeoutMs: 280_000 })
  return r.code === 0 ? { name, status: 'PASS' } : { name, status: 'FAIL', detail: tail(r.stdout + r.stderr, 30) }
}
