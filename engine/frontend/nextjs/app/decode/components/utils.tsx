// ============================================================
// ARKZEN GENERATED UTILITIES — decode
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.637Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './types'

import { INITIAL_SECTIONS, SECTION_KINDS, TEMPLATES } from './constants'

export function isCanvasSection(value: unknown): value is CanvasSection {
  if (typeof value !== 'object' || value === null) return false
  const section = value as Record<string, unknown>
  return (
    typeof section.id === 'string' &&
    typeof section.kind === 'string' &&
    SECTION_KINDS.some(kind => kind === section.kind) &&
    typeof section.label === 'string' &&
    typeof section.title === 'string' &&
    typeof section.body === 'string' &&
    isHexColor(section.accent) &&
    isHexColor(section.background) &&
    typeof section.fontSize === 'number' &&
    section.fontSize >= 10 &&
    section.fontSize <= 100 &&
    (section.align === 'left' || section.align === 'center') &&
    typeof section.visible === 'boolean' &&
    (section.imageUrl === undefined || (typeof section.imageUrl === 'string' && isSafeImageUrl(section.imageUrl)))
  )
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
}

export function isSafeImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(value)
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isSitePage(value: unknown): value is SitePage {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    Array.isArray(value.sections) &&
    value.sections.length > 0 &&
    value.sections.every(isCanvasSection)
}

export function isProjectAsset(value: unknown): value is ProjectAsset {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.mimeType === 'string' &&
    value.mimeType.startsWith('image/') &&
    typeof value.dataUrl === 'string' &&
    isSafeImageUrl(value.dataUrl) &&
    typeof value.createdAt === 'string'
}

export function isProjectRevision(value: unknown): value is ProjectRevision {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.createdAt === 'string' &&
    Array.isArray(value.pages) &&
    value.pages.every(isSitePage)
}

export function isProjectComment(value: unknown): value is ProjectComment {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.author === 'string' &&
    typeof value.body === 'string' &&
    typeof value.createdAt === 'string'
}

export function parseProjectDocument(raw: string): ProjectDocument {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('This project has unreadable design data. It was not changed.')
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.pages) || !parsed.pages.every(isSitePage)) {
    throw new Error('This project has an unsupported design format. It was not changed.')
  }
  const assets = parsed.assets === undefined ? [] : parsed.assets
  const revisions = parsed.revisions === undefined ? [] : parsed.revisions
  const comments = parsed.comments === undefined ? [] : parsed.comments
  if (
    !Array.isArray(assets) || !assets.every(isProjectAsset) ||
    !Array.isArray(revisions) || !revisions.every(isProjectRevision) ||
    !Array.isArray(comments) || !comments.every(isProjectComment)
  ) {
    throw new Error('This project contains invalid saved items. It was not changed.')
  }
  return {
    version: 1,
    pages: parsed.pages,
    assets,
    revisions,
    comments,
    outputFormat: parsed.outputFormat === 'html' ? 'html' : 'react',
  }
}

export function createDefaultDocument(templateId = 'studio'): ProjectDocument {
  const template = TEMPLATES.find(option => option.id === templateId) ?? TEMPLATES[0]
  const sections = INITIAL_SECTIONS.map(section => section.kind === 'hero'
    ? { ...section, title: template.title, body: template.body, accent: template.accent, background: template.background }
    : { ...section, accent: template.accent })
  return {
    version: 1,
    pages: [{ id: 'home', name: 'Home', sections }],
    assets: [],
    revisions: [],
    comments: [],
    outputFormat: 'react',
  }
}

export async function decodeApi(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await arkzenFetch(`/api/decode${path}`, options)
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error(response.ok
      ? 'The server returned an unreadable response.'
      : `The request failed with status ${response.status}.`)
  }
  if (!response.ok) {
    const message = isRecord(payload) && typeof payload.message === 'string'
      ? payload.message
      : `The request failed with status ${response.status}.`
    throw new Error(message)
  }
  return payload
}

export function isDecodeProject(value: unknown): value is DecodeProject {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.user_id === 'number' &&
    typeof value.name === 'string' &&
    (typeof value.description === 'string' || value.description === null) &&
    (typeof value.workspace === 'string' || value.workspace === null) &&
    typeof value.data === 'string' &&
    typeof value.is_public === 'boolean' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

export function getProjectFromPayload(payload: unknown): DecodeProject {
  const candidate = isRecord(payload) && !('id' in payload) ? payload.data : payload
  if (!isDecodeProject(candidate)) throw new Error('The server returned an invalid project record.')
  return candidate
}

export function getProjectsFromPayload(payload: unknown): DecodeProject[] {
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeProject)) {
    throw new Error('The server returned an invalid project list.')
  }
  return rows
}

