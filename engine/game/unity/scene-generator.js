import fs from 'node:fs'
import path from 'node:path'
import { parseComponentDeclaration, parseComponentUse } from '../common/component-schema.js'
import { parseProperties } from '../common/properties-schema.js'
import { BUILTIN_EVENTS, eventConstantName, parseEvents } from '../common/events-schema.js'
import { parseNpc, parseUi } from '../common/game-schema.js'
import { npcRuntimeCs } from './npc-runtime.js'
import { planGameFreeFiles } from '../free-files.js'
import {
  createAssert,
  createValidators,
  hashHex,
  INPUT_ACTION_FOR_SLOT,
  LETTER_KEYS,
  normalizeKeyList,
  parseInputActions,
  readNamedYamlBlocks,
  readYamlBlock,
  resolveAssetFile,
} from '../common/index.js'

const SCENE_TYPES = new Set([
  'empty', 'cube', 'sphere', 'capsule', 'cylinder', 'plane', 'quad',
  'sprite', 'model', 'camera', 'light',
])
const COMPONENT_TYPES = new Set([
  'box_collider', 'sphere_collider', 'capsule_collider', 'rigidbody',
  'character_controller', 'rotate', 'camera_follow', 'audio_source', 'npc',
  'box_collider_2d', 'circle_collider_2d', 'rigidbody_2d',
  'top_down_controller_2d', 'platform_controller_2d',
])
const EXPORT_TARGETS = {
  windows: { target: 'StandaloneWindows64', extension: '.exe' },
  linux: { target: 'StandaloneLinux64', extension: '.x86_64' },
  macos: { target: 'StandaloneOSX', extension: '.app' },
  webgl: { target: 'WebGL', extension: '' },
}
const ASSET_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.tga', '.bmp', '.psd', '.gif', '.tif', '.tiff',
  '.svg', '.wav', '.mp3', '.ogg', '.aiff', '.flac',
  '.fbx', '.obj', '.dae', '.gltf', '.glb', '.blend',
])
const ASSET_KIND_BY_EXTENSION = {
  '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.tga': 'image', '.bmp': 'image', '.psd': 'image', '.gif': 'image', '.tif': 'image', '.tiff': 'image', '.svg': 'image',
  '.wav': 'audio', '.mp3': 'audio', '.ogg': 'audio', '.aiff': 'audio', '.flac': 'audio',
  '.fbx': 'model', '.obj': 'model', '.dae': 'model', '.gltf': 'model', '.glb': 'model', '.blend': 'model',
}
const SCRIPT_GUID = '88a93e9b5b9743e7ad6efab895b7d199'

const assert = createAssert('Unity scene generator')
const {
  validateVector,
  validatePositiveVector,
  validateVector2,
  validatePositiveVector2,
  validateNumber,
  validateNegativeNumber,
} = createValidators(assert)

function yamlBlock(source, marker, required = false) {
  return readYamlBlock(source, marker, { assert, required })
}

function sceneBlocks(source) {
  return readNamedYamlBlocks(source, 'unity:scene', { assert })
}

function validateAssetName(value, assets, label, extensions) {
  if (value === undefined) return
  assert(typeof value === 'string' && assets.has(value), `${label} must reference a declared Unity asset`)
  assert(extensions.has(path.extname(assets.get(value)).toLowerCase()), `${label} references an unsupported asset type`)
}

// Resolves one controller action to a comma-separated list of Unity KeyCode names ("W" or "W,UpArrow").
// Order of precedence: the controller's own keys, then the project-level input action for that slot, then the default.
function resolveUnityKeys(value, fallback, allowed, label, input = {}, slot = '') {
  const action = INPUT_ACTION_FOR_SLOT[slot]
  const fromInput = value === undefined && input[action] ? input[action] : undefined
  const keys = normalizeKeyList('unity', value ?? fromInput ?? fallback, label, assert)
  const source = fromInput ? ` (from input action "${action}")` : ''
  for (const key of keys) assert(allowed.includes(key), `${label}${source} is not a supported Unity key`)
  return keys.join(',')
}

