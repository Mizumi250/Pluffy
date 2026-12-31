// Builds and checks a generated Java project with the JDK's own tools (javac, jar). No Maven or Gradle is used, so
// nothing is downloaded.
import path from 'node:path'
import fs from 'node:fs'
import { run } from '../common/run.js'
import { MIN_JAVA, launcherName } from './generator.js'

const tail = (text, n = 14) => text.trim().split('\n').filter(l => !/^Picked up /.test(l)).slice(-n).join('\n')
const env = () => ({ ...process.env, NO_COLOR: '1' })

function sources(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sources(p))
    else if (entry.name.endsWith('.java')) out.push(p)
  }
  return out.sort()
}

export async function findJava() {
  const r = await run('javac', ['-version'], { timeoutMs: 30_000 })
  if (r.error || r.code !== 0) return null
  const m = /javac\s+(\d+)(?:\.(\d+))?/.exec(r.stdout + r.stderr)
  const jar = await run('jar', ['--version'], { timeoutMs: 30_000 })
  return { version: m ? Number(m[1]) : null, text: (r.stdout + r.stderr).split('\n').filter(l => /^javac/.test(l)).join(''), hasJar: !jar.error && jar.code === 0 }
}

const readPackage = projectDir => {
  const main = path.join(projectDir, 'src', 'main', 'java')
  const file = sources(main).find(f => path.basename(f) === 'Main.java')
  const text = fs.readFileSync(file, 'utf8')
  return /^package\s+([\w.]+);/m.exec(text)[1]
}

const readBinary = projectDir => {
  const file = sources(path.join(projectDir, 'src', 'main', 'java')).find(f => path.basename(f) === 'Program.java')
  return /BINARY = "([^"]+)"/.exec(fs.readFileSync(file, 'utf8'))[1]
}

export const launcherScript = binary => `#!/bin/sh
# Runs ${binary} with the Java on the PATH, or the one JAVA_HOME points at.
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
if [ -n "\${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/java" ]; then
  java="$JAVA_HOME/bin/java"
else
  java=java
fi
exec "$java" -jar "$dir/${binary}.jar" "$@"
`

export const launcherCmd = binary => `@echo off\r\njava -jar "%~dp0${binary}.jar" %*\r\n`

// Writes bin/<binary>.jar and the launchers beside it.
export function writeLaunchers(binDir, binary) {
  fs.mkdirSync(binDir, { recursive: true })
  fs.writeFileSync(path.join(binDir, binary), launcherScript(binary), { mode: 0o755 })
  fs.chmodSync(path.join(binDir, binary), 0o755)
  fs.writeFileSync(path.join(binDir, `${binary}.cmd`), launcherCmd(binary))
}

// Compiles the sources and makes the jar at jarFile. Returns steps. Class files and the jar do not depend on the time or
// the folder, so the same sources give the same jar.
export async function compileAndJar(projectDir, { classes, jarFile }) {
  const steps = []
  const pkg = readPackage(projectDir)
  fs.rmSync(classes, { recursive: true, force: true })
  fs.mkdirSync(classes, { recursive: true })
  const files = sources(path.join(projectDir, 'src', 'main', 'java'))
  const compile = await run('javac', ['--release', String(MIN_JAVA), '-encoding', 'UTF-8', '-Xlint:all', '-d', classes, ...files], { cwd: projectDir, env: env(), timeoutMs: 280_000 })
  if (compile.error || compile.code !== 0) {
    steps.push({ name: 'javac', status: 'FAIL', detail: tail(compile.stdout + compile.stderr, 30) })
    return steps
  }
  steps.push({ name: 'javac', status: 'PASS' })
  fs.mkdirSync(path.dirname(jarFile), { recursive: true })
  const jar = await run('jar', ['--create', '--file', jarFile, '--main-class', `${pkg}.Main`, '--date=2000-01-01T00:00:02Z', '-C', classes, '.'], { cwd: projectDir, env: env(), timeoutMs: 120_000 })
  if (jar.error || jar.code !== 0) {
    steps.push({ name: 'jar', status: 'FAIL', detail: tail(jar.stdout + jar.stderr, 30) })
    return steps
  }
  steps.push({ name: 'jar', status: 'PASS' })
  return steps
}

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function installAndBuildJava(projectDir) {
  const found = await findJava()
  if (!found) return [{ name: 'java', status: 'UNVERIFIED', detail: 'javac was not found on the PATH (install a JDK, version 17 or newer)' }]
  if (found.version !== null && found.version < MIN_JAVA) return [{ name: 'java', status: 'UNVERIFIED', detail: `Java ${found.version} is too old, ${MIN_JAVA} or newer is needed` }]
  if (!found.hasJar) return [{ name: 'java', status: 'UNVERIFIED', detail: 'the jar tool was not found (a JRE is installed, a JDK is needed)' }]
  const binary = readBinary(projectDir)
  fs.rmSync(path.join(projectDir, 'build'), { recursive: true, force: true })
  const steps = await compileAndJar(projectDir, { classes: path.join(projectDir, 'build', 'classes'), jarFile: path.join(projectDir, 'bin', `${binary}.jar`) })
  if (steps.every(s => s.status === 'PASS')) writeLaunchers(path.join(projectDir, 'bin'), binary)
  return steps
}

export async function testJava(projectDir) {
  const name = 'java tests (your tests and the generated example tests)'
  const pkg = readPackage(projectDir)
  const classes = path.join(projectDir, 'build', 'classes')
  const tests = path.join(projectDir, 'build', 'test-classes')
  fs.rmSync(tests, { recursive: true, force: true })
  fs.mkdirSync(tests, { recursive: true })
  const compile = await run('javac', ['--release', String(MIN_JAVA), '-encoding', 'UTF-8', '-cp', classes, '-d', tests, ...sources(path.join(projectDir, 'src', 'test', 'java'))], { cwd: projectDir, env: env(), timeoutMs: 280_000 })
  if (compile.error || compile.code !== 0) return { name, status: 'FAIL', detail: tail(compile.stdout + compile.stderr, 30) }
  const r = await run('java', ['-cp', `${classes}${path.delimiter}${tests}`, `${pkg}.tests.AllTests`], { cwd: projectDir, env: env(), timeoutMs: 280_000 })
  return r.code === 0 ? { name, status: 'PASS' } : { name, status: 'FAIL', detail: tail(r.stdout + r.stderr, 30) }
}
