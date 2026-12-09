// ============================================================
// ARKZEN GENERATED UTILITIES — decode
// Source: @arkzen:components (decode)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:37.751Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from './types'

import { COMPONENT_OPTIONS, INITIAL_SECTIONS, SECTION_KINDS, SECTION_VARIANTS, TEMPLATES } from './constants'

export function isSectionKind(value: string): value is SectionKind {
  return SECTION_KINDS.some(kind => kind === value)
}

export function canContainChildren(kind: SectionKind): boolean {
  return kind === 'container' || kind === 'card'
}

export function isComponentTemplateId(value: string): value is ComponentTemplateId {
  return COMPONENT_OPTIONS.some(option => option.componentId === value)
}

export function flattenSectionTree(sections: CanvasSection[], depth = 0, parentId: string | null = null): SectionTreeItem[] {
  return sections.flatMap(section => [
    { section, depth, parentId },
    ...(section.children ? flattenSectionTree(section.children, depth + 1, section.id) : []),
  ])
}

export function findSectionInTree(sections: CanvasSection[], id: string): CanvasSection | undefined {
  for (const section of sections) {
    if (section.id === id) return section
    const child = section.children ? findSectionInTree(section.children, id) : undefined
    if (child) return child
  }
  return undefined
}

export function updateSectionInTree(
  sections: CanvasSection[],
  id: string,
  update: (section: CanvasSection) => CanvasSection,
): CanvasSection[] {
  return sections.map(section => {
    if (section.id === id) return update(section)
    if (!section.children) return section
    return { ...section, children: updateSectionInTree(section.children, id, update) }
  })
}

export function removeSectionFromTree(sections: CanvasSection[], id: string): CanvasSection[] {
  return sections
    .filter(section => section.id !== id)
    .map(section => section.children
      ? { ...section, children: removeSectionFromTree(section.children, id) }
      : section)
}

export function insertAfterSection(sections: CanvasSection[], targetId: string, inserted: CanvasSection): CanvasSection[] {
  const index = sections.findIndex(section => section.id === targetId)
  if (index >= 0) return [...sections.slice(0, index + 1), inserted, ...sections.slice(index + 1)]
  let didInsert = false
  const next = sections.map(section => {
    if (didInsert || !section.children) return section
    const children = insertAfterSection(section.children, targetId, inserted)
    if (children !== section.children) {
      didInsert = true
      return { ...section, children }
    }
    return section
  })
  return didInsert ? next : sections
}

export function insertBeforeSection(sections: CanvasSection[], targetId: string, inserted: CanvasSection): CanvasSection[] {
  const index = sections.findIndex(section => section.id === targetId)
  if (index >= 0) return [...sections.slice(0, index), inserted, ...sections.slice(index)]
  let didInsert = false
  const next = sections.map(section => {
    if (didInsert || !section.children) return section
    const children = insertBeforeSection(section.children, targetId, inserted)
    if (children !== section.children) {
      didInsert = true
      return { ...section, children }
    }
    return section
  })
  return didInsert ? next : sections
}

export function sectionContainsId(section: CanvasSection, id: string): boolean {
  return section.id === id || Boolean(section.children?.some(child => sectionContainsId(child, id)))
}

export function reorderSiblingsInTree(sections: CanvasSection[], sourceId: string, targetId: string): CanvasSection[] {
  const sourceIndex = sections.findIndex(section => section.id === sourceId)
  const targetIndex = sections.findIndex(section => section.id === targetId)
  if (sourceIndex >= 0 && targetIndex >= 0) {
    const next = [...sections]
    const [source] = next.splice(sourceIndex, 1)
    next.splice(targetIndex, 0, source)
    return next
  }
  return sections.map(section => section.children
    ? { ...section, children: reorderSiblingsInTree(section.children, sourceId, targetId) }
    : section)
}

