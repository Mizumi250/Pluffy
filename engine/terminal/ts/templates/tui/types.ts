// Generated support code: the shape of the definitions in defs.ts.
import type { Layout } from './layout.js'

export interface PaneDef {
  widget: 'table' | 'list' | 'form' | 'text' | 'status'
  /** The name of a data block. */
  data: string | null
  columns: string[] | null
  /** For a text pane: the field of the selected record to show. */
  bind: string | null
  focus: number | null
  keymap: string | null
  /** Seconds between reloads of the data from disk. */
  refresh: number | null
}

export interface ScreenDef {
  name: string
  title: string
  layout: Layout
  size: number[] | null
  panes: PaneDef[]
}

export interface ProjectDef {
  binary: string
  name: string
  version: string
  altScreen: boolean
  minSize: { width: number; height: number } | null
  color: string
  unicode: string
}
