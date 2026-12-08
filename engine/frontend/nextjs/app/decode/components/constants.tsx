// ============================================================
// ARKZEN GENERATED SHARED CONSTANTS — decode
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.618Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './types'


export const SECTION_KINDS: SectionKind[] = ['nav', 'hero', 'story', 'gallery', 'cta']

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

export const SECTION_OPTIONS: { kind: SectionKind; label: string; icon: typeof Type }[] = [
  { kind: 'hero', label: 'Hero', icon: Columns3 },
  { kind: 'story', label: 'Text block', icon: Type },
  { kind: 'gallery', label: 'Collection', icon: Image },
  { kind: 'cta', label: 'Call to action', icon: MousePointer2 },
]
