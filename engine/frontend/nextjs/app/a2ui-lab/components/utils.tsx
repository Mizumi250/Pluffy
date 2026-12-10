// ============================================================
// ARKZEN GENERATED UTILITIES — a2ui-lab
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:28.681Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'

import { STEPS } from './constants'

export const idr = (value: number) => 'Rp ' + (value ?? 0).toLocaleString('id-ID')

export const listOf = (body: any): any[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])

export const isoDay = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const p = (n: number) => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}

export const stepLabel = (key: string) => STEPS.find(step => step.key === key)?.label ?? key
