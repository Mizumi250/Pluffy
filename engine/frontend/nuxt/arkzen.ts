// ============================================================
// ARKZEN ENGINE — NUXT 4 ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/nuxt/)
// Watches tatemonos/ and generates, from @arkzen:web:*:vue blocks:
//   app/routes/{tat}/{page}.vue               ← thin Nuxt route file (meta, head, 404 status)
//   app/pages/{tat}/{page}.vue                ← page wrapper (layout, guard, transition)
//   app/pages/{tat}/{Name}Page.vue            ← the author's page SFC
//   app/arkzen/generated/{name}.animations.ts ← animations + pageVariants
// ============================================================

import { startNuxtWatcher } from './arkzen/core/nuxt-watcher'

startNuxtWatcher().catch(error => {
  console.error('[Arkzen Nuxt] Fatal error starting engine:', error)
  process.exit(1)
})
