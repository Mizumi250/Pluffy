'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/editor
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:16.199Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import { COMPONENT_OPTIONS, EDITOR_THEMES, ELEMENT_OPTIONS, SECTION_OPTIONS, SECTION_VARIANTS } from '../components/constants'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { canContainChildren, cloneSectionTree, decodeApi, downloadText, findSectionInTree, flattenSectionTree, formatDate, getEditorPreferences, getProjectFromPayload, getSectionResponsiveSettings, highlightGeneratedCode, insertAfterSection, insertBeforeSection, isComponentTemplateId, isSafeLinkUrl, isSectionKind, makeComponent, makeCss, makeHtml, makeJsx, makeSection, parseProjectDocument, removeSectionFromTree, reorderSiblingsInTree, saveEditorPreferences, sectionContainsId, updateSectionInTree } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, List, LockKeyhole, LogOut, Minus, Monitor, Moon, MoreHorizontal, MousePointer2, Palette, Plus, Quote, Redo2, Search, Settings, Share2, ShieldCheck, Smartphone, Square, Star, Sun, Tablet, Trash, Trash2, Type, Undo2, UnlockKeyhole, Upload, Users, Video, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:editor)
const DecodePage = () => {
  const { user } = useAuthStore()
  const [projectId, setProjectId] = useState<number | null>(null)
  const [projectName, setProjectName] = useState('')
  const [description, setDescription] = useState('')
  const [workspace, setWorkspace] = useState('')
  const [workspaceId, setWorkspaceId] = useState<number | null>(null)
  const [pages, setPages] = useState<SitePage[]>([])
  const [activePageId, setActivePageId] = useState('')
  const [assets, setAssets] = useState<ProjectAsset[]>([])
  const [revisions, setRevisions] = useState<ProjectRevision[]>([])
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [outputFormat, setOutputFormat] = useState<'html' | 'react'>('react')
  const [selectedId, setSelectedId] = useState('hero')
  const [leftTab, setLeftTab] = useState<'layers' | 'elements' | 'components' | 'assets' | 'history' | 'comments'>('layers')
  const [inspectorTab, setInspectorTab] = useState<'content' | 'layout' | 'style' | 'responsive' | 'effects' | 'interactions'>('content')
  const [codeTab, setCodeTab] = useState<CodeTab>('jsx')
  const [mode, setMode] = useState<'design' | 'code'>(() => getEditorPreferences().mode)
  const [viewport, setViewport] = useState<Viewport>(() => getEditorPreferences().viewport)
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => getEditorPreferences().themeMode)
  const [accentColor, setAccentColor] = useState(() => getEditorPreferences().accentColor)
  const [search, setSearch] = useState('')
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [historyRevision, setHistoryRevision] = useState(0)
  const [mobilePanel, setMobilePanel] = useState<'layers' | 'inspector' | null>(null)
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false)
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false)
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null)
  const [loadComplete, setLoadComplete] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [isPublic, setIsPublic] = useState(false)
  const [canEdit, setCanEdit] = useState(true)
  const [newPageName, setNewPageName] = useState('')
  const [newComment, setNewComment] = useState('')
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const documentRevisionRef = useRef(0)
  const historyRef = useRef<{ entries: string[]; index: number; last: string; skipSnapshot?: string }>({
    entries: [],
    index: -1,
    last: '',
  })

  useEffect(() => {
    try {
      saveEditorPreferences({ viewport, mode, themeMode, accentColor })
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : 'Editor preferences could not be saved.', error: true })
    }
  }, [viewport, mode, themeMode, accentColor])

  const activePage = pages.find(page => page.id === activePageId) ?? pages[0]
  const sections = activePage?.sections ?? []
  const setSections: React.Dispatch<React.SetStateAction<CanvasSection[]>> = action => {
    setPages(current => current.map(page => {
      if (page.id !== activePageId) return page
      return { ...page, sections: typeof action === 'function' ? action(page.sections) : action }
    }))
  }

  useEffect(() => {
    let cancelled = false
    const rawProjectId = new URLSearchParams(window.location.search).get('project')
    const requestedPageId = new URLSearchParams(window.location.search).get('page')
    const id = Number(rawProjectId)
    if (!rawProjectId || !Number.isSafeInteger(id) || id < 1) {
      setLoadError('Open a project from your workspace before using the editor.')
      setLoadComplete(true)
      return () => { cancelled = true }
    }
    decodeApi(`/projects/${id}`)
      .then(payload => {
        const project = getProjectFromPayload(payload)
        const document = parseProjectDocument(project.data)
        if (cancelled) return
        const selectedPage = document.pages.find(page => page.id === requestedPageId) ?? document.pages[0]
        setProjectId(project.id)
        setProjectName(project.name)
        setDescription(project.description ?? '')
        setWorkspace(project.workspace ?? '')
        setWorkspaceId(project.workspace_id)
        setPages(document.pages)
        setAssets(document.assets)
        setRevisions(document.revisions)
        setComments(document.comments)
        setOutputFormat(document.outputFormat)
        documentRevisionRef.current = document.revision
        setActivePageId(selectedPage.id)
        setSelectedId(selectedPage.sections.find(section => section.kind === 'hero')?.id ?? selectedPage.sections[0].id)
        setIsPublic(project.is_public)
        setCanEdit(project.can_edit ?? true)
        setLastSaved(project.updated_at)
      })
      .catch(error => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'The project could not be loaded.')
      })
      .finally(() => {
        if (!cancelled) setLoadComplete(true)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!loadComplete || pages.length === 0) return
    const snapshot = JSON.stringify(pages)
    const history = historyRef.current
    if (snapshot === history.last) return
    if (snapshot === history.skipSnapshot) {
      history.last = snapshot
      history.skipSnapshot = undefined
      return
    }
    const entries = history.entries.slice(0, history.index + 1)
    entries.push(snapshot)
    if (entries.length > 50) entries.shift()
    history.entries = entries
    history.index = entries.length - 1
    history.last = snapshot
    setHistoryRevision(value => value + 1)
  }, [loadComplete, pages])

  useEffect(() => {
    if (!loadComplete || !projectId || loadError || !canEdit || pages.length === 0) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        if (cancelled) return
        setSaving(true)
        setSaveError(null)
        try {
          const payload = await decodeApi(`/projects/${projectId}`, {
            method: 'PUT',
            body: JSON.stringify({
              name: projectName,
              description,
              workspace: workspace || null,
              workspace_id: workspaceId,
              expected_revision: documentRevisionRef.current,
              data: JSON.stringify({
                version: 1,
                revision: documentRevisionRef.current,
                pages,
                assets,
                revisions,
                comments,
                outputFormat,
              }),
            }),
          })
          const saved = getProjectFromPayload(payload)
          if (!cancelled) {
            documentRevisionRef.current = parseProjectDocument(saved.data).revision
            setLastSaved(saved.updated_at)
            setIsPublic(saved.is_public)
          }
        } catch (error) {
          if (!cancelled) setSaveError(error instanceof Error ? error.message : 'The latest changes could not be saved.')
        } finally {
          if (!cancelled) setSaving(false)
        }
      })
    }, 650)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [loadComplete, projectId, loadError, canEdit, projectName, description, workspace, workspaceId, pages, assets, revisions, comments, outputFormat])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const sectionNodes = useMemo(() => flattenSectionTree(sections), [sections])
  const selectedSection = findSectionInTree(sections, selectedId) ?? sectionNodes[0]?.section
  const visibleLayers = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sectionNodes.filter(({ section }) =>
      section.label.toLowerCase().includes(term) ||
      section.title.toLowerCase().includes(term) ||
      section.kind.includes(term))
  }, [search, sectionNodes])

  const frameWidth = viewport === 'desktop' ? 920 : viewport === 'tablet' ? 680 : 390
  const generatedCode = codeTab === 'html' ? makeHtml(sections) : codeTab === 'jsx' ? makeJsx(sections) : makeCss()
  const selectedIndex = sections.findIndex(section => section.id === selectedId)
  const selectedNodeIndex = sectionNodes.findIndex(item => item.section.id === selectedId)
  const canUndo = historyRevision >= 0 && historyRef.current.index > 0
  const canRedo = historyRevision >= 0 && historyRef.current.index < historyRef.current.entries.length - 1

  const updateSelected = (changes: Partial<CanvasSection>) => {
    if (!canEdit || selectedSection?.locked) return
    setSections(current => updateSectionInTree(current, selectedId, section => ({ ...section, ...changes })))
  }

  const updateResponsiveSettings = (changes: ResponsiveSectionSettings) => {
    if (!selectedSection) return
    if (viewport === 'desktop') {
      updateSelected(changes)
      return
    }
    updateSelected({
      responsive: {
        ...selectedSection.responsive,
        [viewport]: {
          ...selectedSection.responsive?.[viewport],
          ...changes,
        },
      },
    })
  }

  const addSection = (kind: SectionKind, requestedIndex?: number, overrides: Partial<CanvasSection> = {}, parentId?: string) => {
    if (!canEdit) return
    const section = { ...makeSection(kind), ...overrides }
    const targetParentId = parentId ?? (
      requestedIndex === undefined && selectedSection && canContainChildren(selectedSection.kind)
        ? selectedSection.id
        : null
    )
    if (targetParentId) {
      const parent = findSectionInTree(sections, targetParentId)
      const parentNode = sectionNodes.find(item => item.section.id === targetParentId)
      if (!parent || !canContainChildren(parent.kind) || (parent.children?.length ?? 0) >= 100 || (parentNode?.depth ?? 0) >= 12) {
        setToast({ message: 'This component cannot contain more nested elements.', error: true })
        return
      }
      setSections(current => updateSectionInTree(current, targetParentId, item => ({
        ...item,
        children: [...(item.children ?? []), section],
      })))
    } else if (requestedIndex !== undefined) {
      const insertAt = Math.max(0, Math.min(sections.length, requestedIndex))
      setSections(current => [...current.slice(0, insertAt), section, ...current.slice(insertAt)])
    } else if (selectedSection) {
      const next = insertAfterSection(sections, selectedSection.id, section)
      setSections(next === sections ? [...sections, section] : next)
    } else {
      setSections(current => [...current, section])
    }
    setSelectedId(section.id)
    setLeftTab('layers')
    setToast({ message: `${section.label} added${targetParentId ? ' inside the selected component' : ' to the page'}.`, error: false })
  }

  const addComponent = (templateId: ComponentTemplateId) => {
    const component = makeComponent(templateId)
    addSection(component.kind, undefined, component)
  }

  const moveSelected = (offset: number) => {
    const currentNode = sectionNodes[selectedNodeIndex]
    const targetNode = sectionNodes[selectedNodeIndex + offset]
    if (!canEdit || selectedSection?.locked || !currentNode || !targetNode || currentNode.parentId !== targetNode.parentId) return
    setSections(current => reorderSiblingsInTree(current, currentNode.section.id, targetNode.section.id))
  }

  const handleSectionDragOver = (event: React.DragEvent<HTMLElement>) => {
    if (canEdit) event.preventDefault()
  }

  const handleSectionDrop = (event: React.DragEvent<HTMLElement>, targetId: string) => {
    if (!canEdit) return
    event.preventDefault()
    const componentTemplate = event.dataTransfer.getData('application/x-decode-component')
    if (isComponentTemplateId(componentTemplate)) {
      const component = makeComponent(componentTemplate)
      const target = findSectionInTree(sections, targetId)
      if (target && canContainChildren(target.kind)) {
        addSection(component.kind, undefined, component, targetId)
      } else {
        setSections(current => insertBeforeSection(current, targetId, component))
        setSelectedId(component.id)
        setLeftTab('layers')
        setToast({ message: `${component.label} added to the page.`, error: false })
      }
      return
    }
    const componentKind = event.dataTransfer.getData('application/x-decode-kind')
    if (isSectionKind(componentKind)) {
      const variantValue = event.dataTransfer.getData('application/x-decode-variant')
      const variantOverrides = SECTION_VARIANTS[componentKind]?.some(variant => variant.value === variantValue)
        ? { variant: variantValue }
        : {}
      const target = findSectionInTree(sections, targetId)
      if (target && canContainChildren(target.kind)) {
        addSection(componentKind, undefined, variantOverrides, targetId)
      } else {
        const section = { ...makeSection(componentKind), ...variantOverrides }
        setSections(current => insertBeforeSection(current, targetId, section))
        setSelectedId(section.id)
        setLeftTab('layers')
        setToast({ message: `${section.label} added to the page.`, error: false })
      }
      return
    }
    const sourceId = event.dataTransfer.getData('application/x-decode-section')
    if (sourceId) reorderSection(sourceId, targetId)
  }

  const handleLayerDragStart = (event: React.DragEvent<HTMLElement>, section: CanvasSection) => {
    if (!canEdit || section.locked) {
      event.preventDefault()
      return
    }
    event.dataTransfer.setData('application/x-decode-section', section.id)
    event.dataTransfer.effectAllowed = 'move'
  }

  const handlePaletteDragStart = (event: React.DragEvent<HTMLElement>, kind: SectionKind, variant?: string) => {
    if (!canEdit) {
      event.preventDefault()
      return
    }
    event.dataTransfer.setData('application/x-decode-kind', kind)
    if (variant) event.dataTransfer.setData('application/x-decode-variant', variant)
    event.dataTransfer.effectAllowed = 'copy'
  }

  const handleComponentPaletteDragStart = (event: React.DragEvent<HTMLElement>, templateId: ComponentTemplateId) => {
    if (!canEdit) {
      event.preventDefault()
      return
    }
    event.dataTransfer.setData('application/x-decode-component', templateId)
    event.dataTransfer.effectAllowed = 'copy'
  }

  const deleteSelected = () => {
    const removingRoot = sections.some(section => section.id === selectedId)
    if (!canEdit || !selectedSection || selectedSection.locked || sectionNodes.length <= 1 || (removingRoot && sections.length <= 1)) return
    const next = removeSectionFromTree(sections, selectedId)
    setSections(next)
    setSelectedId(flattenSectionTree(next)[Math.max(0, selectedNodeIndex - 1)]?.section.id ?? next[0].id)
    setToast({ message: 'Section removed.', error: false })
  }

  const duplicateSelected = () => {
    if (!canEdit || !selectedSection || selectedSection.locked) return
    const copy = cloneSectionTree(selectedSection)
    setSections(current => insertAfterSection(current, selectedSection.id, copy))
    setSelectedId(copy.id)
    setToast({ message: `${copy.label} duplicated.`, error: false })
  }

  const renameSection = (sectionId: string, label: string) => {
    const nextLabel = label.trim()
    if (!canEdit || !nextLabel) return
    setSections(current => updateSectionInTree(current, sectionId, section => ({ ...section, label: nextLabel })))
    setRenamingId(null)
  }

  const toggleLock = (section: CanvasSection) => {
    if (!canEdit) return
    setSections(current => updateSectionInTree(current, section.id, item => ({ ...item, locked: !item.locked })))
  }

  const reorderSection = (sourceId: string, targetId: string) => {
    if (!canEdit || sourceId === targetId) return
    const sourceNode = sectionNodes.find(item => item.section.id === sourceId)
    const targetNode = sectionNodes.find(item => item.section.id === targetId)
    if (!sourceNode || !targetNode || sourceNode.section.locked) return
    if (canContainChildren(targetNode.section.kind) && !sectionContainsId(sourceNode.section, targetId)) {
      setSections(current => updateSectionInTree(
        removeSectionFromTree(current, sourceId),
        targetId,
        target => ({ ...target, children: [...(target.children ?? []), sourceNode.section] }),
      ))
    } else if (sourceNode.parentId === targetNode.parentId) {
      setSections(current => reorderSiblingsInTree(current, sourceId, targetId))
    } else {
      setSections(current => insertAfterSection(removeSectionFromTree(current, sourceId), targetId, sourceNode.section))
    }
  }

  const moveHistory = (offset: -1 | 1) => {
    if (!canEdit) return
    const history = historyRef.current
    const targetIndex = history.index + offset
    if (targetIndex < 0 || targetIndex >= history.entries.length) return
    const snapshot = history.entries[targetIndex]
    const restoredPages = JSON.parse(snapshot) as SitePage[]
    const restoredActivePage = restoredPages.find(page => page.id === activePageId) ?? restoredPages[0]
    history.index = targetIndex
    history.skipSnapshot = snapshot
    setPages(restoredPages)
    setActivePageId(restoredActivePage.id)
    setSelectedId(restoredActivePage.sections[0]?.id ?? '')
    setHistoryRevision(value => value + 1)
  }

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target
      const isTyping = target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      if (isTyping || !(event.ctrlKey || event.metaKey)) return
      if (event.key === 'Enter') {
        event.preventDefault()
        setMode(current => current === 'design' ? 'code' : 'design')
      } else if (event.key.toLowerCase() === 'z') {
        event.preventDefault()
        moveHistory(event.shiftKey ? 1 : -1)
      } else if (event.key.toLowerCase() === 'y') {
        event.preventDefault()
        moveHistory(1)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [activePageId, canEdit, historyRevision])

  const addPage = () => {
    const name = newPageName.trim() || `Page ${pages.length + 1}`
    const page: SitePage = {
      id: `page-${Date.now()}`,
      name,
      sections: [makeSection('hero'), makeSection('story')],
    }
    setPages(current => [...current, page])
    setActivePageId(page.id)
    setSelectedId(page.sections[0].id)
    const query = new URLSearchParams(window.location.search)
    query.set('page', page.id)
    window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`)
    setNewPageName('')
    setToast({ message: `${name} page added.`, error: false })
  }

  const deletePage = () => {
    if (pages.length <= 1 || !activePage) return
    const index = pages.findIndex(page => page.id === activePage.id)
    const nextPages = pages.filter(page => page.id !== activePage.id)
    const nextPage = nextPages[Math.max(0, index - 1)]
    setPages(nextPages)
    setActivePageId(nextPage.id)
    setSelectedId(nextPage.sections[0].id)
    const query = new URLSearchParams(window.location.search)
    query.set('page', nextPage.id)
    window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`)
    setToast({ message: `${activePage.name} page removed.`, error: false })
  }

  const selectPage = (pageId: string) => {
    const page = pages.find(item => item.id === pageId)
    if (!page) return
    setActivePageId(page.id)
    setSelectedId(page.sections[0]?.id ?? '')
    const query = new URLSearchParams(window.location.search)
    query.set('page', page.id)
    window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`)
  }

  const saveRevision = () => {
    if (!canEdit || pages.length === 0) return
    const revision: ProjectRevision = {
      id: `revision-${Date.now()}`,
      title: `Version ${revisions.length + 1}`,
      createdAt: new Date().toISOString(),
      pages: pages.map(page => ({ ...page, sections: page.sections.map(section => cloneSectionTree(section, false, false)) })),
    }
    setRevisions(current => [revision, ...current].slice(0, 30))
    setToast({ message: 'A version was saved to project history.', error: false })
  }

  const restoreRevision = (revision: ProjectRevision) => {
    if (!canEdit) return
    const backup: ProjectRevision = {
      id: `revision-${Date.now()}`,
      title: 'Before restore',
      createdAt: new Date().toISOString(),
      pages: pages.map(page => ({ ...page, sections: page.sections.map(section => cloneSectionTree(section, false, false)) })),
    }
    const restoredPages = revision.pages.map(page => ({ ...page, sections: page.sections.map(section => cloneSectionTree(section, false, false)) }))
    const restoredActivePage = restoredPages.find(page => page.id === activePageId) ?? restoredPages[0]
    setRevisions(current => [backup, ...current].slice(0, 30))
    setPages(restoredPages)
    setActivePageId(restoredActivePage.id)
    setSelectedId(restoredActivePage.sections[0]?.id ?? '')
    setToast({ message: `${revision.title} restored. Your previous version was saved to history.`, error: false })
  }

  const addComment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const body = newComment.trim()
    if (!canEdit || !body) return
    const comment: ProjectComment = {
      id: crypto.randomUUID(),
      author: user?.name ?? user?.email ?? 'Workspace member',
      authorId: user?.id,
      body,
      createdAt: new Date().toISOString(),
    }
    setComments(current => [comment, ...current].slice(0, 100))
    setNewComment('')
    setToast({ message: 'Comment added to the project.', error: false })
  }

  const removeComment = (comment: ProjectComment) => {
    if (!canEdit || comment.authorId !== user?.id) return
    setComments(current => current.filter(item => item.id !== comment.id))
  }

  const togglePublicLink = async () => {
    if (!projectId) return
    const next = !isPublic
    try {
      const payload = await decodeApi(`/projects/${projectId}`, {
        method: 'PUT',
        body: JSON.stringify({ is_public: next }),
      })
      const saved = getProjectFromPayload(payload)
      setIsPublic(saved.is_public)
      setToast({ message: saved.is_public ? 'Public preview is now on.' : 'Public preview is now off.', error: false })
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : 'Sharing settings could not be updated.', error: true })
    }
  }

  const copyShareLink = async () => {
    if (!projectId || !isPublic) return
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/decode/share?project=${projectId}`)
      setToast({ message: 'Public preview link copied.', error: false })
    } catch {
      setToast({ message: 'Could not copy the link. Check clipboard permission in this browser.', error: true })
    }
  }

  const downloadHtml = () => {
    const filename = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'decode-site'}.html`
    try {
      downloadText(filename, makeHtml(sections), 'text/html;charset=utf-8')
      setToast({ message: 'HTML file downloaded.', error: false })
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : 'The HTML file could not be downloaded.', error: true })
    }
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode)
      setToast({ message: `${codeTab.toUpperCase()} copied to the clipboard.`, error: false })
    } catch {
      setToast({ message: 'Could not copy code. Check clipboard permission in this browser.', error: true })
    }
  }

  const toggleVisibility = (section: CanvasSection) => {
    if (!canEdit) return
    setSections(current => updateSectionInTree(current, section.id, item => ({ ...item, visible: !item.visible })))
  }

  const iconForKind = (kind: SectionKind) => {
    const option = SECTION_OPTIONS.find(item => item.kind === kind)
    if (option) {
      const Icon = option.icon
      return <Icon size={14} />
    }
    return <Type size={14} />
  }
  const selectedResponsive = selectedSection ? getSectionResponsiveSettings(selectedSection, viewport) : {}
  const selectedReadOnly = !canEdit || Boolean(selectedSection?.locked)
  const paletteOptions = leftTab === 'elements' ? ELEMENT_OPTIONS : COMPONENT_OPTIONS
  const paletteQuery = search.trim().toLowerCase()
  const filteredPaletteOptions = paletteOptions.filter(option =>
    `${option.label} ${option.kind ?? option.componentId ?? ''}`.toLowerCase().includes(paletteQuery)
  )
  const filteredButtonVariants = leftTab === 'elements'
    ? (SECTION_VARIANTS.button ?? []).filter(variant => `button ${variant.label} ${variant.value}`.toLowerCase().includes(paletteQuery))
    : []
  const paletteCategories = Array.from(new Set(filteredPaletteOptions.map(option => option.category)))
  const downloadCurrentCode = () => {
    const extension = codeTab === 'jsx' ? 'tsx' : codeTab === 'css' ? 'css' : 'html'
    const mimeType = codeTab === 'css' ? 'text/css;charset=utf-8' : codeTab === 'html' ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8'
    downloadText(`decode-${activePage?.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'page'}.${extension}`, generatedCode, mimeType)
  }

  if (!loadComplete) {
    return <main className="decode-loading"><span className="decode-live-dot" />Loading project from your workspace…</main>
  }
  if (loadError || !projectId) {
    return (
      <main className="decode-error">
        <img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
        <h1>Project could not be opened</h1>
        <p>{loadError ?? 'Open a project from your workspace before using the editor.'}</p>
        <Link className="decode-primary-button" href="/decode/projects"><ArrowLeft size={14} /> Back to projects</Link>
      </main>
    )
  }

  return (
    <main className="decode-app" data-theme={themeMode} style={{ '--decode-blue': accentColor } as React.CSSProperties}>
      <header className="decode-topbar">
        <Link className="decode-brand" href="/decode/projects">
          <img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
          <span className="decode-brand-name">DeCode</span>
        </Link>
        <div className="decode-top-divider" />
        <div className="decode-project-name-wrap">
          <input
            aria-label="Project name"
            className="decode-project-name"
            disabled={!canEdit}
            maxLength={60}
            onChange={event => setProjectName(event.target.value)}
            value={projectName}
          />
          <span className="decode-workspace-name">{workspace || 'Personal workspace'}</span>
        </div>
        <div
          className={`decode-save-state${saveError ? ' is-error' : ''}`}
          role={saveError ? 'alert' : 'status'}
          title={lastSaved ? `Last saved ${formatDate(lastSaved)}` : undefined}
        >
          {saveError ? <X size={13} /> : saving ? <span className="decode-saving-dot" /> : <Check size={13} />}
          {saveError ? 'Save failed' : saving ? 'Saving' : 'Saved'}
        </div>
        <div className="decode-top-spacer" />
        <div className="decode-top-actions">
          <button
            className="decode-icon-button decode-theme-toggle"
            type="button"
            aria-label={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} theme`}
            onClick={() => setThemeMode(current => current === 'dark' ? 'light' : 'dark')}
          >
            {themeMode === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <label className="decode-theme-picker" title="Accent theme">
            <Palette size={13} />
            <select aria-label="Accent theme" value={accentColor} onChange={event => setAccentColor(event.target.value)}>
              {EDITOR_THEMES.map(theme => <option key={theme.name} value={theme.color}>{theme.name}</option>)}
              {!EDITOR_THEMES.some(theme => theme.color === accentColor) && <option value={accentColor}>Custom</option>}
            </select>
          </label>
          <input
            className="decode-custom-accent"
            type="color"
            aria-label="Choose custom accent color"
            value={accentColor}
            onChange={event => setAccentColor(event.target.value)}
          />
          {canEdit && <button className="decode-text-button" type="button" onClick={saveRevision}><Star size={13} /> Save version</button>}
          {canEdit && <button className="decode-text-button" type="button" onClick={togglePublicLink}>
            <Globe2 size={13} /> {isPublic ? 'Shared' : 'Share'}
          </button>}
          {canEdit && isPublic && <button className="decode-icon-button" type="button" aria-label="Copy public preview link" onClick={copyShareLink}><Copy size={14} /></button>}
          <button aria-label="Export HTML" className="decode-primary-button" title="Export HTML" type="button" onClick={downloadHtml}><Download size={14} /> Export HTML</button>
          <button
            aria-label={leftPanelCollapsed ? 'Show layers panel' : 'Hide layers panel'}
            aria-pressed={!leftPanelCollapsed}
            className="decode-icon-button"
            title={leftPanelCollapsed ? 'Show layers panel' : 'Hide layers panel'}
            type="button"
            onClick={() => {
              if (window.matchMedia('(max-width: 700px)').matches) {
                setLeftPanelCollapsed(false)
                setMobilePanel(current => current === 'layers' ? null : 'layers')
              } else {
                setLeftPanelCollapsed(current => !current)
              }
            }}
          >
            <Layers3 size={16} />
          </button>
          <button
            aria-label={rightPanelCollapsed ? 'Show inspector panel' : 'Hide inspector panel'}
            aria-pressed={!rightPanelCollapsed}
            className="decode-icon-button"
            title={rightPanelCollapsed ? 'Show inspector panel' : 'Hide inspector panel'}
            type="button"
            onClick={() => {
              if (window.matchMedia('(max-width: 700px)').matches) {
                setRightPanelCollapsed(false)
                setMobilePanel(current => current === 'inspector' ? null : 'inspector')
              } else {
                setRightPanelCollapsed(current => !current)
              }
            }}
          >
            <Columns3 size={16} />
          </button>
        </div>
      </header>

      <div className="decode-modebar">
        <div className="decode-mode-tabs" role="tablist" aria-label="Editor mode">
          <button className={`decode-mode-tab${mode === 'design' ? ' is-active' : ''}`} role="tab" aria-selected={mode === 'design'} type="button" onClick={() => setMode('design')}>
            <MousePointer2 size={14} /> Design
          </button>
          <button className={`decode-mode-tab${mode === 'code' ? ' is-active' : ''}`} role="tab" aria-selected={mode === 'code'} type="button" onClick={() => setMode('code')}>
            <FileCode2 size={14} /> Code
          </button>
        </div>
        <div className="decode-mode-right">
          <button className="decode-toolbar-icon" type="button" aria-label="Undo" title="Undo (Ctrl/⌘ Z)" disabled={!canUndo || !canEdit} onClick={() => moveHistory(-1)}><Undo2 size={14} /></button>
          <button className="decode-toolbar-icon" type="button" aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)" disabled={!canRedo || !canEdit} onClick={() => moveHistory(1)}><Redo2 size={14} /></button>
          <span className="decode-live-tag"><span className="decode-live-dot" /> Live preview</span>
        </div>
      </div>

      {!canEdit && <div className="decode-readonly-note" role="status">View-only access. You can inspect the design and export its HTML.</div>}
      <div className={`decode-editor${canEdit ? '' : ' is-readonly'}${leftPanelCollapsed ? ' is-left-collapsed' : ''}${rightPanelCollapsed ? ' is-right-collapsed' : ''}`}>
        <aside className={`decode-sidebar decode-left-panel${mobilePanel === 'layers' ? ' is-mobile-open' : ''}`} aria-label="Page structure">
          <div className="decode-panel-heading">
            <div className="decode-panel-heading-content"><h2>Design workspace</h2><p>{sectionNodes.length} layers · {viewport}</p></div>
            <button className="decode-subtle-icon" type="button" aria-label="Open elements" onClick={() => setLeftTab('elements')}><Plus size={16} /></button>
          </div>
          <div className="decode-side-tabs" role="tablist" aria-label="Page panel">
            <button className={`decode-side-tab${leftTab === 'layers' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'layers'} type="button" onClick={() => setLeftTab('layers')}>Layers</button>
            <button className={`decode-side-tab${leftTab === 'elements' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'elements'} type="button" onClick={() => setLeftTab('elements')}>Elements</button>
            <button className={`decode-side-tab${leftTab === 'components' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'components'} type="button" onClick={() => setLeftTab('components')}>Components</button>
            <button className={`decode-side-tab${leftTab === 'assets' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'assets'} type="button" onClick={() => setLeftTab('assets')}>Assets</button>
            <button className={`decode-side-tab${leftTab === 'history' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'history'} type="button" onClick={() => setLeftTab('history')}>History</button>
            <button className={`decode-side-tab${leftTab === 'comments' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'comments'} type="button" onClick={() => setLeftTab('comments')}>Comments</button>
          </div>
          {leftTab === 'layers' ? (
            <>
              <label className="decode-search">
                <Type size={13} />
                <input aria-label="Search page layers" placeholder="Find a layer..." value={search} onChange={event => setSearch(event.target.value)} />
                {search && <button className="decode-subtle-icon" type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={13} /></button>}
              </label>
              <div className="decode-layer-list">
                {visibleLayers.length === 0 ? (
                  <p className="decode-empty-search">No layers match “{search}”.</p>
                ) : visibleLayers.map(({ section, depth }) => (
                  <div
                    className={`decode-layer-row${section.id === selectedId ? ' is-selected' : ''}${!section.visible ? ' decode-layer-hidden' : ''}`}
                    key={section.id}
                    style={{ paddingLeft: 8 + depth * 14 }}
                    draggable={canEdit && !section.locked}
                    onDragStart={event => handleLayerDragStart(event, section)}
                    onDragOver={handleSectionDragOver}
                    onDrop={event => handleSectionDrop(event, section.id)}
                  >
                    {renamingId === section.id ? (
                      <input
                        autoFocus
                        aria-label={`Rename ${section.label}`}
                        className="decode-layer-rename"
                        defaultValue={section.label}
                        maxLength={60}
                        onBlur={event => event.currentTarget.value.trim() ? renameSection(section.id, event.currentTarget.value) : setRenamingId(null)}
                        onKeyDown={event => {
                          if (event.key === 'Enter') event.currentTarget.blur()
                          if (event.key === 'Escape') setRenamingId(null)
                        }}
                      />
                    ) : (
                      <button
                        className="decode-layer-select"
                        type="button"
                        onClick={() => { setSelectedId(section.id); setMobilePanel(null) }}
                        onDoubleClick={() => canEdit && !section.locked && setRenamingId(section.id)}
                        title="Double-click to rename"
                      >
                        {iconForKind(section.kind)}
                        <span className="decode-layer-name">{section.label}</span>
                      </button>
                    )}
                    <span className="decode-layer-index">{String(sectionNodes.findIndex(item => item.section.id === section.id) + 1).padStart(2, '0')}</span>
                    <div className="decode-layer-actions">
                      <button className="decode-subtle-icon" type="button" aria-label={section.visible ? `Hide ${section.label}` : `Show ${section.label}`} title={section.visible ? 'Hide layer' : 'Show layer'} disabled={!canEdit} onClick={() => toggleVisibility(section)}>
                        {section.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button className="decode-subtle-icon" type="button" aria-label={section.locked ? `Unlock ${section.label}` : `Lock ${section.label}`} title={section.locked ? 'Unlock layer' : 'Lock layer'} disabled={!canEdit} onClick={() => toggleLock(section)}>
                        {section.locked ? <LockKeyhole size={13} /> : <UnlockKeyhole size={13} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="decode-sidebar-footnote">Drag to reorder · double-click a name to rename · use the eye and lock controls to manage a layer.</div>
            </>
          ) : leftTab === 'elements' || leftTab === 'components' ? (
            <>
              <label className="decode-search">
                <Search size={13} />
                <input
                  aria-label={leftTab === 'elements' ? 'Search elements' : 'Search components'}
                  placeholder={leftTab === 'elements' ? 'Search elements...' : 'Search components...'}
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                />
                {search && <button className="decode-subtle-icon" type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={13} /></button>}
              </label>
              <div className="decode-component-library">
                {paletteCategories.map(category => {
                  const options = filteredPaletteOptions.filter(option => option.category === category)
                  return (
                    <section className="decode-component-category" key={category}>
                      <h3>{category}</h3>
                      <div className="decode-insert-list">
                        {options.map(option => {
                          const Icon = option.icon
                          return (
                            <button
                              className="decode-insert-button"
                              key={option.id}
                              type="button"
                              draggable={canEdit}
                              onDragStart={event => {
                                if (option.kind) handlePaletteDragStart(event, option.kind)
                                else if (option.componentId) handleComponentPaletteDragStart(event, option.componentId)
                              }}
                              onClick={() => {
                                if (option.kind) addSection(option.kind)
                                else if (option.componentId) addComponent(option.componentId)
                              }}
                              disabled={!canEdit}
                            >
                              <Icon size={14} strokeWidth={1.7} /><span>{option.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    </section>
                  )
                })}
                {filteredButtonVariants.length > 0 && (
                  <section className="decode-component-category">
                    <h3>Button variants</h3>
                    <div className="decode-element-variant-list">
                      {filteredButtonVariants.map(variant => (
                        <button
                          aria-label={`Add ${variant.label.toLowerCase()} button`}
                          className="decode-element-variant"
                          key={variant.value}
                          type="button"
                          draggable={canEdit}
                          onDragStart={event => handlePaletteDragStart(event, 'button', variant.value)}
                          onClick={() => addSection('button', undefined, { variant: variant.value })}
                          disabled={!canEdit}
                        >
                          <span className={`decode-element-variant-preview is-${variant.value}`}>Button</span>
                          <span className="decode-element-variant-label">{variant.label}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                {filteredPaletteOptions.length === 0 && filteredButtonVariants.length === 0 && (
                  <p className="decode-panel-empty">No {leftTab} match “{search}”.</p>
                )}
              </div>
              <div className="decode-sidebar-footnote">
                {leftTab === 'elements'
                  ? 'Each element is a single editable node. Button variants are independent elements.'
                  : 'Components are grouped layouts. Select and edit each child in Layers or on the canvas.'}
              </div>
            </>
          ) : leftTab === 'assets' ? (
            <div className="decode-side-scroll">
              <p className="decode-panel-intro">Reuse project images in your design. Insert adds a fully editable image layer.</p>
              {assets.length ? (
                <div className="decode-asset-library">
                  {assets.map(asset => (
                    <article className="decode-asset-card" key={asset.id}>
                      <img src={asset.dataUrl} alt={asset.name} />
                      <div><strong>{asset.name}</strong><span>{asset.mimeType}</span></div>
                      <button className="decode-outline-button" type="button" disabled={!canEdit} onClick={() => addSection('image', undefined, { title: asset.name, imageUrl: asset.dataUrl, imageAlt: asset.name })}>Insert</button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="decode-panel-empty"><Image size={20} /><p>No project images yet.</p><Link className="decode-outline-button" href="/decode/assets">Open asset manager <ArrowRight size={12} /></Link></div>
              )}
            </div>
          ) : leftTab === 'history' ? (
            <div className="decode-side-scroll">
              <p className="decode-panel-intro">Saved versions preserve your page structure and section content.</p>
              {revisions.length ? revisions.map(revision => (
                <article className="decode-history-card" key={revision.id}>
                  <div><strong>{revision.title}</strong><p>{formatDate(revision.createdAt)} · {revision.pages.length} {revision.pages.length === 1 ? 'page' : 'pages'}</p></div>
                  <button className="decode-outline-button" type="button" disabled={!canEdit} onClick={() => restoreRevision(revision)}>Restore</button>
                </article>
              )) : <p className="decode-panel-empty">No saved versions yet. Use “Save version” before making a major change.</p>}
            </div>
          ) : (
            <div className="decode-side-scroll">
              <form className="decode-comment-form" onSubmit={addComment}>
                <label htmlFor="decode-new-comment">Add a project comment</label>
                <textarea id="decode-new-comment" maxLength={1000} placeholder="Share a note with your workspace…" value={newComment} onChange={event => setNewComment(event.target.value)} />
                <button className="decode-outline-button" type="submit" disabled={!canEdit || !newComment.trim()}>Add comment</button>
              </form>
              {comments.length ? comments.map(comment => (
                <article className="decode-comment-card" key={comment.id}>
                  <div className="decode-comment-meta"><strong>{comment.author}</strong><time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
                    {comment.authorId === user?.id && <button className="decode-subtle-icon" type="button" aria-label="Remove your comment" onClick={() => removeComment(comment)}><Trash2 size={12} /></button>}
                  </div>
                  <p>{comment.body}</p>
                </article>
              )) : <p className="decode-panel-empty">No comments yet. Add the first note for your team.</p>}
            </div>
          )}
        </aside>

        <section className="decode-workspace" aria-label={mode === 'design' ? 'Design canvas' : 'Generated code'}>
          <div className="decode-canvas-toolbar">
            <div className="decode-page-controls">
              <label className="decode-page-select-label" htmlFor="decode-page-select">Page</label>
                <select id="decode-page-select" className="decode-page-select" value={activePage?.id ?? ''} onChange={event => selectPage(event.target.value)}>
                {pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
              </select>
              <input
                aria-label="New page name"
                className="decode-new-page-name"
                disabled={!canEdit}
                maxLength={40}
                placeholder="New page name"
                value={newPageName}
                onChange={event => setNewPageName(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') addPage() }}
              />
              <button className="decode-subtle-icon" type="button" aria-label="Add page" title="Add page" disabled={!canEdit} onClick={addPage}><Plus size={15} /></button>
              <button className="decode-subtle-icon" type="button" aria-label={`Delete ${activePage?.name ?? 'page'}`} title="Delete page" disabled={!canEdit || pages.length <= 1} onClick={deletePage}><Trash2 size={14} /></button>
            </div>
            <div className="decode-canvas-controls">
              <div className="decode-viewport-group" role="group" aria-label="Preview width">
                <button className={`decode-viewport-button${viewport === 'desktop' ? ' is-active' : ''}`} type="button" aria-label="Desktop preview" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}><Monitor size={14} /></button>
                <button className={`decode-viewport-button${viewport === 'tablet' ? ' is-active' : ''}`} type="button" aria-label="Tablet preview" aria-pressed={viewport === 'tablet'} onClick={() => setViewport('tablet')}><Tablet size={14} /></button>
                <button className={`decode-viewport-button${viewport === 'mobile' ? ' is-active' : ''}`} type="button" aria-label="Mobile preview" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}><Smartphone size={14} /></button>
              </div>
              <span className="decode-viewport-label">{frameWidth} px</span>
            </div>
          </div>
          <div className={`decode-canvas-scroll${mode === 'code' ? ' is-code' : ''}`}>
            {mode === 'design' ? (
              <div className="decode-frame-wrap" style={{ width: frameWidth, maxWidth: '100%' }}>
                <div className="decode-frame-meta">
                  <span><span className="decode-live-dot" /> {viewport} preview</span>
                  <span className="decode-frame-dimensions">{frameWidth} × auto</span>
                </div>
                <div className="decode-page-frame">
                  {sections.filter(section => section.visible && !getSectionResponsiveSettings(section, viewport).hidden).map(section => (
                    <div
                      className="decode-drag-layer"
                      key={section.id}
                      draggable={canEdit && !section.locked}
                      onDragStart={event => handleLayerDragStart(event, section)}
                      onDragOver={handleSectionDragOver}
                      onDrop={event => handleSectionDrop(event, section.id)}
                    >
                      <CanvasSectionView
                        section={section}
                        selected={section.id === selectedId}
                        onSelect={() => setSelectedId(section.id)}
                        viewport={viewport}
                        selectedId={selectedId}
                        onSelectSection={setSelectedId}
                        onSectionDragStart={handleLayerDragStart}
                        onSectionDragOver={handleSectionDragOver}
                        onSectionDrop={handleSectionDrop}
                        canEdit={canEdit}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="decode-code-card">
                <div className="decode-code-header">
                  <div className="decode-code-tabs" role="tablist" aria-label="Generated file">
                    <button className={`decode-code-tab${codeTab === 'jsx' ? ' is-active' : ''}`} role="tab" aria-selected={codeTab === 'jsx'} type="button" onClick={() => setCodeTab('jsx')}><FileCode2 size={13} /> JSX</button>
                    <button className={`decode-code-tab${codeTab === 'css' ? ' is-active' : ''}`} role="tab" aria-selected={codeTab === 'css'} type="button" onClick={() => setCodeTab('css')}><Columns3 size={13} /> CSS</button>
                    <button className={`decode-code-tab${codeTab === 'html' ? ' is-active' : ''}`} role="tab" aria-selected={codeTab === 'html'} type="button" onClick={() => setCodeTab('html')}><Globe2 size={13} /> HTML</button>
                  </div>
                  <div className="decode-code-filename">{codeTab === 'jsx' ? 'page.tsx' : codeTab === 'css' ? 'page.css' : 'index.html'} <button className="decode-outline-button" type="button" onClick={copyCode}><Copy size={12} /> Copy</button><button className="decode-outline-button" type="button" onClick={downloadCurrentCode}><Download size={12} /> Download</button></div>
                </div>
                <pre className="decode-code-block"><code>{highlightGeneratedCode(generatedCode)}</code></pre>
              </div>
            )}
          </div>
        </section>

        <aside className={`decode-sidebar decode-right-panel${mobilePanel === 'inspector' ? ' is-mobile-open' : ''}`} aria-label="Section inspector">
          <div className="decode-panel-heading">
            <div className="decode-panel-heading-content"><h2>Inspector</h2><p>{selectedSection?.label ?? 'Select a layer'}</p></div>
            <button className="decode-subtle-icon" type="button" aria-label={selectedSection?.visible ? 'Hide section' : 'Show section'} onClick={() => selectedSection && toggleVisibility(selectedSection)}>
              {selectedSection?.visible ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>
          </div>
          {selectedSection ? (
            <>
              <div className="decode-inspector-tabs" role="tablist" aria-label="Inspector properties">
                {([
                  ['content', 'Content'],
                  ['layout', 'Layout'],
                  ['style', 'Style'],
                  ['responsive', 'Responsive'],
                  ['effects', 'Effects'],
                  ['interactions', 'Links'],
                ] as const).map(([tab, label]) => (
                  <button
                    className={`decode-inspector-tab${inspectorTab === tab ? ' is-active' : ''}`}
                    key={tab}
                    role="tab"
                    aria-selected={inspectorTab === tab}
                    type="button"
                    onClick={() => setInspectorTab(tab)}
                  >{label}</button>
                ))}
              </div>
              {selectedSection.locked && <div className="decode-lock-note"><LockKeyhole size={13} /> This layer is locked. Unlock it in Layers to edit.</div>}
              <div className="decode-inspector-scroll">
                {inspectorTab === 'content' && (
                  <>
                    <div className="decode-inspector-section">
                      <div className="decode-inspector-label">Content <span><Layers3 size={12} /> {selectedSection.kind}</span></div>
                      <label className="decode-field-label" htmlFor="decode-layer-name">Layer name</label>
                      <input id="decode-layer-name" className="decode-input" maxLength={60} disabled={selectedReadOnly} value={selectedSection.label} onChange={event => updateSelected({ label: event.target.value })} />
                      {SECTION_VARIANTS[selectedSection.kind] && (
                        <>
                          <label className="decode-field-label" htmlFor="decode-variant">{selectedSection.kind === 'button' ? 'Button variant' : 'Component variant'}</label>
                          <select id="decode-variant" className="decode-select" disabled={selectedReadOnly} value={selectedSection.variant ?? SECTION_VARIANTS[selectedSection.kind]?.[0].value ?? ''} onChange={event => updateSelected({ variant: event.target.value })}>
                            {SECTION_VARIANTS[selectedSection.kind]?.map(variant => <option key={variant.value} value={variant.value}>{variant.label}</option>)}
                          </select>
                        </>
                      )}
                      {!(canContainChildren(selectedSection.kind) && Boolean(selectedSection.children?.length)) && (
                        <>
                          <label className="decode-field-label" htmlFor="decode-title">
                            {selectedSection.kind === 'heading' ? 'Heading text' : selectedSection.kind === 'text' ? 'Text content' : 'Title / text'}
                          </label>
                          <textarea id="decode-title" className="decode-textarea" maxLength={140} disabled={selectedReadOnly} value={selectedSection.title} onChange={event => updateSelected({ title: event.target.value })} />
                          {selectedSection.kind !== 'nav' &&
                            selectedSection.kind !== 'divider' &&
                            selectedSection.kind !== 'heading' &&
                            selectedSection.kind !== 'text' &&
                            (!['button', 'image'].includes(selectedSection.kind) || Boolean(selectedSection.body)) &&
                            (!canContainChildren(selectedSection.kind) || !selectedSection.children?.length) && (
                              <>
                                <label className="decode-field-label" htmlFor="decode-body">Supporting text</label>
                                <textarea id="decode-body" className="decode-textarea" maxLength={1000} rows={selectedSection.kind === 'list' ? 5 : 3} disabled={selectedReadOnly} value={selectedSection.body} onChange={event => updateSelected({ body: event.target.value })} />
                              </>
                            )}
                        </>
                      )}
                    </div>
                    {(selectedSection.kind === 'hero' || selectedSection.kind === 'image') && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Media <span>{assets.length} project images</span></div>
                    <label className="decode-field-label" htmlFor="decode-image-asset">Choose image</label>
                    <select
                      id="decode-image-asset"
                      className="decode-asset-select"
                      disabled={selectedReadOnly}
                      value={selectedSection.imageUrl ?? ''}
                      onChange={event => {
                        const asset = assets.find(item => item.dataUrl === event.target.value)
                        updateSelected({
                          imageUrl: event.target.value || undefined,
                          imageAlt: asset?.name ?? (event.target.value ? selectedSection.imageAlt : undefined),
                        })
                      }}
                    >
                      <option value="">Use the illustration</option>
                      {selectedSection.imageUrl && !assets.some(asset => asset.dataUrl === selectedSection.imageUrl) && <option value={selectedSection.imageUrl}>Current image</option>}
                      {assets.map(asset => <option key={asset.id} value={asset.dataUrl}>{asset.name}</option>)}
                    </select>
                    {selectedSection.imageUrl && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-image-alt">Image description</label>
                        <input id="decode-image-alt" className="decode-asset-select" maxLength={160} value={selectedSection.imageAlt ?? ''} onChange={event => updateSelected({ imageAlt: event.target.value })} />
                      </>
                    )}
                    {!assets.length && <Link className="decode-outline-button" href="/decode/assets">Add project images <ArrowRight size={12} /></Link>}
                  </div>
                )}
                  </>
                )}
                {inspectorTab === 'layout' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Layout <span>{viewport}</span></div>
                    <label className="decode-field-label" htmlFor="decode-padding">Section padding</label>
                    <div className="decode-range-row">
                      <input id="decode-padding" type="range" min="0" max="160" step="4" disabled={selectedReadOnly} value={selectedResponsive.padding ?? selectedSection.padding ?? 56} onChange={event => updateResponsiveSettings({ padding: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedResponsive.padding ?? selectedSection.padding ?? 56}px</span>
                    </div>
                    <label className="decode-field-label" htmlFor="decode-max-width">Content max width</label>
                    <div className="decode-range-row">
                      <input id="decode-max-width" type="range" min="320" max="1600" step="40" disabled={selectedReadOnly} value={selectedSection.maxWidth ?? 1120} onChange={event => updateSelected({ maxWidth: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedSection.maxWidth ?? 1120}px</span>
                    </div>
                    {(selectedSection.kind === 'gallery' || selectedSection.kind === 'list') && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-columns">Columns</label>
                        <select id="decode-columns" className="decode-select" disabled={selectedReadOnly} value={selectedResponsive.columns ?? selectedSection.columns ?? 3} onChange={event => updateResponsiveSettings({ columns: Number(event.target.value) })}>
                          {[1, 2, 3, 4].map(count => <option key={count} value={count}>{count} columns</option>)}
                        </select>
                      </>
                    )}
                    <label className="decode-field-label" htmlFor="decode-gap">Grid gap</label>
                    <div className="decode-range-row">
                      <input id="decode-gap" type="range" min="0" max="64" step="2" disabled={selectedReadOnly} value={selectedSection.gap ?? 16} onChange={event => updateSelected({ gap: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedSection.gap ?? 16}px</span>
                    </div>
                  </div>
                )}
                {inspectorTab === 'style' && (
                  <>
                    <div className="decode-inspector-section">
                      <div className="decode-inspector-label">Appearance</div>
                      <label className="decode-field-label" htmlFor="decode-background">Background color</label>
                      <div className="decode-color-control">
                        <input id="decode-background" type="color" disabled={selectedReadOnly} value={selectedSection.background} onChange={event => updateSelected({ background: event.target.value })} />
                        <code>{selectedSection.background.toUpperCase()}</code>
                      </div>
                      <label className="decode-field-label" htmlFor="decode-accent">Accent color</label>
                      <div className="decode-color-control">
                        <input id="decode-accent" type="color" disabled={selectedReadOnly} value={selectedSection.accent} onChange={event => updateSelected({ accent: event.target.value })} />
                        <code>{selectedSection.accent.toUpperCase()}</code>
                      </div>
                      <label className="decode-field-label" htmlFor="decode-radius">Corner radius</label>
                      <div className="decode-range-row">
                        <input id="decode-radius" type="range" min="0" max="64" step="2" disabled={selectedReadOnly} value={selectedSection.radius ?? 0} onChange={event => updateSelected({ radius: Number(event.target.value) })} />
                        <span className="decode-range-value">{selectedSection.radius ?? 0}px</span>
                      </div>
                    </div>
                    <div className="decode-inspector-section">
                      <div className="decode-inspector-label">Typography <span>{selectedResponsive.fontSize ?? selectedSection.fontSize}px</span></div>
                      <label className="decode-field-label" htmlFor="decode-size">Heading size</label>
                      <div className="decode-range-row">
                        <input id="decode-size" type="range" min="12" max="100" step="1" disabled={selectedReadOnly} value={selectedResponsive.fontSize ?? selectedSection.fontSize} onChange={event => updateResponsiveSettings({ fontSize: Number(event.target.value) })} />
                        <span className="decode-range-value">{selectedResponsive.fontSize ?? selectedSection.fontSize}px</span>
                      </div>
                      <label className="decode-field-label" htmlFor="decode-font">Font family</label>
                      <select id="decode-font" className="decode-select" disabled={selectedReadOnly} value={selectedSection.fontFamily ?? 'sans'} onChange={event => {
                        const value = event.target.value
                        if (value === 'sans' || value === 'serif' || value === 'mono') updateSelected({ fontFamily: value })
                      }}>
                        <option value="sans">Sans serif</option><option value="serif">Serif</option><option value="mono">Monospace</option>
                      </select>
                      <label className="decode-field-label" htmlFor="decode-weight">Font weight</label>
                      <div className="decode-range-row">
                        <input id="decode-weight" type="range" min="300" max="900" step="100" disabled={selectedReadOnly} value={selectedSection.fontWeight ?? 600} onChange={event => updateSelected({ fontWeight: Number(event.target.value) })} />
                        <span className="decode-range-value">{selectedSection.fontWeight ?? 600}</span>
                      </div>
                      <label className="decode-field-label">Text alignment</label>
                      <div className="decode-align-control" role="group" aria-label="Text alignment">
                        {(['left', 'center', 'right', 'justify'] as const).map(align => (
                          <button key={align} className={selectedSection.align === align ? 'is-active' : ''} type="button" disabled={selectedReadOnly} aria-label={`Align ${align}`} aria-pressed={selectedSection.align === align} onClick={() => updateSelected({ align })}>{align.slice(0, 1).toUpperCase()}</button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
                {inspectorTab === 'responsive' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Breakpoint overrides <span>{viewport}</span></div>
                    <p className="decode-panel-intro">Choose a device above, then adjust this layer without changing its desktop layout.</p>
                    <label className="decode-field-label" htmlFor="decode-responsive-size">Font size</label>
                    <div className="decode-range-row">
                      <input id="decode-responsive-size" type="range" min="12" max="100" step="1" disabled={selectedReadOnly} value={selectedResponsive.fontSize ?? selectedSection.fontSize} onChange={event => updateResponsiveSettings({ fontSize: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedResponsive.fontSize ?? selectedSection.fontSize}px</span>
                    </div>
                    <label className="decode-field-label" htmlFor="decode-responsive-padding">Padding</label>
                    <div className="decode-range-row">
                      <input id="decode-responsive-padding" type="range" min="0" max="160" step="4" disabled={selectedReadOnly} value={selectedResponsive.padding ?? selectedSection.padding ?? 56} onChange={event => updateResponsiveSettings({ padding: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedResponsive.padding ?? selectedSection.padding ?? 56}px</span>
                    </div>
                    {(selectedSection.kind === 'gallery' || selectedSection.kind === 'list') && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-responsive-columns">Columns</label>
                        <select id="decode-responsive-columns" className="decode-select" disabled={selectedReadOnly} value={selectedResponsive.columns ?? selectedSection.columns ?? 3} onChange={event => updateResponsiveSettings({ columns: Number(event.target.value) })}>
                          {[1, 2, 3, 4].map(count => <option key={count} value={count}>{count}</option>)}
                        </select>
                      </>
                    )}
                    <label className="decode-responsive-toggle">
                      <input
                        type="checkbox"
                        disabled={selectedReadOnly}
                        checked={viewport === 'desktop' ? !selectedSection.visible : Boolean(selectedResponsive.hidden)}
                        onChange={event => viewport === 'desktop'
                          ? updateSelected({ visible: !event.target.checked })
                          : updateResponsiveSettings({ hidden: event.target.checked })}
                      />
                      Hide layer on {viewport}
                    </label>
                    {viewport === 'desktop' && <p className="decode-panel-intro">Desktop visibility is controlled by the eye button in Layers.</p>}
                  </div>
                )}
                {inspectorTab === 'effects' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Motion and effects</div>
                    <label className="decode-field-label" htmlFor="decode-animation">Entrance animation</label>
                    <select id="decode-animation" className="decode-select" disabled={selectedReadOnly} value={selectedSection.animation ?? 'none'} onChange={event => {
                      const value = event.target.value
                      if (value === 'none' || value === 'fade' || value === 'rise' || value === 'scale') updateSelected({ animation: value })
                    }}>
                      <option value="none">None</option><option value="fade">Fade in</option><option value="rise">Rise in</option><option value="scale">Scale in</option>
                    </select>
                    <label className="decode-field-label" htmlFor="decode-opacity">Opacity</label>
                    <div className="decode-range-row">
                      <input id="decode-opacity" type="range" min="0.1" max="1" step="0.05" disabled={selectedReadOnly} value={selectedSection.opacity ?? 1} onChange={event => updateSelected({ opacity: Number(event.target.value) })} />
                      <span className="decode-range-value">{Math.round((selectedSection.opacity ?? 1) * 100)}%</span>
                    </div>
                    <label className="decode-responsive-toggle"><input type="checkbox" disabled={selectedReadOnly} checked={selectedSection.shadow ?? false} onChange={event => updateSelected({ shadow: event.target.checked })} /> Drop shadow</label>
                  </div>
                )}
                {inspectorTab === 'interactions' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Links and actions</div>
                    {(selectedSection.kind === 'button' || selectedSection.kind === 'cta') && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-link">Link destination</label>
                        <input id="decode-link" className="decode-input" disabled={selectedReadOnly} maxLength={2048} placeholder="/contact or https://…" value={selectedSection.href ?? ''} onChange={event => {
                          const value = event.target.value
                          if (isSafeLinkUrl(value)) updateSelected({ href: value })
                          else setToast({ message: 'Use a safe http(s), mailto, tel, fragment, or relative link.', error: true })
                        }} />
                      </>
                    )}
                    {selectedSection.kind === 'video' && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-video-url">Video link</label>
                        <input id="decode-video-url" className="decode-input" disabled={selectedReadOnly} maxLength={2048} placeholder="https://…" value={selectedSection.videoUrl ?? ''} onChange={event => {
                          const value = event.target.value
                          if (isSafeLinkUrl(value)) updateSelected({ videoUrl: value })
                          else setToast({ message: 'Video links must use http(s).', error: true })
                        }} />
                      </>
                    )}
                    <p className="decode-panel-intro">Links are checked before saving and generated code escapes user content.</p>
                  </div>
                )}
              </div>
              <div className="decode-inspector-actions">
                <button className="decode-outline-button" type="button" aria-label="Move layer up" title="Move layer up" disabled={selectedReadOnly || selectedNodeIndex <= 0 || sectionNodes[selectedNodeIndex - 1]?.parentId !== sectionNodes[selectedNodeIndex]?.parentId} onClick={() => moveSelected(-1)}><ArrowUp size={12} /></button>
                <button className="decode-outline-button" type="button" aria-label="Move layer down" title="Move layer down" disabled={selectedReadOnly || selectedNodeIndex >= sectionNodes.length - 1 || sectionNodes[selectedNodeIndex + 1]?.parentId !== sectionNodes[selectedNodeIndex]?.parentId} onClick={() => moveSelected(1)}><ArrowDown size={12} /></button>
                <button className="decode-outline-button" type="button" disabled={selectedReadOnly} onClick={duplicateSelected}><Copy size={12} /> Duplicate</button>
                <button className="decode-outline-button is-danger" type="button" disabled={sectionNodes.length <= 1 || selectedReadOnly} onClick={deleteSelected}><Trash2 size={12} /> Remove</button>
                <button className="decode-outline-button" type="button" onClick={() => setMobilePanel(null)}><Check size={12} /> Done</button>
              </div>
              <div className="decode-page-info"><span>Page</span><strong>{activePage?.name ?? 'Page'} / {selectedSection.label}</strong></div>
            </>
          ) : (
            <div className="decode-empty-state"><Layers3 size={22} />Select a layer to edit its properties.</div>
          )}
        </aside>
      </div>

      {toast && <div className={`decode-toast${toast.error ? ' is-error' : ''}`} role="status">{toast.error ? <X size={14} /> : <Check size={14} />}{toast.message}</div>}
    </main>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Editor = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <AuthLayout requireAuth={true}>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <DecodePage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Editor
