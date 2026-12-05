// ============================================================
// ARKZEN SVELTE — SYNC ENTRY
// Runs shared-sync locally. The "svelte" folder name selects the
// framework-web profile: engine-core plus the framework-neutral
// web-core helpers, plus the shared Svelte runtime from
// engine/shared/arkzen/svelte-core. No React file is copied.
// ============================================================
import { syncSharedCoreToCurrentStack } from './core/shared-sync'

syncSharedCoreToCurrentStack('Arkzen Svelte')
