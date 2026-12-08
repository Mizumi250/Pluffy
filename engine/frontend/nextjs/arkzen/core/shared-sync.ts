// ============================================================
// ARKZEN ENGINE — SHARED CORE SYNC v4.3
//
// Copies shared engine files into each stack's arkzen/core/ so every stack
// runs identical shared logic. What a stack receives is decided by its
// sync set (STACK_SYNC_SETS below), looked up by stack folder name.
//
// Source layout (engine/shared/arkzen/):
//   engine-core/   parser, validator, backend-bridge, backends, file-writer, shared-sync.
//                  Node only (fs, path, js-yaml). No UI framework. Every stack gets these.
//   web-core/      React web runtime (hooks, stores, components, layouts use react,
//                  zustand, framer-motion) plus Node build helpers (assets.ts, sitemap.ts,
//                  pwa-builder.ts, lib/dsl-style-emitter.ts) that import only fs and path.
//   native-core/   Expo dependency surface (NativeWind, expo-router, @expo/vector-icons,
//                  react-native-reanimated, AsyncStorage). NOT a generic native layer.
//
// Destination (always): <stack>/arkzen/core/
//
// Sync sets:
//   react-web       nextjs, react-vite, tanstack-start, astro, react-inertia (and any
//                   stack name not listed, which is what v3.1 did for every non-mobile name)
//                   engine-core + web-core hooks/ lib/ stores/ components/ layouts/
//                   + assets.ts + sitemap.ts + pwa-builder.ts (as pwa-builder.shared.ts)
//   expo            engine-core + web-core hooks/ lib/ + every native-core entry
//   react-native    engine-core + web-core hooks/ lib/ + native-core minus components/ layouts/
//   lynx            engine-core + web-core hooks/ lib/ (native-core skipped entirely)
//   framework-web   vue, vue-inertia, nuxt, svelte, sveltekit, angular
//                   engine-core + the React-free web-core build helpers only:
//                   lib/dsl-style-emitter.ts, assets.ts, sitemap.ts, pwa-builder.shared.ts.
//                   The stack supplies its own router adapter, auth store, data hooks and
//                   built in components (plan section 6, Documentation/Frontend-Stack-Contract.md).
//   toolkit-native  flutter, android, compose-desktop, ios, macos
//                   engine-core only. The Node generator reads core.tsx and writes a
//                   Gradle, Flutter or Xcode project. No web-core or native-core file applies.
//
// The first four sets copy exactly what v3.1 copied, file for file.
//
// pwa-builder.shared.ts in framework-web: parsePWAConfig, generateManifest,
// generateServiceWorker, generateSWRegistration and writePWAPublicFiles are framework
// neutral. generatePWAHook, writePWAHook and generateOfflinePageJSX emit React source;
// a non-React stack must not call them. The file itself imports only fs and path.
//
// lib/cache.ts is NOT React-free: it calls create() from 'zustand', whose main entry
// imports react. It stays out of framework-web.
//
// NEVER synced (each stack owns these):
//   adapters/router.ts, adapters/Link.tsx   framework specific
//   pwa-builder.ts                          stack specific thin wrapper
//   types/index.ts                          per stack (the copies differ)
//   generated/                              runtime output
//   <stack>-builder/router/watcher          stack engine files
//   components/ + layouts/ for react-native and lynx
//   assets.ts, stores/, lib/ from native-core for lynx
//
// This sync only adds and overwrites. It never deletes a file in the destination.
// Skips unchanged files to avoid watch-restart loops.
//
// v3.0: Renamed core/ to web-core/. Split engine files into engine-core/.
// v3.1: native-core components/layouts sync to expo only.
// v4.1: Framework runtime cores. A framework-web stack whose syntax token has a
//       shared runtime (vue: engine/shared/arkzen/vue-core) also gets that folder
//       (stores, hooks, lib, components, layouts). Router adapters stay stack-owned.
//       Every other stack syncs exactly as in v4.0.
// v4.2: svelte and sveltekit get engine/shared/arkzen/svelte-core the same way.
// v4.3: angular gets engine/shared/arkzen/angular-core the same way.
// v4.0: Per-stack sync sets. framework-web and toolkit-native added for the
//       PLUFFY_FRONTEND_EXTEND_PLAN stacks. Existing stacks unchanged.
// ============================================================

import * as fs from 'fs'
import * as path from 'path'

// Engine-core files (synced to EVERY stack)
const ENGINE_FILES = ['parser.ts', 'backend-bridge.ts', 'validator.ts', 'backends.ts', 'file-writer.ts', 'shared-sync.ts'] as const

export type SyncProfile = 'react-web' | 'expo' | 'react-native' | 'lynx' | 'framework-web' | 'toolkit-native'

export interface SyncSet {
  profile:           SyncProfile
  // Whole folders copied from web-core (recursive)
  webCoreFolders:    readonly string[]
  // Single files copied from web-core, path relative to web-core
  webCoreFiles:      readonly string[]
  // Copy web-core/pwa-builder.ts to <core>/pwa-builder.shared.ts
  pwaShared:         boolean
  // null: skip native-core. Otherwise copy every native-core entry not in `exclude`.
  nativeCore:        { exclude: readonly string[] } | null
}

