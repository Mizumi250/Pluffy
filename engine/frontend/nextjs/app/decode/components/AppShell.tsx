'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — AppShell
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.653Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './types'

export function AppShell({
  active,
  title,
  description,
  actions,
  children,
}: {
  active: string
  title: string
  description: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  const { user } = useAuthStore()
  const navigation = [
    { key: 'projects', label: 'Projects', href: '/decode/projects', icon: Home },
    { key: 'templates', label: 'Templates', href: '/decode/templates', icon: LayoutTemplate },
    { key: 'assets', label: 'Assets', href: '/decode/assets', icon: Image },
    { key: 'workspaces', label: 'Workspaces', href: '/decode/workspaces', icon: Users },
    { key: 'activity', label: 'Activity', href: '/decode/activity', icon: Bell },
    { key: 'feedback', label: 'Feedback', href: '/decode/feedback', icon: BookOpen },
    { key: 'settings', label: 'Settings', href: '/decode/settings', icon: Settings },
  ]

  return (
    <div className="dc-shell">
      <aside className="dc-sidebar">
        <Link className="dc-brand" href="/decode/projects">
          <img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
          <span>DeCode</span>
        </Link>
        <div className="dc-workspace-label">
          <span className="dc-workspace-dot" />
          <span>My workspace</span>
          <ChevronDown size={14} />
        </div>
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
