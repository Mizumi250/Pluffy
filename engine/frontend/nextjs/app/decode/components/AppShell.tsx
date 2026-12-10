'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — AppShell
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:51.775Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'
import { loadDecodeWorkspaces } from './utils'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from './types'

export function AppShell({
  active,
  title,
  description,
  actions,
  workspaceSelection,
  children,
}: {
  active: string
  title: string
  description: string
  actions?: React.ReactNode
  workspaceSelection?: string
  children: React.ReactNode
}) {
  const { user } = useAuthStore()
  const [workspaces, setWorkspaces] = useState<DecodeWorkspace[]>([])
  const [workspaceError, setWorkspaceError] = useState<string | null>(null)
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(() => {
    if (typeof window === 'undefined') return 'all'
    return new URLSearchParams(window.location.search).get('workspace')
      ?? window.localStorage.getItem('decode:workspace')
      ?? 'all'
  })
  useEffect(() => {
    if (workspaceSelection) setSelectedWorkspaceId(workspaceSelection)
  }, [workspaceSelection])
  const navigation = [
    { key: 'projects', label: 'Projects', href: '/decode/projects', icon: Home },
    { key: 'templates', label: 'Templates', href: '/decode/templates', icon: LayoutTemplate },
    { key: 'assets', label: 'Assets', href: '/decode/assets', icon: Image },
    { key: 'canvas', label: 'Canvas', href: '/decode/canvas', icon: Grid2X2 },
    { key: 'workspaces', label: 'Workspaces', href: '/decode/workspaces', icon: Users },
    { key: 'activity', label: 'Activity', href: '/decode/activity', icon: Bell },
    { key: 'feedback', label: 'Feedback', href: '/decode/feedback', icon: BookOpen },
    { key: 'settings', label: 'Settings', href: '/decode/settings', icon: Settings },
  ]

  useEffect(() => {
    let active = true
    loadDecodeWorkspaces()
      .then(rows => {
        if (!active) return
        setWorkspaces(rows)
        const selected = selectedWorkspaceId
        if (selected && /^\d+$/.test(selected) && !rows.some(workspace => String(workspace.id) === selected)) {
          setSelectedWorkspaceId('all')
          window.localStorage.setItem('decode:workspace', 'all')
        }
      })
      .catch(cause => {
        if (active) setWorkspaceError(cause instanceof Error ? cause.message : 'Workspaces could not be loaded.')
      })
    return () => { active = false }
  }, [])

  const changeWorkspace = (value: string) => {
    setSelectedWorkspaceId(value)
    window.localStorage.setItem('decode:workspace', value)
    const query = value === 'all' ? '' : `?workspace=${encodeURIComponent(value)}`
    window.location.assign(`/decode/projects${query}`)
  }

  return (
    <div className="dc-shell">
      <aside className="dc-sidebar">
        <Link className="dc-brand" href="/decode/projects">
          <img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
          <span>DeCode</span>
        </Link>
        <label className="dc-workspace-label">
          <span className="dc-workspace-dot" aria-hidden="true" />
          <select
            className="dc-workspace-select"
            aria-label="Select workspace"
            value={selectedWorkspaceId}
            onChange={event => changeWorkspace(event.target.value)}
          >
            <option value="all">All projects</option>
            <option value="personal">Personal workspace</option>
            {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
        {workspaceError && <p className="dc-sidebar-error" role="alert">{workspaceError}</p>}
        <nav className="dc-nav" aria-label="Main navigation">
          <p className="dc-nav-caption">Workspace</p>
          {navigation.map(item => {
            const Icon = item.icon
            return (
              <Link
                className={`dc-nav-link${active === item.key ? ' is-active' : ''}`}
                href={item.href}
                key={item.key}
                aria-current={active === item.key ? 'page' : undefined}
              >
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.key === 'projects' && <span className="dc-nav-count">⌘</span>}
              </Link>
            )
          })}
        </nav>
        <div className="dc-sidebar-bottom">
          <div className="dc-help-card">
            <div className="dc-help-icon"><BookOpen size={16} /></div>
            <strong>Need a hand?</strong>
            <span>Send feedback or browse the guide.</span>
            <Link href="/decode/feedback">Get help <ArrowRight size={13} /></Link>
          </div>
          <Link className="dc-account" href="/decode/profile">
            <span className="dc-avatar">{(user?.name ?? 'D').slice(0, 1).toUpperCase()}</span>
            <span className="dc-account-copy"><strong>{user?.name ?? 'Your account'}</strong><small>{user?.email ?? 'Profile and preferences'}</small></span>
            <MoreHorizontal size={17} />
          </Link>
        </div>
      </aside>
      <div className="dc-main">
        <header className="dc-topbar">
          <div className="dc-breadcrumb"><span>DeCode</span><ChevronRight size={13} /><strong>{title}</strong></div>
          <div className="dc-topbar-right">
            <span className="dc-status"><span /> Your work is private</span>
            <Link className="dc-topbar-icon" href="/decode/profile" aria-label="Account settings"><Settings size={17} /></Link>
          </div>
        </header>
        <main className="dc-content">
          <div className="dc-page-heading">
            <div><p className="dc-kicker">DESIGN TO CODE</p><h1>{title}</h1><p>{description}</p></div>
            {actions && <div className="dc-heading-actions">{actions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  )
}
