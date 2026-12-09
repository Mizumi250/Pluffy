// ============================================================
// ARKZEN GENERATED UTILITIES — plufflow
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:57.116Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Ban, Bell, FolderOpen, Home, Mail, Search, Send, Star } from 'lucide-react'

import { DEFAULTS, FOOTER, KINDS, TINTS } from './constants'

export const tint = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const firstEmail = (v?: string | null) => (v ?? '').split(/[;,]/)[0].trim().toLowerCase()

export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

export const ago = (iso?: string) => {
  const d = Math.floor((Date.now() - new Date(iso ?? Date.now()).getTime()) / 864e5)
  return d <= 0 ? 'Today' : d === 1 ? '1 day ago' : `${d} days ago`
}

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
