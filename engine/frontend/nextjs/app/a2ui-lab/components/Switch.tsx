'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — Switch
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:33:52.083Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'

export const Switch = ({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={'a2-switch' + (on ? ' on' : '')} onClick={() => onChange(!on)}>
    <span className="a2-knob" />
  </button>
)
