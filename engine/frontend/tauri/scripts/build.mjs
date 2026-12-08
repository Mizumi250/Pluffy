// ============================================================
// ARKZEN TAURI — `npm run build` (engine)
//
// Builds the ACTIVE web stack (arkzen.json activeStack) to static files, then packages them:
//   1. refuse a web stack that has no static output (see web-stacks.mjs)
//   2. run that stack's static build (react-vite / vue / svelte / angular: build, nuxt: generate,
//      sveltekit: build:static)
//   3. write tauri.runtime.conf.json with frontendDist pointing at the output, run `tauri build --config`
// The committed tauri.conf.json stays as it was (react-vite/dist), so `tauri` run by hand still works.
// ============================================================
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { tauriWebSupport } from '../web-stacks.mjs'

const TAURI_DIR  = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT_DIR   = path.resolve(TAURI_DIR, '..', '..', '..')
const arkzenJson = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'arkzen.json'), 'utf-8'))
const webStack   = process.env.ARKZEN_WEB_STACK || arkzenJson.activeStack || 'react-vite'

const support = tauriWebSupport(webStack)
if (!support.ok) {
  console.error(`\n  ✗ Tauri cannot wrap the active web stack: ${support.reason}\n    Switch with: node mizumi.js web <stack>\n`)
  process.exit(1)
}

const webDir = path.join(ROOT_DIR, 'engine', 'frontend', support.dir)
const npm    = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const run = (cmd, args, cwd, extraEnv = {}) => {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...extraEnv }, shell: process.platform === 'win32' })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

console.log(`\n  ✦ Tauri: building ${webStack} (npm run ${support.buildScript})`)
run(npm, ['run', support.buildScript], webDir)

const dist = path.join(webDir, support.dist)
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error(`\n  ✗ ${support.dist}/index.html was not produced by ${webStack}. Nothing to package.\n`)
  process.exit(1)
}

const runtimeConfig = path.join(TAURI_DIR, 'tauri.runtime.conf.json')
fs.writeFileSync(runtimeConfig, JSON.stringify({ build: { frontendDist: dist } }))
console.log(`  ✦ Tauri: packaging ${path.relative(ROOT_DIR, dist)}`)
try {
  run(npm, ['exec', '--', 'tauri', 'build', '--config', 'tauri.runtime.conf.json', ...process.argv.slice(2)], TAURI_DIR)
} finally {
  fs.rmSync(runtimeConfig, { force: true })
}
