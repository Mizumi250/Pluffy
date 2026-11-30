// Generated support code: colors and borders from the theme block.
export interface ThemeDef {
  palette: Record<string, string>
  roles: Record<string, string | { color?: string; bold?: boolean; dim?: boolean; underline?: boolean }>
  border: 'rounded' | 'single' | 'double' | 'ascii'
  fallback: Record<string, string>
}

export type Role = 'primary' | 'secondary' | 'muted' | 'success' | 'warning' | 'error' | 'border' | 'focus' | 'selection'
export interface Style { color?: string; bold?: boolean; dim?: boolean; underline?: boolean; inverse?: boolean }

const DEFAULTS: Record<Role, Style> = {
  primary: { color: 'cyan', bold: true },
  secondary: { color: 'blue' },
  muted: { dim: true },
  success: { color: 'green' },
  warning: { color: 'yellow' },
  error: { color: 'red' },
  border: { dim: true },
  focus: { color: 'cyan' },
  selection: { inverse: true },
}

export const EMPTY_THEME: ThemeDef = { palette: {}, roles: {}, border: 'rounded', fallback: {} }

export interface ThemeOptions {
  /** "auto", "16", "256", "truecolor" or "none". */
  color: string
  env: NodeJS.ProcessEnv
  /** Color depth of the output in bits: 1, 4, 8 or 24. */
  depth: number
}

/** "bright-blue" is blueBright in Ink. Other names pass through. */
function inkColor(name: string): string {
  const bright = /^bright-(.+)$/.exec(name)
  if (bright) return `${bright[1]}Bright`
  if (name === 'grey') return 'gray'
  if (/^\d{1,3}$/.test(name)) return `ansi256(${name})`
  return name
}

export function colorEnabled(options: ThemeOptions): boolean {
  if (options.color === 'none') return false
  if (options.env.NO_COLOR !== undefined && options.env.NO_COLOR !== '') return false
  return options.depth > 1
}

export function resolveRole(theme: ThemeDef, role: Role, options: ThemeOptions): Style {
  const raw = theme.roles[role]
  const base = raw === undefined ? DEFAULTS[role] : typeof raw === 'string' ? { color: raw } : raw
  const style: Style = { bold: base.bold, dim: base.dim, underline: base.underline }
  if ((base as Style).inverse) style.inverse = true
  if (base.color !== undefined) {
    const useFallback = options.color === '16' || (options.color === 'auto' && options.depth < 24)
    const palette = theme.palette[base.color]
    const fallback = theme.fallback[base.color] ?? (typeof raw === 'string' || raw === undefined ? theme.fallback[role] : undefined)
    const chosen = useFallback && fallback ? fallback : (palette ?? base.color)
    style.color = inkColor(chosen)
  }
  if (!colorEnabled(options)) delete style.color
  if (!colorEnabled(options) && role === 'selection') style.inverse = true
  return style
}

export function borderStyle(theme: ThemeDef, unicode: string): 'round' | 'single' | 'double' | 'classic' {
  if (unicode === 'ascii' || theme.border === 'ascii') return 'classic'
  return ({ rounded: 'round', single: 'single', double: 'double' } as const)[theme.border] ?? 'round'
}
