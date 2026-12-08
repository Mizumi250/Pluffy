'use client'
// ============================================================
// ARKZEN GENERATED PAGE — decode/templates
// Layout: +auth | Auth guard: true | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:14.630Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AppShell } from '../components/AppShell'
import { CanvasSectionView } from '../components/CanvasSectionView'
import { DecodeAuthFrame } from '../components/DecodeAuthFrame'
import { ProjectCard } from '../components/ProjectCard'
import { TemplateCard } from '../components/TemplateCard'
import { TEMPLATES } from '../components/constants'
import type { CanvasSection, CodeTab, ComponentTemplateId, DecodeFeedback, DecodeProject, DecodeWorkspace, DecodeWorkspaceInvite, DecodeWorkspaceMember, EditorPreferences, PaletteOption, ProjectAsset, ProjectComment, ProjectDocument, ProjectRevision, ResponsiveSectionOverrides, ResponsiveSectionSettings, SectionKind, SectionTreeItem, SitePage, TemplateDefinition, TextAlign, Viewport, WorkspaceCanvas, WorkspaceCanvasComment, WorkspaceCanvasItem } from '../components/types'
import { createDecodeProject } from '../components/utils'
import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'

// Page component code (from @arkzen:page:templates)
const DecodeTemplatesPage = () => {
  const [busyTemplate, setBusyTemplate] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const useTemplate = async (template: TemplateDefinition) => {
    setBusyTemplate(template.id)
    setError(null)
    try {
      const project = await createDecodeProject(template)
      window.location.assign(`/decode/editor?project=${project.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be created from this template.')
      setBusyTemplate(null)
    }
  }

  return (
    <AppShell active="templates" title="Templates" description="A thoughtful starting point, ready for your own content.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-template-grid">
        {TEMPLATES.map(template => (
          <div className="dc-template-wrap" key={template.id}>
            <TemplateCard template={template} onUse={useTemplate} />
            {busyTemplate === template.id && <p className="dc-template-status" role="status">Creating your project</p>}
          </div>
        ))}
      </div>
      <div className="dc-template-note"><p>Each template creates an editable first page. You can change its sections, colors, and copy in the editor.</p></div>
    </AppShell>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Decode_Templates = () => {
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
        <DecodeTemplatesPage />
      </motion.div>
    </AuthLayout>
  )
}

export default ArkzenPage_Decode_Templates
