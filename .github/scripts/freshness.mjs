#!/usr/bin/env node
/**
 * Dependency freshness check: are the direct dependencies and core framework versions of an engine
 * folder on the latest stable release?
 *
 *   node .github/scripts/freshness.mjs --dir engine/frontend/nextjs --core next,react,react-dom --strict
 *   node .github/scripts/freshness.mjs --dir engine/backend/rust --dir engine/backend/go --core axum,tokio
 *   node .github/scripts/freshness.mjs --native-versions dart,kt           (the versions.ts files under engine/shared/arkzen)
 *
 * A dependency is "behind" when the newest stable release is NOT admitted by the version the manifest
 * declares: a new major behind a caret range, or an exact pin that is not the newest.
 * Patch and minor releases inside a caret range are fine; they are picked up on install.
 *
 *   --core a,b,c   names that count as core frameworks. With --strict, a core dependency that is behind
 *                  fails the run (exit 1). Every other dependency that is behind is only listed.
 *   --strict       turn core findings into a failing exit code. A core dependency that lags only by a patch release
 *                  (8.4.2 declared, 8.4.3 out) is listed as "patch" and does not fail the run.
 *   --ignore-file  JSON of deliberate holds (default .github/freshness-ignore.json): { "package": "reason" }, or
 *                  { "where::package": "reason" } to hold it only where the manifest path contains "where".
 *
 * Registry lookups that fail (network, rate limit) are reported as "unchecked" and never fail the run.
 * Manifests understood: package.json, requirements.txt, Cargo.toml, go.mod, pom.xml, *.csproj, composer.json.
 * Set FRESHNESS_FIXTURE=<file.json> ({"npm:react":"19.3.1", ...}) to use fixed "latest" versions offline.
 */
import fs from 'node:fs'
import path from 'node:path'

// ---------- arguments ----------
const argv = process.argv.slice(2)
const opts = { dirs: [], core: new Set(), strict: false, native: [], ignoreFile: '.github/freshness-ignore.json' }
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (a === '--dir') opts.dirs.push(argv[++i])
  else if (a === '--core') argv[++i].split(',').map(s => s.trim()).filter(Boolean).forEach(n => opts.core.add(n))
  else if (a === '--strict') opts.strict = true
  else if (a === '--native-versions') opts.native = argv[++i].split(',').map(s => s.trim()).filter(Boolean)
  else if (a === '--ignore-file') opts.ignoreFile = argv[++i]
  else { console.error(`unknown argument ${a}`); process.exit(2) }
}
if (!opts.dirs.length && !opts.native.length) { console.error('nothing to check: pass --dir and/or --native-versions'); process.exit(2) }

// ---------- versions ----------
const NUM = /^v?(\d+)(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:\.(\d+))?(?:[-.]?([0-9A-Za-z][0-9A-Za-z.-]*))?(?:\+.*)?$/
function parseV(text) {
  const m = String(text).trim().match(NUM)
  if (!m) return null
  const wild = x => x === undefined || /^[xX*]$/.test(x)
  const parts = [m[1], m[2], m[3]].filter(x => !wild(x)).length
  const pre = m[5] && /[A-Za-z-]/.test(m[5]) && !/^\d+$/.test(m[5]) ? m[5] : ''
  return { n: [Number(m[1]), wild(m[2]) ? 0 : Number(m[2]), wild(m[3]) ? 0 : Number(m[3]), m[4] ? Number(m[4]) : 0], parts, pre, raw: text }
}
const cmp = (a, b) => { for (let i = 0; i < 4; i++) if (a.n[i] !== b.n[i]) return a.n[i] < b.n[i] ? -1 : 1; return 0 }
const isStable = v => { const p = parseV(v); return !!p && !p.pre && !/(dev|alpha|beta|rc|snapshot|preview|milestone)/i.test(String(v)) }
const pickMax = list => list.filter(isStable).map(v => ({ v, p: parseV(v) })).filter(x => x.p).sort((a, b) => cmp(a.p, b.p)).pop()?.v

