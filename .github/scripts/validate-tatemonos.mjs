#!/usr/bin/env node
/**
 * Validates the tatemonos that apply to one engine target, using the engine's own validator.
 *
 *   node .github/scripts/validate-tatemonos.mjs backend  <laravel|laravel-inertia|express|fastapi|spring-boot|aspnet|go|rust>
 *   node .github/scripts/validate-tatemonos.mjs frontend <stack>      (the stack's dependencies must be installed)
 *   node .github/scripts/validate-tatemonos.mjs game     <godot|unity|unreal>
 *
 * Run from the repo root. Nothing in the repo is modified: backends are switched in a temporary copy of
 * arkzen.json, and game tatemonos are generated into a temporary folder.
 * Exit code 1 when any tatemono that applies to the target fails validation.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const [mode, target] = process.argv.slice(2)
if (!mode || !target) {
  console.error('usage: validate-tatemonos.mjs <backend|frontend|game> <target>')
  process.exit(2)
}

const read = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
const names = fs.readdirSync(path.join(ROOT, 'tatemonos'))
  .filter(n => fs.existsSync(path.join(ROOT, 'tatemonos', n, 'core.tsx')))
  .sort()
const has = (src, re) => re.test(src)
const isGame = src => /^[ \t]*\/\*\s*@arkzen:(godot|unity|unreal):/m.test(src)

// A tatemono written for another backend is "inactive" here. That is a choice of backend, not a mistake.
const INACTIVE = /has no :[a-z]+ variant for backend|inactive on /

// Which tatemonos apply to a frontend stack. Framework / toolkit tokens come from the parser
// (web: vue, svelte, angular; native: dart, kt, swift). Everything else is generic web or generic native.
const WEB_TOKEN = /@arkzen:web:[a-z]+:(vue|svelte|angular):/
const NATIVE_TOKEN = /@arkzen:native:[a-z]+:(dart|kt|swift):/
const isWebToken = (src, t) => new RegExp(`@arkzen:web:[a-z]+:${t}:`).test(src)
const isNativeToken = (src, t) => new RegExp(`@arkzen:native:[a-z]+:${t}:`).test(src)
const genericWeb = src => has(src, /@arkzen:web:/) && !has(src, WEB_TOKEN)
const genericNative = src => has(src, /@arkzen:native:/) && !has(src, NATIVE_TOKEN)
const FRONTEND_FILTER = {
  nextjs: genericWeb, 'react-vite': genericWeb, 'tanstack-start': genericWeb, astro: genericWeb, 'react-inertia': genericWeb,
  vue: s => isWebToken(s, 'vue'), nuxt: s => isWebToken(s, 'vue'), 'vue-inertia': s => isWebToken(s, 'vue'),
  svelte: s => isWebToken(s, 'svelte'), sveltekit: s => isWebToken(s, 'svelte'),
  angular: s => isWebToken(s, 'angular'),
  expo: s => genericNative(s) && !has(s, /\blynx\b/i), 'react-native': s => genericNative(s) && !has(s, /\blynx\b/i),
  lynx: s => genericNative(s) && has(s, /\blynx\b/i),
  flutter: s => isNativeToken(s, 'dart'), android: s => isNativeToken(s, 'kt'), 'compose-desktop': s => isNativeToken(s, 'kt'),
  ios: s => isNativeToken(s, 'swift'), macos: s => isNativeToken(s, 'swift'),
}

async function loadValidator(stackDir, validatorFile) {
  const req = createRequire(path.join(stackDir, 'package.json'))
  let tsxApi
  try {
    tsxApi = req.resolve('tsx/esm/api')
  } catch {
    throw new Error(`tsx is not installed for ${path.relative(ROOT, stackDir)}. Run "npm ci" there first.`)
  }
  const { tsImport } = await import(pathToFileURL(tsxApi).href)
  const mod = await tsImport(pathToFileURL(validatorFile).href, import.meta.url)
  if (typeof mod.validateTatemono !== 'function') throw new Error(`${validatorFile} does not export validateTatemono`)
  return mod.validateTatemono
}

function quiet(fn) {
  const log = console.log, err = console.error, warn = console.warn, cwd = process.cwd()
  console.log = console.error = console.warn = () => {}
  return { run: (dir) => { try { if (dir) process.chdir(dir); return fn() } finally { process.chdir(cwd); console.log = log; console.error = err; console.warn = warn } } }
}

const results = { checked: 0, skipped: [], failed: [] }
const record = (name, res) => {
  const inactive = res.errors.filter(e => INACTIVE.test(e))
  const errors = res.errors.filter(e => !INACTIVE.test(e))
  if (inactive.length && !errors.length) { results.skipped.push(name); return }
  results.checked++
  if (errors.length || res.valid === false) results.failed.push(`${name}: ${(errors.length ? errors : ['invalid']).join('; ')}`)
}

async function main() {
  if (mode === 'game') {
    const key = { godot: 'godot', unity: 'unity', unreal: 'unreal' }[target]
    if (!key) throw new Error(`unknown game engine "${target}"`)
    const { default: _ignored } = { default: null }
    const gen = await import(pathToFileURL(path.join(ROOT, 'engine', 'game', key, 'generator.js')).href)
    const fnName = { godot: 'generateGodotProject', unity: 'generateUnityProject', unreal: 'generateUnrealProject' }[key]
    for (const name of names) {
      const filePath = path.join(ROOT, 'tatemonos', name, 'core.tsx')
      const src = read(filePath)
      if (!new RegExp(`^[ \\t]*\\/\\*\\s*@arkzen:${key}:`, 'm').test(src)) continue
      const out = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-ci-game-'))
      const log = console.log
      console.log = () => {}
      try {
        gen[fnName]({ tatemonoPath: filePath, outputDir: out })
        results.checked++
      } catch (e) {
        results.checked++
        results.failed.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)
      } finally {
        console.log = log
        fs.rmSync(out, { recursive: true, force: true })
      }
    }
  } else if (mode === 'frontend') {
    const filter = FRONTEND_FILTER[target]
    const stackDir = path.join(ROOT, 'engine', 'frontend', target)
    const validatorFile = path.join(stackDir, 'arkzen', 'core', 'validator.ts')
    if (!filter) throw new Error(`no tatemono filter for frontend "${target}" (stacks without a validator: tauri, electron, wxt)`)
    if (!fs.existsSync(validatorFile)) throw new Error(`no validator at ${path.relative(ROOT, validatorFile)}`)
    const validate = await loadValidator(stackDir, validatorFile)
    for (const name of names) {
      const filePath = path.join(ROOT, 'tatemonos', name, 'core.tsx')
      const src = read(filePath)
      if (isGame(src) || !filter(src)) continue
      const q = quiet(() => validate(filePath))
      try { record(name, q.run(stackDir)) } catch (e) { results.checked++; results.failed.push(`${name}: ${e instanceof Error ? e.message : String(e)}`) }
    }
  } else if (mode === 'backend') {
    // Validate in a temporary workspace whose arkzen.json points at this backend.
    const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-ci-backend-'))
    const config = JSON.parse(read(path.join(ROOT, 'arkzen.json')))
    if (target === 'laravel-inertia') { config.activeStack = 'react-inertia'; delete config.activeBackend }
    else { config.activeStack = config.activeStack === 'react-inertia' || config.activeStack === 'vue-inertia' ? 'react-vite' : (config.activeStack || 'react-vite'); config.activeBackend = target }
    fs.writeFileSync(path.join(ws, 'arkzen.json'), JSON.stringify(config))
    fs.cpSync(path.join(ROOT, 'tatemonos'), path.join(ws, 'tatemonos'), { recursive: true })
    // Any web validator carries the backend rules; react-vite has the lightest dependencies.
    const stackDir = path.join(ROOT, 'engine', 'frontend', 'react-vite')
    const validate = await loadValidator(stackDir, path.join(stackDir, 'arkzen', 'core', 'validator.ts'))
    for (const name of names) {
      const filePath = path.join(ws, 'tatemonos', name, 'core.tsx')
      const src = read(filePath)
      // Native-only tatemonos need a native validator (expo, react-native, lynx), so the frontend jobs cover them.
      if (isGame(src) || !has(src, /@arkzen:web:/)) { results.skipped.push(name); continue }
      const q = quiet(() => validate(filePath))
      try { record(name, q.run(stackDir)) } catch (e) { results.checked++; results.failed.push(`${name}: ${e instanceof Error ? e.message : String(e)}`) }
    }
    fs.rmSync(ws, { recursive: true, force: true })
  } else {
    throw new Error(`unknown mode "${mode}"`)
  }

  const lines = [
    `Tatemono validation: ${mode} ${target}`,
    `  validated: ${results.checked}`,
    `  skipped (not for this target): ${results.skipped.length}`,
    `  failed: ${results.failed.length}`,
    ...results.failed.map(f => `  FAIL ${f}`),
  ]
  console.log(lines.join('\n'))
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Tatemonos: ${mode} ${target}\n\nValidated ${results.checked}, skipped ${results.skipped.length} (not for this target), failed ${results.failed.length}.\n\n${results.failed.map(f => `- ${f}`).join('\n')}\n`)
  }
  if (results.failed.length) process.exitCode = 1
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
