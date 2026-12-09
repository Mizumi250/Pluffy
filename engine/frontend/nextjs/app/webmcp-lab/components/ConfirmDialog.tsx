'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — ConfirmDialog
// Source: @arkzen:components (webmcp-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:23:26.074Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'
import type { Ask, LogItem, Patch, Room } from './types'

export const ConfirmDialog = ({ ask, onAnswer }: { ask: Ask; onAnswer: (ok: boolean) => void }) => {
  const decline = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    decline.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onAnswer(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="wm-scrim" role="presentation">
      <div className="wm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="wm-confirm-title" aria-describedby="wm-confirm-body">
        <h2 id="wm-confirm-title">Your browser assistant wants to unlock a door</h2>
        <p id="wm-confirm-body" className="wm-sub">Nothing happens unless you press Unlock. This request expires in 60 seconds.</p>
        <dl className="wm-facts">
          <div><dt>Room</dt><dd>{ask.room}</dd></div>
          <div><dt>Action</dt><dd>{ask.what}</dd></div>
        </dl>
        <div className="wm-actions">
          <button ref={decline} type="button" className="wm-ghost" onClick={() => onAnswer(false)}>Keep locked</button>
          <button type="button" className="wm-primary" onClick={() => onAnswer(true)}>Unlock</button>
        </div>
      </div>
    </div>
  )
}
