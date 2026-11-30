// Generated support code: the widgets a screen is made of.
import React from 'react'
import { Box, Text } from 'ink'
import { label, show } from '../data.js'
import type { DataRecord, FieldDef } from '../data.js'
import { fit } from './layout.js'
import { useUi } from './ui.js'

export interface PaneFrameProps {
  title: string
  width: number
  height: number
  focused: boolean
  children: React.ReactNode
}

/** The border, the title and the room inside. */
export function PaneFrame({ title, width, height, focused, children }: PaneFrameProps) {
  const ui = useUi()
  return (
    <Box flexDirection="column" width={width} height={height} borderStyle={ui.border} borderColor={ui.borderColor(focused)} overflow="hidden">
      <Text {...ui.text(focused ? 'primary' : 'muted')} wrap="truncate">{fit(title, width - 2)}</Text>
      {children}
    </Box>
  )
}

// ── table and list ───────────────────────────────────────

export interface RowsProps {
  fields: FieldDef[]
  records: DataRecord[]
  cursor: number
  /** Width and height available inside the frame (the title line is already taken). */
  width: number
  height: number
  active: boolean
}

function columnWidths(fields: FieldDef[], records: DataRecord[], room: number): number[] {
  const widths = fields.map(f => f.display?.width ?? Math.min(30, Math.max(label(f).length, ...records.map(r => show(f, r[f.name]).length))))
  let total = widths.reduce((a, b) => a + b, 0) + (fields.length - 1) * 2
  while (total > room) {
    let widest = 0
    for (let i = 1; i < widths.length; i++) if (widths[i] > widths[widest]) widest = i
    if (widths[widest] <= 4) break
    widths[widest]--
    total--
  }
  return widths
}

function windowStart(count: number, cursor: number, rows: number): number {
  if (count <= rows) return 0
  return Math.max(0, Math.min(cursor - Math.floor(rows / 2), count - rows))
}

export function TableRows({ fields, records, cursor, width, height, active }: RowsProps) {
  const ui = useUi()
  const room = Math.max(1, width - 2)
  const rows = Math.max(0, height - 1)
  const widths = columnWidths(fields, records, room)
  const start = windowStart(records.length, cursor, rows)
  const visible = records.slice(start, start + rows)
  const line = (cells: string[]) => cells.map((c, i) => fit(c, widths[i])).join('  ')
  return (
    <Box flexDirection="column">
      <Text {...ui.text('secondary')} bold wrap="truncate">{fit('  ' + line(fields.map(label)), width)}</Text>
      {visible.map((record, i) => {
        const selected = start + i === cursor
        const text = fit((selected ? ui.marker : '  ') + line(fields.map(f => show(f, record[f.name]))), width)
        return <Text key={start + i} {...(selected ? ui.text(active ? 'selection' : 'muted') : {})} wrap="truncate">{text}</Text>
      })}
      {records.length === 0 ? <Text {...ui.text('muted')}>{fit('  nothing here yet', width)}</Text> : null}
    </Box>
  )
}

export function ListRows({ fields, records, cursor, width, height, active }: RowsProps) {
  const ui = useUi()
  const rows = Math.max(0, height)
  const start = windowStart(records.length, cursor, rows)
  return (
    <Box flexDirection="column">
      {records.slice(start, start + rows).map((record, i) => {
        const selected = start + i === cursor
        const text = fit((selected ? ui.marker : '  ') + fields.map(f => show(f, record[f.name])).filter(Boolean).join(' · '), width)
        return <Text key={start + i} {...(selected ? ui.text(active ? 'selection' : 'muted') : {})} wrap="truncate">{text}</Text>
      })}
      {records.length === 0 ? <Text {...ui.text('muted')}>{fit('  nothing here yet', width)}</Text> : null}
    </Box>
  )
}

// ── form ─────────────────────────────────────────────────

export interface FormEdit {
  fields: FieldDef[]
  values: Record<string, string>
  active: number
  errors: string[]
  isNew: boolean
}

export interface FormProps {
  fields: FieldDef[]
  /** The selected record, shown read-only while nothing is being edited. */
  record: DataRecord | null
  edit: FormEdit | null
  width: number
  height: number
  hint: string
}

export function FormBody({ fields, record, edit, width, height, hint }: FormProps) {
  const ui = useUi()
  const labelWidth = Math.min(16, Math.max(...fields.map(f => label(f).length)))
  const room = Math.max(1, width - 2)
  if (!edit) {
    return (
      <Box flexDirection="column">
        {record
          ? fields.map(f => (
              <Text key={f.name} wrap="truncate">
                <Text {...ui.text('muted')}>{fit(label(f), labelWidth)}  </Text>
                {fit(show(f, record[f.name]), Math.max(0, room - labelWidth - 2))}
              </Text>
            ))
          : <Text {...ui.text('muted')}>{fit('no record selected', room)}</Text>}
        <Text {...ui.text('muted')} wrap="truncate">{fit(hint, room)}</Text>
      </Box>
    )
  }
  return (
    <Box flexDirection="column">
      <Text {...ui.text('primary')} wrap="truncate">{fit(edit.isNew ? 'New record' : 'Edit record', room)}</Text>
      {edit.fields.map((f, i) => {
        const on = i === edit.active
        const raw = edit.values[f.name] ?? ''
        const shown = f.type === 'choice' ? `‹ ${raw || '-'} ›` : f.type === 'bool' ? (raw === 'yes' ? '[x] yes' : '[ ] no') : raw + (on ? '▏' : '')
        return (
          <Text key={f.name} wrap="truncate">
            <Text {...ui.text(on ? 'primary' : 'muted')}>{on ? '▸ ' : '  '}{fit(label(f) + (f.required ? '*' : ''), labelWidth)}  </Text>
            <Text {...(on ? { bold: true } : {})}>{fit(shown, Math.max(0, room - labelWidth - 4))}</Text>
          </Text>
        )
      })}
      {edit.errors.slice(0, Math.max(1, height - edit.fields.length - 4)).map((e, i) => <Text key={i} {...ui.text('error')} wrap="truncate">{fit('! ' + e, room)}</Text>)}
      <Text {...ui.text('muted')} wrap="truncate">{fit(hint, room)}</Text>
    </Box>
  )
}

// ── text ─────────────────────────────────────────────────

export function TextBody({ value, width, height }: { value: string; width: number; height: number }) {
  const ui = useUi()
  const room = Math.max(1, width - 2)
  const lines: string[] = []
  for (const paragraph of (value || '(empty)').split('\n')) {
    let rest = paragraph
    do { lines.push(rest.slice(0, room)); rest = rest.slice(room) } while (rest.length > 0)
  }
  return (
    <Box flexDirection="column">
      {lines.slice(0, Math.max(0, height)).map((l, i) => <Text key={i} {...(value ? {} : ui.text('muted'))} wrap="truncate">{l}</Text>)}
    </Box>
  )
}
