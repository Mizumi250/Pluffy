'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/settings
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:39.308Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import { EDITOR_THEMES } from '../components/constants'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { getEditorPreferences, isHexColor, saveEditorPreferences } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:settings)
const DecodeSettingsPage = () => {
  const [preferences, setPreferences] = useState<EditorPreferences>(() => getEditorPreferences())
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const savePreferences = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    try {
      saveEditorPreferences(preferences)
      setNotice('Your editor preferences have been saved on this browser.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Preferences could not be saved.')
    }
  }

  return (
    <AppShell active="settings" title="Settings" description="Choose how the editor opens on this browser.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {notice && <p className="dc-form-hint" role="status">{notice}</p>}
      <form className="dc-form-panel" onSubmit={savePreferences}>
        <div className="dc-preference-row">
          <label htmlFor="decode-default-viewport">Default preview size
            <select id="decode-default-viewport" value={preferences.viewport} onChange={event => {
              const value = event.target.value
              if (value === 'desktop' || value === 'tablet' || value === 'mobile') setPreferences(current => ({ ...current, viewport: value }))
            }}>
              <option value="desktop">Desktop</option><option value="tablet">Tablet</option><option value="mobile">Mobile</option>
            </select>
          </label>
          <p className="dc-form-hint">This size is selected when you open a project.</p>
        </div>
        <div className="dc-preference-row">
          <label htmlFor="decode-default-mode">Start editor in
            <select id="decode-default-mode" value={preferences.mode} onChange={event => {
              const value = event.target.value
              if (value === 'design' || value === 'code') setPreferences(current => ({ ...current, mode: value }))
            }}>
              <option value="design">Design view</option><option value="code">Code view</option>
            </select>
          </label>
          <p className="dc-form-hint">Switch between design and source code from the editor toolbar.</p>
        </div>
        <div className="dc-preference-row">
          <label htmlFor="decode-theme-mode">Editor appearance
            <select id="decode-theme-mode" value={preferences.themeMode} onChange={event => {
              const value = event.target.value
              if (value === 'light' || value === 'dark') setPreferences(current => ({ ...current, themeMode: value }))
            }}>
              <option value="light">Light</option><option value="dark">Dark</option>
            </select>
          </label>
          <label htmlFor="decode-accent-theme">Accent theme
            <select id="decode-accent-theme" value={preferences.accentColor} onChange={event => {
              if (isHexColor(event.target.value)) setPreferences(current => ({ ...current, accentColor: event.target.value }))
            }}>
              {EDITOR_THEMES.map(theme => <option key={theme.name} value={theme.color}>{theme.name}</option>)}
              {!EDITOR_THEMES.some(theme => theme.color === preferences.accentColor) && <option value={preferences.accentColor}>Custom</option>}
            </select>
          </label>
          <label htmlFor="decode-accent-color">Custom accent
            <input id="decode-accent-color" type="color" value={preferences.accentColor} onChange={event => {
              if (isHexColor(event.target.value)) setPreferences(current => ({ ...current, accentColor: event.target.value }))
            }} />
          </label>
        </div>
        <div><button className="dc-primary-button" type="submit">Save preferences</button></div>
      </form>
      <div className="dc-section-heading"><div><h2>Account</h2><p>Manage your sign-in details and active session.</p></div></div>
      <div className="dc-data-list">
        <div className="dc-data-row"><div className="dc-data-row-copy"><strong>Profile</strong><p>View your account details and sign out.</p></div><Link className="dc-secondary-button" href="/decode/profile">Open profile</Link></div>
      </div>
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Settings = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <AuthLayout requireAuth={true}>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <DecodeSettingsPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Settings
