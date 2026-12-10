'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — ScreenFrame
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:28.700Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'

export const ScreenFrame = ({ title, Icon, onClose, children }: { title: string; Icon: React.ComponentType<any>; onClose: () => void; children: React.ReactNode }) => (
  <section className="a2-stub a2-in" aria-label={title}>
    <header className="a2-stub-head">
      <span className="a2-stub-title"><Icon size={18} aria-hidden="true" />{title}</span>
      <span className="a2-drawn">drawn by the assistant</span>
      <button type="button" className="a2-x" aria-label={'Close ' + title} onClick={onClose}><X size={16} aria-hidden="true" /></button>
    </header>
    <div className="a2-stub-body">{children}</div>
  </section>
)
