'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — BookingForm
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:04:43.851Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import { API, SLOTS } from './constants'
import { useServices } from './hooks'
import { idr, isoDay } from './utils'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'
import { ScreenFrame } from './ScreenFrame'

export const BookingForm = ({ props, onEvent, onClose }: { props: Props; onEvent: EventFn; onClose: () => void }) => {
  const { services, loading, error, retry } = useServices()
  const [service, setService] = useState(props?.service ?? '')
  const [day, setDay] = useState(isoDay(1))
  const [slot, setSlot] = useState(SLOTS[0])
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState('')

  useEffect(() => {
    if (services.length > 0) setService(services.find(item => item?.name?.toLowerCase() === service.toLowerCase())?.name ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      const res = await fetch(API + '/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: name.trim(), service, day, slot }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        const first = body?.errors ? (Object.values(body.errors) as any[])?.[0]?.[0] : null
        throw new Error(first ?? body?.message ?? 'The booking was not saved.')
      }
      setDone(service + ', ' + day + ' at ' + slot + '. See you, ' + name.trim().split(' ')[0] + '.')
      onEvent('booking_saved', { service, day, slot, name: name.trim() })
    } catch (reason) {
      setProblem(reason instanceof Error ? reason.message : 'The booking was not saved.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <ScreenFrame title="Booked" Icon={CalendarDays} onClose={onClose}>
        <p className="a2-done">{done}</p>
      </ScreenFrame>
    )
  }

  return (
    <ScreenFrame title="Book a service" Icon={CalendarDays} onClose={onClose}>
      {error && <p role="alert" className="a2-err">{error} <button type="button" className="a2-link" onClick={retry}>Try again</button></p>}
      <form onSubmit={submit} className="a2-form">
        <label className="a2-field">
          <span>Service</span>
          <select required value={service} onChange={e => setService(e.target.value)} disabled={loading}>
            <option value="">{loading ? 'Loading...' : 'Choose one'}</option>
            {services.map(item => <option key={item.id} value={item.name}>{item.name} ({idr(item.price_idr)})</option>)}
          </select>
        </label>
        <div className="a2-two">
          <label className="a2-field">
            <span>Day</span>
            <input type="date" required value={day} min={isoDay(0)} onChange={e => setDay(e.target.value)} />
          </label>
          <label className="a2-field">
            <span>Time</span>
            <select value={slot} onChange={e => setSlot(e.target.value)}>
              {SLOTS.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
        <label className="a2-field">
          <span>Your name</span>
          <input required maxLength={80} value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
        </label>
        {problem && <p role="alert" className="a2-err">{problem}</p>}
        <button type="submit" className="a2-primary" disabled={busy || !service || !name.trim()}>{busy ? 'Saving...' : 'Book it'}</button>
      </form>
    </ScreenFrame>
  )
}
