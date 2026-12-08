'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/editor
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:04:57.773Z
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import { SECTION_OPTIONS } from '../components/constants'
import type { CanvasSection, CodeTab, DecodeFeedback, DecodeProject, EditorPreferences, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, SectionKind, SitePage, TemplateDefinition, TextAlign, Viewport } from '../components/types'
import { decodeApi, downloadText, formatDate, getEditorPreferences, getProjectFromPayload, makeCss, makeHtml, makeJsx, makeSection, parseProjectDocument } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'
import { AlignCenter, AlignLeft, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Columns3, Copy, Download, ExternalLink, Eye, EyeOff, FileCode2, FileImage, Folder, FolderOpen, Globe2, Grid2X2, Home, Image, Layers3, LayoutTemplate, LogOut, Monitor, MoreHorizontal, MousePointer2, Plus, Search, Settings, Share2, ShieldCheck, Smartphone, Star, Tablet, Trash, Trash2, Type, Upload, Users, X } from 'lucide-react'
import Link from 'next/link'

// Page component code (from @arkzen:page:editor)
const DecodePage = () => {
  const [projectId, setProjectId] = useState<number | null>(null)
  const [projectName, setProjectName] = useState('')
  const [description, setDescription] = useState('')
  const [workspace, setWorkspace] = useState('')
  const [pages, setPages] = useState<SitePage[]>([])
  const [activePageId, setActivePageId] = useState('')
  const [assets, setAssets] = useState<ProjectAsset[]>([])
  const [revisions, setRevisions] = useState<ProjectRevision[]>([])
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [outputFormat, setOutputFormat] = useState<'html' | 'react'>('react')
  const [selectedId, setSelectedId] = useState('hero')
  const [leftTab, setLeftTab] = useState<'layers' | 'insert'>('layers')
  const [codeTab, setCodeTab] = useState<CodeTab>('jsx')
  const [mode, setMode] = useState<'design' | 'code'>(() => getEditorPreferences().mode)
  const [viewport, setViewport] = useState<Viewport>(() => getEditorPreferences().viewport)
  const [search, setSearch] = useState('')
  const [mobilePanel, setMobilePanel] = useState<'layers' | 'inspector' | null>(null)
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null)
  const [loadComplete, setLoadComplete] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [isPublic, setIsPublic] = useState(false)
  const [newPageName, setNewPageName] = useState('')
  const saveQueue = useRef<Promise<void>>(Promise.resolve())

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
        setPages(document.pages)
        setAssets(document.assets)
        setRevisions(document.revisions)
        setComments(document.comments)
        setOutputFormat(document.outputFormat)
        setActivePageId(selectedPage.id)
        setSelectedId(selectedPage.sections.find(section => section.kind === 'hero')?.id ?? selectedPage.sections[0].id)
        setIsPublic(project.is_public)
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
    if (!loadComplete || !projectId || loadError || pages.length === 0) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        if (cancelled) return
        setSaving(true)
        setSaveError(null)
        const document: ProjectDocument = { version: 1, pages, assets, revisions, comments, outputFormat }
        try {
          const payload = await decodeApi(`/projects/${projectId}`, {
            method: 'PUT',
            body: JSON.stringify({
              name: projectName,
              description,
              workspace: workspace || null,
              data: JSON.stringify(document),
            }),
          })
          const saved = getProjectFromPayload(payload)
          if (!cancelled) {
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
  }, [loadComplete, projectId, loadError, projectName, description, workspace, pages, assets, revisions, comments, outputFormat])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault()
        setMode(current => current === 'design' ? 'code' : 'design')
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  const selectedSection = sections.find(section => section.id === selectedId) ?? sections[0]
  const visibleLayers = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sections.filter(section => section.label.toLowerCase().includes(term) || section.title.toLowerCase().includes(term))
  }, [search, sections])

  const frameWidth = viewport === 'desktop' ? 920 : viewport === 'tablet' ? 680 : 390
  const generatedCode = codeTab === 'html' ? makeHtml(sections) : codeTab === 'jsx' ? makeJsx(sections) : makeCss()
  const selectedIndex = sections.findIndex(section => section.id === selectedId)

  const updateSelected = (changes: Partial<CanvasSection>) => {
    setSections(current => current.map(section => section.id === selectedId ? { ...section, ...changes } : section))
  }

  const addSection = (kind: SectionKind) => {
    const section = makeSection(kind)
    const insertAt = selectedIndex < 0 ? sections.length : selectedIndex + 1
    setSections(current => [...current.slice(0, insertAt), section, ...current.slice(insertAt)])
    setSelectedId(section.id)
    setLeftTab('layers')
    setToast({ message: `${section.label} added to the page.`, error: false })
  }

  const moveSelected = (offset: number) => {
    const targetIndex = selectedIndex + offset
    if (targetIndex < 0 || targetIndex >= sections.length) return
    setSections(current => {
      const next = [...current]
      const [moved] = next.splice(selectedIndex, 1)
      next.splice(targetIndex, 0, moved)
      return next
    })
  }

  const deleteSelected = () => {
    if (!selectedSection || sections.length <= 1) return
    const next = sections.filter(section => section.id !== selectedId)
    setSections(next)
    setSelectedId(next[Math.max(0, selectedIndex - 1)].id)
    setToast({ message: 'Section removed.', error: false })
  }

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
    if (pages.length === 0) return
    const revision: ProjectRevision = {
      id: `revision-${Date.now()}`,
      title: `Version ${revisions.length + 1}`,
      createdAt: new Date().toISOString(),
      pages: pages.map(page => ({ ...page, sections: page.sections.map(section => ({ ...section })) })),
    }
    setRevisions(current => [revision, ...current].slice(0, 30))
    setToast({ message: 'A version was saved to project history.', error: false })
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
    updateSelected({ visible: !section.visible })
  }

  const iconForKind = (kind: SectionKind) => {
    if (kind === 'nav') return <Columns3 size={14} />
    if (kind === 'hero') return <Image size={14} />
    if (kind === 'gallery') return <Columns3 size={14} />
    if (kind === 'cta') return <MousePointer2 size={14} />
    return <Type size={14} />
  }

  if (!loadComplete) {
    return <main className="decode-loading"><span className="decode-live-dot" />Loading project from your workspace…</main>
  }
  if (loadError || !projectId) {
    return (
      <main className="decode-error">
        <div className="decode-brand-mark">D</div>
        <h1>Project could not be opened</h1>
        <p>{loadError ?? 'Open a project from your workspace before using the editor.'}</p>
        <Link className="decode-primary-button" href="/decode/projects"><ArrowLeft size={14} /> Back to projects</Link>
      </main>
    )
  }

  return (
    <main className="decode-app">
      <header className="decode-topbar">
        <Link className="decode-brand" href="/decode/projects">
          <div className="decode-brand-mark">D</div>
          <span className="decode-brand-name">DeCode</span>
        </Link>
        <div className="decode-top-divider" />
        <div className="decode-project-name-wrap">
          <input
            aria-label="Project name"
            className="decode-project-name"
            maxLength={60}
            onChange={event => setProjectName(event.target.value)}
            value={projectName}
          />
          <span className="decode-workspace-name">{workspace || 'Personal workspace'}</span>
        </div>
        <div className={`decode-save-state${saveError ? ' is-error' : ''}`} role={saveError ? 'alert' : 'status'}>
          {saveError ? <X size={13} /> : saving ? <span className="decode-saving-dot" /> : <Check size={13} />}
          {saveError ? 'Save failed' : saving ? 'Saving changes…' : lastSaved ? `Saved ${formatDate(lastSaved)}` : 'Saved'}
        </div>
        <div className="decode-top-spacer" />
        <div className="decode-top-actions">
          <button className="decode-text-button" type="button" onClick={saveRevision}><Star size={13} /> Save version</button>
          <button className="decode-text-button" type="button" onClick={togglePublicLink}>
            <Globe2 size={13} /> {isPublic ? 'Public link on' : 'Share preview'}
          </button>
          {isPublic && <button className="decode-icon-button" type="button" aria-label="Copy public preview link" onClick={copyShareLink}><Copy size={14} /></button>}
          <button className="decode-primary-button" type="button" onClick={downloadHtml}><Download size={14} /> Export HTML</button>
          <button className="decode-text-button" type="button" onClick={() => setMode('design')}>Preview</button>
          <button className="decode-primary-button" type="button" onClick={() => { setMode('code'); setCodeTab('jsx') }}>
            <Code2 size={14} /> View code
          </button>
          <button
            aria-label="Open layers panel"
            className="decode-icon-button decode-mobile-tool"
            type="button"
            onClick={() => setMobilePanel(mobilePanel === 'layers' ? null : 'layers')}
          >
            <Layers3 size={16} />
          </button>
          <button
            aria-label="Open inspector panel"
            className="decode-icon-button decode-mobile-tool"
            type="button"
            onClick={() => setMobilePanel(mobilePanel === 'inspector' ? null : 'inspector')}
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
          <span className="decode-live-tag"><span className="decode-live-dot" /> Live preview</span>
          <Link className="decode-text-button" href="/decode/projects">Project overview</Link>
          <button className="decode-text-button" type="button" onClick={() => setMode('code')}>Source</button>
        </div>
      </div>

      <div className="decode-editor">
        <aside className={`decode-sidebar decode-left-panel${mobilePanel === 'layers' ? ' is-mobile-open' : ''}`} aria-label="Page structure">
          <div className="decode-panel-heading">
            <div className="decode-panel-heading-content"><h2>Page structure</h2><p>{sections.length} sections</p></div>
            <button className="decode-subtle-icon" type="button" aria-label="Add section" onClick={() => setLeftTab('insert')}><Plus size={16} /></button>
          </div>
          <div className="decode-side-tabs" role="tablist" aria-label="Page panel">
            <button className={`decode-side-tab${leftTab === 'layers' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'layers'} type="button" onClick={() => setLeftTab('layers')}>Layers</button>
            <button className={`decode-side-tab${leftTab === 'insert' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'insert'} type="button" onClick={() => setLeftTab('insert')}>Add section</button>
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
                ) : visibleLayers.map(section => (
                  <button
                    className={`decode-layer-row${section.id === selectedId ? ' is-selected' : ''}${!section.visible ? ' decode-layer-hidden' : ''}`}
                    key={section.id}
                    type="button"
                    onClick={() => { setSelectedId(section.id); setMobilePanel(null) }}
                  >
                    {iconForKind(section.kind)}
                    <span className="decode-layer-name">{section.label}</span>
                    <span className="decode-layer-index">{String(sections.indexOf(section) + 1).padStart(2, '0')}</span>
                  </button>
                ))}
              </div>
              <div className="decode-sidebar-footnote">Choose a layer to edit its content and style. Use the inspector arrows to change its order.</div>
            </>
          ) : (
            <>
              <div className="decode-insert-list">
                {SECTION_OPTIONS.map(option => {
                  const Icon = option.icon
                  return (
                    <button className="decode-insert-button" key={option.kind} type="button" onClick={() => addSection(option.kind)}>
                      <Icon size={18} strokeWidth={1.7} />{option.label}
                    </button>
                  )
                })}
              </div>
              <div className="decode-sidebar-footnote">New sections are placed after the selected layer and can be edited right away.</div>
            </>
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
                maxLength={40}
                placeholder="New page name"
                value={newPageName}
                onChange={event => setNewPageName(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') addPage() }}
              />
              <button className="decode-subtle-icon" type="button" aria-label="Add page" title="Add page" onClick={addPage}><Plus size={15} /></button>
              <button className="decode-subtle-icon" type="button" aria-label={`Delete ${activePage?.name ?? 'page'}`} title="Delete page" disabled={pages.length <= 1} onClick={deletePage}><Trash2 size={14} /></button>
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
                  {sections.filter(section => section.visible).map(section => (
                    <CanvasSectionView
                      key={section.id}
                      section={section}
                      selected={section.id === selectedId}
                      onSelect={() => setSelectedId(section.id)}
                    />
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
                  <div className="decode-code-filename">{codeTab === 'jsx' ? 'page.tsx' : codeTab === 'css' ? 'page.css' : 'index.html'} <button className="decode-outline-button" type="button" onClick={copyCode}><Copy size={12} /> Copy</button></div>
                </div>
                <pre className="decode-code-block"><code>{generatedCode}</code></pre>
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
              <div className="decode-inspector-scroll">
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Content <span><Layers3 size={12} /> {selectedSection.kind}</span></div>
                  <label className="decode-field-label" htmlFor="decode-title">Title</label>
                  <textarea id="decode-title" className="decode-textarea" maxLength={140} value={selectedSection.title} onChange={event => updateSelected({ title: event.target.value })} />
                  {selectedSection.kind !== 'nav' && (
                    <>
                      <label className="decode-field-label" htmlFor="decode-body">Supporting text</label>
                      <textarea id="decode-body" className="decode-textarea" maxLength={240} value={selectedSection.body} onChange={event => updateSelected({ body: event.target.value })} />
                    </>
                  )}
                </div>
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Typography <span>{selectedSection.fontSize}px</span></div>
                  <label className="decode-field-label" htmlFor="decode-size">Heading size</label>
                  <div className="decode-range-row">
                    <input id="decode-size" type="range" min="24" max="68" step="1" value={selectedSection.fontSize} onChange={event => updateSelected({ fontSize: Number(event.target.value) })} />
                    <span className="decode-range-value">{selectedSection.fontSize}px</span>
                  </div>
                  {selectedSection.kind !== 'nav' && (
                    <>
                      <label className="decode-field-label">Alignment</label>
                      <div className="decode-align-control" role="group" aria-label="Text alignment">
                        <button className={selectedSection.align === 'left' ? 'is-active' : ''} type="button" aria-label="Align left" aria-pressed={selectedSection.align === 'left'} onClick={() => updateSelected({ align: 'left' })}><AlignLeft size={14} /></button>
                        <button className={selectedSection.align === 'center' ? 'is-active' : ''} type="button" aria-label="Align center" aria-pressed={selectedSection.align === 'center'} onClick={() => updateSelected({ align: 'center' })}><AlignCenter size={14} /></button>
                      </div>
                    </>
                  )}
                </div>
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Color <span>Section</span></div>
                  <label className="decode-field-label" htmlFor="decode-background">Background</label>
                  <div className="decode-color-control">
                    <input id="decode-background" type="color" value={selectedSection.background} onChange={event => updateSelected({ background: event.target.value })} />
                    <code>{selectedSection.background.toUpperCase()}</code>
                  </div>
                  <label className="decode-field-label" htmlFor="decode-accent">Accent</label>
                  <div className="decode-color-control">
                    <input id="decode-accent" type="color" value={selectedSection.accent} onChange={event => updateSelected({ accent: event.target.value })} />
                    <code>{selectedSection.accent.toUpperCase()}</code>
                  </div>
                </div>
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Layer order</div>
                  <div className="decode-inspector-actions" style={{ padding: 0 }}>
                    <button className="decode-outline-button" type="button" disabled={selectedIndex <= 0} onClick={() => moveSelected(-1)}><ArrowUp size={12} /> Move up</button>
                    <button className="decode-outline-button" type="button" disabled={selectedIndex >= sections.length - 1} onClick={() => moveSelected(1)}><ArrowDown size={12} /> Move down</button>
                  </div>
                </div>
              </div>
              <div className="decode-inspector-actions">
                <button className="decode-outline-button is-danger" type="button" disabled={sections.length <= 1} onClick={deleteSelected}><Trash2 size={12} /> Remove</button>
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
