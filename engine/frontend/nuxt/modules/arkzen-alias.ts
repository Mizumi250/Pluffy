// ============================================================
// ARKZEN Nuxt — '@/arkzen/core' alias
// The engine runtime lives in arkzen/core/ (project root, synced from
// engine/shared), while '@' is app/. Nuxt puts its own '@' alias ahead of
// config aliases, so '@/arkzen/core/x' would resolve to app/arkzen/core/x.
// This puts the more specific alias first in Vite's list. (The generated
// tsconfig already maps it through the `alias` option in nuxt.config.ts,
// and TypeScript picks the longest matching path.)
// ============================================================
import { defineNuxtModule } from '@nuxt/kit'
import path from 'node:path'

export default defineNuxtModule({
  meta: { name: 'arkzen-alias' },
  setup(_options, nuxt) {
    const core = path.resolve(nuxt.options.rootDir, 'arkzen/core')
    nuxt.hook('vite:extendConfig', (config) => {
      const current = config.resolve?.alias
      const rest = Array.isArray(current)
        ? current
        : Object.entries(current ?? {}).map(([find, replacement]) => ({ find, replacement: replacement as string }))
      config.resolve = {
        ...config.resolve,
        alias: [{ find: /^@\/arkzen\/core(?=\/|$)/, replacement: core }, ...rest],
      }
    })
  },
})
