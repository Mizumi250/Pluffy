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
favicon: /tatemonos/plufflow/assets/images/favicon.svg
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
  lat: { type: decimal, precision: 9, scale: 6, nullable: true }
  lon: { type: decimal, precision: 9, scale: 6, nullable: true }
  follow_sent: { type: boolean, default: false }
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
      lat: nullable|numeric
      lon: nullable|numeric
    response: { type: single }
  update:
    method: PUT
    route: /{id}
    description: Update a lead
    validation:
      status: sometimes|in:new,contacted,replied,client,skip
      starred: sometimes|boolean
      follow_sent: sometimes|boolean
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

/* @arkzen:database:cv_files
table: cv_files
timestamps: true
columns:
  id: { type: integer, primary: true, autoIncrement: true }
  user_id: { type: integer, nullable: true }
  original_name: { type: string, length: 255 }
  stored_name: { type: string, length: 255 }
  mime_type: { type: string, length: 120 }
  size_bytes: { type: integer }
  disk_path: { type: string, length: 255 }
  is_image: { type: boolean }
*/

/* @arkzen:api:cv_files
model: CvFile
controller: CvFileController
prefix: /api/plufflow/cv
middleware: [auth, role:admin]
endpoints:
  index:
    method: GET
    route: /files
    description: List uploaded CV files
    type: upload_index
    response: { type: collection }
  store:
    method: POST
    route: /files
    description: Upload a CV
    type: upload
    validation:
      files: required|array
      files.*: file|max:5120
    response: { type: collection }
  destroy:
    method: DELETE
    route: /files/{id}
    description: Delete a CV
    type: upload_destroy
    response: { type: message, value: File deleted }
  fileUrl:
    method: GET
    route: /files/{id}/url
    description: Download or public URL for a CV
    type: upload_url
    response: { type: single }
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
.pf { font-family: Figtree, sans-serif; color: #111111; font-size: 15px; }
.pf-frame { background: #f0f0ee; min-height: 100vh; }
.pf-canvas { position: relative; min-height: 100vh; border-radius: 0; padding: 12px; background-color: #f0f0ee; background-image: radial-gradient(#d6d6d2 1px, transparent 1px); background-size: 14px 14px; display: flex; flex-direction: column; gap: 12px; }
.pf-bar { display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 10px; border-radius: 20px; background: #111111; color: #fdfdfd; flex-wrap: wrap; }
.pf-logo { width: 40px; height: 40px; border-radius: 12px; background: #f3e94b; color: #111111; display: grid; place-items: center; flex: none; }
.pf-tabs { display: flex; gap: 4px; margin: 0 auto; }
.pf-tab { min-height: 40px; padding: 0 18px; border: 0; border-radius: 14px; background: none; color: #d8d8d8; font: inherit; cursor: pointer; }
.pf-tab[aria-selected="true"] { background: #fdfdfd; color: #111111; font-weight: 600; }
.pf-ibtn { width: 40px; height: 40px; border: 0; border-radius: 12px; background: #2b2b2b; color: #fdfdfd; display: grid; place-items: center; cursor: pointer; flex: none; }
.pf-yellow { min-height: 40px; padding: 0 16px; border: 0; border-radius: 12px; background: #f3e94b; color: #111111; font: inherit; font-weight: 600; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }
.pf-yellow:disabled { opacity: .5; cursor: not-allowed; }
.pf-stage { position: relative; flex: 1; min-height: 0; }
@media (min-width: 961px) { .pf-frame { position: fixed; inset: 0; overflow: hidden; } .pf-canvas { height: 100%; min-height: 0; } .pf-scroll { position: absolute; inset: 0 362px 0 0; overflow-y: auto; padding-bottom: 12px; } }
.pf-card0 { background: #fdfdfd; border-radius: 22px; padding: 14px; }
.pf-right { position: absolute; top: 0; right: 0; width: 350px; max-height: 100%; overflow-y: auto; display: grid; gap: 10px; align-content: start; z-index: 5; }
.pf-left { position: absolute; left: 0; top: 64px; display: grid; gap: 10px; z-index: 5; width: 150px; }
.pf-acc { width: 100%; display: flex; align-items: center; gap: 12px; border: 0; background: none; font: inherit; text-align: left; cursor: pointer; color: inherit; padding: 0; }
.pf-sw { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; flex: none; }
.pf-sub { color: #5f5f66; font-size: 13px; }
.pf-input { width: 100%; min-height: 40px; padding: 8px 12px; border: 1px solid #dcdcd8; border-radius: 12px; font: inherit; background: #fdfdfd; color: inherit; }
.pf-btn { min-height: 40px; padding: 0 16px; border: 1px solid #dcdcd8; border-radius: 20px; background: #fdfdfd; font: inherit; cursor: pointer; text-decoration: none; color: inherit; display: inline-flex; align-items: center; gap: 8px; }
.pf-btn.primary { background: #111111; color: #fdfdfd; border-color: #111111; }
.pf-btn:disabled { opacity: .5; cursor: not-allowed; }
.pf-chip { min-height: 34px; padding: 0 12px; border: 1px solid #dcdcd8; border-radius: 17px; background: #fdfdfd; font: inherit; cursor: pointer; color: inherit; }
.pf-chip[aria-pressed="true"] { background: #f3e94b; border-color: #111111; font-weight: 600; }
.pf-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.pf-stack { display: grid; gap: 10px; margin-top: 14px; }
.pf-mono { font-family: 'Space Mono', monospace; font-size: 15px; }
.pf-pad { display: grid; grid-template-columns: repeat(3, 34px); gap: 4px; justify-content: center; }
.pf-pad button { width: 34px; height: 34px; border: 0; border-radius: 10px; background: #111111; color: #fdfdfd; display: grid; place-items: center; cursor: pointer; }
.pf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 16px; }
.pf-lead { background: #fdfdfd; border-radius: 22px; overflow: hidden; }
.pf-cover { height: 64px; background: var(--tint); position: relative; }
.pf-cover::after { content: ''; position: absolute; left: 0; bottom: 0; width: 62%; height: 16px; background: #fdfdfd; border-radius: 0 16px 0 0; }
.pf-drawer { position: fixed; top: 20px; right: 20px; bottom: 20px; width: min(400px, calc(100% - 40px)); overflow-y: auto; background: #fdfdfd; border-radius: 22px; padding: 22px; z-index: 30; display: grid; gap: 12px; align-content: start; border: 1px solid #dcdcd8; }
.pf-table { width: 100%; border-collapse: collapse; background: #fdfdfd; border-radius: 22px; }
.pf-table td, .pf-table th { text-align: left; padding: 12px; border-bottom: 1px solid #ececea; }
.pf-login { width: min(340px, 100%); display: grid; gap: 12px; background: #fdfdfd; border-radius: 22px; padding: 24px; }
.pf-globewrap { position: absolute; inset: 0; }
.pf-canvas canvas { touch-action: none; }
.pf :focus-visible { outline: 2px solid #111111; outline-offset: 2px; }
@media (max-width: 960px) { .pf-stage { display: grid; gap: 10px; } .pf-right, .pf-left { position: static; width: auto; max-height: none; } .pf-globewrap { position: relative; height: 440px; } .pf-tabs { order: 3; width: 100%; margin: 0; } }
/* @arkzen:web:style:end */