export async function loadDecodeProjects(): Promise<DecodeProject[]> {
  return getProjectsFromPayload(await decodeApi('/projects'))
}

export async function updateDecodeProject(
  id: number,
  changes: Partial<Pick<DecodeProject, 'workspace' | 'data'>>,
): Promise<DecodeProject> {
  const payload = await decodeApi(`/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
  return getProjectFromPayload(payload)
}

export function getEditorPreferences(): EditorPreferences {
  const defaults: EditorPreferences = { viewport: 'desktop', mode: 'design' }
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem('decode:editor-preferences')
    if (!raw) return defaults
    const value: unknown = JSON.parse(raw)
    if (
      isRecord(value) &&
      (value.viewport === 'desktop' || value.viewport === 'tablet' || value.viewport === 'mobile') &&
      (value.mode === 'design' || value.mode === 'code')
    ) return { viewport: value.viewport, mode: value.mode }
    window.localStorage.removeItem('decode:editor-preferences')
  } catch {
    return defaults
  }
  return defaults
}

export function saveEditorPreferences(preferences: EditorPreferences): void {
  try {
    window.localStorage.setItem('decode:editor-preferences', JSON.stringify(preferences))
  } catch {
    throw new Error('Your browser could not save these preferences.')
  }
}

export function isDecodeFeedback(value: unknown): value is DecodeFeedback {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.category === 'string' &&
    typeof value.message === 'string' &&
    typeof value.status === 'string' &&
    typeof value.created_at === 'string'
}

export function getFeedbackFromPayload(payload: unknown): DecodeFeedback[] {
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeFeedback)) {
    throw new Error('The server returned an invalid feedback list.')
  }
  return rows
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character] ?? character))
}

export function downloadText(filename: string, content: string, mimeType: string): void {
  const url = window.URL.createObjectURL(new Blob([content], { type: mimeType }))
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
}

export function makeSection(kind: SectionKind): CanvasSection {
  const presets: Record<Exclude<SectionKind, 'nav'>, Omit<CanvasSection, 'id' | 'kind' | 'visible'>> = {
    hero: {
      label: 'Hero section',
      title: 'A good place to begin.',
      body: 'Introduce the idea behind your page in a few clear words.',
      accent: '#2858d8',
      background: '#edf2ff',
      fontSize: 52,
      align: 'left',
    },
    story: {
      label: 'Text block',
      title: 'Made with intention.',
      body: 'Share the details that make this work meaningful.',
      accent: '#2858d8',
      background: '#ffffff',
      fontSize: 40,
      align: 'left',
    },
    gallery: {
      label: 'Collection',
      title: 'A few favorites.',
      body: 'A considered selection, with room for each piece to speak.',
      accent: '#2858d8',
      background: '#ffffff',
      fontSize: 38,
      align: 'left',
    },
    cta: {
      label: 'Call to action',
      title: 'Make it yours.',
      body: 'Give visitors one clear next step.',
      accent: '#2858d8',
      background: '#e6edff',
      fontSize: 42,
      align: 'center',
    },
  }
  const preset = kind === 'nav' ? presets.story : presets[kind]
  return { ...preset, id: `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, kind, visible: true }
}