const SYNC_SETS: Record<SyncProfile, SyncSet> = {
  'react-web': {
    profile:        'react-web',
    webCoreFolders: ['hooks', 'lib', 'stores', 'components', 'layouts'],
    webCoreFiles:   ['assets.ts', 'sitemap.ts'],
    pwaShared:      true,
    nativeCore:     null,
  },
  // Mobile React stacks take stores/ from native-core, never from web-core.
  'expo': {
    profile:        'expo',
    webCoreFolders: ['hooks', 'lib'],
    webCoreFiles:   [],
    pwaShared:      false,
    nativeCore:     { exclude: [] },
  },
  // Bare RN has the RN runtime (AsyncStorage, require() assets, StyleSheet) but not
  // expo-router or @expo/vector-icons, so it owns components/ and layouts/.
  'react-native': {
    profile:        'react-native',
    webCoreFolders: ['hooks', 'lib'],
    webCoreFiles:   [],
    pwaShared:      false,
    nativeCore:     { exclude: ['components', 'layouts'] },
  },
  // Lynx has no react-native at all: lynx.localStorage, ES-import assets, inline styles.
  // It owns components/, layouts/, stores/, assets.ts and its own lib/dsl-lynx-style-emitter.ts.
  'lynx': {
    profile:        'lynx',
    webCoreFolders: ['hooks', 'lib'],
    webCoreFiles:   [],
    pwaShared:      false,
    nativeCore:     { exclude: ['components', 'layouts', 'assets.ts', 'stores', 'lib'] },
  },
  'framework-web': {
    profile:        'framework-web',
    webCoreFolders: [],
    webCoreFiles:   ['lib/dsl-style-emitter.ts', 'assets.ts', 'sitemap.ts'],
    pwaShared:      true,
    nativeCore:     null,
  },
  'toolkit-native': {
    profile:        'toolkit-native',
    webCoreFolders: [],
    webCoreFiles:   [],
    pwaShared:      false,
    nativeCore:     null,
  },
}

// Stack folder name (engine/frontend/<name>) to sync profile
export const STACK_SYNC_SETS: Readonly<Record<string, SyncProfile>> = {
  'nextjs':          'react-web',
  'react-vite':      'react-web',
  'tanstack-start':  'react-web',
  'astro':           'react-web',
  'react-inertia':   'react-web',
  'expo':            'expo',
  'react-native':    'react-native',
  'lynx':            'lynx',
  'vue':             'framework-web',
  'vue-inertia':     'framework-web',
  'nuxt':            'framework-web',
  'svelte':          'framework-web',
  'sveltekit':       'framework-web',
  'angular':         'framework-web',
  'flutter':         'toolkit-native',
  'android':         'toolkit-native',
  'compose-desktop': 'toolkit-native',
  'ios':             'toolkit-native',
  'macos':           'toolkit-native',
}

// Framework runtime core per stack (folder under engine/shared/arkzen), copied after web-core.
// The stack keeps its own adapters/ (router, Link), so the same runtime runs on Vue Router,
// Inertia or Nuxt.
export const FRAMEWORK_CORES: Readonly<Record<string, string>> = {
  'vue':         'vue-core',
  'vue-inertia': 'vue-core',
  'nuxt':        'vue-core',
  'svelte':      'svelte-core',
  'sveltekit':   'svelte-core',
  'angular':     'angular-core',
}

// Unlisted names get react-web: v3.1 treated every name outside the mobile list as a web stack.
export function syncSetFor(stackName: string): SyncSet {
  return SYNC_SETS[STACK_SYNC_SETS[stackName] ?? 'react-web']
}

export function syncSharedCoreToCurrentStack(label: string): void {
  const rootDir      = path.resolve(process.cwd(), '..', '..', '..')
  const stackCoreDir = path.join(process.cwd(), 'arkzen', 'core')
  syncSharedCoreToDir(rootDir, path.basename(process.cwd()), stackCoreDir, label)
}

