import { defineConfig } from 'wxt'
import tailwindcss from '@tailwindcss/vite'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Two sources feed the build:
//
//   Normal mode (emitter)           entrypoints/                 written by the engine
//                                   arkzen/generated/manifest.json  manifest data from @arkzen:ext:project
//                                   arkzen/generated/manifest.firefox.json  keys only Firefox gets
//   Reference mode                  reference/<name>/entrypoints/   hand-written known-good target
//                                   reference/<name>/manifest.json
//
// Reference mode is switched on with ARKZEN_EXT_REFERENCE=<name> (see scripts/build-reference.mjs).
// The emitter output must match the reference for the same tatemono.
const reference = process.env.ARKZEN_EXT_REFERENCE
const base      = reference ? `reference/${reference}` : null

const entrypointsDir = base ? `${base}/entrypoints` : 'entrypoints'
const manifestFile   = base ? `${base}/manifest.json` : 'arkzen/generated/manifest.json'
const firefoxFile    = base ? `${base}/manifest.firefox.json` : 'arkzen/generated/manifest.firefox.json'

function readJson(file: string): Record<string, unknown> {
  const full = resolve(import.meta.dirname, file)
  if (!existsSync(full)) return {}
  return JSON.parse(readFileSync(full, 'utf8'))
}

// arkzen/generated/ext.json is written by the emitter (build settings of the tatemono)
const settings = reference ? {} : readJson('arkzen/generated/ext.json')

/** One value of the realtime settings as a Vite define string, or 'undefined' when there are none. */
function realtimeDefine(key: 'host' | 'port' | 'scheme' | 'key'): string {
  const realtime = settings.realtime
  const value = realtime && typeof realtime === 'object' ? (realtime as Record<string, unknown>)[key] : undefined
  return typeof value === 'string' ? JSON.stringify(value) : 'undefined'
}

/** The manifest data for one browser. Chrome gets it as written. */
function manifestFor(browser: string): Record<string, unknown> {
  const data = readJson(manifestFile)
  if (browser !== 'firefox') return data

  // Firefox warns about keys it does not know: minimum_chrome_version, oauth2 (chrome.identity.getAuthToken) and commands[].global.
  const { minimum_chrome_version: _chromeOnly, oauth2: _oauth2, ...rest } = data
  const commands = rest.commands
  if (commands && typeof commands === 'object') {
    rest.commands = Object.fromEntries(Object.entries(commands as Record<string, Record<string, unknown>>).map(([id, command]) => {
      const { global: _global, ...kept } = command
      return [id, kept]
    }))
  }
  return { ...rest, ...readJson(firefoxFile) }
}

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  entrypointsDir,
  // ext:script modules are written to ext-scripts/ and imported as '@ext/<name>'
  alias: { '@ext': resolve(import.meta.dirname, 'ext-scripts') },
  manifest: ({ browser }) => manifestFor(browser),
  // The zip is named <zipName>-<version>-<browser>.zip with the tatemono's name and version. WXT would otherwise
  // fill {{version}} from this stack's package.json, so the version is written into the template here.
  ...(typeof settings.zipName === 'string' && typeof settings.version === 'string'
    ? {
        zip: {
          name: settings.zipName,
          artifactTemplate: `{{name}}-${settings.version}-{{browser}}.zip`,
          sourcesTemplate:  `{{name}}-${settings.version}-sources.zip`,
          // WXT zips sources for Firefox on its own. Here it only happens when ext:export says sources_zip: true.
          zipSources: settings.sourcesZip === true,
        },
      }
    : {}),
  vite: () => ({
    plugins: [tailwindcss()],
    // read by arkzen/runtime/config.ts: the tatemono name and the backend base URL of this build
    define: {
      __ARKZEN_EXT__: JSON.stringify(
        typeof settings.slug === 'string' ? { slug: settings.slug, apiBase: typeof settings.apiBase === 'string' ? settings.apiBase : null } : null,
      ),
      // The shared useWebSocket hook reads these (a browser has no process.env). Without realtime settings they are
      // undefined, which makes the hook fall back to its own defaults.
      'process.env.NEXT_PUBLIC_REVERB_HOST':    realtimeDefine('host'),
      'process.env.NEXT_PUBLIC_REVERB_PORT':    realtimeDefine('port'),
      'process.env.NEXT_PUBLIC_REVERB_SCHEME':  realtimeDefine('scheme'),
      'process.env.NEXT_PUBLIC_REVERB_APP_KEY': realtimeDefine('key'),
    },
  }),
})