export function makeJsx(sections: CanvasSection[]): string {
  const blocks = sections.filter(section => section.visible).map(section => {
    const title = JSON.stringify(section.title)
    const body = JSON.stringify(section.body)
    const background = JSON.stringify(section.background)
    const accent = JSON.stringify(section.accent)

    if (section.kind === 'nav') {
      return `      <header className="site-nav" style={{ backgroundColor: ${background}, '--accent': ${accent}, '--heading-size': ${JSON.stringify(`${section.fontSize}px`)} } as React.CSSProperties}>
        <a className="site-logo" href="/">{${title}}</a>
        <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
        <a className="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
      </header>`
    }

    const tag = section.kind === 'hero' ? 'hero' : section.kind === 'gallery' ? 'collection' : section.kind
    const headingTag = section.kind === 'hero' ? 'h1' : 'h2'
    const galleryItems = ['Mizu cup', 'Asa vase', 'Nagi bowl'].map((name, index) => (
      `          <article className="collection-item">
            <div className="collection-art collection-art--${index + 1}" aria-hidden="true"></div>
            <span>${name}</span>
          </article>`
    )).join('\n')
    const heroArt = section.imageUrl && isSafeImageUrl(section.imageUrl)
      ? `<img className="hero-image" src={${JSON.stringify(section.imageUrl)}} alt="" />`
      : `<div className="hero-art-sun"></div>
          <div className="hero-vase"><span></span></div>
          <div className="hero-art-caption">FORM 04 <span>STONEWARE / 2025</span></div>`
    const extra = section.kind === 'hero'
      ? `\n        <div className="hero-art" aria-hidden="true">
          ${heroArt}
        </div>`
      : section.kind === 'gallery'
        ? `\n        <div className="collection-grid">\n${galleryItems}\n        </div>`
        : section.kind === 'cta'
          ? `\n        <a className="action-link" href="#collection">Find your piece <span aria-hidden="true">→</span></a>`
          : ''
    const eyebrow = JSON.stringify(section.kind === 'hero' ? 'A quieter kind of form' : section.label)

    return `      <section id="${tag}" className="site-section site-section--${tag}" style={{ backgroundColor: ${background}, '--accent': ${accent}, '--heading-size': ${JSON.stringify(`${section.fontSize}px`)}, textAlign: ${JSON.stringify(section.align)} } as React.CSSProperties}>
        <p className="section-label">{${eyebrow}}</p>
        <${headingTag}>{${title}}</${headingTag}>
        <p className="section-copy">{${body}}</p>${extra}
      </section>`
  })

  const generatedCssImport = ['import', "'./page.css'"].join(' ')

  return `import React from 'react'
${generatedCssImport}

export default function SiteHomePage() {
  return (
    <main className="studio-page">
${blocks.join('\n')}
    </main>
  )
}`
}

export function makeCss(): string {
  return `.studio-page {
  color: #242621;
  font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif;
  margin: 0 auto;
  max-width: 1120px;
}

.site-nav {
  align-items: center;
  display: flex;
  justify-content: space-between;
  padding: 24px clamp(20px, 5vw, 64px);
}

.site-nav nav {
  display: flex;
  gap: 28px;
}

.site-nav a,
.action-link {
  color: inherit;
  text-decoration: none;
}

.site-logo {
  font-size: var(--heading-size, 22px);
  font-weight: 700;
  letter-spacing: -0.06em;
}

.site-section {
  padding: clamp(52px, 8vw, 104px) clamp(20px, 8vw, 112px);
}

.site-section--hero {
  min-height: 440px;
  padding-right: 42%;
  position: relative;
}

.site-section h1,
.site-section h2 {
  font-size: var(--heading-size, 52px);
  letter-spacing: -0.055em;
  line-height: 1.04;
  margin: 14px 0;
  max-width: 720px;
}

.section-label {
  color: var(--accent, #2858d8);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.section-copy {
  color: #66675f;
  line-height: 1.7;
  max-width: 480px;
}

.hero-art {
  align-items: center;
  background: #dfe6f3;
  bottom: 8%;
  display: flex;
  justify-content: center;
  overflow: hidden;
  position: absolute;
  right: 6%;
  top: 8%;
  width: 32%;
}

.hero-art::before {
  border: 1px solid #fff9;
  border-radius: 50%;
  content: "";
  height: 170px;
  position: absolute;
  right: -32px;
  top: -54px;
  width: 170px;
}

.hero-art-sun {
  background: #f0c99b;
  border-radius: 50%;
  height: 90px;
  position: absolute;
  right: 22%;
  top: 18%;
  width: 90px;
}

.hero-vase {
  background: linear-gradient(110deg, #8b9db9, #b8c2d2 55%, #798aa6);
  border-radius: 38% 38% 24% 24% / 25% 25% 10% 10%;
  bottom: 20%;
  height: 47%;
  position: absolute;
  width: 38%;
}

.hero-vase::before {
  background: #8293ac;
  border-radius: 35% 35% 0 0;
  content: "";
  height: 14%;
  left: 33%;
  position: absolute;
  top: -10%;
  width: 34%;
}

.hero-vase::after {
  background: #6f809a;
  border-radius: 50%;
  content: "";
  height: 9px;
  left: 0;
  position: absolute;
  right: 0;
  top: -2px;
}

.hero-vase span {
  background: #ffffff24;
  border-radius: 50%;
  height: 57%;
  left: 18%;
  position: absolute;
  top: 22%;
  width: 8%;
}

.hero-art-caption {
  bottom: 12px;
  color: #5d6b82;
  display: flex;
  font-size: 7px;
  justify-content: space-between;
  left: 12px;
  letter-spacing: .1em;
  position: absolute;
  right: 12px;
}

.hero-art-caption span { color: #78869d; }

.collection-grid {
  display: grid;
  gap: 11px;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 26px;
}

.collection-item {
  color: #5c605b;
  display: flex;
  flex-direction: column;
  font-size: 9px;
  gap: 8px;
}

.collection-art {
  align-items: center;
  background: #e9e5db;
  display: flex;
  height: 92px;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

.collection-art::before {
  background: linear-gradient(115deg, #b9a995, #d6c9b8 60%, #ad9c87);
  content: "";
  height: 46px;
  position: absolute;
  width: 42px;
}

.collection-art--1::before { border-radius: 25% 25% 35% 35%; }
.collection-art--1::after { background: #b7a792; border-radius: 50%; content: ""; height: 7px; position: absolute; top: 23px; width: 19px; }
.collection-art--2 { background: #e8ebee; }
.collection-art--2::before { background: linear-gradient(105deg, #778ba9, #a5b2c3 58%, #687b99); border-radius: 30% 30% 16% 16% / 16% 16% 8% 8%; height: 55px; width: 38px; }
.collection-art--3 { background: #edf0e9; }
.collection-art--3::before { background: linear-gradient(115deg, #9aab96, #bdc5b4 60%, #879483); border-radius: 50% 50% 42% 42%; height: 33px; width: 58px; }

.action-link {
  background: var(--accent, #2858d8);
  border-radius: 999px;
  color: #fff;
  display: inline-flex;
  gap: 14px;
  margin-top: 20px;
  padding: 13px 20px;
}

.site-section--cta h2,
.site-section--cta .section-copy { margin-left: auto; margin-right: auto; }

@media (max-width: 640px) {
  .site-nav nav { display: none; }
  .site-section--hero { min-height: 360px; padding-right: 43%; }
  .collection-grid { gap: 8px; }
}`
}

