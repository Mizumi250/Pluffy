// ============================================================
// ARKZEN Nuxt — wait for the engine's first build (dev only)
// The watcher (arkzen.ts) rebuilds every tatemono on start and then writes
// app/arkzen/generated/.arkzen-ready. Nuxt scans app/routes/ when it starts, so it
// waits for a flag newer than this process, like the Vite stacks do.
// ============================================================
import { defineNuxtModule } from '@nuxt/kit'
import fs from 'node:fs'
import path from 'node:path'

export default defineNuxtModule({
  meta: { name: 'arkzen-ready' },
  async setup(_options, nuxt) {
    if (!nuxt.options.dev) return
    const flag = path.resolve(nuxt.options.rootDir, 'app/arkzen/generated/.arkzen-ready')
    const startedAt = Date.now() - 2000
    const fresh = () => { try { return fs.statSync(flag).mtimeMs >= startedAt } catch { return false } }
    nuxt.hook('app:resolve', async () => {
      const limit = Date.now() + 60_000
      if (!fresh()) process.stdout.write('[Arkzen Nuxt] Waiting for Arkzen initial build')
      while (!fresh()) {
        if (Date.now() > limit) { console.warn('\n[Arkzen Nuxt] Timed out waiting for the Arkzen ready flag, starting anyway'); return }
        process.stdout.write('.')
        await new Promise(r => setTimeout(r, 200))
      }
      if (!fresh()) return
      process.stdout.write('\n')
      console.log('[Arkzen Nuxt] ✓ Pages ready')
    })
  },
})
