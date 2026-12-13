// Generated support code: the terminal program. It is driven entirely by the definitions in defs.ts.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Text, useApp, useInput, useWindowSize } from 'ink'
import type { Key } from 'ink'
import { Store, blank, label, parseInput, show } from '../data.js'
import type { DataDef, DataRecord, FieldDef } from '../data.js'
import { bindings, keyFor, keyName, splitInput } from './keys.js'
import { arrange, fit } from './layout.js'
import { FormBody, ListRows, PaneFrame, TableRows, TextBody } from './panes.js'
import type { FormEdit } from './panes.js'
import { borderStyle, colorEnabled, resolveRole } from './theme.js'
import type { Role, ThemeOptions } from './theme.js'
import { UiContext, textProps } from './ui.js'
import type { Ui } from './ui.js'
import { datas, keymaps, project, screens, theme } from './defs.js'
import type { PaneDef, ScreenDef } from './types.js'

type Mode =
  | { kind: 'browse' }
  | { kind: 'form'; formPane: number; dataPane: number; recordId: unknown; edit: FormEdit }
  | { kind: 'search'; pane: number }
  | { kind: 'confirm'; pane: number; record: DataRecord }
  | { kind: 'help' }

interface View { cursor: number; filter: string; sort: number }
interface Message { text: string; kind: 'ok' | 'error' }

const isDataPane = (p: PaneDef) => (p.widget === 'table' || p.widget === 'list') && p.data !== null

function sortSpec(def: DataDef, index: number): string | null {
  if (index === 0) return null
  const names = def.fields.filter(f => f.sortable).map(f => f.name)
  const name = names[Math.floor((index - 1) / 2) % Math.max(1, names.length)]
  return index % 2 === 1 ? name : `-${name}`
}

function sortCount(def: DataDef): number {
  return def.fields.filter(f => f.sortable).length * 2 + 1
}

function fieldsOf(def: DataDef, columns: string[] | null): FieldDef[] {
  if (!columns) return def.fields
  return columns.map(c => def.fields.find(f => f.name === c)).filter((f): f is FieldDef => f !== undefined)
}

function makeEdit(def: DataDef, record: DataRecord | null): FormEdit {
  const source = record ?? blank(def)
  const values: Record<string, string> = {}
  for (const f of def.fields) values[f.name] = f.type === 'bool' ? (source[f.name] ? 'yes' : 'no') : show(f, source[f.name])
  return { fields: def.fields, values, active: 0, errors: [], isNew: record === null }
}

export interface AppProps {
  stores: Record<string, Store>
  themeOptions: ThemeOptions
}

interface State {
  screenIndex: number
  focus: number
  mode: Mode
  views: Record<string, View>
  message: Message | null
}

/** Everything that depends on which screen and pane are current. */
function derive(S: State) {
  const screen: ScreenDef = screens[S.screenIndex]
  const panes = screen.panes
  const order = panes.map((_, i) => i).sort((a, b) => (panes[a].focus ?? 1000 + a) - (panes[b].focus ?? 1000 + b))
  // the table or list that actions apply to: the focused one, or the first on the screen
  const targetPane = isDataPane(panes[S.focus]) ? S.focus : panes.findIndex(isDataPane)
  const scopes = [panes[S.focus]?.keymap, screen.name, 'global'].filter((s): s is string => !!s)
  return { screen, panes, order, targetPane, binds: bindings(keymaps, scopes) }
}

const viewKey = (S: State, pane: number) => `${S.screenIndex}:${pane}`
const viewOf = (S: State, pane: number): View => S.views[viewKey(S, pane)] ?? { cursor: 0, filter: '', sort: 0 }

