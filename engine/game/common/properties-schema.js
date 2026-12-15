// Engine-neutral shape of the `properties` field on a Unity or Unreal scene object. It lets a Tatemono set any
// property the engine exposes, without the DSL having to know about it:
//
//   properties:
//     Light: { range: 25, shadowStrength: 0.6 }     # a component on the object, by its engine class name
//     GameObject: { tag: Enemy }                    # Unity: the object itself (Unreal uses Actor)
//
// The generator only checks the shape, because the real properties belong to the engine. The runtime applies each
// value to the engine property of that name and logs a warning for a property it cannot find or convert, which is
// how the Godot `properties` field already behaves.

import { validateValue } from './component-schema.js'

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const isMapping = value => value !== null && typeof value === 'object' && !Array.isArray(value)

// Returns a copy of the checked properties, or undefined when none were given.
export function parseProperties(properties, label, assert) {
  if (properties === undefined) return undefined
  assert(isMapping(properties) && Object.keys(properties).length > 0, `${label} must be a mapping of targets to property mappings, for example { Light: { range: 25 } }`)
  const result = {}
  for (const [target, members] of Object.entries(properties)) {
    assert(NAME.test(target), `${label} has invalid target name "${target}"; use the engine class name, such as Light or GameObject`)
    assert(isMapping(members) && Object.keys(members).length > 0, `${label}.${target} must be a non-empty mapping of property names to values`)
    for (const [member, value] of Object.entries(members)) {
      assert(NAME.test(member), `${label}.${target} has invalid property name "${member}"`)
      validateValue({ type: 'any' }, value, `${label}.${target}.${member}`, assert)
    }
    result[target] = structuredClone(members)
  }
  return result
}