/** npm / composer / cargo style ranges. mode 'cargo': a bare "0.7" means ^0.7. Returns null when unsure. */
function satisfies(range, version, mode = 'npm') {
  const ver = parseV(version)
  if (!ver) return null
  const alts = String(range).replace(/\s*\|\|?\s*/g, ' || ').split(' || ')
  let unsure = false
  for (const alt of alts) {
    const tokens = alt.replace(/,/g, ' ').replace(/(>=|<=|>|<|=|\^|~)\s+/g, '$1').trim().split(/\s+/).filter(Boolean)
    if (!tokens.length) return true
    let ok = true
    for (const tok of tokens) {
      if (/^(\*|x|latest|)$/i.test(tok)) continue
      const m = tok.match(/^(\^|~|>=|<=|>|<|=)?(.+)$/)
      const op = m[1] || ''
      const base = parseV(m[2])
      if (!base) { unsure = true; ok = false; break }
      const lo = { n: [...base.n] }
      let hi = null
      const [M, mi, pa] = base.n
      const caret = op === '^' || (mode === 'cargo' && op === '')
      if (caret) {
        if (M > 0 || base.parts === 1) hi = [M + 1, 0, 0]
        else if (mi > 0 || base.parts === 2) hi = [0, mi + 1, 0]
        else hi = [0, 0, pa + 1]
      } else if (op === '~') {
        hi = base.parts === 1 ? [M + 1, 0, 0] : [M, mi + 1, 0]
      } else if (op === '' || op === '=') {
        if (base.parts < 3) hi = base.parts === 1 ? [M + 1, 0, 0] : [M, mi + 1, 0]
        else { if (cmp(ver, lo) !== 0) ok = false; continue }
      } else if (op === '>=') { if (cmp(ver, lo) < 0) ok = false; continue }
      else if (op === '>') { if (cmp(ver, lo) <= 0) ok = false; continue }
      else if (op === '<=') { if (cmp(ver, lo) > 0) ok = false; continue }
      else if (op === '<') { if (cmp(ver, lo) >= 0) ok = false; continue }
      if (cmp(ver, lo) < 0 || cmp(ver, { n: [...hi, 0] }) >= 0) ok = false
    }
    if (ok) return true
  }
  return unsure ? null : false
}

/** PEP 440 style specifiers: "name>=1.2,<3". */
function satisfiesPy(spec, version) {
  const ver = parseV(version)
  if (!ver) return null
  if (!spec) return true
  for (const part of spec.split(',').map(s => s.trim()).filter(Boolean)) {
    const m = part.match(/^(==|>=|<=|~=|!=|<|>)\s*(.+)$/)
    if (!m) return null
    const base = parseV(m[2].replace(/\.\*$/, ''))
    if (!base) return null
    const c = cmp(ver, base)
    if (m[1] === '==') { if (m[2].endsWith('.*') ? ver.n[0] !== base.n[0] || (base.parts > 1 && ver.n[1] !== base.n[1]) : c !== 0) return false }
    else if (m[1] === '>=' && c < 0) return false
    else if (m[1] === '<=' && c > 0) return false
    else if (m[1] === '>' && c <= 0) return false
    else if (m[1] === '<' && c >= 0) return false
    else if (m[1] === '!=' && c === 0) return false
    else if (m[1] === '~=') { if (c < 0 || ver.n[0] !== base.n[0] || (base.parts > 2 && ver.n[1] !== base.n[1])) return false }
  }
  return true
}

