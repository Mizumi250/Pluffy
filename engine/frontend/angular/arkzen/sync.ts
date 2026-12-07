// ============================================================
// ARKZEN ANGULAR — SYNC ENTRY
// Runs shared-sync locally. The "angular" folder name selects the
// framework-web profile: engine-core plus the framework-neutral
// web-core helpers, plus the shared Angular runtime from
// engine/shared/arkzen/angular-core. No React file is copied.
// ============================================================
import { syncSharedCoreToCurrentStack } from './core/shared-sync'

syncSharedCoreToCurrentStack('Arkzen Angular')
