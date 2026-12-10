// ============================================================
// ARKZEN FLUTTER - SYNC ENTRY
// 1. shared-sync: engine-core (parser, validator, backend-bridge, file-writer, ...).
//    The "flutter" folder name selects the toolkit-native profile, which adds nothing else.
// 2. native-dart: the Dart emitter and templates are copied from
//    engine/shared/arkzen/native-dart into arkzen/core/native-dart/ (a stack-owned step,
//    so shared-sync.ts and every other stack stay as they are).
// ============================================================
import * as fs   from 'fs'
import * as path from 'path'
import { syncSharedCoreToCurrentStack } from './core/shared-sync'

syncSharedCoreToCurrentStack('Arkzen Flutter')

const rootDir = path.resolve(process.cwd(), '..', '..', '..')
const src  = path.join(rootDir, 'engine', 'shared', 'arkzen', 'native-dart')
const dest = path.join(process.cwd(), 'arkzen', 'core', 'native-dart')
if (!fs.existsSync(src)) {
  console.error('[Arkzen Flutter] engine/shared/arkzen/native-dart is missing')
  process.exit(1)
}
// the unit tests stay in the shared folder
fs.rmSync(dest, { recursive: true, force: true })
fs.cpSync(src, dest, { recursive: true, filter: file => !/[\\/]test([\\/]|$)/.test(file) })
console.log('[Arkzen Flutter] ✓ Synced native-dart (dart-emitter, dart-stack, templates)')
