'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/activity
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:15.590Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { loadDecodeProjects, parseProjectDocument } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:activity)
const DecodeActivityPage = () => {
  const [activity, setActivity] = useState<{ id: string; title: string; detail: string; createdAt: string; projectId: number }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadDecodeProjects()
      .then(rows => {
        const events: { id: string; title: string; detail: string; createdAt: string; projectId: number }[] = []
        rows.forEach(project => {
          events.push({
            id: `created-${project.id}`,
            title: project.name,
            detail: 'Project created',
            createdAt: project.created_at,
            projectId: project.id,
          })
          if (project.updated_at !== project.created_at) {
            events.push({
              id: `updated-${project.id}`,
              title: project.name,
              detail: 'Project updated',
              createdAt: project.updated_at,
              projectId: project.id,
            })
          }
          const saved = parseProjectDocument(project.data)
          saved.revisions.forEach(revision => events.push({
            id: `revision-${project.id}-${revision.id}`,
            title: project.name,
            detail: `Saved version: ${revision.title}`,
            createdAt: revision.createdAt,
            projectId: project.id,
          }))
        })
        if (!active) return
        setActivity(events.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)))
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Activity could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <AppShell active="activity" title="Activity" description="A record of project creation, edits, and saved versions.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading recent activity…</div> : activity.length ? (
        <div className="dc-timeline">
          {activity.map(item => (
            <article className="dc-timeline-item" key={item.id}>
              <h2><Link href={`/decode/editor?project=${item.projectId}`}>{item.title}</Link></h2>
              <p>{item.detail}</p>
              <time dateTime={item.createdAt}>{Number.isNaN(Date.parse(item.createdAt)) ? 'Date unavailable' : new Date(item.createdAt).toLocaleString()}</time>
            </article>
          ))}
        </div>
      ) : <div className="dc-empty"><Bell size={24} /><strong>No activity yet</strong><p>Create a project or save a version to see it here.</p><Link className="dc-primary-button" href="/decode/projects">Go to projects <ArrowRight size={13} /></Link></div>}
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Activity = () => {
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
        <DecodeActivityPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Activity
