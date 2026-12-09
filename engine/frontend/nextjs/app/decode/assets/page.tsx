'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/assets
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:38.706Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { loadDecodeProjects, parseProjectDocument, updateDecodeProject } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:assets)
const DecodeAssetsPage = () => {
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [document, setDocument] = useState<ProjectDocument | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedProject = projects.find(project => String(project.id) === selectedId)

  useEffect(() => {
    let active = true
    loadDecodeProjects()
      .then(rows => {
        if (!active) return
        setProjects(rows)
        if (rows.length) setSelectedId(String(rows[0].id))
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Projects could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedProject) {
      setDocument(null)
      return
    }
    try {
      setDocument(parseProjectDocument(selectedProject.data))
      setError(null)
    } catch (cause) {
      setDocument(null)
      setError(cause instanceof Error ? cause.message : 'Project assets could not be read.')
    }
  }, [selectedProject])

  const saveAssets = async (assets: ProjectAsset[]) => {
    if (!selectedProject || !document) return
    setBusy(true)
    setError(null)
    try {
      const next = { ...document, assets }
      const saved = await updateDecodeProject(selectedProject.id, { data: JSON.stringify(next) })
      setProjects(current => current.map(project => project.id === saved.id ? saved : project))
      setDocument(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Assets could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const uploadAsset = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file || !document) return
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
    if (!allowedTypes.includes(file.type)) {
      setError('Choose a PNG, JPEG, WebP, GIF, or AVIF image.')
      return
    }
    if (file.size > 1024 * 1024) {
      setError('Each image must be 1 MB or smaller.')
      return
    }
    if (document.assets.reduce((total, asset) => total + asset.dataUrl.length, 0) + file.size * 1.4 > 5_600_000) {
      setError('This project has reached its 5 MB image storage limit. Remove an image before adding another.')
      return
    }
    const reader = new FileReader()
    reader.onerror = () => setError('The selected image could not be read.')
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('The selected image could not be read.')
        return
      }
      const asset: ProjectAsset = {
        id: crypto.randomUUID(),
        name: file.name.slice(0, 180),
        mimeType: file.type,
        dataUrl: reader.result,
        createdAt: new Date().toISOString(),
      }
      void saveAssets([...document.assets, asset])
    }
    reader.readAsDataURL(file)
  }

  return (
    <AppShell active="assets" title="Assets" description="Keep project images together with the designs that use them.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your projects…</div> : projects.length ? (
        <>
          <div className="dc-form-panel">
            <label htmlFor="decode-assets-project">Project
              <select id="decode-assets-project" value={selectedId} onChange={event => setSelectedId(event.target.value)}>
                {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
            <p className="dc-form-hint">Images are saved inside the selected project. PNG, JPEG, WebP, GIF, and AVIF files up to 1 MB are supported.</p>
            <label htmlFor="decode-asset-upload">Add an image
              <input id="decode-asset-upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={busy || !document} onChange={uploadAsset} />
            </label>
          </div>
          <div className="dc-section-heading"><div><h2>Project images</h2><p>{document?.assets.length ?? 0} saved {document?.assets.length === 1 ? 'image' : 'images'}</p></div>
            {selectedProject && <Link className="dc-secondary-button" href={`/decode/editor?project=${selectedProject.id}`}>Open project <ArrowRight size={13} /></Link>}
          </div>
          {document?.assets.length ? (
            <div className="dc-data-list">
              {document.assets.map(asset => (
                <div className="dc-data-row" key={asset.id}>
                  <img className="dc-asset-preview" src={asset.dataUrl} alt="" />
                  <div className="dc-data-row-copy"><strong>{asset.name}</strong><p>{asset.mimeType} · Added {new Date(asset.createdAt).toLocaleDateString()}</p></div>
                  <button className="dc-icon-action" type="button" aria-label={`Remove ${asset.name}`} disabled={busy} onClick={() => void saveAssets(document.assets.filter(item => item.id !== asset.id))}><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
          ) : <div className="dc-empty"><Image size={24} /><strong>No images in this project</strong><p>Add an image above to keep it with this project's design.</p></div>}
        </>
      ) : <div className="dc-empty"><FolderOpen size={24} /><strong>Create a project first</strong><p>Project images are stored with their design.</p><Link className="dc-primary-button" href="/decode/projects">Go to projects <ArrowRight size={13} /></Link></div>}
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Assets = () => {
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
        <DecodeAssetsPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Assets
