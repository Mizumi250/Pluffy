// ============================================================
// ARKZEN GENERATED SHARED CONSTANTS — webmcp-lab
// Source: @arkzen:components (webmcp-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:31:10.107Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'
import type { Ask, LogItem, Patch, Room } from './types'


export const TOOL_GUIDE: { name: string; kind: string; test: string }[] = [
  { name: 'list_rooms', kind: 'Read only', test: 'Run with {}. Expect 6 rooms with the same values you see on the plan.' },
  { name: 'set_lights', kind: 'Runs at once', test: 'Run with {"room":"Baikal Lab","on":true,"brightness":90}. The room lights up on the plan and the log says Agent.' },
  { name: 'set_temperature', kind: 'Runs at once', test: 'Run with {"room":"Hanami Meeting Room","celsius":21}. The dial and the plan label change to 21.' },
  { name: 'lock_door', kind: 'Runs at once', test: 'Run with {"room":"Brandenburg Hall"}. The pin turns solid and the log notes it.' },
  { name: 'unlock_door', kind: 'Needs a human', test: 'Run with {"room":"Baikal Lab"}. A dialog opens on the page. Press Keep locked, then the tool reports failure. Run it again and press Unlock, then it succeeds.' },
]
