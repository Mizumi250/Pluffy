'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — Frame
// Source: @arkzen:components (pluffy-showcase)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:51.366Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Building2, ChevronDown, CircleCheck, CodeXml, Copy, Download, Home, Laptop, ListChecks, ListTree, Mic, Moon, Music2, Plus, Puzzle, RefreshCw, Search, Send, Settings, Smartphone, Terminal, Upload } from 'lucide-react'
import { Mark } from './Mark'

export const Frame = ({ children, dock, modal, active = 'home' }: { children: React.ReactNode; dock?: React.ReactNode; modal?: React.ReactNode; active?: string }) => (
  <div className="pf-win" aria-hidden="true">
    <div className="pf-w-title">
      <i style={{ background: '#ff5f57' }} /><i style={{ background: '#febc2e' }} /><i style={{ background: '#28c840' }} />
      <div className="pf-w-brand"><Mark />Pluffy Studio</div>
      <div className="pf-w-ta"><span className="pf-w-g"><CodeXml />VS Code</span><span className="pf-w-g"><Terminal />CMD</span><span className="pf-w-g pf-w-theme"><Moon /></span></div>
    </div>
    <div className="pf-w-nav" aria-hidden="true">
      <button title="Mizumi JS menu"><ListTree /></button>
      <button className={'pf-side-new' + (active === 'new' ? ' on' : '')} title="Tatemonos"><Building2 /></button>
      <button title="New tatemono"><Plus /></button>
      <button className={'pf-nav-home' + (active === 'home' ? ' on' : '')} title="Home"><Home /></button>
      <button title="Phone"><Smartphone /></button>
      <button title="Extensions"><Puzzle /></button>
      <button title="Engine"><Settings /></button>
      <button title="Terminal"><Terminal /></button>
    </div>
    <div className="pf-w-sheet">{children}</div>
    {active !== 'home' && <div className="pf-hana-float" aria-hidden="true"><i /><i /></div>}
    {dock}
    {modal}
    <svg className="pf-cursor" viewBox="0 0 24 24"><path d="M4 2 L4 19 L8.6 14.8 L11.6 21.6 L14.4 20.4 L11.5 13.8 L18 13.6 Z" fill="#212121" stroke="#fbfbfd" strokeWidth="1.5" strokeLinejoin="round" /></svg>
  </div>
)
