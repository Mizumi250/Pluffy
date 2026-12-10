// Pure helpers for the phone editor (no React), so they can be tested from Node.
export type Edit = { sl: number; sc: number; el: number; ec: number; text: string }

// 1-based line number -> character offset of that line's start.
export function lineStart(text: string, line: number): number {
  let off = 0
  for (let n = 1; n < line; n++) { const i = text.indexOf('\n', off); if (i < 0) return text.length; off = i + 1 }
  return off
}

// Applies line/column edits (0-based, like the laptop sends them) to a text. Later edits go first so earlier positions stay valid.
export function applyEdits(text: string, edits: Edit[]): string {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  const at = (l: number, c: number) => Math.min((starts[Math.min(l, starts.length - 1)] ?? text.length) + c, text.length)
  return [...edits].sort((a, b) => b.sl - a.sl || b.sc - a.sc).reduce((t, e) => t.slice(0, at(e.sl, e.sc)) + e.text + t.slice(at(e.el, e.ec)), text)
}

export const summary = (l: { errors: number; warnings: number }) =>
  l.errors || l.warnings ? `${l.errors} error${l.errors === 1 ? '' : 's'}, ${l.warnings} warning${l.warnings === 1 ? '' : 's'}` : 'Clean'

// Studio pre-selects the export target for game and extension tatemonos; the phone does the same.
export function exportTarget(text: string): string | null {
  if (/@arkzen:godot:project/.test(text)) return 'godot'
  if (/@arkzen:unity:project/.test(text)) return 'unity'
  if (/@arkzen:unreal:project/.test(text)) return 'unreal'
  if (/@arkzen:ext:project/.test(text) && !/@arkzen:web:page/.test(text)) return 'extension'
  return null
}

// The laptop's file is newer than the version the phone opened (same 1 ms tolerance the bridge uses when saving).
export const remoteChanged = (mine: number, theirs: number) => Math.abs(theirs - mine) > 1

export const saveState = (o: { dirty: boolean; saving: boolean; autosave: boolean }) =>
  o.saving ? 'Saving' : o.dirty ? (o.autosave ? 'Edited, saving soon' : 'Edited, not saved') : 'Saved'
