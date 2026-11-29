// ============================================================
// PLUFF PACKAGE DERIVER (Python): types v1.0
//
// `kind: types` on PyPI: TypedDict classes generated from the tatemono's own blocks, shipped with a py.typed
// marker. from: api (default) | database | both (database rows get a "Row" suffix when both are generated).
// Verified with mypy --strict: sample objects are checked against the declarations.
// ============================================================

import { filterDoc, hasBinary, HEADER, operations, sampleValue } from '../model.js'
import { columnKind, databaseDeclarations, requestDeclarations, schemaDeclarations } from '../typegen.js'
import { createEmitter, PY_TYPING_IMPORT, pyLiteral } from './pytypes.js'

const fail = message => { throw new Error(`[pkg:types:py] ${message}`) }

const jsonType = kind => (kind === 'integer' ? 'integer' : kind === 'number' ? 'number' : kind === 'boolean' ? 'boolean' : kind === 'json' ? undefined : 'string')

export function rowSchema(row) {
  const properties = {}
  if (!row.hasId) properties.id = { type: 'integer' }
  for (const [col, def] of Object.entries(row.columns ?? {})) {
    const t = jsonType(columnKind(def))
    properties[col] = t ? { type: def.nullable ? [t, 'null'] : t } : {}
  }
  if (row.timestamps) { properties.created_at = { type: ['string', 'null'] }; properties.updated_at = { type: ['string', 'null'] } }
  if (row.softDeletes) properties.deleted_at = { type: ['string', 'null'] }
  return { type: 'object', properties }
}

// Shared with the sdk deriver, which ships the same declarations in its own package.
export function buildPyTypeDeclarations({ doc, parsed, spec, from }) {
  const filtered = filterDoc(doc, spec.include, spec.exclude)
  const emitter = createEmitter()
  const samples = []
  const exported = []
  if (from === 'api' || from === 'both') {
    const models = schemaDeclarations(filtered)
    const ops = operations(filtered)
    const { declarations, names } = requestDeclarations(filtered, ops)
    if (models.length === 0 && declarations.length === 0) fail('The tatemono has no api, routes or auth blocks to take types from (from: api). Use from: database, or add an @arkzen:api block')
    for (const m of models) { emitter.declare(m.name, m.schema, { allRequired: true }); exported.push(m.name); samples.push({ type: m.name, value: sampleValue(m.schema, filtered) }) }
    for (const d of declarations) {
      emitter.declare(d.name, d.schema, { allRequired: d.kind === 'response' })
      exported.push(d.name)
      if (d.kind !== 'query' && !hasBinary(d.schema)) samples.push({ type: d.name, value: sampleValue(d.schema, filtered) })
    }
    return { emitter, exported, samples, filtered, ops, names }
  }
  return { emitter, exported, samples, filtered, ops: [], names: new Map() }
}

export function addRows({ emitter, exported, parsed, spec, from }) {
  if (!(from === 'database' || from === 'both')) return
  const rows = databaseDeclarations(parsed.databases, { include: spec.include, exclude: spec.exclude, suffix: from === 'both' ? 'Row' : '' })
  if (rows.length === 0) fail('No @arkzen:database table matches (from: database). Add a database block or check include / exclude')
  for (const r of rows) { emitter.declare(r.name, rowSchema(r), { allRequired: true }); exported.push(r.name) }
}

export function derivePyTypes({ doc, parsed, spec }) {
  const from = spec.from ?? 'api'
  if (!['api', 'database', 'both'].includes(from)) fail(`from must be one of: api, database, both (got ${JSON.stringify(from)})`)
  const built = buildPyTypeDeclarations({ doc, parsed, spec, from })
  addRows({ emitter: built.emitter, exported: built.exported, parsed, spec, from })
  const names = built.exported.filter(n => !n.startsWith('_'))

  const types = [`# ${HEADER}`, 'from __future__ import annotations', '', PY_TYPING_IMPORT, '', '', built.emitter.source(), ''].join('\n')
  const init = [`# ${HEADER}`, `from .types import (\n${names.map(n => `    ${n},`).join('\n')}\n)`, '', `__all__ = [\n${names.map(n => `    ${JSON.stringify(n)},`).join('\n')}\n]`, ''].join('\n')

  const samples = built.samples.filter(s => s.value !== null && s.value !== undefined)
  const sample = [
    `from __future__ import annotations`,
    `from __PACKAGE__ import (\n${names.map(n => `    ${n},`).join('\n')}\n)`,
    '',
    ...samples.map((s, i) => `sample${i}: ${s.type} = ${pyLiteral(s.value)}`),
    '',
    `print(${samples.length})`,
  ].join('\n')

  return {
    files: [{ rel: '__init__.py', raw: init }, { rel: 'types.py', raw: types }],
    dataFiles: [], tests: [], testFiles: [], typed: true,
    symbols: names, consumerInstall: ['mypy'],
    consumerChecks: [{ name: 'type check with mypy --strict (installed package)', file: 'check_types.py', data: {}, source: sample, mypy: true, run: true }],
    warnings: [], stats: { types: names.length }, description: 'Python TypedDict types generated from the tatemono database and api blocks',
  }
}
