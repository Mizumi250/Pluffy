'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — BenchView
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-30T05:52:42.428Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import { STEPS } from './constants'
import { useTickets } from './hooks'
import { stepLabel } from './utils'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'

export const BenchView = () => {
  const { tickets, loading, error } = useTickets()
  return (
    <div className="a2-pane">
      <h2 className="a2-pane-title">The bench</h2>
      <p className="a2-muted">Every bike in the workshop right now. Customer names stay off this board.</p>
      {loading && <p className="a2-muted">Loading...</p>}
      {error && <p role="alert" className="a2-err">{error}</p>}
      <ul className="a2-bench">
        {tickets.map(item => {
          const at = STEPS.findIndex(step => step.key === item?.status)
          return (
            <li key={item.code} className="a2-bench-row">
              <div>
                <p className="a2-row-name">{item.bike}</p>
                <p className="a2-muted a2-small">{item.code}{item.note ? ', ' + item.note : ''}</p>
              </div>
              <ol className="a2-track a2-track-mini" aria-label={'Progress ' + stepLabel(item.status)}>
                {STEPS.map((step, index) => <li key={step.key} className={index <= at ? 'on' : ''} aria-current={index === at ? 'step' : undefined}>{step.label}</li>)}
              </ol>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
