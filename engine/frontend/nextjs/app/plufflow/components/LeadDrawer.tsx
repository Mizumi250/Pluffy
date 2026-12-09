'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — LeadDrawer
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:23:10.640Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Filter, Globe as GlobeIcon, LogOut, Mail, MapPin, Maximize, Minus, Moon, Plus, Plus as PlusIcon, Radar, Search, Send, Star, Sun, Upload, Zap } from 'lucide-react'
import { STATUS } from './constants'
import { fill, firstEmail } from './utils'

export const LeadDrawer = ({ lead, settings, onClose, onSave, onDelete }: any) => {
  const [form, setForm] = useState<any>(lead)
  const [message, setMessage] = useState(fill(settings.template, lead.name, settings))
  const [sure, setSure] = useState(false)
  const set = (key: string) => (e: any) => setForm({ ...form, [key]: e.target.value })
  return (
    <aside className="pf-drawer" aria-label={lead.name}>
      <button className="pf-btn" style={{ justifySelf: 'end' }} onClick={onClose}>Close</button>
      <h2 className="pf-mono" style={{ fontSize: 20 }}>{lead.name}</h2>
      <p>{lead.address || 'No address listed'}</p>
      <a href={'https://www.google.com/search?q=' + encodeURIComponent(`${lead.name} ${lead.address ?? ''}`)} target="_blank" rel="noreferrer">Check the web for this business</a>
      {['website', 'email', 'phone'].map((k) => (
        <label key={k}>{k[0].toUpperCase() + k.slice(1)}<input className="pf-input" value={form[k] ?? ''} onChange={set(k)} /></label>
      ))}
      <label>Status<select className="pf-input" value={form.status} onChange={set('status')}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Follow up on<input type="date" className="pf-input" value={form.follow_up ?? ''} onChange={set('follow_up')} /></label>
      <label>Notes<textarea className="pf-input" rows={3} value={form.notes ?? ''} onChange={set('notes')} /></label>
      <button className="pf-btn primary" onClick={() => onSave({ status: form.status, follow_up: form.follow_up || null, notes: form.notes || null, website: form.website || null, email: form.email || null, phone: form.phone || null })}>Save changes</button>
      {form.status !== 'skip' && (
        <>
          <label>Message draft<textarea className="pf-input" rows={8} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
          <div className="pf-row">
            <button className="pf-btn" onClick={() => navigator.clipboard?.writeText(message)}>Copy message</button>
            {firstEmail(form.email) && <a className="pf-btn" href={`mailto:${firstEmail(form.email)}?subject=${encodeURIComponent('A website for ' + lead.name)}&body=${encodeURIComponent(message)}`}>Open in mail</a>}
          </div>
        </>
      )}
      <button className="pf-btn" style={{ color: '#b3261e' }} onClick={() => (sure ? onDelete() : setSure(true))}>{sure ? 'Press again to delete' : 'Delete lead'}</button>
    </aside>
  )
}
