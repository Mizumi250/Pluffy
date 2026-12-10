'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/login
// Layout: +guest | Auth guard: false | Guest-only: true
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:20.896Z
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

// Page component code (from @arkzen:page:login)
const DecodeLoginPage = () => {
  const router = useRouter()
  const { login, isLoading } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const requestedNext = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('next')
  const registerHref = requestedNext ? `/decode/register?next=${encodeURIComponent(requestedNext)}` : '/decode/register'

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    try {
      await login(email.trim(), password)
      const requestedPath = new URLSearchParams(window.location.search).get('next')
      const returnPath = requestedPath?.startsWith('/decode/') && !requestedPath.startsWith('//')
        ? requestedPath
        : '/decode/projects'
      router.replace(returnPath)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed. Check your details and try again.')
    }
  }

  return (
    <DecodeAuthFrame eyebrow="Your workspace" title="Welcome back." description="Sign in to return to your pages and their source.">
      <form onSubmit={submit}>
        <div className="decode-auth-fields">
          <label className="decode-auth-field" htmlFor="decode-login-email">
            Email address
            <input id="decode-login-email" autoComplete="email" autoFocus required type="email" value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-login-password">
            Password
            <input id="decode-login-password" autoComplete="current-password" required type="password" value={password} onChange={event => setPassword(event.target.value)} />
          </label>
        </div>
        {error && <p className="decode-auth-error" role="alert">{error}</p>}
        <button className="decode-auth-submit" type="submit" disabled={isLoading}>{isLoading ? 'Signing in' : 'Sign in'}</button>
      </form>
      <p className="decode-auth-switch">New to DeCode? <Link href={registerHref}>Create an account</Link></p>
    </DecodeAuthFrame>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Login = () => {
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
        <DecodeLoginPage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_Decode_Login
