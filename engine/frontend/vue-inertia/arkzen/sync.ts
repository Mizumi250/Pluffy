// ============================================================
// ARKZEN VUE+INERTIA — SYNC ENTRY
// Runs shared-sync locally. The "vue-inertia" folder name selects the
// framework-web profile: engine-core plus the framework-neutral
// web-core helpers, plus the shared Vue runtime from
// engine/shared/arkzen/vue-core. No React file is copied.
// The builder also syncs the same set into
// laravel-inertia/resources/js/vue/arkzen/core/ (the Vite runtime copy).
// ============================================================
import { syncSharedCoreToCurrentStack } from './core/shared-sync'

syncSharedCoreToCurrentStack('Arkzen Vue Inertia')
