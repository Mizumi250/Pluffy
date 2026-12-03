'use client'
// ============================================================
// ARKZEN GENERATED PAGE — a2ui-lab/index
// Layout: guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T06:51:48.507Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { BenchCard } from './components/BenchCard'
import { BenchView } from './components/BenchView'
import { BookingForm } from './components/BookingForm'
import { HowView } from './components/HowView'
import { PriceList } from './components/PriceList'
import { RepairStatus } from './components/RepairStatus'
import { ScreenFrame } from './components/ScreenFrame'
import { Switch } from './components/Switch'
import { WheelMark } from './components/WheelMark'
import { API, SCREENS, STARTERS } from './components/constants'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './components/types'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'

// Page component code (from @arkzen:page:index)
/* The registry is the whole menu. A name that is not here, or is switched off, can never be drawn. */
const REGISTRY: Record<string, { Component: React.ComponentType<{ props: Props; onEvent: EventFn; onClose: () => void }>; allowed: string[] }> = {
  booking_form: { Component: BookingForm, allowed: ['service'] },
  price_list: { Component: PriceList, allowed: [] },
  repair_status: { Component: RepairStatus, allowed: ['code'] },
}

const FALLBACK_SAY = 'I can only help with booking, prices and repair status here. Pick one of these.'

const acceptPlan = (raw: any, allowedNow: string[]): Plan => {
  const name = typeof raw?.component === 'string' ? raw.component : 'none'
  const entry = REGISTRY[name]
  const suggestions: string[] = Array.isArray(raw?.suggestions) ? raw.suggestions.filter((s: any) => typeof s === 'string').slice(0, 3) : []
  const say = typeof raw?.say === 'string' && raw.say.trim() ? raw.say.trim().slice(0, 600) : ''
  if (!entry || !allowedNow.includes(name)) return { component: 'none', props: {}, say: say || FALLBACK_SAY, suggestions: suggestions.length ? suggestions : STARTERS }
  const props: Props = {}
  for (const key of entry.allowed) {
    const value = raw?.props?.[key]
    if (typeof value === 'string' && value.trim()) props[key] = value.trim().slice(0, 60)
  }
  return { component: name, props, say, suggestions, source: raw?.source }
}

const describeEvent = (type: string, detail: Detail) => {
  if (type === 'booking_saved') return 'Booked ' + detail.service + ' on ' + detail.day + ' at ' + detail.slot
  if (type === 'ticket_checked') return 'Looked up ' + detail.code + ': ' + detail.status
  if (type === 'service_picked') return 'Pressed Book on ' + detail.service
  if (type === 'screen_closed') return 'Closed the ' + (SCREENS.find(item => item.key === detail.component)?.label ?? 'screen').toLowerCase()
  return type
}