/* @arkzen:web:components:shared */
'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Search, Bell, Star, Globe as GlobeIcon, Mail, Zap, Download, Maximize, LogOut, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Moon, Sun, Minus, Plus, Plus as PlusIcon, MapPin, Send, Filter, Radar, FileText, Upload } from 'lucide-react'
import { arkzenFetch, useAuthStore, setActiveTatemono } from '@/arkzen/core/stores/authStore'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'

setActiveTatemono('plufflow')

export const API = '/api/plufflow/leads'
export const MAIL = '/api/plufflow/mail'
export const LAND = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json'
export const TILE = 'https://tile.openstreetmap.org'
export const MAIL_CV = '/api/plufflow/cv'
export const CITIES = 'Manila,14.6,121|Quezon City,14.68,121.04|Cebu City,10.32,123.89|Davao City,7.19,125.46|Cagayan de Oro,8.48,124.65|Iloilo City,10.72,122.56|Bacolod,10.67,122.95|Zamboanga City,6.91,122.07|General Santos,6.11,125.17|Baguio,16.41,120.59|Tacloban,11.24,125|Butuan,8.95,125.54|Iligan,8.23,124.24|Puerto Princesa,9.74,118.74|Tokyo,35.68,139.69|Osaka,34.69,135.5|Seoul,37.57,126.98|Beijing,39.9,116.4|Shanghai,31.23,121.47|Hong Kong,22.32,114.17|Taipei,25.03,121.57|Bangkok,13.76,100.5|Hanoi,21.03,105.85|Ho Chi Minh City,10.82,106.63|Singapore,1.35,103.82|Kuala Lumpur,3.14,101.69|Jakarta,-6.2,106.85|Sydney,-33.87,151.21|Melbourne,-37.81,144.96|Auckland,-36.85,174.76|Delhi,28.61,77.21|Mumbai,19.08,72.88|Dubai,25.2,55.27|Istanbul,41.01,28.98|Moscow,55.76,37.62|Cairo,30.04,31.24|Lagos,6.52,3.38|Nairobi,-1.29,36.82|Johannesburg,-26.2,28.05|Cape Town,-33.92,18.42|London,51.51,-0.13|Paris,48.86,2.35|Berlin,52.52,13.4|Madrid,40.42,-3.7|Rome,41.9,12.5|New York,40.71,-74.01|Los Angeles,34.05,-118.24|Chicago,41.88,-87.63|Toronto,43.65,-79.38|Mexico City,19.43,-99.13|Bogota,4.71,-74.07|Lima,-12.05,-77.04|Sao Paulo,-23.55,-46.63|Buenos Aires,-34.6,-58.38|Santiago,-33.45,-70.67|San Francisco,37.77,-122.42|Vancouver,49.28,-123.12'.split('|').map((x) => { const [n, a, o] = x.split(','); return { n, lat: Number(a), lon: Number(o) } })
export const STATUS: Record<string, string> = { new: 'To contact', contacted: 'Contacted', replied: 'Replied', client: 'Client', skip: 'Do not contact' }
export const DOT: Record<string, string> = { new: '#f3e94b', contacted: '#111111', replied: '#2f8f83', client: '#3f9d4f', skip: '#9a9a9a' }
export const KINDS: Record<string, string> = {
  cafe: '["amenity"="cafe"]', restaurant: '["amenity"~"^(restaurant|fast_food)$"]', bakery: '["shop"="bakery"]',
  salon: '["shop"~"^(hairdresser|beauty)$"]', shop: '["shop"]', clinic: '["amenity"~"^(clinic|dentist)$"]',
  hotel: '["tourism"~"^(hotel|guest_house|hostel)$"]', gym: '["leisure"="fitness_centre"]', repair: '["shop"~"^(car_repair|electronics|mobile_phone)$"]',
}
const TINTS = ['#e3efe9', '#f6f0b8', '#dfe8f2', '#f2e1d8', '#e8e3f0', '#e4ecd4']
export const tint = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]
export const DAY = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA')
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const firstEmail = (v?: string | null) => (v ?? '').split(/[;,]/)[0].trim().toLowerCase()
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
export const ago = (iso?: string) => {
  const d = Math.floor((Date.now() - new Date(iso ?? Date.now()).getTime()) / 864e5)
  return d <= 0 ? 'Today' : d === 1 ? '1 day ago' : `${d} days ago`
}
export const DEFAULTS = { cap: 30, delay: 20, days: 5, sender: 'Mizumi', contact: '', territories: '', keep: false, cvLink: '', cvName: '',
  template: 'Hello {name},\n\nI am {sender}, a web developer. I could not find a website for your business, so I may have missed it. If you do not have one, I can build a simple page with your menu or services, hours and contact details.\n\nWould you like to see a sample?\n\n{sender}\n{contact}\nCV: {cv}',
  followup: 'Hello {name},\n\nA quick follow-up on my earlier message about a website for your business. If it is not useful, tell me and I will not write again.\n\n{sender}\n{contact}' }
