/* @arkzen:meta
name: plufflow
version: 1.0.0
description: Private lead finder and follow-up list for one person
auth: true
auth_seed:
  users:
    - name: Mizumi
      email: mizumi@plufflow.local
      password: change-me-before-first-run
      role: admin
*/

/* @arkzen:meta:web
title: Plufflow
label: Plufflow
description: Find local businesses without a website and follow up.
favicon: https://api.iconify.design/lucide/waypoints.svg
*/

/* @arkzen:database:leads
table: leads
timestamps: true
columns:
  id: { type: integer, primary: true, autoIncrement: true }
  osm_id: { type: string, length: 60, unique: true }
  name: { type: string, length: 255 }
  category: { type: string, length: 80 }
  address: { type: string, length: 255, nullable: true }
  phone: { type: string, length: 80, nullable: true }
  email: { type: string, length: 160, nullable: true }
  website: { type: string, length: 255, nullable: true }
  status: { type: string, length: 20, default: new }
  starred: { type: boolean, default: false }
  follow_up: { type: string, length: 10, nullable: true }
  notes: { type: text, nullable: true }
*/

/* @arkzen:database:mail_logs
table: mail_logs
timestamps: true
columns:
  id: { type: integer, primary: true, autoIncrement: true }
  user_id: { type: integer, nullable: true }
  to_email: { type: string, length: 160 }
  subject: { type: string, length: 255 }
  mail_class: { type: string, length: 160 }
  status: { type: string, length: 20, default: sent }
  error: { type: text, nullable: true }
*/

/* @arkzen:api:leads
model: Lead
controller: LeadController
prefix: /api/plufflow/leads
middleware: [auth, role:admin]
resource: false
endpoints:
  index:
    method: GET
    route: /
    description: List saved leads
    response: { type: array }
  store:
    method: POST
    route: /
    description: Save a lead
    validation:
      osm_id: required|string|max:60
      name: required|string|max:255
      category: required|string|max:80
      address: nullable|string|max:255
      phone: nullable|string|max:80
      email: nullable|string|max:160
      website: nullable|string|max:255
    response: { type: single }
  update:
    method: PUT
    route: /{id}
    description: Update a lead
    validation:
      status: sometimes|in:new,contacted,replied,client,skip
      starred: sometimes|boolean
      follow_up: nullable|string|max:10
      notes: nullable|string
      phone: nullable|string|max:80
      email: nullable|string|max:160
      website: nullable|string|max:255
    response: { type: single }
  destroy:
    method: DELETE
    route: /{id}
    description: Delete a lead
    response: { type: message, value: Lead deleted }
*/

/* @arkzen:api:mail_logs
model: MailLog
controller: MailLogController
prefix: /api/plufflow/mail
middleware: [auth, role:admin]
endpoints:
  index:
    method: GET
    route: /logs
    description: Sent email log
    response: { type: array }
  store:
    method: POST
    route: /send
    description: Send one outreach email
    type: mail_send
    validation:
      mail: required|string
      to: required|email
      data: array
    response: { type: single }
*/

/* @arkzen:mail:outreach
subject: "A website for your business"
data:
  name: string
  message: string
*/