const IndexPage = () => {
  const [view, setView] = useState<'counter' | 'bench' | 'how'>('counter')
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [allowAll, setAllowAll] = useState(true)
  const [on, setOn] = useState<Record<string, boolean>>({ booking_form: true, price_list: true, repair_status: true })
  const [eventLog, setEventLog] = useState<string[]>([])
  const [mode, setMode] = useState<'' | 'model' | 'rules'>('')
  const [turns, setTurns] = useState(0)
  const bottom = useRef<HTMLDivElement>(null)
  const live = useRef({ messages, on, allowAll, eventLog })
  live.current = { messages, on, allowAll, eventLog }

  useEffect(() => { bottom.current?.scrollIntoView?.({ block: 'end' }) }, [messages, busy, view])

  const allowedNow = () => (live.current.allowAll ? Object.keys(REGISTRY).filter(key => live.current.on[key]) : [])
  const visible = [...messages].reverse().find(item => item.role === 'assistant' && item.component && !item.closed)
  const activeCount = allowAll ? Object.values(on).filter(Boolean).length : 0

  const push = (items: Omit<Message, 'id'>[]) =>
    setMessages(current => [...current, ...items.map((item, i) => ({ ...item, id: current.length + i + 1 }))])

  const send = async (value: string, event?: { type: string; detail: Detail }) => {
    const message = value.trim()
    if ((!message && !event) || busy) return
    const snapshot = live.current
    const shown = [...snapshot.messages].reverse().find(item => item.role === 'assistant' && item.component && !item.closed)
    setError('')
    if (message) push([{ role: 'user', text: message }])
    if (event) setEventLog(current => [...current, describeEvent(event.type, event.detail)].slice(-8))
    setBusy(true)
    try {
      const res = await fetch(API + '/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          message,
          event,
          history: snapshot.messages.slice(-12).map(item => ({ role: item.role, text: item.text, component: item.component })),
          screen: shown ? { component: shown.component, props: shown.props ?? {} } : null,
          enabled: allowedNow(),
          events: snapshot.eventLog.slice(-6),
        }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.message ?? 'The counter is not answering. Try again.')
      const clean = acceptPlan(body, allowedNow())
      setMode(body?.source === 'model' ? 'model' : 'rules')
      setTurns(count => count + 1)
      push([{ role: 'assistant', text: clean.say, component: clean.component === 'none' ? undefined : clean.component, props: clean.props, suggestions: clean.suggestions }])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The counter is not answering. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const onEvent: EventFn = (type, detail) => { send('', { type, detail }) }
  const closeScreen = (id: number, component?: string) => {
    setMessages(current => current.map(item => (item.id === id ? { ...item, closed: true } : item)))
    setEventLog(current => [...current, describeEvent('screen_closed', { component: component ?? '' })].slice(-8))
  }
  const tryPrompt = (value: string) => { setView('counter'); send(value) }

  const NAV = [
    { key: 'counter' as const, label: 'Counter', Icon: MessageSquare },
    { key: 'bench' as const, label: 'Bench', Icon: Wrench },
    { key: 'how' as const, label: 'How', Icon: Info },
  ]
  const headings: Record<string, string> = { counter: 'Counter', bench: 'Bench', how: 'How it works' }

  return (
    <main className="a2-root">
      <div className="a2-shell">
        <nav className="a2-rail" aria-label="Sections">
          <span className="a2-logo"><WheelMark /></span>
          {NAV.map(item => (
            <button key={item.key} type="button" className="a2-nav" aria-current={view === item.key ? 'page' : undefined} onClick={() => setView(item.key)}>
              <item.Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <header className="a2-head">
          <div>
            <h1 className="a2-title">{headings[view]}</h1>
            <p className="a2-sub">Bengkel Rahayu, Yogyakarta. Open Monday to Saturday, 09:00 to 17:00.</p>
          </div>
          <div className="a2-head-right">
            {mode && <span className={'a2-mode ' + mode} role="status">{mode === 'model' ? 'Language model on' : 'Rules only'}</span>}
            <span className="a2-avatar" aria-hidden="true">BR</span>
          </div>
        </header>

        <section className="a2-main" aria-label={headings[view]}>
          {view === 'bench' && <BenchView />}
          {view === 'how' && <HowView onTry={tryPrompt} />}
          {view === 'counter' && (
            <>
              <div className="a2-chat" role="log" aria-live="polite">
                {messages.length === 0 && (
                  <div className="a2-hello">
                    <p className="a2-hero">What does your bike need?</p>
                    <p className="a2-muted">Talk to the counter like you would in the shop. I can chat about your bike, and when you need to do something I can put a small screen right here.</p>
                    <div className="a2-chips">
                      {STARTERS.map(item => <button key={item} type="button" className="a2-chip" onClick={() => send(item)}>{item}</button>)}
                    </div>
                  </div>
                )}
                {messages.map(item => {
                  if (item.role === 'user') return <p key={item.id} className="a2-msg-user">{item.text}</p>
                  const entry = item.component ? REGISTRY[item.component] : undefined
                  return (
                    <div key={item.id} className="a2-msg-bot">
                      <span className="a2-who">Counter</span>
                      {item.text && <p>{item.text}</p>}
                      {entry && !item.closed && <entry.Component props={item.props ?? {}} onEvent={onEvent} onClose={() => closeScreen(item.id, item.component)} />}
                      {entry && item.closed && <p className="a2-muted a2-small">Screen closed.</p>}
                      {(item.suggestions?.length ?? 0) > 0 && item.id === messages[messages.length - 1]?.id && (
                        <div className="a2-chips">
                          {item.suggestions?.map(tip => <button key={tip} type="button" className="a2-chip" onClick={() => send(tip)}>{tip}</button>)}
                        </div>
                      )}
                    </div>
                  )
                })}
                {busy && <p className="a2-wait">One moment...</p>}
                {error && <p role="alert" className="a2-err">{error}</p>}
                <div ref={bottom} />
              </div>
              <form className="a2-composer" onSubmit={e => { e.preventDefault(); const value = text; setText(''); send(value) }}>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={500} aria-label="Tell the workshop what you need" placeholder="Ask about your bike, book a tune-up, check RR-2041..." />
                <button type="submit" className="a2-primary" disabled={busy || !text.trim()}><Send size={16} aria-hidden="true" />Send</button>
              </form>
            </>
          )}
        </section>

        <aside className="a2-aside" aria-label="Assistant controls">
          <section className="a2-card" aria-labelledby="a2-screens-title">
            <header className="a2-card-head">
              <div>
                <h2 id="a2-screens-title">Screens</h2>
                <p className="a2-muted a2-small">{activeCount} of 3 can be drawn</p>
              </div>
              <Switch on={allowAll} onChange={setAllowAll} label="Allow the assistant to draw screens" />
            </header>
            <ul className="a2-screens">
              {SCREENS.map(item => (
                <li key={item.key}>
                  <span className="a2-ico"><item.Icon size={18} aria-hidden="true" /></span>
                  <div>
                    <p className="a2-screen-name">{item.label}</p>
                    <p className="a2-muted a2-small">{item.hint}</p>
                  </div>
                  <Switch on={on[item.key] && allowAll} onChange={next => setOn(current => ({ ...current, [item.key]: next }))} label={'Allow ' + item.label} />
                </li>
              ))}
            </ul>
          </section>

          <section className="a2-card" aria-labelledby="a2-sees-title">
            <header className="a2-card-head">
              <h2 id="a2-sees-title">The assistant sees</h2>
            </header>
            <dl className="a2-sees">
              <div><dt>Screen open</dt><dd>{visible?.component ? SCREENS.find(item => item.key === visible.component)?.label : 'None'}</dd></div>
              <div><dt>Last action</dt><dd>{eventLog.length ? eventLog[eventLog.length - 1] : 'Nothing yet'}</dd></div>
              <div><dt>Turns</dt><dd>{turns}</dd></div>
              <div><dt>Replies from</dt><dd>{mode === 'model' ? 'Language model' : mode === 'rules' ? 'Built-in rules (no key)' : 'Not asked yet'}</dd></div>
            </dl>
          </section>

          <BenchCard />
        </aside>
      </div>
    </main>
  )
}

// Wrapper for animation + layout
const ArkzenPage_A2uiLab_Index = () => {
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

export default ArkzenPage_A2uiLab_Index
