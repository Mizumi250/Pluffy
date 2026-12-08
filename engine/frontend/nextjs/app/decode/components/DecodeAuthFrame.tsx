'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — DecodeAuthFrame
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.668Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './types'

export const DecodeAuthFrame = ({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children: React.ReactNode
}) => (
  <main className="decode-auth">
    <header className="decode-auth-header">
      <Link className="decode-auth-brand" href="/decode">
        <img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
        <span>DeCode</span>
      </Link>
      <Link className="decode-auth-back" href="/decode">Back to DeCode</Link>
    </header>
    <div className="decode-auth-layout">
      <section className="decode-auth-main">
        <div className="decode-auth-form">
          <p className="decode-auth-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="decode-auth-description">{description}</p>
          {children}
        </div>
      </section>
      <aside className="decode-auth-art" aria-label="DeCode page and code preview">
        <img src="/tatemonos/decode/assets/images/landing-canvas.svg" alt="A page layout preview inside the DeCode editor" />
        <div className="decode-auth-art-caption">
          <span>DESIGN VIEW</span>
          <span>HTML · CSS · REACT</span>
        </div>
        <p>Keep the design. Take the code.</p>
      </aside>
    </div>
  </main>
)
