// ============================================================
// ARKZEN ENGINE — ANDROID ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/android/)
// Watches tatemonos/ and generates, from @arkzen:native:*:kt blocks,
// a Gradle project in generated/ (see arkzen/core/native-kt/kt-emitter.ts):
//   generated/app/src/main/kotlin/arkzen/   runtime (Api, AuthStore, Nav, router, hooks, components)
//   generated/app/src/main/kotlin/tat/<n>/  the tatemono's screens, layouts, components and Routes.kt
// Export: tsx arkzen.ts --export <tatemono> --out <dir> [--api-url <url>]
// ============================================================

import { runKtStack } from './arkzen/core/native-kt/kt-stack'

runKtStack('android').catch(error => {
  console.error('[ANDROID] Fatal error starting engine:', error)
  process.exit(1)
})
