// Laravel-style validation: 'required|string|max:255', arrays, wildcards, unique/exists.
import type { Knex } from 'knex'
import { isIP } from 'node:net'
import { ValidationException } from './errors'
import { slugToConn } from './support'

type Rules = Record<string, string | string[]>
type Messages = Record<string, string>
interface Ctx { data: Record<string, any>; db?: Knex; slug?: string; files?: Record<string, any> }

const attr = (k: string) => k.replace(/\.\*/g, '').replace(/_/g, ' ').replace(/\./g, ' ')
const isEmpty = (v: any) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)
const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o)

function expand(rules: Rules, data: any): Rules {
  const out: Rules = {}
  for (const [key, r] of Object.entries(rules)) {
    if (!key.includes('*')) { out[key] = r; continue }
    const walk = (prefix: string, rest: string[], cur: any) => {
      if (!rest.length) { out[prefix] = r; return }
      const [head, ...tail] = rest
      if (head === '*') {
        if (Array.isArray(cur)) cur.forEach((item, i) => walk(prefix ? `${prefix}.${i}` : String(i), tail, item))
      } else walk(prefix ? `${prefix}.${head}` : head, tail, cur?.[head])
    }
    walk('', key.split('.'), data)
  }
  return out
}

const MSG: Record<string, string> = {
  required: 'The :attribute field is required.',
  present: 'The :attribute field must be present.',
  prohibited: 'The :attribute field is prohibited.',
  string: 'The :attribute field must be a string.',
  integer: 'The :attribute field must be an integer.',
  numeric: 'The :attribute field must be a number.',
  boolean: 'The :attribute field must be true or false.',
  email: 'The :attribute field must be a valid email address.',
  url: 'The :attribute field must be a valid URL.',
  array: 'The :attribute field must be an array.',
  date: 'The :attribute field must be a valid date.',
  date_format: 'The :attribute field must match the format :format.',
  after: 'The :attribute field must be a date after :date.',
  after_or_equal: 'The :attribute field must be a date after or equal to :date.',
  before: 'The :attribute field must be a date before :date.',
  before_or_equal: 'The :attribute field must be a date before or equal to :date.',
  json: 'The :attribute field must be a valid JSON string.',
  uuid: 'The :attribute field must be a valid UUID.',
  alpha: 'The :attribute field must only contain letters.',
  alpha_num: 'The :attribute field must only contain letters and numbers.',
  alpha_dash: 'The :attribute field must only contain letters, numbers, dashes, and underscores.',
  in: 'The selected :attribute is invalid.',
  not_in: 'The selected :attribute is invalid.',
  exists: 'The selected :attribute is invalid.',
  unique: 'The :attribute has already been taken.',
  regex: 'The :attribute field format is invalid.',
  confirmed: 'The :attribute field confirmation does not match.',
  same: 'The :attribute field and :other must match.',
  different: 'The :attribute field and :other must be different.',
  accepted: 'The :attribute field must be accepted.',
  declined: 'The :attribute field must be declined.',
  filled: 'The :attribute field must have a value.',
  digits: 'The :attribute field must be :digits digits.',
  digits_between: 'The :attribute field must be between :min and :max digits.',
  ip: 'The :attribute field must be a valid IP address.',
  ipv4: 'The :attribute field must be a valid IPv4 address.',
  ipv6: 'The :attribute field must be a valid IPv6 address.',
  distinct: 'The :attribute field has a duplicate value.',
  lowercase: 'The :attribute field must be lowercase.',
  uppercase: 'The :attribute field must be uppercase.',
  starts_with: 'The :attribute field must start with one of the following: :values.',
  ends_with: 'The :attribute field must end with one of the following: :values.',
  doesnt_start_with: 'The :attribute field must not start with one of the following: :values.',
  doesnt_end_with: 'The :attribute field must not end with one of the following: :values.',
  not_regex: 'The :attribute field format is invalid.',
  decimal: 'The :attribute field must have the specified number of decimal places.',
  file: 'The :attribute field must be a file.',
  image: 'The :attribute field must be an image.',
  mimes: 'The :attribute field must be a file of type: :values.',
}

