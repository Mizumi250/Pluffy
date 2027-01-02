// Static checks on a generated C# project.
import fs from 'node:fs'
import path from 'node:path'

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['bin', 'obj', 'release'].includes(entry.name)) continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (entry.name.endsWith('.cs')) out.push(p)
  }
  return out
}

// Every using of a C# source file, comments removed: { name, isStatic }. An alias (using A = B.C;) gives its target.
export function usingsOf(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  return [...code.matchAll(/^\s*(?:global\s+)?using\s+(static\s+)?(?:\w+\s*=\s*)?(?:global::)?([\w.]+)\s*;/gm)].map(m => ({ name: m[2], isStatic: !!m[1] }))
}

// Returns a list of problems. Empty means the project uses only its own namespace and the .NET base class library
// (System and System.*). Nothing from Pluffy can be reached.
export function checkCsUsings(projectDir, { namespace: ns } = {}) {
  const problems = []
  for (const file of walk(projectDir)) {
    const rel = path.relative(projectDir, file).split(path.sep).join('/')
    for (const { name } of usingsOf(fs.readFileSync(file, 'utf8'))) {
      if (/arkzen|pluffy/i.test(name)) { problems.push(`${rel} uses ${name}, which points at Pluffy`); continue }
      if (name === ns || name.startsWith(`${ns}.`)) continue
      if (name === 'System' || name.startsWith('System.')) continue
      problems.push(`${rel} uses ${name}, which is neither the project nor the .NET base class library (the generated program has no packages)`)
    }
  }
  return problems
}
