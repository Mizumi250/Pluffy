'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — HomeView
// Source: @arkzen:components (pluffy-showcase)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:51.369Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Building2, ChevronDown, CircleCheck, CodeXml, Copy, Download, Home, Laptop, ListChecks, ListTree, Mic, Moon, Music2, Plus, Puzzle, RefreshCw, Search, Send, Settings, Smartphone, Terminal, Upload } from 'lucide-react'

export const HomeView = () => (
  <div className="pf-v pf-v-home">
    <div className="pf-home-chat">
      <div className="pf-home-chat-head"><span>Seol-ah Hana</span><span className="pf-home-online"><i />Online</span></div>
      <div className="pf-home-thread">
        <strong>Hi, I'm Hana.</strong>
        Tell me what you want to make, or ask me to help with Pluffy Studio.
        <span className="pf-home-idea">Build a web app from an idea</span>
        <span className="pf-home-idea">Help me find a Tatemono</span>
      </div>
      <div className="pf-w-prompt">
        <Mic className="pf-home-mic" />
        <div className="pf-composer-text"><span className="pf-typed" data-ph="Ask Hana or describe an app..." /></div>
        <span className="pf-w-write"><Send /></span>
      </div>
    </div>
    <div className="pf-home-stage">
      <div className="pf-hana-status"><i /><span>Double-click to talk</span></div>
      <div className="pf-hana-face" aria-hidden="true"><i /><i /></div>
    </div>
    <div className="pf-music"><Music2 /><span>Music player</span><span className="pf-muted">Search or paste a link</span><Search /></div>
  </div>
)
