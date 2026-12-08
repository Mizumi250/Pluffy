'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — TemplateCard
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.660Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './types'

export function TemplateCard({
  template,
  onUse,
}: {
  template: TemplateDefinition
  onUse: (template: TemplateDefinition) => void
}) {
  return (
    <article className="dc-template-card">
      <img src={template.image} alt="" className="dc-template-cover" />
      <div className="dc-template-copy"><h2>{template.name}</h2><p>{template.description}</p></div>
      <button type="button" className="dc-secondary-button" onClick={() => onUse(template)}>Use this template <ArrowRight size={14} /></button>
    </article>
  )
}
