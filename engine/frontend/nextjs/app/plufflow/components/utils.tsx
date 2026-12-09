// ============================================================
// ARKZEN GENERATED UTILITIES — plufflow
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:23:10.625Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Filter, Globe as GlobeIcon, LogOut, Mail, MapPin, Maximize, Minus, Moon, Plus, Plus as PlusIcon, Radar, Search, Send, Star, Sun, Upload, Zap } from 'lucide-react'

import { DEFAULTS, FOOTER, KINDS, OVERPASS, RAD, TINTS } from './constants'

export const tint = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const firstEmail = (v?: string | null) => (v ?? '').split(/[;,]/)[0].trim().toLowerCase()

export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

export const ago = (iso?: string) => {
  const d = Math.floor((Date.now() - new Date(iso ?? Date.now()).getTime()) / 864e5)
  return d <= 0 ? 'Today' : d === 1 ? '1 day ago' : `${d} days ago`
}

export const fill = (t: string, name: string, s: any) => t.split('\n').filter((ln) => s.cvLink || !ln.includes('{cv}')).join('\n').replaceAll('{name}', name).replaceAll('{sender}', s.sender).replaceAll('{contact}', s.contact).replaceAll('{cv}', s.cvLink ?? '') + FOOTER

export const loadSettings = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('plufflow.settings') ?? '{}') } } catch { return DEFAULTS } }

export async function send(url: string, method: string, body?: unknown) {
  const res = await arkzenFetch(url, { method, body: body ? JSON.stringify(body) : undefined })
  if (!res.ok) throw new Error(`Request failed (${res.status}). Check that the backend and mail settings are running.`)
  return res.json()
}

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

export const ortho = (lon: number, lat: number, cam: any) => {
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

export const toCsv = (rows: any[]) => {
  const cols = ['name', 'category', 'status', 'email', 'phone', 'website', 'address', 'lat', 'lon', 'follow_up', 'notes']
  const esc = (v: any) => `"${String(v ?? '').replaceAll('"', '""')}"`
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
}
