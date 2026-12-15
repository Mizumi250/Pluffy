// Engine-neutral schema for custom components: the way a Tatemono adds its own game logic (combat, stats, quests,
// anything) without the engine having to know about it. A Tatemono declares a component (its name, its typed
// fields and the script that implements it) and then uses it on scene objects. The generator checks every use
// against the declaration and hands the checked values to the script as data.
//
// The declaration looks the same in Godot, Unity and Unreal, so the data contract is identical everywhere. Only the
// script is engine specific (GDScript, C# or C++), because that is the logic the Tatemono writes for that engine.
//
//   script: Assets/Scripts/Health.cs
//   class: Health                       # optional, defaults to the component name in PascalCase
//   fields:
//     max:    { type: number, default: 100, min: 1 }
//     team:   { type: enum, values: [player, enemy], default: enemy }
//     target: { type: node }
//     loot:   { type: list, of: asset }
//     on_death: { type: event }          # the name of a declared event
//     extra:  { type: any }              # any JSON-like value, passed through untouched

export const FIELD_TYPES = [
  'number', 'integer', 'boolean', 'string', 'color', 'vector2', 'vector3', 'enum', 'list', 'node', 'asset', 'event', 'any',
]
export const ASSET_KINDS = ['any', 'image', 'audio', 'model', 'font', 'data']

const IDENTIFIER = /^[a-z][a-z0-9_]*$/
const CLASS_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i
const MAX_ANY_DEPTH = 20
const isMapping = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export function pascalCase(name) {
  return name.split('_').filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join('')
}

function onlyKeys(object, allowed, label, assert) {
  for (const key of Object.keys(object)) assert(allowed.includes(key), `${label} has unsupported key "${key}"`)
}

function validateAny(value, label, assert, depth = 0) {
  assert(depth <= MAX_ANY_DEPTH, `${label} is nested more than ${MAX_ANY_DEPTH} levels deep`)
  if (value === null || ['boolean', 'string'].includes(typeof value)) return
  if (typeof value === 'number') { assert(Number.isFinite(value), `${label} must hold only finite numbers`); return }
  if (Array.isArray(value)) { value.forEach((item, index) => validateAny(item, `${label}[${index}]`, assert, depth + 1)); return }
  assert(isMapping(value), `${label} must hold only plain values`)
  for (const [key, item] of Object.entries(value)) validateAny(item, `${label}.${key}`, assert, depth + 1)
}

// Checks one value against a normalized field spec and returns it. `context` carries what node and asset
// references can point to: { nodeNames: Set, assets: Map(name -> kind) }.
export function validateValue(spec, value, label, assert, context = {}) {
  switch (spec.type) {
    case 'number':
    case 'integer': {
      assert(Number.isFinite(value) && (spec.type === 'number' || Number.isInteger(value)), `${label} must be ${spec.type === 'integer' ? 'an integer' : 'a number'}`)
      assert(spec.min === undefined || value >= spec.min, `${label} must be at least ${spec.min}`)
      assert(spec.max === undefined || value <= spec.max, `${label} must be at most ${spec.max}`)
      return value
    }
    case 'boolean':
      assert(typeof value === 'boolean', `${label} must be true or false`)
      return value
    case 'string':
      assert(typeof value === 'string', `${label} must be a string`)
      return value
    case 'color':
      assert(typeof value === 'string' && COLOR.test(value), `${label} must be a #RRGGBB or #RRGGBBAA color`)
      return value
    case 'vector2':
    case 'vector3': {
      const size = spec.type === 'vector2' ? 2 : 3
      assert(Array.isArray(value) && value.length === size && value.every(Number.isFinite), `${label} must be ${size} numbers`)
      return [...value]
    }
    case 'enum':
      assert(spec.values.includes(value), `${label} must be one of ${spec.values.join(', ')}`)
      return value
    case 'list': {
      assert(Array.isArray(value), `${label} must be a list`)
      assert(spec.max_items === undefined || value.length <= spec.max_items, `${label} must have at most ${spec.max_items} items`)
      return value.map((item, index) => validateValue(spec.of, item, `${label}[${index}]`, assert, context))
    }
    case 'node':
      assert(typeof value === 'string' && context.nodeNames?.has(value), `${label} must name an object in the same scene`)
      return value
    case 'asset': {
      const kind = typeof value === 'string' ? context.assets?.get(value) : undefined
      assert(kind !== undefined, `${label} must name a declared asset`)
      assert(spec.kind === 'any' || kind === spec.kind, `${label} must name a declared ${spec.kind} asset`)
      return value
    }
    case 'event':
      assert(typeof value === 'string' && context.eventNames?.has(value), `${label} must name a declared event`)
      return value
    case 'any':
      validateAny(value, label, assert)
      return value
    default:
      assert(false, `${label} has unsupported type "${spec.type}"`)
  }
}

