'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/share
// Layout: guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:17.002Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { decodeApi, downloadText, isRecord, makeHtml, parseProjectDocument } from '../components/utils'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:share)
const DecodeSharePage = () => {
  const [projectName, setProjectName] = useState('')
  const [pages, setPages] = useState<SitePage[]>([])
  const [activePageId, setActivePageId] = useState('')
  const [viewport, setViewport] = useState<Viewport>('desktop')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const activePage = pages.find(page => page.id === activePageId) ?? pages[0]
  const frameWidth = viewport === 'desktop' ? 920 : viewport === 'tablet' ? 680 : 390
  const exportHtml = () => {
    try {
      downloadText(`${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'decode-site'}.html`, makeHtml(activePage?.sections ?? []), 'text/html;charset=utf-8')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The HTML file could not be downloaded.')
    }
  }

  useEffect(() => {
    let active = true
    const rawId = new URLSearchParams(window.location.search).get('project')
    const projectId = Number(rawId)
    if (!rawId || !Number.isSafeInteger(projectId) || projectId < 1) {
      setError('This preview link is incomplete.')
      setLoading(false)
      return () => { active = false }
    }
    decodeApi(`/public/${projectId}`)
      .then(payload => {
        if (!isRecord(payload) || typeof payload.name !== 'string' || typeof payload.data !== 'string') {
          throw new Error('The server returned an invalid public project.')
        }
        const document = parseProjectDocument(payload.data)
        if (!active) return
        setProjectName(payload.name)
        setPages(document.pages)
        setActivePageId(document.pages[0].id)
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'This public preview could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) return <main className="decode-loading"><span className="decode-live-dot" />Loading public preview…</main>
  if (error || !activePage) return <main className="decode-error"><img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" /><h1>Preview unavailable</h1><p>{error ?? 'This project has no pages to preview.'}</p><Link className="decode-primary-button" href="/decode">Visit DeCode <ArrowRight size={14} /></Link></main>

  return (
    <main className="decode-app">
      <header className="decode-topbar">
        <Link className="decode-brand" href="/decode"><img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" /><span className="decode-brand-name">DeCode</span></Link>
        <div className="decode-top-divider" />
        <strong className="decode-public-title">{projectName}</strong>
        <div className="decode-top-spacer" />
        <span className="decode-live-tag"><Globe2 size={13} /> Public preview</span>
        <button className="decode-primary-button" type="button" onClick={exportHtml}><Download size={14} /> Export HTML</button>
      </header>
      <div className="decode-modebar">
        <div className="decode-page-controls">
          <label className="decode-page-select-label" htmlFor="decode-public-page">Page</label>
          <select id="decode-public-page" className="decode-page-select" value={activePage.id} onChange={event => setActivePageId(event.target.value)}>
            {pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
          </select>
        </div>
        <div className="decode-canvas-controls">
          <div className="decode-viewport-group" role="group" aria-label="Preview width">
            <button className={`decode-viewport-button${viewport === 'desktop' ? ' is-active' : ''}`} type="button" aria-label="Desktop preview" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}><Monitor size={14} /></button>
            <button className={`decode-viewport-button${viewport === 'tablet' ? ' is-active' : ''}`} type="button" aria-label="Tablet preview" aria-pressed={viewport === 'tablet'} onClick={() => setViewport('tablet')}><Tablet size={14} /></button>
            <button className={`decode-viewport-button${viewport === 'mobile' ? ' is-active' : ''}`} type="button" aria-label="Mobile preview" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}><Smartphone size={14} /></button>
          </div>
          <span className="decode-viewport-label">{frameWidth} px</span>
        </div>
      </div>
      <div className="decode-canvas-scroll">
        <div className="decode-frame-wrap" style={{ width: frameWidth, maxWidth: '100%' }}>
          <div className="decode-frame-meta"><span><span className="decode-live-dot" /> Shared page</span><span className="decode-frame-dimensions">{frameWidth} × auto</span></div>
          <div className="decode-page-frame">
            {activePage.sections.filter(section => section.visible).map(section => (
              <CanvasSectionView key={section.id} section={section} selected={false} onSelect={() => {}} interactive={false} />
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Share = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <GuestLayout>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <DecodeSharePage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_Decode_Share
