// Release files for a built TypeScript program: a source archive, a ready to run archive and an npm package,
// each listed in SHA256SUMS. Archives repeat byte for byte: files are sorted, owners and times are fixed
// (SOURCE_DATE_EPOCH when set, otherwise 1970), and modes do not depend on the machine's umask.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { create, extract } from 'tar'
import { unzipSync, zipSync } from 'fflate'
import { run, runNpm } from '../common/run.js'

export const EXPORT_FORMATS = ['source', 'archive', 'npm_bin']

export const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
export const tail = text => text.trim().split('\n').slice(-12).join('\n')
export const epoch = env => new Date((/^\d+$/.test(env.SOURCE_DATE_EPOCH ?? '') ? Number(env.SOURCE_DATE_EPOCH) : 0) * 1000)

/**
 * The time to put in a zip. Zip cannot hold a date before 1980 and stores local time, so the date is built from the
 * UTC fields of the wanted time, which gives the same bytes in every timezone.
 */
export function zipDate(env) {
  const d = epoch(env)
  const at = d.getUTCFullYear() < 1980 ? new Date(Date.UTC(1980, 0, 1)) : d
  return new Date(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), at.getUTCHours(), at.getUTCMinutes(), at.getUTCSeconds() - (at.getUTCSeconds() % 2))
}

