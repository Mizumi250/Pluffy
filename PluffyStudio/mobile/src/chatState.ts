// Chat state as plain data plus one function that applies a live event. No React, so it is tested from Node
// against a real bridge (scripts/chat.test.mjs). The events are the same ones Pluffy Studio draws from.
import type { Approval, BusEvent, ChatMessage, Session } from './api'

export type ChatState = {
  sessions: Session[]
  currentId: number | null
  messages: ChatMessage[]
  busy: number[]                 // session ids with an AI answer in flight
  approvals: Approval[]
}
export const emptyChat = (): ChatState => ({ sessions: [], currentId: null, messages: [], busy: [], approvals: [] })

const cap = (s: string, n = 30000) => (s.length > n ? s.slice(-n) : s)

export function addMessage(st: ChatState, m: ChatMessage): ChatState {
  if (m.session_id !== st.currentId || st.messages.some((x) => x.id === m.id)) return st
  return { ...st, messages: [...st.messages, m].sort((a, b) => a.id - b.id) }
}

const patch = (st: ChatState, id: number, fn: (m: ChatMessage) => ChatMessage): ChatState => {
  const i = st.messages.findIndex((m) => m.id === id)
  if (i < 0) return st
  const messages = st.messages.slice(); messages[i] = fn(messages[i])
  return { ...st, messages }
}

// Returns the new state, or the same object when the event changes nothing here.
// `refreshSessions` is true when the session list on screen is out of date.
export function applyChatEvent(st: ChatState, e: any): { state: ChatState; refreshSessions: boolean } {
  let state = st, refreshSessions = false
  switch (e?.type) {
    case 'approval': if (!st.approvals.some((a) => a.id === e.id)) state = { ...st, approvals: [...st.approvals, { id: e.id, title: e.title, message: e.message, detail: e.detail, at: e.at }] }; break
    case 'approval:done': state = { ...st, approvals: st.approvals.filter((a) => a.id !== e.id) }; break
    case 'message': state = addMessage(st, e.message); refreshSessions = true; break
    case 'assistant:start': state = addMessage({ ...st, busy: st.busy.includes(e.message.session_id) ? st.busy : [...st.busy, e.message.session_id] }, e.message); break
    case 'assistant:token': state = patch(st, e.id, (m) => ({ ...m, content: cap(m.content + e.delta) })); break
    case 'assistant:done': state = patch({ ...st, busy: st.busy.filter((s) => s !== e.sessionId) }, e.id, (m) => ({ ...m, content: e.content })); refreshSessions = true; break
    case 'assistant:remove': state = { ...st, busy: st.busy.filter((s) => s !== e.sessionId), messages: st.messages.filter((m) => m.id !== e.id) }; break
    case 'term:data': if (e.sessionId === st.currentId) state = patch(st, e.id, (m) => ({ ...m, content: cap(m.content + e.text) })); break
    case 'term:progress': if (e.sessionId === st.currentId) state = patch(st, e.id, (m) => ({ ...m, meta: { ...(m.meta || {}), progress: e.progress } })); break
    case 'term:end': if (e.sessionId === st.currentId) state = patch(st, e.id ?? -1, (m) => ({ ...m, meta: e.meta })); refreshSessions = true; break
  }
  return { state, refreshSessions }
}

// Events from the bridge arrive as { type: 'chat', evt }. Other types are not chat.
export const chatEvt = (b: BusEvent) => (b.type === 'chat' ? b.evt : null)

export function statusOf(meta: any): { label: string; tone: 'run' | 'ok' | 'bad' | 'none' } {
  if (!meta || meta.running) return { label: 'Running', tone: 'run' }
  if (meta.stopped) return { label: 'Stopped', tone: 'none' }
  if (meta.interrupted) return { label: 'Interrupted', tone: 'none' }
  const r = meta.progress && meta.progress.result
  if (meta.code === 0 && r && r.passed < r.total) return { label: `${r.passed} of ${r.total} passed`, tone: 'bad' }
  return meta.code === 0 ? { label: 'Done', tone: 'ok' } : { label: `Exit ${meta.code}`, tone: 'bad' }
}

// Splits an answer into text and code blocks, same rules as Studio.
export type Part = { code: boolean; text: string; diff?: boolean }
export function parseRich(text: string): Part[] {
  if (/^\s*\/\*\s*@arkzen/.test(text)) return [{ code: true, text }]
  const parts: Part[] = []
  let i = 0
  while (i < text.length) {
    const s = text.indexOf('```', i)
    if (s < 0) { parts.push({ code: false, text: text.slice(i) }); break }
    if (s > i) parts.push({ code: false, text: text.slice(i, s) })
    let nl = text.indexOf('\n', s + 3); if (nl < 0) nl = text.length
    const e = text.indexOf('```', nl + 1)
    if (e < 0) { parts.push({ code: true, text: text.slice(nl + 1) }); break }
    parts.push({ code: true, text: text.slice(nl + 1, e).replace(/\n$/, '') })
    i = e + 3
  }
  return parts.filter((p) => p.code || p.text.trim() !== '').map((p) => (p.code ? { ...p, diff: /^(---|\+\+\+|@@)/m.test(p.text) } : { ...p, text: p.text.replace(/^\n+|\n+$/g, '') }))
}

// What Hana's face shows: nothing in flight is idle; waiting for the first words is thinking; words arriving is responding.
export type HanaMood = 'idle' | 'thinking' | 'speaking'
export function hanaMood(st: ChatState): HanaMood {
  if (st.currentId == null || !st.busy.includes(st.currentId)) return 'idle'
  const last = st.messages[st.messages.length - 1]
  return last && last.role === 'assistant' && last.kind !== 'terminal' && last.kind !== 'notice' && !!last.content ? 'speaking' : 'thinking'
}

export const greeting = (d = new Date()) => { const h = d.getHours(); return h < 5 ? 'Good Evening' : h < 12 ? 'Good Morning' : h < 18 ? 'Good Afternoon' : 'Good Evening' }