function validateNode(node, context, assets, names, targets, depth = 0, input = {}, custom = { declarations: new Map(), pending: [] }) {
  assert(depth <= 32, `${context} exceeds the 32-level hierarchy limit`)
  assert(node && typeof node === 'object' && !Array.isArray(node), `${context} must be a mapping`)
  const allowed = [
    'name', 'type', 'position', 'rotation', 'scale', 'color', 'emission',
    'sprite', 'model', 'main', 'projection', 'field_of_view', 'orthographic_size',
    'light_type', 'intensity', 'range', 'spot_angle', 'shadows', 'components', 'children', 'properties',
  ]
  for (const key of Object.keys(node)) assert(allowed.includes(key), `${context} has unsupported key "${key}"`)
  if (node.properties !== undefined) {
    // The runtime reads the properties as one JSON string, because the engine's own JSON reader cannot hold open data.
    node.properties_json = JSON.stringify(parseProperties(node.properties, `${context}.properties`, assert))
    delete node.properties
  }
  assert(typeof node.name === 'string' && node.name.trim(), `${context}.name must be a non-empty string`)
  assert(!names.has(node.name), `${context} duplicates object name "${node.name}"`)
  names.add(node.name)
  assert(SCENE_TYPES.has(node.type), `${context}.type must be one of ${[...SCENE_TYPES].join(', ')}`)
  node.position = validateVector(node.position, `${context}.position`, [0, 0, 0])
  node.rotation = validateVector(node.rotation, `${context}.rotation`, [0, 0, 0])
  node.scale = validateVector(node.scale, `${context}.scale`, [1, 1, 1], false)
  if (node.color !== undefined) assert(typeof node.color === 'string' && /^#[\da-f]{6}$/i.test(node.color), `${context}.color must be #RRGGBB`)
  if (node.emission !== undefined) assert(typeof node.emission === 'string' && /^#[\da-f]{6}$/i.test(node.emission), `${context}.emission must be #RRGGBB`)

  if (node.type === 'sprite') validateAssetName(node.sprite, assets, `${context}.sprite`, new Set(['.png', '.jpg', '.jpeg', '.tga', '.bmp', '.gif', '.tif', '.tiff', '.svg']))
  else assert(node.sprite === undefined, `${context}.sprite is only supported by sprite objects`)
  if (node.type === 'model') validateAssetName(node.model, assets, `${context}.model`, new Set(['.fbx', '.obj', '.dae', '.gltf', '.glb', '.blend']))
  else assert(node.model === undefined, `${context}.model is only supported by model objects`)

  if (node.type === 'camera') {
    assert(node.main === undefined || typeof node.main === 'boolean', `${context}.main must be true or false`)
    node.projection ??= 'perspective'
    assert(['perspective', 'orthographic'].includes(node.projection), `${context}.projection must be perspective or orthographic`)
    node.field_of_view = validateNumber(node.field_of_view, `${context}.field_of_view`, 60, 1)
    assert(node.field_of_view <= 179, `${context}.field_of_view cannot exceed 179`)
    node.orthographic_size = validateNumber(node.orthographic_size, `${context}.orthographic_size`, 5, 0.01)
  } else {
    for (const key of ['main', 'projection', 'field_of_view', 'orthographic_size']) assert(node[key] === undefined, `${context}.${key} is only supported by camera objects`)
  }

  if (node.type === 'light') {
    node.light_type ??= 'directional'
    assert(['directional', 'point', 'spot'].includes(node.light_type), `${context}.light_type must be directional, point, or spot`)
    node.intensity = validateNumber(node.intensity, `${context}.intensity`, 1)
    node.range = validateNumber(node.range, `${context}.range`, 10, 0.01)
    node.spot_angle = validateNumber(node.spot_angle, `${context}.spot_angle`, 30, 1)
    assert(node.spot_angle <= 179, `${context}.spot_angle cannot exceed 179`)
    node.shadows ??= true
    assert(typeof node.shadows === 'boolean', `${context}.shadows must be true or false`)
  } else {
    for (const key of ['light_type', 'intensity', 'range', 'spot_angle', 'shadows']) assert(node[key] === undefined, `${context}.${key} is only supported by light objects`)
  }

  node.components ??= []
  assert(Array.isArray(node.components), `${context}.components must be a list`)
  for (const [componentIndex, component] of node.components.entries()) {
    assert(component && typeof component === 'object' && !Array.isArray(component), `${context} component must be a mapping`)
    if (!COMPONENT_TYPES.has(component.type) && custom.declarations.has(component.type)) {
      // A component the Tatemono declared itself. It is checked once every object name in the scene is known.
      custom.pending.push({ components: node.components, index: componentIndex, context })
      continue
    }
    assert(COMPONENT_TYPES.has(component.type), `${context} has unsupported component "${component.type}"; declare your own with @arkzen:unity:component:<name>`)
    if (component.type === 'npc') {
      // The NPC component has its own fields, checked by the shared schema, and reaches the runtime as one JSON string.
      assert(!node.components.some((other, otherIndex) => otherIndex !== componentIndex && other?.type === 'npc'), `${context} declares component "npc" more than once`)
      const npc = parseNpc(component, `${context} component "npc"`, assert, { inputActions: input })
      assert(!npc.names || npc.names.length === 1, `${context} component "npc".name must be one name; a list of names is for spawn rules`)
      if (!npc.custom) npc.interact_keys = input[npc.interact_action] ?? ['E']
      node.components[componentIndex] = { type: 'npc', config_json: JSON.stringify(npc) }
      continue
    }
    const componentKeys = new Set([
      'type', 'size', 'center', 'radius', 'height', 'mass', 'use_gravity',
      'is_kinematic', 'speed', 'jump_height', 'gravity', 'keys', 'axis',
      'target', 'offset', 'smooth_speed', 'zoom', 'orbit', 'clip', 'volume', 'loop',
      'play_on_awake', 'body_type', 'gravity_scale', 'jump_velocity', 'camera_relative', 'run_multiplier', 'acceleration', 'deceleration',
    ])
    for (const key of Object.keys(component)) assert(componentKeys.has(key), `${context} component "${component.type}" has unsupported key "${key}"`)
    if (component.type === 'box_collider') {
      component.size = validatePositiveVector(component.size, `${context}.box_collider.size`, [1, 1, 1])
      component.center = validateVector(component.center, `${context}.box_collider.center`, [0, 0, 0])
    } else if (component.type === 'sphere_collider') {
      component.radius = validateNumber(component.radius, `${context}.sphere_collider.radius`, 0.5, 0.001)
      component.center = validateVector(component.center, `${context}.sphere_collider.center`, [0, 0, 0])
    } else if (component.type === 'capsule_collider') {
      component.radius = validateNumber(component.radius, `${context}.capsule_collider.radius`, 0.5, 0.001)
      component.height = validateNumber(component.height, `${context}.capsule_collider.height`, 2, 0.001)
      component.center = validateVector(component.center, `${context}.capsule_collider.center`, [0, 0, 0])
    } else if (component.type === 'rigidbody') {
      component.mass = validateNumber(component.mass, `${context}.rigidbody.mass`, 1, 0.001)
      component.use_gravity ??= true
      component.is_kinematic ??= false
      assert(typeof component.use_gravity === 'boolean' && typeof component.is_kinematic === 'boolean', `${context}.rigidbody flags must be booleans`)
    } else if (component.type === 'character_controller') {
      component.speed = validateNumber(component.speed, `${context}.character_controller.speed`, 5, 0.001)
      component.jump_height = validateNumber(component.jump_height, `${context}.character_controller.jump_height`, 1.5)
      component.gravity = validateNegativeNumber(component.gravity, `${context}.character_controller.gravity`, -20)
      component.camera_relative ??= false
      assert(typeof component.camera_relative === 'boolean', `${context}.character_controller.camera_relative must be true or false`)
      component.keys ??= {}
      assert(component.keys && typeof component.keys === 'object' && !Array.isArray(component.keys), `${context}.character_controller.keys must be a mapping`)
      for (const action of ['forward', 'backward', 'left', 'right', 'jump']) {
        component[action] = resolveUnityKeys(component.keys[action], { forward: 'W', backward: 'S', left: 'A', right: 'D', jump: 'Space' }[action], [...LETTER_KEYS, 'Space', 'UpArrow', 'DownArrow', 'LeftArrow', 'RightArrow', 'LeftShift', 'Return'], `${context}.character_controller.keys.${action}`, input, action)
      }
      for (const field of ['run_multiplier', 'acceleration', 'deceleration']) {
        if (component[field] !== undefined) component[field] = validateNumber(component[field], `${context}.character_controller.${field}`, undefined, field === 'run_multiplier' ? 1 : 0.001)
      }
      assert(component.keys.run === undefined || component.run_multiplier !== undefined, `${context}.character_controller.keys.run requires run_multiplier`)
      if (component.run_multiplier !== undefined) {
        component.run = resolveUnityKeys(component.keys.run, 'LeftShift', [...LETTER_KEYS, 'Space', 'UpArrow', 'DownArrow', 'LeftArrow', 'RightArrow', 'LeftShift', 'Return'], `${context}.character_controller.keys.run`, input, 'run')
      }
    } else if (component.type === 'rotate') {
      component.axis = validateVector(component.axis, `${context}.rotate.axis`, [0, 1, 0], false)
      component.speed = validateNumber(component.speed, `${context}.rotate.speed`, 45)
    } else if (component.type === 'camera_follow') {
      assert(typeof component.target === 'string' && component.target.trim(), `${context}.camera_follow.target must be an object name`)
      component.offset = validateVector(component.offset, `${context}.camera_follow.offset`, [0, 4, -7])
      component.smooth_speed = validateNumber(component.smooth_speed, `${context}.camera_follow.smooth_speed`, 8)
      if (component.zoom !== undefined) {
        assert(component.zoom && typeof component.zoom === 'object' && !Array.isArray(component.zoom), `${context}.camera_follow.zoom must be a mapping`)
        for (const key of Object.keys(component.zoom)) assert(['min_distance', 'max_distance', 'step'].includes(key), `${context}.camera_follow.zoom has unsupported key "${key}"`)
        const zoomMin = validateNumber(component.zoom.min_distance, `${context}.camera_follow.zoom.min_distance`, 2, 0.001)
        const zoomMax = validateNumber(component.zoom.max_distance, `${context}.camera_follow.zoom.max_distance`, 16, 0.001)
        const zoomStep = validateNumber(component.zoom.step, `${context}.camera_follow.zoom.step`, 1, 0.001)
        assert(zoomMin < zoomMax, `${context}.camera_follow.zoom.min_distance must be smaller than max_distance`)
        assert(component.offset.some(value => value !== 0), `${context}.camera_follow.offset cannot be [0, 0, 0] when zoom is set`)
        component.zoom = { min_distance: zoomMin, max_distance: zoomMax, step: zoomStep }
      }
      if (component.orbit !== undefined) {
        assert(component.orbit && typeof component.orbit === 'object' && !Array.isArray(component.orbit), `${context}.camera_follow.orbit must be a mapping`)
        for (const key of Object.keys(component.orbit)) assert(['mouse_sensitivity', 'min_pitch', 'max_pitch'].includes(key), `${context}.camera_follow.orbit has unsupported key "${key}"`)
        const sensitivity = validateNumber(component.orbit.mouse_sensitivity, `${context}.camera_follow.orbit.mouse_sensitivity`, 0.0055, 0.000001)
        const minPitch = validateNumber(component.orbit.min_pitch, `${context}.camera_follow.orbit.min_pitch`, 0.4, 0)
        const maxPitch = validateNumber(component.orbit.max_pitch, `${context}.camera_follow.orbit.max_pitch`, 1.45, 0)
        assert(maxPitch <= Math.PI, `${context}.camera_follow.orbit.max_pitch must not exceed PI`)
        assert(maxPitch > minPitch, `${context}.camera_follow.orbit.max_pitch must be greater than min_pitch`)
        assert(component.offset.some(value => value !== 0), `${context}.camera_follow.offset cannot be [0, 0, 0] when orbit is set`)
        component.orbit = { mouse_sensitivity: sensitivity, min_pitch: minPitch, max_pitch: maxPitch }
      }
      targets.push({ from: context, target: component.target })
    } else if (component.type === 'audio_source') {
      assert(typeof component.clip === 'string', `${context}.audio_source.clip is required`)
      validateAssetName(component.clip, assets, `${context}.audio_source.clip`, new Set(['.wav', '.mp3', '.ogg', '.aiff', '.flac']))
      component.volume = validateNumber(component.volume, `${context}.audio_source.volume`, 1)
      assert(component.volume <= 1, `${context}.audio_source.volume cannot exceed 1`)
      component.loop ??= false
      component.play_on_awake ??= false
      assert(typeof component.loop === 'boolean' && typeof component.play_on_awake === 'boolean', `${context}.audio_source flags must be booleans`)
    } else if (component.type === 'box_collider_2d') {
      component.size = validatePositiveVector2(component.size, `${context}.box_collider_2d.size`, [1, 1])
      component.offset = validateVector2(component.offset, `${context}.box_collider_2d.offset`, [0, 0])
    } else if (component.type === 'circle_collider_2d') {
      component.radius = validateNumber(component.radius, `${context}.circle_collider_2d.radius`, 0.5, 0.001)
      component.offset = validateVector2(component.offset, `${context}.circle_collider_2d.offset`, [0, 0])
    } else if (component.type === 'rigidbody_2d') {
      component.body_type ??= 'dynamic'
      assert(['dynamic', 'kinematic', 'static'].includes(component.body_type), `${context}.rigidbody_2d.body_type must be dynamic, kinematic, or static`)
      component.gravity_scale = validateNumber(component.gravity_scale, `${context}.rigidbody_2d.gravity_scale`, 1)
    } else if (component.type === 'top_down_controller_2d') {
      component.speed = validateNumber(component.speed, `${context}.top_down_controller_2d.speed`, 5, 0.001)
      component.keys ??= {}
      assert(component.keys && typeof component.keys === 'object' && !Array.isArray(component.keys), `${context}.top_down_controller_2d.keys must be a mapping`)
      for (const action of ['up', 'down', 'left', 'right']) {
        component[action] = resolveUnityKeys(component.keys[action], { up: 'W', down: 'S', left: 'A', right: 'D' }[action], [...LETTER_KEYS, 'UpArrow', 'DownArrow', 'LeftArrow', 'RightArrow'], `${context}.top_down_controller_2d.keys.${action}`, input, action)
      }
    } else if (component.type === 'platform_controller_2d') {
      component.speed = validateNumber(component.speed, `${context}.platform_controller_2d.speed`, 5, 0.001)
      component.jump_velocity = validateNumber(component.jump_velocity, `${context}.platform_controller_2d.jump_velocity`, 8, 0.001)
      component.keys ??= {}
      assert(component.keys && typeof component.keys === 'object' && !Array.isArray(component.keys), `${context}.platform_controller_2d.keys must be a mapping`)
      for (const action of ['left', 'right', 'jump']) {
        component[action] = resolveUnityKeys(component.keys[action], { left: 'A', right: 'D', jump: 'Space' }[action], [...LETTER_KEYS, 'Space', 'UpArrow', 'LeftArrow', 'RightArrow'], `${context}.platform_controller_2d.keys.${action}`, input, action)
      }
    }
  }

  for (const component of node.components) {
    if (['top_down_controller_2d', 'platform_controller_2d'].includes(component.type)) {
      assert(node.type === 'sprite', `${context} ${component.type} requires a sprite object`)
      assert(node.components.some(item => item.type === 'rigidbody_2d'), `${context} ${component.type} requires a rigidbody_2d component`)
      assert(node.components.some(item => item.type === 'box_collider_2d' || item.type === 'circle_collider_2d'), `${context} ${component.type} requires a 2D collider`)
      const body = node.components.find(item => item.type === 'rigidbody_2d')
      if (component.type === 'top_down_controller_2d') {
        assert(body.body_type === 'kinematic' || body.gravity_scale === 0, `${context} top_down_controller_2d requires a kinematic body or gravity_scale: 0`)
      } else {
        assert(body.body_type === 'dynamic', `${context} platform_controller_2d requires a dynamic rigidbody_2d`)
      }
    }
    if (['box_collider_2d', 'circle_collider_2d', 'rigidbody_2d'].includes(component.type)) {
      assert(node.type === 'sprite' || node.type === 'empty', `${context} ${component.type} requires a sprite or empty object`)
    }
  }
  node.children ??= []
  assert(Array.isArray(node.children), `${context}.children must be a list`)
  for (const child of node.children) validateNode(child, `${context}.${child?.name ?? 'child'}`, assets, names, targets, depth + 1, input, custom)
}

function parseSceneTatemono(source, tatemonoPath) {
  const meta = yamlBlock(source, 'meta', true)
  assert(meta.name === path.basename(path.dirname(tatemonoPath)), `@arkzen:meta name "${meta.name}" must match its Tatemono folder`)
  assert(/^[a-z0-9][a-z0-9-]*$/.test(meta.name), '@arkzen:meta name must use lowercase letters, digits, or hyphens')
  const project = yamlBlock(source, 'unity:project', true)
  const projectKeys = new Set(['mode', 'unity_version', 'name', 'main_scene', 'width', 'height', 'input', 'ui'])
  for (const key of Object.keys(project)) assert(projectKeys.has(key), `@arkzen:unity:project has unsupported key "${key}"`)
  assert(project.mode === 'scene', 'General Unity scene projects must set mode: scene in @arkzen:unity:project')
  assert(typeof project.name === 'string' && project.name.trim(), '@arkzen:unity:project name must be non-empty')
  assert(typeof project.unity_version === 'string' && /^\d+\.\d+\.\d+[abfp]\d+$/.test(project.unity_version), 'unity_version must be an explicit Unity Editor version')
  project.width ??= 1280
  project.height ??= 720
  for (const key of ['width', 'height']) assert(Number.isInteger(project[key]) && project[key] > 0, `${key} must be a positive integer`)
  const inputActions = parseInputActions('unity', project.input, '@arkzen:unity:project.input', assert, [...LETTER_KEYS, 'Space', 'UpArrow', 'DownArrow', 'LeftArrow', 'RightArrow', 'LeftShift', 'Return'])
  const safeMainScene = typeof project.main_scene === 'string' && /^Assets\/Scenes\/[a-zA-Z0-9_-]+\.unity$/.test(project.main_scene)
  assert(safeMainScene, 'main_scene must be a relative Assets/Scenes/*.unity path')

  const assetsConfig = yamlBlock(source, 'unity:assets')
  const assets = new Map()
  for (const [name, entry] of Object.entries(assetsConfig ?? {})) {
    assert(/^[a-z][a-z0-9_-]*$/.test(name), `Invalid Unity asset name "${name}"`)
    const assetSource = typeof entry === 'string' ? entry : entry?.source
    assert(typeof assetSource === 'string', `Unity asset "${name}" must have a source path`)
    const normalized = assetSource.replace(/\\/g, '/')
    assert(normalized.startsWith('assets/') && !normalized.split('/').includes('..'), `Unity asset "${name}" must stay under assets/`)
    assert(ASSET_EXTENSIONS.has(path.posix.extname(normalized).toLowerCase()), `Unity asset "${name}" has an unsupported file extension`)
    assets.set(name, normalized)
  }

  const assetKinds = new Map([...assets].map(([name, file]) => [name, ASSET_KIND_BY_EXTENSION[path.posix.extname(file).toLowerCase()]]))
  const events = parseEvents(yamlBlock(source, 'unity:events'), '@arkzen:unity:events', assert)
  const eventNames = new Set([...events.map(event => event.name), ...BUILTIN_EVENTS])
  const ui = parseUi(project.ui, '@arkzen:unity:project.ui', assert, { hasAsset: (name, kind) => kind === 'image' && assetKinds.get(name) === 'image' })
  const custom = { declarations: new Map(), pending: [] }
  const providedFiles = planGameFreeFiles(source).plan.map(file => file.rel)
  for (const block of readNamedYamlBlocks(source, 'unity:component', { assert })) {
    const { name, ...body } = block
    assert(!custom.declarations.has(name), `Duplicate Unity component "${name}"`)
    const declaration = parseComponentDeclaration(name, body, `@arkzen:unity:component:${name}`, assert, { reserved: [...COMPONENT_TYPES], scriptExtensions: ['.cs'] })
    assert(declaration.script.startsWith('Assets/'), `@arkzen:unity:component:${name} script must be under Assets/`)
    assert(providedFiles.includes(declaration.script), `@arkzen:unity:component:${name} script "${declaration.script}" must be provided with an @arkzen:file block`)
    assert(![...custom.declarations.values()].some(other => other.class === declaration.class), `Unity component class "${declaration.class}" is used by more than one component`)
    custom.declarations.set(name, declaration)
  }

  const targets = []
  const scenes = sceneBlocks(source)
  assert(scenes.length > 0, 'At least one @arkzen:unity:scene:<name> block is required')
  const scenePaths = new Set()
  for (const scene of scenes) {
    assert(Object.keys(scene).every(key => ['name', 'path', 'nodes'].includes(key)), `Scene "${scene.name}" only supports path and nodes`)
    assert(/^[a-z][a-z0-9_-]*$/.test(scene.name), `Invalid Unity scene name "${scene.name}"`)
    scene.path ??= `Assets/Scenes/${scene.name[0].toUpperCase()}${scene.name.slice(1)}.unity`
    assert(/^Assets\/Scenes\/[a-zA-Z0-9_-]+\.unity$/.test(scene.path), `Scene "${scene.name}" path must be a safe Assets/Scenes/*.unity path`)
    assert(!scenePaths.has(scene.path), `Duplicate Unity scene path "${scene.path}"`)
    scenePaths.add(scene.path)
    assert(Array.isArray(scene.nodes) && scene.nodes.length > 0, `Scene "${scene.name}" must declare nodes`)
    const names = new Set()
    const sceneTargets = []
    for (const node of scene.nodes) validateNode(node, `scene ${scene.name} node`, assets, names, sceneTargets, 0, inputActions, custom)
    const cameras = []
    const collectCameras = nodes => {
      for (const node of nodes) {
        if (node.type === 'camera') cameras.push(node)
        collectCameras(node.children ?? [])
      }
    }
    collectCameras(scene.nodes)
    for (const { components, index, context } of custom.pending.splice(0)) {
      const declaration = custom.declarations.get(components[index].type)
      const { type, values } = parseComponentUse(components[index], declaration, `${context} component "${components[index].type}"`, assert, { nodeNames: names, assets: assetKinds, eventNames })
      components[index] = { type: 'custom', component: type, component_class: declaration.class, config_json: JSON.stringify(values) }
    }
    assert(cameras.length > 0, `Scene "${scene.name}" needs a camera`)
    assert(cameras.filter(camera => camera.main).length === 1, `Scene "${scene.name}" must have exactly one camera with main: true`)
    for (const { from, target } of sceneTargets) {
      assert(names.has(target), `${from} refers to missing camera-follow target "${target}"`)
    }
    targets.push(...sceneTargets)
  }
  assert(scenePaths.has(project.main_scene), `main_scene "${project.main_scene}" must match a declared scene path`)

  const environment = yamlBlock(source, 'unity:environment') ?? {}
  const environmentKeys = ['ambient_color', 'ambient_intensity', 'fog_enabled', 'fog_color', 'fog_density']
  for (const key of Object.keys(environment)) assert(environmentKeys.includes(key), `unity:environment has unsupported key "${key}"`)
  for (const key of ['ambient_color', 'fog_color']) {
    if (environment[key] !== undefined) assert(typeof environment[key] === 'string' && /^#[\da-f]{6}$/i.test(environment[key]), `unity:environment.${key} must be #RRGGBB`)
  }
  environment.ambient_intensity = validateNumber(environment.ambient_intensity, 'unity:environment.ambient_intensity', 1)
  environment.fog_enabled ??= false
  assert(typeof environment.fog_enabled === 'boolean', 'unity:environment.fog_enabled must be true or false')
  environment.fog_density = validateNumber(environment.fog_density, 'unity:environment.fog_density', 0.01, 0.0001)

  const exportConfig = yamlBlock(source, 'unity:export') ?? { targets: ['windows'] }
  assert(Object.keys(exportConfig).every(key => key === 'targets'), '@arkzen:unity:export only supports targets')
  assert(Array.isArray(exportConfig.targets) && exportConfig.targets.length > 0, 'unity:export.targets must list at least one target')
  assert(new Set(exportConfig.targets).size === exportConfig.targets.length, 'unity:export.targets cannot contain duplicates')
  for (const target of exportConfig.targets) assert(Object.hasOwn(EXPORT_TARGETS, target), `Unsupported Unity build target "${target}"`)

  const mainScene = scenes.find(scene => scene.path === project.main_scene)
  return { meta, project, assets, scenes, environment, exportConfig, mainScene, events, ui, mode: 'scene' }
}

function hashGuid(value) {
  return hashHex(value)
}

function unitySceneFile() {
  return `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!1 &1000
GameObject:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {fileID: 0}
  m_PrefabInstance: {fileID: 0}
  m_PrefabAsset: {fileID: 0}
  serializedVersion: 6
  m_Component:
  - component: {fileID: 1001}
  - component: {fileID: 1002}
  m_Layer: 0
  m_Name: Pluff Scene Bootstrap
  m_TagString: Untagged
  m_IsActive: 1
--- !u!4 &1001
Transform:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {fileID: 0}
  m_PrefabInstance: {fileID: 0}
  m_PrefabAsset: {fileID: 0}
  m_GameObject: {fileID: 1000}
  serializedVersion: 2
  m_LocalPosition: {x: 0, y: 0, z: 0}
  m_LocalRotation: {x: 0, y: 0, z: 0, w: 1}
  m_LocalScale: {x: 1, y: 1, z: 1}
  m_Children: []
  m_Father: {fileID: 0}
--- !u!114 &1002
MonoBehaviour:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {fileID: 0}
  m_PrefabInstance: {fileID: 0}
  m_PrefabAsset: {fileID: 0}
  m_GameObject: {fileID: 1000}
  m_Enabled: 1
  m_EditorHideFlags: 0
  m_Script: {fileID: 11500000, guid: ${SCRIPT_GUID}, type: 3}
  m_Name:
  m_EditorClassIdentifier:
  sceneKey: main
`
}

function sceneMeta(guid) {
  return `fileFormatVersion: 2\nguid: ${guid}\nDefaultImporter:\n  externalObjects: {}\n  userData:\n  assetBundleName:\n  assetBundleVariant:\n`
}

function scriptMeta(guid) {
  return `fileFormatVersion: 2\nguid: ${guid}\nMonoImporter:\n  externalObjects: {}\n  serializedVersion: 2\n  defaultReferences: []\n  executionOrder: 0\n  icon: {instanceID: 0}\n  userData:\n  assetBundleName:\n  assetBundleVariant:\n`
}

function resolveSceneAsset(tatemonoDir, source, name) {
  return resolveAssetFile(assert, tatemonoDir, source, name, 'Unity asset')
}

// Typed names for the events a Tatemono declared, so code can write PluffEvents.EnemyDied instead of a string.
function eventConstantsCs(events) {
  if (events.length === 0) return ''
  const lines = events.map(event => `${event.description ? `    // ${event.description.replace(/\s+/g, ' ')}\n` : ''}    public const string ${eventConstantName(event.name, 'pascal')} = "${event.name}";`)
  return `public static class PluffEvents\n{\n${lines.join('\n')}\n}\n\n`
}

// A scene needs the NPC system when it has an NPC with built-in behavior or when the minimap is on.
function sceneNeedsNpcSystem(nodes, ui) {
  if (ui.renderer === 'builtin' && ui.minimap.enabled) return true
  const hasBuiltInNpc = list => (list ?? []).some(node => (node.components ?? []).some(component => component.type === 'npc' && !JSON.parse(component.config_json).custom) || hasBuiltInNpc(node.children))
  return hasBuiltInNpc(nodes)
}

function runtimeScript(events = []) {
  return `using System;
using System.Collections.Generic;
using UnityEngine;

[Serializable] public sealed class PluffSceneData { public int width, height; public PluffNodeData[] nodes; public PluffEnvironmentData environment; public string ui_json; }
[Serializable] public sealed class PluffEnvironmentData { public string ambient_color; public float ambient_intensity; public bool fog_enabled; public string fog_color; public float fog_density; }
[Serializable] public sealed class PluffNodeData
{
    public string name, type, color, emission, sprite, model, projection, light_type, properties_json;
    public float[] position, rotation, scale;
    public bool main, shadows;
    public float field_of_view, orthographic_size, intensity, range, spot_angle;
    public PluffComponentData[] components;
    public PluffNodeData[] children;
}
[Serializable] public sealed class PluffZoomData { public float min_distance, max_distance, step; }
[Serializable] public sealed class PluffOrbitData { public float mouse_sensitivity, min_pitch, max_pitch; }
[Serializable] public sealed class PluffComponentData
{
    public string type, target, clip, body_type;
    public float[] size, center, axis, offset;
    public float radius, height, mass, speed, jump_height, gravity, smooth_speed, volume, gravity_scale, jump_velocity, run_multiplier, acceleration, deceleration;
    public PluffZoomData zoom;
    public PluffOrbitData orbit;
    public bool use_gravity, is_kinematic, loop, play_on_awake, camera_relative;
    public string forward, backward, left, right, up, down, jump, run;
    public string component, component_class, config_json;
}

public sealed class PluffSceneBootstrap : MonoBehaviour
{
    public string sceneKey = "main";
    readonly Dictionary<string, Transform> objects = new Dictionary<string, Transform>();
    readonly List<PluffCameraFollow> followers = new List<PluffCameraFollow>();
    readonly List<KeyValuePair<GameObject, PluffComponentData>> customs = new List<KeyValuePair<GameObject, PluffComponentData>>();
    readonly List<KeyValuePair<GameObject, string>> propertyJobs = new List<KeyValuePair<GameObject, string>>();

    void Start()
    {
        PluffGame.Clear();
        PluffPlayer.Reset();
        PluffNpc.All.Clear();
        TextAsset json = Resources.Load<TextAsset>("pluff_scenes/" + sceneKey);
        if (json == null) { Debug.LogError("Missing Unity scene DSL data: " + sceneKey); return; }
        PluffSceneData scene = JsonUtility.FromJson<PluffSceneData>(json.text);
        Screen.SetResolution(scene.width, scene.height, false);
        Application.targetFrameRate = 60;
        ApplyEnvironment(scene.environment);
        foreach (PluffNodeData node in scene.nodes) BuildNode(node, transform);
        PluffScene.Objects.Clear();
        foreach (KeyValuePair<string, Transform> entry in objects) PluffScene.Objects[entry.Key] = entry.Value;
        foreach (KeyValuePair<GameObject, PluffComponentData> custom in customs) AttachCustom(custom.Key, custom.Value);
        foreach (KeyValuePair<GameObject, string> job in propertyJobs) PluffProperties.Apply(job.Key, job.Value);
        if (!String.IsNullOrEmpty(scene.ui_json))
        {
            GameObject systemObject = new GameObject("PluffNpcSystem");
            systemObject.transform.SetParent(transform, false);
            systemObject.AddComponent<PluffNpcSystem>().Configure(scene.ui_json);
        }
        foreach (PluffCameraFollow follow in followers)
        {
            if (!objects.TryGetValue(follow.targetName, out Transform target))
                Debug.LogError("Camera follow target not found: " + follow.targetName);
            else follow.target = target;
        }
    }

    // Adds the Tatemono's own component class to the object and hands it its checked values.
    void AttachCustom(GameObject target, PluffComponentData data)
    {
        Type type = null;
        foreach (System.Reflection.Assembly assembly in AppDomain.CurrentDomain.GetAssemblies())
        {
            type = assembly.GetType(data.component_class);
            if (type != null) break;
        }
        if (type == null || !typeof(MonoBehaviour).IsAssignableFrom(type))
        {
            Debug.LogError("Custom component " + data.component + " needs a MonoBehaviour class named " + data.component_class);
            return;
        }
        Component created = target.AddComponent(type);
        IPluffComponent configurable = created as IPluffComponent;
        if (configurable != null) configurable.PluffConfigure(new PluffConfig(data.config_json));
    }

    void ApplyEnvironment(PluffEnvironmentData environment)
    {
        if (environment == null) return;
        if (ColorUtility.TryParseHtmlString(environment.ambient_color ?? "#808080", out Color ambient))
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
        RenderSettings.ambientLight = ambient;
        RenderSettings.ambientIntensity = environment.ambient_intensity;
        RenderSettings.fog = environment.fog_enabled;
        if (ColorUtility.TryParseHtmlString(environment.fog_color ?? "#808080", out Color fog)) RenderSettings.fogColor = fog;
        RenderSettings.fogMode = FogMode.Exponential;
        RenderSettings.fogDensity = environment.fog_density;
    }

    void BuildNode(PluffNodeData data, Transform parent)
    {
        GameObject gameObject = CreateObject(data);
        bool declaredCollider = data.components != null && Array.Exists(data.components, candidate =>
            candidate.type == "box_collider" || candidate.type == "sphere_collider" || candidate.type == "capsule_collider");
        Collider primitiveCollider = gameObject.GetComponent<Collider>();
        if (primitiveCollider != null && (!declaredCollider || !ColliderMatches(primitiveCollider, data.components)))
            Destroy(primitiveCollider);
        gameObject.name = data.name;
        Transform item = gameObject.transform;
        item.SetParent(parent, false);
        item.localPosition = Vector3From(data.position, Vector3.zero);
        item.localEulerAngles = Vector3From(data.rotation, Vector3.zero);
        item.localScale = Vector3From(data.scale, Vector3.one);
        objects[data.name] = item;
        if (!String.IsNullOrEmpty(data.properties_json)) propertyJobs.Add(new KeyValuePair<GameObject, string>(gameObject, data.properties_json));

        Renderer renderer = gameObject.GetComponent<Renderer>();
        if (renderer != null && !(renderer is SpriteRenderer))
        {
            Material material = new Material(Shader.Find("Standard"));
            if (ColorUtility.TryParseHtmlString(data.color ?? "#FFFFFF", out Color color)) material.color = color;
            if (!String.IsNullOrEmpty(data.emission))
            {
                if (ColorUtility.TryParseHtmlString(data.emission, out Color emission))
                {
                    material.EnableKeyword("_EMISSION");
                    material.SetColor("_EmissionColor", emission);
                }
            }
            renderer.material = material;
        }
        ApplyComponents(gameObject, data.components);
        if (data.children != null) foreach (PluffNodeData child in data.children) BuildNode(child, item);
    }

    static bool ColliderMatches(Collider collider, PluffComponentData[] components)
    {
        if (components == null) return false;
        foreach (PluffComponentData item in components)
        {
            if (item.type == "box_collider" && collider is BoxCollider) return true;
            if (item.type == "sphere_collider" && collider is SphereCollider) return true;
            if (item.type == "capsule_collider" && collider is CapsuleCollider) return true;
        }
        return false;
    }

    GameObject CreateObject(PluffNodeData data)
    {
        switch (data.type)
        {
            case "cube": return GameObject.CreatePrimitive(PrimitiveType.Cube);
            case "sphere": return GameObject.CreatePrimitive(PrimitiveType.Sphere);
            case "capsule": return GameObject.CreatePrimitive(PrimitiveType.Capsule);
            case "cylinder": return GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            case "plane": return GameObject.CreatePrimitive(PrimitiveType.Plane);
            case "quad": return GameObject.CreatePrimitive(PrimitiveType.Quad);
            case "sprite":
            {
                GameObject item = new GameObject(data.name);
                SpriteRenderer sprite = item.AddComponent<SpriteRenderer>();
                sprite.sprite = Resources.Load<Sprite>(data.sprite);
                if (sprite.sprite == null) Debug.LogError("Missing or unsupported sprite asset: " + data.sprite);
                if (ColorUtility.TryParseHtmlString(data.color ?? "#FFFFFF", out Color tint)) sprite.color = tint;
                return item;
            }
            case "model":
            {
                GameObject prefab = Resources.Load<GameObject>(data.model);
                if (prefab == null) { Debug.LogError("Missing or unsupported model asset: " + data.model); return new GameObject(data.name); }
                return Instantiate(prefab);
            }
            case "camera":
            {
                GameObject item = new GameObject(data.name);
                Camera camera = item.AddComponent<Camera>();
                camera.orthographic = data.projection == "orthographic";
                camera.fieldOfView = data.field_of_view;
                camera.orthographicSize = data.orthographic_size;
                if (ColorUtility.TryParseHtmlString(data.color ?? "#87CEEB", out Color background)) camera.backgroundColor = background;
                camera.clearFlags = CameraClearFlags.SolidColor;
                if (data.main) item.tag = "MainCamera";
                return item;
            }
            case "light":
            {
                GameObject item = new GameObject(data.name);
                Light light = item.AddComponent<Light>();
                light.type = data.light_type == "point" ? LightType.Point : data.light_type == "spot" ? LightType.Spot : LightType.Directional;
                light.intensity = data.intensity;
                light.range = data.range;
                light.spotAngle = data.spot_angle;
                light.shadows = data.shadows ? LightShadows.Soft : LightShadows.None;
                if (ColorUtility.TryParseHtmlString(data.color ?? "#FFFFFF", out Color tint)) light.color = tint;
                return item;
            }
            default: return new GameObject(data.name);
        }
    }

    void ApplyComponents(GameObject gameObject, PluffComponentData[] components)
    {
        if (components == null) return;
        foreach (PluffComponentData data in components)
        {
            switch (data.type)
            {
                case "npc":
                {
                    PluffNpc npc = gameObject.AddComponent<PluffNpc>();
                    npc.Configure(data.config_json);
                    break;
                }
                case "custom":
                    customs.Add(new KeyValuePair<GameObject, PluffComponentData>(gameObject, data));
                    break;
                case "box_collider":
                {
                    BoxCollider collider = gameObject.GetComponent<BoxCollider>() ?? gameObject.AddComponent<BoxCollider>();
                    collider.size = Vector3From(data.size, Vector3.one);
                    collider.center = Vector3From(data.center, Vector3.zero);
                    break;
                }
                case "sphere_collider":
                {
                    SphereCollider collider = gameObject.GetComponent<SphereCollider>() ?? gameObject.AddComponent<SphereCollider>();
                    collider.radius = data.radius;
                    collider.center = Vector3From(data.center, Vector3.zero);
                    break;
                }
                case "capsule_collider":
                {
                    CapsuleCollider collider = gameObject.GetComponent<CapsuleCollider>() ?? gameObject.AddComponent<CapsuleCollider>();
                    collider.radius = data.radius;
                    collider.height = data.height;
                    collider.center = Vector3From(data.center, Vector3.zero);
                    break;
                }
                case "rigidbody":
                {
                    Rigidbody body = gameObject.AddComponent<Rigidbody>();
                    body.mass = data.mass;
                    body.useGravity = data.use_gravity;
                    body.isKinematic = data.is_kinematic;
                    break;
                }
                case "character_controller":
                {
                    CharacterController controller = gameObject.AddComponent<CharacterController>();
                    PluffCharacterController movement = gameObject.AddComponent<PluffCharacterController>();
                    movement.controller = controller;
                    PluffPlayer.Register(movement);
                    movement.speed = data.speed;
                    movement.jumpHeight = data.jump_height;
                    movement.gravity = data.gravity;
                    movement.cameraRelative = data.camera_relative;
                    movement.forwardKey = PluffKeys.Parse(data.forward);
                    movement.backwardKey = PluffKeys.Parse(data.backward);
                    movement.leftKey = PluffKeys.Parse(data.left);
                    movement.rightKey = PluffKeys.Parse(data.right);
                    movement.jumpKey = PluffKeys.Parse(data.jump);
                    movement.runMultiplier = data.run_multiplier;
                    movement.acceleration = data.acceleration;
                    movement.deceleration = data.deceleration;
                    if (data.run_multiplier > 0 && !string.IsNullOrEmpty(data.run)) movement.runKey = PluffKeys.Parse(data.run);
                    break;
                }
                case "rotate":
                {
                    PluffRotate rotate = gameObject.AddComponent<PluffRotate>();
                    rotate.axis = Vector3From(data.axis, Vector3.up);
                    rotate.speed = data.speed;
                    break;
                }
                case "camera_follow":
                {
                    PluffCameraFollow follow = gameObject.AddComponent<PluffCameraFollow>();
                    follow.targetName = data.target;
                    follow.offset = Vector3From(data.offset, new Vector3(0, 4, -7));
                    follow.smoothSpeed = data.smooth_speed;
                    if (data.zoom != null && data.zoom.step > 0)
                    {
                        follow.zoomMin = data.zoom.min_distance;
                        follow.zoomMax = data.zoom.max_distance;
                        follow.zoomStep = data.zoom.step;
                    }
                    if (data.orbit != null && data.orbit.mouse_sensitivity > 0)
                    {
                        follow.orbitSensitivity = data.orbit.mouse_sensitivity;
                        follow.orbitMinPitch = data.orbit.min_pitch;
                        follow.orbitMaxPitch = data.orbit.max_pitch;
                    }
                    followers.Add(follow);
                    break;
                }
                case "audio_source":
                {
                    AudioSource audio = gameObject.AddComponent<AudioSource>();
                    audio.clip = Resources.Load<AudioClip>(data.clip);
                    audio.volume = data.volume;
                    audio.loop = data.loop;
                    audio.playOnAwake = data.play_on_awake;
                    if (audio.clip == null) Debug.LogError("Missing or unsupported audio asset: " + data.clip);
                    break;
                }
                case "box_collider_2d":
                {
                    BoxCollider2D collider = gameObject.AddComponent<BoxCollider2D>();
                    collider.size = Vector2From(data.size, Vector2.one);
                    collider.offset = Vector2From(data.offset, Vector2.zero);
                    break;
                }
                case "circle_collider_2d":
                {
                    CircleCollider2D collider = gameObject.AddComponent<CircleCollider2D>();
                    collider.radius = data.radius;
                    collider.offset = Vector2From(data.offset, Vector2.zero);
                    break;
                }
                case "rigidbody_2d":
                {
                    Rigidbody2D body = gameObject.AddComponent<Rigidbody2D>();
                    body.bodyType = data.body_type == "kinematic" ? RigidbodyType2D.Kinematic : data.body_type == "static" ? RigidbodyType2D.Static : RigidbodyType2D.Dynamic;
                    body.gravityScale = data.gravity_scale;
                    break;
                }
                case "top_down_controller_2d":
                {
                    PluffTopDownController2D movement = gameObject.AddComponent<PluffTopDownController2D>();
                    movement.body = gameObject.GetComponent<Rigidbody2D>();
                    PluffPlayer.Register(movement);
                    movement.speed = data.speed;
                    movement.upKey = PluffKeys.Parse(data.up);
                    movement.downKey = PluffKeys.Parse(data.down);
                    movement.leftKey = PluffKeys.Parse(data.left);
                    movement.rightKey = PluffKeys.Parse(data.right);
                    break;
                }
                case "platform_controller_2d":
                {
                    PluffPlatformController2D movement = gameObject.AddComponent<PluffPlatformController2D>();
                    movement.body = gameObject.GetComponent<Rigidbody2D>();
                    PluffPlayer.Register(movement);
                    movement.speed = data.speed;
                    movement.jumpVelocity = data.jump_velocity;
                    movement.leftKey = PluffKeys.Parse(data.left);
                    movement.rightKey = PluffKeys.Parse(data.right);
                    movement.jumpKey = PluffKeys.Parse(data.jump);
                    break;
                }
            }
        }
    }

    static Vector3 Vector3From(float[] values, Vector3 fallback)
    {
        return values != null && values.Length == 3 ? new Vector3(values[0], values[1], values[2]) : fallback;
    }

    static Vector2 Vector2From(float[] values, Vector2 fallback)
    {
        return values != null && values.Length == 2 ? new Vector2(values[0], values[1]) : fallback;
    }
}

public sealed class PluffRotate : MonoBehaviour
{
    public Vector3 axis = Vector3.up;
    public float speed = 45;
    void Update() { transform.Rotate(axis, speed * Time.deltaTime, Space.Self); }
}

// Applies the properties a Tatemono set on an object. Each target is "GameObject" or the class name of a
// component on the object; each property is set by reflection, so any public property or field the engine
// exposes can be set. Something that cannot be found or converted is logged as a warning and skipped.
public static class PluffProperties
{
    public static void Apply(GameObject target, string json)
    {
        Dictionary<string, object> groups = null;
        try { groups = PluffJson.Parse(json) as Dictionary<string, object>; }
        catch (Exception error) { Debug.LogError("Invalid properties on " + target.name + ": " + error.Message); }
        if (groups == null) return;
        foreach (KeyValuePair<string, object> group in groups)
        {
            Dictionary<string, object> members = group.Value as Dictionary<string, object>;
            if (members == null) continue;
            object owner = FindOwner(target, group.Key);
            if (owner == null)
            {
                Debug.LogWarning("Object " + target.name + " has no " + group.Key + " to set properties on");
                continue;
            }
            foreach (KeyValuePair<string, object> member in members) SetMember(owner, member.Key, member.Value, target.name);
        }
    }

    static object FindOwner(GameObject target, string typeName)
    {
        if (typeName == "GameObject") return target;
        foreach (Component component in target.GetComponents<Component>())
        {
            if (component != null && component.GetType().Name == typeName) return component;
        }
        return null;
    }

    static void SetMember(object owner, string name, object raw, string objectName)
    {
        Type type = owner.GetType();
        System.Reflection.BindingFlags flags = System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.Public;
        try
        {
            System.Reflection.PropertyInfo property = type.GetProperty(name, flags);
            if (property != null && property.CanWrite && property.GetIndexParameters().Length == 0)
            {
                object converted;
                if (TryConvert(raw, property.PropertyType, out converted)) property.SetValue(owner, converted, null);
                else Debug.LogWarning("Cannot set " + type.Name + "." + name + " on " + objectName + " from this value");
                return;
            }
            System.Reflection.FieldInfo field = type.GetField(name, flags);
            if (field != null)
            {
                object converted;
                if (TryConvert(raw, field.FieldType, out converted)) field.SetValue(owner, converted);
                else Debug.LogWarning("Cannot set " + type.Name + "." + name + " on " + objectName + " from this value");
                return;
            }
        }
        catch (Exception error)
        {
            Debug.LogWarning("Setting " + type.Name + "." + name + " on " + objectName + " failed: " + error.Message);
            return;
        }
        Debug.LogWarning("No settable property " + name + " on " + type.Name + " of " + objectName);
    }

    static bool IsNumbers(List<object> list, int count)
    {
        if (list == null || list.Count != count) return false;
        foreach (object item in list) { if (!(item is double)) return false; }
        return true;
    }

    static float F(List<object> list, int index) { return (float)(double)list[index]; }

    static bool TryConvert(object raw, Type type, out object result)
    {
        result = null;
        if (raw == null) return !type.IsValueType;
        List<object> list = raw as List<object>;
        if (type == typeof(string)) { result = raw as string; return result != null; }
        if (type == typeof(bool)) { if (raw is bool) { result = raw; return true; } return false; }
        if (type.IsEnum)
        {
            string label = raw as string;
            if (label != null)
            {
                try { result = Enum.Parse(type, label, true); return true; }
                catch (ArgumentException) { return false; }
            }
            if (raw is double) { result = Enum.ToObject(type, (int)Math.Round((double)raw)); return true; }
            return false;
        }
        if (type == typeof(Color))
        {
            Color color;
            string hex = raw as string;
            if (hex != null && ColorUtility.TryParseHtmlString(hex, out color)) { result = color; return true; }
            if (IsNumbers(list, 3)) { result = new Color(F(list, 0), F(list, 1), F(list, 2), 1f); return true; }
            if (IsNumbers(list, 4)) { result = new Color(F(list, 0), F(list, 1), F(list, 2), F(list, 3)); return true; }
            return false;
        }
        if (type == typeof(Vector2)) { if (!IsNumbers(list, 2)) return false; result = new Vector2(F(list, 0), F(list, 1)); return true; }
        if (type == typeof(Vector3)) { if (!IsNumbers(list, 3)) return false; result = new Vector3(F(list, 0), F(list, 1), F(list, 2)); return true; }
        if (type == typeof(Vector4)) { if (!IsNumbers(list, 4)) return false; result = new Vector4(F(list, 0), F(list, 1), F(list, 2), F(list, 3)); return true; }
        if (type == typeof(Quaternion)) { if (!IsNumbers(list, 3)) return false; result = Quaternion.Euler(F(list, 0), F(list, 1), F(list, 2)); return true; }
        if (type.IsPrimitive)
        {
            if (!(raw is double)) return false;
            result = Convert.ChangeType((double)raw, type, System.Globalization.CultureInfo.InvariantCulture);
            return true;
        }
        if (typeof(UnityEngine.Object).IsAssignableFrom(type))
        {
            string asset = raw as string;
            if (asset == null) return false;
            result = Resources.Load(asset, type);
            return result != null;
        }
        return false;
    }
}

// Game-wide events. Components and the Tatemono's own code emit and listen by name. Names that were never
// declared in the events block work too; declaring them only adds typed constants and DSL checks.
public static class PluffGame
{
    static readonly Dictionary<string, List<Action<Dictionary<string, object>>>> listeners = new Dictionary<string, List<Action<Dictionary<string, object>>>>();

    public static void On(string name, Action<Dictionary<string, object>> handler)
    {
        List<Action<Dictionary<string, object>>> list;
        if (!listeners.TryGetValue(name, out list))
        {
            list = new List<Action<Dictionary<string, object>>>();
            listeners[name] = list;
        }
        if (!list.Contains(handler)) list.Add(handler);
    }

    public static void Off(string name, Action<Dictionary<string, object>> handler)
    {
        List<Action<Dictionary<string, object>>> list;
        if (listeners.TryGetValue(name, out list)) list.Remove(handler);
    }

    public static void Emit(string name, Dictionary<string, object> data = null)
    {
        List<Action<Dictionary<string, object>>> list;
        if (!listeners.TryGetValue(name, out list)) return;
        Dictionary<string, object> payload = data ?? new Dictionary<string, object>();
        foreach (Action<Dictionary<string, object>> handler in list.ToArray())
        {
            try { handler(payload); }
            catch (Exception error) { Debug.LogException(error); }
        }
    }

    // Drops every listener. The scene loader calls it first, so listeners from a previous load do not pile up.
    public static void Clear() { listeners.Clear(); }
}

public interface IPluffComponent
{
    void PluffConfigure(PluffConfig config);
}

public static class PluffScene
{
    public static readonly Dictionary<string, Transform> Objects = new Dictionary<string, Transform>();
    public static GameObject Find(string name)
    {
        Transform item;
        return Objects.TryGetValue(name, out item) ? item.gameObject : null;
    }
}

public sealed class PluffConfig
{
    readonly Dictionary<string, object> values;

    public PluffConfig(string json)
    {
        Dictionary<string, object> parsed = null;
        try { parsed = PluffJson.Parse(json) as Dictionary<string, object>; }
        catch (Exception error) { Debug.LogError("Invalid custom component data: " + error.Message); }
        values = parsed ?? new Dictionary<string, object>();
    }

    public IEnumerable<string> Keys { get { return values.Keys; } }
    public bool Has(string name) { return values.ContainsKey(name); }
    public object GetRaw(string name) { object value; return values.TryGetValue(name, out value) ? value : null; }
    public float GetNumber(string name, float fallback = 0f) { object value = GetRaw(name); return value is double ? (float)(double)value : fallback; }
    public int GetInt(string name, int fallback = 0) { object value = GetRaw(name); return value is double ? (int)Math.Round((double)value) : fallback; }
    public bool GetBool(string name, bool fallback = false) { object value = GetRaw(name); return value is bool ? (bool)value : fallback; }
    public string GetString(string name, string fallback = "") { return GetRaw(name) as string ?? fallback; }
    public Color GetColor(string name, Color fallback)
    {
        Color color;
        return ColorUtility.TryParseHtmlString(GetRaw(name) as string ?? "", out color) ? color : fallback;
    }
    public Vector2 GetVector2(string name, Vector2 fallback)
    {
        List<object> list = GetRaw(name) as List<object>;
        return list != null && list.Count == 2 ? new Vector2(ToFloat(list[0]), ToFloat(list[1])) : fallback;
    }
    public Vector3 GetVector3(string name, Vector3 fallback)
    {
        List<object> list = GetRaw(name) as List<object>;
        return list != null && list.Count == 3 ? new Vector3(ToFloat(list[0]), ToFloat(list[1]), ToFloat(list[2])) : fallback;
    }
    public List<object> GetList(string name) { return GetRaw(name) as List<object> ?? new List<object>(); }
    public GameObject GetNode(string name) { string target = GetRaw(name) as string; return target == null ? null : PluffScene.Find(target); }
    public List<GameObject> GetNodes(string name)
    {
        List<GameObject> result = new List<GameObject>();
        foreach (object item in GetList(name)) { string target = item as string; if (target != null) result.Add(PluffScene.Find(target)); }
        return result;
    }
    public T GetAsset<T>(string name) where T : UnityEngine.Object { string asset = GetRaw(name) as string; return asset == null ? null : Resources.Load<T>(asset); }
    public List<T> GetAssets<T>(string name) where T : UnityEngine.Object
    {
        List<T> result = new List<T>();
        foreach (object item in GetList(name)) { string asset = item as string; if (asset != null) result.Add(Resources.Load<T>(asset)); }
        return result;
    }
    static float ToFloat(object value) { return value is double ? (float)(double)value : 0f; }
}

// Small JSON reader for custom component data: objects become Dictionary<string, object>, arrays List<object>,
// numbers double, plus string, bool and null.
public static class PluffJson
{
    public static object Parse(string json)
    {
        if (string.IsNullOrEmpty(json)) return null;
        int index = 0;
        return ReadValue(json, ref index);
    }

    static void SkipSpace(string json, ref int index) { while (index < json.Length && char.IsWhiteSpace(json[index])) index++; }

    static void Expect(string json, ref int index, char expected)
    {
        if (index >= json.Length || json[index] != expected) throw new FormatException("Expected " + expected + " at position " + index);
        index++;
    }

    static object ReadValue(string json, ref int index)
    {
        SkipSpace(json, ref index);
        if (index >= json.Length) throw new FormatException("Unexpected end of JSON");
        char c = json[index];
        if (c == '{') return ReadObject(json, ref index);
        if (c == '[') return ReadArray(json, ref index);
        if (c == '"') return ReadString(json, ref index);
        if (string.CompareOrdinal(json, index, "true", 0, 4) == 0) { index += 4; return true; }
        if (string.CompareOrdinal(json, index, "false", 0, 5) == 0) { index += 5; return false; }
        if (string.CompareOrdinal(json, index, "null", 0, 4) == 0) { index += 4; return null; }
        return ReadNumber(json, ref index);
    }

    static Dictionary<string, object> ReadObject(string json, ref int index)
    {
        Dictionary<string, object> result = new Dictionary<string, object>();
        Expect(json, ref index, '{');
        SkipSpace(json, ref index);
        if (index < json.Length && json[index] == '}') { index++; return result; }
        while (true)
        {
            SkipSpace(json, ref index);
            string key = ReadString(json, ref index);
            SkipSpace(json, ref index);
            Expect(json, ref index, ':');
            result[key] = ReadValue(json, ref index);
            SkipSpace(json, ref index);
            if (index < json.Length && json[index] == ',') { index++; continue; }
            Expect(json, ref index, '}');
            return result;
        }
    }

    static List<object> ReadArray(string json, ref int index)
    {
        List<object> result = new List<object>();
        Expect(json, ref index, '[');
        SkipSpace(json, ref index);
        if (index < json.Length && json[index] == ']') { index++; return result; }
        while (true)
        {
            result.Add(ReadValue(json, ref index));
            SkipSpace(json, ref index);
            if (index < json.Length && json[index] == ',') { index++; continue; }
            Expect(json, ref index, ']');
            return result;
        }
    }

    static string ReadString(string json, ref int index)
    {
        Expect(json, ref index, '"');
        System.Text.StringBuilder builder = new System.Text.StringBuilder();
        while (index < json.Length)
        {
            char c = json[index++];
            if (c == '"') return builder.ToString();
            if (c != (char)92) { builder.Append(c); continue; }
            if (index >= json.Length) break;
            char escaped = json[index++];
            switch (escaped)
            {
                case 'n': builder.Append((char)10); break;
                case 't': builder.Append((char)9); break;
                case 'r': builder.Append((char)13); break;
                case 'b': builder.Append((char)8); break;
                case 'f': builder.Append((char)12); break;
                case 'u':
                    builder.Append((char)Convert.ToInt32(json.Substring(index, 4), 16));
                    index += 4;
                    break;
                default: builder.Append(escaped); break;
            }
        }
        throw new FormatException("Unterminated string in JSON");
    }

    static double ReadNumber(string json, ref int index)
    {
        int start = index;
        while (index < json.Length && "+-0123456789.eE".IndexOf(json[index]) >= 0) index++;
        if (index == start) throw new FormatException("Unexpected character at position " + index);
        return double.Parse(json.Substring(start, index - start), System.Globalization.CultureInfo.InvariantCulture);
    }
}

${npcRuntimeCs()}${eventConstantsCs(events)}public static class PluffKeys
{
    public static KeyCode[] Parse(string list)
    {
        string[] parts = list.Split(',');
        KeyCode[] keys = new KeyCode[parts.Length];
        for (int i = 0; i < parts.Length; i++) keys[i] = Enum.Parse<KeyCode>(parts[i].Trim());
        return keys;
    }
    public static bool Held(KeyCode[] keys)
    {
        foreach (KeyCode key in keys) if (Input.GetKey(key)) return true;
        return false;
    }
    public static bool Pressed(KeyCode[] keys)
    {
        foreach (KeyCode key in keys) if (Input.GetKeyDown(key)) return true;
        return false;
    }
}

public sealed class PluffCameraFollow : MonoBehaviour
{
    public string targetName;
    public Transform target;
    public Vector3 offset = new Vector3(0, 4, -7);
    public float smoothSpeed = 8;
    public float zoomMin, zoomMax, zoomStep, currentDistance;
    public float orbitSensitivity, orbitMinPitch, orbitMaxPitch;
    float orbitYaw, orbitPitch;
    bool orbitReady;
    Vector3 lastMouse;
    void LateUpdate()
    {
        if (target == null) return;
        Vector3 activeOffset = offset;
        float distance = offset.magnitude;
        if (zoomStep > 0)
        {
            if (currentDistance <= 0) currentDistance = Mathf.Clamp(offset.magnitude, zoomMin, zoomMax);
            currentDistance = Mathf.Clamp(currentDistance - Input.mouseScrollDelta.y * zoomStep, zoomMin, zoomMax);
            distance = currentDistance;
            activeOffset = offset.normalized * currentDistance;
        }
        if (orbitSensitivity > 0)
        {
            if (!orbitReady)
            {
                orbitPitch = Mathf.Acos(Mathf.Clamp(offset.y / Mathf.Max(offset.magnitude, 0.0001f), -1f, 1f));
                orbitYaw = Mathf.Atan2(offset.x, offset.z);
                lastMouse = Input.mousePosition;
                orbitReady = true;
            }
            Vector3 mouse = Input.mousePosition;
            if (Input.GetMouseButton(1))
            {
                Vector3 delta = mouse - lastMouse;
                orbitYaw -= delta.x * orbitSensitivity;
                orbitPitch = Mathf.Clamp(orbitPitch + delta.y * orbitSensitivity, orbitMinPitch, orbitMaxPitch);
            }
            lastMouse = mouse;
            activeOffset = new Vector3(Mathf.Sin(orbitPitch) * Mathf.Sin(orbitYaw), Mathf.Cos(orbitPitch), Mathf.Sin(orbitPitch) * Mathf.Cos(orbitYaw)) * distance;
        }
        transform.position = Vector3.Lerp(transform.position, target.position + activeOffset, smoothSpeed * Time.deltaTime);
        transform.LookAt(target);
    }
}

public sealed class PluffCharacterController : MonoBehaviour
{
    public CharacterController controller;
    public float speed = 5, jumpHeight = 1.5f, gravity = -20;
    public bool cameraRelative;
    public KeyCode[] forwardKey = { KeyCode.W }, backwardKey = { KeyCode.S }, leftKey = { KeyCode.A }, rightKey = { KeyCode.D }, jumpKey = { KeyCode.Space };
    public KeyCode[] runKey = new KeyCode[0];
    public float runMultiplier, acceleration, deceleration;
    Vector3 horizontalVelocity;
    float verticalSpeed;
    void Update()
    {
        if (controller.isGrounded)
        {
            verticalSpeed = -1;
            if (PluffKeys.Pressed(jumpKey)) verticalSpeed = Mathf.Sqrt(jumpHeight * -2 * gravity);
        }
        verticalSpeed += gravity * Time.deltaTime;
        Vector3 direction = new Vector3((PluffKeys.Held(rightKey) ? 1 : 0) - (PluffKeys.Held(leftKey) ? 1 : 0), 0,
            (PluffKeys.Held(forwardKey) ? 1 : 0) - (PluffKeys.Held(backwardKey) ? 1 : 0));
        if (cameraRelative && Camera.main != null)
        {
            Vector3 forward = Camera.main.transform.forward;
            forward.y = 0;
            forward.Normalize();
            Vector3 right = Camera.main.transform.right;
            right.y = 0;
            right.Normalize();
            direction = right * direction.x + forward * direction.z;
        }
        direction = direction.normalized;
        float targetSpeed = speed;
        if (runMultiplier > 0 && runKey.Length > 0 && PluffKeys.Held(runKey)) targetSpeed *= runMultiplier;
        Vector3 desired = direction * targetSpeed;
        float rate = desired.sqrMagnitude > 0.0001f ? acceleration : deceleration;
        horizontalVelocity = rate > 0 ? Vector3.MoveTowards(horizontalVelocity, desired, rate * Time.deltaTime) : desired;
        controller.Move((horizontalVelocity + Vector3.up * verticalSpeed) * Time.deltaTime);
    }
}

public sealed class PluffTopDownController2D : MonoBehaviour
{
    public Rigidbody2D body;
    public float speed = 5;
    public KeyCode[] upKey = { KeyCode.W }, downKey = { KeyCode.S }, leftKey = { KeyCode.A }, rightKey = { KeyCode.D };
    void FixedUpdate()
    {
        Vector2 direction = new Vector2((PluffKeys.Held(rightKey) ? 1 : 0) - (PluffKeys.Held(leftKey) ? 1 : 0),
            (PluffKeys.Held(upKey) ? 1 : 0) - (PluffKeys.Held(downKey) ? 1 : 0)).normalized;
        body.linearVelocity = direction * speed;
    }
}

public sealed class PluffPlatformController2D : MonoBehaviour
{
    public Rigidbody2D body;
    public float speed = 5, jumpVelocity = 8;
    public KeyCode[] leftKey = { KeyCode.A }, rightKey = { KeyCode.D }, jumpKey = { KeyCode.Space };
    bool jumpRequested;
    void Update() { if (PluffKeys.Pressed(jumpKey)) jumpRequested = true; }
    void FixedUpdate()
    {
        Vector2 velocity = body.linearVelocity;
        velocity.x = ((PluffKeys.Held(rightKey) ? 1 : 0) - (PluffKeys.Held(leftKey) ? 1 : 0)) * speed;
        if (jumpRequested && body.IsTouchingLayers()) velocity.y = jumpVelocity;
        jumpRequested = false;
        body.linearVelocity = velocity;
    }
}
`
}

function buildScript(model) {
  const methods = model.exportConfig.targets.map(target => {
    const config = EXPORT_TARGETS[target]
    const ext = config.extension
    const targetName = target[0].toUpperCase() + target.slice(1)
    const executable = `${model.meta.name}${ext}`
    return `    public static void Build${targetName}() => Build(BuildTarget.${config.target}, "Build/${target}/${executable}");`
  }).join('\n')
  return `using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

public static class PluffBuild
{
${methods}

    static void Build(BuildTarget target, string relativeOutput)
    {
        string output = Path.GetFullPath(relativeOutput);
        Directory.CreateDirectory(Path.GetDirectoryName(output));
        BuildReport report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { ${model.scenes.map(scene => `"${scene.path}"`).join(', ')} },
            locationPathName = output,
            target = target,
            options = BuildOptions.None
        });
        if (report.summary.result != BuildResult.Succeeded)
            throw new System.Exception("Unity build failed: " + report.summary.result);
        Debug.Log("Pluff build created: " + output);
    }
}
`
}

function buildSettings(model) {
  const scenes = model.scenes.map(scene => {
    const guid = hashGuid(`scene:${scene.path}`)
    return `  - enabled: 1\n    path: ${scene.path}\n    guid: ${guid}`
  }).join('\n')
  return `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!1045 &1
EditorBuildSettings:
  m_ObjectHideFlags: 0
  serializedVersion: 2
  m_Scenes:
${scenes}
  m_configObjects: {}
`
}

function workflowFile(model) {
  const firstTarget = model.exportConfig.targets[0]
  const target = EXPORT_TARGETS[firstTarget]
  return `name: Unity build

on:
  workflow_dispatch:
  push:
    paths:
      - "Assets/**"
      - "Packages/**"
      - "ProjectSettings/**"
      - ".github/workflows/unity-build.yml"

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: game-ci/unity-builder@v4
        env:
          UNITY_LICENSE: \${{ secrets.UNITY_LICENSE }}
        with:
          projectPath: .
          unityVersion: ${model.project.unity_version}
          targetPlatform: ${target.target}
          buildsPath: build
      - uses: actions/upload-artifact@v4
        with:
          name: ${model.meta.name}-${firstTarget}
          path: build
`
}

export function writeUnitySceneProject(model, tatemonoDir, outputDir) {
  const assetsDir = path.join(outputDir, 'Assets')
  const resourcesDir = path.join(assetsDir, 'Resources')
  const sceneDataDir = path.join(resourcesDir, 'pluff_scenes')
  const scenesDir = path.join(assetsDir, 'Scenes')
  const scriptsDir = path.join(assetsDir, 'Scripts')
  const editorDir = path.join(assetsDir, 'Editor')
  for (const directory of [sceneDataDir, scenesDir, scriptsDir, editorDir, path.join(outputDir, 'Packages'), path.join(outputDir, 'ProjectSettings'), path.join(outputDir, '.github', 'workflows')]) fs.mkdirSync(directory, { recursive: true })

  for (const [name, source] of model.assets) {
    const sourcePath = resolveSceneAsset(tatemonoDir, source, name)
    const destination = path.join(resourcesDir, `${name}${path.extname(sourcePath)}`)
    fs.mkdirSync(path.dirname(destination), { recursive: true })
    fs.copyFileSync(sourcePath, destination)
  }

  for (const scene of model.scenes) {
    const key = scene.name
    fs.writeFileSync(path.join(sceneDataDir, `${key}.json`), JSON.stringify({
      width: model.project.width,
      height: model.project.height,
      nodes: scene.nodes,
      environment: model.environment,
      ...(sceneNeedsNpcSystem(scene.nodes, model.ui) ? { ui_json: JSON.stringify(model.ui) } : {}),
    }, null, 2) + '\n', 'utf8')
    const outputScene = path.join(outputDir, ...scene.path.split('/'))
    fs.mkdirSync(path.dirname(outputScene), { recursive: true })
    const guid = hashGuid(`scene:${scene.path}`)
    fs.writeFileSync(outputScene, unitySceneFile().replace('sceneKey: main', `sceneKey: ${key}`), 'utf8')
    fs.writeFileSync(`${outputScene}.meta`, sceneMeta(guid), 'utf8')
  }

  fs.writeFileSync(path.join(scriptsDir, 'PluffSceneBootstrap.cs'), runtimeScript(model.events), 'utf8')
  fs.writeFileSync(path.join(scriptsDir, 'PluffSceneBootstrap.cs.meta'), scriptMeta(SCRIPT_GUID), 'utf8')
  fs.writeFileSync(path.join(editorDir, 'PluffBuild.cs'), buildScript(model), 'utf8')
  fs.writeFileSync(path.join(editorDir, 'PluffBuild.cs.meta'), scriptMeta(hashGuid('pluff-build-script')), 'utf8')
  const dependencies = { 'com.unity.modules.physics': '1.0.0', 'com.unity.modules.physics2d': '1.0.0', 'com.unity.modules.audio': '1.0.0', 'com.unity.modules.jsonserialize': '1.0.0' }
  if ([...model.assets.values()].some(asset => path.extname(asset).toLowerCase() === '.svg')) dependencies['com.unity.vectorgraphics'] = '2.0.0-preview.25'
  fs.writeFileSync(path.join(outputDir, 'Packages', 'manifest.json'), JSON.stringify({ dependencies }, null, 2) + '\n', 'utf8')
  fs.writeFileSync(path.join(outputDir, 'ProjectSettings', 'ProjectVersion.txt'), `m_EditorVersion: ${model.project.unity_version}\n`, 'utf8')
  fs.writeFileSync(path.join(outputDir, 'ProjectSettings', 'EditorBuildSettings.asset'), buildSettings(model), 'utf8')
  fs.writeFileSync(path.join(outputDir, '.gitignore'), 'Library/\nTemp/\nObj/\nBuild/\nLogs/\nUserSettings/\n.vs/\n*.csproj\n*.sln\n', 'utf8')
  fs.writeFileSync(path.join(outputDir, 'README.md'), `# ${model.project.name}

Generated Unity ${model.project.unity_version} scene-based game.

Open this folder in Unity Hub, let Unity import the assets, and open
\`${model.project.main_scene}\`. Press Play to instantiate the scene graph
declared in \`Resources/pluff_scenes/\`. The hierarchy, primitive meshes,
materials, cameras, lights, colliders, rigidbodies, character controller,
camera follow, rotation, and audio sources are generated from the Tatemono DSL.
Built-in 2D Rigidbody/Collider components, top-down and platformer controls,
and sprite assets are supported alongside 3D physics and controllers.

Export targets: ${model.exportConfig.targets.join(', ')}. Use
\`PluffBuild.Build${model.exportConfig.targets[0][0].toUpperCase()}${model.exportConfig.targets[0].slice(1)}\`
from Unity batch mode to build the first target.

The generated project includes a GameCI workflow. Add the Unity license as the
repository secret \`UNITY_LICENSE\` before using it.
`, 'utf8')
  fs.writeFileSync(path.join(outputDir, '.github', 'workflows', 'unity-build.yml'), workflowFile(model), 'utf8')
  return { scene: model.project.main_scene, copiedAssetCount: model.assets.size }
}

export function parseUnitySceneTatemono(source, tatemonoPath) {
  return parseSceneTatemono(source, tatemonoPath)
}
