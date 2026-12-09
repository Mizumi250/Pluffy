// ============================================================
// ARKZEN GENERATED TYPES — decode
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:48:47.433Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

export type SectionKind = 'nav' | 'hero' | 'story' | 'gallery' | 'cta' | 'button' | 'image' | 'card' | 'quote' | 'divider' | 'list' | 'form' | 'video' | 'container' | 'heading' | 'text'

export type TextAlign = 'left' | 'center' | 'right' | 'justify'

export type CodeTab = 'jsx' | 'css' | 'html'

export type Viewport = 'desktop' | 'tablet' | 'mobile'

export type ResponsiveSectionSettings = { fontSize?: number; padding?: number; columns?: number; hidden?: boolean }

export type ResponsiveSectionOverrides = Partial<Record<Viewport, ResponsiveSectionSettings>>

export type CanvasSection = {
  id: string
  kind: SectionKind
  variant?: string
  label: string
  title: string
  body: string
  accent: string
  background: string
  fontSize: number
  align: TextAlign
  visible: boolean
  locked?: boolean
  padding?: number
  maxWidth?: number
  columns?: number
  gap?: number
  radius?: number
  fontFamily?: 'sans' | 'serif' | 'mono'
  fontWeight?: number
  lineHeight?: number
  letterSpacing?: number
  opacity?: number
  shadow?: boolean
  animation?: 'none' | 'fade' | 'rise' | 'scale'
  href?: string
  videoUrl?: string
  responsive?: ResponsiveSectionOverrides
  imageUrl?: string
  imageAlt?: string
  children?: CanvasSection[]
}

export type SitePage = {
  id: string
  name: string
  sections: CanvasSection[]
}

export type ProjectAsset = { id: string; name: string; mimeType: string; dataUrl: string; createdAt: string }

export type ProjectRevision = { id: string; title: string; createdAt: string; pages: SitePage[] }

export type ProjectComment = { id: string; author: string; authorId?: number; body: string; createdAt: string }

export type ProjectDocument = {
  version: 1
  revision: number
  pages: SitePage[]
  assets: ProjectAsset[]
  revisions: ProjectRevision[]
  comments: ProjectComment[]
  outputFormat: 'html' | 'react'
}

export type DecodeProject = {
  id: number
  user_id: number
  name: string
  description: string | null
  workspace: string | null
  workspace_id: number | null
  data: string
  is_public: boolean
  can_edit?: boolean
  created_at: string
  updated_at: string
}

export type DecodeWorkspace = {
  id: number
  owner_id: number
  name: string
  description: string | null
  color: string
  created_at: string
  updated_at: string
}

export type DecodeWorkspaceMember = {
  user_id: number
  name: string
  email: string | null
  role: 'owner' | 'editor' | 'viewer'
  joined_at: string
}

export type DecodeWorkspaceInvite = {
  id: number
  workspace_id: number
  email: string
  role: 'editor' | 'viewer'
  token: string
  expires_at: string
  created_at: string
}

export type WorkspaceCanvasItem = {
  id: string
  kind: 'note' | 'frame' | 'project'
  title: string
  body: string
  x: number
  y: number
  color: string
  projectId?: number
  assigneeId?: number | null
}

export type WorkspaceCanvasComment = {
  id: string
  author: string
  authorId?: number
  body: string
  createdAt: string
}

export type WorkspaceCanvas = { items: WorkspaceCanvasItem[]; comments: WorkspaceCanvasComment[] }

export type DecodeFeedback = { id: number; category: string; message: string; status: string; created_at: string }

export type EditorPreferences = {
  viewport: Viewport
  mode: 'design' | 'code'
  themeMode: 'light' | 'dark'
  accentColor: string
}

export type TemplateDefinition = {
  id: string
  name: string
  description: string
  image: string
  title: string
  body: string
  accent: string
  background: string
}

if (typeof window !== 'undefined') setActiveTatemono('decode')

export type SectionTreeItem = { section: CanvasSection; depth: number; parentId: string | null }

export type ComponentTemplateId = 'hero' | 'feature-card' | 'call-to-action'

export type PaletteOption = {
  id: string
  label: string
  category: string
  icon: typeof Type
  kind?: SectionKind
  componentId?: ComponentTemplateId
}
