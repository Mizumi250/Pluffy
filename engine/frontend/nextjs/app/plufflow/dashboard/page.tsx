'use client'
// ============================================================
// ARKZEN GENERATED PAGE — plufflow/dashboard
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:57.221Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LeadDrawer } from '../components/LeadDrawer'
import { OutreachPanel } from '../components/OutreachPanel'
import { API, DAY, DEFAULTS, KINDS, MAIL, STATUS } from '../components/constants'
import { ago, fill, findPlaces, firstEmail, loadSettings, send, sleep, tint, validEmail } from '../components/utils'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Ban, Bell, FolderOpen, Home, Mail, Search, Send, Star } from 'lucide-react'

// Page component code (from @arkzen:page:dashboard)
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
