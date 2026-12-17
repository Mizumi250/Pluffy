// Engine-neutral schema for the customizable game features: NPCs, the dialogue, prompt and minimap UI, and
// spawn rules. Godot, Unity and Unreal all validate against this one module, so they accept exactly the same
// fields. Everything here is a convenience default that a Tatemono can restyle, replace or switch off:
//   - every look and behavior value can be set in the DSL (colors, sizes, anchors, images, text, speeds...)
//   - `ui.renderer: custom` switches the built-in drawing off so the Tatemono can draw its own UI
//   - `npc.custom: true` registers an NPC without any built-in behavior so the Tatemono's own code drives it
// Nothing is silently ignored: a field that is accepted is a field every engine implements.
//
// Positions: `anchor` picks one of nine places on the screen and `offset` is the margin in pixels from the anchored
// edge (from the left and top edges right and down are positive, from the right and bottom edges it pushes inward).
// On an axis where the anchor is centered, `offset` is a plain shift (right and down are positive).

export const UI_ANCHORS = [
  'top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right',
]
export const MARKER_SHAPES = ['dot', 'square', 'triangle']
export const MINIMAP_SHAPES = ['rect', 'circle']
export const PROMPT_PLACEHOLDERS = ['key', 'name']

const COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i
const IDENTIFIER = /^[a-z][a-z0-9_]*$/
const isMapping = value => value !== null && typeof value === 'object' && !Array.isArray(value)

function onlyKeys(object, allowed, label, assert) {
  for (const key of Object.keys(object)) assert(allowed.includes(key), `${label} has unsupported key "${key}"`)
}

function number(value, label, assert, { min, above, max, integer = false } = {}) {
  const range = above !== undefined ? ` greater than ${above}` : min !== undefined && max !== undefined ? ` from ${min} to ${max}` : min !== undefined ? ` of at least ${min}` : ''
  const kind = integer ? 'an integer' : 'a number'
  assert(Number.isFinite(value) && (!integer || Number.isInteger(value)), `${label} must be ${kind}${range}`)
  assert(above === undefined || value > above, `${label} must be ${kind}${range}`)
  assert(min === undefined || value >= min, `${label} must be ${kind}${range}`)
  assert(max === undefined || value <= max, `${label} must be ${kind}${range}`)
  return value
}

function pair(value, label, assert, { positive = false } = {}) {
  assert(Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) && (!positive || value.every(item => item > 0)), `${label} must be two ${positive ? 'positive ' : ''}numbers`)
  return [...value]
}

function color(value, label, assert) {
  assert(typeof value === 'string' && COLOR.test(value), `${label} must be a #RRGGBB or #RRGGBBAA color`)
  return value
}

function bool(value, label, assert) {
  assert(typeof value === 'boolean', `${label} must be true or false`)
  return value
}

// `hasAsset(name, kind)` tells whether the engine has a declared asset of that kind ('image' or 'font').
function assetName(value, label, assert, hasAsset, kind) {
  assert(typeof value === 'string' && hasAsset(value, kind), `${label} must name a declared ${kind} asset`)
  return value
}

function textTemplate(value, label, assert, placeholders) {
  assert(typeof value === 'string' && value.length > 0, `${label} must be a non-empty string`)
  for (const [, name] of value.matchAll(/\{(\w*)\}/g)) {
    assert(placeholders.includes(name), `${label} has unknown placeholder "{${name}}"${placeholders.length ? `; use ${placeholders.map(item => `{${item}}`).join(' or ')}` : ''}`)
  }
  return value
}

