'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — OutreachPanel
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:04:35.695Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Filter, Globe as GlobeIcon, LogOut, Mail, MapPin, Maximize, Minus, Moon, Plus, Plus as PlusIcon, Radar, Search, Send, Star, Sun, Upload, Zap } from 'lucide-react'

export const OutreachPanel = ({ settings, setSettings, queue, left, running, progress, onSend, onStop }: any) => {
  const set = (k: string, num = false) => (e: any) => setSettings({ ...settings, [k]: num ? Number(e.target.value) : e.target.value })
  const batch = queue.slice(0, left)
  const follows = batch.filter((q: any) => q.kind === 'follow').length
  return (
    <div className="pf-stack" style={{ marginTop: 0 }}>
      <p>{batch.length} emails ready for today: {batch.length - follows} first emails and {follows} follow-ups.</p>
      <div className="pf-row">
        <label style={{ flex: 1 }}>Daily limit<input className="pf-input" type="number" min={1} max={200} value={settings.cap} onChange={set('cap', true)} /></label>
        <label style={{ flex: 1 }}>Seconds apart<input className="pf-input" type="number" min={5} max={300} value={settings.delay} onChange={set('delay', true)} /></label>
        <label style={{ flex: 1 }}>Follow up (days)<input className="pf-input" type="number" min={1} max={30} value={settings.days} onChange={set('days', true)} /></label>
      </div>
      <label>Your name<input className="pf-input" value={settings.sender} onChange={set('sender')} /></label>
      <label>Your contact (phone or page)<input className="pf-input" value={settings.contact} onChange={set('contact')} /></label>
      <label>First email. Use {'{name}'}, {'{sender}'}, {'{contact}'}, {'{cv}'}<textarea className="pf-input" rows={8} value={settings.template} onChange={set('template')} /></label>
      <label>Follow-up email<textarea className="pf-input" rows={6} value={settings.followup} onChange={set('followup')} /></label>
      <p className="pf-sub">Every email gets this line added: "If you do not want to hear from me, reply 'no' and I will not message you again." When someone replies no, set them to Do not contact.</p>
      <div className="pf-row">
        {!running && <button className="pf-yellow" disabled={batch.length === 0 || !settings.contact} onClick={() => onSend(batch)}><Send size={16} aria-hidden />Send {batch.length} emails</button>}
        {running && <button className="pf-btn" onClick={onStop}>Stop after this one</button>}
        {!settings.contact && <span>Add your contact first.</span>}
      </div>
      {progress && <p role="status">{progress}</p>}
      {batch.length > 0 && !running && <p className="pf-sub">Next up: {batch.slice(0, 4).map((q: any) => q.l.name).join(', ')}{batch.length > 4 ? ` and ${batch.length - 4} more` : ''}. Keep this tab open while it sends.</p>}
    </div>
  )
}
