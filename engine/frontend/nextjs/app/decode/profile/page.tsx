'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/profile
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:20.547Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

// Page component code (from @arkzen:page:profile)
const DecodeProfilePage = () => {
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signOut = async () => {
    setBusy(true)
    setError(null)
    try {
      await logout()
      router.replace('/decode/login')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'You could not be signed out.')
      setBusy(false)
    }
  }

  return (
    <AppShell active="settings" title="Profile" description="Your DeCode account and sign-in session.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-form-panel">
        <div className="dc-profile-panel">
          <span className="dc-avatar">{(user?.name ?? 'D').slice(0, 1).toUpperCase()}</span>
          <div><strong>{user?.name ?? 'DeCode member'}</strong><p>{user?.email ?? 'Account details are not available.'}</p></div>
        </div>
        <p className="dc-form-hint">Your projects and feedback are attached to this account.</p>
        <div className="dc-heading-actions">
          <Link className="dc-secondary-button" href="/decode/settings">Settings</Link>
          <button className="dc-primary-button" type="button" disabled={busy} onClick={signOut}>{busy ? 'Signing out…' : 'Sign out'} <LogOut size={14} /></button>
        </div>
      </div>
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Profile = () => {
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
        <DecodeProfilePage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Profile
