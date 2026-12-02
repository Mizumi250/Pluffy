// Checks that a RUNNING realtime server speaks what the extension's useWebSocket hook expects.
//
//   npm run check:realtime -- ws://localhost:8080 <app key> [channel]
//   npm run check:realtime -- wss://api.example.com:443 my-key journal
//
// It opens the same URL the hook opens (/app/<key>?protocol=pusher&client=js&version=7.0), then, like the hook,
// subscribes to a public channel, and checks for: connection_established, subscription_succeeded, and a pong for a
// ping. The app key is the backend's REVERB_APP_KEY (set it in the extension as api.realtime.key).
//
// It cannot make the server broadcast an event. That needs your backend to broadcast on the channel.
const [serverArg, keyArg, channelArg] = process.argv.slice(2)
if (!serverArg || !keyArg) {
  console.log('Usage: npm run check:realtime -- <ws://host:port> <app key> [channel]')
  process.exit(2)
}
const server  = serverArg.replace(/\/+$/, '')
const channel = channelArg ?? 'arkzen-check'
const url     = `${server}/app/${keyArg}?${new URLSearchParams({ protocol: 'pusher', client: 'js', version: '7.0' })}`

let passed = 0
let failed = 0
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passed++; else failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n        ${detail}`}`)
}

console.log(`Checking ${url}\n`)

type Message = { event: string; data?: unknown }
const messages: Message[] = []
const waiters: Array<() => void> = []
const wait = (ms: number) => new Promise<void>(resolve => { const timer = setTimeout(resolve, ms); waiters.push(() => { clearTimeout(timer); resolve() }) })
async function until(predicate: () => boolean, ms: number): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end) { if (predicate()) return true; await wait(50) }
  return predicate()
}

let socket: WebSocket
let closedEarly: string | null = null
try {
  socket = new WebSocket(url)
} catch (error) {
  check('the URL is valid', false, String(error))
  process.exit(1)
}
socket.onmessage = (event) => {
  try { messages.push(JSON.parse(String(event.data)) as Message) } catch { /* ignore */ }
  waiters.splice(0).forEach(w => w())
}
socket.onclose = (event) => { closedEarly = `closed with code ${event.code}`; waiters.splice(0).forEach(w => w()) }
socket.onerror = () => { waiters.splice(0).forEach(w => w()) }

const opened = await until(() => socket.readyState === WebSocket.OPEN || closedEarly !== null, 5000)
check('the socket opens', opened && socket.readyState === WebSocket.OPEN,
  closedEarly ?? 'nothing is listening there, or the host, port, scheme (ws or wss) or the /app/<key> path is wrong. Is the realtime server running?')
if (socket.readyState !== WebSocket.OPEN) process.exit(1)

const established = await until(() => messages.some(m => m.event === 'pusher:connection_established'), 3000)
check('the server answers with pusher:connection_established', established, `got: ${JSON.stringify(messages.map(m => m.event))}`)

socket.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel, auth: '' } }))
const subscribed = await until(() => messages.some(m => m.event === 'pusher_internal:subscription_succeeded' || m.event === 'pusher:error'), 3000)
const failure = messages.find(m => m.event === 'pusher:error')
check(`subscribing to the public channel "${channel}" succeeds`, subscribed && !failure && messages.some(m => m.event === 'pusher_internal:subscription_succeeded'),
  failure ? `the server refused: ${JSON.stringify(failure.data)}` : `no subscription_succeeded, got: ${JSON.stringify(messages.map(m => m.event))}`)

socket.send(JSON.stringify({ event: 'pusher:ping', data: {} }))
check('a ping is answered with a pong (the connection is kept alive)', await until(() => messages.some(m => m.event === 'pusher:pong'), 3000), `got: ${JSON.stringify(messages.map(m => m.event))}`)

socket.close()
console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
