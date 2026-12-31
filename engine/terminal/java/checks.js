// Static checks on a generated Java project.
import fs from 'node:fs'
import path from 'node:path'

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['bin', 'build', 'release'].includes(entry.name)) continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (entry.name.endsWith('.java')) out.push(p)
  }
  return out
}

// Every import of a Java source file, comments removed: { name, isStatic }.
export function importsOf(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  return [...code.matchAll(/^\s*import\s+(static\s+)?([\w.*]+)\s*;/gm)].map(m => ({ name: m[2], isStatic: !!m[1] }))
}

// Returns a list of problems. Empty means the project imports only its own package and the JDK (java.*, javax.*,
// jdk.*). Nothing from Pluffy can be reached.
export function checkJavaImports(projectDir, { package: pkg } = {}) {
  const problems = []
  for (const file of walk(projectDir)) {
    const rel = path.relative(projectDir, file).split(path.sep).join('/')
    for (const { name } of importsOf(fs.readFileSync(file, 'utf8'))) {
      if (/arkzen|pluffy/i.test(name)) { problems.push(`${rel} imports ${name}, which points at Pluffy`); continue }
      if (name === pkg || name.startsWith(`${pkg}.`)) continue
      if (/^(java|javax|jdk)\./.test(name)) continue
      problems.push(`${rel} imports ${name}, which is neither the project nor the JDK (the generated program has no dependencies)`)
    }
  }
  return problems
}
