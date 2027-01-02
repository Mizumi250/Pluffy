// Static checks on a generated PHP project.
import fs from 'node:fs'
import path from 'node:path'

const PHP_OWN_NAMESPACES = new Set(['Random', 'Dom', 'Uri'])

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['bin', 'build', 'release', 'vendor'].includes(entry.name)) continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (entry.name.endsWith('.php')) out.push(p)
  }
  return out.sort()
}

const stripComments = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/^\s*#(?!\[).*$/gm, '')

// Every namespace import (a `use` line at the left edge) of a PHP source file, comments removed: { name, kind }.
export function importsOf(source) {
  const code = stripComments(source)
  const out = []
  for (const m of code.matchAll(/^use\s+(function\s+|const\s+)?([\w\\]+?)(\\\{[^}]*\})?(?:\s+as\s+\w+)?\s*;/gm)) {
    const kind = (m[1] ?? '').trim() || 'class'
    if (m[3]) for (const part of m[3].slice(2, -1).split(',')) out.push({ name: `${m[2]}\\${part.trim().replace(/\s+as\s+\w+$/, '')}`, kind })
    else out.push({ name: m[2], kind })
  }
  return out
}

// Returns a list of problems. Empty means the project names only its own namespace and what PHP itself brings (a class
// with no namespace, such as DateTimeImmutable, or Random\*), loads nothing from vendor/ and cannot reach Pluffy.
export function checkPhpImports(projectDir, { namespace: ns } = {}) {
  const problems = []
  for (const file of walk(projectDir)) {
    const rel = path.relative(projectDir, file).split(path.sep).join('/')
    const text = fs.readFileSync(file, 'utf8')
    for (const { name } of importsOf(text)) {
      if (/arkzen|pluffy/i.test(name)) { problems.push(`${rel} imports ${name}, which points at Pluffy`); continue }
      const bare = name.replace(/^\\/, '')
      if (bare === ns || bare.startsWith(`${ns}\\`)) continue
      if (!bare.includes('\\')) continue
      if (PHP_OWN_NAMESPACES.has(bare.split('\\')[0])) continue
      problems.push(`${rel} imports ${name}, which is neither the project nor PHP itself (the generated program has no dependencies)`)
    }
    const code = stripComments(text)
    if (/\b(?:require|include)(?:_once)?\b[^;]*vendor\//.test(code)) problems.push(`${rel} loads a file from vendor/, which the program does not have`)
  }
  return problems
}
