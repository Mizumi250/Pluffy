// Bundles scripts/phone.test.ts and runs it. With --live it also starts a bridge and a fake AI and does the round trip.
import { spawn, spawnSync } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const req0 = createRequire(import.meta.url)
let esbuild
try { esbuild = req0('esbuild') } catch { esbuild = req0(process.env.ESBUILD_DIR || '/opt/npm-tools/node_modules/esbuild') }   // needs esbuild (npm i -D esbuild)
const { build } = esbuild
const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.join(os.tmpdir(), 'phone-test-' + process.pid + '.mjs')
await build({ entryPoints: [path.join(here, 'phone.test.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' })

if (!process.argv.includes('--live')) { process.exit(spawnSync(process.execPath, [out], { stdio: 'inherit' }).status ?? 1) }

// ---- live: a fake AI, a throw-away tatemono folder, and a bridge that uses them ----
const repo = path.resolve(here, '..', '..', '..')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-root-'))
fs.mkdirSync(path.join(root, 'tatemonos/clinic'), { recursive: true })
fs.writeFileSync(path.join(root, 'tatemonos/clinic/core.tsx'), 'name: clinic\n')
fs.writeFileSync(path.join(root, 'PLUFF_GUIDELINES_v14.md'), '# guideline\n')
fs.symlinkSync(path.join(repo, 'chat'), path.join(root, 'chat'))   // the hub loads the chat engine from the engine folder
fs.writeFileSync(path.join(root, 'mizumi.js'), "console.log('mizumi', process.argv.slice(2).join(' '))")
const mock = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    let J = {}; try { J = JSON.parse(b) } catch { /* health pings */ }
    const turn = (J.messages || []).filter((m) => m.role === 'tool').length + 1
    const send = (m) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ choices: [{ message: m }] })) }
    const call = (id, name, args) => send({ role: 'assistant', content: '', tool_calls: [{ id, type: 'function', function: { name, arguments: JSON.stringify(args) } }] })
    if (turn === 1) return call('1', 'read_file', { path: 'PLUFF_GUIDELINES_v14.md' })
    if (turn === 2) return call('2', 'edit_file', { path: 'tatemonos/clinic/core.tsx', old_str: 'name: clinic', new_str: 'name: clinic\ndescription: Booking for a small clinic in Bandung' })
    send({ role: 'assistant', content: 'I added a description to the clinic tatemono, Master Mizumi.' })
  })
}).listen(0)
await new Promise((r) => mock.once('listening', r))

process.env.HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-home-'))
const req = createRequire(import.meta.url)
const { createChatHub } = req(path.join(repo, 'chat', 'hub.js'))
const { startBridge } = await import(pathToFileURL(path.join(repo, 'bridge', 'core.js')).href)
let bridge
const hub = createChatHub({ getRoot: () => root, userDataDir: root, safeStorage: { isEncryptionAvailable: () => true, encryptString: (t) => Buffer.from(t), decryptString: (b) => Buffer.from(b).toString() }, broadcast: (e) => bridge.bus.publish(e) })
bridge = startBridge({ port: 7497, host: '127.0.0.1', chat: hub })
await bridge.listen()
await hub.call('ais:save', { list: [{ id: 'm1', name: 'Mock AI', kind: 'pluffy', baseUrl: `http://127.0.0.1:${mock.address().port}/v1`, model: 'mock' }], active: 'm1' })
await hub.call('settings:set', { agent: 'on' })
// async on purpose: the bridge lives in this process and must keep answering while the test runs
const code = await new Promise((res) => spawn(process.execPath, [out, '127.0.0.1:7497', bridge.pairing.pin], { stdio: 'inherit', env: { ...process.env, PT_ROOT: root } }).on('exit', res))
bridge.stop(); hub.shutdown(); mock.close()
process.exit(code ?? 1)