export function cloneSectionTree(section: CanvasSection, isRoot = true, regenerateIds = true): CanvasSection {
  return {
    ...section,
    id: regenerateIds ? `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : section.id,
    label: isRoot ? `${section.label} copy` : section.label,
    locked: false,
    responsive: section.responsive ? { ...section.responsive } : undefined,
    children: section.children?.map(child => cloneSectionTree(child, false, regenerateIds)),
  }
}

export function isCanvasSection(value: unknown, depth = 0): value is CanvasSection {
  if (typeof value !== 'object' || value === null) return false
  const section = value as Record<string, unknown>
  return (
    depth <= 12 &&
    typeof section.id === 'string' &&
    typeof section.kind === 'string' &&
    isSectionKind(section.kind) &&
    typeof section.label === 'string' &&
    typeof section.title === 'string' &&
    typeof section.body === 'string' &&
    isHexColor(section.accent) &&
    isHexColor(section.background) &&
    typeof section.fontSize === 'number' &&
    section.fontSize >= 10 &&
    section.fontSize <= 100 &&
    (section.align === 'left' || section.align === 'center' || section.align === 'right' || section.align === 'justify') &&
    typeof section.visible === 'boolean' &&
    (section.locked === undefined || typeof section.locked === 'boolean') &&
    (section.padding === undefined || (typeof section.padding === 'number' && section.padding >= 0 && section.padding <= 200)) &&
    (section.maxWidth === undefined || (typeof section.maxWidth === 'number' && section.maxWidth >= 240 && section.maxWidth <= 1600)) &&
    (section.columns === undefined || (typeof section.columns === 'number' && Number.isInteger(section.columns) && section.columns >= 1 && section.columns <= 4)) &&
    (section.gap === undefined || (typeof section.gap === 'number' && section.gap >= 0 && section.gap <= 64)) &&
    (section.radius === undefined || (typeof section.radius === 'number' && section.radius >= 0 && section.radius <= 64)) &&
    (section.fontFamily === undefined || section.fontFamily === 'sans' || section.fontFamily === 'serif' || section.fontFamily === 'mono') &&
    (section.fontWeight === undefined || (typeof section.fontWeight === 'number' && section.fontWeight >= 300 && section.fontWeight <= 900)) &&
    (section.lineHeight === undefined || (typeof section.lineHeight === 'number' && section.lineHeight >= 0.8 && section.lineHeight <= 2.5)) &&
    (section.letterSpacing === undefined || (typeof section.letterSpacing === 'number' && section.letterSpacing >= -5 && section.letterSpacing <= 20)) &&
    (section.opacity === undefined || (typeof section.opacity === 'number' && section.opacity >= 0.1 && section.opacity <= 1)) &&
    (section.shadow === undefined || typeof section.shadow === 'boolean') &&
    (section.animation === undefined || section.animation === 'none' || section.animation === 'fade' || section.animation === 'rise' || section.animation === 'scale') &&
    (section.href === undefined || (typeof section.href === 'string' && section.href.length <= 2048 && isSafeLinkUrl(section.href))) &&
    (section.videoUrl === undefined || (typeof section.videoUrl === 'string' && section.videoUrl.length <= 2048 && isSafeLinkUrl(section.videoUrl))) &&
    (section.responsive === undefined || isResponsiveSectionOverrides(section.responsive)) &&
    (section.imageUrl === undefined || (typeof section.imageUrl === 'string' && isSafeImageUrl(section.imageUrl))) &&
    (section.imageAlt === undefined || (typeof section.imageAlt === 'string' && section.imageAlt.length <= 160)) &&
    (section.variant === undefined || (typeof section.variant === 'string' &&
      SECTION_VARIANTS[section.kind]?.some(variant => variant.value === section.variant) === true)) &&
    (section.children === undefined || (canContainChildren(section.kind) &&
      Array.isArray(section.children) && section.children.length <= 100 &&
      section.children.every(child => isCanvasSection(child, depth + 1))))
  )
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
}

export function isSafeImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(value)
}

export function isSafeLinkUrl(value: string): boolean {
  return value === '' || value.startsWith('#') || value.startsWith('/') && !value.startsWith('//') ||
    /^(https?:|mailto:|tel:)/i.test(value)
}

export function isResponsiveSectionOverrides(value: unknown): value is ResponsiveSectionOverrides {
  if (!isRecord(value)) return false
  return Object.entries(value).every(([viewport, settings]) => {
    if (viewport !== 'desktop' && viewport !== 'tablet' && viewport !== 'mobile') return false
    if (!isRecord(settings)) return false
    return (
      (settings.fontSize === undefined || typeof settings.fontSize === 'number' && settings.fontSize >= 10 && settings.fontSize <= 100) &&
      (settings.padding === undefined || typeof settings.padding === 'number' && settings.padding >= 0 && settings.padding <= 200) &&
      (settings.columns === undefined || typeof settings.columns === 'number' && Number.isInteger(settings.columns) && settings.columns >= 1 && settings.columns <= 4) &&
      (settings.hidden === undefined || typeof settings.hidden === 'boolean')
    )
  })
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isSitePage(value: unknown): value is SitePage {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    Array.isArray(value.sections) &&
    value.sections.length > 0 &&
    value.sections.every(section => isCanvasSection(section))
}

export function isProjectAsset(value: unknown): value is ProjectAsset {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.mimeType === 'string' &&
    value.mimeType.startsWith('image/') &&
    typeof value.dataUrl === 'string' &&
    isSafeImageUrl(value.dataUrl) &&
    typeof value.createdAt === 'string'
}

export function isProjectRevision(value: unknown): value is ProjectRevision {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.createdAt === 'string' &&
    Array.isArray(value.pages) &&
    value.pages.every(isSitePage)
}

export function isProjectComment(value: unknown): value is ProjectComment {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.author === 'string' &&
    (value.authorId === undefined || typeof value.authorId === 'number') &&
    typeof value.body === 'string' &&
    typeof value.createdAt === 'string'
}

export function parseProjectDocument(raw: string): ProjectDocument {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('This project has unreadable design data. It was not changed.')
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.pages) || !parsed.pages.every(isSitePage)) {
    throw new Error('This project has an unsupported design format. It was not changed.')
  }
  const assets = parsed.assets === undefined ? [] : parsed.assets
  const revisions = parsed.revisions === undefined ? [] : parsed.revisions
  const comments = parsed.comments === undefined ? [] : parsed.comments
  const revision = parsed.revision === undefined ? 0 : parsed.revision
  if (
    typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0 ||
    !Array.isArray(assets) || !assets.every(isProjectAsset) ||
    !Array.isArray(revisions) || !revisions.every(isProjectRevision) ||
    !Array.isArray(comments) || !comments.every(isProjectComment)
  ) {
    throw new Error('This project contains invalid saved items. It was not changed.')
  }
  return {
    version: 1,
    revision,
    pages: parsed.pages,
    assets,
    revisions,
    comments,
    outputFormat: parsed.outputFormat === 'html' ? 'html' : 'react',
  }
}

export function createDefaultDocument(templateId = 'studio'): ProjectDocument {
  const template = TEMPLATES.find(option => option.id === templateId) ?? TEMPLATES[0]
  const sections = INITIAL_SECTIONS.map(section => section.kind === 'hero'
    ? { ...section, title: template.title, body: template.body, accent: template.accent, background: template.background }
    : { ...section, accent: template.accent })
  return {
    version: 1,
    revision: 0,
    pages: [{ id: 'home', name: 'Home', sections }],
    assets: [],
    revisions: [],
    comments: [],
    outputFormat: 'react',
  }
}

export async function decodeApi(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await arkzenFetch(`/api/decode${path}`, options)
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error(response.ok
      ? 'The server returned an unreadable response.'
      : `The request failed with status ${response.status}.`)
  }
  if (!response.ok) {
    const message = isRecord(payload) && typeof payload.message === 'string'
      ? payload.message
      : `The request failed with status ${response.status}.`
    throw new Error(message)
  }
  return payload
}

export function isDecodeProject(value: unknown): value is DecodeProject {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.user_id === 'number' &&
    typeof value.name === 'string' &&
    (typeof value.description === 'string' || value.description === null) &&
    (typeof value.workspace === 'string' || value.workspace === null) &&
    (typeof value.workspace_id === 'number' || value.workspace_id === null) &&
    typeof value.data === 'string' &&
    typeof value.is_public === 'boolean' &&
    (value.can_edit === undefined || typeof value.can_edit === 'boolean') &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

export function isDecodeWorkspace(value: unknown): value is DecodeWorkspace {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.owner_id === 'number' &&
    typeof value.name === 'string' &&
    (typeof value.description === 'string' || value.description === null) &&
    typeof value.color === 'string' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

export function isDecodeWorkspaceMember(value: unknown): value is DecodeWorkspaceMember {
  return isRecord(value) &&
    typeof value.user_id === 'number' &&
    typeof value.name === 'string' &&
    (typeof value.email === 'string' || value.email === null) &&
    (value.role === 'owner' || value.role === 'editor' || value.role === 'viewer') &&
    typeof value.joined_at === 'string'
}

export function isDecodeWorkspaceInvite(value: unknown): value is DecodeWorkspaceInvite {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.workspace_id === 'number' &&
    typeof value.email === 'string' &&
    (value.role === 'editor' || value.role === 'viewer') &&
    typeof value.token === 'string' &&
    typeof value.expires_at === 'string' &&
    typeof value.created_at === 'string'
}

export function isWorkspaceCanvasItem(value: unknown): value is WorkspaceCanvasItem {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    (value.kind === 'note' || value.kind === 'frame' || value.kind === 'project') &&
    typeof value.title === 'string' &&
    value.title.length <= 100 &&
    typeof value.body === 'string' &&
    value.body.length <= 1000 &&
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    value.x >= 0 &&
    value.x <= 5000 &&
    typeof value.y === 'number' &&
    Number.isFinite(value.y) &&
    value.y >= 0 &&
    value.y <= 5000 &&
    isHexColor(value.color) &&
    (value.projectId === undefined || (typeof value.projectId === 'number' && Number.isSafeInteger(value.projectId))) &&
    (value.assigneeId === undefined || value.assigneeId === null || (typeof value.assigneeId === 'number' && Number.isSafeInteger(value.assigneeId)))
}

export function isWorkspaceCanvasComment(value: unknown): value is WorkspaceCanvasComment {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.author === 'string' &&
    (value.authorId === undefined || typeof value.authorId === 'number') &&
    typeof value.body === 'string' &&
    value.body.length <= 1000 &&
    typeof value.createdAt === 'string'
}

export function parseWorkspaceCanvas(raw: unknown): WorkspaceCanvas {
  if (raw === null || raw === '') return { items: [], comments: [] }
  if (typeof raw !== 'string') throw new Error('The server returned invalid canvas data.')
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('This workspace canvas contains unreadable data.')
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.items) || parsed.items.length > 150
    || !parsed.items.every(isWorkspaceCanvasItem) || !Array.isArray(parsed.comments)
    || parsed.comments.length > 500 || !parsed.comments.every(isWorkspaceCanvasComment)) {
    throw new Error('This workspace canvas contains unsupported data.')
  }
  return { items: parsed.items, comments: parsed.comments }
}

export function getProjectFromPayload(payload: unknown): DecodeProject {
  const candidate = isRecord(payload) && !('id' in payload) ? payload.data : payload
  if (!isDecodeProject(candidate)) throw new Error('The server returned an invalid project record.')
  return candidate
}

export function getProjectsFromPayload(payload: unknown): DecodeProject[] {
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeProject)) {
    throw new Error('The server returned an invalid project list.')
  }
  return rows
}

export async function loadDecodeProjects(): Promise<DecodeProject[]> {
  return getProjectsFromPayload(await decodeApi('/projects'))
}

export async function loadDecodeWorkspaces(): Promise<DecodeWorkspace[]> {
  const payload = await decodeApi('/workspaces')
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeWorkspace)) {
    throw new Error('The server returned an invalid workspace list.')
  }
  return rows
}

export async function loadDecodeWorkspaceMembers(id: number): Promise<DecodeWorkspaceMember[]> {
  const payload = await decodeApi(`/workspaces/${id}/members`)
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeWorkspaceMember)) {
    throw new Error('The server returned an invalid workspace member list.')
  }
  return rows
}

export async function loadDecodeWorkspaceInvites(id: number): Promise<DecodeWorkspaceInvite[]> {
  const payload = await decodeApi(`/workspaces/${id}/invites`)
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeWorkspaceInvite)) {
    throw new Error('The server returned an invalid workspace invitation list.')
  }
  return rows
}

export async function loadDecodeWorkspaceCanvas(id: number): Promise<{ canvas: WorkspaceCanvas; version: number }> {
  const payload = await decodeApi(`/workspaces/${id}/canvas`)
  if (!isRecord(payload) || typeof payload.version !== 'number' || !Number.isSafeInteger(payload.version) || payload.version < 0) {
    throw new Error('The server returned an invalid workspace canvas version.')
  }
  return { canvas: parseWorkspaceCanvas(payload.canvas_data), version: payload.version }
}

export async function saveDecodeWorkspaceCanvas(
  id: number,
  canvas: WorkspaceCanvas,
  version: number,
): Promise<number> {
  const payload = await decodeApi(`/workspaces/${id}/canvas`, {
    method: 'PUT',
    body: JSON.stringify({ canvas_data: JSON.stringify(canvas), version }),
  })
  if (!isRecord(payload) || typeof payload.version !== 'number' || !Number.isSafeInteger(payload.version)) {
    throw new Error('The server returned an invalid workspace canvas version.')
  }
  return payload.version
}

export async function updateDecodeProject(
  id: number,
  changes: Partial<Pick<DecodeProject, 'workspace' | 'workspace_id' | 'data'>>,
): Promise<DecodeProject> {
  const payload = await decodeApi(`/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
  return getProjectFromPayload(payload)
}

export async function moveDecodeProject(id: number, workspaceId: number | null): Promise<DecodeProject> {
  return getProjectFromPayload(await decodeApi(`/projects/${id}/workspace`, {
    method: 'PUT',
    body: JSON.stringify({ workspace_id: workspaceId }),
  }))
}

export async function createDecodeWorkspace(input: {
  name: string
  description: string
  color: string
}): Promise<DecodeWorkspace> {
  const payload = await decodeApi('/workspaces', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  const candidate = isRecord(payload) && !('id' in payload) ? payload.data : payload
  if (!isDecodeWorkspace(candidate)) throw new Error('The server returned an invalid workspace record.')
  return candidate
}

export async function updateDecodeWorkspace(
  id: number,
  changes: Pick<DecodeWorkspace, 'name' | 'description' | 'color'>,
): Promise<DecodeWorkspace> {
  const payload = await decodeApi(`/workspaces/${id}`, {
    method: 'PUT',
    body: JSON.stringify(changes),
  })
  const candidate = isRecord(payload) && !('id' in payload) ? payload.data : payload
  if (!isDecodeWorkspace(candidate)) throw new Error('The server returned an invalid workspace record.')
  return candidate
}

export async function createDecodeWorkspaceInvite(
  workspaceId: number,
  email: string,
  role: 'editor' | 'viewer',
): Promise<{ invite: DecodeWorkspaceInvite; url: string }> {
  const payload = await decodeApi(`/workspaces/${workspaceId}/invites`, {
    method: 'POST',
    body: JSON.stringify({ email, role }),
  })
  if (!isRecord(payload) || !isDecodeWorkspaceInvite(payload.invite) || typeof payload.url !== 'string') {
    throw new Error('The server returned an invalid invitation.')
  }
  return { invite: payload.invite, url: payload.url }
}

export function getEditorPreferences(): EditorPreferences {
  const defaults: EditorPreferences = { viewport: 'desktop', mode: 'design', themeMode: 'light', accentColor: '#2858d8' }
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem('decode:editor-preferences')
    if (!raw) return defaults
    const value: unknown = JSON.parse(raw)
    if (
      isRecord(value) &&
      (value.viewport === 'desktop' || value.viewport === 'tablet' || value.viewport === 'mobile') &&
      (value.mode === 'design' || value.mode === 'code')
    ) return {
      viewport: value.viewport,
      mode: value.mode,
      themeMode: value.themeMode === 'dark' ? 'dark' : 'light',
      accentColor: isHexColor(value.accentColor) ? value.accentColor : defaults.accentColor,
    }
    window.localStorage.removeItem('decode:editor-preferences')
  } catch {
    return defaults
  }
  return defaults
}

export function saveEditorPreferences(preferences: EditorPreferences): void {
  try {
    window.localStorage.setItem('decode:editor-preferences', JSON.stringify(preferences))
  } catch {
    throw new Error('Your browser could not save these preferences.')
  }
}

export function isDecodeFeedback(value: unknown): value is DecodeFeedback {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.category === 'string' &&
    typeof value.message === 'string' &&
    typeof value.status === 'string' &&
    typeof value.created_at === 'string'
}

export function getFeedbackFromPayload(payload: unknown): DecodeFeedback[] {
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeFeedback)) {
    throw new Error('The server returned an invalid feedback list.')
  }
  return rows
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character] ?? character))
}

