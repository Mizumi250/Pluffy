// Generated support code: what every pane needs to draw itself.
import { createContext, useContext } from 'react'
import type { Role, Style } from './theme.js'

export interface Ui {
  /** Props for an Ink <Text> in the color and weight of a theme role. */
  text(role: Role): Record<string, unknown>
  /** The Ink border style name. */
  border: 'round' | 'single' | 'double' | 'classic'
  /** The color of a pane border. */
  borderColor(focused: boolean): string | undefined
  /** The character in front of the selected row. */
  marker: string
  ascii: boolean
}

export const UiContext = createContext<Ui | null>(null)

export function useUi(): Ui {
  const ui = useContext(UiContext)
  if (!ui) throw new Error('useUi used outside the app')
  return ui
}

export function textProps(style: Style): Record<string, unknown> {
  return { color: style.color, bold: style.bold, dimColor: style.dim, underline: style.underline, inverse: style.inverse }
}
