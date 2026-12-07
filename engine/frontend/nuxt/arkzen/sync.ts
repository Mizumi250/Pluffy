// ============================================================
// ARKZEN NUXT — SYNC ENTRY
// Runs shared-sync locally. The "nuxt" folder name selects the
// framework-web profile: engine-core plus the framework-neutral
// web-core helpers, plus the shared Vue runtime from
// engine/shared/arkzen/vue-core. No React file is copied.
// ============================================================
import { syncSharedCoreToCurrentStack } from './core/shared-sync'

syncSharedCoreToCurrentStack('Arkzen Nuxt')
