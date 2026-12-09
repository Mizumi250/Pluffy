'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/projects
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:38.319Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import { TEMPLATES } from '../components/constants'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { createDecodeProject, decodeApi, downloadText, getProjectFromPayload, getProjectsFromPayload, isRecord, loadDecodeWorkspaces, parseProjectDocument } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'

// Page component code (from @arkzen:page:projects)
const DecodeProjectsPage = () => {
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [search, setSearch] = useState('')
  const [workspaceFilter, setWorkspaceFilter] = useState('all')
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'private' | 'public'>('all')
  const [sortMode, setSortMode] = useState<'updated' | 'created' | 'name'>('updated')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const queryWorkspace = new URLSearchParams(window.location.search).get('workspace')
    Promise.all([decodeApi('/projects'), loadDecodeWorkspaces()])
      .then(([payload, workspaces]) => {
        if (!active) return
        const preferred = queryWorkspace ?? window.localStorage.getItem('decode:workspace') ?? 'all'
        const valid = preferred === 'all' || preferred === 'personal'
          || workspaces.some(workspace => String(workspace.id) === preferred)
        const selected = valid ? preferred : 'all'
        setWorkspaceFilter(selected)
        window.localStorage.setItem('decode:workspace', selected)
        setProjects(getProjectsFromPayload(payload))
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Projects could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const createProject = async () => {
    setBusy(true)
    setError(null)
    try {
      const workspaceId = workspaceFilter === 'personal' || workspaceFilter === 'all'
        ? null
        : Number(workspaceFilter)
      const project = await createDecodeProject(TEMPLATES[0], 'Untitled project', workspaceId)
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

  const duplicateProject = async (project: DecodeProject) => {
    setBusy(true)
    setError(null)
    try {
      const document = parseProjectDocument(project.data)
      const copy = await decodeApi('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: `${project.name} copy`.slice(0, 80),
          description: project.description,
          workspace: null,
          workspace_id: project.workspace_id,
          data: JSON.stringify({ ...document, revisions: [], comments: [] }),
          is_public: false,
        }),
      })
      const created = getProjectFromPayload(copy)
      setProjects(current => [created, ...current])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be duplicated.')
    } finally {
      setBusy(false)
    }
  }

  const toggleProjectShare = async (project: DecodeProject) => {
    if (project.can_edit === false) return
    setError(null)
    try {
      const payload = await decodeApi(`/projects/${project.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_public: !project.is_public }),
      })
      const updated = getProjectFromPayload(payload)
      setProjects(current => current.map(item => item.id === updated.id ? updated : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The sharing setting could not be changed.')
    }
  }

  const exportProject = (project: DecodeProject) => {
    try {
      const document = parseProjectDocument(project.data)
      const contents = JSON.stringify({
        format: 'decode-project',
        version: 1,
        name: project.name,
        description: project.description,
        document,
      }, null, 2)
      downloadText(`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'decode-project'}.decode.json`, contents, 'application/json;charset=utf-8')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be exported.')
    }
  }

  const importProject = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > 6_000_000) {
      setError('Project files must be 6 MB or smaller.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const raw: unknown = JSON.parse(await file.text())
      if (!isRecord(raw) || raw.format !== 'decode-project' || raw.version !== 1 || typeof raw.name !== 'string' || !isRecord(raw.document)) {
        throw new Error('Choose a valid DeCode project export.')
      }
      const name = raw.name.trim().slice(0, 80)
      if (!name) throw new Error('The imported project needs a name.')
      const document = parseProjectDocument(JSON.stringify(raw.document))
      const workspaceId = workspaceFilter === 'all' || workspaceFilter === 'personal' ? null : Number(workspaceFilter)
      if (workspaceId !== null && !Number.isSafeInteger(workspaceId)) throw new Error('Choose a valid target workspace.')
      const payload = await decodeApi('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: typeof raw.description === 'string' ? raw.description.slice(0, 500) : null,
          workspace: null,
          workspace_id: workspaceId,
          data: JSON.stringify(document),
          is_public: false,
        }),
      })
      const created = getProjectFromPayload(payload)
      setProjects(current => [created, ...current])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project export could not be imported.')
    } finally {
      setBusy(false)
    }
  }

  const visibleProjects = projects.filter(project => {
    const matchesWorkspace = workspaceFilter === 'all'
      || (workspaceFilter === 'personal' ? project.workspace_id === null : String(project.workspace_id) === workspaceFilter)
    const matchesVisibility = visibilityFilter === 'all'
      || (visibilityFilter === 'public' ? project.is_public : !project.is_public)
    return matchesWorkspace
      && matchesVisibility
      && project.name.toLowerCase().includes(search.trim().toLowerCase())
  }).sort((a, b) => sortMode === 'name'
    ? a.name.localeCompare(b.name)
    : sortMode === 'created'
      ? b.created_at.localeCompare(a.created_at)
      : b.updated_at.localeCompare(a.updated_at))

  return (
    <AppShell
      active="projects"
      title="Projects"
      description="Your working space for pages, assets, and code."
      actions={<><label className="dc-secondary-button dc-file-import"><Upload size={14} /> Import project<input type="file" accept=".json,.decode.json,application/json" disabled={busy} onChange={importProject} /></label><button className="dc-primary-button" type="button" disabled={busy} onClick={createProject}><Plus size={14} /> {busy ? 'Working…' : 'New project'}</button></>}
    >
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-section-heading"><div><h2>{workspaceFilter === 'personal' ? 'Personal projects' : workspaceFilter === 'all' ? 'All projects' : 'Workspace projects'}</h2><p>{visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'} shown</p></div></div>
      <div className="dc-project-filters">
        <input className="dc-search" aria-label="Search projects" placeholder="Search projects…" value={search} onChange={event => setSearch(event.target.value)} />
        <label>Visibility<select value={visibilityFilter} onChange={event => setVisibilityFilter(event.target.value === 'public' ? 'public' : event.target.value === 'private' ? 'private' : 'all')}><option value="all">All</option><option value="private">Private</option><option value="public">Public</option></select></label>
        <label>Sort by<select value={sortMode} onChange={event => setSortMode(event.target.value === 'name' ? 'name' : event.target.value === 'created' ? 'created' : 'updated')}><option value="updated">Recently edited</option><option value="created">Recently created</option><option value="name">Name</option></select></label>
      </div>
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your projects…</div> : visibleProjects.length ? (
        <div className="dc-project-grid">
          {visibleProjects.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={item => window.location.assign(`/decode/editor?project=${item.id}`)}
              onDelete={item => { void deleteProject(item) }}
              onDuplicate={item => { void duplicateProject(item) }}
              onToggleShare={item => { void toggleProjectShare(item) }}
              onExport={exportProject}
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
