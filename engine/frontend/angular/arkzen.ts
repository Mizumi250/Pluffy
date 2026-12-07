// ============================================================
// ARKZEN ENGINE — ANGULAR ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/angular/)
// Watches tatemonos/ and generates, from @arkzen:web:*:angular blocks:
//   src/pages/{tat}/{page}.route.ts            ← page wrapper (layout, guard, transition)
//   src/pages/{tat}/{Name}Page.ts             ← the author's page component
//   src/arkzen/generated/routes.ts            ← route registry (src/app/routes.ts)
//   src/arkzen/generated/{name}.animations.ts ← animations + pageVariants
// ============================================================

import { startAngularWatcher } from './arkzen/core/angular-watcher'

startAngularWatcher().catch(error => {
  console.error('[Arkzen Angular] Fatal error starting engine:', error)
  process.exit(1)
})
