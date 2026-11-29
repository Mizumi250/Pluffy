import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildOpenApiDoc } from '../../../export-openapi.js'
import { findPython, toolPython } from '../common/pytools.js'
import { buildPyPackage } from '../pypi/generator.js'
import { derivePyOpenApi } from './py/openapi.js'
import { createEmitter, pyLiteral, snake } from './py/pytypes.js'
import { deriveSdkPy } from './py/sdk.js'
import { derivePyTypes } from './py/types.js'
import { derivePyValidators } from './py/validators.js'

const ready = !!(findPython() && toolPython())
const slow = { skip: ready ? false : 'Python tools not installed (node mizumi.js deps install package)', timeout: 400000 }

const parsed = {
  meta: { name: 'notes', version: '1.2.0', description: 'Notes', auth: true },
  databases: [{ table: 'notes', timestamps: true, softDeletes: false, columns: {
    id: { type: 'integer', primary: true, autoIncrement: true },
    title: { type: 'string', length: 255, nullable: false },
    body: { type: 'text', nullable: true },
    pinned: { type: 'boolean', nullable: false, default: false },
  } }],
  apis: [{ model: 'Note', controller: 'NoteController', prefix: '/api/notes', middleware: ['auth'], endpoints: {
    index: { method: 'GET', route: '/', response: { type: 'paginated' } },
    store: { method: 'POST', route: '/', validation: { title: 'required|string|max:255', body: 'nullable|string', pinned: 'sometimes|boolean' }, response: { type: 'single' } },
    show: { method: 'GET', route: '/{id}', response: { type: 'single' } },
    update: { method: 'PUT', route: '/{id}', validation: { title: 'sometimes|string|max:255' }, response: { type: 'single' } },
    destroy: { method: 'DELETE', route: '/{id}', response: { type: 'message', value: 'deleted' } },
    upload: { method: 'POST', route: '/{id}/file', type: 'upload', validation: { file: 'required|file' }, response: { type: 'single' } },
  } }],
  customRoutes: [],
}
const doc = buildOpenApiDoc(parsed, { backend: 'laravel', tatName: 'notes' })
const project = { name: 'notes', version: '1.2.0', license: 'MIT', author: 'Ana' }

function build(kind, derived, id = 'notes-pkg') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-pyderive-test-'))
  const pkg = { id, project: { ...project, kind, targets: ['pypi'] }, targets: { pypi: { name: `demo-${id}` } }, sources: [], tests: [], readme: null }
  const report = buildPyPackage({ tatemono: { meta: parsed.meta }, pkg, outDir: path.join(dir, 'out'), derived })
  return { report, dir, out: path.join(dir, 'out') }
}
const done = r => fs.rmSync(r.dir, { recursive: true, force: true })
const status = (r, name) => r.report.steps.find(s => s.name === name)?.status
const detail = (r, name) => r.report.steps.find(s => s.name === name)?.detail
const file = (d, rel) => d.files.find(f => f.rel === rel)

// ── the emitter and helpers ──
test('snake and pyLiteral', () => {
  assert.equal(snake('NoteStore'), 'note_store')
  assert.equal(snake('noteIndex'), 'note_index')
  assert.equal(pyLiteral({ a: [1, null, true], b: 'x"y' }), '{"a": [1, None, True], "b": "x\\"y"}')
})

test('emitter: required and optional keys, nested objects, nullable and enum types', () => {
  const e = createEmitter()
  e.declare('Thing', { type: 'object', required: ['id'], properties: {
    id: { type: 'integer' },
    label: { type: ['string', 'null'] },
    kind: { type: 'string', enum: ['a', 'b'] },
    meta: { type: 'object', properties: { x: { type: 'number' } } },
    tags: { type: 'array', items: { type: 'string' } },
  } })
  const src = e.source()
  assert.match(src, /class ThingMeta\(TypedDict, total=False\):\n    x: float/)
  assert.match(src, /class _ThingRequired\(TypedDict\):\n    id: int/)
  assert.match(src, /class Thing\(_ThingRequired, total=False\):\n    label: Optional\[str\]\n    kind: Literal\["a", "b"\]\n    meta: ThingMeta\n    tags: List\[str\]/)
})

