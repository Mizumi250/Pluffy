// ============================================================
// ARKZEN — Vite Config (Svelte 5 + Vite stack) v1.0
//
// Same shape as engine/frontend/react-vite/vite.config.ts so export.js
// can patch it the same way:
//   arkzenReadyPlugin — waits for src/arkzen/generated/.arkzen-ready before
//     the dev dep scan, so stale generated pages are never read.
//   arkzenApiPlugin   — serves /api/arkzen/registry in dev before the proxy
//     forwards /api to the backend (engine hub data).
//   proxy             — /api and /storage go to the backend. The target is
//     written as the literal 'http://127.0.0.1:8000' because export.js
//     (backendEnvPatch) matches that literal and rewrites it to BACKEND_URL.
// ============================================================
import { defineConfig, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'

const READY_FLAG = path.resolve(import.meta.dirname, 'src/arkzen/generated/.arkzen-ready')
const PROCESS_START_TS = Date.now()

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
      // Only gate during dev server startup, not production builds
      if (process.env.NODE_ENV === 'production') return

      const TIMEOUT_MS = 60_000
      const POLL_MS    = 200
      const start      = Date.now()

      if (!isFreshReadyFlag(PROCESS_START_TS)) {
        process.stdout.write('[Arkzen Svelte] Waiting for Arkzen initial build')
      }

      while (!isFreshReadyFlag(PROCESS_START_TS)) {
        if (Date.now() - start > TIMEOUT_MS) {
          process.stdout.write('\n')
          console.warn('[Arkzen Svelte] Timed out waiting for Arkzen ready flag, starting anyway')
          return
        }
        process.stdout.write('.')
        await new Promise(r => setTimeout(r, POLL_MS))
      }

      process.stdout.write('\n')
      console.log(`[Arkzen Svelte] ✓ Pages ready, starting Vite dep scan`)
    },
  }
}

function arkzenApiPlugin(): Plugin {
  return {
    name: 'arkzen-api',
    configureServer(server) {
      // This stack owns /api/arkzen/* in dev (same pattern as react-vite).
      server.middlewares.use('/api/arkzen/registry', (req, res, next) => {
        if (req.method !== 'GET') return next()
        import('./src/api/arkzen/registry').then(({ GET }) => {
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
    svelte(),
  ],
  resolve: {
    alias: [
      {
        find: '@/arkzen/core/adapters',
        replacement: path.resolve(import.meta.dirname, './arkzen/core/adapters'),
      },
      {
        find: '@/arkzen/core',
        replacement: path.resolve(import.meta.dirname, './arkzen/core'),
      },
      {
        find: '@',
        replacement: path.resolve(import.meta.dirname, './src'),
      },
    ],
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/storage': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: 'index.html',
    },
  },
})
