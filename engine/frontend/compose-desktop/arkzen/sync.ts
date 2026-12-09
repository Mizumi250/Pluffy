// ============================================================
// ARKZEN COMPOSE-DESKTOP — SYNC ENTRY
// 1. shared-sync: engine-core (parser, validator, backend-bridge, file-writer, ...).
//    The "compose-desktop" folder name selects the toolkit-native profile, which adds nothing else.
// 2. native-kt: the Kotlin emitter, templates and Gradle wrapper are copied from
//    engine/shared/arkzen/native-kt into arkzen/core/native-kt/ (a stack-owned step,
//    so shared-sync.ts and every other stack stay as they are).
// ============================================================
import * as fs   from 'fs'
import * as path from 'path'
import { syncSharedCoreToCurrentStack } from './core/shared-sync'

syncSharedCoreToCurrentStack('Arkzen COMPOSE DESKTOP')

const rootDir = path.resolve(process.cwd(), '..', '..', '..')
const src  = path.join(rootDir, 'engine', 'shared', 'arkzen', 'native-kt')
const dest = path.join(process.cwd(), 'arkzen', 'core', 'native-kt')
if (!fs.existsSync(src)) {
  console.error('[Arkzen COMPOSE DESKTOP] engine/shared/arkzen/native-kt is missing')
  process.exit(1)
}
// the unit tests stay in the shared folder
fs.rmSync(dest, { recursive: true, force: true })
fs.cpSync(src, dest, { recursive: true, filter: file => !/[\\/]test([\\/]|$)/.test(file) })
console.log('[Arkzen COMPOSE DESKTOP] ✓ Synced native-kt (kt-emitter, kt-stack, templates, wrapper)')