/* @arkzen:web:style */
@import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=Space+Mono&display=swap');
.pf { font-family: Figtree, sans-serif; color: #1c1c21; background: #fdfdfe; min-height: 100vh; font-size: 15px; }
.pf-shell { display: grid; grid-template-columns: 240px 1fr; min-height: 100vh; }
.pf-side { border-right: 1px solid #ececef; padding: 22px 16px; display: flex; flex-direction: column; gap: 4px; }
.pf-main { min-width: 0; }
.pf-top { display: flex; align-items: center; gap: 12px; padding: 16px 32px; border-bottom: 1px solid #ececef; }
.pf-body { padding: 24px 32px 48px; }
.pf-nav { display: flex; width: 100%; gap: 10px; align-items: center; min-height: 40px; padding: 0 12px; border: 0; border-radius: 10px; background: none; font: inherit; text-align: left; cursor: pointer; color: inherit; }
.pf-nav[aria-current="true"] { background: #f3f3f9; font-weight: 600; }
.pf-badge { margin-left: auto; min-width: 22px; padding: 1px 7px; border-radius: 11px; background: #e5384c; color: #fff; font-size: 13px; text-align: center; }
.pf-input { width: 100%; min-height: 40px; padding: 8px 12px; border: 1px solid #e4e4e9; border-radius: 10px; font: inherit; background: #fdfdfe; color: inherit; }
.pf-btn { min-height: 40px; padding: 0 16px; border: 1px solid #e4e4e9; border-radius: 20px; background: #fdfdfe; font: inherit; cursor: pointer; text-decoration: none; color: inherit; display: inline-flex; align-items: center; gap: 8px; }
.pf-btn.primary { background: #1c1c21; color: #fdfdfe; border-color: #1c1c21; }
.pf-btn:disabled { opacity: .5; cursor: not-allowed; }
.pf-chip { min-height: 36px; padding: 0 14px; border: 1px solid #e4e4e9; border-radius: 18px; background: #fdfdfe; font: inherit; cursor: pointer; color: inherit; }
.pf-chip[aria-pressed="true"] { background: #1c1c21; color: #fdfdfe; border-color: #1c1c21; }
.pf-kbd { padding: 2px 8px; border-radius: 6px; background: #f1f1f5; font-size: 13px; color: #66666f; }
.pf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(236px, 1fr)); gap: 22px; }
.pf-mono { font-family: 'Space Mono', monospace; font-size: 16px; }
.pf-folder { position: relative; margin-top: 14px; padding: 22px 18px 16px; border: 0; border-radius: 0 14px 14px 14px; text-align: left; cursor: pointer; color: inherit; background: var(--tint); }
.pf-folder::before { content: ''; position: absolute; left: 0; top: -13px; width: 45%; height: 14px; background: var(--tint); border-radius: 14px 22px 0 0; }
.pf-folder[aria-pressed="true"] { outline: 2px solid #1c1c21; }
.pf-card { border: 1px solid #ececef; border-radius: 18px; overflow: hidden; background: #fdfdfe; box-shadow: 0 6px 18px rgba(30,30,60,.06); }
.pf-cover { height: 72px; background: var(--tint); position: relative; }
.pf-cover::after { content: ''; position: absolute; left: 0; bottom: 0; width: 62%; height: 18px; background: #fdfdfe; border-radius: 0 18px 0 0; }
.pf-panel { border: 1px solid #ececef; border-radius: 18px; padding: 20px; display: grid; gap: 12px; margin-bottom: 24px; }
.pf-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.pf-drawer { position: fixed; top: 0; right: 0; bottom: 0; width: min(420px, 100%); overflow-y: auto; background: #fdfdfe; border-left: 1px solid #e4e4e9; padding: 24px; z-index: 20; display: grid; gap: 12px; align-content: start; }
.pf-table { width: 100%; border-collapse: collapse; }
.pf-table td, .pf-table th { text-align: left; padding: 10px 8px; border-bottom: 1px solid #ececef; }
.pf :focus-visible { outline: 2px solid #4a4ad0; outline-offset: 2px; }
@media (max-width: 720px) { .pf-shell { grid-template-columns: 1fr; } .pf-side { border-right: 0; border-bottom: 1px solid #ececef; } .pf-top, .pf-body { padding-left: 16px; padding-right: 16px; } }
/* @arkzen:web:style:end */

/* @arkzen:web:components:shared */
'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Search, Bell, Star, Home, Mail, Ban, Send, FolderOpen } from 'lucide-react'
import { arkzenFetch, useAuthStore, setActiveTatemono } from '@/arkzen/core/stores/authStore'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'

setActiveTatemono('plufflow')

export const API = '/api/plufflow/leads'
export const MAIL = '/api/plufflow/mail'
export const STATUS: Record<string, string> = { new: 'To contact', contacted: 'Contacted', replied: 'Replied', client: 'Client', skip: 'Do not contact' }
export const KINDS: Record<string, string> = {
  cafe: '["amenity"="cafe"]', restaurant: '["amenity"~"^(restaurant|fast_food)$"]', bakery: '["shop"="bakery"]',
  salon: '["shop"~"^(hairdresser|beauty)$"]', shop: '["shop"]', clinic: '["amenity"~"^(clinic|dentist)$"]',
  hotel: '["tourism"~"^(hotel|guest_house|hostel)$"]', gym: '["leisure"="fitness_centre"]', repair: '["shop"~"^(car_repair|electronics|mobile_phone)$"]',
}
const TINTS = ['#ececfa', '#e3f1fa', '#f9ead9', '#e4f2e7', '#fae6ec', '#f3ecd9']
export const tint = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]
export const DAY = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA')
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const firstEmail = (v?: string | null) => (v ?? '').split(/[;,]/)[0].trim().toLowerCase()
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
export const ago = (iso?: string) => {
  const d = Math.floor((Date.now() - new Date(iso ?? Date.now()).getTime()) / 864e5)
  return d <= 0 ? 'Today' : d === 1 ? '1 day ago' : `${d} days ago`
}

export const DEFAULTS = { cap: 30, delay: 20, days: 5, sender: 'Mizumi', contact: '',
  template: 'Hello {name},\n\nI am {sender}, a web developer. I could not find a website for your business, so I may have missed it. If you do not have one, I can build a simple page with your menu or services, hours and contact details.\n\nWould you like to see a sample?\n\n{sender}\n{contact}' }
export const FOOTER = "\n\nIf you do not want to hear from me, reply 'no' and I will not message you again."
export const fill = (t: string, name: string, s: any) => t.replaceAll('{name}', name).replaceAll('{sender}', s.sender).replaceAll('{contact}', s.contact) + FOOTER
export const loadSettings = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('plufflow.settings') ?? '{}') } } catch { return DEFAULTS } }

export async function send(url: string, method: string, body?: unknown) {
  const res = await arkzenFetch(url, { method, body: body ? JSON.stringify(body) : undefined })
  if (!res.ok) throw new Error(`Request failed (${res.status}). Check that the backend and mail settings are running.`)
  return res.json()
}

export async function findPlaces(area: string, kind: string, km: number, wide: boolean) {
  const geo = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(area))
  if (!geo.ok) throw new Error('Area lookup failed. Wait a minute, then try again.')
  const spot = (await geo.json())[0]
  if (!spot) throw new Error('Area not found. Add the city or country to the name.')
  const useArea = wide && spot.osm_type === 'relation'
  const scope = useArea ? `area(${3600000000 + Number(spot.osm_id)})->.a;` : ''
  const where = useArea ? '(area.a)' : `(around:${km * 1000},${spot.lat},${spot.lon})`
  const query = `[out:json][timeout:90];${scope}nwr${KINDS[kind]}["name"]${where};out center 1000;`
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: query }) })
  if (!res.ok) throw new Error('The map server is busy or the area is too big. Wait a minute or pick a smaller area.')
  const json = await res.json()
  return (json.elements ?? []).map((el: any) => {
    const t = el.tags ?? {}
    return {
      osm_id: `${el.type}/${el.id}`, name: String(t.name).slice(0, 255), category: kind,
      address: [t['addr:housenumber'], t['addr:street'], t['addr:city']].filter(Boolean).join(' ').slice(0, 255) || null,
      phone: (t.phone ?? t['contact:phone'] ?? '').slice(0, 80) || null,
      email: firstEmail(t.email ?? t['contact:email']).slice(0, 160) || null,
      website: (t.website ?? t['contact:website'] ?? t['contact:facebook'] ?? '').slice(0, 255) || null,
    }
  })
}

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
      <label>Status
        <select className="pf-input" value={form.status} onChange={set('status')}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </label>
      <label>Follow up on<input type="date" className="pf-input" value={form.follow_up ?? ''} onChange={set('follow_up')} /></label>
      <label>Notes<textarea className="pf-input" rows={3} value={form.notes ?? ''} onChange={set('notes')} /></label>
      <button className="pf-btn primary" onClick={() => onSave({ status: form.status, follow_up: form.follow_up || null, notes: form.notes || null, website: form.website || null, email: form.email || null, phone: form.phone || null })}>Save changes</button>
      {form.status !== 'skip' && (
        <>
          <label>Message draft<textarea className="pf-input" rows={9} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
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
/* @arkzen:web:components:shared:end */

/* @arkzen:web:page:login */
/* @arkzen:web:page:layout:+guest */

const LoginPage = () => {
  const router = useArkzenRouter()
  const { login, isLoading } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await login(email, password)
      router.push('/plufflow/dashboard')
    } catch (err: any) {
      setError(err?.message ?? 'Sign in failed')
    }
  }
  return (
    <div className="pf" style={{ display: 'grid', placeItems: 'center', padding: 16 }}>
      <form onSubmit={submit} style={{ width: 'min(320px, 100%)', display: 'grid', gap: 12 }}>
        <h1 style={{ fontSize: 28, fontWeight: 600 }}>Plufflow</h1>
        <label>Email<input className="pf-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input className="pf-input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" style={{ color: '#b3261e' }}>{error}</p>}
        <button className="pf-btn primary" style={{ justifyContent: 'center' }} disabled={isLoading}>{isLoading ? 'Signing in' : 'Sign in'}</button>
      </form>
    </div>
  )
}
/* @arkzen:web:page:login:end */

/* @arkzen:web:page:dashboard */
/* @arkzen:web:page:layout:+auth */

const DashboardPage = () => {
  const router = useArkzenRouter()
  const { logout } = useAuthStore()
  const [leads, setLeads] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [view, setView] = useState('all')
  const [search, setSearch] = useState('')
  const [site, setSite] = useState('any')
  const [openId, setOpenId] = useState<number | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [area, setArea] = useState('')
  const [kinds, setKinds] = useState<string[]>(['cafe'])
  const [wide, setWide] = useState(true)
  const [km, setKm] = useState(2)
  const [busy, setBusy] = useState('Loading your leads')
  const [note, setNote] = useState('')
  const [settings, setSettings] = useState<any>(DEFAULTS)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [autoSend, setAutoSend] = useState(false)
  const stop = useRef(false)

  const load = async () => {
    const d = await send(API, 'GET')
    const list = Array.isArray(d) ? d : d?.data ?? []
    setLeads(list)
    const m = await send(MAIL + '/logs', 'GET')
    setLogs(Array.isArray(m) ? m : m?.data ?? [])
    return list as any[]
  }
  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setNote('')
    try { await job() } catch (err: any) { setNote(err?.message ?? 'Something failed. Try again.') }
    setBusy('')
  }
  useEffect(() => { setSettings(loadSettings()); run('Loading your leads', async () => { await load() }) }, [])
  useEffect(() => { try { localStorage.setItem('plufflow.settings', JSON.stringify(settings)) } catch {} }, [settings])

  const sentToday = logs.filter((m) => m.status === 'sent' && DAY() === new Date(m.created_at).toLocaleDateString('en-CA')).length
  const left = Math.max(0, settings.cap - sentToday)
  const mailed = new Set(logs.map((m) => String(m.to_email).toLowerCase()))
  const pickEligible = (list: any[]) => {
    const seen = new Set<string>()
    return list.filter((l) => {
      const e = firstEmail(l.email)
      if (l.status !== 'new' || l.website || !validEmail(e) || mailed.has(e) || seen.has(e)) return false
      seen.add(e); return true
    })
  }

  const find = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!area.trim() || kinds.length === 0) return
    run('Searching the map', async () => {
      const known = new Set(leads.map((l) => l.osm_id))
      let found = 0, saved = 0
      for (const kind of kinds) {
        setBusy(`Searching ${kind} in ${area}`)
        const places = await findPlaces(area, kind, km, wide)
        const fresh = places.filter((p: any) => !known.has(p.osm_id))
        found += places.length
        for (let i = 0; i < fresh.length; i += 6) {
          setBusy(`Saving ${kind}: ${Math.min(i + 6, fresh.length)} of ${fresh.length}`)
          const results = await Promise.all(fresh.slice(i, i + 6).map((p: any) => send(API, 'POST', p).then(() => 1).catch(() => 0)))
          saved += results.reduce((a: number, b: number) => a + b, 0)
        }
        fresh.forEach((p: any) => known.add(p.osm_id))
        await sleep(1500)
      }
      const list = await load()
      setNote(`${found} found, ${saved} new saved.`)
      if (autoSend) { setView('outreach'); setNote(`${found} found, ${saved} new saved. Review the queue, then press Send.`) }
      return void list
    })
  }

  const sendBatch = async (queue: any[]) => {
    stop.current = false; setRunning(true)
    let ok = 0, fails = 0
    for (const l of queue) {
      if (stop.current || fails >= 3) break
      setProgress(`Sending ${ok + 1} of ${queue.length} to ${l.name}`)
      try {
        await send(MAIL + '/send', 'POST', { mail: 'outreach', to: firstEmail(l.email), data: { name: l.name, message: fill(settings.template, l.name, settings) } })
        await send(`${API}/${l.id}`, 'PUT', { status: 'contacted', follow_up: DAY(settings.days) })
        ok++; fails = 0
      } catch { fails++ }
      await sleep(settings.delay * 1000)
    }
    setRunning(false)
    setProgress(fails >= 3 ? `Stopped after 3 failures. Check the mail settings in the backend. ${ok} sent.` : `Done. ${ok} sent.`)
    await load()
  }

  const change = (id: number, body: any) => run('Saving', async () => { await send(`${API}/${id}`, 'PUT', body); await load(); setNote('Saved.') })
  const remove = (id: number) => run('Deleting', async () => { await send(`${API}/${id}`, 'DELETE'); setOpenId(null); await load() })
  const bulk = (label: string, job: (id: number) => Promise<any>) => run(label, async () => {
    for (let i = 0; i < picked.length; i += 6) await Promise.all(picked.slice(i, i + 6).map(job))
    setPicked([]); await load(); setNote('Done.')
  })

  const today = DAY()
  const isDue = (l: any) => l.follow_up && l.follow_up <= today && !['client', 'skip'].includes(l.status)
  const inView = (l: any) => view === 'all' ? l.status !== 'skip' : view === 'due' ? isDue(l) : view === 'star' ? !!Number(l.starred) : l.status === view
  const shown = leads.filter((l) => inView(l) && l.name.toLowerCase().includes(search.toLowerCase()) && (site === 'any' || (site === 'none') === !l.website))
  const open = leads.find((l) => l.id === openId)
  const dueCount = leads.filter(isDue).length
  const eligible = pickEligible(leads)
  const folders = [['new', '#ececfa'], ['contacted', '#e3f1fa'], ['replied', '#e4f2e7'], ['client', '#f9ead9']]
  const isList = !['outreach', 'log'].includes(view)
  const nav: [string, string, any][] = [['all', 'My Leads', Home], ['due', 'Follow up', Bell], ['star', 'Starred', Star], ['outreach', 'Email automation', Send], ['log', 'Sent emails', Mail], ['skip', 'Do not contact', Ban]]

  return (
    <div className="pf pf-shell">
      <nav className="pf-side" aria-label="Main">
        <strong style={{ fontSize: 21, padding: '0 12px 18px' }}>Plufflow</strong>
        {nav.map(([id, label, Icon]) => (
          <button key={id} className="pf-nav" aria-current={view === id} onClick={() => { setView(id); setPicked([]) }}>
            <Icon size={18} aria-hidden />{label}{id === 'due' && dueCount > 0 && <span className="pf-badge">{dueCount}</span>}
          </button>
        ))}
        <div style={{ margin: '20px 12px 6px', color: '#66666f' }}>Favourites</div>
        {leads.filter((l) => Number(l.starred)).slice(0, 5).map((l) => (
          <button key={l.id} className="pf-nav" onClick={() => setOpenId(l.id)}>
            <span aria-hidden style={{ width: 22, height: 22, borderRadius: 6, background: tint(l.category), flex: 'none' }} />{l.name}
          </button>
        ))}
        <button className="pf-nav" style={{ marginTop: 'auto' }} onClick={async () => { await logout(); router.push('/plufflow/login') }}>Sign out</button>
      </nav>
      <main className="pf-main">
        <header className="pf-top">
          <div style={{ position: 'relative', flex: '0 1 380px' }}>
            <Search size={16} aria-hidden style={{ position: 'absolute', left: 12, top: 12 }} />
            <input className="pf-input" style={{ paddingLeft: 36 }} placeholder="Search saved leads" aria-label="Search saved leads" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <span className="pf-kbd" aria-hidden>{leads.length} saved</span>
          <span style={{ marginLeft: 'auto', color: '#66666f' }}>{left} of {settings.cap} emails left today</span>
        </header>
        <div className="pf-body">
          <form onSubmit={find} className="pf-panel" aria-label="Find businesses">
            <div className="pf-row">
              <input className="pf-input" style={{ flex: '1 1 260px', width: 'auto' }} required placeholder="City or region, for example Cagayan de Oro" aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)} />
              <select className="pf-input" style={{ width: 'auto' }} aria-label="Search scope" value={wide ? 'wide' : 'radius'} onChange={(e) => setWide(e.target.value === 'wide')}>
                <option value="wide">Whole city or region</option><option value="radius">Around the center</option>
              </select>
              {!wide && <select className="pf-input" style={{ width: 'auto' }} aria-label="Radius" value={km} onChange={(e) => setKm(Number(e.target.value))}>{[1, 2, 5, 10].map((n) => <option key={n} value={n}>{n} km</option>)}</select>}
            </div>
            <div className="pf-row" role="group" aria-label="Business types">
              {Object.keys(KINDS).map((k) => <button type="button" key={k} className="pf-chip" aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])}>{k}</button>)}
            </div>
            <div className="pf-row">
              <button className="pf-btn primary" disabled={!!busy || running}>Find businesses</button>
              <label className="pf-row"><input type="checkbox" checked={autoSend} onChange={(e) => setAutoSend(e.target.checked)} />After finding, open the email queue</label>
            </div>
            <p role="status" style={{ minHeight: 22 }}>{busy || note}</p>
          </form>

          {view === 'outreach' && <OutreachPanel settings={settings} setSettings={setSettings} eligible={eligible} left={left} running={running} progress={progress} onSend={sendBatch} onStop={() => { stop.current = true }} />}

          {view === 'log' && (
            <section aria-label="Sent emails">
              <h1 style={{ fontSize: 24, fontWeight: 600, marginBottom: 12 }}>Sent emails ({logs.length})</h1>
              {logs.length === 0 ? <p>Nothing sent yet.</p> : (
                <div style={{ overflowX: 'auto' }}><table className="pf-table"><thead><tr><th>When</th><th>To</th><th>Status</th></tr></thead>
                  <tbody>{logs.slice().reverse().map((m) => <tr key={m.id}><td>{new Date(m.created_at).toLocaleString()}</td><td>{m.to_email}</td><td>{m.status}</td></tr>)}</tbody></table></div>
              )}
            </section>
          )}

          {isList && (
            <>
              <div className="pf-grid" style={{ margin: '0 0 32px' }}>
                {folders.map(([id, t]) => (
                  <button key={id} className="pf-folder" style={{ '--tint': t } as React.CSSProperties} aria-pressed={view === id} onClick={() => setView(view === id ? 'all' : id)}>
                    <div className="pf-mono"><FolderOpen size={16} aria-hidden /> {STATUS[id]}</div>
                    <div style={{ marginTop: 14 }}>{leads.filter((l) => l.status === id).length} leads</div>
                  </button>
                ))}
              </div>
              <div className="pf-row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
                <h1 style={{ fontSize: 24, fontWeight: 600 }}>Leads ({shown.length})</h1>
                <div className="pf-row">
                  <button className="pf-btn" onClick={() => setPicked(picked.length === shown.length ? [] : shown.map((l) => l.id))}>{picked.length === shown.length && shown.length > 0 ? 'Clear selection' : 'Select all shown'}</button>
                  <select className="pf-input" style={{ width: 'auto' }} aria-label="Website filter" value={site} onChange={(e) => setSite(e.target.value)}>
                    <option value="any">Website: any</option><option value="none">Website: none listed</option><option value="has">Website: listed</option>
                  </select>
                </div>
              </div>
              {picked.length > 0 && (
                <div className="pf-panel" role="group" aria-label="Bulk actions">
                  <div className="pf-row">
                    <strong>{picked.length} selected</strong>
                    {Object.entries(STATUS).map(([k, v]) => <button key={k} className="pf-chip" onClick={() => bulk('Updating', (id) => send(`${API}/${id}`, 'PUT', { status: k }))}>Mark {v}</button>)}
                    <button className="pf-chip" onClick={() => bulk('Starring', (id) => send(`${API}/${id}`, 'PUT', { starred: true }))}>Star</button>
                    <button className="pf-chip" style={{ color: '#b3261e' }} onClick={() => window.confirm(`Delete ${picked.length} leads?`) && bulk('Deleting', (id) => send(`${API}/${id}`, 'DELETE'))}>Delete</button>
                  </div>
                </div>
              )}
              {!busy && shown.length === 0 && <p>No leads here. Search a city above, or change the filter.</p>}
              <div className="pf-grid">
                {shown.slice(0, 120).map((l) => (
                  <article key={l.id} className="pf-card">
                    <div className="pf-cover" style={{ '--tint': tint(l.category) } as React.CSSProperties}>
                      <input type="checkbox" aria-label={`Select ${l.name}`} style={{ position: 'absolute', top: 12, left: 12, width: 20, height: 20 }} checked={picked.includes(l.id)} onChange={() => setPicked(picked.includes(l.id) ? picked.filter((x) => x !== l.id) : [...picked, l.id])} />
                    </div>
                    <div style={{ padding: '6px 18px 16px' }}>
                      <div style={{ color: '#66666f' }}>{ago(l.created_at)}, {STATUS[l.status]}</div>
                      <button className="pf-mono" style={{ border: 0, background: 'none', padding: '8px 0', cursor: 'pointer', textAlign: 'left' }} onClick={() => setOpenId(l.id)}>{l.name}</button>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #ececef', paddingTop: 10, gap: 8 }}>
                        <span>{l.website ? 'Website listed' : l.email ? 'No site, has email' : 'No website listed'}</span>
                        <button className="pf-btn" aria-pressed={!!Number(l.starred)} onClick={() => change(l.id, { starred: !Number(l.starred) })}>{Number(l.starred) ? 'Starred' : 'Star'}</button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {shown.length > 120 && <p style={{ marginTop: 16 }}>Showing the first 120. Use search or filters to narrow down.</p>}
            </>
          )}
          <p style={{ marginTop: 32, color: '#66666f' }}>Map data © OpenStreetMap contributors</p>
        </div>
      </main>
      {open && <LeadDrawer key={open.id} lead={open} settings={settings} onClose={() => setOpenId(null)} onSave={(b: any) => change(open.id, b)} onDelete={() => remove(open.id)} />}
    </div>
  )
}
/* @arkzen:web:page:dashboard:end */