/** Every file and symbolic link under root, as sorted forward-slash paths. Folders are left out: extracting makes them. */
export function listTree(root, skip = () => false) {
  const out = []
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${entry.name}` : entry.name
      if (skip(r, entry)) continue
      if (entry.isDirectory()) walk(path.join(dir, entry.name), r)
      else out.push(r)
    }
  }
  walk(root, '')
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

export async function makeTar(file, cwd, paths, env) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await create({ file, cwd, gzip: { level: 9 }, portable: true, mtime: epoch(env) }, paths)
}

export function stageName(model) {
  return `${model.project.binary}-${model.project.version}`
}

export const RELEASE_MARKER = '.pluffy-terminal-release.json'

function isWithin(root, candidate) {
  const rel = path.relative(root, candidate)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel))
}

function canonicalPath(target) {
  let current = path.resolve(target)
  const suffix = []
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current)
    if (parent === current) break
    suffix.unshift(path.basename(current))
    current = parent
  }
  return path.resolve(fs.realpathSync(current), ...suffix)
}

export function releaseLocation(projectDir, outDir) {
  const project = fs.realpathSync(projectDir)
  const requested = path.resolve(outDir)
  let requestedStat
  try { requestedStat = fs.lstatSync(requested) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (requestedStat?.isSymbolicLink()) throw new Error('the release folder cannot be a symbolic link')

  const destination = canonicalPath(requested)
  const defaultRelease = path.join(project, 'release')
  if (destination === project || isWithin(destination, project)) {
    throw new Error('the release folder cannot contain the built project')
  }
  if (isWithin(project, destination) && destination !== defaultRelease) {
    throw new Error(`the release folder must be outside the built project, except for its default release folder (${defaultRelease})`)
  }
  const identity = crypto.createHash('sha256').update(project).digest('hex')
  return { destination, identity }
}

// Existing output is replaceable only when its marker, exact contents, and checksums prove it is ours.
function oldReleaseFiles(destination, identity) {
  let stat
  try { stat = fs.lstatSync(destination) } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('the release destination exists but is not a regular directory')

  const entries = fs.readdirSync(destination)
  if (!entries.length) return []
  if (!entries.includes(RELEASE_MARKER)) {
    throw new Error('the release destination is not empty and was not created by this exporter; it was left untouched')
  }

  const markerPath = path.join(destination, RELEASE_MARKER)
  const markerStat = fs.lstatSync(markerPath)
  if (!markerStat.isFile() || markerStat.isSymbolicLink()) throw new Error('the release marker is not a regular file')
  let marker
  try { marker = JSON.parse(fs.readFileSync(markerPath, 'utf8')) } catch {
    throw new Error('the release marker is invalid; the destination was left untouched')
  }
  if (marker.format !== 1 || marker.identity !== identity || !Array.isArray(marker.artifacts)) {
    throw new Error('the release destination belongs to a different project or has an unsupported marker; it was left untouched')
  }

  const names = [RELEASE_MARKER, 'SHA256SUMS']
  const artifacts = []
  for (const artifact of marker.artifacts) {
    if (!artifact || typeof artifact.name !== 'string' || path.basename(artifact.name) !== artifact.name ||
      artifact.name === '.' || artifact.name === '..' || artifact.name === RELEASE_MARKER || artifact.name === 'SHA256SUMS' ||
      typeof artifact.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(artifact.sha256) ||
      artifacts.some(previous => previous.name === artifact.name)) {
      throw new Error('the release marker contains an invalid artifact; the destination was left untouched')
    }
    artifacts.push(artifact)
    names.push(artifact.name)
  }
  if (entries.slice().sort().join('\n') !== names.slice().sort().join('\n')) {
    throw new Error('the release destination contains files not listed by this exporter; it was left untouched')
  }

  const sumsPath = path.join(destination, 'SHA256SUMS')
  const sumsStat = fs.lstatSync(sumsPath)
  const expectedSums = artifacts.slice().sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(artifact => `${artifact.sha256}  ${artifact.name}`).join('\n') + (artifacts.length ? '\n' : '')
  if (!sumsStat.isFile() || sumsStat.isSymbolicLink() || fs.readFileSync(sumsPath, 'utf8') !== expectedSums) {
    throw new Error('the release checksums are invalid; the destination was left untouched')
  }
  for (const artifact of artifacts) {
    const file = path.join(destination, artifact.name)
    const fileStat = fs.lstatSync(file)
    if (!fileStat.isFile() || fileStat.isSymbolicLink() || sha256(file) !== artifact.sha256) {
      throw new Error(`the release artifact "${artifact.name}" changed; the destination was left untouched`)
    }
  }
  return names
}

function removeReleaseDirectory(directory, names) {
  for (const name of names) fs.unlinkSync(path.join(directory, name))
  fs.rmdirSync(directory)
}

export function installRelease(stage, destination, identity) {
  const previous = oldReleaseFiles(destination, identity)
  let backup = null
  if (previous !== null) {
    const parent = path.dirname(destination)
    backup = fs.mkdtempSync(path.join(parent, '.pluffy-terminal-release-backup-'))
    fs.rmdirSync(backup)
    fs.renameSync(destination, backup)
  }
  try {
    fs.renameSync(stage, destination)
  } catch (error) {
    if (backup !== null) fs.renameSync(backup, destination)
    throw error
  }
  if (backup !== null) removeReleaseDirectory(backup, previous)
}

// ── source ───────────────────────────────────────────────

async function exportSource(model, projectDir, outDir, env) {
  const stem = stageName(model)
  const files = listTree(projectDir, rel => {
    const top = rel.split('/')[0]
    return ['node_modules', 'dist', 'release'].includes(top) ||
      top.startsWith('.pluffy-terminal-release-') || top.startsWith('.pluffy-terminal-release-backup-')
  })
  const file = path.join(outDir, `${stem}-source.tar.gz`)
  // the files go under a folder named after the release, so extracting never spills into the current folder
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-src-'))
  try {
    for (const rel of files) {
      const to = path.join(stage, stem, rel)
      fs.mkdirSync(path.dirname(to), { recursive: true })
      fs.copyFileSync(path.join(projectDir, rel), to)
      fs.chmodSync(to, 0o644)
    }
    await makeTar(file, stage, files.map(f => `${stem}/${f}`), env)
  } finally { fs.rmSync(stage, { recursive: true, force: true }) }
  return file
}

// ── archive: the built program with its production dependencies ──

const SH_LAUNCHER = binary => `#!/bin/sh
# Runs ${binary} with the Node.js found on the PATH.
here=$0
while [ -h "$here" ]; do
  target=$(readlink "$here")
  case "$target" in /*) here=$target ;; *) here=$(dirname "$here")/$target ;; esac
done
dir=$(cd "$(dirname "$here")/.." && pwd)
exec node "$dir/dist/src/cli.js" "$@"
`
const CMD_LAUNCHER = () => '@echo off\r\nnode "%~dp0\\..\\dist\\src\\cli.js" %*\r\n'

async function exportArchive(model, projectDir, outDir, env, platforms) {
  const stem = stageName(model)
  const binary = model.project.binary
  const windows = platforms.some(p => p.startsWith('windows'))
  const stageParent = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-arc-'))
  const stage = path.join(stageParent, stem)
  const warnings = []
  try {
    fs.mkdirSync(stage, { recursive: true })
    const copy = (rel, mode = 0o644) => {
      const to = path.join(stage, rel)
      fs.mkdirSync(path.dirname(to), { recursive: true })
      fs.copyFileSync(path.join(projectDir, rel), to)
      fs.chmodSync(to, mode)
    }
    for (const rel of listTree(path.join(projectDir, 'dist', 'src'))) copy(`dist/src/${rel}`)
    for (const rel of ['package.json', 'package-lock.json', 'README.md']) if (fs.existsSync(path.join(projectDir, rel))) copy(rel)
    for (const dir of ['man', 'completions', ...(model.assets && !model.assets.embed ? [model.assets.dest] : [])]) {
      if (fs.existsSync(path.join(projectDir, dir))) for (const rel of listTree(path.join(projectDir, dir))) copy(`${dir}/${rel}`)
    }
    const stagedPackageFile = path.join(stage, 'package.json')
    const stagedPackage = JSON.parse(fs.readFileSync(stagedPackageFile, 'utf8'))
    if (stagedPackage.devDependencies) {
      delete stagedPackage.devDependencies
      fs.writeFileSync(stagedPackageFile, `${JSON.stringify(stagedPackage, null, 2)}\n`)
    }
    const stagedLockFile = path.join(stage, 'package-lock.json')
    if (fs.existsSync(stagedLockFile)) {
      const lock = JSON.parse(fs.readFileSync(stagedLockFile, 'utf8'))
      if (lock.packages) {
        for (const key of Object.keys(lock.packages)) {
          if (key !== '' && lock.packages[key].devOptional === true) delete lock.packages[key]
        }
        if (lock.packages['']) delete lock.packages[''].devDependencies
        fs.writeFileSync(stagedLockFile, `${JSON.stringify(lock, null, 2)}\n`)
      }
    }
    fs.mkdirSync(path.join(stage, 'bin'), { recursive: true })
    fs.writeFileSync(path.join(stage, 'bin', binary), SH_LAUNCHER(binary), { mode: 0o755 })
    fs.chmodSync(path.join(stage, 'bin', binary), 0o755)
    if (windows) fs.writeFileSync(path.join(stage, 'bin', `${binary}.cmd`), CMD_LAUNCHER(), { mode: 0o644 })

    const install = await runNpm(['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: stage })
    if (install.code !== 0) throw new Error(`npm install of the production dependencies failed:\n${tail(install.stdout + install.stderr)}`)
    // npm writes its own bookkeeping file, which changes between runs
    fs.rmSync(path.join(stage, 'node_modules', '.package-lock.json'), { force: true })

    const files = listTree(stage).map(f => `${stem}/${f}`)
    const artifacts = []
    const tgz = path.join(outDir, `${stem}-node.tar.gz`)
    await makeTar(tgz, stageParent, files, env)
    artifacts.push(tgz)
    if (windows) {
      // zip cannot hold symbolic links, so the .bin shims are left out; the .cmd launcher does not need them
      const entries = {}
      for (const rel of files) {
        const abs = path.join(stageParent, rel)
        if (fs.lstatSync(abs).isSymbolicLink()) continue
        entries[rel] = [fs.readFileSync(abs), { mtime: zipDate(env), level: 9 }]
      }
      const zip = path.join(outDir, `${stem}-node.zip`)
      fs.writeFileSync(zip, zipSync(entries))
      artifacts.push(zip)
    }
    return { artifacts, warnings }
  } finally { fs.rmSync(stageParent, { recursive: true, force: true }) }
}

// ── npm package ──────────────────────────────────────────

async function exportNpm(projectDir, outDir) {
  const r = await runNpm(['pack', '--pack-destination', outDir, '--json', '--ignore-scripts'], { cwd: projectDir })
  if (r.code !== 0) throw new Error(`npm pack failed:\n${tail(r.stdout + r.stderr)}`)
  const info = JSON.parse(r.stdout.slice(r.stdout.indexOf('[')))
  return path.join(outDir, info[0].filename)
}

/**
 * Makes the release files. formats: any of EXPORT_FORMATS. Returns { artifacts: [{ format, file, name, bytes, sha256 }], warnings }.
 * The program must already be built (dist/ exists).
 */
export async function exportTs(model, projectDir, { formats, outDir = path.join(projectDir, 'release'), env = process.env } = {}) {
  const release = releaseLocation(projectDir, outDir)
  if (!fs.existsSync(path.join(projectDir, 'dist', 'src', 'cli.js'))) throw new Error('the program is not built yet: there is no dist/src/cli.js')
  const wanted = formats ?? (model.export?.formats.length ? model.export.formats : ['archive'])
  const warnings = []
  fs.mkdirSync(path.dirname(release.destination), { recursive: true })
  const staging = fs.mkdtempSync(path.join(path.dirname(release.destination), '.pluffy-terminal-release-'))
  const made = []
  try {
    for (const format of wanted) {
      if (format === 'source') made.push({ format, file: await exportSource(model, projectDir, staging, env) })
      else if (format === 'archive') {
        const r = await exportArchive(model, projectDir, staging, env, model.export?.platforms ?? [])
        warnings.push(...r.warnings)
        for (const file of r.artifacts) made.push({ format, file })
      } else if (format === 'npm_bin') made.push({ format, file: await exportNpm(projectDir, staging) })
      else if (format === 'single_binary') warnings.push('single_binary is not generated for TypeScript yet, so it was skipped. Use archive or npm_bin.')
      else warnings.push(`${format} needs a different runtime than ts, so it was skipped.`)
    }
    const stagedArtifacts = made.map(m => ({ ...m, name: path.basename(m.file), bytes: fs.statSync(m.file).size, sha256: sha256(m.file) }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    fs.writeFileSync(path.join(staging, 'SHA256SUMS'), stagedArtifacts.map(a => `${a.sha256}  ${a.name}`).join('\n') + (stagedArtifacts.length ? '\n' : ''))
    fs.writeFileSync(path.join(staging, RELEASE_MARKER), JSON.stringify({
      format: 1,
      identity: release.identity,
      artifacts: stagedArtifacts.map(({ name, sha256: digest }) => ({ name, sha256: digest })),
    }, null, 2) + '\n')
    installRelease(staging, release.destination, release.identity)
    const artifacts = stagedArtifacts.map(a => ({ ...a, file: path.join(release.destination, a.name) }))
    return { artifacts, warnings, outDir: release.destination }
  } finally {
    if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true })
  }
}

// ── checking the release files ───────────────────────────

export async function extractTo(file) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-check-'))
  await extract({ file, cwd: dir })
  return dir
}

/** Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }. */
export async function verifyExports(model, result, { projectDir, env = process.env } = {}) {
  const steps = []
  const add = (name, ok, detail) => steps.push({ name, status: ok ? 'PASS' : 'FAIL', detail: ok ? undefined : detail })
  const binary = model.project.binary
  const version = model.project.version
  const stem = stageName(model)
  const spec = model.export
  const wantsMan = spec?.manPage === true
  const wantsCompletions = (spec?.completions.length ?? 0) > 0 || model.commands.some(c => c.builtin === 'completion')

  // the list of checksums is true
  const sums = fs.readFileSync(path.join(result.outDir, 'SHA256SUMS'), 'utf8').trim().split('\n').filter(Boolean)
  const bad = result.artifacts.filter(a => !sums.includes(`${sha256(a.file)}  ${a.name}`))
  add('SHA256SUMS matches the files', sums.length === result.artifacts.length && bad.length === 0, `wrong or missing: ${bad.map(a => a.name).join(', ') || 'a count mismatch'}`)

  for (const a of result.artifacts) {
    if (a.format === 'source') {
      const dir = await extractTo(a.file)
      try {
        const root = path.join(dir, stem)
        const files = listTree(root)
        add('source: nothing built or installed is inside', !files.some(f => /^(node_modules|dist|release)\//.test(f)), files.filter(f => /^(node_modules|dist|release)\//.test(f)).slice(0, 5).join(', '))
        add('source: the sources are there', ['package.json', 'src/cli.ts', 'tsconfig.json'].every(f => files.includes(f)), `have: ${files.slice(0, 12).join(', ')}`)
        const install = await runNpm(['install', '--no-audit', '--no-fund'], { cwd: root })
        const build = install.code === 0 ? await runNpm(['run', 'build'], { cwd: root }) : install
        const ran = build.code === 0 ? await run(process.execPath, [path.join(root, 'dist', 'src', 'cli.js'), '--version'], { env: { ...env, NO_COLOR: '1' } }) : build
        add('source: it builds from the archive alone and prints its version', build.code === 0 && ran.stdout.trim() === version, tail(ran.stdout + ran.stderr))
      } finally { fs.rmSync(dir, { recursive: true, force: true }) }
      // the same inputs make the same bytes
      const again = await exportSource(model, projectDir, fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-again-')), env)
      add('source: building it again gives the same bytes', sha256(again) === a.sha256, 'the two archives differ')
      fs.rmSync(path.dirname(again), { recursive: true, force: true })
    } else if (a.format === 'archive' && a.name.endsWith('.tar.gz')) {
      const dir = await extractTo(a.file)
      try {
        const root = path.join(dir, stem)
        const version_ = await run(process.execPath, [path.join(root, 'dist', 'src', 'cli.js'), '--version'], { env: { ...env, NO_COLOR: '1' } })
        add('archive: it runs from where it was extracted and prints its version', version_.stdout.trim() === version, tail(version_.stdout + version_.stderr))
        const help = await run(process.execPath, [path.join(root, 'dist', 'src', 'cli.js'), '--help'], { env: { ...env, NO_COLOR: '1' } })
        add('archive: --help works', help.code === 0 && help.stdout.includes(binary), tail(help.stdout + help.stderr))
        if (process.platform !== 'win32') {
          const shim = await run('sh', [path.join(root, 'bin', binary), '--version'], { env: { ...env, NO_COLOR: '1' } })
          add('archive: the launcher in bin works', shim.stdout.trim() === version, tail(shim.stdout + shim.stderr))
          const linked = path.join(dir, 'on-path', binary)
          fs.mkdirSync(path.dirname(linked), { recursive: true })
          fs.symlinkSync(path.join(root, 'bin', binary), linked)
          const viaLink = await run('sh', [linked, '--version'], { env: { ...env, NO_COLOR: '1' } })
          add('archive: the launcher works through a symbolic link', viaLink.stdout.trim() === version, tail(viaLink.stdout + viaLink.stderr))
        }
        const dependencies = fs.readdirSync(path.join(root, 'node_modules')).filter(n => !n.startsWith('.'))
        add('archive: it carries its production dependencies and no development ones', dependencies.includes('commander') && !dependencies.includes('typescript') && !dependencies.includes('@types'), `node_modules: ${dependencies.join(', ')}`)
        add('archive: no tests or sources are inside', !fs.existsSync(path.join(root, 'dist', 'tests')) && !fs.existsSync(path.join(root, 'src')), 'dist/tests or src is present')
        if (wantsMan) add('archive: the man page is inside', fs.existsSync(path.join(root, 'man', `${binary}.1`)), 'man/ is missing')
        if (wantsCompletions) add('archive: the completion scripts are inside', fs.existsSync(path.join(root, 'completions')) && fs.readdirSync(path.join(root, 'completions')).length > 0, 'completions/ is missing or empty')
      } finally { fs.rmSync(dir, { recursive: true, force: true }) }
    } else if (a.format === 'archive' && a.name.endsWith('.zip')) {
      const entries = unzipSync(new Uint8Array(fs.readFileSync(a.file)))
      const names = Object.keys(entries)
      add('archive (zip): it has the program, the Windows launcher and its dependencies', [`${stem}/bin/${binary}.cmd`, `${stem}/dist/src/cli.js`, `${stem}/package.json`].every(n => names.includes(n)) && names.some(n => n.startsWith(`${stem}/node_modules/commander/`)), `${names.length} entries`)
    } else if (a.format === 'npm_bin') {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-npm-'))
      try {
        const { list } = await import('tar')
        const names = []
        await list({ file: a.file, onReadEntry: e => names.push(e.path) })
        const has = n => names.includes(`package/${n}`)
        add('npm: the package has the program and nothing else it should not', has('dist/src/cli.js') && has('package.json') && !names.some(n => /^package\/(src|tests|node_modules|dist\/tests)\//.test(n)), names.slice(0, 15).join(', '))
        if (wantsMan) add('npm: the man page is in the package', has(`man/${binary}.1`), 'man page missing')
        const install = await runNpm(['install', '--prefix', dir, a.file, '--no-audit', '--no-fund'], { cwd: dir })
        const bin = path.join(dir, 'node_modules', '.bin', binary)
        const ran = install.code === 0 && fs.existsSync(bin) ? await run(bin, ['--version'], { env: { ...env, NO_COLOR: '1' } }) : install
        add('npm: it installs and the command prints its version', ran.stdout.trim() === version, tail(ran.stdout + ran.stderr))
        if (wantsMan && install.code === 0) {
          const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'node_modules', JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf8')).name, 'package.json'), 'utf8'))
          add('npm: package.json points at the man page', Array.isArray(pkg.man) && pkg.man[0] === `./man/${binary}.1`, JSON.stringify(pkg.man))
        }
      } finally { fs.rmSync(dir, { recursive: true, force: true }) }
    }
  }
  return steps
}