// Turns one declared field (`{ type: number, default: 5 }` or just `number`) into a normalized spec.
function parseFieldSpec(raw, label, assert, { allowDefault = true, allowRequired = true } = {}) {
  const spec = typeof raw === 'string' ? { type: raw } : raw
  assert(isMapping(spec), `${label} must be a type name or a mapping with a type`)
  assert(FIELD_TYPES.includes(spec.type), `${label}.type must be one of ${FIELD_TYPES.join(', ')}`)
  const allowed = ['type', 'default', 'required', 'description']
  if (['number', 'integer'].includes(spec.type)) allowed.push('min', 'max')
  if (spec.type === 'enum') allowed.push('values')
  if (spec.type === 'list') allowed.push('of', 'max_items')
  if (spec.type === 'asset') allowed.push('kind')
  onlyKeys(spec, allowed, label, assert)
  assert(allowDefault || spec.default === undefined, `${label}.default is not allowed here`)
  assert(allowRequired || spec.required === undefined, `${label}.required is not allowed here`)

  const result = { type: spec.type }
  if (spec.description !== undefined) {
    assert(typeof spec.description === 'string', `${label}.description must be a string`)
    result.description = spec.description
  }
  if (spec.required !== undefined) {
    assert(typeof spec.required === 'boolean', `${label}.required must be true or false`)
    assert(!(spec.required && spec.default !== undefined), `${label} cannot be both required and have a default`)
    result.required = spec.required
  }
  if (['number', 'integer'].includes(spec.type)) {
    for (const key of ['min', 'max']) {
      if (spec[key] !== undefined) {
        assert(Number.isFinite(spec[key]), `${label}.${key} must be a number`)
        result[key] = spec[key]
      }
    }
    assert(result.min === undefined || result.max === undefined || result.min <= result.max, `${label}.min must not be greater than max`)
  }
  if (spec.type === 'enum') {
    assert(Array.isArray(spec.values) && spec.values.length > 0 && spec.values.every(item => typeof item === 'string' && item.length > 0), `${label}.values must be a non-empty list of strings`)
    assert(new Set(spec.values).size === spec.values.length, `${label}.values must not repeat a value`)
    result.values = [...spec.values]
  }
  if (spec.type === 'list') {
    assert(spec.of !== undefined, `${label}.of must give the type of the list items`)
    result.of = parseFieldSpec(spec.of, `${label}.of`, assert, { allowDefault: false, allowRequired: false })
    if (spec.max_items !== undefined) {
      assert(Number.isInteger(spec.max_items) && spec.max_items >= 0, `${label}.max_items must be a non-negative integer`)
      result.max_items = spec.max_items
    }
  }
  if (spec.type === 'asset') {
    const kind = spec.kind ?? 'any'
    assert(ASSET_KINDS.includes(kind), `${label}.kind must be one of ${ASSET_KINDS.join(', ')}`)
    result.kind = kind
  }
  if (spec.default !== undefined) {
    assert(!['node', 'asset', 'event'].includes(spec.type), `${label}.default is not allowed for ${spec.type} fields, because the target cannot be checked here`)
    result.default = validateValue(result, spec.default, `${label}.default`, assert)
  }
  return result
}

// Validates one `component:<name>` declaration block. Options:
//   reserved          names the engine already uses for built-in components (a declaration cannot reuse them)
//   scriptExtensions  file extensions the engine's scripts can have, for example ['.cs']
export function parseComponentDeclaration(name, declaration, label, assert, { reserved = [], scriptExtensions = [] } = {}) {
  assert(typeof name === 'string' && IDENTIFIER.test(name), `${label} name "${name}" must use lowercase letters, digits and underscores`)
  assert(!reserved.includes(name), `${label} name "${name}" is already a built-in component`)
  assert(isMapping(declaration), `${label} must be a mapping`)
  onlyKeys(declaration, ['script', 'class', 'description', 'fields'], label, assert)

  const script = declaration.script
  assert(typeof script === 'string' && script.length > 0, `${label}.script must be the path of the script file`)
  assert(!script.startsWith('/') && !script.includes('\\') && !script.split('/').some(part => part === '..' || part === ''), `${label}.script must be a safe relative path`)
  assert(scriptExtensions.length === 0 || scriptExtensions.some(extension => script.endsWith(extension)), `${label}.script must end with ${scriptExtensions.join(' or ')}`)

  const className = declaration.class ?? pascalCase(name)
  assert(typeof className === 'string' && CLASS_NAME.test(className), `${label}.class must be a valid class name`)
  if (declaration.description !== undefined) assert(typeof declaration.description === 'string', `${label}.description must be a string`)

  const fields = {}
  const rawFields = declaration.fields ?? {}
  assert(isMapping(rawFields), `${label}.fields must be a mapping`)
  for (const [fieldName, raw] of Object.entries(rawFields)) {
    assert(IDENTIFIER.test(fieldName), `${label}.fields has invalid field name "${fieldName}"`)
    assert(fieldName !== 'type', `${label}.fields cannot use the name "type", which is reserved for the component type`)
    fields[fieldName] = parseFieldSpec(raw, `${label}.fields.${fieldName}`, assert)
  }
  return { name, script, class: className, ...(declaration.description !== undefined ? { description: declaration.description } : {}), fields }
}

// Checks one use of a declared component on an object and returns { type, values } with defaults filled in.
// `context` is { nodeNames: Set, assets: Map(name -> kind) } for node and asset references.
export function parseComponentUse(use, declaration, label, assert, context = {}) {
  assert(isMapping(use), `${label} must be a mapping`)
  for (const key of Object.keys(use)) {
    assert(key === 'type' || Object.hasOwn(declaration.fields, key), `${label} has unsupported key "${key}"; ${declaration.name} declares ${Object.keys(declaration.fields).length ? Object.keys(declaration.fields).join(', ') : 'no fields'}`)
  }
  const values = {}
  for (const [fieldName, spec] of Object.entries(declaration.fields)) {
    const given = use[fieldName]
    if (given === undefined) {
      assert(!spec.required, `${label}.${fieldName} is required`)
      if (spec.default !== undefined) values[fieldName] = structuredClone(spec.default)
      continue
    }
    values[fieldName] = validateValue(spec, given, `${label}.${fieldName}`, assert, context)
  }
  return { type: declaration.name, values }
}