test('emitter: keys that are not Python identifiers use the functional syntax', () => {
  const e = createEmitter()
  e.declare('Odd', { type: 'object', properties: { 'a-b': { type: 'integer' }, class: { type: 'string' } } }, { allRequired: true })
  assert.match(e.source(), /Odd = TypedDict\("Odd", \{"a-b": int, "class": str\}\)/)
})

// ── generated sources, no toolchain needed ──
test('py types: models, requests and responses; rows get a Row suffix when both are generated', () => {
  const d = derivePyTypes({ doc, parsed, spec: { languages: ['ts', 'py'], from: 'both' } })
  const types = file(d, 'types.py').raw
  assert.match(types, /class Note\(TypedDict\):\n    id: int\n    title: str\n    body: Optional\[str\]\n    pinned: bool/)
  assert.match(types, /class NoteStoreRequest/)
  assert.match(types, /class NoteRow\(TypedDict\)/)
  assert.ok(d.symbols.includes('Note') && d.symbols.includes('NoteRow'))
  assert.throws(() => derivePyTypes({ doc, parsed, spec: { languages: ['py'], from: 'nope' } }), /from must be one of/)
})

test('py validators: rules and functions per endpoint', () => {
  const d = derivePyValidators({ doc, parsed, spec: { languages: ['py'] } })
  const rules = file(d, 'rules.py').raw
  assert.match(rules, /"NoteStore": \{"title": "required\|string\|max:255"/)
  assert.match(rules, /def validate_note_update\(data: Mapping\[str, Any\]/)
  assert.deepEqual(d.stats, { endpoints: 3 })
})

test('py sdk: options are checked', () => {
  const spec = { languages: ['py'] }
  assert.throws(() => deriveSdkPy({ doc, parsed, spec: { ...spec, style: 'weird' }, project, packageId: 'x' }), /style must be class or functions/)
  assert.throws(() => deriveSdkPy({ doc, parsed, spec: { ...spec, retries: -1 }, project, packageId: 'x' }), /retries/)
  assert.throws(() => deriveSdkPy({ doc, parsed, spec: { ...spec, include: ['ghosts'] }, project, packageId: 'x' }), /No api, routes or auth operations/)
  assert.equal(deriveSdkPy({ doc, parsed, spec, project, packageId: 'notes-sdk' }).stats.clientName, 'NotesClient')
})

// ── full runs from the installed wheel ──
test('py validators: all shared conformance vectors pass against the installed wheel', slow, () => {
  const r = build('validators', derivePyValidators({ doc, parsed, spec: { languages: ['py'], emit_vectors: true } }), 'notes-validators')
  try {
    assert.equal(r.report.verified, 'passed', JSON.stringify(r.report.steps, null, 1))
    assert.equal(detail(r, 'conformance vectors (installed package)'), '177 vectors')
    assert.equal(status(r, 'tests (unittest, against the installed wheel)'), 'passed')
  } finally { done(r) }
})

test('py validators verify has teeth: a broken rule fails the vectors', slow, () => {
  const d = derivePyValidators({ doc, parsed, spec: { languages: ['py'] } })
  const engine = file(d, 'engine.py')
  assert.ok(engine.raw.includes('return None if isinstance(v, str) else fail()'))
  engine.raw = engine.raw.replace('return None if isinstance(v, str) else fail()', 'return None')
  const r = build('validators', d, 'notes-validators')
  try {
    assert.equal(r.report.verified, 'failed')
    assert.match(detail(r, 'conformance vectors (installed package)'), /vectors failed/)
  } finally { done(r) }
})

test('py types: mypy --strict accepts sample objects built from the schemas', slow, () => {
  const r = build('types', derivePyTypes({ doc, parsed, spec: { languages: ['py'], from: 'both' } }), 'notes-types')
  try {
    assert.equal(r.report.verified, 'passed', JSON.stringify(r.report.steps, null, 1))
    assert.equal(detail(r, 'type check with mypy --strict (installed package)'), 'no type errors')
  } finally { done(r) }
})

test('py types verify has teeth: a sample that does not fit the declaration fails mypy', slow, () => {
  const d = derivePyTypes({ doc, parsed, spec: { languages: ['py'], from: 'api' } })
  const check = d.consumerChecks[0]
  check.source = check.source.replace('print(', 'bad: Note = {"id": "not a number", "title": 1}\nprint(')
  const r = build('types', d, 'notes-types')
  try {
    assert.equal(r.report.verified, 'failed')
    assert.match(detail(r, 'type check with mypy --strict (installed package)'), /error/)
  } finally { done(r) }
})

test('py openapi: the spec is package data, loads from the installed wheel, refs resolve', slow, () => {
  const r = build('openapi', derivePyOpenApi({ doc, spec: { server_url: 'https://api.example.com', include_docs_html: true, include: ['notes'] }, project, version: '1.2.0' }), 'notes-openapi')
  try {
    assert.equal(r.report.verified, 'passed', JSON.stringify(r.report.steps, null, 1))
    const spec = JSON.parse(fs.readFileSync(path.join(r.out, 'src/demo_notes_openapi/openapi.json'), 'utf8'))
    assert.equal(spec.servers[0].url, 'https://api.example.com')
    assert.ok(Object.keys(spec.paths).every(p => p.startsWith('/api/notes')))
    assert.ok(fs.existsSync(path.join(r.out, 'src/demo_notes_openapi/api-docs.html')))
  } finally { done(r) }
})

test('py sdk (class): every operation reaches a mock server correctly and the typed calls pass mypy --strict', slow, () => {
  const r = build('sdk', deriveSdkPy({ doc, parsed, spec: { languages: ['py'], auth: 'bearer', retries: 1 }, project, packageId: 'notes-sdk' }), 'notes-sdk')
  try {
    assert.equal(r.report.verified, 'passed', JSON.stringify(r.report.steps, null, 1))
    assert.match(detail(r, 'client talks HTTP (mock server)'), /10 operations/)
    assert.equal(status(r, 'typed calls with mypy --strict (installed package)'), 'passed')
  } finally { done(r) }
})

test('py sdk (functions, auth none): verified too', slow, () => {
  const r = build('sdk', deriveSdkPy({ doc, parsed, spec: { languages: ['py'], style: 'functions', auth: 'none', include: ['notes'] }, project, packageId: 'notes-sdk' }), 'notes-sdk')
  try {
    assert.equal(r.report.verified, 'passed', JSON.stringify(r.report.steps, null, 1))
    assert.match(fs.readFileSync(path.join(r.out, 'src/demo_notes_sdk/client.py'), 'utf8'), /def note_index\(client: ApiClient/)
  } finally { done(r) }
})

test('py sdk verify has teeth: a client that calls the wrong path fails the mock server check', slow, () => {
  const d = deriveSdkPy({ doc, parsed, spec: { languages: ['py'] }, project, packageId: 'notes-sdk' })
  const client = file(d, 'client.py')
  assert.ok(client.raw.includes('"POST", "/api/notes"'))
  client.raw = client.raw.replace('"POST", "/api/notes"', '"POST", "/api/wrong"')
  const r = build('sdk', d, 'notes-sdk')
  try {
    assert.equal(r.report.verified, 'failed')
    assert.match(detail(r, 'client talks HTTP (mock server)'), /sent path/)
  } finally { done(r) }
})

test('py sdk verify has teeth: a wrong parameter type is caught by mypy, not at runtime', slow, () => {
  const d = deriveSdkPy({ doc, parsed, spec: { languages: ['py'] }, project, packageId: 'notes-sdk' })
  const client = file(d, 'client.py')
  assert.ok(client.raw.includes('def show(self, id: int'))
  client.raw = client.raw.replace('def show(self, id: int', 'def show(self, id: str')
  const r = build('sdk', d, 'notes-sdk')
  try {
    assert.equal(r.report.verified, 'failed')
    assert.equal(status(r, 'client talks HTTP (mock server)'), 'passed', 'the runtime check cannot see a wrong annotation')
    assert.equal(status(r, 'typed calls with mypy --strict (installed package)'), 'failed')
  } finally { done(r) }
})