// Same sync, but into an arbitrary destination core directory.
// Used by the react-inertia builder to also fill
// engine/backend/laravel-inertia/resources/js/arkzen/core/ (Vite + export target),
// with stackName 'react-inertia'. vue-inertia will call it with 'vue-inertia'.
export function syncSharedCoreToDir(
  rootDir:      string,
  stackName:    string,
  stackCoreDir: string,
  label:        string,
): void {
  const sharedDir     = path.join(rootDir, 'engine', 'shared', 'arkzen')
  const engineCoreDir = path.join(sharedDir, 'engine-core')
  const webCoreDir    = path.join(sharedDir, 'web-core')
  const nativeCoreDir = path.join(sharedDir, 'native-core')
  const set           = syncSetFor(stackName)

  fs.mkdirSync(stackCoreDir, { recursive: true })

  // 1. engine-core files (every stack)
  if (fs.existsSync(engineCoreDir)) {
    for (const file of ENGINE_FILES) {
      const src = path.join(engineCoreDir, file)
      if (!fs.existsSync(src)) continue
      copyFileIfChanged(src, path.join(stackCoreDir, file))
    }
  }

  // 2. web-core folders, files and the shared PWA builder
  if (fs.existsSync(webCoreDir)) {
    for (const folder of set.webCoreFolders) {
      const src = path.join(webCoreDir, folder)
      if (!fs.existsSync(src)) continue
      syncDirectoryIfChanged(src, path.join(stackCoreDir, folder))
    }
    for (const file of set.webCoreFiles) {
      const src = path.join(webCoreDir, file)
      if (!fs.existsSync(src)) continue
      const dest = path.join(stackCoreDir, file)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      copyFileIfChanged(src, dest)
    }
    if (set.pwaShared) {
      const pwaSrc = path.join(webCoreDir, 'pwa-builder.ts')
      if (fs.existsSync(pwaSrc)) copyFileIfChanged(pwaSrc, path.join(stackCoreDir, 'pwa-builder.shared.ts'))
    }
  }

  // 2b. framework runtime core (vue-core for vue, vue-inertia, nuxt; svelte-core for svelte, sveltekit; angular-core for angular)
  const frameworkCore = FRAMEWORK_CORES[stackName]
  const frameworkCoreDir = frameworkCore ? path.join(sharedDir, frameworkCore) : null
  if (frameworkCoreDir && fs.existsSync(frameworkCoreDir)) {
    for (const entry of fs.readdirSync(frameworkCoreDir, { withFileTypes: true })) {
      const src  = path.join(frameworkCoreDir, entry.name)
      const dest = path.join(stackCoreDir, entry.name)
      if (entry.isDirectory()) syncDirectoryIfChanged(src, dest)
      else if (entry.isFile()) copyFileIfChanged(src, dest)
    }
  }

  // 3. native-core entries
  if (set.nativeCore && fs.existsSync(nativeCoreDir)) {
    const exclude = new Set(set.nativeCore.exclude)
    for (const entry of fs.readdirSync(nativeCoreDir, { withFileTypes: true })) {
      if (exclude.has(entry.name)) continue
      const src  = path.join(nativeCoreDir, entry.name)
      const dest = path.join(stackCoreDir, entry.name)
      if (entry.isDirectory()) syncDirectoryIfChanged(src, dest)
      else if (entry.isFile()) copyFileIfChanged(src, dest)
    }
  }

  logSync(label, stackName, set, fs.existsSync(webCoreDir), fs.existsSync(nativeCoreDir),
    frameworkCoreDir && fs.existsSync(frameworkCoreDir) ? frameworkCore : undefined)
}

// The four existing sets print the v3.1 line (v4.0 only swaps the dash before "stack-owned" for a comma).
function logSync(label: string, stackName: string, set: SyncSet, hasWebCore: boolean, hasNativeCore: boolean, frameworkCore?: string): void {
  if (set.nativeCore) {
    if (!hasNativeCore) return
    const exclude = new Set(set.nativeCore.exclude)
    const excluded: string[] = []
    if (exclude.has('components')) excluded.push('components/', 'layouts/')
    if (exclude.has('stores'))     excluded.push('assets.ts', 'stores/', 'lib/')
    const nativeLabel = excluded.length === 0
      ? 'native-core/*'
      : `native-core/* (excl. ${excluded.join(', ')}, stack-owned)`
    console.log(`[${label}] ✓ Synced shared core (${[...ENGINE_FILES, 'hooks', 'lib', 'stores', nativeLabel].join(', ')})`)
    return
  }
  if (set.profile === 'react-web') {
    if (!hasWebCore) return
    console.log(`[${label}] ✓ Synced shared core (${[...ENGINE_FILES, 'hooks', 'lib', 'stores', 'components', 'layouts', 'assets.ts', 'sitemap.ts', 'pwa-builder.shared.ts'].join(', ')})`)
    return
  }
  const parts = [...ENGINE_FILES, ...set.webCoreFolders.map(f => `${f}/`), ...set.webCoreFiles, ...(set.pwaShared ? ['pwa-builder.shared.ts'] : []), ...(frameworkCore ? [`${frameworkCore}/*`] : [])]
  console.log(`[${label}] ✓ Synced shared core for ${stackName} [${set.profile}] (${parts.join(', ')})`)
}

function copyFileIfChanged(src: string, dest: string): void {
  if (!fs.existsSync(dest)) { fs.copyFileSync(src, dest); return }
  const srcStat  = fs.statSync(src)
  const destStat = fs.statSync(dest)
  if (srcStat.size !== destStat.size || !fs.readFileSync(src).equals(fs.readFileSync(dest))) {
    fs.copyFileSync(src, dest)
  }
}

function syncDirectoryIfChanged(srcDir: string, destDir: string): void {
  fs.mkdirSync(destDir, { recursive: true })

  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath  = path.join(srcDir, entry.name)
    const destPath = path.join(destDir, entry.name)

    if (entry.isDirectory()) {
      syncDirectoryIfChanged(srcPath, destPath)
      continue
    }

    if (!entry.isFile()) continue
    copyFileIfChanged(srcPath, destPath)
  }
}
