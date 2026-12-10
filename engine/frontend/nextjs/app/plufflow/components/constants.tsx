// ============================================================
// ARKZEN GENERATED SHARED CONSTANTS — plufflow
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:50.133Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Filter, Globe as GlobeIcon, LogOut, Mail, MapPin, Maximize, Minus, Moon, Plus, Plus as PlusIcon, Radar, Search, Send, Star, Sun, Upload, Zap } from 'lucide-react'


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

export const TINTS = ['#e3efe9', '#f6f0b8', '#dfe8f2', '#f2e1d8', '#e8e3f0', '#e4ecd4']

export const DAY = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA')

export const DEFAULTS = { cap: 30, delay: 20, days: 5, sender: 'Mizumi', contact: '', territories: '', keep: false, cvLink: '', cvName: '',
  template: 'Hello {name},\n\nI am {sender}, a web developer. I could not find a website for your business, so I may have missed it. If you do not have one, I can build a simple page with your menu or services, hours and contact details.\n\nWould you like to see a sample?\n\n{sender}\n{contact}\nCV: {cv}',
  followup: 'Hello {name},\n\nA quick follow-up on my earlier message about a website for your business. If it is not useful, tell me and I will not write again.\n\n{sender}\n{contact}' }

export const FOOTER = "\n\nIf you do not want to hear from me, reply 'no' and I will not message you again."

export const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']

export const RAD = Math.PI / 180
