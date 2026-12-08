'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — ProjectCard
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.656Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'
import { formatDate, isRecord } from './utils'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './types'

export function ProjectCard({
  project,
  onDelete,
  onOpen,
}: {
  project: DecodeProject
  onDelete: (project: DecodeProject) => void
  onOpen: (project: DecodeProject) => void
}) {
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
          <div><h2>{project.name}</h2><p>{project.workspace || 'Personal'} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}</p></div>
          <span className={`dc-project-visibility${project.is_public ? ' is-public' : ''}`}>
            {project.is_public ? <Globe2 size={13} /> : <ShieldCheck size={13} />}
            {project.is_public ? 'Public' : 'Private'}
          </span>
        </div>
      </button>
      <div className="dc-project-card-foot">
        <span>Edited {formatDate(project.updated_at)}</span>
        <button type="button" className="dc-icon-action" onClick={() => onDelete(project)} aria-label={`Delete ${project.name}`}><Trash2 size={15} /></button>
      </div>
    </article>
  )
}