export function highlightGeneratedCode(source: string): React.ReactNode[] {
  const tokenPattern = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|<\/?[A-Za-z][\w.-]*|#[\da-f]{3,8}\b|\b(?:import|from|export|default|function|return|const|let|var|interface|type|as|className|style|aria-label|href|src|alt|rel|display|grid|flex|color|background|padding|margin|border|font-size|width|height)\b|\b\d+(?:\.\d+)?(?:px|rem|em|%)?\b/gi
  const output: React.ReactNode[] = []
  let cursor = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = tokenPattern.exec(source)) !== null) {
    if (match.index > cursor) output.push(source.slice(cursor, match.index))
    const token = match[0]
    const className = token.startsWith('//') || token.startsWith('/*') || token.startsWith('<!--')
      ? 'decode-token-comment'
      : token.startsWith('"') || token.startsWith("'") || token.startsWith('`')
        ? 'decode-token-string'
        : token.startsWith('<')
          ? 'decode-token-tag'
          : token.startsWith('#')
            ? 'decode-token-color'
            : /^\d/.test(token)
              ? 'decode-token-number'
              : 'decode-token-keyword'
    output.push(<span className={className} key={`code-token-${index}`}>{token}</span>)
    cursor = match.index + token.length
    index += 1
  }
  if (cursor < source.length) output.push(source.slice(cursor))
  return output
}

