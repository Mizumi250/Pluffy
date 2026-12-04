// ============================================================
// ARKZEN ENGINE — VUE 3 + VITE ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/vue/)
// Watches tatemonos/ and generates, from @arkzen:web:*:vue blocks:
//   src/pages/{tat}/{page}.vue                ← page wrapper (layout, guard, transition)
//   src/pages/{tat}/{Name}Page.vue            ← the author's page SFC
//   src/arkzen/generated/routes.ts            ← Vue Router route registry
//   src/arkzen/generated/{name}.animations.ts ← animations + pageVariants
// ============================================================

import { startVueWatcher } from './arkzen/core/vue-watcher'

startVueWatcher().catch(error => {
  console.error('[Arkzen Vue] Fatal error starting engine:', error)
  process.exit(1)
})
