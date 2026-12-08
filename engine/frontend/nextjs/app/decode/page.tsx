'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/index
// Layout: guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.827Z
// ============================================================

import React, { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from './components/AppShell'
import { CanvasSectionView } from './components/CanvasSectionView'
import { DecodeAuthFrame } from './components/DecodeAuthFrame'
import { ProjectCard } from './components/ProjectCard'
import { TemplateCard } from './components/TemplateCard'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './components/types'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:index)
const DecodeLandingPage = () => (
  <main className="dc-landing">
    <header className="dc-landing-header">
      <Link className="dc-brand" href="/decode"><img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" /><span>DeCode</span></Link>
      <nav aria-label="Main navigation"><Link href="/decode/templates">Templates</Link><Link href="/decode/login">Sign in</Link></nav>
      <Link className="dc-primary-button" href="/decode/register">Create account <ArrowRight size={14} /></Link>
    </header>
    <section className="dc-landing-hero">
      <div>
        <p className="dc-kicker">DESIGN TO CODE · YOUR WORK, YOUR WAY</p>
        <h1>A page you can inspect, then ship.</h1>
        <p>Arrange page sections, edit their details, and watch the React, CSS, or HTML take shape beside the design.</p>
        <div className="dc-heading-actions"><Link className="dc-primary-button" href="/decode/register">Create your account <ArrowRight size={14} /></Link><Link className="dc-secondary-button" href="/decode/templates">Browse templates</Link></div>
      </div>
      <img src="/tatemonos/decode/assets/images/landing-canvas.svg" alt="A page layout preview inside the DeCode editor" />
    </section>
    <section className="dc-landing-process" aria-label="How a page takes shape">
      <p><strong>01 / Arrange</strong>Place sections in the order your page needs.</p>
      <p><strong>02 / Refine</strong>Change copy, color, alignment, and heading scale.</p>
      <p><strong>03 / Take it with you</strong>Copy the source or download the finished HTML.</p>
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
