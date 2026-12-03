// Queue worker + scheduler (Laravel: `queue:work` + `schedule:work`). Run with `npm run queue`.
import { loadAllGenerated } from './engine/build'
import { workOnce, startScheduler, Log } from './runtime'

await loadAllGenerated()
startScheduler()
Log.info('Queue worker + scheduler running')
const queues = [...new Set((process.env.QUEUE_NAMES || 'default,heavy')
  .split(',')
  .map(q => q.trim())
  .filter(Boolean))]
if (queues.length === 0) queues.push('default', 'heavy')
for (;;) {
  let worked = false
  for (const q of queues) worked = (await workOnce(q)) || worked
  if (!worked) await new Promise(r => setTimeout(r, 1000))
}
