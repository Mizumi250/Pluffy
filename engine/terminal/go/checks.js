// Static checks on a generated Go project.
import fs from 'node:fs'
import path from 'node:path'

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'bin' || entry.name === 'release' || entry.name === 'vendor') continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (entry.name.endsWith('.go')) out.push(p)
  }
  return out
}

// Every import path of a Go source file, comments removed.
export function importPaths(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  const paths = []
  for (const m of code.matchAll(/^\s*import\s+(?:[\w.]+\s+)?"([^"]+)"/gm)) paths.push(m[1])
  for (const block of code.matchAll(/^\s*import\s*\(([\s\S]*?)\)/gm)) {
    for (const m of block[1].matchAll(/^\s*(?:[\w.]+\s+)?"([^"]+)"/gm)) paths.push(m[1])
  }
  return paths
}

// Returns a list of problems. Empty means the project imports only its own packages and the standard library
// (a standard library path has no dot in its first element). Nothing from Pluffy can be reached.
export function checkGoImports(projectDir, { module: mod } = {}) {
  const problems = []
  for (const file of walk(projectDir)) {
    const rel = path.relative(projectDir, file).split(path.sep).join('/')
    for (const p of importPaths(fs.readFileSync(file, 'utf8'))) {
      if (/arkzen|pluffy/i.test(p)) { problems.push(`${rel} imports "${p}", which points at Pluffy`); continue }
      if (p === mod || p.startsWith(`${mod}/`)) continue
      if (!p.split('/')[0].includes('.')) continue
      problems.push(`${rel} imports "${p}", which go.mod does not declare (the generated program uses the standard library only)`)
    }
  }
  return problems
}
