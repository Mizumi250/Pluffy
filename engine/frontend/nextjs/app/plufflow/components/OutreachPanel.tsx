'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — OutreachPanel
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:57.123Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Ban, Bell, FolderOpen, Home, Mail, Search, Send, Star } from 'lucide-react'

export const OutreachPanel = ({ settings, setSettings, eligible, left, running, progress, onSend, onStop }: any) => {
  const set = (k: string, num = false) => (e: any) => setSettings({ ...settings, [k]: num ? Number(e.target.value) : e.target.value })
  const queue = eligible.slice(0, left)
  return (
    <section className="pf-panel" aria-label="Email automation">
      <h2 className="pf-mono">Email automation</h2>
      <p>{eligible.length} businesses have an email, no website listed and are not contacted yet. {left} sends left today.</p>
      <div className="pf-row">
        <label>Daily limit<input className="pf-input" type="number" min={1} max={200} value={settings.cap} onChange={set('cap', true)} /></label>
        <label>Seconds between emails<input className="pf-input" type="number" min={5} max={300} value={settings.delay} onChange={set('delay', true)} /></label>
        <label>Follow up after (days)<input className="pf-input" type="number" min={1} max={30} value={settings.days} onChange={set('days', true)} /></label>
      </div>
      <div className="pf-row">
        <label>Your name<input className="pf-input" value={settings.sender} onChange={set('sender')} /></label>
        <label>Your contact (phone or page)<input className="pf-input" value={settings.contact} onChange={set('contact')} /></label>
      </div>
      <label>Message. Use {'{name}'}, {'{sender}'}, {'{contact}'}<textarea className="pf-input" rows={9} value={settings.template} onChange={set('template')} /></label>
      <p style={{ color: '#66666f' }}>Every email gets this line added: "If you do not want to hear from me, reply 'no' and I will not message you again." When someone replies no, set them to Do not contact.</p>
      <div className="pf-row">
        {!running && <button className="pf-btn primary" disabled={queue.length === 0 || !settings.contact} onClick={() => onSend(queue)}>Send {queue.length} emails</button>}
        {running && <button className="pf-btn" onClick={onStop}>Stop after this one</button>}
        {!settings.contact && <span>Add your contact first.</span>}
        {progress && <span role="status">{progress}</span>}
      </div>
      {queue.length > 0 && !running && <p style={{ color: '#66666f' }}>Next up: {queue.slice(0, 5).map((l: any) => l.name).join(', ')}{queue.length > 5 ? ` and ${queue.length - 5} more` : ''}. Keep this tab open while it sends.</p>}
    </section>
  )
}