// ---------- registries ----------
const FIXTURE = process.env.FRESHNESS_FIXTURE ? JSON.parse(fs.readFileSync(process.env.FRESHNESS_FIXTURE, 'utf8')) : null
const cache = new Map()
async function getJson(url, text = false) {
  const delays = [2000, 5000, 12000]
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'pluffy-ci-freshness (github.com/Mizumi250/Pluffy)', accept: text ? '*/*' : 'application/json' }, signal: AbortSignal.timeout(20000) })
      if (res.status === 404) return null
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { retry: res.status === 429 || res.status >= 500 })
      return text ? await res.text() : await res.json()
    } catch (e) {
      const retryable = e.retry !== false   // network errors, timeouts, 429 and 5xx are retried; other HTTP errors are not
      if (!retryable || attempt >= delays.length) throw e
      await new Promise(r => setTimeout(r, delays[attempt]))
    }
  }
}
const goEscape = s => s.replace(/[A-Z]/g, c => '!' + c.toLowerCase())
const sparsePath = n => { n = n.toLowerCase(); return n.length === 1 ? `1/${n}` : n.length === 2 ? `2/${n}` : n.length === 3 ? `3/${n[0]}/${n}` : `${n.slice(0, 2)}/${n.slice(2, 4)}/${n}` }
const lookups = {
  npm: async n => (await getJson(`https://registry.npmjs.org/${n.replace('/', '%2f')}/latest`))?.version,
  pypi: async n => (await getJson(`https://pypi.org/pypi/${n}/json`))?.info?.version,
  crates: async n => {
    const body = await getJson(`https://index.crates.io/${sparsePath(n)}`, true)
    if (!body) return null
    return pickMax(body.trim().split('\n').map(l => JSON.parse(l)).filter(r => !r.yanked).map(r => r.vers))
  },
  go: async n => (await getJson(`https://proxy.golang.org/${goEscape(n)}/@latest`))?.Version?.replace(/^v/, ''),
  maven: async n => {
    const [g, a, host] = n.split(':')
    const base = host === 'google' ? 'https://dl.google.com/android/maven2' : 'https://repo1.maven.org/maven2'
    const xml = await getJson(`${base}/${g.replace(/\./g, '/')}/${a}/maven-metadata.xml`, true)
    if (!xml) return null
    const all = [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1])
    return pickMax(all)
  },
  nuget: async n => { const d = await getJson(`https://api.nuget.org/v3-flatcontainer/${n.toLowerCase()}/index.json`); return d ? pickMax(d.versions) : null },
  composer: async n => {
    const d = await getJson(`https://repo.packagist.org/p2/${n}.json`)
    const list = d?.packages?.[n]
    return list ? pickMax(list.map(x => String(x.version).replace(/^v/, ''))) : null
  },
  pub: async n => (await getJson(`https://pub.dev/api/packages/${n}`))?.latest?.version,
  gradle: async () => (await getJson('https://services.gradle.org/versions/current'))?.version,
}
async function latest(eco, name) {
  const key = `${eco}:${name}`
  if (FIXTURE) return FIXTURE[key] ?? null
  if (!cache.has(key)) cache.set(key, lookups[eco](name).catch(e => ({ error: String(e.message || e) })))
  const v = await cache.get(key)
  return v
}

// ---------- manifests -> [{eco, name, declared, mode?, extra}] ----------
const readText = f => fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')
const SKIP_NPM = /^(workspace:|file:|link:|git\+|git:|github:|https?:|npm:|portal:|patch:)/