export const FOOTER = "\n\nIf you do not want to hear from me, reply 'no' and I will not message you again."
export const fill = (t: string, name: string, s: any) => t.split('\n').filter((ln) => s.cvLink || !ln.includes('{cv}')).join('\n').replaceAll('{name}', name).replaceAll('{sender}', s.sender).replaceAll('{contact}', s.contact).replaceAll('{cv}', s.cvLink ?? '') + FOOTER
export const loadSettings = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('plufflow.settings') ?? '{}') } } catch { return DEFAULTS } }

export async function send(url: string, method: string, body?: unknown) {
  const res = await arkzenFetch(url, { method, body: body ? JSON.stringify(body) : undefined })
  if (!res.ok) throw new Error(`Request failed (${res.status}). Check that the backend and mail settings are running.`)
  return res.json()
}

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
export async function overpass(query: string, onWait?: (m: string) => void) {
  let last = 'Could not reach the map server'
  for (let round = 0; round < 3; round++) {
    for (const url of OVERPASS) {
      try {
        const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }) })
        if (res.status === 400) throw new Error('The map query was rejected (400).')
        if (res.ok) {
          const j = await res.json()
          if (!j.remark || (j.elements ?? []).length) return j
          last = 'The map server timed out on this area'
        } else last = res.status === 429 ? 'The map server is rate limiting you (429)' : `The map server answered ${res.status}`
      } catch (e: any) { if (String(e?.message).includes('rejected')) throw e }
    }
    onWait?.(`${last}. Retrying ${round + 1} of 3`)
    await sleep(4000 * (round + 1))
  }
  throw new Error(`${last}. Try a pin with a radius, a smaller area, or fewer business types.`)
}

