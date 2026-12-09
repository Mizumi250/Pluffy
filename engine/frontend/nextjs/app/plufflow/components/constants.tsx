// ============================================================
// ARKZEN GENERATED SHARED CONSTANTS — plufflow
// Source: @arkzen:components (plufflow)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:57.111Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Ban, Bell, FolderOpen, Home, Mail, Search, Send, Star } from 'lucide-react'


export const API = '/api/plufflow/leads'

export const MAIL = '/api/plufflow/mail'

export const STATUS: Record<string, string> = { new: 'To contact', contacted: 'Contacted', replied: 'Replied', client: 'Client', skip: 'Do not contact' }

export const KINDS: Record<string, string> = {
  cafe: '["amenity"="cafe"]', restaurant: '["amenity"~"^(restaurant|fast_food)$"]', bakery: '["shop"="bakery"]',
  salon: '["shop"~"^(hairdresser|beauty)$"]', shop: '["shop"]', clinic: '["amenity"~"^(clinic|dentist)$"]',
  hotel: '["tourism"~"^(hotel|guest_house|hostel)$"]', gym: '["leisure"="fitness_centre"]', repair: '["shop"~"^(car_repair|electronics|mobile_phone)$"]',
}

export const TINTS = ['#ececfa', '#e3f1fa', '#f9ead9', '#e4f2e7', '#fae6ec', '#f3ecd9']

export const DAY = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA')

export const DEFAULTS = { cap: 30, delay: 20, days: 5, sender: 'Mizumi', contact: '',
  template: 'Hello {name},\n\nI am {sender}, a web developer. I could not find a website for your business, so I may have missed it. If you do not have one, I can build a simple page with your menu or services, hours and contact details.\n\nWould you like to see a sample?\n\n{sender}\n{contact}' }

export const FOOTER = "\n\nIf you do not want to hear from me, reply 'no' and I will not message you again."
