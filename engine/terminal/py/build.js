// Installs and checks a generated Python project with its own toolchain: a virtual environment inside the project.
import fs from 'node:fs'
import path from 'node:path'
import { run, looksOffline } from '../common/run.js'

const tail = text => text.trim().split('\n').slice(-12).join('\n')
const PIP_OFFLINE = /Temporary failure in name resolution|Name or service not known|Could not find a version that satisfies|No matching distribution|Max retries exceeded|ProxyError|ConnectionError|NewConnectionError|Network is unreachable/i

export const venvPython = projectDir => process.platform === 'win32'
  ? path.join(projectDir, '.venv', 'Scripts', 'python.exe')
  : path.join(projectDir, '.venv', 'bin', 'python')

export const MIN_PYTHON = [3, 10]

// The system Python that will make the virtual environment: python3, python or (on Windows) py -3.
export async function findPython() {
  for (const cmd of process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python']) {
    const r = await run(cmd, ['-c', 'import sys; print("%d.%d" % sys.version_info[:2])'], { timeoutMs: 20_000 })
    if (r.error || r.code !== 0) continue
    const [major, minor] = r.stdout.trim().split('.').map(Number)
    if (major > MIN_PYTHON[0] || (major === MIN_PYTHON[0] && minor >= MIN_PYTHON[1])) return { cmd, version: r.stdout.trim() }
    return { cmd, version: r.stdout.trim(), tooOld: true }
  }
  return null
}

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function installAndBuildPy(projectDir, { install = true } = {}) {
  const steps = []
  const python = venvPython(projectDir)
  if (install) {
    if (!fs.existsSync(python)) {
      const found = await findPython()
      if (!found) { steps.push({ name: 'python', status: 'UNVERIFIED', detail: 'Python 3 was not found on the PATH' }); return steps }
      if (found.tooOld) { steps.push({ name: 'python', status: 'UNVERIFIED', detail: `Python ${found.version} is too old, ${MIN_PYTHON.join('.')} or newer is needed` }); return steps }
      const made = await run(found.cmd, ['-m', 'venv', path.join(projectDir, '.venv')], { cwd: projectDir })
      if (made.error || made.code !== 0) {
        const text = (made.stdout + made.stderr).trim()
        steps.push({ name: 'python venv', status: /ensurepip|python3-venv|No module named venv/i.test(text) ? 'UNVERIFIED' : 'FAIL', detail: (/ensurepip|python3-venv/i.test(text) ? 'the venv module is missing (on Debian and Ubuntu: apt install python3-venv)\n' : '') + tail(text) })
        return steps
      }
    }
    const pip = await run(python, ['-m', 'pip', 'install', '--disable-pip-version-check', '--quiet', '-e', '.[dev]'], { cwd: projectDir, timeoutMs: 280_000 })
    if (pip.error || pip.code !== 0) {
      const text = (pip.stdout + pip.stderr)
      const offline = PIP_OFFLINE.test(text) || looksOffline(text)
      steps.push({ name: 'pip install', status: offline ? 'UNVERIFIED' : 'FAIL', detail: (offline ? 'the Python package index could not be reached\n' : '') + tail(text) })
      return steps
    }
    steps.push({ name: 'pip install', status: 'PASS' })
  } else if (!fs.existsSync(python)) {
    steps.push({ name: 'pip install', status: 'UNVERIFIED', detail: 'skipped and .venv is missing' })
    return steps
  }
  const compiled = await run(python, ['-m', 'compileall', '-q', 'src', 'tests'], { cwd: projectDir })
  steps.push(compiled.code === 0 ? { name: 'python compile', status: 'PASS' } : { name: 'python compile', status: 'FAIL', detail: tail(compiled.stdout + compiled.stderr) })
  return steps
}

export async function testPy(projectDir) {
  const r = await run(venvPython(projectDir), ['-m', 'pytest', '-q', '-p', 'no:cacheprovider'], { cwd: projectDir, timeoutMs: 280_000 })
  const name = 'pytest (your tests and the generated example tests)'
  return r.code === 0 ? { name, status: 'PASS' } : { name, status: 'FAIL', detail: (r.stdout + r.stderr).trim().split('\n').slice(-25).join('\n') }
}
