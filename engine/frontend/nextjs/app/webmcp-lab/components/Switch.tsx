'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — Switch
// Source: @arkzen:components (webmcp-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-02T05:42:13.015Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'
import type { Ask, LogItem, Patch, Room } from './types'

export const Switch = ({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={'wm-switch' + (on ? ' on' : '')} onClick={() => onChange(!on)}>
    <span className="wm-knob" />
  </button>
)

/*
 * WebMCP registration. Everything is inside this hook on purpose: generated hooks cannot import
 * constants or helpers from this block. The page works exactly the same when no WebMCP API exists.
 * Reading and lighting tools run at once. unlock_door never runs until a person confirms on the page.
 */
