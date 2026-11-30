// ============================================================
// ARKZEN GENERATED TYPES — a2ui-lab
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-30T04:21:24.133Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'

export type Props = Record<string, string>

export type Plan = { say: string; component: string; props: Props; suggestions: string[]; source?: string }

export type Detail = Record<string, string>

export type EventFn = (type: string, detail: Detail) => void

export type Service = { id: number; name: string; price_idr: number; minutes: number; note: string | null }

export type Ticket = { code: string; customer: string; bike: string; status: string; note: string | null; ready_by: string | null }

export type Message = { id: number; role: 'user' | 'assistant'; text: string; component?: string; props?: Props; suggestions?: string[]; closed?: boolean }