// A style only holds the properties the Tatemono set. Defaults belong to the built-in renderer, so that an
// unset value always means "use the engine's built-in look".
export function parseStyle(style, label, assert, { hasAsset = () => false } = {}) {
  if (style === undefined) return {}
  assert(isMapping(style), `${label} must be a mapping`)
  onlyKeys(style, ['background', 'text_color', 'border_color', 'border_width', 'padding', 'font_size', 'opacity', 'width', 'height', 'anchor', 'offset', 'font', 'texture'], label, assert)
  const result = {}
  for (const key of ['background', 'text_color', 'border_color']) {
    if (style[key] !== undefined) result[key] = color(style[key], `${label}.${key}`, assert)
  }
  if (style.border_width !== undefined) result.border_width = number(style.border_width, `${label}.border_width`, assert, { min: 0 })
  if (style.padding !== undefined) result.padding = number(style.padding, `${label}.padding`, assert, { min: 0 })
  if (style.font_size !== undefined) result.font_size = number(style.font_size, `${label}.font_size`, assert, { above: 0 })
  if (style.opacity !== undefined) result.opacity = number(style.opacity, `${label}.opacity`, assert, { min: 0, max: 1 })
  if (style.width !== undefined) result.width = number(style.width, `${label}.width`, assert, { above: 0 })
  if (style.height !== undefined) result.height = number(style.height, `${label}.height`, assert, { above: 0 })
  if (style.anchor !== undefined) {
    assert(UI_ANCHORS.includes(style.anchor), `${label}.anchor must be one of ${UI_ANCHORS.join(', ')}`)
    result.anchor = style.anchor
  }
  if (style.offset !== undefined) result.offset = pair(style.offset, `${label}.offset`, assert)
  if (style.font !== undefined) result.font = assetName(style.font, `${label}.font`, assert, hasAsset, 'font')
  if (style.texture !== undefined) result.texture = assetName(style.texture, `${label}.texture`, assert, hasAsset, 'image')
  return result
}

function parseMarker(marker, label, assert, defaults, hasAsset) {
  if (marker === undefined) return { ...defaults }
  assert(isMapping(marker), `${label} must be a mapping`)
  onlyKeys(marker, ['color', 'size', 'shape', 'texture'], label, assert)
  const result = { ...defaults }
  if (marker.color !== undefined) result.color = color(marker.color, `${label}.color`, assert)
  if (marker.size !== undefined) result.size = number(marker.size, `${label}.size`, assert, { above: 0 })
  if (marker.shape !== undefined) {
    assert(MARKER_SHAPES.includes(marker.shape), `${label}.shape must be one of ${MARKER_SHAPES.join(', ')}`)
    result.shape = marker.shape
  }
  if (marker.texture !== undefined) result.texture = assetName(marker.texture, `${label}.texture`, assert, hasAsset, 'image')
  return result
}

function parseSection(section, label, assert, allowed) {
  if (section === undefined) return {}
  assert(isMapping(section), `${label} must be a mapping`)
  onlyKeys(section, allowed, label, assert)
  return section
}

