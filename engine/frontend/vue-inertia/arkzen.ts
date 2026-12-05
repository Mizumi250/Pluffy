// ============================================================
// ARKZEN ENGINE — VUE 3 + INERTIA ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/vue-inertia/)
// Watches tatemonos/ and writes, from @arkzen:web:*:vue blocks, into
// engine/backend/laravel-inertia/:
//   resources/js/vue/Pages/{Tat}/{Page}.vue          ← page wrapper (layout, guard, transition)
//   resources/js/vue/Pages/{Tat}/{Page}Page.vue      ← the author's page SFC
//   resources/js/vue/arkzen/generated/{tat}.*.ts     ← animations, scripts
//   routes/modules/{tat}.pages.php                   ← Inertia::render routes
// ============================================================

import { startVueInertiaWatcher } from './arkzen/core/vue-inertia-watcher'

startVueInertiaWatcher().catch(error => {
  console.error('[Arkzen Vue Inertia] Fatal error starting engine:', error)
  process.exit(1)
})