function fromPackageJson(file) {
  const j = JSON.parse(readText(file))
  const out = []
  for (const section of ['dependencies', 'devDependencies']) {
    for (const [name, declared] of Object.entries(j[section] || {})) {
      if (SKIP_NPM.test(String(declared))) continue
      out.push({ eco: 'npm', name, declared: String(declared), section })
    }
  }
  return out
}
function fromRequirements(file) {
  const out = []
  for (const raw of readText(file).split('\n')) {
    const line = raw.split('#')[0].split(';')[0].trim()
    if (!line || line.startsWith('-')) continue
    const m = line.match(/^([A-Za-z0-9._-]+)(?:\[[^\]]*\])?\s*(.*)$/)
    if (m) out.push({ eco: 'pypi', name: m[1].toLowerCase().replace(/_/g, '-'), declared: m[2].trim() || '(any)', py: m[2].trim() })
  }
  return out
}
function fromCargo(file) {
  const text = readText(file)
  const out = []
  const sections = [...text.matchAll(/^\[(dependencies|dev-dependencies|build-dependencies|target\.[^\]]*dependencies)\]\n([\s\S]*?)(?=^\[|$(?![\s\S]))/gm)]
  for (const s of sections) {
    for (const line of s[2].split('\n')) {
      const m = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]+)"|\{[^}]*?\bversion\s*=\s*"([^"]+)"[^}]*\})/)
      if (m && !/\bpath\s*=|\bgit\s*=/.test(line)) out.push({ eco: 'crates', name: m[1], declared: m[2] || m[3], mode: 'cargo' })
    }
  }
  return out
}
function fromGoMod(file) {
  const out = []
  const text = readText(file)
  const blocks = [...text.matchAll(/^require\s*\(([\s\S]*?)^\)/gm)].map(m => m[1]).concat([...text.matchAll(/^require\s+(\S+\s+\S+.*)$/gm)].map(m => m[1]))
  for (const b of blocks) {
    for (const line of b.split('\n')) {
      if (!line.trim() || line.includes('// indirect')) continue
      const m = line.trim().match(/^(\S+)\s+v(\S+)/)
      if (m) out.push({ eco: 'go', name: m[1], declared: m[2], exact: true })
    }
  }
  return out
}
function fromPom(file) {
  const xml = readText(file).replace(/<!--[\s\S]*?-->/g, '')
  const props = Object.fromEntries([...(xml.match(/<properties>([\s\S]*?)<\/properties>/)?.[1] || '').matchAll(/<([\w.-]+)>([^<]*)<\/\1>/g)].map(m => [m[1], m[2].trim()]))
  const resolve = v => v?.replace(/\$\{([^}]+)\}/g, (_, k) => props[k] ?? `\${${k}}`)
  const out = []
  const parent = xml.match(/<parent>([\s\S]*?)<\/parent>/)?.[1]
  if (parent) {
    const g = parent.match(/<groupId>([^<]+)/)?.[1], a = parent.match(/<artifactId>([^<]+)/)?.[1], v = parent.match(/<version>([^<]+)/)?.[1]
    if (g && a && v) out.push({ eco: 'maven', name: `${g}:${a}`, declared: v.trim(), exact: true })
  }
  for (const d of xml.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)) {
    const g = d[1].match(/<groupId>([^<]+)/)?.[1], a = d[1].match(/<artifactId>([^<]+)/)?.[1], v = resolve(d[1].match(/<version>([^<]+)/)?.[1])
    if (g && a && v && !v.includes('${')) out.push({ eco: 'maven', name: `${g}:${a}`, declared: v.trim(), exact: true })
  }
  return out
}
function fromCsproj(file) {
  const out = []
  for (const m of readText(file).matchAll(/<PackageReference\s+[^>]*Include="([^"]+)"[^>]*Version="([^"]+)"/g)) {
    if (/^[[(]/.test(m[2]) || m[2].includes('$(')) continue
    out.push({ eco: 'nuget', name: m[1], declared: m[2], exact: true })
  }
  return out
}
function fromComposer(file) {
  const j = JSON.parse(readText(file))
  const out = []
  for (const section of ['require', 'require-dev']) {
    for (const [name, declared] of Object.entries(j[section] || {})) {
      if (name === 'php' || name.startsWith('ext-') || name.startsWith('lib-')) continue
      out.push({ eco: 'composer', name, declared: String(declared) })
    }
  }
  return out
}

/** engine/shared/arkzen/native-{dart,kt}/versions.ts: the versions generated Flutter / Gradle projects pin. */
function fromNative(kind) {
  const file = path.join('engine', 'shared', 'arkzen', `native-${kind}`, 'versions.ts')
  const text = readText(file)
  const val = key => text.match(new RegExp(`\\b${key}:\\s*'([^']+)'`))?.[1]
  const rows = []
  if (kind === 'dart') {
    for (const [key, pkg] of [['http', 'http'], ['sharedPreferences', 'shared_preferences'], ['windowManager', 'window_manager'], ['flutterLints', 'flutter_lints']]) {
      const v = val(key)
      if (v) rows.push({ eco: 'pub', name: pkg, declared: v, mode: 'npm', label: `dart:${key}` })
    }
  } else {
    const map = [
      ['kotlin', 'maven', 'org.jetbrains.kotlin:kotlin-stdlib'],
      ['compose', 'maven', 'org.jetbrains.compose:org.jetbrains.compose.gradle.plugin'],
      ['agp', 'maven', 'com.android.tools.build:gradle:google'],
      ['gradle', 'gradle', 'gradle'],
      ['coroutines', 'maven', 'org.jetbrains.kotlinx:kotlinx-coroutines-core'],
      ['serialization', 'maven', 'org.jetbrains.kotlinx:kotlinx-serialization-json'],
      ['activityCompose', 'maven', 'androidx.activity:activity-compose:google'],
    ]
    for (const [key, eco, name] of map) {
      const v = val(key)
      if (v) rows.push({ eco, name, declared: v, exact: true, label: `kt:${key}` })
    }
  }
  return rows.map(r => ({ ...r, native: true, core: true }))
}

function collect(dir) {
  const rows = []
  const add = (file, fn) => { if (fs.existsSync(file)) for (const r of fn(file)) rows.push({ ...r, source: path.relative(process.cwd(), file) }) }
  add(path.join(dir, 'package.json'), fromPackageJson)
  add(path.join(dir, 'requirements.txt'), fromRequirements)
  add(path.join(dir, 'Cargo.toml'), fromCargo)
  add(path.join(dir, 'src-tauri', 'Cargo.toml'), fromCargo)
  add(path.join(dir, 'go.mod'), fromGoMod)
  add(path.join(dir, 'pom.xml'), fromPom)
  add(path.join(dir, 'composer.json'), fromComposer)
  for (const e of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (e.endsWith('.csproj')) add(path.join(dir, e), fromCsproj)
  return rows
}

// ---------- evaluate ----------
function status(row, newest) {
  if (row.exact && !String(row.declared).includes('*')) return cmp(parseV(newest), parseV(row.declared) ?? { n: [-1, 0, 0, 0] }) === 0 ? 'ok' : (parseV(row.declared) ? 'behind' : 'skip')
  if (row.eco === 'pypi') { const r = satisfiesPy(row.py, newest); return r === null ? 'skip' : r ? 'ok' : 'behind' }
  const r = satisfies(row.declared, newest, row.mode || 'npm')
  return r === null ? 'skip' : r ? 'ok' : 'behind'
}

const ignore = fs.existsSync(opts.ignoreFile) ? JSON.parse(readText(opts.ignoreFile)) : {}

/** True when the newest release differs from the declared version only in the patch number (8.4.2 vs 8.4.3). */
function isPatchLag(declared, newest) {
  const d = parseV(String(declared).replace(/^[\^~=v<>\s]+/, ''))
  const n = parseV(newest)
  return !!d && !!n && d.n[0] === n.n[0] && d.n[1] === n.n[1] && cmp(d, n) < 0
}

/** An ignore key is "package" (everywhere) or "where::package" (only when the manifest path contains "where"). */
function heldReason(row, label) {
  for (const [key, reason] of Object.entries(ignore)) {
    const [where, pkg] = key.includes('::') ? key.split('::') : [null, key]
    if ((pkg === row.name || pkg === label) && (!where || String(row.source).includes(where))) return reason
  }
  return null
}
const rows = []
for (const dir of opts.dirs) {
  if (!fs.existsSync(dir)) { console.error(`directory not found: ${dir}`); process.exit(2) }
  const found = collect(dir)
  if (!found.length) console.log(`note: no known manifest in ${dir}`)
  rows.push(...found)
}
for (const kind of opts.native) rows.push(...fromNative(kind).map(r => ({ ...r, source: `engine/shared/arkzen/native-${kind}/versions.ts` })))

// de-duplicate identical (eco,name,declared)
const seen = new Set()
const unique = rows.filter(r => { const k = `${r.eco}|${r.name}|${r.declared}|${r.source}`; if (seen.has(k)) return false; seen.add(k); return true })

const queue = [...unique]
const results = []
async function worker() {
  while (queue.length) {
    const row = queue.shift()
    const newest = await latest(row.eco, row.name)
    const label = row.label || row.name
    const core = row.core || opts.core.has(row.name) || opts.core.has(label)
    if (newest && typeof newest === 'object' && newest.error) results.push({ ...row, label, core, state: 'unchecked', newest: '', note: newest.error })
    else if (!newest) results.push({ ...row, label, core, state: 'unchecked', newest: '', note: 'not found' })
    else {
      let state = status(row, newest)
      let note = ''
      const hold = heldReason(row, label)
      if (state === 'behind' && hold) { state = 'held'; note = hold }
      results.push({ ...row, label, core, state, newest, note, patchLag: state === 'behind' && isPatchLag(row.declared, newest) })
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker))

const order = { behind: 0, held: 1, unchecked: 2, skip: 3, ok: 4 }
results.sort((a, b) => order[a.state] - order[b.state] || Number(b.core) - Number(a.core) || a.label.localeCompare(b.label))
const behind = results.filter(r => r.state === 'behind')
const coreBehind = behind.filter(r => r.core && !r.patchLag)
const ok = results.filter(r => r.state === 'ok').length
const unchecked = results.filter(r => r.state === 'unchecked')

const lines = []
lines.push(`Freshness: ${results.length} direct dependencies checked, ${ok} current, ${behind.length} behind (${coreBehind.length} core), ${results.filter(r => r.state === 'held').length} held, ${unchecked.length} unchecked.`)
for (const r of [...behind, ...results.filter(r => r.state === 'held')]) {
  lines.push(`  ${r.state === 'held' ? 'HELD  ' : r.patchLag ? 'patch ' : r.core ? 'CORE  ' : 'behind'} ${r.label} ${r.declared} -> ${r.newest} (${r.eco}, ${r.source})${r.note ? ` - ${r.note}` : ''}`)
}
if (unchecked.length) lines.push(`  unchecked: ${unchecked.slice(0, 12).map(r => `${r.label} (${r.note})`).join(', ')}${unchecked.length > 12 ? ', ...' : ''}`)
console.log(lines.join('\n'))

if (process.env.GITHUB_STEP_SUMMARY) {
  const t = [`### Dependency freshness: ${[...opts.dirs, ...opts.native.map(k => `native-${k}`)].join(', ')}`, '', `${results.length} direct dependencies: **${ok} current**, **${behind.length} behind** (${coreBehind.length} core), ${unchecked.length} unchecked.`, '']
  if (behind.length) {
    t.push('| | Package | Declared | Latest | Where |', '|---|---|---|---|---|')
    for (const r of behind) t.push(`| ${r.core ? '**core**' : ''} | ${r.label} | \`${r.declared}\` | \`${r.newest}\` | ${r.source} |`)
  }
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, t.join('\n') + '\n')
}

if (opts.strict && coreBehind.length) {
  console.error(`\nFAIL: ${coreBehind.length} core ${coreBehind.length === 1 ? 'dependency is' : 'dependencies are'} behind the latest stable release.`)
  console.error('Update them, or record a deliberate hold in .github/freshness-ignore.json ({"package": "reason"}).')
  process.exitCode = 1
}
