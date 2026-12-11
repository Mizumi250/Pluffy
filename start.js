#!/usr/bin/env node

// ============================================================
// PLUFF — START SCRIPT
// Starts Pluff (frontend + backend + queue worker + reverb)
// Usage: node start.js
// ============================================================

import { execSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT_DIR   = path.dirname(fileURLToPath(import.meta.url))
const ENGINE_DIR = path.join(ROOT_DIR, 'engine')
const STACKS_DIR = path.join(ENGINE_DIR, 'frontend')

// Active stacks — read from arkzen.json
const arkzenJson  = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'arkzen.json'), 'utf-8'))
const activeStack    = arkzenJson.activeStack    ?? 'nextjs'    // web stack
const activeAppStack = arkzenJson.activeAppStack ?? null        // app stack
const activeDesktopStack = arkzenJson.activeDesktopStack ?? null // desktop stack
const hasAppStack    = !!arkzenJson.activeAppStack

const DESKTOP_STACKS = ['tauri', 'electron']
const isDesktop = activeDesktopStack !== null && DESKTOP_STACKS.includes(activeDesktopStack)
const hasDesktopStack = isDesktop
// The flutter stack serves both categories: one project, so one watcher even when both categories select it.
// ios and macos are generator watchers too (an XcodeGen spec plus SwiftUI sources; building needs a Mac).
const KT_STACKS = ['android', 'compose-desktop', 'flutter', 'ios', 'macos']
const isKtDesktop = (activeDesktopStack === 'compose-desktop' || activeDesktopStack === 'flutter' || activeDesktopStack === 'macos')
  && !(activeDesktopStack === 'flutter' && activeAppStack === 'flutter')

// ── PLATFORM SELECTION (CLI flags, does NOT touch arkzen.json) ─
//   node start.js                    → everything configured in arkzen.json
//   node start.js --only=web         → web only
//   node start.js --only=web,app     → web + app
//   node start.js --skip=desktop     → everything except desktop
//   node start.js --only=terminal    → rebuild terminal programs when their tatemono changes
const cliArgs = process.argv.slice(2)
const parseList = (flag) => {
  const hit = cliArgs.find(a => a.startsWith(`--${flag}=`))
  return hit ? hit.split('=')[1].split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : null
}
const onlyList = parseList('only')
const skipList = parseList('skip') ?? []
const VALID_PLATFORMS = ['web', 'app', 'desktop', 'terminal']
for (const p of [...(onlyList ?? []), ...skipList]) {
  if (!VALID_PLATFORMS.includes(p)) {
    console.log(`\n  ✗ Unknown platform "${p}". Use: ${VALID_PLATFORMS.join(', ')}\n`)
    process.exit(1)
  }
}
const wanted = (p) => (onlyList ? onlyList.includes(p) : true) && !skipList.includes(p)

const runTerminal = Boolean(onlyList && onlyList.includes('terminal') && !skipList.includes('terminal'))
let terminalWatcher = null
if (runTerminal) {
  const terminalDir = path.join(ROOT_DIR, 'engine', 'terminal')
  const requiredTools = ['tsx', 'js-yaml', 'tar', 'fflate']
  const installed = requiredTools.every(name => fs.existsSync(path.join(terminalDir, 'node_modules', name, 'package.json')))
  if (!installed) {
    console.log('\n  ✗ The terminal tools are not installed. Run: node mizumi.js deps install terminal\n')
    process.exit(1)
  }
  terminalWatcher = spawn(process.execPath, [path.join(terminalDir, 'watch.js')], { cwd: ROOT_DIR, stdio: 'inherit' })
  terminalWatcher.on('error', err => {
    console.error(`\n  ✗ Could not start the terminal watcher: ${err.message}\n`)
    process.exit(1)
  })

  if (onlyList.every(platform => platform === 'terminal')) {
    console.log('\n  ✓ Terminal watcher running (Ctrl+C stops it)\n')
    process.on('SIGINT', () => { terminalWatcher.kill(); process.exit(0) })
    terminalWatcher.on('exit', code => process.exit(code ?? 0))
    await new Promise(() => {})
  }
}

let runWeb     = wanted('web')
const runApp     = wanted('app')     && hasAppStack
const runDesktop = wanted('desktop') && hasDesktopStack
const runKtDesktop = wanted('desktop') && isKtDesktop

// Desktop shells (Tauri / Electron) just wrap the running web dev server,
// so desktop cannot run without web.
if (runDesktop && !runWeb) {
  console.log('  ⚠ Desktop wraps the web dev server — enabling web too.')
  runWeb = true
}
if (onlyList && onlyList.includes('app') && !hasAppStack) {
  console.log('  ⚠ --only=app requested but no app stack is set. Run: node mizumi.js app <stack>')
}
if (!runWeb && !runApp && !runDesktop && !runKtDesktop && !runTerminal) {
  console.log('\n  ✗ Nothing to start — no selected platform is configured.\n')
  process.exit(1)
}
// Inertia stacks are Laravel monoliths: Vite runs from engine/backend/laravel-inertia.
const INERTIA_STACKS = ['react-inertia', 'vue-inertia']
const IS_INERTIA = INERTIA_STACKS.includes(activeStack)
const WEB_DEV_URL = IS_INERTIA ? 'http://localhost:5173' : 'http://localhost:3000'

