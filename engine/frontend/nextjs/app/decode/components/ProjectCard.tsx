'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — ProjectCard
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:13.644Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'
import { formatDate, isRecord } from './utils'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from './types'

export function ProjectCard({
  project,
  onDelete,
  onOpen,
  onDuplicate,
  onToggleShare,
  onExport,
}: {
  project: DecodeProject
  onDelete: (project: DecodeProject) => void
  onOpen: (project: DecodeProject) => void
  onDuplicate: (project: DecodeProject) => void
  onToggleShare: (project: DecodeProject) => void
  onExport: (project: DecodeProject) => void
}) {
  const { user } = useAuthStore()
  const canDelete = project.user_id === user?.id
  const canEdit = project.can_edit !== false
  let pageCount = 0
  try {
    const parsed: unknown = JSON.parse(project.data)
    if (isRecord(parsed) && Array.isArray(parsed.pages)) pageCount = parsed.pages.length
  } catch {
    pageCount = 0
  }
  return (
    <article className="dc-project-card">
      <button className="dc-project-open" type="button" onClick={() => onOpen(project)} aria-label={`Open ${project.name}`}>
        <div className="dc-project-cover">
          <div className="dc-cover-window">
            <div className="dc-cover-nav"><span /> <i /><i /><i /></div>
            <div className="dc-cover-hero"><div><b /> <b /> <small /></div><span /></div>
            <div className="dc-cover-cards"><i /><i /><i /></div>
          </div>
        </div>
        <div className="dc-project-card-info">
          <div><h2>{project.name}</h2><p>{project.workspace_id === null ? 'Personal' : project.workspace || 'Workspace'} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}</p></div>
          <span className={`dc-project-visibility${project.is_public ? ' is-public' : ''}`}>
            {project.is_public ? <Globe2 size={13} /> : <ShieldCheck size={13} />}
            {project.is_public ? 'Public' : 'Private'}
          </span>
        </div>
      </button>
      <div className="dc-project-card-foot">
        <span>Edited {formatDate(project.updated_at)}</span>
        <div className="dc-project-actions">
          <button type="button" className="dc-icon-action" disabled={!canEdit} onClick={() => onDuplicate(project)} aria-label={`Duplicate ${project.name}`} title="Duplicate"><Copy size={14} /></button>
          <button type="button" className="dc-icon-action" disabled={!canEdit} onClick={() => onToggleShare(project)} aria-label={`${project.is_public ? 'Make private' : 'Share'} ${project.name}`} title={project.is_public ? 'Make private' : 'Share'}><Share2 size={14} /></button>
          <button type="button" className="dc-icon-action" onClick={() => onExport(project)} aria-label={`Export ${project.name}`} title="Export"><Download size={14} /></button>
        {canDelete && <button type="button" className="dc-icon-action" onClick={() => onDelete(project)} aria-label={`Delete ${project.name}`}><Trash2 size={15} /></button>}
        </div>
      </div>
    </article>
  )
}
