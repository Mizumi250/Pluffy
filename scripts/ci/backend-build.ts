// CI helper: parse one tatemono and send it to the running backend engine
// (the same call the stack watchers make). Copied next to a stack's arkzen/
// folder before it runs, so it can reuse that stack's synced core. Run it from
// that stack folder (engine/frontend/<stack>).
//   npx tsx backend-build.ts <tatemono-name>
import * as path from 'path'
import { parseTatemono } from './arkzen/core/parser'
import { triggerBackendBuild } from './arkzen/core/backend-bridge'

const name = process.argv[2]
if (!name) { console.error('usage: backend-build.ts <tatemono-name>'); process.exit(2) }

const corePath = path.resolve(process.cwd(), '../../../tatemonos', name, 'core.tsx')
const parsed = parseTatemono(corePath)
triggerBackendBuild(parsed).then(
  () => { console.log(`backend-build: ${name} sent`) },
  err => { console.error('backend-build failed:', err instanceof Error ? err.message : String(err)); process.exit(1) },
)
