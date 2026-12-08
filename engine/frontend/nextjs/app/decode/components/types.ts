// ============================================================
// ARKZEN GENERATED TYPES — decode
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.642Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'

export type SectionKind = 'nav' | 'hero' | 'story' | 'gallery' | 'cta'

export type TextAlign = 'left' | 'center'

export type CodeTab = 'jsx' | 'css' | 'html'

export type Viewport = 'desktop' | 'tablet' | 'mobile'

export type CanvasSection = {
  id: string
  kind: SectionKind
  label: string
  title: string
  body: string
  accent: string
  background: string
  fontSize: number
  align: TextAlign
  visible: boolean
  imageUrl?: string
}

export type SitePage = {
  id: string
  name: string
  sections: CanvasSection[]
}

export type ProjectAsset = { id: string; name: string; mimeType: string; dataUrl: string; createdAt: string }

export type ProjectRevision = { id: string; title: string; createdAt: string; pages: SitePage[] }

export type ProjectComment = { id: string; author: string; body: string; createdAt: string }

export type ProjectDocument = {
  version: 1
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
  data: string
  is_public: boolean
  created_at: string
  updated_at: string
}

export type DecodeFeedback = { id: number; category: string; message: string; status: string; created_at: string }

export type EditorPreferences = { viewport: Viewport; mode: 'design' | 'code' }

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
