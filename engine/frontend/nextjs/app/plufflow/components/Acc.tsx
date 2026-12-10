'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — Acc
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:50.147Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Filter, Globe as GlobeIcon, LogOut, Mail, MapPin, Maximize, Minus, Moon, Plus, Plus as PlusIcon, Radar, Search, Send, Star, Sun, Upload, Zap } from 'lucide-react'

export const Acc = ({ id, open, setOpen, icon: Icon, color, title, sub, children }: any) => (
  <section className="pf-card0">
    <button className="pf-acc" aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>
      <span className="pf-sw" style={{ background: color }}><Icon size={18} aria-hidden /></span>
      <span style={{ flex: 1 }}><strong style={{ display: 'block' }}>{title}</strong><span className="pf-sub">{sub}</span></span>
      {open === id ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
    </button>
    {open === id && <div className="pf-stack">{children}</div>}
  </section>
)
