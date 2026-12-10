// Tests the phone's pure logic and, against a real bridge with a fake AI, the whole chat round trip:
//   radial menu geometry, chat state from live events, approvals answered from the phone, theme sync.
// Run: node scripts/run-phone-test.mjs   (bundles this file with esbuild, then runs it with Node)
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { api, ApiError, Conn } from '../src/api'
import { applyChatEvent, emptyChat, chatEvt, parseRich, statusOf, hanaMood, ChatState } from '../src/chatState'
import { termLines } from '../src/ansi'
import { Spinner, pickIndex, itemAngle, angleOf, norm, POINTER } from '../src/ringMath'
import { applyEdits, exportTarget, lineStart, remoteChanged, saveState, summary } from '../src/editorLogic'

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

// ---- Hana's face follows the chat ----
{
  const m = (role: string, content: string, kind = 'text') => ({ id: 1, session_id: 1, role, kind, content } as any)
  const base: any = { sessions: [], currentId: 1, messages: [], busy: [], approvals: [] }
  t('hana: idle when nothing is in flight', hanaMood(base) === 'idle' && hanaMood({ ...base, currentId: null }) === 'idle')
  t('hana: thinking until the first words arrive', hanaMood({ ...base, busy: [1], messages: [m('user', 'hi')] }) === 'thinking' && hanaMood({ ...base, busy: [1], messages: [m('user', 'hi'), m('assistant', '')] }) === 'thinking')
  t('hana: responding while words arrive', hanaMood({ ...base, busy: [1], messages: [m('user', 'hi'), m('assistant', 'Hello')] }) === 'speaking')
  t('hana: a running command is not her speaking', hanaMood({ ...base, busy: [1], messages: [m('assistant', 'ls', 'terminal')] }) === 'thinking')
  t('hana: another chat in flight does not move her', hanaMood({ ...base, busy: [2], messages: [m('assistant', 'x')] }) === 'idle')
}