function sizeOf(v: any, numeric: boolean): number {
  if (typeof v === 'number') return v
  if (numeric && v !== '' && !isNaN(Number(v))) return Number(v)
  if (Array.isArray(v)) return v.length
  if (v && typeof v === 'object' && 'size' in v) return Math.round(v.size / 1024)
  return String(v ?? '').length
}

function sizeMsg(rule: string, v: any, numeric: boolean, key: string, p: string[]): string {
  const kind = Array.isArray(v) ? 'array' : (typeof v === 'number' || numeric) ? 'numeric' : (v && typeof v === 'object' && 'size' in v) ? 'file' : 'string'
  const a = attr(key)
  const unit = { numeric: '', string: ' characters', array: ' items', file: ' kilobytes' }[kind]
  if (rule === 'min')  return `The ${a} field must be at least ${p[0]}${unit}.`
  if (rule === 'max')  return `The ${a} field must not be greater than ${p[0]}${unit}.`
  if (rule === 'size') return `The ${a} field must be ${p[0]}${unit}.`
  if (rule === 'between') return `The ${a} field must be between ${p[0]} and ${p[1]}${unit}.`
  return ''
}

function dateFormatTimestamp(value: string, format: string): number | undefined {
  const tokens: Record<string, [string, string]> = {
    Y: ['\\d{4}', 'year'], y: ['\\d{2}', 'year2'],
    m: ['\\d{2}', 'month'], n: ['[1-9]\\d?', 'month'],
    d: ['\\d{2}', 'day'], j: ['[1-9]\\d?', 'day'],
    H: ['\\d{2}', 'hour'], G: ['(?:[0-9]|1\\d|2[0-3])', 'hour'],
    i: ['\\d{2}', 'minute'], s: ['\\d{2}', 'second'],
  }
  const escaped = (char: string) => char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const fields: string[] = []
  let pattern = '^'
  for (let index = 0; index < format.length; index++) {
    const char = format[index]
    if (char === '\\') {
      if (++index >= format.length) return undefined
      pattern += escaped(format[index])
    } else if (tokens[char]) {
      pattern += `(${tokens[char][0]})`
      fields.push(tokens[char][1])
    } else {
      pattern += escaped(char)
    }
  }
  const match = new RegExp(`${pattern}$`).exec(value)
  if (!match) return undefined
  const parts: Record<string, number> = { year: 2000, month: 1, day: 1, hour: 0, minute: 0, second: 0 }
  fields.forEach((field, index) => {
    const raw = Number(match[index + 1])
    parts[field] = field === 'year2' ? (raw <= 69 ? 2000 + raw : 1900 + raw) : raw
    if (field === 'year2') parts.year = parts[field]
  })
  if (!fields.includes('year') && !fields.includes('year2')) return undefined
  const date = new Date(0)
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day)
  date.setUTCHours(parts.hour, parts.minute, parts.second, 0)
  if (date.getUTCFullYear() !== parts.year || date.getUTCMonth() !== parts.month - 1
      || date.getUTCDate() !== parts.day || parts.hour > 23 || parts.minute > 59 || parts.second > 59)
    return undefined
  return date.getTime()
}

function comparisonTimestamp(value: any): number | undefined {
  const text = String(value ?? '')
  const datePart = /^(\d{4}-\d{2}-\d{2})(?:[T ].*)?$/.exec(text)
  if (datePart && dateFormatTimestamp(datePart[1], 'Y-m-d') === undefined) return undefined
  const timestamp = Date.parse(text)
  return Number.isNaN(timestamp) ? undefined : timestamp
}

