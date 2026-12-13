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
  description?: string
  footerHint?: string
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
  /** Shown above a game. Defaults to the program name. */
  title?: string | null
}

/** The settings of a term:loop block. */
export interface LoopDef {
  name: string
  /** Updates per second. */
  tickRate: number
  /** "diff" asks Ink to redraw only what changed. */
  render: 'full' | 'diff'
  /** The playfield in cells. Null means the terminal, less the border and the status line. */
  size: { width: number; height: number } | null
  /** "events": every key pressed since the last update. "poll": only the latest one. */
  input: 'events' | 'poll'
  seed: number | 'random'
  /** A key that pauses and resumes, written like a keymap key. */
  pauseKey: string | null
  /** A file in the data folder where api.save and api.load keep a value. */
  saveFile: string | null
  /** True: every update gets dt = 1 / tickRate. False: the real time since the last update. */
  fixedTimestep: boolean
}
