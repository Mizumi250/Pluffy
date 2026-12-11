// ============================================================
// ARKZEN MACOS - SYNC ENTRY
// 1. shared-sync: engine-core (parser, validator, backend-bridge, file-writer, ...).
//    The "macos" folder name selects the toolkit-native profile, which adds nothing else.
// 2. native-swift: the Swift emitter and templates are copied from
//    engine/shared/arkzen/native-swift into arkzen/core/native-swift/ (a stack-owned step,
//    so shared-sync.ts and every other stack stay as they are).
// ============================================================
import * as fs   from 'fs'
import * as path from 'path'
import { syncSharedCoreToCurrentStack } from './core/shared-sync'

syncSharedCoreToCurrentStack('Arkzen macOS')

const rootDir = path.resolve(process.cwd(), '..', '..', '..')
const src  = path.join(rootDir, 'engine', 'shared', 'arkzen', 'native-swift')
const dest = path.join(process.cwd(), 'arkzen', 'core', 'native-swift')
if (!fs.existsSync(src)) {
  console.error('[Arkzen macOS] engine/shared/arkzen/native-swift is missing')
  process.exit(1)
}
// the unit tests stay in the shared folder
fs.rmSync(dest, { recursive: true, force: true })
fs.cpSync(src, dest, { recursive: true, filter: file => !/[\\/]test([\\/]|$)/.test(file) })
console.log('[Arkzen macOS] ✓ Synced native-swift (swift-emitter, swift-stack, templates)')