async function check(rule: string, p: string[], v: any, key: string, ctx: Ctx, numeric: boolean): Promise<string | null> {
  const fail = () => (MSG[rule] ?? `The :attribute field is invalid.`).replace(':attribute', attr(key))
  switch (rule) {
    case 'string':  return typeof v === 'string' ? null : fail()
    case 'integer': return (typeof v === 'number' ? Number.isInteger(v) : /^-?\d+$/.test(String(v))) ? null : fail()
    case 'numeric': return v !== '' && v !== null && !isNaN(Number(v)) && typeof v !== 'boolean' ? null : fail()
    case 'boolean': return [true, false, 1, 0, '1', '0', 'true', 'false'].includes(v) ? null : fail()
    case 'accepted': return ['yes', 'on', 1, '1', true, 'true'].includes(v) ? null : fail()
    case 'declined': return ['no', 'off', 0, '0', false, 'false'].includes(v) ? null : fail()
    case 'email':   return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v)) ? null : fail()
    case 'url':     try { new URL(String(v)); return null } catch { return fail() }
    case 'array':   return Array.isArray(v) || (!!v && typeof v === 'object' && !ArrayBuffer.isView(v)) ? null : fail()
    case 'date':    return !isNaN(Date.parse(String(v))) ? null : fail()
    case 'date_format':
      return p.length === 1 && dateFormatTimestamp(String(v), p[0]) !== undefined
        ? null
        : fail().replace(':format', p[0] ?? '')
    case 'json':    try { JSON.parse(String(v)); return null } catch { return fail() }
    case 'uuid':    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v)) ? null : fail()
    case 'alpha':   return /^[A-Za-z]+$/.test(String(v)) ? null : fail()
    case 'alpha_num': return /^[A-Za-z0-9]+$/.test(String(v)) ? null : fail()
    case 'alpha_dash': return /^[A-Za-z0-9_-]+$/.test(String(v)) ? null : fail()
    case 'ip':      return isIP(String(v)) ? null : fail()
    case 'ipv4':    return isIP(String(v)) === 4 ? null : fail()
    case 'ipv6':    return isIP(String(v)) === 6 ? null : fail()
    case 'lowercase': return String(v) === String(v).toLowerCase() ? null : fail()
    case 'uppercase': return String(v) === String(v).toUpperCase() ? null : fail()
    case 'starts_with': return p.some(prefix => String(v).startsWith(prefix)) ? null : fail().replace(':values', p.join(', '))
    case 'ends_with': return p.some(suffix => String(v).endsWith(suffix)) ? null : fail().replace(':values', p.join(', '))
    case 'doesnt_start_with': return p.some(prefix => String(v).startsWith(prefix)) ? fail().replace(':values', p.join(', ')) : null
    case 'doesnt_end_with': return p.some(suffix => String(v).endsWith(suffix)) ? fail().replace(':values', p.join(', ')) : null
    case 'decimal': {
      if (isNaN(Number(v))) return fail()
      const places = String(v).split('.')[1]?.length ?? 0
      return places >= Number(p[0] ?? 0) && (p[1] === undefined || places <= Number(p[1])) ? null : fail()
    }
    case 'digits':  return new RegExp(`^\\d{${p[0]}}$`).test(String(v)) ? null : fail().replace(':digits', p[0])
    case 'digits_between': {
      const [min, max] = p.map(Number)
      const digits = String(v)
      return p.length === 2 && /^\d+$/.test(digits) && digits.length >= min && digits.length <= max
        ? null
        : fail().replace(':min', p[0] ?? '').replace(':max', p[1] ?? '')
    }
    case 'min':     return sizeOf(v, numeric) >= Number(p[0]) ? null : sizeMsg('min', v, numeric, key, p)
    case 'max':     return sizeOf(v, numeric) <= Number(p[0]) ? null : sizeMsg('max', v, numeric, key, p)
    case 'size':    return sizeOf(v, numeric) === Number(p[0]) ? null : sizeMsg('size', v, numeric, key, p)
    case 'between': { const n = sizeOf(v, numeric); return n >= Number(p[0]) && n <= Number(p[1]) ? null : sizeMsg('between', v, numeric, key, p) }
    case 'gt': case 'gte': case 'lt': case 'lte': {
      const other = isNaN(Number(p[0])) ? Number(getPath(ctx.data, p[0])) : Number(p[0]); const n = Number(v)
      const ok = rule === 'gt' ? n > other : rule === 'gte' ? n >= other : rule === 'lt' ? n < other : n <= other
      return ok ? null : `The ${attr(key)} field must be ${{ gt: 'greater than', gte: 'greater than or equal to', lt: 'less than', lte: 'less than or equal to' }[rule]} ${p[0]}.`
    }
    case 'after': case 'after_or_equal': case 'before': case 'before_or_equal': {
      const current = comparisonTimestamp(v)
      const parameter = p[0] ?? ''
      const referenceValue = parameter ? getPath(ctx.data, parameter) : undefined
      const reference = comparisonTimestamp(referenceValue === undefined ? parameter : referenceValue)
      const ok = current !== undefined && reference !== undefined
        && (rule === 'after' ? current > reference
          : rule === 'after_or_equal' ? current >= reference
            : rule === 'before' ? current < reference
              : current <= reference)
      const message = fail().replace(':date', parameter)
      return ok ? null : message
    }
    case 'in':      return p.includes(String(v)) ? null : fail()
    case 'not_in':  return !p.includes(String(v)) ? null : fail()
    case 'regex':   { const m = p.join(',').match(/^\/(.*)\/([a-z]*)$/s); return m && new RegExp(m[1], m[2]).test(String(v)) ? null : fail() }
    case 'not_regex': { const m = p.join(',').match(/^\/(.*)\/([a-z]*)$/s); return !m ? fail() : new RegExp(m[1], m[2]).test(String(v)) ? fail() : null }
    case 'distinct': {
      const parts = key.split('.')
      const index = parts.reduce((last, part, i) => /^\d+$/.test(part) ? i : last, -1)
      if (index === -1) return null
      const siblings = getPath(ctx.data, parts.slice(0, index).join('.'))
      if (!Array.isArray(siblings)) return null
      const field = parts.slice(index + 1).join('.')
      const values = siblings.map(item => getPath(item, field))
      const current = getPath(ctx.data, key)
      const canonical = (value: any) => p[0] === 'ignore_case' && typeof value === 'string' ? value.toLowerCase() : value
      const equal = (value: any) => p.includes('strict')
        ? canonical(value) === canonical(current)
        : canonical(value) == canonical(current)
      return values.filter(equal).length > 1 ? fail() : null
    }
    case 'confirmed': return v === ctx.data[`${key}_confirmation`] ? null : fail()
    case 'same':    return v === getPath(ctx.data, p[0]) ? null : fail().replace(':other', p[0])
    case 'different': return v !== getPath(ctx.data, p[0]) ? null : fail().replace(':other', p[0])
    case 'file':    return v && typeof v === 'object' && 'size' in v ? null : fail()
    case 'image':   return v && typeof v === 'object' && String(v.mimetype ?? '').startsWith('image/') ? null : fail()
    case 'mimes': case 'mimetypes': {
      const ext = String(v?.originalname ?? '').split('.').pop()?.toLowerCase()
      return v && (p.includes(String(ext)) || p.includes(String(v.mimetype))) ? null : fail().replace(':values', p.join(', '))
    }
    case 'unique': {
      if (!ctx.db) return null
      const [table, col = key.split('.').pop()!, ignore, idCol = 'id'] = p
      const t = await resolveTable(ctx, table)
      const q = ctx.db(t).where(col, v)
      if (ignore && ignore !== 'NULL') q.whereNot(idCol, ignore)
      return (await q.first()) ? fail() : null
    }
    case 'exists': {
      if (!ctx.db) return null
      const [table, col = key.split('.').pop()!] = p
      const t = await resolveTable(ctx, table)
      return (await ctx.db(t).where(col, v).first()) ? null : fail()
    }
    default: return null
  }
}