// Backend dir — Inertia uses its own Laravel instance
const INERTIA_BACKEND_DIR = path.join(ENGINE_DIR, 'backend', 'laravel-inertia')
// Active backend (arkzen.json "activeBackend"). The Inertia stacks always use their own Laravel.
const activeBackend = IS_INERTIA ? 'laravel-inertia' : (arkzenJson.activeBackend ?? 'laravel')
const IS_EXPRESS = activeBackend === 'express'
const IS_FASTAPI = activeBackend === 'fastapi'
const IS_ASPNET = activeBackend === 'aspnet'
const IS_SPRING = activeBackend === 'spring-boot'
const IS_GO = activeBackend === 'go'
const IS_RUST = activeBackend === 'rust'
// Spring Boot entry point (compiled from engine/backend/spring-boot/src/main/java).
// Change this if the Java class lives under a different package.
const SPRING_SERVER_CLASS = 'dev.pluff.Server'
const PYTHON_ENV = IS_FASTAPI
  ? { ...process.env, PYTHONUTF8: process.env.PYTHONUTF8 || '1' }
  : process.env
const IMPLEMENTED_BACKENDS = ['laravel', 'laravel-inertia', 'express', 'fastapi', 'aspnet', 'spring-boot', 'go', 'rust']
if (!IMPLEMENTED_BACKENDS.includes(activeBackend)) {
  console.log(`\n  ✗ Backend "${activeBackend}" is selected but not built yet. Run: node mizumi.js backend laravel\n`)
  process.exit(1)
}
const BACKEND_DIR = IS_INERTIA
  ? INERTIA_BACKEND_DIR
  : path.join(ENGINE_DIR, 'backend', activeBackend)

function findRustCargo() {
  const cargo = process.platform === 'win32' ? 'cargo.exe' : 'cargo'
  const cargoHome = process.env.CARGO_HOME || path.join(os.homedir(), '.cargo')
  const pathCandidates = (process.env.PATH ?? '')
    .split(path.delimiter)
    .filter(Boolean)
    .map(directory => path.join(directory, cargo))
  return [...pathCandidates, path.join(cargoHome, 'bin', cargo)]
    .find(candidate => fs.existsSync(candidate)) ?? null
}

function findRustMsvcLinker() {
  if (process.platform !== 'win32') return null
  const pathCandidates = (process.env.PATH ?? '')
    .split(path.delimiter)
    .filter(Boolean)
    .map(directory => path.join(directory, 'link.exe'))
  const configuredTools = process.env.VCToolsInstallDir
    ? [path.join(process.env.VCToolsInstallDir, 'bin', 'Hostx64', 'x64', 'link.exe')]
    : []
  return [...configuredTools, ...pathCandidates]
    .find(candidate => fs.existsSync(candidate) && (
      configuredTools.includes(candidate) || /[\\/]VC[\\/]Tools[\\/]MSVC[\\/]/i.test(candidate)
    )) ?? null
}

function findRustGnuGcc() {
  const gcc = process.platform === 'win32' ? 'gcc.exe' : 'gcc'
  const pathCandidates = (process.env.PATH ?? '')
    .split(path.delimiter)
    .filter(Boolean)
    .map(directory => path.join(directory, gcc))
  const candidates = [...pathCandidates]
  if (process.platform === 'win32') {
    const packagesDir = path.join(
      process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
      'Microsoft',
      'WinGet',
      'Packages',
    )
    if (fs.existsSync(packagesDir)) {
      for (const packageName of fs.readdirSync(packagesDir)) {
        if (packageName.startsWith('BrechtSanders.WinLibs.POSIX.MSVCRT_')) {
          candidates.push(path.join(packagesDir, packageName, 'mingw64', 'bin', gcc))
        }
      }
    }
  }
  return candidates.find(candidate => fs.existsSync(candidate)) ?? null
}

const RUST_CARGO = IS_RUST ? findRustCargo() : null
const RUST_GNU_TOOLCHAIN = 'stable-x86_64-pc-windows-gnu'
const RUST_MINGW_GCC = IS_RUST ? findRustGnuGcc() : null
const RUST_GNU_TOOLCHAIN_DIR = path.join(
  process.env.RUSTUP_HOME || path.join(os.homedir(), '.rustup'),
  'toolchains',
  RUST_GNU_TOOLCHAIN,
)
const RUST_USE_GNU = IS_RUST
  && process.platform === 'win32'
  && !!RUST_MINGW_GCC
  && fs.existsSync(RUST_GNU_TOOLCHAIN_DIR)
  && !findRustMsvcLinker()
  && !process.env.RUSTUP_TOOLCHAIN

