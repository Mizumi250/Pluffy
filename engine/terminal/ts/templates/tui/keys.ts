// Generated support code: turns key presses into names and names into actions.
import type { Key } from 'ink'

export type KeymapDef = { scope: string; actions: Record<string, string[]>; vim: boolean; help: boolean }

/** Names a key press: "q", "G", "enter", "esc", "tab", "shift+tab", "ctrl+c", "up", "pagedown", "space"... */
export function keyName(input: string, key: Key): string {
  if (key.return) return 'enter'
  if (key.escape) return 'esc'
  if (key.tab) return key.shift ? 'shift+tab' : 'tab'
  if (key.backspace) return 'backspace'
  if (key.delete) return 'delete'
  if (key.upArrow) return withMods('up', key)
  if (key.downArrow) return withMods('down', key)
  if (key.leftArrow) return withMods('left', key)
  if (key.rightArrow) return withMods('right', key)
  if (key.pageUp) return 'pageup'
  if (key.pageDown) return 'pagedown'
  if (key.home) return 'home'
  if (key.end) return 'end'
  if (key.ctrl && input) return `ctrl+${input.toLowerCase()}`
  if (key.meta && input) return `alt+${input.toLowerCase()}`
  if (input === ' ') return 'space'
  return input
}

function withMods(name: string, key: Key): string {
  return (key.ctrl ? 'ctrl+' : '') + (key.shift ? 'shift+' : '') + name
}

/** Writes a key from the DSL the same way keyName does, so "Ctrl+C" and "ctrl+c" are one key. */
export function normalizeKey(spec: string): string {
  if (spec.length === 1) return spec
  const lower = spec.toLowerCase().replace(/\s+/g, '')
  const aliases: Record<string, string> = { return: 'enter', escape: 'esc', pgup: 'pageup', pgdn: 'pagedown', del: 'delete', ' ': 'space' }
  return lower.split('+').map(part => aliases[part] ?? part).join('+')
}

const BASE: Record<string, string[]> = {
  up: ['up'], down: ['down'], top: ['home'], bottom: ['end'], pageup: ['pageup'], pagedown: ['pagedown'],
  select: ['enter'], next_pane: ['tab'], prev_pane: ['shift+tab'], cancel: ['esc'], save: ['ctrl+s'], quit: ['ctrl+c'], help: ['?'],
}
const VIM: Record<string, string[]> = { up: ['k'], down: ['j'], left: ['h'], right: ['l'], top: ['g'], bottom: ['G'] }

/** The keys of every action that applies to a screen, most specific keymap first. */
export function bindings(maps: KeymapDef[], scopes: string[]): Map<string, string> {
  const byKey = new Map<string, string>()
  const add = (actions: Record<string, string[]>) => {
    for (const [action, keys] of Object.entries(actions)) for (const k of keys) if (!byKey.has(normalizeKey(k))) byKey.set(normalizeKey(k), action)
  }
  for (const scope of scopes) for (const m of maps.filter(m => m.scope === scope)) {
    add(m.actions)
    if (m.vim) add(VIM)
  }
  add(BASE)
  return byKey
}

/** The first key bound to an action, for hints. */
export function keyFor(map: Map<string, string>, action: string): string | undefined {
  for (const [k, a] of map) if (a === action) return k
  return undefined
}

/**
 * Terminals deliver a paste, or keys that arrive together, as one string. Cut it into the key
 * presses it stands for: a tab, an enter, a backspace, and the runs of text between them.
 */
export function splitInput(input: string, key: Key): { input: string; key: Key }[] {
  const plain = !(key.return || key.escape || key.tab || key.backspace || key.delete || key.ctrl || key.meta || key.upArrow || key.downArrow || key.leftArrow || key.rightArrow || key.pageUp || key.pageDown || key.home || key.end)
  if (!plain || input.length < 2 || !/[\u0000-\u001f\u007f]/.test(input)) return [{ input, key }]
  const pieces: { input: string; key: Key }[] = []
  let text = ''
  const flush = () => { if (text) { pieces.push({ input: text, key }); text = '' } }
  for (const c of input) {
    if (c === '\t') { flush(); pieces.push({ input: '', key: { ...key, tab: true } }) }
    else if (c === '\r' || c === '\n') { flush(); pieces.push({ input: '', key: { ...key, return: true } }) }
    else if (c === '\u007f' || c === '\b') { flush(); pieces.push({ input: '', key: { ...key, backspace: true } }) }
    else if (c < ' ') { flush(); const letter = String.fromCharCode(c.charCodeAt(0) + 96); pieces.push({ input: letter, key: { ...key, ctrl: true } }) }
    else text += c
  }
  flush()
  return pieces
}