async function resolveTable(ctx: Ctx, table: string): Promise<string> {
  const t = table.includes('\\') ? table.split('\\').pop()!.toLowerCase() + 's' : table
  if (await ctx.db!.schema.hasTable(t)) return t
  const prefixed = ctx.slug ? `${slugToConn(ctx.slug)}_${t}` : t
  return prefixed
}

export interface ValidateOptions { db?: Knex; slug?: string; messages?: Messages; files?: Record<string, any> }

/** Returns only the keys that have rules (like Laravel's validated()). Throws ValidationException (422). */
export async function validate(data: Record<string, any>, rules: Rules, opts: ValidateOptions = {}): Promise<Record<string, any>> {
  const ctx: Ctx = { data: { ...data, ...(opts.files ?? {}) }, db: opts.db, slug: opts.slug }
  const errors: Record<string, string[]> = {}
  const validated: Record<string, any> = {}

  for (const [key, spec] of Object.entries(expand(rules, ctx.data))) {
    const list = (Array.isArray(spec) ? spec : String(spec).split('|')).map(String).filter(Boolean)
    const parsed = list.map(r => { const i = r.indexOf(':'); return i === -1 ? { n: r, p: [] as string[] } : { n: r.slice(0, i), p: r.slice(i + 1).split(',') } })
    const names = parsed.map(r => r.n)
    const v = getPath(ctx.data, key)

    if (names.includes('sometimes') && v === undefined) continue
    const missing = isEmpty(v)
    const dependencyIs = (rule: typeof parsed[number]) => rule.p.slice(1).some(value => String(getPath(ctx.data, rule.p[0])) === value)
    const dependenciesPresent = (rule: typeof parsed[number]) => rule.p.map(field => !isEmpty(getPath(ctx.data, field)))
    const requiredIf = parsed.find(r => r.n === 'required_if')
    const requiredUnless = parsed.find(r => r.n === 'required_unless')
    const requiredWith = parsed.find(r => r.n === 'required_with')
    const requiredWithAll = parsed.find(r => r.n === 'required_with_all')
    const requiredWithout = parsed.find(r => r.n === 'required_without')
    const requiredWithoutAll = parsed.find(r => r.n === 'required_without_all')
    const acceptedIf = parsed.find(r => r.n === 'accepted_if' && dependencyIs(r))
    const withPresence = (rule?: typeof parsed[number]) => rule ? dependenciesPresent(rule).some(Boolean) : false
    const withoutPresence = (rule?: typeof parsed[number]) => rule ? dependenciesPresent(rule).some(value => !value) : false
    const mustHave = names.includes('required')
      || !!requiredIf && dependencyIs(requiredIf)
      || !!requiredUnless && !dependencyIs(requiredUnless)
      || withPresence(requiredWith)
      || !!requiredWithAll && dependenciesPresent(requiredWithAll).every(Boolean)
      || withoutPresence(requiredWithout)
      || !!requiredWithoutAll && dependenciesPresent(requiredWithoutAll).every(value => !value)
      || !!acceptedIf
    const prohibitedIf = parsed.find(r => r.n === 'prohibited_if' && dependencyIs(r))
    const prohibitedUnless = parsed.find(r => r.n === 'prohibited_unless' && !dependencyIs(r))
    if (names.includes('present') && v === undefined) {
      (errors[key] ??= []).push(opts.messages?.[`${key}.present`] ?? MSG.present.replace(':attribute', attr(key)))
      continue
    }
    if ((names.includes('prohibited') || prohibitedIf || prohibitedUnless) && !missing) {
      (errors[key] ??= []).push(opts.messages?.[`${key}.prohibited`] ?? MSG.prohibited.replace(':attribute', attr(key)))
      continue
    }
    if (missing) {
      if (mustHave) (errors[key] ??= []).push(opts.messages?.[`${key}.required`] ?? MSG.required.replace(':attribute', attr(key)))
      else if (names.includes('filled') && v !== undefined) (errors[key] ??= []).push(MSG.filled.replace(':attribute', attr(key)))
      continue
    }
    const numeric = names.includes('numeric') || names.includes('integer')
    for (const r of parsed) {
      if (['required', 'nullable', 'sometimes', 'bail', 'filled', 'present', 'required_if', 'required_unless', 'required_with', 'required_with_all', 'required_without', 'required_without_all', 'prohibited', 'prohibited_if', 'prohibited_unless'].includes(r.n)) continue
      const rule = r.n === 'accepted_if' ? { n: 'accepted', p: [] as string[] } : r
      if (r.n === 'accepted_if' && !acceptedIf) continue
      const m = await check(rule.n, rule.p, v, key, ctx, numeric)
      if (m) { (errors[key] ??= []).push(opts.messages?.[`${key}.${r.n}`] ?? m); if (names.includes('bail')) break }
    }
    if (!errors[key]) {
      const parts = key.split('.'); let cur = validated
      parts.forEach((pt, i) => { if (i === parts.length - 1) cur[pt] = v; else cur = (cur[pt] ??= /^\d+$/.test(parts[i + 1]) ? [] : {}) })
    }
  }
  if (Object.keys(errors).length) throw new ValidationException(errors)
  return validated
}