export function downloadText(filename: string, content: string, mimeType: string): void {
  const url = window.URL.createObjectURL(new Blob([content], { type: mimeType }))
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
}

export function getSectionResponsiveSettings(section: CanvasSection, viewport: Viewport): ResponsiveSectionSettings {
  return viewport === 'desktop' ? {} : section.responsive?.[viewport] ?? {}
}

export function getSectionFontFamily(section: CanvasSection): string {
  return section.fontFamily === 'serif'
    ? 'Georgia, "Times New Roman", serif'
    : section.fontFamily === 'mono'
      ? 'ui-monospace, SFMono-Regular, Consolas, monospace'
      : '"Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif'
}

export function getSectionRuntimeStyle(section: CanvasSection, viewport: Viewport = 'desktop'): React.CSSProperties {
  const responsive = getSectionResponsiveSettings(section, viewport)
  const fontFamily = getSectionFontFamily(section)
  return {
    backgroundColor: section.background,
    '--section-accent': section.accent,
    '--section-heading-font': section.fontFamily === undefined ? 'Georgia, "Times New Roman", serif' : fontFamily,
    '--section-heading-weight': section.fontWeight ?? 400,
    '--section-heading-line-height': section.lineHeight ?? 1.04,
    '--section-heading-letter-spacing': section.letterSpacing === undefined ? '-.055em' : `${section.letterSpacing}px`,
    '--section-opacity': section.opacity ?? 1,
    '--heading-size': `${responsive.fontSize ?? section.fontSize}px`,
    '--section-padding': `${responsive.padding ?? section.padding ?? (section.kind === 'nav' ? 20 : 56)}px`,
    '--section-columns': responsive.columns ?? section.columns ?? 3,
    '--section-gap': `${section.gap ?? 16}px`,
    borderRadius: `${section.radius ?? 0}px`,
    fontFamily,
    fontWeight: section.fontWeight ?? 600,
    lineHeight: section.lineHeight ?? 1.45,
    letterSpacing: `${section.letterSpacing ?? 0}px`,
    opacity: section.opacity ?? 1,
    boxShadow: section.shadow ? '0 12px 30px rgba(27, 40, 67, .12)' : 'none',
    textAlign: section.align,
    maxWidth: `${section.maxWidth ?? 1120}px`,
    marginInline: 'auto',
  } as React.CSSProperties
}

export function getSectionElementStyle(section: CanvasSection, viewport: Viewport = 'desktop'): React.CSSProperties {
  const style = getSectionRuntimeStyle(section, viewport)
  return section.kind === 'button' ? { ...style, borderRadius: 0 } : style
}

export function getButtonElementStyle(section: CanvasSection, viewport: Viewport = 'desktop'): React.CSSProperties {
  const responsive = getSectionResponsiveSettings(section, viewport)
  return {
    borderRadius: `${section.radius ?? 0}px`,
    fontFamily: getSectionFontFamily(section),
    fontSize: `${responsive.fontSize ?? section.fontSize}px`,
    fontWeight: section.fontWeight ?? 600,
    lineHeight: section.lineHeight ?? 1.45,
    letterSpacing: `${section.letterSpacing ?? 0}px`,
    marginTop: section.body ? '20px' : '0px',
  }
}

