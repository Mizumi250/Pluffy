'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/projects
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.886Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import { TEMPLATES } from '../components/constants'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from '../components/types'
import { createDecodeProject, decodeApi, getProjectsFromPayload } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'

// Page component code (from @arkzen:page:projects)
const DecodeProjectsPage = () => {
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    decodeApi('/projects')
      .then(payload => { if (active) setProjects(getProjectsFromPayload(payload)) })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Projects could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const createProject = async () => {
    setBusy(true)
    setError(null)
    try {
      const project = await createDecodeProject(TEMPLATES[0], 'Untitled project')
      window.location.assign(`/decode/editor?project=${project.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'A new project could not be created.')
      setBusy(false)
    }
  }

  const deleteProject = async (project: DecodeProject) => {
    if (!window.confirm(`Delete “${project.name}”? This cannot be undone.`)) return
    setError(null)
    try {
      await decodeApi(`/projects/${project.id}`, { method: 'DELETE' })
      setProjects(current => current.filter(item => item.id !== project.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be deleted.')
    }
  }

  const visibleProjects = projects.filter(project => project.name.toLowerCase().includes(search.trim().toLowerCase()))
  return (
    <AppShell
      active="projects"
      title="Projects"
      description="Your working space for pages, assets, and code."
      actions={<button className="dc-primary-button" type="button" disabled={busy} onClick={createProject}><Plus size={14} /> {busy ? 'Creating…' : 'New project'}</button>}
    >
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-section-heading"><div><h2>All projects</h2><p>{projects.length} {projects.length === 1 ? 'project' : 'projects'} in your workspace</p></div></div>
      <input className="dc-search" aria-label="Search projects" placeholder="Search projects…" value={search} onChange={event => setSearch(event.target.value)} />
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your projects…</div> : visibleProjects.length ? (
        <div className="dc-project-grid">
          {visibleProjects.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={item => window.location.assign(`/decode/editor?project=${item.id}`)}
              onDelete={deleteProject}
            />
          ))}
        </div>
      ) : (
        <div className="dc-empty"><FolderOpen size={24} /><strong>{search ? 'No matching projects' : 'Your next idea starts here'}</strong><p>{search ? 'Try another search.' : 'Create a project to start shaping a page and its code.'}</p>{!search && <button className="dc-primary-button" type="button" disabled={busy} onClick={createProject}><Plus size={14} /> Create a project</button>}</div>
      )}
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Projects = () => {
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
        <DecodeProjectsPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Projects
