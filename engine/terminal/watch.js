#!/usr/bin/env node
// Rebuild terminal programs when their tatemono source changes. This watcher is opt-in.

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const TATEMONOS = path.join(ROOT, 'tatemonos')
const ONLY = process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? null
const POLL_MS = 700
const SETTLE_MS = 400
const MAX_OUTPUT = 128 * 1024

const stamp = () => new Date().toTimeString().slice(0, 8)
const say = message => console.log(`  [terminal ${stamp()}] ${message}`)

function terminalTatemonos() {
  if (!fs.existsSync(TATEMONOS)) return []
  return fs.readdirSync(TATEMONOS, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && (!ONLY || entry.name === ONLY))
    .map(entry => entry.name)
    .filter(name => {
      const file = path.join(TATEMONOS, name, 'core.tsx')
      return fs.existsSync(file) && /@arkzen:term:project\b/.test(fs.readFileSync(file, 'utf8'))
    })
}

const seen = new Map()
const queue = []
let building = false
let activeChild = null

function build(name) {
  return new Promise(resolve => {
    const outputDir = path.join(ROOT, 'projects', 'terminal', name, 'ts')
    const hasOutput = fs.existsSync(path.join(outputDir, 'node_modules'))
    const args = [path.join(HERE, 'cli.js'), 'build', name, '--no-verify', ...(hasOutput ? ['--no-install'] : [])]
    say(`building ${name}`)
    activeChild = spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    let settled = false
    const collect = chunk => {
      if (output.length < MAX_OUTPUT) output += chunk.toString().slice(0, MAX_OUTPUT - output.length)
    }
    activeChild.stdout.on('data', collect)
    activeChild.stderr.on('data', collect)

    const finish = (code, error) => {
      if (settled) return
      settled = true
      activeChild = null
      if (error || code !== 0) {
        say(`${name} did not build${error ? `: ${error.message}` : ` (exit ${code ?? 1})`}`)
        const lines = output.trim().split(/\r?\n/).filter(Boolean).slice(-12)
        for (const line of lines) console.log(line)
      } else {
        say(`${name} is up to date`)
      }
      resolve()
    }
    activeChild.once('error', error => finish(1, error))
    activeChild.once('close', code => finish(code ?? 1))
  })
}

async function drain() {
  if (building) return
  building = true
  while (queue.length) await build(queue.shift())
  building = false
}

function scan(initial) {
  for (const name of terminalTatemonos()) {
    const mtime = fs.statSync(path.join(TATEMONOS, name, 'core.tsx')).mtimeMs
    if (seen.get(name) === mtime) continue
    const first = !seen.has(name)
    seen.set(name, mtime)
    if (first && initial) continue
    setTimeout(() => {
      if (!queue.includes(name)) {
        queue.push(name)
        drain()
      }
    }, SETTLE_MS)
  }
}

const names = terminalTatemonos()
if (ONLY && !names.length) {
  console.error(`\n  ✗ ${ONLY} is not a terminal tatemono (no @arkzen:term:project block in tatemonos/${ONLY}/core.tsx)\n`)
  process.exit(1)
}
say(names.length ? `watching ${names.join(', ')}` : 'no terminal tatemonos yet. Create one with: node mizumi.js new <name> --template=cli')
scan(true)
setInterval(() => scan(false), POLL_MS)
process.on('SIGINT', () => {
  activeChild?.kill()
  process.exit(0)
})
