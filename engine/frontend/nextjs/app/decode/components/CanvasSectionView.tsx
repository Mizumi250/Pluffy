'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — CanvasSectionView
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:37:03.517Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'
import { getButtonElementStyle, getSectionElementStyle, getSectionResponsiveSettings, isSafeImageUrl, isSafeLinkUrl } from './utils'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from './types'

export function CanvasSectionView({
  section,
  selected,
  onSelect,
  interactive = true,
  viewport = 'desktop',
  selectedId,
  onSelectSection,
  onSectionDragStart,
  onSectionDragOver,
  onSectionDrop,
  canEdit = true,
}: {
  section: CanvasSection
  selected: boolean
  onSelect: () => void
  interactive?: boolean
  viewport?: Viewport
  selectedId?: string
  onSelectSection?: (id: string) => void
  onSectionDragStart?: (event: React.DragEvent<HTMLElement>, section: CanvasSection) => void
  onSectionDragOver?: (event: React.DragEvent<HTMLElement>) => void
  onSectionDrop?: (event: React.DragEvent<HTMLElement>, targetId: string) => void
  canEdit?: boolean
}) {
  const animationClass = section.animation && section.animation !== 'none' ? ` decode-animate-${section.animation}` : ''
  const variantClass = section.variant ? ` decode-variant-${section.variant}` : ''
  const className = `decode-canvas-section decode-canvas-section--${section.kind}${variantClass}${selected ? ' is-selected' : ''}${animationClass}`
  const style = getSectionElementStyle(section, viewport)
  const nestedChildren = section.children?.filter(child =>
    child.visible && !getSectionResponsiveSettings(child, viewport).hidden
  ).map(child => (
    <div
      className="decode-drag-layer decode-nested-layer"
      key={child.id}
      draggable={interactive && canEdit && !child.locked}
      onDragStart={event => onSectionDragStart?.(event, child)}
      onDragOver={onSectionDragOver}
      onDrop={event => onSectionDrop?.(event, child.id)}
    >
      <CanvasSectionView
        section={child}
        selected={child.id === selectedId}
        onSelect={() => onSelectSection?.(child.id)}
        interactive={interactive}
        viewport={viewport}
        selectedId={selectedId}
        onSelectSection={onSelectSection}
        onSectionDragStart={onSectionDragStart}
        onSectionDragOver={onSectionDragOver}
        onSectionDrop={onSectionDrop}
        canEdit={canEdit}
      />
    </div>
  ))

  if (section.kind === 'nav') {
    return (
      <header className={className} style={style}>
        <div className="preview-nav">
          <strong>{section.title}</strong>
          <nav aria-label="Preview navigation"><span>Collection</span><span>Our story</span></nav>
          <span className="preview-nav-action">Explore <ArrowRight size={13} /></span>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </header>
    )
  }

  if (section.kind === 'divider') {
    return (
      <div className={className} style={style}>
        <hr className="decode-divider-line" />
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </div>
    )
  }
  if (section.kind === 'heading') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--element">
          <h2 className="preview-element-heading">{section.title}</h2>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'text') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--element">
          <p className="preview-element-text">{section.title}</p>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'button') {
    const href = isSafeLinkUrl(section.href ?? '') ? section.href ?? '#' : '#'
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component">
          <a className="preview-action" href={href} style={getButtonElementStyle(section, viewport)}>{section.title}</a>
          {section.body && <p className="preview-copy">{section.body}</p>}
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'image') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component">
          {section.imageUrl && isSafeImageUrl(section.imageUrl)
            ? <img className="decode-content-image" src={section.imageUrl} alt={section.imageAlt ?? section.title} />
            : <div className="decode-image-placeholder"><Image size={20} /><span>Choose an image in the inspector</span></div>}
          {section.body && <p className="preview-copy">{section.body}</p>}
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'quote') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component"><blockquote>{section.title}<cite>{section.body}</cite></blockquote></div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'list') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component preview-content--list">
          <h2>{section.title}</h2><ul>{section.body.split(/\r?\n/).filter(Boolean).map((item, index) => <li key={`${section.id}-item-${index}`}>{item}</li>)}</ul>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'form') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component">
          <h2>{section.title}</h2><p className="preview-copy">{section.body}</p>
          <form className="decode-preview-form" onSubmit={event => event.preventDefault()}><label>Email address<input type="email" placeholder="you@example.com" /></label><button type="button">Send inquiry</button></form>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'video') {
    const videoUrl = isSafeLinkUrl(section.videoUrl ?? '') ? section.videoUrl ?? '#' : '#'
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component"><h2>{section.title}</h2><p className="preview-copy">{section.body}</p><a className="decode-video-link" href={videoUrl} target="_blank" rel="noreferrer">Open video <ExternalLink size={12} /></a></div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'card' || section.kind === 'container') {
    return (
      <section className={className} style={style}>
        <div className={`preview-content preview-content--component preview-content--${section.kind}`}>
          {section.title && <h2>{section.title}</h2>}
          {section.body && <p className="preview-copy">{section.body}</p>}
          {nestedChildren?.length ? <div className={`decode-node-children decode-node-children--${section.variant ?? 'stack'}`}>{nestedChildren}</div> : interactive ? <div className="decode-node-empty">Add elements to this group.</div> : null}
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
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
          <div className="hero-art" aria-hidden={section.imageUrl && isSafeImageUrl(section.imageUrl) ? undefined : true}>
            {section.imageUrl && isSafeImageUrl(section.imageUrl)
              ? <img className="hero-image" src={section.imageUrl} alt={section.imageAlt ?? ''} />
              : <><div className="hero-art-sun" /><div className="hero-vase"><span /></div><div className="hero-art-caption">FORM 04 <span>STONEWARE / 2025</span></div></>}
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
      {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
    </section>
  )
}
