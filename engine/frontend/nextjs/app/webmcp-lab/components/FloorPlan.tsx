'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — FloorPlan
// Source: @arkzen:components (webmcp-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:15:16.331Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'
import type { Ask, LogItem, Patch, Room } from './types'

export const FloorPlan = ({ rooms, selected, onSelect }: { rooms: Room[]; selected: number | null; onSelect: (id: number) => void }) => (
  <svg className="wm-plan" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Floor plan. Choose a room.">
    {rooms.map(r => {
      const on = r.id === selected
      return (
        <g key={r.id} role="button" tabIndex={0} aria-pressed={on} aria-label={r.name + ', lights ' + (r.lights_on ? 'on' : 'off') + ', door ' + (r.locked ? 'locked' : 'unlocked')}
          className={'wm-room' + (on ? ' sel' : '') + (r.lights_on ? ' lit' : '')}
          onClick={() => onSelect(r.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(r.id) } }}>
          <rect x={r.px} y={r.py} width={r.pw} height={r.ph} rx="1.5" />
          <text x={r.px + 2.5} y={r.py + 6} className="wm-room-name">{r.name.split(' ')[0]}</text>
          <text x={r.px + 2.5} y={r.py + 11} className="wm-room-temp">{r.temp_c} C</text>
          <circle cx={r.px + r.pw - 4} cy={r.py + 4.5} r="2.2" className={r.locked ? 'wm-pin locked' : 'wm-pin'} />
        </g>
      )
    })}
  </svg>
)
