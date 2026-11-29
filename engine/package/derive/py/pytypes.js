// ============================================================
// PLUFF PACKAGE PYTHON TYPES v1.0
//
// JSON Schema (the subset export-openapi.js writes) -> Python typing: TypedDict classes.
//
//   pyDeclarations(items)        items: [{ name, schema, allRequired }]  ->  Python source for every TypedDict
//   databaseRows(rows)           table interfaces as TypedDicts
//   pyLiteral(value)             a JSON value as Python source (true -> True, null -> None)
//   snake(name)                  NoteStore -> note_store
//
// Nested objects become their own TypedDict named <Parent><Property>. A TypedDict with a mix of required and
// optional keys uses the base-class pattern (a required base plus total=False), which works on Python 3.9 and up.
// ============================================================

import { pascal, refNameOf } from '../model.js'

const KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield'])
const isIdent = key => /^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && !KEYWORDS.has(key)

export const snake = name => String(name).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase()
export const safePyName = name => (KEYWORDS.has(name) || /^\d/.test(name) ? `${name}_` : name)

export function pyLiteral(value) {
  if (value === null || value === undefined) return 'None'
  if (value === true) return 'True'
  if (value === false) return 'False'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'string') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(pyLiteral).join(', ')}]`
  return `{${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${pyLiteral(v)}`).join(', ')}}`
}

export function createEmitter() {
  const decls = []        // [{ name, text }], dependencies first
  const names = new Set()

  const claim = base => { let n = base; for (let i = 2; names.has(n); i++) n = `${base}${i}`; names.add(n); return n }

  function toPy(schema, hint) {
    if (!schema || Object.keys(schema).length === 0) return 'Any'
    if (schema.$ref) return pascal(refNameOf(schema.$ref))
    if (schema.oneOf) return `Union[${schema.oneOf.map(s => toPy(s, hint)).join(', ')}]`
    const nullable = Array.isArray(schema.type) && schema.type.includes('null')
    const wrap = text => (nullable ? `Optional[${text}]` : text)
    if (schema.enum) return wrap(`Literal[${schema.enum.map(v => pyLiteral(v)).join(', ')}]`)
    const types = (Array.isArray(schema.type) ? schema.type : [schema.type]).filter(t => t !== 'null')
    const t = types[0]
    switch (t) {
      case 'string': return wrap(schema.format === 'binary' ? 'Any' : 'str')
      case 'integer': return wrap('int')
      case 'number': return wrap('float')
      case 'boolean': return wrap('bool')
      case 'array': return wrap(`List[${toPy(schema.items, hint)}]`)
      case 'object': case undefined: {
        const props = schema.properties
        if (!props || Object.keys(props).length === 0) {
          return wrap(schema.additionalProperties && typeof schema.additionalProperties === 'object' ? `Dict[str, ${toPy(schema.additionalProperties, hint)}]` : 'Dict[str, Any]')
        }
        return wrap(declareObject(claim(hint), schema, false))
      }
      default: return 'Any'
    }
  }

  // Emits the TypedDict(s) for an object schema and returns its name.
  function declareObject(name, schema, allRequired) {
    const props = Object.entries(schema.properties ?? {})
    const required = new Set(allRequired ? props.map(([k]) => k) : (schema.required ?? []))
    const fields = props.map(([key, value]) => ({ key, type: toPy(value, `${name}${pascal(key)}`), required: required.has(key) }))
    const req = fields.filter(f => f.required)
    const opt = fields.filter(f => !f.required)
    const classOk = fields.every(f => isIdent(f.key))
    const body = list => (list.length ? list.map(f => `    ${f.key}: ${f.type}`).join('\n') : '    pass')
    const functional = (n, list, total) => `${n} = TypedDict(${JSON.stringify(n)}, {${list.map(f => `${JSON.stringify(f.key)}: ${f.type}`).join(', ')}}${total ? '' : ', total=False'})`
    let text
    if (fields.length === 0) text = `class ${name}(TypedDict):\n    pass`
    else if (opt.length === 0) text = classOk ? `class ${name}(TypedDict):\n${body(req)}` : functional(name, req, true)
    else if (req.length === 0) text = classOk ? `class ${name}(TypedDict, total=False):\n${body(opt)}` : functional(name, opt, false)
    else if (classOk) text = `class _${name}Required(TypedDict):\n${body(req)}\n\n\nclass ${name}(_${name}Required, total=False):\n${body(opt)}`
    else text = `${functional(name, fields, false)}  # some keys are not Python identifiers, so every key is optional here`
    decls.push({ name, text })
    return name
  }

  return {
    // top-level named declaration (a model, a request body, a response)
    declare(name, schema, { allRequired = false } = {}) {
      names.add(name)
      const isObject = schema && (schema.type === 'object' || schema.properties) && schema.properties && Object.keys(schema.properties).length > 0
      if (isObject) declareObject(name, schema, allRequired)
      else decls.push({ name, text: `${name} = ${toPy(schema, name)}` })
      return name
    },
    typeOf: (schema, hint) => toPy(schema, hint),
    // Python source for everything declared so far. Nested declarations come before the declaration that uses them.
    source: () => decls.map(d => d.text).join('\n\n\n'),
    names: () => [...names],
    has: name => names.has(name),
  }
}

export const PY_TYPING_IMPORT = 'from typing import Any, Dict, List, Literal, Optional, TypedDict, Union'
