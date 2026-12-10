'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/invite
// Layout: +guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:56.639Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { decodeApi, isDecodeWorkspace, isRecord } from '../components/utils'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:invite)
const DecodeInvitePage = () => {
  const { user } = useAuthStore()
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joinedWorkspace, setJoinedWorkspace] = useState<DecodeWorkspace | null>(null)

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '')
  }, [])

  const acceptInvite = async () => {
    if (!token) {
      setError('This invitation link is missing its token.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const payload = await decodeApi(`/invites/${encodeURIComponent(token)}/accept`, { method: 'POST' })
      const workspace = isRecord(payload) ? payload.workspace : null
      if (!isDecodeWorkspace(workspace)) throw new Error('The server returned an invalid workspace.')
      setJoinedWorkspace(workspace)
      window.localStorage.setItem('decode:workspace', String(workspace.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be accepted.')
    } finally {
      setBusy(false)
    }
  }

  const nextPath = `/decode/invite?token=${encodeURIComponent(token)}`
  return (
    <DecodeAuthFrame eyebrow="Workspace invitation" title={joinedWorkspace ? 'You are in.' : 'Join a workspace.'} description={joinedWorkspace ? `You now have access to ${joinedWorkspace.name}.` : 'Accept this invitation to collaborate on projects in a shared workspace.'}>
      {error && <p className="decode-auth-error" role="alert">{error}</p>}
      {joinedWorkspace ? (
        <Link className="dc-primary-button" href={`/decode/projects?workspace=${joinedWorkspace.id}`}>Open workspace <ArrowRight size={14} /></Link>
      ) : user ? (
        <button className="decode-auth-submit" type="button" disabled={busy || !token} onClick={() => void acceptInvite()}>{busy ? 'Accepting invitation…' : 'Accept invitation'}</button>
      ) : (
        <div className="decode-auth-switch">
          <p>Sign in with the email address that received this invitation.</p>
          <Link href={`/decode/login?next=${encodeURIComponent(nextPath)}`}>Sign in to continue</Link>
          <br />
          <Link href={`/decode/register?next=${encodeURIComponent(nextPath)}`}>Create an account</Link>
        </div>
      )}
    </DecodeAuthFrame>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Invite = () => {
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
        <DecodeInvitePage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_Decode_Invite
