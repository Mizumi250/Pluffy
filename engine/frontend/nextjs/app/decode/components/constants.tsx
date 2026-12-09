// ============================================================
// ARKZEN GENERATED SHARED CONSTANTS — decode
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:48:47.401Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from './types'


export const SECTION_KINDS: SectionKind[] = ['nav', 'hero', 'story', 'gallery', 'cta', 'button', 'image', 'card', 'quote', 'divider', 'list', 'form', 'video', 'container', 'heading', 'text']

export const SECTION_VARIANTS: Partial<Record<SectionKind, { value: string; label: string }[]>> = {
  nav: [{ value: 'standard', label: 'Standard' }, { value: 'centered', label: 'Centered' }],
  hero: [{ value: 'split', label: 'Split' }, { value: 'centered', label: 'Centered' }],
  gallery: [{ value: 'grid', label: 'Grid' }, { value: 'featured', label: 'Featured' }],
  button: [
    { value: 'primary', label: 'Primary' }, { value: 'secondary', label: 'Secondary' },
    { value: 'success', label: 'Success' }, { value: 'warning', label: 'Warning' },
    { value: 'danger', label: 'Danger' }, { value: 'ghost', label: 'Ghost' },
  ],
  card: [{ value: 'standard', label: 'Standard' }, { value: 'outlined', label: 'Outlined' }, { value: 'elevated', label: 'Elevated' }],
  container: [{ value: 'stack', label: 'Stack' }, { value: 'row', label: 'Row' }, { value: 'grid', label: 'Grid' }],
}

export const EDITOR_THEMES = [
  { name: 'DeCode', color: '#2858d8' }, { name: 'Mint', color: '#7dd3fc' },
  { name: 'Sunset', color: '#f97316' }, { name: 'Lavender', color: '#a855f7' },
  { name: 'Forest', color: '#059669' }, { name: 'Rose', color: '#ec4899' },
  { name: 'Ocean', color: '#1e40af' }, { name: 'Amber', color: '#d97706' },
  { name: 'Sage', color: '#10b981' }, { name: 'Purple', color: '#7c3aed' },
  { name: 'Teal', color: '#0f766e' }, { name: 'Crimson', color: '#dc2626' },
  { name: 'Indigo', color: '#4f46e5' }, { name: 'Emerald', color: '#16a34a' },
  { name: 'Pink', color: '#db2777' }, { name: 'Cyan', color: '#0891b2' },
  { name: 'Violet', color: '#6d28d9' }, { name: 'Lime', color: '#4d7c0f' },
  { name: 'Fuchsia', color: '#c026d3' }, { name: 'Sky', color: '#0284c7' },
  { name: 'Orange', color: '#ea580c' }, { name: 'Slate', color: '#475569' },
]

export const TEMPLATES: TemplateDefinition[] = [
  {
    id: 'studio',
    name: 'Studio portfolio',
    description: 'A focused home for a creative practice and its selected work.',
    image: '/tatemonos/decode/assets/images/template-studio.svg',
    title: 'Make room for good ideas.',
    body: 'A small independent studio building useful, thoughtful things for the web.',
    accent: '#2858d8',
    background: '#edf2ff',
  },
  {
    id: 'journal',
    name: 'Field journal',
    description: 'A calm editorial layout for stories, notes, and photography.',
    image: '/tatemonos/decode/assets/images/template-journal.svg',
    title: 'Stories from the everyday.',
    body: 'Observations, places, and small details worth keeping.',
    accent: '#315b70',
    background: '#eef4f6',
  },
]

export const INITIAL_SECTIONS: CanvasSection[] = [
  {
    id: 'navigation',
    kind: 'nav',
    label: 'Navigation',
    title: 'northline',
    body: '',
    accent: '#2858d8',
    background: '#ffffff',
    fontSize: 20,
    align: 'left',
    visible: true,
  },
  {
    id: 'hero',
    kind: 'hero',
    label: 'Hero section',
    title: 'Make room for good ideas.',
    body: 'A small independent studio building useful, thoughtful things for the web.',
    accent: '#2858d8',
    background: '#edf2ff',
    fontSize: 56,
    align: 'left',
    visible: true,
  },
  {
    id: 'collection',
    kind: 'gallery',
    label: 'Featured collection',
    title: 'Selected work, made with care.',
    body: 'A few recent projects, built around clear thinking and considered details.',
    accent: '#2858d8',
    background: '#ffffff',
    fontSize: 38,
    align: 'left',
    visible: true,
  },
  {
    id: 'closing',
    kind: 'cta',
    label: 'Closing section',
    title: 'Have a good one in mind?',
    body: 'Tell us what you are trying to make and we will find a clear place to start.',
    accent: '#2858d8',
    background: '#e6edff',
    fontSize: 42,
    align: 'center',
    visible: true,
  },
]

export const SECTION_OPTIONS: { kind: SectionKind; label: string; category: string; icon: typeof Type }[] = [
  { kind: 'nav', label: 'Navigation', category: 'Structure', icon: Columns3 },
  { kind: 'container', label: 'Container', category: 'Structure', icon: Square },
  { kind: 'hero', label: 'Hero section', category: 'Structure', icon: LayoutTemplate },
  { kind: 'heading', label: 'Heading', category: 'Content', icon: Type },
  { kind: 'text', label: 'Text', category: 'Content', icon: Type },
  { kind: 'story', label: 'Text block', category: 'Content', icon: Type },
  { kind: 'quote', label: 'Quote', category: 'Content', icon: Quote },
  { kind: 'list', label: 'List', category: 'Content', icon: List },
  { kind: 'card', label: 'Card', category: 'Content', icon: Square },
  { kind: 'gallery', label: 'Gallery', category: 'Media', icon: Image },
  { kind: 'image', label: 'Image', category: 'Media', icon: FileImage },
  { kind: 'video', label: 'Video', category: 'Media', icon: Video },
  { kind: 'divider', label: 'Divider', category: 'Structure', icon: Minus },
  { kind: 'button', label: 'Button', category: 'Actions', icon: MousePointer2 },
  { kind: 'cta', label: 'Call to action', category: 'Actions', icon: CheckCircle2 },
  { kind: 'form', label: 'Contact form', category: 'Actions', icon: Folder },
]

export const ELEMENT_KINDS: SectionKind[] = ['heading', 'text', 'image', 'divider']

export const ELEMENT_OPTIONS: PaletteOption[] = SECTION_OPTIONS
  .filter(option => ELEMENT_KINDS.includes(option.kind))
  .map(option => ({ ...option, id: option.kind, kind: option.kind }))

export const COMPONENT_OPTIONS: PaletteOption[] = [
  { id: 'hero', componentId: 'hero', label: 'Hero', category: 'Page sections', icon: LayoutTemplate },
  { id: 'feature-card', componentId: 'feature-card', label: 'Feature card', category: 'Content', icon: Square },
  { id: 'call-to-action', componentId: 'call-to-action', label: 'Call to action', category: 'Actions', icon: CheckCircle2 },
]