export async function findPlaces(area: string, kind: string, km: number, wide: boolean, pin?: { lat: number; lon: number } | null, onWait?: (m: string) => void) {
  let center = pin ?? null
  let scope = '', where = ''
  if (center && !wide) {
    where = `(around:${km * 1000},${center.lat},${center.lon})`
  } else {
    const geo = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(area))
    if (!geo.ok) throw new Error('Area lookup failed. Wait a minute, then try again.')
    const spot = (await geo.json())[0]
    if (!spot) throw new Error('Area not found. Add the city or country to the name.')
    center = { lat: Number(spot.lat), lon: Number(spot.lon) }
    const useArea = wide && spot.osm_type === 'relation'
    scope = useArea ? `area(${3600000000 + Number(spot.osm_id)})->.a;` : ''
    where = useArea ? '(area.a)' : `(around:${km * 1000},${spot.lat},${spot.lon})`
  }
  const build = (sc: string, wh: string) => `[out:json][timeout:60];${sc}(node${KINDS[kind]}["name"]${wh};way${KINDS[kind]}["name"]${wh};);out center 500;`
  let json: any
  try { json = await overpass(build(scope, where), onWait) }
  catch (e) {
    if (!scope) throw e
    onWait?.('Area too heavy, searching 8 km around its center instead')
    json = await overpass(build('', `(around:8000,${center!.lat},${center!.lon})`), onWait)
  }
  const places = (json.elements ?? []).map((el: any) => {
    const t = el.tags ?? {}
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon
    return {
      osm_id: `${el.type}/${el.id}`, name: String(t.name).slice(0, 255), category: kind,
      address: [t['addr:housenumber'], t['addr:street'], t['addr:city']].filter(Boolean).join(' ').slice(0, 255) || null,
      phone: (t.phone ?? t['contact:phone'] ?? '').slice(0, 80) || null,
      email: firstEmail(t.email ?? t['contact:email']).slice(0, 160) || null,
      website: (t.website ?? t['contact:website'] ?? t['contact:facebook'] ?? '').slice(0, 255) || null,
      lat: lat == null ? null : Number(lat.toFixed(6)), lon: lon == null ? null : Number(lon.toFixed(6)),
    }
  })
  return { places, center }
}

export function decodeWorld(topo: any) {
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate
  const arcs = topo.arcs.map((a: number[][]) => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty] }) })
  const ring = (idx: number[]) => { const out: number[][] = []; idx.forEach((i) => { const a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse(); out.push(...(out.length ? a.slice(1) : a)) }); return out }
  const polysOf = (g: any): number[][][][] => (g.type === 'MultiPolygon' ? g.arcs : [g.arcs]).map((p: number[][]) => p.map(ring))
  const land = topo.objects.land.geometries.flatMap(polysOf)
  const countries = topo.objects.countries.geometries.map((g: any) => {
    const polys = polysOf(g)
    let at: any = null, best = -1
    polys.forEach((p: number[][][]) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
      const spans = p[0].some(([x]) => x > 150) && p[0].some(([x]) => x < -150)
      p[0].forEach(([x0r, y]) => { const x = spans && x0r < 0 ? x0r + 360 : x0r; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) })
      if ((x1 - x0) * (y1 - y0) > best) { best = (x1 - x0) * (y1 - y0); at = { lon: (((x0 + x1) / 2 + 540) % 360) - 180, lat: (y0 + y1) / 2 } }
    })
    return { name: g.properties?.name ?? '', polys, at }
  })
  return { land, countries }
}