const WEB_DIR = path.join(STACKS_DIR, activeStack)
const TAURI_DIR = path.join(STACKS_DIR, 'tauri')
const ELECTRON_DIR = path.join(STACKS_DIR, 'electron')
const APP_DIR = activeAppStack ? path.join(STACKS_DIR, activeAppStack) : null

// Spring Boot is launched straight from the Maven classpath (target/classpath.txt),
// so no spring-boot-maven-plugin is needed in pom.xml.
function springClasspath() {
  const deps = fs.readFileSync(path.join(BACKEND_DIR, 'target', 'classpath.txt'), 'utf-8').trim()
  return [path.join(BACKEND_DIR, 'target', 'classes'), deps].join(path.delimiter)
}

function springClassFile(className) {
  return path.join(BACKEND_DIR, 'target', 'classes', ...className.split('.')) + '.class'
}

function spawnCli(command, args, options) {
  if (process.platform === 'win32' && (command === 'npm' || command === 'npx')) {
    return spawn(process.env.ComSpec || 'cmd.exe', [
      '/d',
      '/s',
      '/c',
      `${command}.cmd ${args.join(' ')}`,
    ], options)
  }
  return spawn(command, args, options)
}

function log(src, msg) {
  let prefix = ''
  if      (src === 'frontend') prefix = '\x1b[36m[Frontend]  \x1b[0m'
  else if (src === 'backend')  prefix = '\x1b[35m[Backend]   \x1b[0m'
  else if (src === 'queue')    prefix = '\x1b[33m[Queue]     \x1b[0m'
  else if (src === 'reverb')   prefix = '\x1b[35m[Reverb]    \x1b[0m'
  else if (src === 'app')      prefix = '\x1b[32m[App]       \x1b[0m'
  else if (src === 'desktop')  prefix = '\x1b[34m[Desktop]   \x1b[0m'
  console.log(`${prefix} ${msg}`)
}

