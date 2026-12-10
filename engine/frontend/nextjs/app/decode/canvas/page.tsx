'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/canvas
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:55.275Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { formatDate, loadDecodeProjects, loadDecodeWorkspaceCanvas, loadDecodeWorkspaceMembers, loadDecodeWorkspaces, saveDecodeWorkspaceCanvas } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:canvas)
const DecodeCanvasPage = () => {
  const { user } = useAuthStore()
  const [workspaces, setWorkspaces] = useState<DecodeWorkspace[]>([])
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [workspaceId, setWorkspaceId] = useState<number | null>(null)
  const [members, setMembers] = useState<DecodeWorkspaceMember[]>([])
  const [canvas, setCanvas] = useState<WorkspaceCanvas>({ items: [], comments: [] })
  const [canvasLoaded, setCanvasLoaded] = useState(false)
  const [canvasLoading, setCanvasLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conflicted, setConflicted] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [projectToAdd, setProjectToAdd] = useState('')
  const [newComment, setNewComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const versions = useRef(new Map<number, number>())
  const savedSnapshots = useRef(new Map<number, string>())
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const selectedWorkspace = workspaces.find(workspace => workspace.id === workspaceId)
  const canEdit = !!selectedWorkspace && (
    selectedWorkspace.owner_id === user?.id
    || members.some(member => member.user_id === user?.id && (member.role === 'owner' || member.role === 'editor'))
  )
  const workspaceProjects = projects.filter(project => project.workspace_id === workspaceId)

  useEffect(() => {
    let active = true
    Promise.all([loadDecodeWorkspaces(), loadDecodeProjects()])
      .then(([workspaceRows, projectRows]) => {
        if (!active) return
        setWorkspaces(workspaceRows)
        setProjects(projectRows)
        const preferred = window.localStorage.getItem('decode:workspace')
        const chosen = workspaceRows.find(workspace => String(workspace.id) === preferred) ?? workspaceRows[0]
        setWorkspaceId(chosen?.id ?? null)
        if (chosen) window.localStorage.setItem('decode:workspace', String(chosen.id))
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'The canvas could not be loaded.')
      })
      .finally(() => { if (active) setCanvasLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!workspaceId) {
      setCanvas({ items: [], comments: [] })
      setMembers([])
      setCanvasLoaded(false)
      setCanvasLoading(false)
      return
    }
    let active = true
    setCanvasLoading(true)
    setCanvasLoaded(false)
    setConflicted(false)
    setError(null)
    Promise.all([loadDecodeWorkspaceCanvas(workspaceId), loadDecodeWorkspaceMembers(workspaceId)])
      .then(([saved, memberRows]) => {
        if (!active) return
        const snapshot = JSON.stringify(saved.canvas)
        versions.current.set(workspaceId, saved.version)
        savedSnapshots.current.set(workspaceId, snapshot)
        setCanvas(saved.canvas)
        setMembers(memberRows)
        setCanvasLoaded(true)
        setStatus('All changes saved')
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Workspace canvas data could not be loaded.')
      })
      .finally(() => { if (active) setCanvasLoading(false) })
    return () => { active = false }
  }, [workspaceId, reloadKey])

  useEffect(() => {
    if (!workspaceId || !canvasLoaded || conflicted || !canEdit) return
    const snapshot = JSON.stringify(canvas)
    if (savedSnapshots.current.get(workspaceId) === snapshot) return
    setStatus('Unsaved changes')
    const targetWorkspaceId = workspaceId
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        if (savedSnapshots.current.get(targetWorkspaceId) === snapshot) return
        const version = versions.current.get(targetWorkspaceId)
        if (version === undefined) return
        setSaving(true)
        try {
          const nextVersion = await saveDecodeWorkspaceCanvas(targetWorkspaceId, canvas, version)
          versions.current.set(targetWorkspaceId, nextVersion)
          savedSnapshots.current.set(targetWorkspaceId, snapshot)
          if (workspaceId === targetWorkspaceId) setStatus('All changes saved')
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'Canvas changes could not be saved.'
          if (workspaceId === targetWorkspaceId) {
            setError(message)
            if (message.includes('changed elsewhere')) setConflicted(true)
          }
        } finally {
          if (workspaceId === targetWorkspaceId) setSaving(false)
        }
      })
    }, 650)
    return () => window.clearTimeout(timer)
  }, [workspaceId, canvasLoaded, conflicted, canEdit, canvas])

  const selectWorkspace = (value: string) => {
    const nextId = Number(value)
    if (!Number.isSafeInteger(nextId) || nextId < 1) return
    setWorkspaceId(nextId)
    window.localStorage.setItem('decode:workspace', String(nextId))
  }

  const addCanvasItem = (kind: WorkspaceCanvasItem['kind']) => {
    if (!canEdit) return
    let project: DecodeProject | undefined
    if (kind === 'project') {
      project = workspaceProjects.find(item => String(item.id) === projectToAdd)
      if (!project) {
        setError('Choose a project from this workspace first.')
        return
      }
      if (canvas.items.some(item => item.kind === 'project' && item.projectId === project?.id)) {
        setError('That project is already on this canvas.')
        return
      }
    }
    if (canvas.items.length >= 150) {
      setError('This canvas has reached its 150-item limit.')
      return
    }
    const item: WorkspaceCanvasItem = {
      id: crypto.randomUUID(),
      kind,
      title: project?.name ?? (kind === 'frame' ? 'Untitled frame' : 'New note'),
      body: kind === 'project' ? 'Project preview' : '',
      x: 70 + (canvas.items.length % 5) * 55,
      y: 70 + (canvas.items.length % 6) * 45,
      color: kind === 'frame' ? '#e5ecff' : kind === 'note' ? '#fff1c8' : '#ffffff',
      ...(project ? { projectId: project.id } : {}),
      assigneeId: null,
    }
    setError(null)
    setCanvas(current => ({ ...current, items: [...current.items, item] }))
    if (kind === 'project') setProjectToAdd('')
  }

  const updateCanvasItem = (id: string, changes: Partial<WorkspaceCanvasItem>) => {
    setCanvas(current => ({
      ...current,
      items: current.items.map(item => item.id === id ? { ...item, ...changes } : item),
    }))
  }

  const moveCanvasItem = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/decode-canvas-item')
    const rect = event.currentTarget.getBoundingClientRect()
    if (!id) return
    const x = Math.max(0, Math.min(5000, event.clientX - rect.left - 100))
    const y = Math.max(0, Math.min(5000, event.clientY - rect.top - 20))
    updateCanvasItem(id, { x, y })
  }

  const addCanvasComment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const body = newComment.trim()
    if (!canEdit || !body || canvas.comments.length >= 500) return
    const comment: WorkspaceCanvasComment = {
      id: crypto.randomUUID(),
      author: user?.name ?? user?.email ?? 'Workspace member',
      authorId: user?.id,
      body,
      createdAt: new Date().toISOString(),
    }
    setCanvas(current => ({ ...current, comments: [comment, ...current.comments] }))
    setNewComment('')
    setError(null)
  }

  const reloadCanvas = () => {
    setError(null)
    setReloadKey(current => current + 1)
  }

  return (
    <AppShell active="canvas" title="Team canvas" description="Arrange project frames, notes, and conversations in a shared workspace canvas.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {status && <p className="dc-success-message" role="status">{saving ? 'Saving canvas changes…' : status}</p>}
      {!workspaces.length && !canvasLoading ? (
        <div className="dc-empty"><Grid2X2 size={24} /><strong>Create a shared workspace first</strong><p>The team canvas is attached to a workspace so its members can collaborate.</p><Link className="dc-primary-button" href="/decode/workspaces">Set up a workspace <ArrowRight size={13} /></Link></div>
      ) : (
        <>
          <div className="dc-canvas-toolbar">
            <label htmlFor="decode-canvas-workspace">Workspace
              <select id="decode-canvas-workspace" value={workspaceId ?? ''} onChange={event => selectWorkspace(event.target.value)}>
                {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
              </select>
            </label>
            <div className="dc-canvas-actions">
              <span className="dc-muted-label">{saving ? 'Saving…' : status ?? 'Canvas ready'}</span>
              <button className="dc-secondary-button" type="button" disabled={!workspaceId || canvasLoading} onClick={reloadCanvas}>{conflicted ? 'Reload latest' : 'Refresh'}</button>
              <button className="dc-secondary-button" type="button" disabled={!canEdit} onClick={() => addCanvasItem('frame')}>Add frame</button>
              <button className="dc-secondary-button" type="button" disabled={!canEdit} onClick={() => addCanvasItem('note')}>Add note</button>
              <select className="dc-member-role" aria-label="Choose a project to add" value={projectToAdd} onChange={event => setProjectToAdd(event.target.value)} disabled={!canEdit || !workspaceProjects.length}>
                <option value="">Choose project</option>
                {workspaceProjects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
              <button className="dc-primary-button" type="button" disabled={!canEdit || !projectToAdd} onClick={() => addCanvasItem('project')}>Add project</button>
            </div>
          </div>
          {!canEdit && selectedWorkspace && <p className="dc-form-hint">You have view-only access to this canvas.</p>}
          {conflicted && <div className="dc-inline-error" role="alert">This canvas changed in another session. Reload the latest version before continuing.</div>}
          <div className="dc-board-layout">
            <div className="dc-board-viewport">
              {canvasLoading ? <div className="dc-loading"><span className="decode-live-dot" />Loading the shared canvas…</div> : (
                <div className="dc-board-surface" onDragOver={event => event.preventDefault()} onDrop={moveCanvasItem}>
                  {canvas.items.map(item => (
                    <article
                      className={`dc-board-item dc-board-item--${item.kind}`}
                      key={item.id}
                      style={{ left: item.x, top: item.y, '--board-item-color': item.color } as React.CSSProperties}
                    >
                      <header
                        className="dc-board-item-header"
                        draggable={canEdit}
                        onDragStart={event => event.dataTransfer.setData('text/decode-canvas-item', item.id)}
                      >
                        <input aria-label={`${item.kind} title`} maxLength={100} value={item.title} disabled={!canEdit} onChange={event => updateCanvasItem(item.id, { title: event.target.value })} />
                        {canEdit && <button className="dc-icon-action" type="button" aria-label={`Remove ${item.title}`} onClick={() => setCanvas(current => ({ ...current, items: current.items.filter(row => row.id !== item.id) }))}><Trash2 size={14} /></button>}
                      </header>
                      <textarea aria-label={`${item.kind} details`} maxLength={1000} value={item.body} disabled={!canEdit} onChange={event => updateCanvasItem(item.id, { body: event.target.value })} placeholder={item.kind === 'frame' ? 'Frame description' : 'Add a note…'} />
                      {item.kind === 'project' && item.projectId && <Link className="dc-board-open-link" href={`/decode/editor?project=${item.projectId}`}>Open project <ArrowRight size={12} /></Link>}
                      {canEdit && <label className="dc-board-assignee">Assigned to
                        <select value={item.assigneeId ?? ''} onChange={event => updateCanvasItem(item.id, { assigneeId: event.target.value ? Number(event.target.value) : null })}>
                          <option value="">Unassigned</option>
                          {members.map(member => <option key={member.user_id} value={member.user_id}>{member.name}</option>)}
                        </select>
                      </label>}
                    </article>
                  ))}
                  {!canvas.items.length && <div className="dc-board-empty"><Grid2X2 size={22} /><strong>Start with a frame or note</strong><span>Drag items to arrange the space for your team.</span></div>}
                </div>
              )}
            </div>
            <aside className="dc-board-discussion" aria-label="Canvas comments">
              <div><h2>Discussion</h2><p>{canvas.comments.length} comments</p></div>
              <form className="dc-comment-form" onSubmit={addCanvasComment}>
                <textarea aria-label="Add a canvas comment" maxLength={1000} value={newComment} onChange={event => setNewComment(event.target.value)} placeholder="Leave a note for the team…" disabled={!canEdit || conflicted} />
                <button className="dc-primary-button" type="submit" disabled={!canEdit || conflicted || !newComment.trim()}>Comment</button>
              </form>
              <div className="dc-board-comments">
                {canvas.comments.map(comment => (
                  <article className="dc-board-comment" key={comment.id}>
                    <strong>{comment.author}</strong><time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
                    <p>{comment.body}</p>
                  </article>
                ))}
                {!canvas.comments.length && <p className="dc-form-hint">No comments yet.</p>}
              </div>
            </aside>
          </div>
        </>
      )}
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Canvas = () => {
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
        <DecodeCanvasPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Canvas
