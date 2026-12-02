// Tests the phone's pure logic and, against a real bridge with a fake AI, the whole chat round trip:
//   radial menu geometry, chat state from live events, approvals answered from the phone, theme sync.
// Run: node scripts/run-phone-test.mjs   (bundles this file with esbuild, then runs it with Node)
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { api, Conn } from '../src/api'
import { applyChatEvent, emptyChat, chatEvt, parseRich, statusOf, ChatState } from '../src/chatState'
import { termLines } from '../src/ansi'
import { Spinner, pickIndex, itemAngle, angleOf, norm, POINTER } from '../src/ringMath'

let fails = 0
const t = (name: string, ok: boolean, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${extra}`) }

// ---- radial menu ----
{
  const n = 8
  t('radial: item 0 starts on the pointer', pickIndex(n, 0, 0) === 0 && pickIndex(n, 0, 3) === 3)
  t('radial: spin by one step moves one item', pickIndex(n, -45, 0) === 1 && pickIndex(n, 45, 0) === 7, `${pickIndex(n, -45, 0)} ${pickIndex(n, 45, 0)}`)
  t('radial: angles are right, down, left, up', Math.round(angleOf(1, 0)) === 0 && Math.round(angleOf(0, 1)) === 90 && Math.round(angleOf(-1, 0)) === 180 && Math.round(angleOf(0, -1)) === 270)
  const sp = new Spinner(300, 400)
  sp.move(200, 400)                          // finger on the left of the handle (180deg)
  sp.move(300, 500)                          // swept down to 90deg: counter-clockwise on screen, 90 degrees
  t('radial: spinner follows the finger', Math.round(sp.rotation) === -90, String(sp.rotation))
  const before = sp.rotation; sp.move(305, 402)   // inside the dead zone
  t('radial: dead zone does not spin', sp.rotation === before)
  sp.move(100, 400); sp.move(100, 395)       // re-enter, tiny move
  t('radial: re-entering does not jump', Math.abs(sp.rotation - before) < 15, String(sp.rotation - before))
  // a full finger sweep of 135deg picks the item three steps along
  const s2 = new Spinner(0, 0); s2.move(-100, 0); for (let a = 180; a <= 315; a += 5) s2.move(100 * Math.cos(a * Math.PI / 180), 100 * Math.sin(a * Math.PI / 180))
  t('radial: 135 degree sweep lands 3 items on', pickIndex(8, s2.rotation, 0) === 5 || pickIndex(8, s2.rotation, 0) === 3, String(pickIndex(8, s2.rotation, 0)))
  t('radial: all items stay on the ring', [...Array(8)].every((_, i) => { const a = itemAngle(i, 8, 123, 2); return a >= 0 && a < 360 }))
  t('radial: norm wraps', norm(-90) === 270 && norm(450) === 90 && POINTER === 180)
}

// ---- rich text and status ----
{
  const parts = parseRich('Hello\n```tsx\nconst a = 1\n```\nbye')
  t('rich: text, code, text', parts.length === 3 && parts[1].code && parts[1].text === 'const a = 1' && !parts[1].diff)
  t('rich: diff detected', parseRich('```\n--- a\n+++ b\n@@\n```')[0].diff === true)
  t('rich: arkzen file is one code block', parseRich('/* @arkzen x */\nname: a')[0].code === true)
  t('status: running, done, failed', statusOf({ running: true }).tone === 'run' && statusOf({ code: 0 }).label === 'Done' && statusOf({ code: 2 }).label === 'Exit 2')
}

// ---- terminal text ----
{
  const l = termLines('\x1b[?2004hPS> ls\r\nfile\r\n\x1b[32mok\x1b[0m\rdone  \x1b]0;title\x07x\b!')
  t('term: newlines, cr overwrite, backspace, escapes', JSON.stringify(l) === JSON.stringify(['PS> ls', 'file', 'done  !']), JSON.stringify(l))
  t('term: colours kept', termLines('\x1b[31mred\x1b[0m')[0] === '\x1b[31mred\x1b[0m')
}

// ---- the live round trip ----
const addr = process.argv[2]
if (addr) {
  const base = 'http://' + addr
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-'))
  const [pin, mockPort] = process.argv.slice(3)
  void root; void mockPort
  const pr = await api.pair(base, pin, 'test phone', 'android')
  const c: Conn = { base, token: pr.token }
  const ais = await api.chat<any>(c, 'ais:get')
  t('chat: ais:get answers', Array.isArray(ais.list))
  const s = await api.chat<any>(c, 'sessions:create')
  let st: ChatState = { ...emptyChat(), currentId: s.id }
  const approved: string[] = []
  let seq = (await api.events(c, 0, 0)).seq
  let live = true
  const loop = (async () => {
    while (live) {
      const r = await api.events(c, seq, 3).catch(() => null)
      if (!r) continue
      seq = r.seq
      for (const e of r.events) {
        const ev = chatEvt(e)
        if (!ev) continue
        st = applyChatEvent(st, ev).state
        if (ev.type === 'approval') { approved.push(ev.title); await api.approve(c, ev.id, true) }
      }
    }
  })()
  const send = await api.chat<any>(c, 'chat:send', s.id, 'add a description to the clinic app')
  t('chat: send accepted', send && send.ok === true, JSON.stringify(send).slice(0, 80))
  const until = async (fn: () => boolean, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await new Promise((r) => setTimeout(r, 100)) } return false }
  t('chat: approval card reached the phone and was answered', await until(() => approved.length > 0), approved.join('|'))
  t('chat: answer finished', await until(() => st.busy.length === 0 && st.messages.some((m) => m.role === 'assistant' && /description/.test(m.content))), JSON.stringify(st.messages.map((m) => [m.role, m.kind, m.content.slice(0, 30)])))
  t('chat: no approval left open', st.approvals.length === 0)
  const f = path.join(process.env.PT_ROOT!, 'tatemonos/clinic/core.tsx')
  t('chat: the edit really happened on the laptop', /Bandung/.test(fs.readFileSync(f, 'utf8')))
  const list = await api.chat<any[]>(c, 'sessions:list', '')
  t('chat: session list has the chat', list.some((x) => x.id === s.id))

  const sy = await api.sync(c); t('sync: reports theme', sy.theme === 'light' || sy.theme === 'dark')
  const sawTheme = new Promise<boolean>((res) => { (async () => { const r = await api.events(c, seq, 5); res(r.events.some((e) => e.type === 'sync:theme' && e.mode === 'dark')) })() })
  await api.setTheme(c, 'dark')
  t('sync: theme change comes back as an event', await sawTheme)
  live = false
  await Promise.race([loop, new Promise((r) => setTimeout(r, 4000))])
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed')
process.exit(fails ? 1 : 0)