function readBackendEnv() {
  const result = { ...process.env }
  const envFile = path.join(BACKEND_DIR, '.env')
  if (!fs.existsSync(envFile)) return result
  for (const line of fs.readFileSync(envFile, 'utf-8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (match && result[match[1]] === undefined) {
      result[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  }
  return result
}

function checkSetup() {
  if (IS_EXPRESS) {
    const expressOk = fs.existsSync(path.join(BACKEND_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs')) &&
      fs.existsSync(path.join(BACKEND_DIR, 'node_modules', 'better-sqlite3', 'build', 'Release', 'better_sqlite3.node'))
    if (!expressOk) {
      console.log('\n  ✗ Express backend packages are missing or the install was incomplete.')
      console.log('    Delete engine/backend/express/node_modules, then run:  node mizumi.js deps install express\n')
      process.exit(1)
    }
    const envFile = path.join(BACKEND_DIR, '.env')
    if (!fs.existsSync(envFile) && fs.existsSync(path.join(BACKEND_DIR, '.env.example'))) {
      fs.copyFileSync(path.join(BACKEND_DIR, '.env.example'), envFile)
      console.log('  ✓ Created engine/backend/express/.env from .env.example')
    }
  } else if (IS_ASPNET) {
    if (!fs.existsSync(path.join(BACKEND_DIR, 'Pluff.AspNet.csproj'))) {
      console.log('\n  ✗ ASP.NET engine is missing. Run: node setup.js --backend aspnet\n')
      process.exit(1)
    }
    if (!fs.existsSync(path.join(BACKEND_DIR, 'obj', 'project.assets.json'))) {
      console.log('\n  ✗ ASP.NET packages are missing. Run: node mizumi.js deps install aspnet\n')
      process.exit(1)
    }
    const envFile = path.join(BACKEND_DIR, '.env')
    if (!fs.existsSync(envFile) && fs.existsSync(path.join(BACKEND_DIR, '.env.example'))) {
      fs.copyFileSync(path.join(BACKEND_DIR, '.env.example'), envFile)
      console.log('  ✓ Created engine/backend/aspnet/.env from .env.example')
    }
  } else if (IS_SPRING) {
    if (!fs.existsSync(path.join(BACKEND_DIR, 'pom.xml'))) {
      console.log('\n  ✗ Spring Boot engine is missing. Run: node setup.js --backend spring-boot\n')
      process.exit(1)
    }
    if (!fs.existsSync(path.join(BACKEND_DIR, 'target', 'classpath.txt'))) {
      console.log('\n  ✗ Spring Boot packages are missing. Run: node mizumi.js deps install spring-boot\n')
      process.exit(1)
    }
    const envFile = path.join(BACKEND_DIR, '.env')
    if (!fs.existsSync(envFile) && fs.existsSync(path.join(BACKEND_DIR, '.env.example'))) {
      fs.copyFileSync(path.join(BACKEND_DIR, '.env.example'), envFile)
      console.log('  ✓ Created engine/backend/spring-boot/.env from .env.example')
    }
    console.log('  … Compiling Spring Boot backend (mvn compile)')
    try {
      execSync('mvn -B -q compile', { cwd: BACKEND_DIR, stdio: 'pipe' })
    } catch (e) {
      const msg = (e.stdout || e.stderr || e.message || '').toString().trim().split('\n').slice(0, 12).join('\n    ')
      console.log(`\n  ✗ Spring Boot compile failed:\n    ${msg}\n`)
      process.exit(1)
    }
    if (!fs.existsSync(springClassFile(SPRING_SERVER_CLASS))) {
      console.log(`\n  ✗ Spring Boot entry point ${SPRING_SERVER_CLASS} was not found after compiling.`)
      process.exit(1)
    }
  } else if (IS_FASTAPI) {
    const python = path.join(BACKEND_DIR, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin',
      process.platform === 'win32' ? 'python.exe' : 'python')
    if (!fs.existsSync(python)) {
      console.log('\n  ✗ FastAPI packages are missing. Run: node mizumi.js deps install fastapi\n')
      process.exit(1)
    }
    const envFile = path.join(BACKEND_DIR, '.env')
    if (!fs.existsSync(envFile) && fs.existsSync(path.join(BACKEND_DIR, '.env.example'))) {
      fs.copyFileSync(path.join(BACKEND_DIR, '.env.example'), envFile)
      console.log('  ✓ Created engine/backend/fastapi/.env from .env.example')
    }
  } else if (IS_GO) {
    if (!fs.existsSync(path.join(BACKEND_DIR, 'go.mod'))) {
      console.log('\n  ✗ Go engine is missing. Run: node setup.js --backend go\n')
      process.exit(1)
    }
    if (!fs.existsSync(path.join(BACKEND_DIR, 'go.sum'))) {
      console.log('\n  ✗ Go packages are missing. Run: node mizumi.js deps install go\n')
      process.exit(1)
    }
    const envFile = path.join(BACKEND_DIR, '.env')
    if (!fs.existsSync(envFile) && fs.existsSync(path.join(BACKEND_DIR, '.env.example'))) {
      fs.copyFileSync(path.join(BACKEND_DIR, '.env.example'), envFile)
      console.log('  ✓ Created engine/backend/go/.env from .env.example')
    }
  } else if (IS_RUST) {
    if (!fs.existsSync(path.join(BACKEND_DIR, 'Cargo.toml'))) {
      console.log('\n  ✗ Rust engine is missing. Run: node setup.js --backend rust\n')
      process.exit(1)
    }
    if (!RUST_CARGO) {
      console.log('\n  ✗ Cargo was not found. Install Rust with rustup or add Cargo to PATH, then retry.\n')
      process.exit(1)
    }
    if (!fs.existsSync(path.join(BACKEND_DIR, 'Cargo.lock'))) {
      console.log('\n  ✗ Rust packages are missing. Run: node mizumi.js deps install rust\n')
      process.exit(1)
    }
    const envFile = path.join(BACKEND_DIR, '.env')
    if (!fs.existsSync(envFile) && fs.existsSync(path.join(BACKEND_DIR, '.env.example'))) {
      fs.copyFileSync(path.join(BACKEND_DIR, '.env.example'), envFile)
      console.log('  ✓ Created engine/backend/rust/.env from .env.example')
    }
  } else {
  const artisan = path.join(BACKEND_DIR, 'artisan')
  if (!fs.existsSync(artisan)) {
    console.log('\n  ✗ Engine not set up yet. Run: node setup.js\n')
    process.exit(1)
  }

  if (!fs.existsSync(path.join(BACKEND_DIR, 'vendor', 'autoload.php'))) {
    console.log('\n  ✗ Laravel packages missing (vendor/autoload.php).')
    console.log('    Frontends were installed, but the PHP backend was not.')
    console.log(`    Run:  node mizumi.js deps install ${path.basename(BACKEND_DIR)}\n`)
    process.exit(1)
  }
  }

  if (runWeb && !fs.existsSync(path.join(WEB_DIR, 'node_modules'))) {
    console.log(`\n  ✗ Web stack packages not installed (${activeStack}). Run: node mizumi.js deps install ${activeStack}\n`)
    process.exit(1)
  }

  if (runDesktop && activeDesktopStack === 'tauri' && !fs.existsSync(path.join(TAURI_DIR, 'node_modules'))) {
    console.log('\n  ✗ Tauri packages not installed. Run: node setup.js\n')
    process.exit(1)
  }

  if (runDesktop && activeDesktopStack === 'electron' && !fs.existsSync(path.join(ELECTRON_DIR, 'node_modules'))) {
    console.log('\n  ✗ Electron packages not installed. Run: node setup.js\n')
    process.exit(1)
  }

  if (runKtDesktop && !fs.existsSync(path.join(STACKS_DIR, activeDesktopStack, 'node_modules'))) {
    console.log(`\n  ✗ ${activeDesktopStack} packages not installed. Run: node setup.js\n`)
    process.exit(1)
  }

  if (runApp && !fs.existsSync(path.join(APP_DIR, 'node_modules'))) {
    console.log(`\n  ✗ App stack packages not installed (${activeAppStack}). Run: node setup.js\n`)
    process.exit(1)
  }
}

function startBackend() {
  const backendName = IS_EXPRESS ? 'Express' : IS_FASTAPI ? 'FastAPI' : IS_ASPNET ? 'ASP.NET Core' : IS_SPRING ? 'Spring Boot' : IS_GO ? 'Go' : IS_RUST ? 'Rust' : 'Laravel'
  log('backend', `Starting ${backendName} on http://localhost:8000`)
  if (RUST_USE_GNU) log('backend', 'Using the Rust GNU toolchain with MinGW GCC')

  const proc = IS_EXPRESS
    ? spawn('npx', ['tsx', 'src/server.ts'], { cwd: BACKEND_DIR, stdio: 'pipe', shell: process.platform === 'win32', env: { ...process.env, PORT: '8000' } })
    : IS_FASTAPI
      ? spawn(path.join(BACKEND_DIR, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin',
          process.platform === 'win32' ? 'python.exe' : 'python'),
        ['-m', 'uvicorn', 'pluff.server:app', '--host', '0.0.0.0', '--port', '8000'],
        { cwd: BACKEND_DIR, stdio: 'pipe', env: { ...PYTHON_ENV, PORT: '8000' } })
    : IS_ASPNET
      ? spawn('dotnet', ['run', '--no-restore', '--project', 'Pluff.AspNet.csproj'], {
          cwd: BACKEND_DIR,
          stdio: 'pipe',
          env: { ...process.env, ASPNETCORE_URLS: 'http://0.0.0.0:8000' },
        })
    : IS_SPRING
      ? spawn('java', ['-cp', springClasspath(), SPRING_SERVER_CLASS], {
          cwd: BACKEND_DIR,
          stdio: 'pipe',
          env: { ...process.env, PORT: '8000' },
        })
    : IS_GO
      ? spawn('go', ['run', './cmd/server'], {
          cwd: BACKEND_DIR,
          stdio: 'pipe',
          env: {
            ...readBackendEnv(),
            PORT: '8000',
            PLUFF_ROOT: ROOT_DIR,
            ARKZEN_GO_AUTORESTART: '1',
          },
        })
    : IS_RUST
      ? spawn(RUST_CARGO, [...(RUST_USE_GNU ? [`+${RUST_GNU_TOOLCHAIN}`] : []), 'run'], {
          cwd: BACKEND_DIR,
          stdio: 'pipe',
          env: {
            ...readBackendEnv(),
            PATH: [
              path.dirname(RUST_CARGO),
              ...(RUST_USE_GNU ? [path.dirname(RUST_MINGW_GCC)] : []),
              process.env.PATH,
            ].filter(Boolean).join(path.delimiter),
            ...(RUST_USE_GNU && !process.env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER
              ? { CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER: RUST_MINGW_GCC }
              : {}),
            CARGO: RUST_CARGO,
            ARKZEN_RUST_AUTORESTART: '1',
            ...(RUST_USE_GNU ? { RUSTUP_TOOLCHAIN: RUST_GNU_TOOLCHAIN } : {}),
            PORT: '8000',
            PLUFF_ROOT: ROOT_DIR,
          },
        })
    : spawn('php', ['artisan', 'serve', '--host=0.0.0.0', '--port=8000'], {
        cwd: BACKEND_DIR,
        stdio: 'pipe',
      })

  let goRestartRequested = false
  let goRestartOutput = ''
  const logBackendOutput = (data) => {
    const output = String(data)
    if (IS_GO && !goRestartRequested) {
      goRestartOutput = `${goRestartOutput}${output}`.slice(-256)
      goRestartRequested = goRestartOutput.includes('restarting Go engine to load recompiled tatemono modules')
    }
    output.trim().split('\n').forEach(line => {
      if (line.trim()) log('backend', line.trim())
    })
  }
  proc.stdout.on('data', logBackendOutput)
  proc.stderr.on('data', logBackendOutput)
  proc.on('close', (code) => {
    if (IS_RUST && code === 75) {
      log('backend', 'Rust engine compiled generated Tatemono handlers — restarting...')
      setTimeout(() => { backend = startBackend() }, 400)
      return
    }
    if (IS_GO && (code === 75 || (goRestartRequested && code !== 0 && code !== null))) {
      log('backend', 'Go engine recompiled generated modules — restarting to load them...')
      setTimeout(() => { backend = startBackend() }, 400)
      return
    }
    if (code !== 0) log('backend', `Exited with code ${code}`)
  })
  proc.on('error', (error) => {
    log('backend', `Failed to start ${backendName}: ${error.message}`)
  })

  return proc
}

function startQueueWorker() {
  if (IS_ASPNET) {
    log('queue', 'ASP.NET jobs/events use an in-process queue; durable queues and cron scheduling are not implemented')
    return null
  }
  if (IS_GO) {
    log('queue', 'Go database queue worker + cron scheduler run inside the backend process')
    return null
  }
  if (IS_RUST) {
    log('queue', 'Rust job-test emulations run in-process; durable queues and cron scheduling are not implemented')
    return null
  }
  if (IS_SPRING) {
    log('queue', 'Spring Boot jobs and scheduled commands run in-process; queue persistence is not implemented')
    return null
  }
  log('queue', IS_EXPRESS
    ? 'Starting queue worker + scheduler (tsx src/worker.ts)'
    : IS_FASTAPI
      ? 'Starting queue worker + scheduler (python -m pluff.worker)'
      : 'Starting queue worker (php artisan queue:work --queue=default,heavy --sleep=3 --tries=3)')

  let crashes = 0
  const spawnWorker = () => {
    const startedAt = Date.now()
    const proc = IS_EXPRESS
      ? spawn('npx', ['tsx', 'src/worker.ts'], { cwd: BACKEND_DIR, stdio: 'pipe', shell: process.platform === 'win32', env: process.env })
      : IS_FASTAPI
        ? spawn(path.join(BACKEND_DIR, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin',
            process.platform === 'win32' ? 'python.exe' : 'python'), ['-m', 'pluff.worker'],
          { cwd: BACKEND_DIR, stdio: 'pipe', env: PYTHON_ENV })
        : spawn('php', ['artisan', 'queue:work', '--queue=default,heavy', '--sleep=3', '--tries=3'], {
          cwd: BACKEND_DIR,
          stdio: 'pipe',
          env: process.env,
        })

    proc.stdout.on('data', (data) => {
      String(data).trim().split('\n').forEach(line => {
        if (line.trim()) log('queue', line.trim())
      })
    })
    proc.stderr.on('data', (data) => {
      String(data).trim().split('\n').forEach(line => {
        if (line.trim()) log('queue', line.trim())
      })
    })
    proc.on('exit', (code) => {
      if (code !== 0) {
        crashes += 1
        const instant = Date.now() - startedAt < 4000
        if (instant && crashes >= 3) {
          log('queue', IS_EXPRESS ? 'Stopped restarting. Express worker is not booting — run: node mizumi.js deps install express'
            : IS_FASTAPI ? 'Stopped restarting. FastAPI worker is not booting — run: node mizumi.js deps install fastapi'
            : 'Stopped restarting. Laravel is not booting — run: node setup.js --backend')
          return
        }
        log('queue', `Exited with code ${code}, restarting in 3 seconds...`)
        setTimeout(spawnWorker, 3000)
      } else {
        crashes = 0
      }
    })

    return proc
  }

  return spawnWorker()
}

function startReverb() {
  log('reverb', 'Starting Laravel Reverb WebSocket server on port 8080')

  const proc = spawn('php', ['artisan', 'reverb:start', '--host=0.0.0.0', '--port=8080', '--debug'], {
    cwd: BACKEND_DIR,
    stdio: 'pipe',
    env: process.env,
  })

  proc.stdout.on('data', (data) => {
    String(data).trim().split('\n').forEach(line => {
      if (line.trim()) log('reverb', line.trim())
    })
  })
  proc.stderr.on('data', (data) => {
    String(data).trim().split('\n').forEach(line => {
      if (line.trim()) log('reverb', line.trim())
    })
  })
  proc.on('exit', (code) => {
    if (code !== 0) log('reverb', `Exited with code ${code}`)
  })

  return proc
}

function pipeLog(src, tag, proc) {
  proc.stdout.on('data', (data) => {
    String(data).trim().split('\n').forEach(line => {
      if (line.trim()) log(src, `${tag} ${line.trim()}`)
    })
  })
  proc.stderr.on('data', (data) => {
    String(data).trim().split('\n').forEach(line => {
      if (line.trim()) log(src, `${tag} ${line.trim()}`)
    })
  })
  proc.on('exit', (code) => {
    if (code !== 0) log(src, `${tag} Exited with code ${code}`)
  })
}

function startDesktopStack() {
  const desktopEnv = {
    ...process.env,
    FORCE_COLOR: '1',
    DESKTOP_DEV_URL: WEB_DEV_URL,
  }

  if (activeDesktopStack === 'tauri') {
    log('desktop', `Starting Tauri window → ${WEB_DEV_URL}`)
    const runtimeConfigPath = path.join(TAURI_DIR, 'tauri.runtime.conf.json')
    fs.writeFileSync(runtimeConfigPath, JSON.stringify({ build: { devUrl: WEB_DEV_URL } }))
    const tauri = spawnCli('npm', ['run', 'dev', '--', '--config', 'tauri.runtime.conf.json'], {
      cwd: TAURI_DIR,
      stdio: 'pipe',
      env: desktopEnv,
    })
    const removeRuntimeConfig = () => {
      fs.rmSync(runtimeConfigPath, { force: true })
    }
    tauri.once('exit', removeRuntimeConfig)
    tauri.once('error', (error) => {
      removeRuntimeConfig()
      log('desktop', `[Tauri] Failed to launch: ${error.message}`)
    })
    pipeLog('desktop', '[Tauri]', tauri)
    return tauri
  }

  log('desktop', `Starting Electron window → ${WEB_DEV_URL}`)
  const electron = spawnCli('npm', ['run', 'dev'], {
    cwd: ELECTRON_DIR,
    stdio: 'pipe',
    env: desktopEnv,
  })
  pipeLog('desktop', '[Electron]', electron)
  return electron
}

function startWebStack() {
  // ── REACT-INERTIA / VUE-INERTIA ───────────────────────────
  // Same Laravel app; the Vue entry has its own Vite config (npm run dev:vue).
  if (IS_INERTIA) {
    const viteScript = activeStack === 'vue-inertia' ? 'dev:vue' : 'dev'
    log('frontend', `Starting Inertia Vite (laravel-inertia, ${activeStack}) on http://localhost:5173`)
    const vite = spawnCli('npm', ['run', viteScript], {
      cwd: BACKEND_DIR,
      stdio: 'pipe',
      env: { ...process.env, FORCE_COLOR: '1' },
    })
    pipeLog('frontend', '[Vite]', vite)

    log('frontend', 'Starting Inertia builder watcher')
    const watcher = spawnCli('npm', ['run', 'watch'], {
      cwd: WEB_DIR,
      stdio: 'pipe',
      env: { ...process.env, FORCE_COLOR: '1' },
    })
    pipeLog('frontend', '[Watcher]', watcher)

    return [vite, watcher]
  }

  // ── ASTRO ─────────────────────────────────────────────────
  if (activeStack === 'astro') {
    log('frontend', 'Starting Astro on http://localhost:3000')
    const astro = spawnCli('npm', ['run', 'dev'], {
      cwd: WEB_DIR,
      stdio: 'pipe',
      env: { ...process.env, FORCE_COLOR: '1' },
    })
    pipeLog('frontend', '[Astro]', astro)
    return astro
  }

  // ── ALL OTHER WEB STACKS (nextjs, react-vite, tanstack-start, vue, svelte, angular, nuxt, sveltekit) ─
  log('frontend', `Starting ${activeStack} on http://localhost:3000`)
  const proc = spawnCli('npm', ['run', 'dev'], {
    cwd: WEB_DIR,
    stdio: 'pipe',
    env: { ...process.env, FORCE_COLOR: '1' },
  })
  pipeLog('frontend', '', proc)
  return proc
}

function startAppStack() {
  // Process 1: sync shared core + start arkzen watcher
  // (dev script = "npm run sync:shared && npm run arkzen")
  log('app', `Starting ${activeAppStack} dev (sync + watcher)`)
  const watcher = spawnCli('npm', ['run', 'dev'], {
    cwd: APP_DIR,
    stdio: 'pipe',
    env: { ...process.env, FORCE_COLOR: '1' },
  })
  pipeLog('app', '[Watcher]', watcher)

  if (KT_STACKS.includes(activeAppStack)) {
    log('app', `${activeAppStack}: the watcher writes ${activeAppStack === 'flutter' ? 'a Flutter project' : activeAppStack === 'ios' ? 'an Xcode project (XcodeGen spec and SwiftUI sources)' : 'a Gradle project'} to engine/frontend/${activeAppStack}/generated/`)
    return [watcher]
  }

  // Process 2: platform bundler / dev server — command differs per app stack
  // Expo:               `npx expo start`        (Metro — scan QR with Expo Go)
  // React Native (bare): `npx react-native start` (plain Metro — launch the
  //                       app separately with `npm run android` / `npm run ios`)
  // Lynx:                `npx rspeedy dev`        (Rsbuild dev server — scan QR
  //                       with the LynxExplorer app)
  let bundlerArgs
  let bundlerLabel
  const bundlerEnv = { ...process.env, FORCE_COLOR: '1' }

  if (activeAppStack === 'expo') {
    bundlerArgs  = ['expo', 'start', '--clear', '--lan']
    bundlerLabel = 'Metro bundler — scan QR with Expo Go'
    // On a phone, "localhost" is the phone itself, so point the app at this PC's LAN IP
    // unless the user already configured EXPO_PUBLIC_ARKZEN_BACKEND_URL.
    const expoEnvFile = path.join(APP_DIR, '.env')
    const configured  = process.env.EXPO_PUBLIC_ARKZEN_BACKEND_URL ||
      (fs.existsSync(expoEnvFile) && /^EXPO_PUBLIC_ARKZEN_BACKEND_URL=\S/m.test(fs.readFileSync(expoEnvFile, 'utf-8')))
    const ip = lanIp()
    if (!configured && ip) {
      bundlerEnv.EXPO_PUBLIC_ARKZEN_BACKEND_URL = `http://${ip}:8000`
      log('app', `Expo backend URL: http://${ip}:8000`)
    }
  } else if (activeAppStack === 'lynx') {
    // Lynx's `npm run dev` already invokes rspeedy dev and binds the dev
    // server port — spawning a second `npx rspeedy dev` causes EADDRINUSE.
    // The watcher process IS the bundler for Lynx; nothing else to start.
    log('app', 'Lynx (Rspeedy dev server already running via watcher)')
    return [watcher]
  } else {
    bundlerArgs  = ['react-native', 'start']
    bundlerLabel = `run "npm run android" in another shell to launch the app`
  }

  log('app', `Starting ${activeAppStack} (${bundlerLabel})`)
  const bundler = spawnCli('npx', bundlerArgs, {
    cwd: APP_DIR,
    stdio: 'pipe',
    env: bundlerEnv,
  })
  pipeLog('app', '[Bundler]', bundler)

  return [watcher, bundler]
}

function lanIp() {
  const ips = Object.values(os.networkInterfaces()).flat()
    .filter(a => a && a.family === 'IPv4' && !a.internal)
    .map(a => a.address)
  return ips.find(a => a.startsWith('192.168.')) ?? ips.find(a => a.startsWith('10.')) ?? ips[0] ?? null
}

// ── BOOT ──────────────────────────────────────────────────────

console.log('\n╔════════════════════════════════════════╗')
console.log('║            PLUFF STARTING              ║')
console.log('╚════════════════════════════════════════╝\n')

checkSetup()

// Storage symlink (Laravel only; Express has its own storage handler)
if (!IS_EXPRESS && !IS_FASTAPI && !IS_ASPNET && !IS_SPRING && !IS_GO && !IS_RUST) {
  try {
    execSync('php artisan storage:link --force', {
      cwd: BACKEND_DIR,
      stdio: 'pipe'
    })
    console.log('  ✓ Storage symlink created/updated')
  } catch (e) {
    console.log('  ⚠ Storage symlink failed (run: php artisan storage:link --force)')
  }
}

// Start backend services for the web stack (app + desktop run alongside it)
let backend = null
let queue = null
let reverb = null
backend = startBackend()
queue   = startQueueWorker()
reverb  = IS_EXPRESS || IS_FASTAPI || IS_ASPNET || IS_SPRING || IS_GO || IS_RUST ? null : startReverb()

// Start web stack
const web = runWeb ? startWebStack() : null

// Start app stack (if configured)
let app = null
if (runApp) {
  console.log(`  ✓ Starting app stack: ${activeAppStack}`)
  app = startAppStack()
}

// Start desktop shell (if configured) — wraps the running web URL
let desktop = null
if (runDesktop) {
  console.log(`  ✓ Starting desktop stack: ${activeDesktopStack}`)
  desktop = startDesktopStack()
}

let ktDesktop = null
if (runKtDesktop) {
  console.log(`  ✓ Starting desktop stack: ${activeDesktopStack} (generator watcher)`)
  const watcher = spawnCli('npm', ['run', 'dev'], {
    cwd: path.join(STACKS_DIR, activeDesktopStack),
    stdio: 'pipe',
    env: { ...process.env, FORCE_COLOR: '1' },
  })
  pipeLog('desktop', '[Watcher]', watcher)
  ktDesktop = [watcher]
}

// ── SHUTDOWN ──────────────────────────────────────────────────
process.on('SIGINT', () => {
  console.log('\n\n  Shutting down Pluff...')
  ;[backend, queue, reverb, web, app, desktop, ktDesktop, terminalWatcher].flat().filter(Boolean).forEach(p => p?.kill())
  process.exit(0)
})

// ── FOOTER ────────────────────────────────────────────────────
console.log('\n  Tatemonos folder: tatemonos/your-project/core.tsx')
if (runWeb) console.log(`  Web stack:        ${activeStack}  → engine/frontend/${activeStack}/  (${WEB_DEV_URL})`)
if (runApp) {
  console.log(`  App stack:        ${activeAppStack}  → engine/frontend/${activeAppStack}/`)
}
if (runDesktop || runKtDesktop) {
  console.log(`  Desktop stack:    ${activeDesktopStack}  → engine/frontend/${activeDesktopStack}/`)
}
console.log('  Export project:   node export.js project-name')
console.log('  Pick platforms:   node mizumi.js start --only=web,app   (or --skip=desktop; --only=terminal rebuilds terminal programs)')
console.log('  Switch stacks:    node mizumi.js web / node mizumi.js app / node mizumi.js desktop\n')
