'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — Dial
// Source: @arkzen:components (webmcp-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T06:52:38.161Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'
import type { Ask, LogItem, Patch, Room } from './types'

export const Dial = ({ value, onChange }: { value: number; onChange: (next: number) => void }) => {
  const pct = (value - 16) / 14
  const r = 44
  const c = 2 * Math.PI * r * 0.75
  return (
    <div className="wm-dial">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="wm-dial-track" strokeDasharray={c + ' 999'} transform="rotate(135 60 60)" />
        <circle cx="60" cy="60" r={r} className="wm-dial-fill" strokeDasharray={c * pct + ' 999'} transform="rotate(135 60 60)" />
      </svg>
      <div className="wm-dial-mid">
        <button type="button" className="wm-round" aria-label="Cooler" disabled={value <= 16} onClick={() => onChange(value - 1)}><Minus size={16} aria-hidden="true" /></button>
        <span className="wm-dial-num" aria-live="polite">{value}<small>C</small></span>
        <button type="button" className="wm-round" aria-label="Warmer" disabled={value >= 30} onClick={() => onChange(value + 1)}><Plus size={16} aria-hidden="true" /></button>
      </div>
    </div>
  )
}
