// Chat on the phone: the same service Pluffy Studio uses, reached through the bridge.
// State lives in chatState.ts; this file feeds it live events and exposes actions to the screens.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AiState, ApiError, Session, SlashCommand, api } from './api'
import { ChatState, applyChatEvent, chatEvt, emptyChat } from './chatState'
import { useStore } from './store'

type Health = { ok: boolean; text: string } | null
type Ctx = {
  st: ChatState
  ready: boolean
  error: string
  ais: AiState | null
  agent: boolean
  commands: SlashCommand[]
  health: Health
  query: string
  busy: boolean                                   // the open chat is waiting for an answer
  setQuery: (q: string) => void
  select: (id: number) => Promise<void>
  create: () => Promise<void>
  remove: (id: number) => Promise<void>
  send: (text: string) => Promise<void>
  stop: () => void
  answer: (id: string, ok: boolean) => void
  pickAi: (id: string) => Promise<void>
  toggleAgent: () => Promise<void>
  saveAis: (list: any[]) => Promise<string | null>
  testAi: (draft: any) => Promise<{ ok: boolean; message: string }>
  clear: () => Promise<void>                       // empty the conversation, keep the session (like Studio's Clear chat)
  hana: { server: string; model: string; id: string } | null   // the single Seol-ah Hana endpoint
  saveHana: (server: string, model: string) => Promise<string | null>
  reload: () => void
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useChat = () => useContext(C)

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const store = useStore()
  const conn = store.conn
  const online = store.link === 'online'
  const ref = useRef<ChatState>(emptyChat())
  const [, force] = useState(0)
  const flush = useRef<ReturnType<typeof setTimeout> | null>(null)
  const set = (s: ChatState, soon = false) => {
    ref.current = s
    if (!soon) { if (flush.current) { clearTimeout(flush.current); flush.current = null } force((n) => n + 1); return }
    if (!flush.current) flush.current = setTimeout(() => { flush.current = null; force((n) => n + 1) }, 60)   // tokens arrive fast; draw ~16 times a second
  }
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [ais, setAis] = useState<AiState | null>(null)
  const [agent, setAgent] = useState(false)
  const [commands, setCommands] = useState<SlashCommand[]>([])
  const [health, setHealth] = useState<Health>(null)
  const [query, setQueryState] = useState('')
  const queryRef = useRef(''); queryRef.current = query
  const connRef = useRef(conn); connRef.current = conn

  const call = useCallback(async <T,>(name: string, ...args: unknown[]): Promise<T> => {
    const c = connRef.current
    if (!c) throw new ApiError('No laptop selected.', 0, 'network')
    return api.chat<T>(c, name, ...args)
  }, [])

  const loadSessions = useCallback(async () => {
    try {
      const r = await call<Session[]>('sessions:list', queryRef.current)
      if (Array.isArray(r)) set({ ...ref.current, sessions: r })
    } catch { /* keep the old list */ }
  }, [call])
  const sessionsTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const loadSessionsSoon = useCallback(() => {
    if (sessionsTimer.current) clearTimeout(sessionsTimer.current)
    sessionsTimer.current = setTimeout(loadSessions, 200)
  }, [loadSessions])

  const select = useCallback(async (id: number) => {
    set({ ...ref.current, currentId: id, messages: [] })
    try {
      const m = await call<any[]>('messages:get', id)
      if (ref.current.currentId === id) set({ ...ref.current, messages: Array.isArray(m) ? m : [] })
    } catch (e: any) { setError(e.message) }
  }, [call])

  const create = useCallback(async () => {
    try {
      const s = await call<Session>('sessions:create')
      if (!s?.id) throw new Error('Could not create a chat.')
      setQueryState(''); queryRef.current = ''
      await loadSessions(); await select(s.id)
    } catch (e: any) { store.say(e.message) }
  }, [call, loadSessions, select, store])

  const checkHealth = useCallback(async (ai: AiState | null) => {
    try {
      const r: any = await call('server:health')
      const name = 'Hana'
      setHealth({ ok: !!r?.ok, text: r?.ok ? (r.checked ? `${name} online` : name) : `${name} offline` })
    } catch { setHealth(null) }
  }, [call])

  // ---- load everything when the laptop is reachable, and again whenever the phone had to catch up ----
  const boot = useRef(0)
  const load = useCallback(async () => {
    const my = ++boot.current
    try {
      const [settings, aiState, cmds, pend] = await Promise.all([call<any>('settings:get'), call<AiState>('ais:get'), call<SlashCommand[]>('commands:list'), conn ? api.approvals(conn) : Promise.resolve({ pending: [] })])
      if (my !== boot.current) return
      if ((aiState as any)?.error) throw new Error((aiState as any).error)
      setAgent(settings?.agent === 'on'); setAis(aiState); setCommands(Array.isArray(cmds) ? cmds : [])
      const approvals = pend.pending
      const sessions = await call<Session[]>('sessions:list', queryRef.current)
      const list = Array.isArray(sessions) ? sessions : []
      let id = ref.current.currentId
      if (id == null || !list.some((s) => s.id === id)) id = list.length ? list[0].id : null
      if (id == null) { const s = await call<Session>('sessions:create'); id = s.id; list.unshift(s) }
      const msgs = await call<any[]>('messages:get', id)
      if (my !== boot.current) return
      set({ ...ref.current, sessions: list, currentId: id, messages: Array.isArray(msgs) ? msgs : [], approvals })
      setError(''); setReady(true)
      checkHealth(aiState)
    } catch (e: any) { if (my === boot.current) setError(e.message || 'Chat could not start.') }
  }, [call, conn, checkHealth])

  useEffect(() => {
    if (!conn || !online) return
    load()
  }, [conn, online, store.epoch])        // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!conn) { ref.current = emptyChat(); setReady(false); setAis(null); setHealth(null); force((n) => n + 1) }
  }, [conn])

  // ---- live events ----
  useEffect(() => store.subscribe((b) => {
    const e = chatEvt(b)
    if (!e) return
    const { state, refreshSessions } = applyChatEvent(ref.current, e)
    if (state !== ref.current) set(state, e.type === 'assistant:token' || e.type === 'term:data')
    if (refreshSessions) loadSessionsSoon()
  }), [store.subscribe, loadSessionsSoon])      // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!online) return
    const iv = setInterval(() => checkHealth(ais), 30000)
    return () => clearInterval(iv)
  }, [online, ais, checkHealth])

  const st = ref.current
  const busy = st.currentId != null && st.busy.includes(st.currentId)

  const send = useCallback(async (text: string) => {
    text = text.trim()
    const cur = ref.current
    if (!text || cur.currentId == null) return
    if (cur.busy.includes(cur.currentId) && !text.startsWith('/')) { store.say('Wait for the reply, or press stop.'); return }
    try {
      const r: any = await call('chat:send', cur.currentId, text)
      if (!r?.ok) { store.say(r?.error || 'Could not send.'); return }
      set({ ...ref.current, messages: ref.current.messages.some((m) => m.id === r.message.id) ? ref.current.messages : [...ref.current.messages, r.message].sort((a, b) => a.id - b.id) })
      loadSessionsSoon()
    } catch (e: any) { store.say(e.message) }
  }, [call, loadSessionsSoon, store])

  const stop = useCallback(() => { const id = ref.current.currentId; if (id != null) call('chat:stop', id).catch(() => {}) }, [call])

  const answer = useCallback((id: string, ok: boolean) => {
    set({ ...ref.current, approvals: ref.current.approvals.filter((a) => a.id !== id) })      // first answer wins, so hide it right away
    if (conn) api.approve(conn, id, ok).catch((e) => store.say(e.message))
  }, [conn, store])

  const remove = useCallback(async (id: number) => {
    await call('sessions:delete', id).catch(() => {})
    await loadSessions()
    const s = ref.current
    if (s.currentId === id) { if (s.sessions.length) await select(s.sessions[0].id); else await create() }
  }, [call, loadSessions, select, create])

  const pickAi = useCallback(async (id: string) => {
    const r: any = await call('ais:select', id).catch((e: any) => ({ error: e.message }))
    if (!r || r.ok === false || r.error) { store.say(r?.error || 'Could not switch.'); return }
    setAis(r); checkHealth(r)
  }, [call, checkHealth, store])

  const clear = useCallback(async () => {
    const id = ref.current.currentId
    if (id == null) return
    const r: any = await call('messages:clear', id).catch((e: any) => ({ ok: false, error: e.message }))
    if (r?.ok === false || r?.error) { store.say(r?.error || 'Could not clear the chat.'); return }
    set({ ...ref.current, messages: [] }); loadSessionsSoon(); store.say('Chat cleared')
  }, [call, store, loadSessionsSoon])

  const toggleAgent = useCallback(async () => {
    const r: any = await call('settings:set', { agent: agent ? 'off' : 'on' }).catch(() => null)
    if (r?.ok) setAgent(r.settings?.agent === 'on')
  }, [call, agent])

  const saveAis = useCallback(async (list: any[]) => {
    const r: any = await call('ais:save', { list, active: ais?.active }).catch((e: any) => ({ error: e.message }))
    if (!r || r.ok === false || r.error) return (r?.error as string) || 'Could not save.'
    setAis(r); checkHealth(r); return null
  }, [call, ais, checkHealth])

  const testAi = useCallback(async (d: any) => {
    const r: any = await call('ais:test', { id: d.id, kind: d.kind, baseUrl: d.baseUrl, model: d.model, key: '' }).catch((e: any) => ({ ok: false, error: e.message }))
    return { ok: !!r?.ok, message: r?.message || r?.error || 'No result.' }
  }, [call])

  // Hana is one endpoint now (a Colab or local Ollama server, no keys), like on the laptop.
  const hanaAi = ais?.list.find((a) => a.id === ais.active) ?? ais?.list[0] ?? null
  const hana = hanaAi ? { server: hanaAi.baseUrl, model: hanaAi.model, id: hanaAi.id } : null
  const saveHana = useCallback((server: string, model: string) => saveAis([{ id: hanaAi?.id ?? 'hana', name: 'Seol-ah Hana', kind: 'pluffy', baseUrl: server.trim(), model: model.trim(), key: '', trained: true }]), [saveAis, hanaAi])

  const setQuery = useCallback((q: string) => { setQueryState(q); queryRef.current = q; loadSessionsSoon() }, [loadSessionsSoon])

  const value = useMemo<Ctx>(() => ({
    st, ready, error, ais, agent, commands, health, query, busy, setQuery, select, create, remove, send, stop, answer, pickAi, toggleAgent, saveAis, testAi, clear, hana, saveHana, reload: load,
  }), [st, ready, error, ais, agent, commands, health, query, busy, setQuery, select, create, remove, send, stop, answer, pickAi, toggleAgent, saveAis, testAi, clear, hana, saveHana, load])
  return <C.Provider value={value}>{children}</C.Provider>
}
