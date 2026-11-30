// Generated support code: storage, search, sort and validation for the data blocks of your program.
// It depends on Node only.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export type FieldType = 'string' | 'text' | 'int' | 'float' | 'bool' | 'date' | 'choice' | 'tags'

export interface FieldDef {
  name: string
  type: FieldType
  required?: boolean
  default?: unknown
  choices?: string[] | null
  searchable?: boolean
  sortable?: boolean
  display?: { label?: string; width?: number; format?: string } | null
  validate?: { regex?: string; min?: number; max?: number; length?: number } | null
}

export interface DataDef {
  name: string
  storage: 'json' | 'jsonl'
  file: string
  location: 'xdg' | 'home' | 'cwd'
  fields: FieldDef[]
  /** "auto" numbers records itself; a field name makes that field the key. */
  id: string
  /** A field name, or -field for descending. */
  sort: string | null
  softDelete: boolean
  seed: Record<string, unknown>[]
}

export type DataRecord = Record<string, any>

/** Where the data files live. <BINARY>_DATA_DIR overrides it, which is also how tests stay out of your home folder. */
export function dataDir(binary: string, location: DataDef['location'], env: NodeJS.ProcessEnv = process.env): string {
  const override = env[`${binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_DATA_DIR`]
  if (override) return path.resolve(override)
  if (location === 'cwd') return process.cwd()
  if (location === 'home') return os.homedir()
  if (process.platform === 'win32') return path.join(env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'), binary)
  return path.join(env.XDG_DATA_HOME ?? path.join(os.homedir(), '.local', 'share'), binary)
}

// ── values ───────────────────────────────────────────────

const DATE = /^\d{4}-\d{2}-\d{2}$/

function empty(value: unknown): boolean {
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

/** Turns what a person typed into the value the field stores. Returns the value or an error message. */
export function parseInput(field: FieldDef, text: string): { value: unknown } | { error: string } {
  const t = text.trim()
  switch (field.type) {
    case 'int':
      if (t === '') return { value: undefined }
      return /^[+-]?\d+$/.test(t) ? { value: Number(t) } : { error: `${label(field)} must be a whole number` }
    case 'float':
      if (t === '') return { value: undefined }
      return Number.isFinite(Number(t)) ? { value: Number(t) } : { error: `${label(field)} must be a number` }
    case 'bool':
      if (/^(true|yes|y|1)$/i.test(t)) return { value: true }
      if (/^(false|no|n|0)$/i.test(t)) return { value: false }
      return { error: `${label(field)} must be yes or no` }
    case 'tags':
      return { value: t === '' ? [] : t.split(',').map(s => s.trim()).filter(Boolean) }
    default:
      return { value: t === '' ? undefined : text }
  }
}

export function label(field: FieldDef): string {
  return field.display?.label ?? field.name
}

/** How a value is shown in a table or a form. */
export function show(field: FieldDef, value: unknown): string {
  if (value === undefined || value === null) return ''
  if (field.type === 'bool') return value ? 'yes' : 'no'
  if (Array.isArray(value)) return value.join(', ')
  return String(value)
}

export function blank(def: DataDef): DataRecord {
  const record: DataRecord = {}
  for (const f of def.fields) {
    if (f.default !== undefined) record[f.name] = structuredClone(f.default)
    else if (f.type === 'bool') record[f.name] = false
    else if (f.type === 'tags') record[f.name] = []
  }
  return record
}

/** Returns a list of problems, empty when the record is acceptable. */
export function validate(def: DataDef, record: DataRecord): string[] {
  const problems: string[] = []
  for (const f of def.fields) {
    const value = record[f.name]
    if (empty(value)) {
      if (f.required) problems.push(`${label(f)} is required`)
      continue
    }
    const name = label(f)
    if (f.type === 'int' && !(typeof value === 'number' && Number.isInteger(value))) problems.push(`${name} must be a whole number`)
    if (f.type === 'float' && !(typeof value === 'number' && Number.isFinite(value))) problems.push(`${name} must be a number`)
    if (f.type === 'bool' && typeof value !== 'boolean') problems.push(`${name} must be yes or no`)
    if (f.type === 'date' && !(typeof value === 'string' && DATE.test(value) && !Number.isNaN(Date.parse(value)))) problems.push(`${name} must be a date like 2026-01-31`)
    if (f.type === 'tags' && !(Array.isArray(value) && value.every(v => typeof v === 'string'))) problems.push(`${name} must be a list of words`)
    if (f.type === 'choice' && f.choices && !f.choices.includes(String(value))) problems.push(`${name} must be one of: ${f.choices.join(', ')}`)
    const rules = f.validate
    if (rules) {
      const size = typeof value === 'string' || Array.isArray(value) ? value.length : undefined
      if (typeof value === 'string' && rules.regex !== undefined && !new RegExp(rules.regex).test(value)) problems.push(`${name} does not match ${rules.regex}`)
      if (typeof value === 'number') {
        if (rules.min !== undefined && value < rules.min) problems.push(`${name} must be at least ${rules.min}`)
        if (rules.max !== undefined && value > rules.max) problems.push(`${name} must be at most ${rules.max}`)
      } else if (size !== undefined) {
        if (rules.min !== undefined && size < rules.min) problems.push(`${name} must have at least ${rules.min} characters`)
        if (rules.max !== undefined && size > rules.max) problems.push(`${name} must have at most ${rules.max} characters`)
      }
      if (size !== undefined && rules.length !== undefined && size !== rules.length) problems.push(`${name} must have length ${rules.length}`)
    }
  }
  return problems
}

// ── search and sort ──────────────────────────────────────

/** Case-insensitive match over the searchable fields (every text field when none is marked). */
export function search(def: DataDef, records: DataRecord[], text: string): DataRecord[] {
  const needle = text.trim().toLowerCase()
  if (!needle) return records
  const marked = def.fields.filter(f => f.searchable)
  const fields = marked.length ? marked : def.fields.filter(f => f.type !== 'bool')
  return records.filter(r => fields.some(f => show(f, r[f.name]).toLowerCase().includes(needle)))
}

export function sortBy(def: DataDef, records: DataRecord[], spec: string | null): DataRecord[] {
  const key = spec ?? (def.id === 'auto' ? 'id' : def.id)
  const desc = key.startsWith('-')
  const name = desc ? key.slice(1) : key
  const field = def.fields.find(f => f.name === name)
  const compare = (a: DataRecord, b: DataRecord): number => {
    const x = a[name], y = b[name]
    if (empty(x) && empty(y)) return 0
    if (empty(x)) return 1
    if (empty(y)) return -1
    if (typeof x === 'number' && typeof y === 'number') return x - y
    if (typeof x === 'boolean' && typeof y === 'boolean') return Number(x) - Number(y)
    return show(field ?? ({ name, type: 'string' } as FieldDef), x).localeCompare(show(field ?? ({ name, type: 'string' } as FieldDef), y), undefined, { sensitivity: 'base', numeric: true })
  }
  return [...records].sort((a, b) => (desc ? -compare(a, b) : compare(a, b)))
}

// ── the store ────────────────────────────────────────────

export class Store {
  readonly def: DataDef
  readonly dir: string
  private records: DataRecord[] = []

  constructor(def: DataDef, dir: string) {
    this.def = def
    this.dir = dir
    this.load()
  }

  get path(): string {
    return path.join(this.dir, this.def.file)
  }

  private get key(): string {
    return this.def.id === 'auto' ? 'id' : this.def.id
  }

  /** Reads the file again. The first time, a missing file is created from the seed records. */
  load(): DataRecord[] {
    if (!fs.existsSync(this.path)) {
      this.records = []
      for (const seed of this.def.seed) this.records.push(this.withKey({ ...blank(this.def), ...seed }))
      if (this.def.seed.length > 0) this.save()
      return this.records
    }
    const text = fs.readFileSync(this.path, 'utf8')
    try {
      this.records = this.def.storage === 'jsonl'
        ? text.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line))
        : (text.trim() === '' ? [] : JSON.parse(text))
    } catch (error) {
      throw new Error(`cannot read ${this.path}: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (!Array.isArray(this.records)) throw new Error(`cannot read ${this.path}: expected a list of records`)
    return this.records
  }

  /** Writes the whole file, through a temporary file so an interruption cannot leave half a file. */
  save(): void {
    fs.mkdirSync(this.dir, { recursive: true })
    const body = this.def.storage === 'jsonl'
      ? this.records.map(r => JSON.stringify(r)).join('\n') + (this.records.length ? '\n' : '')
      : JSON.stringify(this.records, null, 2) + '\n'
    const temp = `${this.path}.${process.pid}.tmp`
    fs.writeFileSync(temp, body)
    fs.renameSync(temp, this.path)
  }

  /** Gives a record its id when ids are automatic, and puts its fields in the order they were declared. */
  private withKey(record: DataRecord): DataRecord {
    const id = this.def.id === 'auto'
      ? record.id ?? this.records.reduce((max, r) => (typeof r.id === 'number' && r.id > max ? r.id : max), 0) + 1
      : undefined
    const ordered: DataRecord = id === undefined ? {} : { id }
    for (const f of this.def.fields) if (f.name in record) ordered[f.name] = record[f.name]
    for (const k of Object.keys(record)) if (!(k in ordered)) ordered[k] = record[k]
    return ordered
  }

  /** Every record that is not deleted, in file order. */
  all(): DataRecord[] {
    return this.def.softDelete ? this.records.filter(r => !r.deleted) : [...this.records]
  }

  get(id: unknown): DataRecord | undefined {
    return this.all().find(r => r[this.key] === id)
  }

  /** Adds a record. Returns it, or the problems that stopped it. */
  add(given: DataRecord): { record: DataRecord } | { problems: string[] } {
    const input = { ...blank(this.def), ...given }
    const problems = validate(this.def, input)
    if (this.def.id !== 'auto' && !empty(input[this.def.id]) && this.get(input[this.def.id])) problems.push(`${this.def.id} "${input[this.def.id]}" is already used`)
    if (problems.length) return { problems }
    const record = this.withKey({ ...input })
    this.records.push(record)
    this.save()
    return { record }
  }

  update(id: unknown, input: DataRecord): { record: DataRecord } | { problems: string[] } {
    const index = this.records.findIndex(r => r[this.key] === id && !(this.def.softDelete && r.deleted))
    if (index < 0) return { problems: ['that record no longer exists'] }
    // what is checked is the record as it will be, not just the fields that changed
    const merged = this.withKey({ ...this.records[index], ...input })
    const problems = validate(this.def, merged)
    if (this.def.id !== 'auto' && merged[this.def.id] !== id && this.get(merged[this.def.id])) problems.push(`${this.def.id} "${merged[this.def.id]}" is already used`)
    if (problems.length) return { problems }
    const record = merged
    if (this.def.id === 'auto') record.id = this.records[index].id
    this.records[index] = record
    this.save()
    return { record }
  }

  remove(id: unknown): boolean {
    const index = this.records.findIndex(r => r[this.key] === id && !(this.def.softDelete && r.deleted))
    if (index < 0) return false
    if (this.def.softDelete) this.records[index] = { ...this.records[index], deleted: true }
    else this.records.splice(index, 1)
    this.save()
    return true
  }

  /** Records matching the text, in the given order; with none given, the data block's own sort. */
  find(text: string, sort?: string | null): DataRecord[] {
    return sortBy(this.def, search(this.def, this.all(), text), sort ?? this.def.sort)
  }
}
