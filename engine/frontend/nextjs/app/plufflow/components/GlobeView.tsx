'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — GlobeView
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:51:31.552Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Filter, Globe as GlobeIcon, LogOut, Mail, MapPin, Maximize, Minus, Moon, Plus, Plus as PlusIcon, Radar, Search, Send, Star, Sun, Upload, Zap } from 'lucide-react'
import { CITIES, DOT, LAND, RAD, TILE } from './constants'
import { decodeWorld, fill, merc, toLonLat, toXY, unmerc } from './utils'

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
        c.zoom = Math.max(0.7, c.zoom * (dir > 0 ? 1.15 : 0.87))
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
          ctx.beginPath()
          wd.land.forEach((poly: number[][][]) => poly.forEach((rg) => rg.forEach(([lo, la], i) => { const p = pt(lo, la, g, true); i ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy) })))
          ctx.fillStyle = dark ? '#38403c' : '#fdfdfd'; ctx.fill('evenodd')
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
    const wheel = (e: WheelEvent) => { e.preventDefault(); camRef.current.zoomBy(e.deltaY < 0 ? 1 : -1) }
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
