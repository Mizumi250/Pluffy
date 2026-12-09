'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/workspaces
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:37:04.479Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { createDecodeWorkspace, createDecodeWorkspaceInvite, decodeApi, formatDate, loadDecodeProjects, loadDecodeWorkspaceInvites, loadDecodeWorkspaceMembers, loadDecodeWorkspaces, moveDecodeProject, updateDecodeWorkspace } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:workspaces)
const DecodeWorkspacesPage = () => {
  const { user } = useAuthStore()
  const [workspaces, setWorkspaces] = useState<DecodeWorkspace[]>([])
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [selection, setSelection] = useState('personal')
  const [members, setMembers] = useState<DecodeWorkspaceMember[]>([])
  const [invites, setInvites] = useState<DecodeWorkspaceInvite[]>([])
  const [createName, setCreateName] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('#2858d8')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor')
  const [inviteUrl, setInviteUrl] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedWorkspace = workspaces.find(workspace => String(workspace.id) === selection)
  const isOwner = !!selectedWorkspace && selectedWorkspace.owner_id === user?.id
  const visibleProjects = projects.filter(project => selection === 'personal'
    ? project.workspace_id === null
    : project.workspace_id === selectedWorkspace?.id)

  useEffect(() => {
    let active = true
    Promise.all([loadDecodeProjects(), loadDecodeWorkspaces()])
      .then(([projectRows, workspaceRows]) => {
        if (!active) return
        setProjects(projectRows)
        setWorkspaces(workspaceRows)
        const preferred = window.localStorage.getItem('decode:workspace')
        const nextSelection = preferred && workspaceRows.some(workspace => String(workspace.id) === preferred)
          ? preferred
          : 'personal'
        setSelection(nextSelection)
        window.localStorage.setItem('decode:workspace', nextSelection)
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Workspaces could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedWorkspace) {
      setName('')
      setDescription('')
      setColor('#2858d8')
      setMembers([])
      setInvites([])
      return
    }
    setName(selectedWorkspace.name)
    setDescription(selectedWorkspace.description ?? '')
    setColor(selectedWorkspace.color)
    let active = true
    Promise.all([
      loadDecodeWorkspaceMembers(selectedWorkspace.id),
      isOwner ? loadDecodeWorkspaceInvites(selectedWorkspace.id) : Promise.resolve([]),
    ])
      .then(([memberRows, inviteRows]) => {
        if (!active) return
        setMembers(memberRows)
        setInvites(inviteRows)
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Workspace details could not be loaded.')
      })
    return () => { active = false }
  }, [selectedWorkspace, isOwner])

  const chooseWorkspace = (value: string) => {
    setSelection(value)
    window.localStorage.setItem('decode:workspace', value)
    setError(null)
    setStatus(null)
  }

  const createWorkspace = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const workspace = await createDecodeWorkspace({
        name: createName.trim(),
        description: createDescription.trim(),
        color: '#2858d8',
      })
      setWorkspaces(current => [...current, workspace])
      setCreateName('')
      setCreateDescription('')
      chooseWorkspace(String(workspace.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The workspace could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const saveWorkspace = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedWorkspace || !isOwner) return
    setBusy(true)
    setError(null)
    try {
      const saved = await updateDecodeWorkspace(selectedWorkspace.id, {
        name: name.trim(),
        description: description.trim() || null,
        color,
      })
      setWorkspaces(current => current.map(item => item.id === saved.id ? saved : item))
      setStatus('Workspace settings saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workspace settings could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const deleteWorkspace = async () => {
    if (!selectedWorkspace || !isOwner) return
    if (!window.confirm(`Delete “${selectedWorkspace.name}”? Its projects will move to your personal workspace.`)) return
    setBusy(true)
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}`, { method: 'DELETE' })
      setWorkspaces(current => current.filter(item => item.id !== selectedWorkspace.id))
      setProjects(current => current.map(project => project.workspace_id === selectedWorkspace.id
        ? { ...project, workspace: null, workspace_id: null }
        : project))
      chooseWorkspace('personal')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The workspace could not be deleted.')
    } finally {
      setBusy(false)
    }
  }

  const inviteMember = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedWorkspace || !isOwner) return
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const result = await createDecodeWorkspaceInvite(selectedWorkspace.id, inviteEmail.trim(), inviteRole)
      setInviteUrl(result.url)
      setInviteEmail('')
      setInvites(current => [result.invite, ...current])
      try {
        await navigator.clipboard.writeText(result.url)
        setStatus('Invitation created and link copied.')
      } catch {
        setStatus('Invitation created. Copy the link below to share it.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const changeMemberRole = async (member: DecodeWorkspaceMember, role: 'editor' | 'viewer') => {
    if (!selectedWorkspace || !isOwner) return
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}/members/${member.user_id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      setMembers(current => current.map(item => item.user_id === member.user_id ? { ...item, role } : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The member role could not be changed.')
    }
  }

  const removeMember = async (member: DecodeWorkspaceMember) => {
    if (!selectedWorkspace || !isOwner) return
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}/members/${member.user_id}`, { method: 'DELETE' })
      setMembers(current => current.filter(item => item.user_id !== member.user_id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The member could not be removed.')
    }
  }

  const revokeInvite = async (invite: DecodeWorkspaceInvite) => {
    if (!selectedWorkspace || !isOwner) return
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}/invites/${invite.id}`, { method: 'DELETE' })
      setInvites(current => current.filter(item => item.id !== invite.id))
      if (invite.token && inviteUrl.includes(invite.token)) setInviteUrl('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be revoked.')
    }
  }

  const moveProject = async (project: DecodeProject, value: string) => {
    const workspaceId = value === 'personal' ? null : Number(value)
    if (workspaceId !== null && !Number.isSafeInteger(workspaceId)) {
      setError('Choose a valid workspace.')
      return
    }
    setError(null)
    try {
      const saved = await moveDecodeProject(project.id, workspaceId)
      setProjects(current => current.map(item => item.id === saved.id ? saved : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be moved.')
    }
  }

  const copyInviteLink = async () => {
    if (!inviteUrl) return
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setStatus('Invitation link copied.')
    } catch {
      setStatus('Copy is unavailable here. Select and copy the invitation link.')
    }
  }

  return (
    <AppShell active="workspaces" title="Workspaces" description="Organize projects and invite collaborators into shared spaces." workspaceSelection={selection}>
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {status && <p className="dc-success-message" role="status">{status}</p>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your workspaces…</div> : (
        <>
          <div className="dc-workspace-columns dc-workspace-overview">
            <form className="dc-form-panel dc-workspace-create-card" onSubmit={createWorkspace}>
              <div className="dc-workspace-card-heading">
                <span className="dc-workspace-card-icon"><Plus size={18} /></span>
                <div><h2>Create a workspace</h2><p>Group projects and invite people to work together.</p></div>
              </div>
              <label htmlFor="decode-workspace-create-name">Workspace name
                <input id="decode-workspace-create-name" maxLength={80} required value={createName} onChange={event => setCreateName(event.target.value)} />
              </label>
              <label htmlFor="decode-workspace-create-description">Description
                <textarea id="decode-workspace-create-description" maxLength={500} value={createDescription} onChange={event => setCreateDescription(event.target.value)} />
              </label>
              <div><button className="dc-primary-button" type="submit" disabled={busy || !createName.trim()}><Plus size={14} /> {busy ? 'Working…' : 'Create workspace'}</button></div>
            </form>
            <section className="dc-form-panel dc-workspace-scope-card" aria-label="Workspace overview">
              <div className="dc-workspace-card-heading">
                <span className="dc-workspace-card-icon"><Grid2X2 size={18} /></span>
                <div><h2>Project view</h2><p>Switch the list below between your spaces.</p></div>
              </div>
              <label htmlFor="decode-workspace-select">Workspace
                <select id="decode-workspace-select" value={selection} onChange={event => chooseWorkspace(event.target.value)}>
                  <option value="personal">Personal workspace</option>
                  {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                </select>
              </label>
              <div className="dc-workspace-scope-stats">
                <div><strong>{workspaces.length}</strong><span>shared {workspaces.length === 1 ? 'workspace' : 'workspaces'}</span></div>
                <div><strong>{visibleProjects.length}</strong><span>{visibleProjects.length === 1 ? 'project here' : 'projects here'}</span></div>
              </div>
              <p className="dc-workspace-scope-note">{workspaces.length
                ? 'Workspace members and settings appear when you select a shared space.'
                : 'No shared workspaces yet. Create one to bring collaborators and projects together.'}</p>
            </section>
          </div>

          {selectedWorkspace && (
            <>
              <div className="dc-section-heading"><div><h2>Workspace settings</h2><p>{isOwner ? 'Only the owner can change these details.' : 'Workspace details are managed by its owner.'}</p></div></div>
              <form className="dc-form-panel" onSubmit={saveWorkspace}>
                <label htmlFor="decode-workspace-name">Name
                  <input id="decode-workspace-name" maxLength={80} required disabled={!isOwner || busy} value={name} onChange={event => setName(event.target.value)} />
                </label>
                <label htmlFor="decode-workspace-description">Description
                  <textarea id="decode-workspace-description" maxLength={500} disabled={!isOwner || busy} value={description} onChange={event => setDescription(event.target.value)} />
                </label>
                <label htmlFor="decode-workspace-color">Workspace color
                  <input id="decode-workspace-color" type="color" disabled={!isOwner || busy} value={color} onChange={event => setColor(event.target.value)} />
                </label>
                {isOwner && <div className="dc-workspace-actions"><button className="dc-primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button><button className="dc-danger-button" type="button" disabled={busy} onClick={() => void deleteWorkspace()}>Delete workspace</button></div>}
              </form>

              <div className="dc-workspace-columns">
                <section>
                  <div className="dc-section-heading"><div><h2>People</h2><p>{members.length} {members.length === 1 ? 'member' : 'members'}</p></div></div>
                  <div className="dc-data-list">
                    {members.map(member => (
                      <div className="dc-data-row" key={member.user_id}>
                        <div className="dc-data-row-copy"><strong>{member.name}</strong><p>{member.email ?? `Member ${member.user_id}`} · Joined {formatDate(member.joined_at)}</p></div>
                        {member.role === 'owner' ? <span className="dc-muted-label">Owner</span> : isOwner ? (
                          <div className="dc-member-actions">
                            <select className="dc-member-role" aria-label={`Role for ${member.name}`} value={member.role} onChange={event => void changeMemberRole(member, event.target.value === 'viewer' ? 'viewer' : 'editor')}>
                              <option value="editor">Editor</option><option value="viewer">Viewer</option>
                            </select>
                            <button className="dc-icon-action" type="button" aria-label={`Remove ${member.name}`} onClick={() => void removeMember(member)}><Trash2 size={15} /></button>
                          </div>
                        ) : <span className="dc-muted-label">{member.role}</span>}
                      </div>
                    ))}
                    {!members.length && <p className="dc-form-hint">No workspace members are available.</p>}
                  </div>
                </section>
                {isOwner && (
                  <section>
                    <div className="dc-section-heading"><div><h2>Invite someone</h2><p>Links expire after seven days.</p></div></div>
                    <form className="dc-form-panel" onSubmit={inviteMember}>
                      <label htmlFor="decode-invite-email">Email address
                        <input id="decode-invite-email" type="email" required value={inviteEmail} onChange={event => setInviteEmail(event.target.value)} />
                      </label>
                      <label htmlFor="decode-invite-role">Access
                        <select id="decode-invite-role" value={inviteRole} onChange={event => setInviteRole(event.target.value === 'viewer' ? 'viewer' : 'editor')}>
                          <option value="editor">Can edit</option><option value="viewer">Can view</option>
                        </select>
                      </label>
                      <div><button className="dc-primary-button" type="submit" disabled={busy || !inviteEmail.trim()}><Users size={14} /> Create invite link</button></div>
                      {inviteUrl && <label htmlFor="decode-invite-url">Invitation link
                        <input id="decode-invite-url" readOnly value={inviteUrl} onFocus={event => event.currentTarget.select()} />
                      </label>}
                      {inviteUrl && <div><button className="dc-secondary-button" type="button" onClick={() => void copyInviteLink()}>Copy link <Copy size={13} /></button></div>}
                    </form>
                    {invites.length > 0 && <div className="dc-data-list dc-invite-list">
                      {invites.map(invite => (
                        <div className="dc-data-row" key={invite.id}>
                          <div className="dc-data-row-copy"><strong>{invite.email}</strong><p>{invite.role} · Expires {formatDate(invite.expires_at)}</p></div>
                          <button className="dc-icon-action" type="button" aria-label={`Revoke invitation for ${invite.email}`} onClick={() => void revokeInvite(invite)}><Trash2 size={15} /></button>
                        </div>
                      ))}
                    </div>}
                  </section>
                )}
              </div>
            </>
          )}

          <div className="dc-workspace-project-heading">
            <div><h2>{selectedWorkspace ? selectedWorkspace.name : 'Personal workspace'} projects</h2><p>{visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'}</p></div>
            <Link href="/decode/projects" className="dc-workspace-project-browse">Projects <ArrowRight size={14} /></Link>
          </div>
          {visibleProjects.length ? <div className="dc-workspace-project-list">
            {visibleProjects.map(project => {
              const canMove = project.user_id === user?.id || selectedWorkspace?.owner_id === user?.id
              return <article className="dc-workspace-project-row" key={project.id}>
                <span className="dc-workspace-project-icon"><FileCode2 size={18} /></span>
                <div className="dc-data-row-copy"><strong>{project.name}</strong><p>Edited {formatDate(project.updated_at)} · {project.workspace_id === null ? 'Personal workspace' : project.workspace || 'Shared workspace'}</p></div>
                <div className="dc-workspace-project-actions">
                  {canMove && <select className="dc-member-role" aria-label={`Move ${project.name} to a workspace`} value={project.workspace_id === null ? 'personal' : String(project.workspace_id)} onChange={event => void moveProject(project, event.target.value)}>
                    <option value="personal">Personal</option>
                    {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                  </select>}
                  <Link className="dc-secondary-button" href={`/decode/editor?project=${project.id}`}>Open editor <ArrowRight size={13} /></Link>
                </div>
              </article>
            })}
          </div> : <div className="dc-workspace-project-empty"><FolderOpen size={19} /><div><strong>No projects in this workspace</strong><p>Create a project or move one here from another workspace.</p></div><Link className="dc-secondary-button" href="/decode/projects">Browse projects <ArrowRight size={13} /></Link></div>}
        </>
      )}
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
