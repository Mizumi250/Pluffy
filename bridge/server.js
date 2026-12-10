#!/usr/bin/env node
// Pluffy bridge: lets the Pluffy phone app drive mizumi.js on this computer.
//   node mizumi.js bridge            start it (prints the address and a pairing PIN)
//   node mizumi.js bridge --devices  list paired phones
//   node mizumi.js bridge --revoke <id|all>
//   --port=7471  --host=0.0.0.0 (use --host=127.0.0.1 when a tunnel does the reaching)
// The phone can only run mizumi.js commands, read, write and check tatemono files (the same linter and Add block rules
// Studio's editor uses, run on text sent from the phone), and push or pull the repo.
// Plain HTTP on your own network or Tailscale. Over the internet, put it behind a tunnel that adds HTTPS.

import os from 'node:os'
import { listDevices, removeDevice } from './lib/store.js'
import { startBridge, addresses, VERSION } from './core.js'

const argv = process.argv.slice(2)
const opt = (k) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=').slice(1).join('=') : null }
const PORT = Number(opt('port') || process.env.PLUFFY_BRIDGE_PORT || 7471)
const HOST = opt('host') || '0.0.0.0'

const paint = (code, s) => `\x1b[${code}m${s}\x1b[0m`
const pink = (s) => paint('1;38;5;211', s), dim = (s) => paint('90', s)

// ---- small commands that do not start the server ----
if (argv.includes('--devices')) {
  const d = listDevices()
  if (!d.length) console.log('  No phones are paired yet.')
  for (const x of d) console.log(`  ${x.id}  ${x.name}  ${x.platform}  paired ${new Date(x.createdAt).toLocaleString()}  last seen ${new Date(x.lastSeen).toLocaleString()}`)
  process.exit(0)
}
const rv = argv.indexOf('--revoke')
if (rv !== -1) {
  const n = removeDevice(argv[rv + 1] || '')
  console.log(n ? `  Revoked ${n} phone${n > 1 ? 's' : ''}.` : '  Nothing matched. Use --devices to see the ids.')
  process.exit(0)
}

const spin = (pin) => pin.replace(/(\d{3})(\d{3})/, '$1 $2')
const b = startBridge({
  port: PORT, host: HOST,
  onPin: (pin) => console.log(`  ${dim('PIN expired. New PIN:')} ${pink(spin(pin))}`),
  onPair: (d, req) => console.log(`  ${paint('32', '✓')} Paired ${paint('1', String(req.name || 'Phone'))} ${dim(`(${d.id})`)}`),
})

b.listen().then(() => {
  console.log()
  console.log(`  ${pink('✿ Pluffy bridge')}  ${dim(`v${VERSION}  ${os.hostname()}`)}`)
  console.log()
  const list = HOST === '0.0.0.0' ? addresses(PORT) : [{ ip: HOST, tail: 'local' }]
  console.log(`  ${dim('Address, type one of these in the app:')}`)
  for (const a of list) console.log(`    ${paint('1', `${a.ip}:${PORT}`)}  ${dim(a.tail)}`)
  if (!list.length) console.log(`    ${dim('No network found. Connect this computer to Wi-Fi or Tailscale.')}`)
  console.log()
  console.log(`  ${dim('Pairing PIN')}   ${pink(spin(b.pairing.pin))}   ${dim('(works once, 10 minutes)')}`)
  console.log()
  console.log(`  ${dim(`Paired phones: ${listDevices().length}. List them with --devices, remove with --revoke <id|all>.`)}`)
  console.log(`  ${dim('Chat, terminals and files on the phone use this computer. Tip: run Pluffy Studio instead and the phone mirrors it live.')}`)
  console.log(`  ${dim('Ctrl+C stops the bridge and the commands it started.')}`)
  console.log()
}).catch((e) => {
  console.error(e.code === 'EADDRINUSE' ? `  Port ${PORT} is already in use. Is the bridge already running? Use --port=<number> for another.` : e)
  process.exit(1)
})

const bye = () => { b.stop(); setTimeout(() => process.exit(0), 300).unref() }
process.on('SIGINT', bye); process.on('SIGTERM', bye)
process.on('exit', () => b.tasks.stopAll())
