'use client'
// ============================================================
// ARKZEN GENERATED HOOKS — a2ui-lab
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:04:43.823Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'

export const useServices = () => {
  const API = '/api/a2ui-lab'
  const listOf = (body: any): any[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fetch(API + '/services', { headers: { Accept: 'application/json' } })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('The price list did not load.'))))
      .then(body => { if (alive) setServices(listOf(body)) })
      .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'The price list did not load.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [tick])
  return { services, loading, error, retry: () => setTick(value => value + 1) }
}

export const useTickets = () => {
  const API = '/api/a2ui-lab'
  const listOf = (body: any): any[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    fetch(API + '/tickets?per_page=50', { headers: { Accept: 'application/json' } })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('The bench list did not load.'))))
      .then(body => { if (alive) setTickets(listOf(body)) })
      .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'The bench list did not load.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])
  return { tickets, loading, error }
}
