'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/register
// Layout: +guest | Auth guard: false | Guest-only: true
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:16.626Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

// Page component code (from @arkzen:page:register)
const DecodeRegisterPage = () => {
  const router = useRouter()
  const { register, isLoading } = useAuthStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const requestedNext = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('next')
  const loginHref = requestedNext ? `/decode/login?next=${encodeURIComponent(requestedNext)}` : '/decode/login'

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (password !== confirmation) {
      setError('The passwords do not match.')
      return
    }
    try {
      await register(name.trim(), email.trim(), password, confirmation)
      const requestedPath = new URLSearchParams(window.location.search).get('next')
      const returnPath = requestedPath?.startsWith('/decode/') && !requestedPath.startsWith('//')
        ? requestedPath
        : '/decode/projects'
      router.replace(returnPath)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your account could not be created. Check your details and try again.')
    }
  }

  return (
    <DecodeAuthFrame eyebrow="Start designing" title="Make a place for your ideas." description="Create an account to save your pages and continue working on them later.">
      <form onSubmit={submit}>
        <div className="decode-auth-fields">
          <label className="decode-auth-field" htmlFor="decode-register-name">
            Name
            <input id="decode-register-name" autoComplete="name" autoFocus maxLength={80} required value={name} onChange={event => setName(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-register-email">
            Email address
            <input id="decode-register-email" autoComplete="email" required type="email" value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-register-password">
            Password
            <input id="decode-register-password" autoComplete="new-password" minLength={8} required type="password" value={password} onChange={event => setPassword(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-register-confirm">
            Confirm password
            <input id="decode-register-confirm" autoComplete="new-password" minLength={8} required type="password" value={confirmation} onChange={event => setConfirmation(event.target.value)} />
          </label>
        </div>
        {error && <p className="decode-auth-error" role="alert">{error}</p>}
        <button className="decode-auth-submit" type="submit" disabled={isLoading}>{isLoading ? 'Creating account' : 'Create account'}</button>
      </form>
      <p className="decode-auth-switch">Already have an account? <Link href={loginHref}>Sign in</Link></p>
    </DecodeAuthFrame>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Register = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <GuestLayout guestOnly={true}>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <DecodeRegisterPage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_Decode_Register
