'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/index
// Layout: guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:17.101Z
// ============================================================

import React, { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from './components/AppShell'
import { CanvasSectionView } from './components/CanvasSectionView'
import { DecodeAuthFrame } from './components/DecodeAuthFrame'
import { ProjectCard } from './components/ProjectCard'
import { TemplateCard } from './components/TemplateCard'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from './components/types'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:index)
const DecodeLandingPage = () => (
  <main className="dc-landing">
    <header className="dc-landing-header">
      <Link className="dc-brand" href="/decode"><img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" /><span>DeCode</span></Link>
      <nav aria-label="Main navigation"><Link href="/decode/templates">Templates</Link><Link href="/decode/login">Sign in</Link></nav>
      <Link className="dc-primary-button" href="/decode/register">Create account <ArrowRight size={14} /></Link>
    </header>
    <section className="dc-landing-hero" aria-label="Design and code in one workspace">
      <div className="dc-landing-intro">
        <p className="dc-kicker">DESIGN TO CODE, WITHOUT THE HANDOFF</p>
        <h1>Design the page.<br />Own the code.</h1>
      </div>
      <div className="dc-landing-summary">
        <p>Build your page in a visual editor, then take the real React, CSS, or HTML with you.</p>
        <div className="dc-heading-actions">
          <Link className="dc-primary-button" href="/decode/register">Start designing <ArrowRight size={14} /></Link>
          <Link className="dc-landing-text-link" href="/decode/templates">Explore templates <ArrowRight size={14} /></Link>
        </div>
      </div>
      <img className="dc-landing-preview" src="/tatemonos/decode/assets/images/landing-canvas.svg" alt="DeCode's editor showing a page canvas with section controls" />
    </section>
    <section className="dc-landing-process" aria-label="How a page takes shape">
      <div className="dc-landing-process-heading">
        <p className="dc-kicker">A SIMPLE WORKFLOW</p>
        <h2>From first draft to files you can use.</h2>
      </div>
      <p><strong><span>01</span>Arrange</strong>Put sections in the order your page needs.</p>
      <p><strong><span>02</span>Refine</strong>Tune copy, color, alignment, and type scale.</p>
      <p><strong><span>03</span>Export</strong>Copy the source or download your finished HTML.</p>
    </section>
  </main>
)

// Wrapper for animation + layout
const ArkzenPage_Decode_Index = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <GuestLayout>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <DecodeLandingPage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_Decode_Index
