// Engine-neutral shape of the `events` block. A Tatemono lists the game events its logic uses, so the names are
// checked when it writes them in the DSL (a component field of type `event`) and every engine can generate typed
// constants for them. Emitting and listening happen in the Tatemono's own code through each engine's event bus,
// and the bus also accepts names that were never declared, so declaring is a safety net and not a lock.
//
//   enemy_died:
//     description: An enemy ran out of health.
//   level_up: {}

import { pascalCase } from './component-schema.js'

const IDENTIFIER = /^[a-z][a-z0-9_]*$/
const isMapping = value => value !== null && typeof value === 'object' && !Array.isArray(value)

// Returns [{ name, description? }] in the order they were declared.
export function parseEvents(body, label, assert) {
  if (body === undefined || body === null) return []
  assert(isMapping(body), `${label} must be a mapping of event names to settings`)
  const events = []
  for (const [name, settings] of Object.entries(body)) {
    assert(IDENTIFIER.test(name), `${label} event name "${name}" must use lowercase letters, digits and underscores`)
    const entry = settings === null ? {} : settings
    assert(isMapping(entry), `${label}.${name} must be a mapping (use {} for no settings)`)
    for (const key of Object.keys(entry)) assert(key === 'description', `${label}.${name} has unsupported key "${key}"`)
    assert(entry.description === undefined || typeof entry.description === 'string', `${label}.${name}.description must be a string`)
    events.push({ name, ...(entry.description !== undefined ? { description: entry.description } : {}) })
  }
  return events
}

// Constant names generated for an event: PascalCase for C# and C++, UPPER_SNAKE_CASE for GDScript.
export function eventConstantName(name, style) {
  return style === 'snake' ? name.toUpperCase() : pascalCase(name)
}
