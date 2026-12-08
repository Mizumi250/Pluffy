// ============================================================
// ARKZEN — Vite Config (SvelteKit stack) v1.0
//   arkzenReadyPlugin — waits for src/arkzen/generated/.arkzen-ready before the
//     dev dep scan, so stale generated pages are never read.
//   arkzenApiPlugin   — serves /api/arkzen/registry in dev (engine hub data)
//     before SvelteKit sees the request. Dev only: it does not exist in a build.
//   SvelteKit 3 reads its config from the sveltekit() plugin (no svelte.config.js):
//     adapter  node by default (server build: `npm run build`, then `npm start`);
//              ARKZEN_STATIC=1 builds static files with an SPA fallback instead
//              (`npm run build:static`, output in build-static/) for Tauri and
//              plain file hosting.
//   Aliases: '@/arkzen/core' is the runtime synced into arkzen/core/ (project root, outside
//   src/), '@' is src/. They are Vite aliases (SvelteKit's own `alias` option is deprecated),
//   the more specific one first, and tsconfig.json mirrors them.
//   /api and /storage are proxied by src/hooks.server.ts (dev, build and
//   static-free server alike), so there is no Vite proxy here.
// ============================================================
import { defineConfig, type Plugin } from 'vite'
import { sveltekit } from '@sveltejs/kit/vite'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import adapterNode from '@sveltejs/adapter-node'
import adapterStatic from '@sveltejs/adapter-static'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'

const READY_FLAG = path.resolve(import.meta.dirname, 'src/arkzen/generated/.arkzen-ready')
const PROCESS_START_TS = Date.now()
const isStatic = process.env.ARKZEN_STATIC === '1'

function isFreshReadyFlag(minTimestamp: number): boolean {
  if (!fs.existsSync(READY_FLAG)) return false
  try {
    return fs.statSync(READY_FLAG).mtimeMs >= minTimestamp
  } catch {
    return false
  }
}

function arkzenReadyPlugin(): Plugin {
  return {
    name: 'arkzen-ready',
    async buildStart() {
      // Only gate the dev server start, not production builds
      if (process.env.NODE_ENV === 'production') return
      if (process.argv.includes('build') || process.argv.includes('preview')) return

      const TIMEOUT_MS = 60_000
      const POLL_MS    = 200
      const start      = Date.now()

      if (!isFreshReadyFlag(PROCESS_START_TS)) {
        process.stdout.write('[Arkzen SvelteKit] Waiting for Arkzen initial build')
      }
      while (!isFreshReadyFlag(PROCESS_START_TS)) {
        if (Date.now() - start > TIMEOUT_MS) {
          process.stdout.write('\n')
          console.warn('[Arkzen SvelteKit] Timed out waiting for Arkzen ready flag, starting anyway')
          return
        }
        process.stdout.write('.')
        await new Promise(r => setTimeout(r, POLL_MS))
      }
      process.stdout.write('\n')
      console.log('[Arkzen SvelteKit] ✓ Pages ready, starting Vite dep scan')
    },
  }
}

function arkzenApiPlugin(): Plugin {
  return {
    name: 'arkzen-api',
    configureServer(server) {
      server.middlewares.use('/api/arkzen/registry', (req, res, next) => {
        if (req.method !== 'GET') return next()
        import('./src/api/arkzen/registry.ts').then(({ GET }) => {
          GET(req, res)
        }).catch(() => {
          res.writeHead(500)
          res.end(JSON.stringify({ error: 'Registry handler failed' }))
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    arkzenApiPlugin(),
    arkzenReadyPlugin(),
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: isStatic
        ? adapterStatic({ pages: 'build-static', assets: 'build-static', fallback: 'index.html', strict: false })
        : adapterNode(),
      files: { assets: 'public' },
    }),
  ],
  resolve: {
    alias: [
      { find: /^@\/arkzen\/core(?=\/|$)/, replacement: path.resolve(import.meta.dirname, './arkzen/core') },
      { find: /^@(?=\/)/, replacement: path.resolve(import.meta.dirname, './src') },
    ],
  },
  // true when `npm run build:static` runs: src/routes/+layout.ts turns server rendering off
  define: { __ARKZEN_STATIC__: JSON.stringify(isStatic) },
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
  },
})
