'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/workspaces
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:58.043Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from '../components/types'
import { loadDecodeProjects, updateDecodeProject } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:workspaces)
const DecodeWorkspacesPage = () => {
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedProject = projects.find(project => String(project.id) === selectedId)
  const groups = projects.reduce<Record<string, DecodeProject[]>>((result, project) => {
    const key = project.workspace?.trim() || 'Personal workspace'
    result[key] = [...(result[key] ?? []), project]
    return result
  }, {})

  useEffect(() => {
    let active = true
    loadDecodeProjects()
      .then(rows => {
        if (!active) return
        setProjects(rows)
        if (rows.length) {
          setSelectedId(String(rows[0].id))
          setName(rows[0].workspace ?? '')
        }
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Projects could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const chooseProject = (id: string) => {
    setSelectedId(id)
    setName(projects.find(project => String(project.id) === id)?.workspace ?? '')
  }

  const saveWorkspace = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedProject) return
    setBusy(true)
    setError(null)
    try {
      const saved = await updateDecodeProject(selectedProject.id, { workspace: name.trim() || null })
      setProjects(current => current.map(project => project.id === saved.id ? saved : project))
      setName(saved.workspace ?? '')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workspace could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell active="workspaces" title="Workspaces" description="Group projects by the spaces where you work.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your workspaces…</div> : projects.length ? (
        <>
          <form className="dc-form-panel" onSubmit={saveWorkspace}>
            <label htmlFor="decode-workspace-project">Project
              <select id="decode-workspace-project" value={selectedId} onChange={event => chooseProject(event.target.value)}>
                {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
            <label htmlFor="decode-workspace-name">Workspace name
              <input id="decode-workspace-name" maxLength={80} placeholder="Personal workspace" value={name} onChange={event => setName(event.target.value)} />
            </label>
            <p className="dc-form-hint">Leave the name blank to place the project in your personal workspace.</p>
            <div><button className="dc-primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save workspace'}</button></div>
          </form>
          <div className="dc-section-heading"><div><h2>Your workspaces</h2><p>{projects.length} projects grouped by workspace</p></div></div>
          {Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)).map(([workspace, rows]) => (
            <section className="dc-workspace-group" key={workspace}>
              <h2>{workspace} <span className="dc-muted-label">· {rows.length}</span></h2>
              <div className="dc-data-list">
                {rows.map(project => <div className="dc-data-row" key={project.id}>
                  <div className="dc-data-row-copy"><strong>{project.name}</strong><p>Updated {new Date(project.updated_at).toLocaleDateString()}</p></div>
                  <Link className="dc-secondary-button" href={`/decode/editor?project=${project.id}`}>Open project</Link>
                </div>)}
              </div>
            </section>
          ))}
        </>
      ) : <div className="dc-empty"><FolderOpen size={24} /><strong>No projects to group yet</strong><p>Create a project and it will appear here.</p><Link className="dc-primary-button" href="/decode/projects">Go to projects <ArrowRight size={13} /></Link></div>}
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Workspaces = () => {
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
        <DecodeWorkspacesPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Workspaces
