'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — CanvasSectionView
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.663Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from './types'

export function CanvasSectionView({
  section,
  selected,
  onSelect,
}: {
  section: CanvasSection
  selected: boolean
  onSelect: () => void
}) {
  const className = `decode-canvas-section decode-canvas-section--${section.kind}${selected ? ' is-selected' : ''}`
  const style = {
    backgroundColor: section.background,
    '--section-accent': section.accent,
    '--heading-size': `${section.fontSize}px`,
    '--text-align': section.align,
  } as React.CSSProperties

  if (section.kind === 'nav') {
    return (
      <header className={className} style={style}>
        <div className="preview-nav">
          <strong>{section.title}</strong>
          <nav aria-label="Preview navigation"><span>Collection</span><span>Our story</span></nav>
          <span className="preview-nav-action">Explore <ArrowRight size={13} /></span>
        </div>
        <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />
      </header>
    )
  }

  return (
    <section className={className} style={style}>
      <div className={`preview-content preview-content--${section.kind}`}>
        <p className="preview-eyebrow">{section.label === 'Hero section' ? 'A quieter kind of form' : section.label}</p>
        <h2>{section.title}</h2>
        <p className="preview-copy">{section.body}</p>
        {section.kind === 'hero' && (
          <span className="preview-action">Explore the collection <ArrowRight size={14} /></span>
        )}
        {section.kind === 'hero' && (
          <div className="hero-art" aria-hidden="true">
            <div className="hero-art-sun" />
            <div className="hero-vase"><span /></div>
            <div className="hero-art-caption">FORM 04 <span>STONEWARE / 2025</span></div>
          </div>
        )}
        {section.kind === 'gallery' && (
          <div className="preview-products">
            {['Mizu cup', 'Asa vase', 'Nagi bowl'].map((name, index) => (
              <div className="preview-product" key={name}>
                <div className={`product-shape product-shape--${index + 1}`} aria-hidden="true"><span /></div>
                <span>{name}</span>
              </div>
            ))}
          </div>
        )}
        {section.kind === 'cta' && <span className="preview-action">Find your piece <ArrowRight size={14} /></span>}
      </div>
      <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />
    </section>
  )
}