export function makeHtml(sections: CanvasSection[]): string {
  const markup = sections.filter(section => section.visible).map(section => {
    const tag = section.kind === 'nav' ? 'header' : 'section'
    if (section.kind === 'nav') {
      return `<header class="site-nav" style="background-color:${section.background};--accent:${section.accent}">
  <a class="site-logo" href="#">${escapeHtml(section.title)}</a>
  <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
  <a class="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
</header>`
    }
    const id = section.kind === 'gallery' ? 'collection' : section.kind
    const heading = section.kind === 'hero' ? 'h1' : 'h2'
    const image = section.imageUrl && isSafeImageUrl(section.imageUrl)
      ? `<img class="hero-image" src="${escapeHtml(section.imageUrl)}" alt="">`
      : '<div class="hero-art-sun"></div><div class="hero-vase"><span></span></div>'
    const gallery = section.kind === 'gallery'
      ? '<div class="collection-grid"><article class="collection-item">Selected project 01</article><article class="collection-item">Selected project 02</article><article class="collection-item">Selected project 03</article></div>'
      : ''
    const action = section.kind === 'hero' || section.kind === 'cta'
      ? '<a class="action-link" href="#collection">Explore the work <span aria-hidden="true">→</span></a>'
      : ''
    return `<section id="${id}" class="site-section site-section--${section.kind}" style="background-color:${section.background};--accent:${section.accent};--heading-size:${section.fontSize}px;text-align:${section.align}">
  <p class="section-label">${escapeHtml(section.label)}</p>
  <${heading}>${escapeHtml(section.title)}</${heading}>
  <p class="section-copy">${escapeHtml(section.body)}</p>
  ${section.kind === 'hero' ? `<div class="hero-art" aria-hidden="true">${image}</div>` : ''}
  ${gallery}
  ${action}
</section>`
  })
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Designed with DeCode</title>
  <link rel="stylesheet" href="page.css">
</head>
<body>
  <main class="studio-page">
${markup.join('\n')}
  </main>
</body>
</html>`
}

export function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export async function createDecodeProject(template: TemplateDefinition, name = template.name): Promise<DecodeProject> {
  const payload = await decodeApi('/projects', {
    method: 'POST',
    body: JSON.stringify({
      name,
      description: template.description,
      workspace: 'Personal',
      data: JSON.stringify(createDefaultDocument(template.id)),
      is_public: false,
    }),
  })
  return getProjectFromPayload(payload)
}
