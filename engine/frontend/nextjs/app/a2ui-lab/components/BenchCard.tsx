'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — BenchCard
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:04:43.856Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import { STEPS } from './constants'
import { useTickets } from './hooks'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'

export const BenchCard = () => {
  const { tickets, loading, error } = useTickets()
  const total = tickets.length
  return (
    <section className="a2-card" aria-labelledby="a2-bench-title">
      <header className="a2-card-head">
        <div>
          <h2 id="a2-bench-title">Bench today</h2>
          <p className="a2-muted a2-small">{loading ? 'Loading...' : total + (total === 1 ? ' bike' : ' bikes') + ' on the board'}</p>
        </div>
      </header>
      {error && <p role="alert" className="a2-err a2-small">{error}</p>}
      <ul className="a2-bars">
        {STEPS.map(step => {
          const count = tickets.filter(item => item?.status === step.key).length
          return (
            <li key={step.key}>
              <span className="a2-bar-label">{step.label}</span>
              <span className="a2-bar" aria-hidden="true"><span style={{ width: total ? Math.round((count / total) * 100) + '%' : '0%' }} /></span>
              <span className="a2-bar-count">{count}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
