'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — PairPhone
// Source: @arkzen:components (pluffy-showcase)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:04:42.380Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Building2, ChevronDown, CircleCheck, CodeXml, Copy, Download, Home, Laptop, ListTree, Mic, Moon, MoreHorizontal, Plus, Puzzle, Search, Send, Settings, Smartphone, Terminal, Upload } from 'lucide-react'
import { Mark } from './Mark'

export const PairPhone = () => (
  <div className="pf-phone" aria-hidden="true">
    <div className="pf-ph-scr">
      <i className="pf-ph-cam" />
      <div className="pf-ph-s pf-ph-c">
        <div className="pf-ph-mark"><Mark /></div>
        <div className="pf-ph-brand">PLUFFY STUDIO</div>
        <h4>Your studio, wherever you are.</h4>
        <p>Connect your laptop to bring your projects along.</p>
        <div className="pf-ph-horizon" aria-hidden="true"><i /><i /><i /></div>
        <div className="pf-ph-group">
          <b>1&nbsp; Start the bridge</b>
          <p>In a terminal opened in the Pluffy folder.</p>
          <div className="pf-ph-in">node mizumi.js bridge</div>
        </div>
        <div className="pf-ph-group pf-ph-pair-group">
          <b>2&nbsp; Pair this phone</b>
          <p>Enter the address and one-time PIN printed by the bridge.</p>
          <div className="pf-ph-lab">Laptop address</div>
          <div className="pf-ph-in pf-ph-addr-f"><span className="pf-ph-addr" data-t="192.168.1.37:7471" data-ph="192.168.1.20:7471" /></div>
          <div className="pf-ph-probe pf-hid"><CircleCheck />Found your laptop</div>
          <div className="pf-ph-lab">Pairing PIN</div>
          <div className="pf-ph-in pf-ph-pin-f"><span className="pf-ph-pinv" data-t="482915" data-ph="000 000" /></div>
          <p className="pf-ph-hint">One-time PIN. Expires after 10 minutes.</p>
        </div>
        <div className="pf-ph-btn">Pair with laptop</div>
      </div>
      <div className="pf-ph-s pf-ph-home pf-hid">
        <div className="pf-ph-home-top"><span>Seol-ah Hana</span><span className="pf-ph-edit">Edit off <ChevronDown /></span></div>
        <div className="pf-ph-face"><i /><i /></div>
        <h4>Good evening, Master Mizumi</h4>
        <p>Describe an app and I will write the tatemono. I only touch tatemonos/ and ask before every change.</p>
        <div className="pf-ph-ideas">
          <span>Make me a clinic booking app</span>
          <span>List my tatemonos</span>
          <span>Check my newest tatemono</span>
        </div>
        <div className="pf-ph-composer"><span>Talk to Hana</span><span className="pf-ph-send"><Send /></span></div>
        <div className="pf-ph-tab"><div className="on"><Home />Home</div><div><Building2 />Tatemonos</div><div><ListTree />Commands</div><div><Terminal />Terminal</div><div><MoreHorizontal />More</div></div>
      </div>
      <i className="pf-tap" />
    </div>
  </div>
)
