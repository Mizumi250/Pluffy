'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — RepairStatus
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:14:05.692Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import { API, STEPS } from './constants'
import { listOf, stepLabel } from './utils'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'
import { ScreenFrame } from './ScreenFrame'

export const RepairStatus = ({ props, onEvent, onClose }: { props: Props; onEvent: EventFn; onClose: () => void }) => {
  const [code, setCode] = useState(props?.code ?? '')
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const lookup = async (value: string, announce: boolean) => {
    const wanted = value.trim().toUpperCase()
    if (!wanted || busy) return
    setBusy(true)
    setProblem('')
    setTicket(null)
    try {
      const res = await fetch(API + '/tickets?code=' + encodeURIComponent(wanted), { headers: { Accept: 'application/json' } })
      if (!res.ok) throw new Error('The lookup failed. Try again in a moment.')
      const found = listOf(await res.json()).find((item: Ticket) => item?.code === wanted) ?? null
      if (!found) setProblem('No ticket with code ' + wanted + '. Codes look like RR-2041.')
      setTicket(found)
      if (found && announce) onEvent('ticket_checked', { code: found.code, status: stepLabel(found.status) })
    } catch (reason) {
      setProblem(reason instanceof Error ? reason.message : 'The lookup failed.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (props?.code) lookup(props.code, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const at = STEPS.findIndex(step => step.key === ticket?.status)
  return (
    <ScreenFrame title="Repair status" Icon={Search} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); lookup(code, true) }} className="a2-inline">
        <label className="a2-field a2-grow">
          <span>Ticket code</span>
          <input value={code} onChange={e => setCode(e.target.value)} placeholder="RR-2041" maxLength={12} />
        </label>
        <button type="submit" className="a2-primary" disabled={busy || !code.trim()}>{busy ? 'Looking...' : 'Check'}</button>
      </form>
      {problem && <p role="alert" className="a2-err">{problem}</p>}
      {ticket && (
        <div className="a2-result">
          <p className="a2-row-name">{ticket.bike}</p>
          <ol className="a2-track" aria-label="Repair progress">
            {STEPS.map((step, index) => (
              <li key={step.key} className={index <= at ? 'on' : ''} aria-current={index === at ? 'step' : undefined}>{step.label}</li>
            ))}
          </ol>
          <p>{ticket.note}</p>
          {ticket.ready_by && <p className="a2-muted a2-small">Expected: {ticket.ready_by}</p>}
        </div>
      )}
    </ScreenFrame>
  )
}
