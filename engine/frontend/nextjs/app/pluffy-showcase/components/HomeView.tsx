'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — HomeView
// Source: @arkzen:components (pluffy-showcase)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:35:02.308Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Building2, ChevronDown, CircleCheck, CodeXml, Copy, Download, Home, Laptop, ListTree, Mic, Moon, MoreHorizontal, Plus, Puzzle, Search, Send, Settings, Smartphone, Terminal, Upload } from 'lucide-react'

export const HomeView = () => (
  <div className="pf-v pf-v-home">
    <div className="pf-home-chat">
      <div className="pf-home-chat-head"><span>Seol-ah Hana</span><span className="pf-home-online"><i />Offline</span></div>
      <div className="pf-home-thread">
        <strong>What shall we make?</strong>
        <span className="pf-home-idea">Make me a clinic booking app</span>
        <span className="pf-home-idea">List my tatemonos</span>
        <span className="pf-home-idea">Check my newest tatemono</span>
      </div>
      <div className="pf-w-prompt">
        <Mic className="pf-home-mic" />
        <div className="pf-composer-text"><span className="pf-typed" data-ph="Ask, describe an app, or type / for a command" /></div>
        <span className="pf-w-write"><Send /></span>
      </div>
    </div>
    <div className="pf-home-stage">
      <div className="pf-hana-status"><i /><span>Double-click to talk</span></div>
      <div className="pf-hana-face" aria-hidden="true"><i /><i /></div>
    </div>
    <div className="pf-music"><audio controls aria-label="Hana music player" /><Search /></div>
  </div>
)