// The shared `ui` mapping. With `renderer: builtin` (the default) the engine draws the prompt, dialogue panel and
// minimap from these settings. With `renderer: custom` nothing is drawn, so setting any of them is an error.
export function parseUi(ui, label, assert, { hasAsset = () => false } = {}) {
  if (ui === undefined) ui = {}
  assert(isMapping(ui), `${label} must be a mapping`)
  onlyKeys(ui, ['renderer', 'prompt', 'dialogue', 'minimap'], label, assert)
  const renderer = ui.renderer ?? 'builtin'
  assert(['builtin', 'custom'].includes(renderer), `${label}.renderer must be builtin or custom`)
  if (renderer === 'custom') {
    for (const key of ['prompt', 'dialogue', 'minimap']) {
      assert(ui[key] === undefined, `${label}.${key} cannot be set when renderer is custom, because nothing is drawn by the engine`)
    }
    return { renderer }
  }

  const prompt = parseSection(ui.prompt, `${label}.prompt`, assert, ['enabled', 'text', 'style'])
  const dialogue = parseSection(ui.dialogue, `${label}.dialogue`, assert, ['enabled', 'show_name', 'style', 'name_style'])
  const minimap = parseSection(ui.minimap, `${label}.minimap`, assert, ['enabled', 'shape', 'size', 'anchor', 'offset', 'range', 'rotate_with_player', 'style', 'markers'])
  const markers = parseSection(minimap.markers, `${label}.minimap.markers`, assert, ['player', 'npc'])

  let range = 'auto'
  if (minimap.range !== undefined) {
    range = minimap.range === 'auto' ? 'auto' : number(minimap.range, `${label}.minimap.range`, assert, { above: 0 })
  }
  const shape = minimap.shape ?? 'rect'
  assert(MINIMAP_SHAPES.includes(shape), `${label}.minimap.shape must be one of ${MINIMAP_SHAPES.join(', ')}`)
  const anchor = minimap.anchor ?? 'top-right'
  assert(UI_ANCHORS.includes(anchor), `${label}.minimap.anchor must be one of ${UI_ANCHORS.join(', ')}`)

  return {
    renderer,
    prompt: {
      enabled: prompt.enabled === undefined ? true : bool(prompt.enabled, `${label}.prompt.enabled`, assert),
      text: prompt.text === undefined ? 'Press {key} to talk' : textTemplate(prompt.text, `${label}.prompt.text`, assert, PROMPT_PLACEHOLDERS),
      style: parseStyle(prompt.style, `${label}.prompt.style`, assert, { hasAsset }),
    },
    dialogue: {
      enabled: dialogue.enabled === undefined ? true : bool(dialogue.enabled, `${label}.dialogue.enabled`, assert),
      show_name: dialogue.show_name === undefined ? true : bool(dialogue.show_name, `${label}.dialogue.show_name`, assert),
      style: parseStyle(dialogue.style, `${label}.dialogue.style`, assert, { hasAsset }),
      name_style: parseStyle(dialogue.name_style, `${label}.dialogue.name_style`, assert, { hasAsset }),
    },
    minimap: {
      // A minimap section turns the minimap on unless it says `enabled: false`; no section means no minimap.
      enabled: ui.minimap === undefined ? false : (minimap.enabled === undefined ? true : bool(minimap.enabled, `${label}.minimap.enabled`, assert)),
      shape,
      size: minimap.size === undefined ? [160, 120] : pair(minimap.size, `${label}.minimap.size`, assert, { positive: true }),
      anchor,
      offset: minimap.offset === undefined ? [12, 12] : pair(minimap.offset, `${label}.minimap.offset`, assert),
      range,
      rotate_with_player: minimap.rotate_with_player === undefined ? false : bool(minimap.rotate_with_player, `${label}.minimap.rotate_with_player`, assert),
      style: parseStyle(minimap.style, `${label}.minimap.style`, assert, { hasAsset }),
      markers: {
        player: parseMarker(markers.player, `${label}.minimap.markers.player`, assert, { color: '#FFFFFF', size: 6, shape: 'dot' }, hasAsset),
        npc: parseMarker(markers.npc, `${label}.minimap.markers.npc`, assert, { color: '#FFD166', size: 5, shape: 'dot' }, hasAsset),
      },
    },
  }
}

function parseWander(wander, label, assert) {
  if (wander === undefined || wander === false) return null
  const settings = wander === true ? {} : wander
  assert(isMapping(settings), `${label} must be true, false or a mapping`)
  onlyKeys(settings, ['radius', 'speed', 'wait_min', 'wait_max', 'idle_chance'], label, assert)
  const waitMin = settings.wait_min === undefined ? 1 : number(settings.wait_min, `${label}.wait_min`, assert, { above: 0 })
  const waitMax = settings.wait_max === undefined ? Math.max(4, waitMin) : number(settings.wait_max, `${label}.wait_max`, assert, { min: waitMin })
  return {
    radius: settings.radius === undefined ? 4 : number(settings.radius, `${label}.radius`, assert, { above: 0 }),
    speed: settings.speed === undefined ? 1.5 : number(settings.speed, `${label}.speed`, assert, { min: 0 }),
    wait_min: waitMin,
    wait_max: waitMax,
    idle_chance: settings.idle_chance === undefined ? 0.25 : number(settings.idle_chance, `${label}.idle_chance`, assert, { min: 0, max: 1 }),
  }
}

function parseDialogue(dialogue, label, assert) {
  assert(Array.isArray(dialogue) && dialogue.length > 0, `${label} must be a non-empty list of lines or a list of conversations`)
  const conversations = dialogue.every(item => Array.isArray(item)) ? dialogue : [dialogue]
  assert(conversations.every(lines => Array.isArray(lines) && lines.length > 0 && lines.every(line => typeof line === 'string' && line.length > 0)), `${label} lines must be non-empty strings`)
  return conversations.map(lines => [...lines])
}

