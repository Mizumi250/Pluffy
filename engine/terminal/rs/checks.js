// Static checks on a generated Rust project.
import fs from 'node:fs'
import path from 'node:path'

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'target') continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (entry.name.endsWith('.rs')) out.push(p)
  }
  return out
}

const BUILTIN_ROOTS = new Set(['crate', 'self', 'super', 'std', 'core', 'alloc', 'Self'])
const normalize = name => String(name).replace(/-/g, '_')

// The first name of every `use` path and `extern crate`, comments removed.
export function usedRoots(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  const roots = []
  for (const m of code.matchAll(/^\s*(?:pub(?:\([^)]*\))?\s+)?use\s+(?:::)?([A-Za-z_][A-Za-z0-9_]*)/gm)) roots.push(m[1])
  for (const m of code.matchAll(/^\s*(?:pub\s+)?use\s+\{([^}]*)\}/gm)) for (const part of m[1].split(',')) { const n = /^\s*(?:::)?([A-Za-z_][A-Za-z0-9_]*)/.exec(part); if (n) roots.push(n[1]) }
  for (const m of code.matchAll(/^\s*extern\s+crate\s+([A-Za-z_][A-Za-z0-9_]*)/gm)) roots.push(m[1])
  return roots
}

// Returns a list of problems. Empty means the project uses only its own files, Rust itself and crates
// it declares. Nothing from Pluffy can be reached.
export function checkRsImports(projectDir, { crateName, declared = [] } = {}) {
  const problems = []
  const allowed = new Set(declared.map(normalize))
  const files = [...walk(path.join(projectDir, 'src')), ...walk(path.join(projectDir, 'tests'))]
  const modules = new Set()
  for (const file of files) for (const m of fs.readFileSync(file, 'utf8').matchAll(/^\s*(?:pub\s+)?mod\s+([A-Za-z_][A-Za-z0-9_]*)/gm)) modules.add(m[1])
  for (const file of files) {
    const rel = path.relative(projectDir, file).split(path.sep).join('/')
    const source = fs.readFileSync(file, 'utf8')
    for (const root of usedRoots(source)) {
      if (/arkzen|pluffy/i.test(root)) { problems.push(`${rel} uses "${root}", which points at Pluffy`); continue }
      if (BUILTIN_ROOTS.has(root) || root === crateName || modules.has(root) || allowed.has(normalize(root))) continue
      problems.push(`${rel} uses "${root}", but Cargo.toml does not declare it`)
    }
  }
  return problems
}
