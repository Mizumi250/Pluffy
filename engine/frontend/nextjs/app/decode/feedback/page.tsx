'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/feedback
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:37:04.840Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { decodeApi, getFeedbackFromPayload } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'

// Page component code (from @arkzen:page:feedback)
const DecodeFeedbackPage = () => {
  const [category, setCategory] = useState('idea')
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState<DecodeFeedback[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const refreshFeedback = async () => {
    const payload = await decodeApi('/feedback')
    return getFeedbackFromPayload(payload)
  }

  useEffect(() => {
    let active = true
    refreshFeedback()
      .then(rows => { if (active) setFeedback(rows) })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Feedback could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const submitFeedback = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await decodeApi('/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message: message.trim() }),
      })
      setMessage('')
      setFeedback(await refreshFeedback())
      setNotice('Your feedback was received.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your feedback could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell active="feedback" title="Feedback" description="Share a problem, an idea, or a note about using DeCode.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {notice && <p className="dc-form-hint" role="status">{notice}</p>}
      <form className="dc-form-panel" onSubmit={submitFeedback}>
        <label htmlFor="decode-feedback-category">What is this about?
          <select id="decode-feedback-category" value={category} onChange={event => setCategory(event.target.value)}>
            <option value="idea">An idea</option>
            <option value="issue">A problem</option>
            <option value="question">A question</option>
            <option value="other">Something else</option>
          </select>
        </label>
        <label htmlFor="decode-feedback-message">Your message
          <textarea id="decode-feedback-message" maxLength={4000} required value={message} onChange={event => setMessage(event.target.value)} placeholder="Tell us what happened or what you would like to see." />
        </label>
        <p className="dc-form-hint">{message.length} of 4000 characters</p>
        <div><button className="dc-primary-button" type="submit" disabled={busy || !message.trim()}>{busy ? 'Sending…' : 'Send feedback'}</button></div>
      </form>
      <div className="dc-section-heading"><div><h2>Your feedback</h2><p>Only you can see your submissions.</p></div></div>
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your feedback…</div> : feedback.length ? (
        <div className="dc-data-list">
          {feedback.map(item => <article className="dc-data-row" key={item.id}>
            <div className="dc-data-row-copy"><strong>{item.category.charAt(0).toUpperCase() + item.category.slice(1)}</strong><p>{item.message}</p></div>
            <span className="dc-muted-label">{new Date(item.created_at).toLocaleDateString()}</span>
          </article>)}
        </div>
      ) : <p className="dc-muted-label">You have not sent feedback yet.</p>}
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Feedback = () => {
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
        <DecodeFeedbackPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Feedback