// An `npc` component. The defaults match the Godot world NPCs: 1.2 m talk radius, 1.5 m/s wandering, 1 to 4 s
// pauses and a 25% chance to stand still. `custom: true` registers the NPC for the Tatemono's own code and turns
// every built-in behavior off, so it cannot be combined with dialogue, wandering or interaction settings.
export function parseNpc(component, label, assert, { inputActions = {} } = {}) {
  assert(isMapping(component), `${label} must be a mapping`)
  onlyKeys(component, ['type', 'id', 'name', 'dialogue', 'interact_radius', 'interact_action', 'wander', 'on_interact', 'custom'], label, assert)
  const custom = component.custom === undefined ? false : bool(component.custom, `${label}.custom`, assert)
  const result = { custom }

  if (component.id !== undefined) {
    assert(typeof component.id === 'string' && IDENTIFIER.test(component.id), `${label}.id must use lowercase letters, digits and underscores`)
    result.id = component.id
  }
  if (component.name !== undefined) {
    const names = Array.isArray(component.name) ? component.name : [component.name]
    assert(names.length > 0 && names.every(name => typeof name === 'string' && name.length > 0), `${label}.name must be a non-empty string or a list of them`)
    result.names = [...names]
  }
  if (component.on_interact !== undefined) {
    assert(typeof component.on_interact === 'string' && IDENTIFIER.test(component.on_interact), `${label}.on_interact must be an event name with lowercase letters, digits and underscores`)
    result.on_interact = component.on_interact
  }

  if (custom) {
    for (const key of ['dialogue', 'wander', 'interact_radius', 'interact_action']) {
      assert(component[key] === undefined, `${label}.${key} cannot be set on a custom npc, because it has no built-in behavior`)
    }
    return result
  }

  result.dialogue = parseDialogue(component.dialogue, `${label}.dialogue`, assert)
  result.interact_radius = component.interact_radius === undefined ? 1.2 : number(component.interact_radius, `${label}.interact_radius`, assert, { above: 0 })
  if (component.interact_action !== undefined) {
    assert(typeof component.interact_action === 'string' && Object.hasOwn(inputActions, component.interact_action), `${label}.interact_action must name a declared input action`)
    result.interact_action = component.interact_action
  } else {
    result.interact_action = 'interact'
  }
  result.wander = parseWander(component.wander, `${label}.wander`, assert)
  return result
}

// A spawn rule makes many NPCs from one template, with the same seeded placement idea as the Godot world.
export function parseSpawn(rule, label, assert, options = {}) {
  assert(isMapping(rule), `${label} must be a mapping`)
  onlyKeys(rule, ['template', 'count', 'area', 'seed', 'assign', 'y', 'visual'], label, assert)
  const count = number(rule.count, `${label}.count`, assert, { min: 0, max: 500, integer: true })
  const area = parseSection(rule.area, `${label}.area`, assert, ['shape', 'center', 'radius', 'min_radius', 'size'])
  const shape = area.shape ?? 'circle'
  assert(['circle', 'rect'].includes(shape), `${label}.area.shape must be circle or rect`)
  const resolvedArea = { shape, center: area.center === undefined ? [0, 0] : pair(area.center, `${label}.area.center`, assert) }
  if (shape === 'circle') {
    assert(area.size === undefined, `${label}.area.size is only for a rect area`)
    resolvedArea.radius = number(area.radius, `${label}.area.radius`, assert, { above: 0 })
    resolvedArea.min_radius = area.min_radius === undefined ? 0 : number(area.min_radius, `${label}.area.min_radius`, assert, { min: 0 })
    assert(resolvedArea.min_radius < resolvedArea.radius, `${label}.area.min_radius must be smaller than radius`)
  } else {
    assert(area.radius === undefined && area.min_radius === undefined, `${label}.area.radius and min_radius are only for a circle area`)
    resolvedArea.size = pair(area.size, `${label}.area.size`, assert, { positive: true })
  }
  const assign = rule.assign ?? 'round_robin'
  assert(['round_robin', 'random'].includes(assign), `${label}.assign must be round_robin or random`)
  assert(rule.visual === undefined || isMapping(rule.visual), `${label}.visual must be a mapping`)
  return {
    template: parseNpc(rule.template, `${label}.template`, assert, options),
    count,
    area: resolvedArea,
    seed: rule.seed === undefined ? 0 : number(rule.seed, `${label}.seed`, assert, { min: 0, integer: true }),
    assign,
    y: rule.y === undefined ? 0 : number(rule.y, `${label}.y`, assert, {}),
    ...(rule.visual !== undefined ? { visual: rule.visual } : {}),
  }
}