// ---- editor logic (jump to a block, quick fixes, add block, reload) ----
{
  const src = 'one\ntwo\nthree'
  t('editor: line numbers are 1-based offsets', lineStart(src, 1) === 0 && lineStart(src, 2) === 4 && lineStart(src, 3) === 8 && lineStart(src, 99) === src.length)
  t('editor: one edit', applyEdits('abc\ndef', [{ sl: 1, sc: 1, el: 1, ec: 2, text: 'XY' }]) === 'abc\ndXYf')
  t('editor: edits apply back to front so positions stay right', applyEdits('aaa\nbbb\nccc', [{ sl: 0, sc: 0, el: 0, ec: 1, text: '1' }, { sl: 2, sc: 0, el: 2, ec: 1, text: '3' }]) === '1aa\nbbb\n3cc')
  t('editor: an insert at the end of a line', applyEdits('x\ny', [{ sl: 0, sc: 1, el: 0, ec: 1, text: '\n/* end */' }]) === 'x\n/* end */\ny')
  t('editor: CRLF files keep their columns', applyEdits('ab\r\ncd\r\n', [{ sl: 1, sc: 0, el: 1, ec: 2, text: 'ZZ' }]) === 'ab\r\nZZ\r\n')
  t('editor: out of range edit does not throw', applyEdits('a', [{ sl: 9, sc: 9, el: 9, ec: 9, text: '!' }]) === 'a!')
  t('editor: problem summary', summary({ errors: 0, warnings: 0 }) === 'Clean' && summary({ errors: 1, warnings: 2 }) === '1 error, 2 warnings')
  t('editor: export starts on the right target', exportTarget('/* @arkzen:godot:project') === 'godot' && exportTarget('@arkzen:unreal:project') === 'unreal' && exportTarget('@arkzen:ext:project') === 'extension' && exportTarget('@arkzen:ext:project @arkzen:web:page:x') === null && exportTarget('plain') === null)
  t('editor: remote change is noticed, own save is not', remoteChanged(1000, 5000) && !remoteChanged(1000, 1000.5))
  t('editor: save state wording', saveState({ dirty: false, saving: false, autosave: false }) === 'Saved' && saveState({ dirty: true, saving: false, autosave: true }) === 'Edited, saving soon' && saveState({ dirty: true, saving: true, autosave: true }) === 'Saving')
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
  // ---- Hana: one conversation, cleared like Studio's Clear chat (keeps the session) ----
  {
    const sid = st.currentId!
    const before = await api.chat<any[]>(c, 'messages:get', sid)
    t('hana: the conversation has messages to clear', Array.isArray(before) && before.length > 0, `${before?.length}`)
    const r = await api.chat<any>(c, 'messages:clear', sid)
    t('hana: clear chat works from the phone', r?.ok === true, JSON.stringify(r))
    const after = await api.chat<any[]>(c, 'messages:get', sid)
    const list = await api.chat<any[]>(c, 'sessions:list', '')
    t('hana: messages are gone and the session is kept', Array.isArray(after) && after.length === 0 && list.some((x) => x.id === sid))
    const ais = await api.chat<any>(c, 'ais:get')
    t('hana: one endpoint, no keys', ais.list.length === 1 && ais.list[0].kind === 'pluffy' && ais.list[0].trained === true && !('keySet' in ais.list[0]), `${ais.list[0]?.name} ${ais.list[0]?.baseUrl}`)
  }

  // ---- editor: the same checks and Add block rules Studio's editor uses, on text that is only on the phone ----
  {
    const name = (await api.lists(c)).tatemonos.find((n) => n === 'rubik-solver') ?? (await api.lists(c)).tatemonos[0]
    const file = await api.readFile(c, name, 'core.tsx'); const src = file.text!
    const info = await api.editorInfo(c); t('editor: backend list comes from the engine', info.backends[0].k === 'auto' && info.backends.length > 2, info.backends.map((b) => b.k).join(','))
    const clean = await api.lint(c, name, src, null); t('editor: lint of the saved text', Array.isArray(clean.problems) && clean.errors === 0, `${clean.errors} errors ${clean.warnings} warnings`)
    const broken = src.replace(/\/\* @arkzen:web:page:[a-z-]+:end \*\/\n?/, '')
    const bad = await api.lint(c, name, broken, null)
    const miss = bad.problems.findIndex((p) => /missing its closing/.test(p.message))
    t('editor: lint sees an unsaved mistake', miss >= 0, bad.problems[miss]?.message)
    const fx = await api.fixes(c, name, broken, bad.problems)
    const fix = fx.fixes.find((f) => f.issue === miss)
    t('editor: a quick fix is offered', !!fix, fix?.title)
    const repaired = fix ? await api.lint(c, name, applyEdits(broken, fix.edits), null) : null
    t('editor: applying the fix on the phone clears the problem', !!repaired && !repaired.problems.some((p) => /missing its closing/.test(p.message)))
    const ol = await api.outline(c, name, src); t('editor: block timeline', ol.blocks.length > 2 && ol.blocks.every((b) => b.line >= 1 && b.end >= b.line), ol.blocks.slice(0, 3).map((b) => `${b.tag}@${b.line}`).join(' '))
    t('editor: jump offset lands on the block line', src.slice(lineStart(src, ol.blocks[1].line)).startsWith('/*'))
    const cat = await api.catalog(c, name, src); t('editor: Add block catalog', cat.blocks.length > 10 && cat.blocks.some((b) => b.key === 'web:page' && !!b.name))
    const pl = await api.plan(c, name, src, { key: 'web:page', names: ['phone-test-page'] })
    t('editor: Add block preview', pl.written[0] === 'web:page:phone-test-page' && pl.insertion.length > 20 && Array.isArray(pl.fresh), `${pl.written} +${pl.insertion.length}`)
    const added = src.slice(0, pl.trimmedLength) + pl.insertion
    t('editor: the new text lints and has the block', added.includes('@arkzen:web:page:phone-test-page') && (await api.outline(c, name, added)).blocks.some((b) => b.tag === 'web:page:phone-test-page'))
    try { await api.plan(c, name, src, { key: 'no:such:block', names: [null] }); t('editor: unknown block is refused', false) } catch (e) { t('editor: unknown block is refused', e instanceof ApiError && e.status === 400, (e as Error).message) }
    const st0 = await api.stat(c, name, 'core.tsx'); t('editor: stat matches read', Math.abs(st0.mtime - file.mtime) < 1)
  }

  live = false
  await Promise.race([loop, new Promise((r) => setTimeout(r, 4000))])
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed')
process.exit(fails ? 1 : 0)
