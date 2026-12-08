// ============================================================
// ARKZEN GENERATED SHARED CONSTANTS — a2ui-lab
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:14:05.657Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'


export const API = '/api/a2ui-lab'

export const SLOTS = ['09:00', '11:00', '14:00', '16:00']

export const STEPS = [
  { key: 'waiting', label: 'In the queue' },
  { key: 'in_progress', label: 'On the stand' },
  { key: 'ready', label: 'Ready' },
  { key: 'picked_up', label: 'Picked up' },
]

export const SCREENS = [
  { key: 'booking_form', label: 'Booking form', hint: 'Service, day, time and name', Icon: CalendarDays },
  { key: 'price_list', label: 'Price list', hint: 'Services, prices, durations', Icon: Receipt },
  { key: 'repair_status', label: 'Repair status', hint: 'Look up a ticket by code', Icon: Search },
]

export const STARTERS = ['Book a service', 'How much is a tune-up?', 'Is my bike ready?']
