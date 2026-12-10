// Static checks on a generated Python project.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__pycache__' || entry.name === '.venv' || entry.name.endsWith('.egg-info')) continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (entry.name.endsWith('.py')) out.push(p)
  }
  return out
}

// A fallback for when no Python can be asked: the modules a command line program usually imports.
const COMMON_STDLIB = new Set(['__future__', 'abc', 'argparse', 'ast', 'asyncio', 'base64', 'bisect', 'builtins', 'calendar', 'collections', 'contextlib', 'copy', 'csv', 'dataclasses', 'datetime', 'decimal', 'enum', 'errno', 'fnmatch', 'functools', 'glob', 'gzip', 'hashlib', 'heapq', 'html', 'http', 'importlib', 'inspect', 'io', 'itertools', 'json', 'logging', 'math', 'operator', 'os', 'pathlib', 'pickle', 'platform', 'pprint', 'queue', 'random', 're', 'secrets', 'shlex', 'shutil', 'signal', 'socket', 'sqlite3', 'statistics', 'string', 'struct', 'subprocess', 'sys', 'tarfile', 'tempfile', 'textwrap', 'threading', 'time', 'tomllib', 'traceback', 'types', 'typing', 'unittest', 'urllib', 'uuid', 'warnings', 'weakref', 'zipfile', 'zlib'])

let stdlibCache = null
export function stdlibModules() {
  if (stdlibCache) return stdlibCache
  for (const cmd of process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python']) {
    try {
      const out = execFileSync(cmd, ['-c', 'import sys; print("\\n".join(sys.stdlib_module_names))'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20_000 })
      stdlibCache = new Set(out.split('\n').map(s => s.trim()).filter(Boolean))
      return stdlibCache
    } catch { /* try the next */ }
  }
  stdlibCache = COMMON_STDLIB
  return stdlibCache
}

// The name a package is imported by, for the few that differ from the name it is installed by.
const IMPORT_NAMES = { yaml: 'pyyaml', PIL: 'pillow', dateutil: 'python-dateutil', bs4: 'beautifulsoup4', cv2: 'opencv-python', sklearn: 'scikit-learn', dotenv: 'python-dotenv', jwt: 'pyjwt', attr: 'attrs', OpenSSL: 'pyopenssl', serial: 'pyserial', docx: 'python-docx', git: 'gitpython' }
const normalize = name => String(name).toLowerCase().replace(/[-_.]+/g, '_')
const depName = spec => normalize(String(spec).split(/[\s<>=!~;[(]/)[0])

// Every module the code imports: [{ module, level }] where level is the number of leading dots.
export function importedModules(source) {
  const found = []
  for (const raw of source.split('\n')) {
    const line = raw.replace(/#.*$/, '')
    let m = /^\s*from\s+(\.*)([\w.]*)\s+import\b/.exec(line)
    if (m) { found.push({ module: m[2], level: m[1].length }); continue }
    m = /^\s*import\s+(.+)$/.exec(line)
    if (m) for (const part of m[1].split(',')) { const name = part.trim().split(/\s+as\s+/)[0].trim(); if (/^[\w.]+$/.test(name)) found.push({ module: name, level: 0 }) }
  }
  return found
}

// Returns a list of problems. Empty means the project imports only its own files, Python itself and
// packages it declares. Nothing from Pluffy can be reached.
export function checkPyImports(projectDir, { packageName, declared = [] } = {}) {
  const problems = []
  const stdlib = stdlibModules()
  const allowed = new Set(declared.map(depName))
  const srcRoot = path.join(projectDir, 'src')
  for (const file of [...walk(srcRoot), ...walk(path.join(projectDir, 'tests'))]) {
    const rel = path.relative(projectDir, file).split(path.sep).join('/')
    for (const { module, level } of importedModules(fs.readFileSync(file, 'utf8'))) {
      if (/arkzen|pluffy/i.test(module)) { problems.push(`${rel} imports "${module}", which points at Pluffy`); continue }
      if (level > 0) {
        let base = path.dirname(file)
        for (let i = 1; i < level; i++) base = path.dirname(base)
        const target = path.join(base, ...module.split('.').filter(Boolean))
        if (module && !fs.existsSync(`${target}.py`) && !fs.existsSync(path.join(target, '__init__.py'))) problems.push(`${rel} imports "${'.'.repeat(level)}${module}", but that file does not exist`)
        continue
      }
      const top = module.split('.')[0]
      if (stdlib.has(top) || top === packageName) continue
      if (allowed.has(normalize(top)) || allowed.has(normalize(IMPORT_NAMES[top] ?? top))) continue
      problems.push(`${rel} imports "${module}", but pyproject.toml does not declare ${IMPORT_NAMES[top] ?? top}`)
    }
  }
  return problems
}