export function App({ stores, themeOptions }: AppProps) {
  const { exit } = useApp()
  const { columns: W, rows: H } = useWindowSize()

  // All state lives in a ref that is updated at once, so keys that arrive faster than React can
  // render (a paste, a held key) each see the result of the one before.
  const ref = useRef<State>({ screenIndex: 0, focus: 0, mode: { kind: 'browse' }, views: {}, message: null })
  const [, render] = useState(0)
  const update = (patch: Partial<State> | ((s: State) => Partial<State>)) => {
    ref.current = { ...ref.current, ...(typeof patch === 'function' ? patch(ref.current) : patch) }
    render(n => n + 1)
  }
  const setView = (pane: number, patch: Partial<View>) => update(s => ({ views: { ...s.views, [viewKey(s, pane)]: { ...viewOf(s, pane), ...patch } } }))
  const recordsOf = (S: State, pane: number): DataRecord[] => {
    const p = derive(S).panes[pane]
    if (!p.data) return []
    const v = viewOf(S, pane)
    return stores[p.data].find(v.filter, sortSpec(datas[p.data], v.sort))
  }
  const say = (text: string, kind: Message['kind'] = 'ok') => update({ message: { text, kind } })

  // periodic reloads for panes that ask for them
  const S0 = ref.current
  useEffect(() => {
    const timers = screens[S0.screenIndex].panes.filter(p => p.refresh && p.data).map(p => setInterval(() => { stores[p.data as string].load(); render(n => n + 1) }, (p.refresh as number) * 1000))
    return () => timers.forEach(clearInterval)
  }, [S0.screenIndex])

  // ── actions ────────────────────────────────────────────

  const move = (delta: number | 'top' | 'bottom') => {
    const S = ref.current
    const { targetPane } = derive(S)
    if (targetPane < 0) return
    const n = recordsOf(S, targetPane).length
    const cur = viewOf(S, targetPane).cursor
    const next = delta === 'top' ? 0 : delta === 'bottom' ? n - 1 : cur + delta
    setView(targetPane, { cursor: Math.max(0, Math.min(n - 1, next)) })
  }

  const openForm = (record: DataRecord | null) => {
    const S = ref.current
    const { panes, targetPane } = derive(S)
    if (targetPane < 0) return
    const dataName = panes[targetPane].data as string
    const formPane = panes.findIndex(p => p.widget === 'form' && p.data === dataName)
    if (formPane < 0) { say(`this screen has no form for ${dataName}`, 'error'); return }
    const key = datas[dataName].id === 'auto' ? 'id' : datas[dataName].id
    update({ mode: { kind: 'form', formPane, dataPane: targetPane, recordId: record ? record[key] : null, edit: makeEdit(datas[dataName], record) }, focus: formPane })
  }

  const act = (action: string) => {
    const S = ref.current
    const { panes, order, targetPane } = derive(S)
    const current = targetPane >= 0 ? recordsOf(S, targetPane)[viewOf(S, targetPane).cursor] : undefined
    switch (action) {
      case 'quit': exit(); return
      case 'help': update({ mode: { kind: 'help' } }); return
      case 'up': move(-1); return
      case 'down': move(1); return
      case 'pageup': move(-Math.max(1, H - 8)); return
      case 'pagedown': move(Math.max(1, H - 8)); return
      case 'top': move('top'); return
      case 'bottom': move('bottom'); return
      case 'next_pane': update({ focus: order[(order.indexOf(S.focus) + 1) % order.length] }); return
      case 'prev_pane': update({ focus: order[(order.indexOf(S.focus) - 1 + order.length) % order.length] }); return
      case 'next_screen': update({ screenIndex: (S.screenIndex + 1) % screens.length, focus: 0 }); return
      case 'prev_screen': update({ screenIndex: (S.screenIndex - 1 + screens.length) % screens.length, focus: 0 }); return
      case 'new': openForm(null); return
      case 'select':
      case 'edit':
        if (!current) { say('nothing is selected', 'error'); return }
        openForm(current)
        return
      case 'delete':
        if (!current) { say('nothing is selected', 'error'); return }
        update({ mode: { kind: 'confirm', pane: targetPane, record: current } })
        return
      case 'search':
        if (targetPane >= 0) update({ mode: { kind: 'search', pane: targetPane } })
        return
      case 'sort': {
        if (targetPane < 0) return
        const def = datas[panes[targetPane].data as string]
        const next = (viewOf(S, targetPane).sort + 1) % sortCount(def)
        setView(targetPane, { sort: next, cursor: 0 })
        const spec = sortSpec(def, next)
        say(spec ? `sorted by ${spec.replace(/^-/, '')} ${spec.startsWith('-') ? 'descending' : 'ascending'}` : 'sorted the default way')
        return
      }
      default:
        return
    }
  }

  const save = (m: Extract<Mode, { kind: 'form' }>) => {
    const S = ref.current
    const def = datas[derive(S).panes[m.dataPane].data as string]
    const store = stores[def.name]
    const record: DataRecord = {}
    const errors: string[] = []
    for (const f of def.fields) {
      const parsed = parseInput(f, m.edit.values[f.name] ?? '')
      if ('error' in parsed) errors.push(parsed.error)
      else if (parsed.value !== undefined) record[f.name] = parsed.value
    }
    const result = errors.length ? { problems: errors } : m.recordId === null ? store.add(record) : store.update(m.recordId, record)
    if ('problems' in result) { update({ mode: { ...m, edit: { ...m.edit, errors: result.problems } } }); return }
    const key = def.id === 'auto' ? 'id' : def.id
    const v = viewOf(S, m.dataPane)
    const index = store.find(v.filter, sortSpec(def, v.sort)).findIndex(r => r[key] === result.record[key])
    setView(m.dataPane, { cursor: Math.max(0, index) })
    update({ mode: { kind: 'browse' }, focus: m.dataPane })
    say(m.recordId === null ? 'added' : 'saved')
  }

  // ── keys ───────────────────────────────────────────────

  useInput((rawInput, rawKey) => {
    for (const piece of splitInput(rawInput, rawKey)) handle(piece.input, piece.key)
  })

  const handle = (input: string, key: Key) => {
    const S = ref.current
    const mode = S.mode
    const { panes, binds } = derive(S)
    const name = keyName(input, key)
    if (S.message) update({ message: null })

    if (mode.kind === 'help') { update({ mode: { kind: 'browse' } }); return }

    if (mode.kind === 'confirm') {
      if (name === 'y') {
        const def = datas[panes[mode.pane].data as string]
        stores[def.name].remove(mode.record[def.id === 'auto' ? 'id' : def.id])
        setView(mode.pane, { cursor: Math.max(0, Math.min(viewOf(S, mode.pane).cursor, recordsOf(ref.current, mode.pane).length - 1)) })
        say('deleted')
      }
      update({ mode: { kind: 'browse' } })
      return
    }

    if (mode.kind === 'search') {
      const filter = viewOf(S, mode.pane).filter
      if (name === 'enter') { update({ mode: { kind: 'browse' } }); return }
      if (name === 'esc') { setView(mode.pane, { filter: '', cursor: 0 }); update({ mode: { kind: 'browse' } }); return }
      if (name === 'backspace') { setView(mode.pane, { filter: filter.slice(0, -1), cursor: 0 }); return }
      if (input && !key.ctrl && !key.meta) setView(mode.pane, { filter: filter + input, cursor: 0 })
      return
    }

    if (mode.kind === 'form') {
      const edit = mode.edit
      const f = edit.fields[edit.active]
      const set = (patch: Partial<FormEdit>) => update({ mode: { ...mode, edit: { ...edit, ...patch } } })
      const setValue = (v: string) => set({ values: { ...edit.values, [f.name]: v }, errors: [] })
      const go = (delta: number) => set({ active: (edit.active + delta + edit.fields.length) % edit.fields.length })
      if (name === 'esc') { update({ mode: { kind: 'browse' }, focus: mode.dataPane }); return }
      if (name === 'ctrl+s') { save(mode); return }
      if (name === 'tab' || name === 'down') { go(1); return }
      if (name === 'shift+tab' || name === 'up') { go(-1); return }
      if (name === 'enter') { if (edit.active === edit.fields.length - 1) save(mode); else go(1); return }
      if (f.type === 'bool') {
        if (name === 'space' || name === 'left' || name === 'right') setValue(edit.values[f.name] === 'yes' ? 'no' : 'yes')
        else if (name === 'y') setValue('yes')
        else if (name === 'n') setValue('no')
        return
      }
      if (f.type === 'choice') {
        const choices = f.choices ?? []
        const at = choices.indexOf(edit.values[f.name])
        if (name === 'space' || name === 'right') setValue(choices[(at + 1) % choices.length] ?? '')
        else if (name === 'left') setValue(choices[(at - 1 + choices.length) % choices.length] ?? '')
        return
      }
      if (name === 'backspace') { setValue((edit.values[f.name] ?? '').slice(0, -1)); return }
      if (name === 'ctrl+u') { setValue(''); return }
      if (input && !key.ctrl && !key.meta) setValue((edit.values[f.name] ?? '') + input.replace(/[\u0000-\u001f]/g, ''))
      return
    }

    const action = binds.get(name)
    if (action) act(action)
  }

  // ── drawing ────────────────────────────────────────────
  const S = ref.current
  const { screen, panes, binds } = derive(S)
  const { screenIndex, focus, mode, message } = S
  const view = (pane: number): View => viewOf(S, pane)
  const recordsFor = (pane: number): DataRecord[] => recordsOf(S, pane)

  const ui: Ui = useMemo(() => {
    const ascii = project.unicode === 'ascii'
    return {
      text: (role: Role) => textProps(resolveRole(theme, role, themeOptions)),
      border: borderStyle(theme, project.unicode),
      borderColor: (focused: boolean) => (colorEnabled(themeOptions) ? resolveRole(theme, focused ? 'focus' : 'border', themeOptions).color : undefined),
      marker: ascii ? '> ' : '▸ ',
      ascii,
    }
  }, [])

  const tooSmall = project.minSize && (W < project.minSize.width || H < project.minSize.height)
  if (tooSmall && project.minSize) {
    return <Text>{`Terminal too small: ${project.minSize.width}x${project.minSize.height} needed, this is ${W}x${H}. Enlarge it, or press ctrl+c to quit.`}</Text>
  }

  const area = { x: 0, y: 0, width: W, height: Math.max(3, H - (screen.description ? 3 : 2)) }
  const rects = arrange(screen.layout, area, panes.length, screen.size, focus)
  const hint = (action: string, text: string) => { const k = keyFor(binds, action); return k ? `${k} ${text}` : null }

  const renderPane = (p: PaneDef, i: number) => {
    const rect = rects[i]
    if (!rect) return null
    const focused = focus === i
    const def = p.data ? datas[p.data] : null
    const innerW = rect.width - 2
    const innerH = rect.height - 3
    if (p.widget === 'status') {
      const lines = p.data && def ? [`${stores[def.name].all().length} ${def.name}`] : [screen.title]
      return <PaneFrame key={i} title="status" width={rect.width} height={rect.height} focused={focused}><TextBody value={lines.join('\n')} width={rect.width} height={innerH} /></PaneFrame>
    }
    if (!def) return null
    if (isDataPane(p)) {
      const records = recordsFor(i)
      const v = view(i)
      const spec = sortSpec(def, v.sort)
      const title = `${def.name} (${records.length})${v.filter ? ` · filter "${v.filter}"` : ''}${spec ? ` · ${spec.replace(/^-/, '')} ${spec.startsWith('-') ? '↓' : '↑'}` : ''}`
      const Rows = p.widget === 'table' ? TableRows : ListRows
      return (
        <PaneFrame key={i} title={title} width={rect.width} height={rect.height} focused={focused}>
          <Rows fields={fieldsOf(def, p.columns)} records={records} cursor={Math.min(v.cursor, Math.max(0, records.length - 1))} width={innerW} height={innerH} active={focused} />
        </PaneFrame>
      )
    }
    const source = panes.findIndex(q => isDataPane(q) && q.data === p.data)
    const selected = source >= 0 ? recordsFor(source)[Math.min(view(source).cursor, Math.max(0, recordsFor(source).length - 1))] : undefined
    if (p.widget === 'form') {
      const editing = mode.kind === 'form' && mode.formPane === i ? mode.edit : null
      const formHint = editing ? 'tab next · enter next/save · ctrl+s save · esc cancel' : [hint('new', 'new'), hint('edit', 'edit')].filter(Boolean).join(' · ')
      return (
        <PaneFrame key={i} title={editing ? `${def.name} · ${editing.isNew ? 'new' : 'edit'}` : `${def.name} · details`} width={rect.width} height={rect.height} focused={focused}>
          <FormBody fields={def.fields} record={selected ?? null} edit={editing} width={innerW} height={innerH} hint={formHint} />
        </PaneFrame>
      )
    }
    const field = def.fields.find(f => f.name === p.bind)
    return (
      <PaneFrame key={i} title={p.bind ?? def.name} width={rect.width} height={rect.height} focused={focused}>
        <TextBody value={selected && field ? show(field, selected[field.name]) : ''} width={innerW} height={innerH} />
      </PaneFrame>
    )
  }

  let body: React.ReactNode
  if (mode.kind === 'help') {
    const grouped = new Map<string, string[]>()
    for (const [k, a] of binds) grouped.set(a, [...(grouped.get(a) ?? []), k])
    const entries = [...grouped].map(([a, ks]) => `${a.padEnd(11)} ${ks.join(' ')}`)
    // as many columns as it takes for the list to fit the screen
    const room = Math.max(1, area.height - 4)
    const cols = Math.max(1, Math.min(Math.ceil(entries.length / room), Math.floor((W - 2) / 22) || 1))
    const per = Math.ceil(entries.length / cols)
    const shown = entries.slice(0, per * cols)
    const colWidth = Math.floor((W - 2) / cols)
    body = (
      <Box flexDirection="column" width={W} height={area.height} borderStyle={ui.border} borderColor={ui.borderColor(true)} overflow="hidden">
        <Text {...ui.text('primary')}>{fit('Keys', W - 2)}</Text>
        <Box flexDirection="row">
          {Array.from({ length: cols }, (_, c) => (
            <Box key={c} flexDirection="column" width={colWidth}>
              {shown.slice(c * per, (c + 1) * per).slice(0, room).map((line, i) => <Text key={i} wrap="truncate">{fit(line, colWidth)}</Text>)}
            </Box>
          ))}
        </Box>
        <Text {...ui.text('muted')}>{fit('press any key to go back', W - 2)}</Text>
      </Box>
    )
  } else {
    const row = screen.layout === 'rows' || screen.layout === 'stack'
    body = <Box flexDirection={row ? 'column' : 'row'} width={W} height={area.height}>{panes.map(renderPane)}</Box>
  }

  let status: React.ReactNode
  if (mode.kind === 'search') status = <Text wrap="truncate">{fit(`/ ${view(mode.pane).filter}▏  (enter keeps the filter, esc clears it)`, W)}</Text>
  else if (mode.kind === 'confirm') status = <Text {...ui.text('warning')} wrap="truncate">{fit(`Delete this ${datas[panes[mode.pane].data as string].name} record? y to confirm, any other key cancels`, W)}</Text>
  else if (message) status = <Text {...ui.text(message.kind === 'error' ? 'error' : 'success')} wrap="truncate">{fit(message.text, W)}</Text>
  else if (mode.kind === 'form') status = <Text {...ui.text('muted')} wrap="truncate">{fit('editing · tab next field · ctrl+s save · esc cancel', W)}</Text>
  else {
    const hints = [hint('new', 'new'), hint('edit', 'edit'), hint('delete', 'delete'), hint('search', 'search'), hint('sort', 'sort'), hint('help', 'help'), hint('quit', 'quit')].filter(Boolean)
    status = <Text {...ui.text('muted')} wrap="truncate">{fit(screen.footerHint ?? hints.join('  '), W)}</Text>
  }

  return (
    <UiContext.Provider value={ui}>
      <Box flexDirection="column" width={W} height={H}>
        <Text {...ui.text('primary')} wrap="truncate">{fit(screens.length > 1 ? `${screen.title}  (${screenIndex + 1}/${screens.length})` : screen.title, W)}</Text>
        {screen.description ? <Text {...ui.text('muted')} wrap="truncate">{fit(screen.description, W)}</Text> : null}
        {body}
        {status}
      </Box>
    </UiContext.Provider>
  )
}
