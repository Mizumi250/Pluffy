// ============================================================
// ARKZEN GENERATED TYPES — webmcp-lab
// Source: @arkzen:components (webmcp-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T06:52:38.146Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'

export type Room = {
  id: number; name: string; floor: number; px: number; py: number; pw: number; ph: number
  lights_on: boolean; brightness: number; temp_c: number; locked: boolean
}

export type Patch = Partial<Pick<Room, 'lights_on' | 'brightness' | 'temp_c' | 'locked'>>

export type LogItem = { id: number; at: string; who: 'You' | 'Agent'; text: string }

export type Ask = { room: string; what: string }