export function styleAttribute(style: React.CSSProperties): string {
  return Object.entries(style).map(([key, value]) => {
    const property = key.startsWith('--') ? key : key.replace(/[A-Z]/g, character => `-${character.toLowerCase()}`)
    return `${property}:${String(value)}`
  }).join(';')
}

export function sectionStyleAttribute(section: CanvasSection): string {
  return styleAttribute(getSectionElementStyle(section))
}

export function buttonStyleAttribute(section: CanvasSection): string {
  return styleAttribute(getButtonElementStyle(section))
}

export function makeSection(kind: SectionKind): CanvasSection {
  const presets: Record<SectionKind, Omit<CanvasSection, 'id' | 'kind' | 'visible'>> = {
    nav: { label: 'Navigation', title: 'northline', body: 'Collection · Our story · Contact', accent: '#2858d8', background: '#ffffff', fontSize: 20, align: 'left' },
    hero: { label: 'Hero section', title: 'A good place to begin.', body: 'Introduce the idea behind your page in a few clear words.', accent: '#2858d8', background: '#edf2ff', fontSize: 52, align: 'left' },
    story: { label: 'Text block', title: 'Made with intention.', body: 'Share the details that make this work meaningful.', accent: '#2858d8', background: '#ffffff', fontSize: 40, align: 'left' },
    gallery: { label: 'Gallery', title: 'A few favorites.', body: 'A considered selection, with room for each piece to speak.', accent: '#2858d8', background: '#ffffff', fontSize: 38, align: 'left' },
    cta: { label: 'Call to action', title: 'Make it yours.', body: 'Give visitors one clear next step.', accent: '#2858d8', background: '#e6edff', fontSize: 42, align: 'center' },
    button: { label: 'Button', title: 'Get started', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 18, align: 'center', href: '#contact' },
    image: { label: 'Image', title: 'Add image', body: '', accent: '#2858d8', background: '#eef1f6', fontSize: 28, align: 'center' },
    card: { label: 'Card', title: 'A thoughtful detail.', body: 'Use a card to group related content and actions.', accent: '#2858d8', background: '#f7f8fb', fontSize: 26, align: 'left' },
    quote: { label: 'Quote', title: '“Make it simple, but significant.”', body: 'A note worth remembering.', accent: '#2858d8', background: '#f5f2ec', fontSize: 34, align: 'center' },
    divider: { label: 'Divider', title: '', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 16, align: 'left' },
    list: { label: 'List', title: 'A few details', body: 'First idea\\nSecond idea\\nThird idea', accent: '#2858d8', background: '#ffffff', fontSize: 28, align: 'left' },
    form: { label: 'Contact form', title: 'Start a conversation.', body: 'Tell us a little about what you are making.', accent: '#2858d8', background: '#f7f8fb', fontSize: 34, align: 'left' },
    video: { label: 'Video', title: 'A closer look.', body: 'Add a video link in the inspector.', accent: '#2858d8', background: '#eef1f6', fontSize: 32, align: 'center' },
    container: { label: 'Container', title: 'Group your content.', body: 'Use this section to introduce a group of related blocks.', accent: '#2858d8', background: '#ffffff', fontSize: 30, align: 'left' },
    heading: { label: 'Heading', title: 'A clear heading', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 36, align: 'left' },
    text: { label: 'Text', title: 'Write your text here.', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 16, align: 'left' },
  }
  const preset = presets[kind]
  const defaultVariants: Partial<Record<SectionKind, string>> = {
    nav: 'standard',
    hero: 'split',
    gallery: 'grid',
    button: 'primary',
    card: 'standard',
    container: 'stack',
  }
  return {
    ...preset,
    id: `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    variant: defaultVariants[kind],
    visible: true,
    locked: false,
    padding: kind === 'nav' ? 20 : ['divider', 'heading', 'text', 'button', 'image'].includes(kind) ? 0 : 56,
    maxWidth: 1120,
    columns: kind === 'gallery' ? 3 : 1,
    gap: 16,
    radius: kind === 'button' ? 6 : ['heading', 'text', 'image', 'divider'].includes(kind) ? 0 : 12,
    fontFamily: 'sans',
    fontWeight: 600,
    lineHeight: 1.45,
    letterSpacing: 0,
    opacity: 1,
    shadow: kind === 'card',
    animation: 'none',
  }
}

export function makeComponent(templateId: ComponentTemplateId): CanvasSection {
  const makeChild = (
    kind: SectionKind,
    label: string,
    title: string,
    fontSize: number,
    background = '#ffffff',
  ): CanvasSection => ({
    ...makeSection(kind),
    label,
    title,
    body: '',
    fontSize,
    background,
    padding: 0,
    radius: kind === 'button' ? 6 : 0,
  })
  const heading = (title: string, fontSize = 34) => makeChild('heading', 'Heading', title, fontSize)
  const text = (title: string) => makeChild('text', 'Text', title, 16)
  const button = (title: string) => makeChild('button', 'Button', title, 15, '#ffffff')
  const children: CanvasSection[] = templateId === 'feature-card'
    ? [
        makeChild('image', 'Image', 'Add an image', 24, '#eef1f6'),
        heading('A thoughtful detail.', 26),
        text('Describe the feature and why it matters.'),
        button('Learn more'),
      ]
    : templateId === 'call-to-action'
      ? [
          heading('Make it yours.', 38),
          text('Give visitors one clear next step.'),
          button('Get started'),
        ]
      : [
          heading('A good place to begin.', 48),
          text('Introduce your idea in a few clear words.'),
          button('Explore the collection'),
        ]
  const groupKind = templateId === 'feature-card' ? 'card' : 'container'
  const labels: Record<ComponentTemplateId, string> = {
    hero: 'Hero component',
    'feature-card': 'Feature card component',
    'call-to-action': 'Call to action component',
  }
  return {
    ...makeSection(groupKind),
    label: labels[templateId],
    title: '',
    body: '',
    background: templateId === 'hero' ? '#edf2ff' : templateId === 'call-to-action' ? '#e6edff' : '#f7f8fb',
    padding: templateId === 'feature-card' ? 24 : 40,
    radius: templateId === 'feature-card' ? 16 : 12,
    fontSize: 18,
    children,
  }
}

export function makeJsx(sections: CanvasSection[]): string {
  const renderSection = (section: CanvasSection): string => {
    const title = JSON.stringify(section.title)
    const body = JSON.stringify(section.body)
    const style = `${JSON.stringify(getSectionElementStyle(section))} as React.CSSProperties`
    const href = JSON.stringify(isSafeLinkUrl(section.href ?? '') ? section.href ?? '#' : '#')
    const variantClass = section.variant ? ` site-variant--${section.variant}` : ''

    if (section.kind === 'nav') {
      return `      <header className="site-nav${variantClass}" style={${style}}>
        <a className="site-logo" href="/">{${title}}</a>
        <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
        <a className="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
      </header>`
    }

    if (section.kind === 'divider') return `      <hr className="site-divider${variantClass}" style={${style}} />`
    if (section.kind === 'heading') {
      return `      <section className="site-element site-element--heading${variantClass}" style={${style}}><h2>{${title}}</h2></section>`
    }
    if (section.kind === 'text') {
      return `      <section className="site-element site-element--text${variantClass}" style={${style}}><p>{${title}}</p></section>`
    }
    if (section.kind === 'button') {
      const buttonStyle = `${JSON.stringify(getButtonElementStyle(section))} as React.CSSProperties`
      return `      <section className="site-component site-component--button${variantClass}" style={${style}}><a className="action-link" style={${buttonStyle}} href={${href}}>{${title}}</a>${section.body ? `<p className="section-copy">{${body}}</p>` : ''}</section>`
    }
    if (section.kind === 'image') {
      const image = section.imageUrl && isSafeImageUrl(section.imageUrl)
        ? `<img src={${JSON.stringify(section.imageUrl)}} alt={${JSON.stringify(section.imageAlt ?? section.title)}} />`
        : `<div className="image-placeholder">Choose an image in the editor</div>`
      return `      <figure className="site-component site-component--image${variantClass}" style={${style}}>${image}${section.body ? `<figcaption>{${body}}</figcaption>` : ''}</figure>`
    }
    if (section.kind === 'quote') {
      return `      <blockquote className="site-component site-component--quote${variantClass}" style={${style}}><p>{${title}}</p><cite>{${body}}</cite></blockquote>`
    }
    if (section.kind === 'list') {
      const rows = section.body.split(/\r?\n/).map(row => `          <li>{${JSON.stringify(row)}}</li>`).join('\n')
      return `      <section className="site-component site-component--list${variantClass}" style={${style}}><h2>{${title}}</h2><ul>\n${rows}\n        </ul></section>`
    }
    if (section.kind === 'form') {
      return `      <section className="site-component site-component--form${variantClass}" style={${style}}><h2>{${title}}</h2><p>{${body}}</p><form><label>Email address<input type="email" placeholder="you@example.com" /></label><button type="button">Send inquiry</button></form></section>`
    }
    if (section.kind === 'video') {
      const videoUrl = JSON.stringify(isSafeLinkUrl(section.videoUrl ?? '') ? section.videoUrl ?? '#' : '#')
      return `      <section className="site-component site-component--video${variantClass}" style={${style}}><h2>{${title}}</h2><p>{${body}}</p><a href={${videoUrl}} rel="noreferrer">Open video ↗</a></section>`
    }
    if (section.kind === 'card' || section.kind === 'container') {
      const children = section.children?.filter(child => child.visible).map(renderSection).join('\n') ?? ''
      const heading = section.title ? `<h2>{${title}}</h2>` : ''
      const copy = section.body ? `<p>{${body}}</p>` : ''
      return `      <section className="site-component site-component--${section.kind}${variantClass}" style={${style}}>${heading}${copy}<div className="site-node-children site-node-children--${section.variant ?? 'stack'}">\n${children}\n        </div></section>`
    }

    const tag = section.kind === 'hero' ? 'hero' : section.kind === 'gallery' ? 'collection' : section.kind
    const headingTag = section.kind === 'hero' ? 'h1' : 'h2'
    const galleryItems = ['Mizu cup', 'Asa vase', 'Nagi bowl'].map((name, index) => (
      `          <article className="collection-item">
            <div className="collection-art collection-art--${index + 1}" aria-hidden="true"></div>
            <span>${name}</span>
          </article>`
    )).join('\n')
    const heroArt = section.imageUrl && isSafeImageUrl(section.imageUrl)
      ? `<img className="hero-image" src={${JSON.stringify(section.imageUrl)}} alt={${JSON.stringify(section.imageAlt ?? '')}} />`
      : `<div className="hero-art-sun"></div>
          <div className="hero-vase"><span></span></div>
          <div className="hero-art-caption">FORM 04 <span>STONEWARE / 2025</span></div>`
    const heroAria = section.imageUrl && isSafeImageUrl(section.imageUrl) ? '' : ' aria-hidden="true"'
    const extra = section.kind === 'hero'
      ? `\n        <div className="hero-art"${heroAria}>
          ${heroArt}
        </div>`
      : section.kind === 'gallery'
        ? `\n        <div className="collection-grid">\n${galleryItems}\n        </div>`
        : section.kind === 'cta'
          ? `\n        <a className="action-link" href="#collection">Find your piece <span aria-hidden="true">→</span></a>`
          : ''
    const eyebrow = JSON.stringify(section.kind === 'hero' ? 'A quieter kind of form' : section.label)

    return `      <section id="${tag}" className="site-section site-section--${tag}${variantClass}" style={${style}}>
        <p className="section-label">{${eyebrow}}</p>
        <${headingTag}>{${title}}</${headingTag}>
        <p className="section-copy">{${body}}</p>${extra}
      </section>`
  }
  const blocks = sections.filter(section => section.visible).map(renderSection)

  const generatedCssImport = ['import', "'./page.css'"].join(' ')

  return `import React from 'react'
${generatedCssImport}

export default function SiteHomePage() {
  return (
    <main className="studio-page">
${blocks.join('\n')}
    </main>
  )
}`
}

export function makeCss(): string {
  return `.studio-page {
  color: #242621;
  font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif;
  margin: 0 auto;
  max-width: 1120px;
}

.site-nav {
  align-items: center;
  display: flex;
  justify-content: space-between;
  padding: 24px clamp(20px, 5vw, 64px);
}

.site-nav nav {
  display: flex;
  gap: 28px;
}

.site-nav a,
.action-link {
  color: inherit;
  text-decoration: none;
}

.site-logo {
  font-size: var(--heading-size, 22px);
  font-weight: 700;
  letter-spacing: -0.06em;
}

.site-section {
  padding: clamp(52px, 8vw, 104px) clamp(20px, 8vw, 112px);
}

.site-element {
  padding: var(--section-padding, 0) 8%;
}

.site-element--heading h2 {
  color: #242621;
  font-family: var(--section-heading-font, Georgia, serif);
  font-size: var(--heading-size, 36px);
  font-weight: var(--section-heading-weight, 600);
  letter-spacing: var(--section-heading-letter-spacing, -.055em);
  line-height: var(--section-heading-line-height, 1.04);
  margin: 0;
}

.site-element--text p {
  color: #66675f;
  font-size: var(--heading-size, 16px);
  line-height: 1.65;
  margin: 0;
  max-width: 720px;
}

.site-section--hero {
  min-height: 440px;
  padding-right: 42%;
  position: relative;
}

.site-section h1,
.site-section h2 {
  font-size: var(--heading-size, 52px);
  letter-spacing: -0.055em;
  line-height: 1.04;
  margin: 14px 0;
  max-width: 720px;
}

.section-label {
  color: var(--accent, #2858d8);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.section-copy {
  color: #66675f;
  line-height: 1.7;
  max-width: 480px;
}

.hero-art {
  align-items: center;
  background: #dfe6f3;
  bottom: 8%;
  display: flex;
  justify-content: center;
  overflow: hidden;
  position: absolute;
  right: 6%;
  top: 8%;
  width: 32%;
}

.hero-image {
  height: 100%;
  inset: 0;
  object-fit: cover;
  position: absolute;
  width: 100%;
}

.hero-art::before {
  border: 1px solid #fff9;
  border-radius: 50%;
  content: "";
  height: 170px;
  position: absolute;
  right: -32px;
  top: -54px;
  width: 170px;
}

.hero-art-sun {
  background: #f0c99b;
  border-radius: 50%;
  height: 90px;
  position: absolute;
  right: 22%;
  top: 18%;
  width: 90px;
}

.hero-vase {
  background: linear-gradient(110deg, #8b9db9, #b8c2d2 55%, #798aa6);
  border-radius: 38% 38% 24% 24% / 25% 25% 10% 10%;
  bottom: 20%;
  height: 47%;
  position: absolute;
  width: 38%;
}

.hero-vase::before {
  background: #8293ac;
  border-radius: 35% 35% 0 0;
  content: "";
  height: 14%;
  left: 33%;
  position: absolute;
  top: -10%;
  width: 34%;
}

.hero-vase::after {
  background: #6f809a;
  border-radius: 50%;
  content: "";
  height: 9px;
  left: 0;
  position: absolute;
  right: 0;
  top: -2px;
}

.hero-vase span {
  background: #ffffff24;
  border-radius: 50%;
  height: 57%;
  left: 18%;
  position: absolute;
  top: 22%;
  width: 8%;
}

.hero-art-caption {
  bottom: 12px;
  color: #5d6b82;
  display: flex;
  font-size: 7px;
  justify-content: space-between;
  left: 12px;
  letter-spacing: .1em;
  position: absolute;
  right: 12px;
}

.hero-art-caption span { color: #78869d; }

.collection-grid {
  display: grid;
  gap: 11px;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 26px;
}

.collection-item {
  color: #5c605b;
  display: flex;
  flex-direction: column;
  font-size: 9px;
  gap: 8px;
}

.collection-art {
  align-items: center;
  background: #e9e5db;
  display: flex;
  height: 92px;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

.collection-art::before {
  background: linear-gradient(115deg, #b9a995, #d6c9b8 60%, #ad9c87);
  content: "";
  height: 46px;
  position: absolute;
  width: 42px;
}

.collection-art--1::before { border-radius: 25% 25% 35% 35%; }
.collection-art--1::after { background: #b7a792; border-radius: 50%; content: ""; height: 7px; position: absolute; top: 23px; width: 19px; }
.collection-art--2 { background: #e8ebee; }
.collection-art--2::before { background: linear-gradient(105deg, #778ba9, #a5b2c3 58%, #687b99); border-radius: 30% 30% 16% 16% / 16% 16% 8% 8%; height: 55px; width: 38px; }
.collection-art--3 { background: #edf0e9; }
.collection-art--3::before { background: linear-gradient(115deg, #9aab96, #bdc5b4 60%, #879483); border-radius: 50% 50% 42% 42%; height: 33px; width: 58px; }

.action-link {
  background: var(--section-accent, #2858d8);
  border-radius: 999px;
  color: #fff;
  display: inline-flex;
  gap: 14px;
  margin-top: 20px;
  padding: 13px 20px;
}

.site-section--cta h2,
.site-section--cta .section-copy { margin-left: auto; margin-right: auto; }

.site-component { margin: 0 auto; padding: 48px; }
.site-component--button { padding: var(--section-padding, 0) 8%; text-align: center; }
.site-component--button .section-copy { color: #75766f; font-size: 11px; line-height: var(--section-heading-line-height, 1.75); margin: 14px auto 0; max-width: 340px; }
.site-node-children { display: grid; gap: var(--section-gap, 16px); margin-top: 20px; }
.site-node-children--row { grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; }
.site-node-children--grid { grid-template-columns: repeat(var(--section-columns, 2), minmax(0, 1fr)); }
.site-component--button.site-variant--secondary .action-link { background: transparent; border: 1px solid var(--section-accent); color: var(--section-accent); }
.site-component--button.site-variant--success .action-link { background: #16835d; }
.site-component--button.site-variant--warning .action-link { background: #d97706; }
.site-component--button.site-variant--danger .action-link { background: #c2414b; }
.site-component--button.site-variant--ghost .action-link { background: transparent; color: var(--section-accent); }
.site-component--card { border: 1px solid #e4e8ef; }
.site-component--image img { display: block; height: auto; max-height: 520px; object-fit: cover; width: 100%; }
.site-component--image figcaption { color: #707784; font-size: 13px; margin-top: 10px; }
.site-component--quote { border-left: 4px solid var(--accent, #2858d8); font-size: var(--heading-size, 30px); }
.site-component--quote cite { color: #767d88; display: block; font-size: 13px; font-style: normal; margin-top: 16px; }
.site-component--list ul { line-height: 1.8; margin: 18px 0 0; padding-left: 22px; }
.site-component--form form { display: grid; gap: 12px; margin-top: 22px; max-width: 440px; }
.site-component--form label { display: grid; font-size: 12px; gap: 7px; }
.site-component--form input { border: 1px solid #dfe4ec; border-radius: 6px; font: inherit; padding: 12px; }
.site-component--form button { background: var(--accent, #2858d8); border: 0; border-radius: 6px; color: white; cursor: pointer; padding: 12px 18px; }
.site-component--video { text-align: center; }
.site-component--video a { color: var(--accent, #2858d8); }
.site-divider { border: 0; border-top: 1px solid #dfe4ec; margin: 0 auto; width: min(100% - 40px, 1120px); }
.image-placeholder { align-items: center; background: #e8ebf1; color: #778191; display: flex; justify-content: center; min-height: 220px; }

@media (max-width: 640px) {
  .site-nav nav { display: none; }
  .site-section--hero { min-height: 360px; padding-right: 43%; }
  .collection-grid { gap: 8px; grid-template-columns: repeat(min(var(--section-columns, 3), 2), minmax(0, 1fr)); }
}`
}

export function makeHtml(sections: CanvasSection[]): string {
  const renderSection = (section: CanvasSection): string => {
    const style = escapeHtml(sectionStyleAttribute(section))
    const variantClass = section.variant ? ` site-variant--${escapeHtml(section.variant)}` : ''
    if (section.kind === 'nav') {
      return `<header class="site-nav${variantClass}" style="${style}">
  <a class="site-logo" href="#">${escapeHtml(section.title)}</a>
  <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
  <a class="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
</header>`
    }
    if (section.kind === 'divider') return `<hr class="site-divider${variantClass}" style="${style}">`
    if (section.kind === 'heading') {
      return `<section class="site-element site-element--heading${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2></section>`
    }
    if (section.kind === 'text') {
      return `<section class="site-element site-element--text${variantClass}" style="${style}"><p>${escapeHtml(section.title)}</p></section>`
    }
    if (section.kind === 'button') {
      const href = isSafeLinkUrl(section.href ?? '') ? section.href ?? '#' : '#'
      const buttonStyle = escapeHtml(buttonStyleAttribute(section))
      return `<section class="site-component site-component--button${variantClass}" style="${style}"><a class="action-link" style="${buttonStyle}" href="${escapeHtml(href)}">${escapeHtml(section.title)}</a>${section.body ? `<p class="section-copy">${escapeHtml(section.body)}</p>` : ''}</section>`
    }
    if (section.kind === 'image') {
      const image = section.imageUrl && isSafeImageUrl(section.imageUrl)
        ? `<img src="${escapeHtml(section.imageUrl)}" alt="${escapeHtml(section.imageAlt ?? section.title)}">`
        : '<div class="image-placeholder">Choose an image in the editor</div>'
      return `<figure class="site-component site-component--image${variantClass}" style="${style}">${image}${section.body ? `<figcaption>${escapeHtml(section.body)}</figcaption>` : ''}</figure>`
    }
    if (section.kind === 'quote') {
      return `<blockquote class="site-component site-component--quote${variantClass}" style="${style}"><p>${escapeHtml(section.title)}</p><cite>${escapeHtml(section.body)}</cite></blockquote>`
    }
    if (section.kind === 'list') {
      const rows = section.body.split(/\r?\n/).map(row => `<li>${escapeHtml(row)}</li>`).join('')
      return `<section class="site-component site-component--list${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2><ul>${rows}</ul></section>`
    }
    if (section.kind === 'form') {
      return `<section class="site-component site-component--form${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p><form><label>Email address<input type="email" placeholder="you@example.com"></label><button type="button">Send inquiry</button></form></section>`
    }
    if (section.kind === 'video') {
      const videoUrl = isSafeLinkUrl(section.videoUrl ?? '') ? section.videoUrl ?? '#' : '#'
      return `<section class="site-component site-component--video${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p><a href="${escapeHtml(videoUrl)}" rel="noreferrer">Open video ↗</a></section>`
    }
    if (section.kind === 'card' || section.kind === 'container') {
      const children = section.children?.filter(child => child.visible).map(renderSection).join('\n') ?? ''
      const heading = section.title ? `<h2>${escapeHtml(section.title)}</h2>` : ''
      const copy = section.body ? `<p>${escapeHtml(section.body)}</p>` : ''
      return `<section class="site-component site-component--${section.kind}${variantClass}" style="${style}">${heading}${copy}<div class="site-node-children site-node-children--${section.variant ?? 'stack'}">\n${children}\n  </div></section>`
    }
    const id = section.kind === 'gallery' ? 'collection' : section.kind
    const heading = section.kind === 'hero' ? 'h1' : 'h2'
    const image = section.imageUrl && isSafeImageUrl(section.imageUrl)
      ? `<img class="hero-image" src="${escapeHtml(section.imageUrl)}" alt="${escapeHtml(section.imageAlt ?? '')}">`
      : '<div class="hero-art-sun"></div><div class="hero-vase"><span></span></div>'
    const heroAria = section.imageUrl && isSafeImageUrl(section.imageUrl) ? '' : ' aria-hidden="true"'
    const gallery = section.kind === 'gallery'
      ? '<div class="collection-grid"><article class="collection-item">Selected project 01</article><article class="collection-item">Selected project 02</article><article class="collection-item">Selected project 03</article></div>'
      : ''
    const action = section.kind === 'hero' || section.kind === 'cta'
      ? '<a class="action-link" href="#collection">Explore the work <span aria-hidden="true">→</span></a>'
      : ''
    return `<section id="${id}" class="site-section site-section--${section.kind}${variantClass}" style="${style}">
  <p class="section-label">${escapeHtml(section.label)}</p>
  <${heading}>${escapeHtml(section.title)}</${heading}>
  <p class="section-copy">${escapeHtml(section.body)}</p>
  ${section.kind === 'hero' ? `<div class="hero-art"${heroAria}>${image}</div>` : ''}
  ${gallery}
  ${action}
</section>`
  }
  const markup = sections.filter(section => section.visible).map(renderSection)
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Designed with DeCode</title>
  <link rel="stylesheet" href="page.css">
</head>
<body>
  <main class="studio-page">
${markup.join('\n')}
  </main>
</body>
</html>`
}

export function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export function getPreferredWorkspaceId(): number | null {
  if (typeof window === 'undefined') return null
  const value = window.localStorage.getItem('decode:workspace')
  if (!value || value === 'all' || value === 'personal') return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export async function createDecodeProject(
  template: TemplateDefinition,
  name = template.name,
  workspaceId: number | null = getPreferredWorkspaceId(),
): Promise<DecodeProject> {
  const payload = await decodeApi('/projects', {
    method: 'POST',
    body: JSON.stringify({
      name,
      description: template.description,
      workspace: null,
      workspace_id: workspaceId,
      data: JSON.stringify(createDefaultDocument(template.id)),
      is_public: false,
    }),
  })
  return getProjectFromPayload(payload)
}