const RAD = Math.PI / 180
export const merc = (lon: number, lat: number, S: number) => ({ x: ((lon + 180) / 360) * S, y: (0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / (2 * Math.PI)) * S })
export const unmerc = (x: number, y: number, S: number) => ({ lon: (x / S) * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / S))) / RAD })
export const toXY = (lon: number, lat: number, cam: any) => {
  const p = lat * RAD, p0 = cam.lat * RAD, dl = (lon - cam.lon) * RAD
  return { x: Math.cos(p) * Math.sin(dl), y: Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(dl), front: Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl) > 0 }
}
export const toLonLat = (x: number, y: number, cam: any) => {
  const r = Math.hypot(x, y)
  if (r > 1) return null
  const c = Math.asin(r), p0 = cam.lat * RAD
  const lat = r === 0 ? cam.lat : Math.asin(Math.cos(c) * Math.sin(p0) + (y * Math.sin(c) * Math.cos(p0)) / r) / RAD
  const lon = cam.lon + Math.atan2(x * Math.sin(c), r * Math.cos(p0) * Math.cos(c) - y * Math.sin(p0) * Math.sin(c)) / RAD
  return { lat, lon: ((lon + 540) % 360) - 180 }
}

const ortho = (lon: number, lat: number, cam: any) => {
  const p = lat * RAD, p0 = cam.lat * RAD, dl = (lon - cam.lon) * RAD
  return { x: Math.cos(p) * Math.sin(dl), y: Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(dl), z: Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl) }
}
export function ringPath(ctx: any, ring: number[][], g: any) {
  const v = ring.map(([lo, la]) => ortho(lo, la, g.cam))
  const s0 = v.findIndex((q) => q.z > 0)
  if (s0 < 0) return
  const w = [...v.slice(s0), ...v.slice(0, s0)]
  w.push(w[0])
  const cross = (a: any, b: any) => { const t = a.z / (a.z - b.z), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, m = Math.hypot(x, y) || 1; return { x: x / m, y: y / m } }
  const X = (q: any) => g.cx + q.x * g.R, Y = (q: any) => g.cy - q.y * g.R
  ctx.moveTo(X(w[0]), Y(w[0]))
  let prev = w[0], exit = 0
  for (let i = 1; i < w.length; i++) {
    const cur = w[i]
    if (prev.z > 0 && cur.z > 0) ctx.lineTo(X(cur), Y(cur))
    else if (prev.z > 0) { const c = cross(prev, cur); ctx.lineTo(X(c), Y(c)); exit = Math.atan2(c.y, c.x) }
    else if (cur.z > 0) {
      const c = cross(cur, prev), enter = Math.atan2(c.y, c.x)
      const d = ((enter - exit + Math.PI * 3) % (Math.PI * 2)) - Math.PI, steps = Math.max(1, Math.ceil(Math.abs(d) / 0.08))
      for (let k = 1; k <= steps; k++) { const a = exit + (d * k) / steps; ctx.lineTo(g.cx + Math.cos(a) * g.R, g.cy - Math.sin(a) * g.R) }
      ctx.lineTo(X(cur), Y(cur))
    }
    prev = cur
  }
  ctx.closePath()
}
export function paintLand(ctx: any, land: number[][][][], g: any) {
  ctx.beginPath()
  land.forEach((poly) => poly.forEach((rg) => ringPath(ctx, rg, g)))
  ctx.fill('evenodd')
}

