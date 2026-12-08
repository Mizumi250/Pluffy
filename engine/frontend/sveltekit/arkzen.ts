// ============================================================
// ARKZEN ENGINE — SVELTEKIT ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/sveltekit/)
// Watches tatemonos/ and generates, from @arkzen:web:*:svelte blocks:
//   src/pages/{tat}/{page}.svelte             ← page wrapper (layout, guard, transition)
//   src/pages/{tat}/{Name}Page.svelte         ← the author's page component
//   src/routes/<tat>/…                        ← SvelteKit route files
//   src/arkzen/generated/{name}.animations.ts ← animations + pageVariants
// ============================================================

import { startSvelteKitWatcher } from './arkzen/core/sveltekit-watcher'

startSvelteKitWatcher().catch(error => {
  console.error('[Arkzen SvelteKit] Fatal error starting engine:', error)
  process.exit(1)
})
