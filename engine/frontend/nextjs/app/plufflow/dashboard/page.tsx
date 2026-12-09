'use client'
// ============================================================
// ARKZEN GENERATED PAGE — plufflow/dashboard
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:23:10.800Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Acc } from '../components/Acc'
import { GlobeView } from '../components/GlobeView'
import { LeadDrawer } from '../components/LeadDrawer'
import { OutreachPanel } from '../components/OutreachPanel'
import { API, DAY, DEFAULTS, KINDS, MAIL, MAIL_CV, STATUS } from '../components/constants'
import { ago, fill, findPlaces, firstEmail, loadSettings, send, sleep, tint, toCsv, validEmail } from '../components/utils'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Filter, Globe as GlobeIcon, LogOut, Mail, MapPin, Maximize, Minus, Moon, Plus, Plus as PlusIcon, Radar, Search, Send, Star, Sun, Upload, Zap } from 'lucide-react'

// Page component code (from @arkzen:page:dashboard)
const DashboardPage = () => {
  const router = useArkzenRouter()
  const { logout } = useAuthStore()
  const camRef = useRef<any>({ lon: 122, lat: 12, zoom: 1, map: false, z: 6, goal: null })
  const stop = useRef(false)
  const cycleRef = useRef<() => void>(() => {})
  const [leads, setLeads] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [tab, setTab] = useState('globe')
  const [panel, setPanel] = useState('find')
  const [search, setSearch] = useState('')
  const [statusF, setStatusF] = useState('all')
  const [site, setSite] = useState('any')
  const [dueOnly, setDueOnly] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [area, setArea] = useState('')
  const [kinds, setKinds] = useState<string[]>(['cafe'])
  const [wide, setWide] = useState(true)
  const [km, setKm] = useState(2)
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(null)
  const [busy, setBusy] = useState('Loading your leads')
  const [note, setNote] = useState('')
  const [settings, setSettings] = useState<any>(DEFAULTS)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [night, setNight] = useState(false)
  const [dot, setDot] = useState(80)
  const [spin, setSpin] = useState(true)
  const [manual, setManual] = useState<any>(null)
  const [desktop, setDesktop] = useState(true)
  const [cvFiles, setCvFiles] = useState<any[]>([])
  const [cvBusy, setCvBusy] = useState(false)
  const [cvNote, setCvNote] = useState('')
  const cvInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const on = () => setDesktop(window.innerWidth > 960)
    on(); window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  const loadCv = async () => { try { const d = await send(MAIL_CV + '/files', 'GET'); setCvFiles(Array.isArray(d) ? d : d?.data ?? []) } catch {} }
  const uploadCv = async (file?: File) => {
    if (!file) return
    setCvBusy(true); setCvNote('')
    try {
      const body = new FormData(); body.append('files[]', file)
      const res = await arkzenFetch(MAIL_CV + '/files', { method: 'POST', body })
      if (!res.ok) throw new Error(`Upload failed (${res.status}). Files must be under 5 MB.`)
      const rec = (await res.json())?.data?.[0]
      let link = ''
      try { const u = await send(`${MAIL_CV}/files/${rec.id}/url`, 'GET'); link = u?.url ?? u?.data?.url ?? '' } catch {}
      setSettings((cur: any) => ({ ...cur, cvName: file.name, cvLink: link || cur.cvLink }))
      setCvNote(link ? 'CV saved. Its link was added to your emails.' : 'CV saved. Paste a public link below so emails can include it.')
      await loadCv()
    } catch (err: any) { setCvNote(err?.message ?? 'Upload failed.') }
    setCvBusy(false)
  }
  const removeCv = async (id: number) => { try { await send(`${MAIL_CV}/files/${id}`, 'DELETE'); setSettings((cur: any) => ({ ...cur, cvName: '', cvLink: '' })); await loadCv() } catch (err: any) { setCvNote(err?.message ?? 'Delete failed.') } }

  const load = async () => {
    const d = await send(API, 'GET')
    const list = Array.isArray(d) ? d : d?.data ?? []
    const m = await send(MAIL + '/logs', 'GET')
    const mlogs = Array.isArray(m) ? m : m?.data ?? []
    setLeads(list); setLogs(mlogs)
    return { list: list as any[], mlogs: mlogs as any[] }
  }
  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setNote('')
    try { await job() } catch (err: any) { setNote(err?.message ?? 'Something failed. Try again.') }
    setBusy('')
  }
  useEffect(() => { setSettings(loadSettings()); run('Loading your leads', async () => { await load(); await loadCv() }) }, [])
  useEffect(() => { try { localStorage.setItem('plufflow.settings', JSON.stringify(settings)) } catch {} }, [settings])

  const today = DAY()
  const leftFor = (mlogs: any[]) => Math.max(0, settings.cap - mlogs.filter((m) => m.status === 'sent' && today === new Date(m.created_at).toLocaleDateString('en-CA')).length)
  const queueFor = (list: any[], mlogs: any[]) => {
    const mailed = new Set(mlogs.map((m) => String(m.to_email).toLowerCase())), seen = new Set<string>()
    const first = list.filter((l) => {
      const e = firstEmail(l.email)
      if (l.status !== 'new' || l.website || !validEmail(e) || mailed.has(e) || seen.has(e)) return false
      seen.add(e); return true
    }).map((l) => ({ l, kind: 'first' }))
    const follow = list.filter((l) => l.status === 'contacted' && !Number(l.follow_sent) && l.follow_up && l.follow_up <= today && validEmail(firstEmail(l.email))).map((l) => ({ l, kind: 'follow' }))
    return [...follow, ...first]
  }

  const harvest = async (name: string, kind: string, known: Set<string>, usePin: any) => {
    setBusy(`Searching ${kind} in ${name || 'pin'}`)
    const { places, center } = await findPlaces(name, kind, km, wide, usePin, setBusy)
    const fresh = places.filter((p: any) => !known.has(p.osm_id))
    let saved = 0
    for (let i = 0; i < fresh.length; i += 6) {
      setBusy(`Saving ${kind}: ${Math.min(i + 6, fresh.length)} of ${fresh.length}`)
      const out = await Promise.all(fresh.slice(i, i + 6).map((p: any) => send(API, 'POST', p).then(() => 1).catch(() => 0)))
      saved += out.reduce((a: number, b: number) => a + b, 0)
    }
    fresh.forEach((p: any) => known.add(p.osm_id))
    if (center) camRef.current.goal = { lon: center.lon, lat: center.lat, z: wide ? 10.5 : 13 }
    await sleep(3000)
    return { found: places.length, saved }
  }

  const sendBatch = async (queue: any[]) => {
    stop.current = false; setRunning(true)
    let ok = 0, fails = 0
    for (const { l, kind } of queue) {
      if (stop.current || fails >= 3) break
      setProgress(`Sending ${ok + 1} of ${queue.length} to ${l.name}`)
      try {
        const text = kind === 'follow' ? settings.followup : settings.template
        await send(MAIL + '/send', 'POST', { mail: 'outreach', to: firstEmail(l.email), data: { name: l.name, message: fill(text, l.name, settings) } })
        await send(`${API}/${l.id}`, 'PUT', kind === 'follow' ? { follow_sent: true, follow_up: DAY(settings.days) } : { status: 'contacted', follow_up: DAY(settings.days) })
        ok++; fails = 0
      } catch { fails++ }
      await sleep(settings.delay * 1000)
    }
    setRunning(false)
    setProgress(fails >= 3 ? `Stopped after 3 failures. Check the mail settings in the backend. ${ok} sent.` : `Done. ${ok} sent.`)
    await load()
  }

  const cycle = async () => {
    const { list, mlogs } = await load()
    const q = queueFor(list, mlogs).slice(0, leftFor(mlogs))
    if (q.length) await sendBatch(q)
  }
  cycleRef.current = () => { if (!running && !busy && settings.contact) cycle().catch(() => {}) }
  useEffect(() => {
    if (!settings.keep) return
    const t = setInterval(() => cycleRef.current(), 10 * 60 * 1000)
    return () => clearInterval(t)
  }, [settings.keep])

  const find = (e?: React.FormEvent) => {
    e?.preventDefault()
    if ((!area.trim() && !pin) || kinds.length === 0) return
    run('Searching the map', async () => {
      const known = new Set(leads.map((l) => l.osm_id))
      let found = 0, saved = 0
      const failed: string[] = []
      for (const k of kinds) { try { const r = await harvest(area, k, known, pin); found += r.found; saved += r.saved } catch (err: any) { failed.push(k); setNote(err?.message ?? '') } }
      await load()
      setNote(`${found} found, ${saved} new saved.${failed.length ? ` Failed: ${failed.join(', ')}. Try those again in a minute.` : ''}`)
    })
  }
  const autopilot = () => run('Autopilot running', async () => {
    const places = [...settings.territories.split('\n').map((s: string) => s.trim()).filter(Boolean), ...(area.trim() ? [area.trim()] : [])]
    if (places.length === 0 && !pin) throw new Error('Add at least one territory in the Autopilot panel first.')
    const known = new Set(leads.map((l) => l.osm_id))
    let found = 0, saved = 0
    for (const p of places.length ? places : ['']) for (const k of kinds) { try { const r = await harvest(p, k, known, places.length ? null : pin); found += r.found; saved += r.saved } catch {} }
    setNote(`Autopilot: ${found} found, ${saved} new. Sending now.`)
    setBusy(''); await cycle()
    setNote(`Autopilot finished. ${saved} new leads.`)
  })

  const change = (id: number, body: any) => run('Saving', async () => { await send(`${API}/${id}`, 'PUT', body); await load(); setNote('Saved.') })
  const remove = (id: number) => run('Deleting', async () => { await send(`${API}/${id}`, 'DELETE'); setOpenId(null); await load() })
  const bulk = (label: string, job: (id: number) => Promise<any>) => run(label, async () => {
    for (let i = 0; i < picked.length; i += 6) await Promise.all(picked.slice(i, i + 6).map(job))
    setPicked([]); await load(); setNote('Done.')
  })
  const addManual = () => run('Saving', async () => {
    await send(API, 'POST', { osm_id: `manual/${Date.now()}`, name: manual.name, category: manual.category || 'shop', address: manual.address || null, phone: manual.phone || null, email: manual.email || null, website: manual.website || null })
    setManual(null); await load()
  })
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(shown)], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = `plufflow-${today}.csv`; a.click(); URL.revokeObjectURL(url)
  }
  const nudge = (dx: number, dy: number) => { const c = camRef.current, f = c.map ? 1 / 2 ** Math.max(0, c.z - 4) : 1; c.goal = null; c.lon = ((c.lon + dx * f + 540) % 360) - 180; c.lat = Math.max(-84, Math.min(84, c.lat + dy * f)) }
  const resetView = () => { const c = camRef.current; c.map = false; c.zoom = 1; c.goal = { lon: 122, lat: 12 } }

  const isDue = (l: any) => l.follow_up && l.follow_up <= today && !['client', 'skip'].includes(l.status)
  const shown = leads.filter((l) => (statusF === 'all' ? l.status !== 'skip' : l.status === statusF) && (!dueOnly || isDue(l)) && l.name.toLowerCase().includes(search.toLowerCase()) && (site === 'any' || (site === 'none') === !l.website))
  const open = leads.find((l) => l.id === openId)
  const dueCount = leads.filter(isDue).length
  const queue = queueFor(leads, logs)
  const left = leftFor(logs)
  const Tab = ({ id, label }: any) => <button role="tab" className="pf-tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>

  return (
    <div className="pf pf-frame">
      <div className="pf-canvas">
        <header className="pf-bar">
          <span className="pf-logo"><GlobeIcon size={20} aria-hidden /></span>
          <strong>Plufflow</strong><span style={{ color: '#b9b9b9' }}>{pin ? 'Pinned spot' : area || 'World'}</span>
          <div className="pf-tabs" role="tablist"><Tab id="globe" label="Globe" /><Tab id="leads" label={`Leads ${leads.length}`} /><Tab id="sent" label="Sent" /></div>
          <button className="pf-yellow" disabled={!!busy || running} onClick={autopilot}><Zap size={16} aria-hidden />Run autopilot</button>
          <button className="pf-ibtn" aria-label="Follow up today" title="Follow up today" onClick={() => { setDueOnly(!dueOnly); setTab('leads') }}><Bell size={18} />{dueCount > 0 && <span style={{ position: 'absolute', marginTop: -26, marginRight: -26, background: '#e5384c', borderRadius: 9, minWidth: 18, fontSize: 12 }}>{dueCount}</span>}</button>
          <button className="pf-ibtn" aria-label="Export CSV" title="Export CSV" onClick={download}><Download size={18} /></button>
          <button className="pf-ibtn" aria-label="Full screen" title="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}><Maximize size={18} /></button>
          <button className="pf-ibtn" aria-label="Sign out" title="Sign out" onClick={async () => { await logout(); router.push('/plufflow/login') }}><LogOut size={18} /></button>
        </header>

        <div className="pf-stage">
          {tab === 'globe' && (
            <div className="pf-globewrap">
              <GlobeView leads={shown} camRef={camRef} night={night} dotScale={dot / 80} spin={spin && !pin} shift={desktop ? -180 : 0} pin={pin} selectedId={openId} onPick={setOpenId} onPin={(p: any) => { setPin(p); setWide(false); setPanel('find') }} />
            </div>
          )}

          {tab === 'globe' && (
            <div className="pf-left">
              <div className="pf-card0">
                <div className="pf-row" role="group" aria-label="Globe theme">
                  <button className="pf-chip" aria-pressed={night} aria-label="Night" onClick={() => setNight(true)}><Moon size={16} /></button>
                  <button className="pf-chip" aria-pressed={!night} aria-label="Day" onClick={() => setNight(false)}><Sun size={16} /></button>
                </div>
              </div>
              <div className="pf-card0">
                <div className="pf-sub">Dot size</div>
                <div className="pf-row" style={{ justifyContent: 'space-between' }}>
                  <button className="pf-ibtn" style={{ width: 28, height: 28 }} aria-label="Smaller dots" onClick={() => setDot(Math.max(40, dot - 10))}><Minus size={14} /></button>
                  <strong>{dot}%</strong>
                  <button className="pf-ibtn" style={{ width: 28, height: 28 }} aria-label="Bigger dots" onClick={() => setDot(Math.min(200, dot + 10))}><Plus size={14} /></button>
                </div>
                <div className="pf-pad" style={{ marginTop: 12 }}>
                  <span /><button aria-label="Rotate north" onClick={() => nudge(0, 12)}><ChevronUp size={16} /></button><span />
                  <button aria-label="Rotate west" onClick={() => nudge(-15, 0)}><ChevronLeft size={16} /></button>
                  <button aria-label={spin ? 'Stop spinning' : 'Spin'} aria-pressed={spin} style={{ background: spin ? '#f3e94b' : '#111111', color: spin ? '#111111' : '#fdfdfd' }} onClick={() => setSpin(!spin)}><Radar size={16} /></button>
                  <button aria-label="Rotate east" onClick={() => nudge(15, 0)}><ChevronRight size={16} /></button>
                  <span /><button aria-label="Rotate south" onClick={() => nudge(0, -12)}><ChevronDown size={16} /></button><span />
                </div>
                <div className="pf-row" style={{ justifyContent: 'center', marginTop: 12 }}>
                  <button className="pf-ibtn" style={{ width: 34, height: 34 }} aria-label="Zoom out" onClick={() => camRef.current.zoomBy?.(-1)}><Minus size={16} /></button>
                  <button className="pf-ibtn" style={{ width: 34, height: 34 }} aria-label="Zoom in" onClick={() => camRef.current.zoomBy?.(1)}><Plus size={16} /></button>
                </div>
                <button className="pf-chip" style={{ width: '100%', marginTop: 8 }} onClick={resetView}>Back to globe</button>
              </div>
            </div>
          )}

          {tab === 'globe' && (
            <div style={{ position: desktop ? 'absolute' : 'static', left: desktop ? 0 : undefined, top: 0, zIndex: 6, width: desktop ? 320 : 'auto' }}>
              <div style={{ position: 'relative' }}>
                <Search size={16} aria-hidden style={{ position: 'absolute', left: 12, top: 12 }} />
                <input className="pf-input" style={{ paddingLeft: 36, borderRadius: 22 }} placeholder="Search saved leads" aria-label="Search saved leads" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>
          )}

          {tab === 'globe' && (
            <div style={{ position: desktop ? 'absolute' : 'static', left: 0, bottom: 0, zIndex: 6 }}>
              {manual ? (
                <div className="pf-card0" style={{ width: 300, display: 'grid', gap: 8 }}>
                  {['name', 'category', 'email', 'phone', 'website', 'address'].map((k) => <input key={k} className="pf-input" placeholder={k[0].toUpperCase() + k.slice(1)} aria-label={k} value={manual[k] ?? ''} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} />)}
                  <div className="pf-row"><button className="pf-btn primary" disabled={!manual.name} onClick={addManual}>Save business</button><button className="pf-btn" onClick={() => setManual(null)}>Cancel</button></div>
                </div>
              ) : (
                <button className="pf-card0 pf-acc" style={{ width: 'auto', padding: 12 }} onClick={() => setManual({})}><span className="pf-sw" style={{ background: '#f3e94b' }}><PlusIcon size={18} aria-hidden /></span><strong>Add a business</strong></button>
              )}
            </div>
          )}

          {tab === 'leads' && (
            <div style={{ marginRight: desktop ? 362 : 0, display: 'grid', gap: 14 }}>
              <div className="pf-row" style={{ justifyContent: 'space-between' }}>
                <h1 style={{ fontSize: 22, fontWeight: 600 }}>Leads ({shown.length}){dueOnly ? ', follow up today' : ''}</h1>
                <button className="pf-btn" onClick={() => setPicked(picked.length === shown.length ? [] : shown.map((l) => l.id))}>{picked.length === shown.length && shown.length > 0 ? 'Clear selection' : 'Select all shown'}</button>
              </div>
              {picked.length > 0 && (
                <div className="pf-card0 pf-row" role="group" aria-label="Bulk actions">
                  <strong>{picked.length} selected</strong>
                  {Object.entries(STATUS).map(([k, v]) => <button key={k} className="pf-chip" onClick={() => bulk('Updating', (id) => send(`${API}/${id}`, 'PUT', { status: k }))}>Mark {v}</button>)}
                  <button className="pf-chip" onClick={() => bulk('Starring', (id) => send(`${API}/${id}`, 'PUT', { starred: true }))}>Star</button>
                  <button className="pf-chip" style={{ color: '#b3261e' }} onClick={() => window.confirm(`Delete ${picked.length} leads?`) && bulk('Deleting', (id) => send(`${API}/${id}`, 'DELETE'))}>Delete</button>
                </div>
              )}
              {!busy && shown.length === 0 && <p>No leads here. Use the Globe tab to search a city, or change the filters.</p>}
              <div className="pf-grid">
                {shown.slice(0, 120).map((l) => (
                  <article key={l.id} className="pf-lead">
                    <div className="pf-cover" style={{ '--tint': tint(l.category) } as React.CSSProperties}>
                      <input type="checkbox" aria-label={`Select ${l.name}`} style={{ position: 'absolute', top: 12, left: 12, width: 20, height: 20 }} checked={picked.includes(l.id)} onChange={() => setPicked(picked.includes(l.id) ? picked.filter((x) => x !== l.id) : [...picked, l.id])} />
                    </div>
                    <div style={{ padding: '6px 16px 14px' }}>
                      <div className="pf-sub">{ago(l.created_at)}, {STATUS[l.status]}</div>
                      <button className="pf-mono" style={{ border: 0, background: 'none', padding: '8px 0', cursor: 'pointer', textAlign: 'left' }} onClick={() => setOpenId(l.id)}>{l.name}</button>
                      <div className="pf-row" style={{ justifyContent: 'space-between', borderTop: '1px solid #ececea', paddingTop: 10 }}>
                        <span>{l.website ? 'Website listed' : l.email ? 'No site, has email' : 'No website listed'}</span>
                        <button className="pf-btn" aria-pressed={!!Number(l.starred)} onClick={() => change(l.id, { starred: !Number(l.starred) })}><Star size={14} aria-hidden />{Number(l.starred) ? 'Starred' : 'Star'}</button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {shown.length > 120 && <p>Showing the first 120. Use search or filters to narrow down.</p>}
            </div>
          )}

          {tab === 'sent' && (
            <div style={{ marginRight: desktop ? 362 : 0 }}>
              <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 12 }}>Sent emails ({logs.length})</h1>
              {logs.length === 0 ? <p>Nothing sent yet.</p> : (
                <div style={{ overflowX: 'auto' }}><table className="pf-table"><thead><tr><th>When</th><th>To</th><th>Status</th></tr></thead>
                  <tbody>{logs.slice().reverse().map((m) => <tr key={m.id}><td>{new Date(m.created_at).toLocaleString()}</td><td>{m.to_email}</td><td>{m.status}</td></tr>)}</tbody></table></div>
              )}
            </div>
          )}

          <div className="pf-right">
            <Acc id="find" open={panel} setOpen={setPanel} icon={MapPin} color="#f3e94b" title="Find businesses" sub="Cities, regions, or a pin on the globe">
              <form onSubmit={find} className="pf-stack" style={{ marginTop: 0 }}>
                <input className="pf-input" placeholder="City or region, for example Cagayan de Oro" aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)} />
                {pin && <div className="pf-row"><span>Pin {pin.lat.toFixed(3)}, {pin.lon.toFixed(3)}</span><button type="button" className="pf-chip" onClick={() => setPin(null)}>Clear pin</button></div>}
                <div className="pf-row">
                  <select className="pf-input" style={{ width: 'auto', flex: 1 }} aria-label="Search scope" value={wide ? 'wide' : 'radius'} onChange={(e) => setWide(e.target.value === 'wide')}>
                    <option value="wide">Whole city or region</option><option value="radius">{pin ? 'Around the pin' : 'Around the center'}</option>
                  </select>
                  {!wide && <select className="pf-input" style={{ width: 'auto' }} aria-label="Radius" value={km} onChange={(e) => setKm(Number(e.target.value))}>{[1, 2, 5, 10, 20].map((n) => <option key={n} value={n}>{n} km</option>)}</select>}
                </div>
                <div className="pf-row" role="group" aria-label="Business types">
                  {Object.keys(KINDS).map((k) => <button type="button" key={k} className="pf-chip" aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])}>{k}</button>)}
                </div>
                <button className="pf-btn primary" style={{ justifyContent: 'center' }} disabled={!!busy || running}>Find businesses</button>
                <p role="status" className="pf-sub">{busy || note || 'Tip: click the globe to drop a pin, then search around it.'}</p>
              </form>
            </Acc>
            <Acc id="cv" open={panel} setOpen={setPanel} icon={FileText} color="#e8e3f0" title="Your CV" sub={cvFiles.length ? settings.cvName || cvFiles[cvFiles.length - 1].original_name : 'Upload once, use in every email'}>
              <input ref={cvInput} type="file" accept=".pdf,.doc,.docx" hidden onChange={(e) => { uploadCv(e.target.files?.[0]); e.target.value = '' }} />
              <button className="pf-btn primary" style={{ justifyContent: 'center' }} disabled={cvBusy} onClick={() => cvInput.current?.click()}><Upload size={16} aria-hidden />{cvBusy ? 'Uploading' : cvFiles.length ? 'Upload a new CV' : 'Upload CV (PDF or Word)'}</button>
              {cvFiles.map((f) => <div key={f.id} className="pf-row" style={{ justifyContent: 'space-between' }}><span>{f.original_name}</span><button className="pf-chip" onClick={() => removeCv(f.id)}>Remove</button></div>)}
              <label>CV link used in emails<input className="pf-input" placeholder="https://..." value={settings.cvLink} onChange={(e) => setSettings({ ...settings, cvLink: e.target.value })} /></label>
              <p className="pf-sub">Emails cannot carry attachments here, so they include this link where your text has {'{cv}'}. The link must be public: a deployed address, Drive or your portfolio. Leave it empty and the CV line is left out.</p>
              {cvNote && <p role="status">{cvNote}</p>}
            </Acc>
            <Acc id="email" open={panel} setOpen={setPanel} icon={Mail} color="#dfe8f2" title="Email automation" sub={`${queue.length} ready, ${left} sends left today`}>
              <OutreachPanel settings={settings} setSettings={setSettings} queue={queue} left={left} running={running} progress={progress} onSend={sendBatch} onStop={() => { stop.current = true }} />
            </Acc>
            <Acc id="auto" open={panel} setOpen={setPanel} icon={Zap} color="#f6f0b8" title="Autopilot" sub="Territories, search, send, follow up">
              <label>Territories, one per line<textarea className="pf-input" rows={4} placeholder={'Cagayan de Oro\nDavao City\nBukidnon'} value={settings.territories} onChange={(e) => setSettings({ ...settings, territories: e.target.value })} /></label>
              <label className="pf-row"><input type="checkbox" checked={settings.keep} onChange={(e) => setSettings({ ...settings, keep: e.target.checked })} />Keep sending and following up every 10 minutes while this tab is open</label>
              <p className="pf-sub">Run autopilot searches every territory with the selected business types, saves new places, emails the queue up to your daily limit, and sends one follow-up after the delay you set.</p>
              <button className="pf-yellow" style={{ justifyContent: 'center' }} disabled={!!busy || running} onClick={autopilot}><Zap size={16} aria-hidden />Run autopilot now</button>
            </Acc>
            <Acc id="filter" open={panel} setOpen={setPanel} icon={Filter} color="#e4ecd4" title="Filters and export" sub="Status, website, follow ups, CSV">
              <div className="pf-row" role="group" aria-label="Status filter">
                {['all', ...Object.keys(STATUS)].map((k) => <button key={k} className="pf-chip" aria-pressed={statusF === k} onClick={() => setStatusF(k)}>{k === 'all' ? 'All' : STATUS[k]}</button>)}
              </div>
              <select className="pf-input" aria-label="Website filter" value={site} onChange={(e) => setSite(e.target.value)}>
                <option value="any">Website: any</option><option value="none">Website: none listed</option><option value="has">Website: listed</option>
              </select>
              <label className="pf-row"><input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} />Only follow ups due today</label>
              <button className="pf-btn" onClick={download}><Download size={16} aria-hidden />Download {shown.length} as CSV</button>
            </Acc>
            <p className="pf-sub" style={{ padding: '0 6px' }}>Map data © OpenStreetMap contributors. Land outlines from Natural Earth.</p>
          </div>
        </div>
      </div>
      {open && <LeadDrawer key={open.id} lead={open} settings={settings} onClose={() => setOpenId(null)} onSave={(b: any) => change(open.id, b)} onDelete={() => remove(open.id)} />}
    </div>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Plufflow_Dashboard = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <AuthLayout requireAuth={true}>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <DashboardPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Plufflow_Dashboard
