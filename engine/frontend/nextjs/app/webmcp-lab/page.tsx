'use client'
// ============================================================
// ARKZEN GENERATED PAGE — webmcp-lab/index
// Layout: guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-02T05:42:13.070Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Dial } from './components/Dial'
import { FloorPlan } from './components/FloorPlan'
import { Switch } from './components/Switch'
import { WheelMark } from './components/WheelMark'
import { TOOL_GUIDE } from './components/constants'
import { useWebMcpTools } from './components/hooks'
import type { Ask, LogItem, Patch, Room } from './components/types'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'

// Page component code (from @arkzen:page:index)
const API = '/api/webmcp-lab'
const clock = () => { const d = new Date(); const p = (n: number) => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) }
const rowsOf = (body: any): Room[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])

const IndexPage = () => {
  const [view, setView] = useState<'floor' | 'tools' | 'how'>('floor')
  const [rooms, setRooms] = useState<Room[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [log, setLog] = useState<LogItem[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<{ ask: Ask; resolve: (ok: boolean) => void } | null>(null)
  const roomsRef = useRef<Room[]>([])
  const pendingRef = useRef(false)
  const counter = useRef(0)
  roomsRef.current = rooms
  pendingRef.current = pending !== null

  useEffect(() => {
    let alive = true
    fetch(API + '/rooms?per_page=20', { headers: { Accept: 'application/json' } })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('The rooms could not be loaded.'))))
      .then(body => { if (!alive) return; const list = rowsOf(body); setRooms(list); setSelected(list[0]?.id ?? null) })
      .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'The rooms could not be loaded.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const addLog = (who: 'You' | 'Agent', text: string) =>
    setLog(current => [{ id: ++counter.current, at: clock(), who, text }, ...current].slice(0, 30))

  const change = async (id: number, patch: Patch, who: 'You' | 'Agent', text: string): Promise<boolean> => {
    const before = roomsRef.current.find(r => r.id === id)
    if (!before) return false
    const next = { ...before, ...patch }
    roomsRef.current = roomsRef.current.map(r => (r.id === id ? next : r))
    setRooms(roomsRef.current)
    try {
      const res = await fetch(API + '/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(patch),
      })
      if (!res.ok) throw new Error('save failed')
      addLog(who, text)
      return true
    } catch {
      roomsRef.current = roomsRef.current.map(r => (r.id === id ? before : r))
      setRooms(roomsRef.current)
      setError('That change could not be saved. The room was put back.')
      return false
    }
  }

  const askConfirm = (ask: Ask, signal?: AbortSignal) =>
    new Promise<boolean>(resolve => {
      if (pendingRef.current) return resolve(false)
      let finished = false
      const finish = (ok: boolean) => {
        if (finished) return
        finished = true
        window.clearTimeout(timer)
        setPending(null)
        if (!ok) addLog('Agent', ask.room + ' unlock request not confirmed')
        resolve(ok)
      }
      const timer = window.setTimeout(() => finish(false), 60000)
      signal?.addEventListener('abort', () => finish(false))
      setPending({ ask, resolve: finish })
    })

  const { count } = useWebMcpTools(() => roomsRef.current, change, askConfirm, text => addLog('Agent', text))
  const room = rooms.find(r => r.id === selected) ?? null
  const mine = (patch: Patch, text: string) => { if (room) { setError(''); change(room.id, patch, 'You', text) } }

  const NAV = [
    { key: 'floor' as const, label: 'Floor', Icon: MapIcon },
    { key: 'tools' as const, label: 'Tools', Icon: Plug },
    { key: 'how' as const, label: 'Test', Icon: ScrollText },
  ]
  const heading = { floor: 'Office floor', tools: 'Agent tools', how: 'How to test' }[view]

  return (
    <main className="wm-root">
      <div className="wm-shell">
        <nav className="wm-rail" aria-label="Sections">
          <span className="wm-logo"><WheelMark /></span>
          {NAV.map(item => (
            <button key={item.key} type="button" className="wm-nav" aria-current={view === item.key ? 'page' : undefined} onClick={() => setView(item.key)}>
              <item.Icon size={20} aria-hidden="true" /><span>{item.label}</span>
            </button>
          ))}
        </nav>

        <header className="wm-head">
          <div>
            <h1 className="wm-title">{heading}</h1>
            <p className="wm-sub wm-small">Kantor Hikari, Surabaya. Floor 1, six rooms.</p>
          </div>
          <div className="wm-head-right">
            <span className={'wm-badge' + (count > 0 ? ' ok' : '')} role="status">
              {count > 0 ? count + ' agent tools registered' : 'No WebMCP in this browser'}
            </span>
            <span className="wm-avatar" aria-hidden="true">KH</span>
          </div>
        </header>

        <section className="wm-main" aria-label={heading}>
          {error && <p role="alert" className="wm-card wm-wide wm-err" style={{ color: 'var(--wm-bad)', fontWeight: 700 }}>{error}</p>}
          {view === 'floor' && (
            <>
              <section className="wm-card" aria-labelledby="wm-rooms-title">
                <h2 id="wm-rooms-title">Rooms</h2>
                {loading && <p className="wm-sub">Loading rooms...</p>}
                <ul className="wm-list">
                  {rooms.map(r => (
                    <li key={r.id}>
                      <button type="button" className="wm-item" aria-pressed={r.id === selected} onClick={() => setSelected(r.id)}>
                        <span>
                          <span className="wm-item-name">{r.name}</span><br />
                          <span className="wm-item-meta">{r.temp_c} C, lights {r.lights_on ? 'on' : 'off'}</span>
                        </span>
                        {r.locked ? <Lock size={16} aria-label="Locked" /> : <LockOpen size={16} aria-label="Unlocked" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="wm-card wm-plan-card" aria-label="Floor plan">
                <FloorPlan rooms={rooms} selected={selected} onSelect={setSelected} />
              </section>
            </>
          )}
          {view === 'tools' && (
            <section className="wm-card wm-wide wm-pane" aria-labelledby="wm-tools-title">
              <h2 id="wm-tools-title" className="wm-pane-title">What your browser assistant can do here</h2>
              <p className="wm-sub">These five tools are registered by this page through <span className="wm-code">navigator.modelContext</span>. The page tells the browser; nothing is scraped.</p>
              <ul className="wm-tools">
                {TOOL_GUIDE.map(tool => (
                  <li key={tool.name}>
                    <div className="wm-tool-head"><span className="wm-tool-name">{tool.name}</span><span className={'wm-tool-kind' + (tool.kind === 'Needs a human' ? ' human' : '')}>{tool.kind}</span></div>
                    <p className="wm-sub">{tool.test}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {view === 'how' && (
            <section className="wm-card wm-wide wm-pane" aria-labelledby="wm-how-title">
              <h2 id="wm-how-title" className="wm-pane-title">Test it in six steps</h2>
              <ol className="wm-steps">
                <li>Open this page in Chrome Canary 146 or newer.</li>
                <li>Go to <span className="wm-code">chrome://flags/#enable-webmcp-testing</span>, set it to Enabled, relaunch.</li>
                <li>Reopen this page. The badge at the top should say 5 agent tools registered. If it says No WebMCP, the flag is off.</li>
                <li>Open DevTools and run <span className="wm-code">navigator.modelContext</span>. You should see an object, not undefined.</li>
                <li>Install the Model Context Tool Inspector extension. It lists the five tools.</li>
                <li>Run each tool from the Tools tab examples. Watch the Activity card: your clicks say You, tool calls say Agent.</li>
              </ol>
              <p className="wm-sub">The page works the same without WebMCP. The tools are an extra door, not the only door.</p>
            </section>
          )}
        </section>

        <aside className="wm-aside" aria-label="Selected room">
          {room ? (
            <>
              <section className="wm-card" aria-labelledby="wm-light-title">
                <header className="wm-card-head">
                  <div><h2 id="wm-light-title">Lighting</h2><p className="wm-sub wm-small">{room.name}</p></div>
                  <Switch on={room.lights_on} onChange={next => mine({ lights_on: next }, room.name + ' lights ' + (next ? 'on' : 'off'))} label={'Lights in ' + room.name} />
                </header>
                <label className="wm-range">Brightness {room.brightness}%
                  <input type="range" min={0} max={100} step={5} value={room.brightness} onChange={e => mine({ brightness: Number(e.target.value) }, room.name + ' brightness ' + e.target.value + '%')} />
                </label>
              </section>
              <section className="wm-card" aria-labelledby="wm-climate-title">
                <h2 id="wm-climate-title">Climate</h2>
                <Dial value={room.temp_c} onChange={next => mine({ temp_c: next }, room.name + ' set to ' + next + ' C')} />
              </section>
              <section className="wm-card" aria-labelledby="wm-door-title">
                <div className="wm-door">
                  <div><h2 id="wm-door-title">Door</h2><p className="wm-big">{room.locked ? 'Locked' : 'Unlocked'}</p></div>
                  <button type="button" className="wm-ghost" onClick={() => mine({ locked: !room.locked }, room.name + ' door ' + (room.locked ? 'unlocked' : 'locked'))}>
                    {room.locked ? <LockOpen size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}{room.locked ? 'Unlock' : 'Lock'}
                  </button>
                </div>
              </section>
            </>
          ) : (
            <section className="wm-card"><h2>No room selected</h2><p className="wm-sub">Choose a room on the plan.</p></section>
          )}
          <section className="wm-card" aria-labelledby="wm-log-title">
            <h2 id="wm-log-title">Activity</h2>
            {log.length === 0 && <p className="wm-sub wm-small">Nothing yet. Change something, or run a tool.</p>}
            <ul className="wm-log">
              {log.slice(0, 8).map(item => (
                <li key={item.id}><time>{item.at}</time><span className={'wm-who' + (item.who === 'Agent' ? ' agent' : '')}>{item.who}</span><span>{item.text}</span></li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      {pending && <ConfirmDialog ask={pending.ask} onAnswer={pending.resolve} />}
    </main>
  )
}

// Wrapper for animation + layout
const ArkzenPage_WebmcpLab_Index = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <GuestLayout>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <IndexPage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_WebmcpLab_Index
