// ============================================================
// ARKZEN ENGINE — SVELTE 5 + VITE ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/svelte/)
// Watches tatemonos/ and generates, from @arkzen:web:*:svelte blocks:
//   src/pages/{tat}/{page}.svelte             ← page wrapper (layout, guard, transition)
//   src/pages/{tat}/{Name}Page.svelte         ← the author's page component
//   src/arkzen/generated/routes.ts            ← route registry (src/Router.svelte)
//   src/arkzen/generated/{name}.animations.ts ← animations + pageVariants
// ============================================================

import { startSvelteWatcher } from './arkzen/core/svelte-watcher'

startSvelteWatcher().catch(error => {
  console.error('[Arkzen Svelte] Fatal error starting engine:', error)
  process.exit(1)
})