export const GlobeView = ({ leads, camRef, night, dotScale, spin, shift, pin, selectedId, onPick, onPin }: any) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<any>(null)
  const tiles = useRef<Map<string, HTMLImageElement>>(new Map())
  const live = useRef<any>({})
  const [landError, setLandError] = useState(false)
  live.current = { leads, night, dotScale, spin, shift, pin, selectedId, onPick, onPin }

  useEffect(() => {
    fetch(LAND).then((r) => r.json()).then((t) => { world.current = decodeWorld(t) }).catch(() => setLandError(true))
  }, [])

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    let frame = 0, drag: any = null, w = 0, h = 0
    const size = () => {
      const r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
      w = r.width; h = r.height; el.width = w * dpr; el.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    const ro = new ResizeObserver(size); ro.observe(el)
    const base = () => (Math.min(w, h) / 2) * 0.84
    const geom = () => {
      const cam = camRef.current, cx = w / 2 + live.current.shift, cy = h / 2
      if (cam.map) { const S = 256 * 2 ** cam.z; return { cam, S, c: merc(cam.lon, cam.lat, S), cx, cy, R: 0 } }
      return { cam, R: base() * cam.zoom, cx, cy, S: 0, c: null as any }
    }
    const pt = (lon: number, lat: number, g: any, clamp = false) => {
      if (g.cam.map) {
        const m = merc(lon, lat, g.S), sx = g.cx + m.x - g.c.x, sy = g.cy + m.y - g.c.y
        return { sx, sy, front: sx > -20 && sx < w + 20 && sy > -20 && sy < h + 20, rad: 0 }
      }
      const q = toXY(lon, lat, g.cam)
      let x = q.x, y = q.y
      const rad = Math.hypot(x, y)
      if (!q.front && clamp) { x /= rad || 1; y /= rad || 1 }
      return { sx: g.cx + x * g.R, sy: g.cy - y * g.R, front: q.front, rad }
    }
    camRef.current.zoomBy = (dir: number) => {
      const c = camRef.current
      if (c.map) {
        c.z = Math.min(18.5, c.z + dir * 0.5)
        if (c.z < 4.3) { c.map = false; c.zoom = (256 * 2 ** c.z) / (2 * Math.PI) / base() }
      } else {
        c.zoom = Math.max(0.7, c.zoom * 1.15 ** dir)
        if (c.zoom >= 3.5) { c.map = true; c.z = Math.log2((2 * Math.PI * base() * c.zoom) / 256) }
      }
    }
    const tile = (z: number, x: number, y: number) => {
      const key = `${z}/${x}/${y}`
      let img = tiles.current.get(key)
      if (!img) {
        img = new Image(); img.src = `${TILE}/${key}.png`; tiles.current.set(key, img)
        if (tiles.current.size > 400) tiles.current.delete(tiles.current.keys().next().value as string)
      }
      return img.complete && img.naturalWidth ? img : null
    }

    const draw = () => {
      const L = live.current, g = geom(), cam = g.cam, dark = L.night
      if (!drag && cam.goal) {
        const gl = cam.goal, dl = ((gl.lon - cam.lon + 540) % 360) - 180
        cam.lon += dl * 0.1; cam.lat += (gl.lat - cam.lat) * 0.1
        let zd = 0
        if (gl.z) {
          if (cam.map) { zd = gl.z - cam.z; cam.z += zd * 0.08 }
          else { zd = 1; cam.zoom += (3.6 - cam.zoom) * 0.08; if (cam.zoom >= 3.5) cam.zoomBy(1) }
        }
        if (Math.abs(dl) < 0.05 && Math.abs(gl.lat - cam.lat) < 0.05 && Math.abs(zd) < 0.05) cam.goal = null
      } else if (!drag && L.spin && !cam.map) cam.lon += 0.08
      ctx.clearRect(0, 0, w, h)
      const rects: number[][] = []
      const label = (txt: string, x: number, y: number, font: string, color: string, halo = false) => {
        ctx.font = font
        const tw = ctx.measureText(txt).width, r = [x - tw / 2 - 3, y - 8, x + tw / 2 + 3, y + 8]
        if (rects.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) return
        rects.push(r); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        if (halo) { ctx.lineWidth = 3; ctx.strokeStyle = '#fdfdfd'; ctx.strokeText(txt, x, y) }
        ctx.fillStyle = color; ctx.fillText(txt, x, y)
      }

      if (cam.map) {
        ctx.fillStyle = '#e9e9e5'; ctx.fillRect(0, 0, w, h)
        const tz = Math.min(19, Math.max(0, Math.round(cam.z))), n = 2 ** tz, ts = g.S / n
        const x0 = Math.floor((g.c.x - g.cx) / ts), x1 = Math.floor((g.c.x - g.cx + w) / ts)
        const y0 = Math.max(0, Math.floor((g.c.y - g.cy) / ts)), y1 = Math.min(n - 1, Math.floor((g.c.y - g.cy + h) / ts))
        for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
          const img = tile(tz, ((tx % n) + n) % n, ty)
          if (img) ctx.drawImage(img, g.cx + tx * ts - g.c.x, g.cy + ty * ts - g.c.y, ts + 0.6, ts + 0.6)
        }
        if (dark) { ctx.fillStyle = 'rgba(17,17,17,0.45)'; ctx.fillRect(0, 0, w, h) }
      } else {
        ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R, 0, 7); ctx.fillStyle = dark ? '#1b1f1d' : '#cfe4dc'; ctx.fill()
        ctx.strokeStyle = dark ? '#2c332f' : '#b9d4ca'; ctx.lineWidth = 1
        for (let lat = -60; lat <= 60; lat += 30) { ctx.beginPath(); let on = false; for (let lon = -180; lon <= 180; lon += 5) { const p = pt(lon, lat, g); if (p.front) { on ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy); on = true } else on = false } ctx.stroke() }
        for (let lon = -180; lon < 180; lon += 30) { ctx.beginPath(); let on = false; for (let lat = -85; lat <= 85; lat += 5) { const p = pt(lon, lat, g); if (p.front) { on ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy); on = true } else on = false } ctx.stroke() }
        const wd = world.current
        if (wd) {
          ctx.fillStyle = dark ? '#38403c' : '#fdfdfd'; paintLand(ctx, wd.land, g)
          ctx.strokeStyle = dark ? '#4b544f' : '#c9d6d0'; ctx.lineWidth = 0.7; ctx.beginPath()
          wd.countries.forEach((c: any) => c.polys.forEach((poly: number[][][]) => poly.forEach((rg) => { let on = false; rg.forEach(([lo, la]) => { const p = pt(lo, la, g); if (p.front) { on ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy); on = true } else on = false }) })))
          ctx.stroke()
        }
      }

      const r = Math.max(2.5, 4 * L.dotScale) + (cam.map ? 2 : 0)
      const vis: any[] = []
      L.leads.forEach((l: any) => {
        if (l.lat == null || l.lon == null || l.status === 'skip') return
        const p = pt(Number(l.lon), Number(l.lat), g)
        if (!p.front) return
        vis.push({ l, p })
        ctx.beginPath(); ctx.arc(p.sx, p.sy, l.id === L.selectedId ? r * 1.8 : r, 0, 7)
        ctx.fillStyle = DOT[l.status] ?? '#f3e94b'; ctx.fill()
        ctx.lineWidth = Number(l.starred) ? 2.5 : 1; ctx.strokeStyle = dark && !cam.map ? '#fdfdfd' : '#111111'; ctx.stroke()
      })

      if (cam.map) {
        if (cam.z >= 13) vis.slice(0, 120).forEach(({ l, p }: any) => label(String(l.name), p.sx + 10 + String(l.name).length * 2.8, p.sy, '600 12px Figtree, sans-serif', '#111111', true))
        ctx.font = '11px Figtree, sans-serif'; const at = '© OpenStreetMap contributors', tw = ctx.measureText(at).width
        ctx.fillStyle = 'rgba(253,253,253,0.85)'; ctx.fillRect(w - tw - 16, h - 22, tw + 12, 18)
        ctx.fillStyle = '#111111'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(at, w - tw - 10, h - 13)
      } else {
        const wd = world.current, txt = dark ? '#e4e4e4' : '#2b2b2b'
        if (wd && cam.zoom >= 1.4) wd.countries.forEach((c: any) => {
          if (!c.at) return
          const p = pt(c.at.lon, c.at.lat, g)
          if (p.front && p.rad < 0.9) label(c.name.toUpperCase(), p.sx, p.sy, `600 ${Math.min(13, 8 + cam.zoom * 1.3)}px Figtree, sans-serif`, txt)
        })
        if (cam.zoom >= 2.2) CITIES.forEach((c) => {
          const p = pt(c.lon, c.lat, g)
          if (!p.front || p.rad > 0.93) return
          ctx.beginPath(); ctx.arc(p.sx, p.sy, 2.5, 0, 7); ctx.fillStyle = txt; ctx.fill()
          label(c.n, p.sx, p.sy + 12, '12px Figtree, sans-serif', txt)
        })
        ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R, 0, 7); ctx.lineWidth = 1.5; ctx.strokeStyle = '#111111'; ctx.stroke()
      }
      if (L.pin) { const p = pt(L.pin.lon, L.pin.lat, g); if (p.front) { ctx.beginPath(); ctx.arc(p.sx, p.sy, 9, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#111111'; ctx.stroke(); ctx.beginPath(); ctx.arc(p.sx, p.sy, 2.5, 0, 7); ctx.fillStyle = '#111111'; ctx.fill() } }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)

    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: 0 } }
    const move = (e: PointerEvent) => {
      if (!drag) return
      const g = geom(), dx = e.clientX - drag.x, dy = e.clientY - drag.y
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); g.cam.goal = null
      if (g.cam.map) {
        const n = unmerc(g.c.x - dx, g.c.y - dy, g.S)
        g.cam.lon = n.lon; g.cam.lat = Math.max(-84, Math.min(84, n.lat))
      } else {
        g.cam.lon = ((g.cam.lon - (dx / g.R) / RAD * 0.9 + 540) % 360) - 180
        g.cam.lat = Math.max(-85, Math.min(85, g.cam.lat + (dy / g.R) / RAD * 0.9))
      }
    }
    const up = (e: PointerEvent) => {
      if (!drag) return
      const moved = drag.moved; drag = null
      if (moved > 6) return
      const g = geom(), r = el.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top
      let best: any = null, bd = 14
      live.current.leads.forEach((l: any) => {
        if (l.lat == null || l.status === 'skip') return
        const p = pt(Number(l.lon), Number(l.lat), g), d = Math.hypot(p.sx - px, p.sy - py)
        if (p.front && d < bd) { bd = d; best = l }
      })
      if (best) return live.current.onPick(best.id)
      const ll = g.cam.map ? unmerc(g.c.x + px - g.cx, g.c.y + py - g.cy, g.S) : toLonLat((px - g.cx) / g.R, -(py - g.cy) / g.R, g.cam)
      if (ll) live.current.onPin(ll)
    }
    const wheel = (e: WheelEvent) => { e.preventDefault(); camRef.current.zoomBy(-Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 120)) }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('wheel', wheel, { passive: false })
    return () => { cancelAnimationFrame(frame); ro.disconnect(); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('wheel', wheel) }
  }, [])

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <canvas ref={canvas} role="img" aria-label="Interactive globe with saved businesses. Drag to rotate, scroll to zoom into a street map, click to drop a search pin." style={{ width: '100%', height: '100%', display: 'block', cursor: 'grab' }} />
      {landError && <p style={{ position: 'absolute', bottom: 8, left: 8 }}>Country outlines could not load. Dots and street maps still work.</p>}
    </div>
  )
}

export const Acc = ({ id, open, setOpen, icon: Icon, color, title, sub, children }: any) => (
  <section className="pf-card0">
    <button className="pf-acc" aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>
      <span className="pf-sw" style={{ background: color }}><Icon size={18} aria-hidden /></span>
      <span style={{ flex: 1 }}><strong style={{ display: 'block' }}>{title}</strong><span className="pf-sub">{sub}</span></span>
      {open === id ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
    </button>
    {open === id && <div className="pf-stack">{children}</div>}
  </section>
)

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

export const toCsv = (rows: any[]) => {
  const cols = ['name', 'category', 'status', 'email', 'phone', 'website', 'address', 'lat', 'lon', 'follow_up', 'notes']
  const esc = (v: any) => `"${String(v ?? '').replaceAll('"', '""')}"`
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
}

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
    <div className="pf pf-frame" style={{ display: 'grid', placeItems: 'center' }}>
      <form onSubmit={submit} className="pf-login">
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
            <div className="pf-scroll" style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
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
            <div className="pf-scroll">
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
/* @arkzen:web:page:dashboard:end */
