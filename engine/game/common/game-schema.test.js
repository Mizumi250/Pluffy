import assert from 'node:assert/strict'
import test from 'node:test'
import { parseNpc, parseSpawn, parseStyle, parseUi } from './game-schema.js'

const check = (ok, message) => { if (!ok) throw new Error(message) }
const ASSETS = { panel: 'image', ring: 'image', icon: 'image', pixel_font: 'font' }
const hasAsset = (name, kind) => ASSETS[name] === kind

test('an npc gets the Godot world defaults when only a dialogue is given', () => {
  const npc = parseNpc({ type: 'npc', dialogue: ['Hello.', 'Bye.'], wander: true }, 'npc', check)
  assert.deepEqual(npc.dialogue, [['Hello.', 'Bye.']])
  assert.equal(npc.interact_radius, 1.2)
  assert.equal(npc.interact_action, 'interact')
  assert.deepEqual(npc.wander, { radius: 4, speed: 1.5, wait_min: 1, wait_max: 4, idle_chance: 0.25 })
  assert.equal(npc.custom, false)
})

test('an npc is stationary unless wander is set, and every wander value can be changed', () => {
  assert.equal(parseNpc({ dialogue: ['Hi'] }, 'npc', check).wander, null)
  assert.equal(parseNpc({ dialogue: ['Hi'], wander: false }, 'npc', check).wander, null)
  const wander = parseNpc({ dialogue: ['Hi'], wander: { radius: 9, speed: 3, wait_min: 0.5, wait_max: 2, idle_chance: 0 } }, 'npc', check).wander
  assert.deepEqual(wander, { radius: 9, speed: 3, wait_min: 0.5, wait_max: 2, idle_chance: 0 })
})

test('an npc takes several conversations, several names, an id and an event name', () => {
  const npc = parseNpc({ id: 'elder_1', name: ['Maren', 'Tobin'], dialogue: [['A'], ['B', 'C']], on_interact: 'met_elder' }, 'npc', check)
  assert.deepEqual(npc.dialogue, [['A'], ['B', 'C']])
  assert.deepEqual(npc.names, ['Maren', 'Tobin'])
  assert.equal(npc.id, 'elder_1')
  assert.equal(npc.on_interact, 'met_elder')
})

test('interact_action must name a declared input action when it is set', () => {
  const inputActions = { talk: ['E'] }
  assert.equal(parseNpc({ dialogue: ['Hi'], interact_action: 'talk' }, 'npc', check, { inputActions }).interact_action, 'talk')
  assert.throws(() => parseNpc({ dialogue: ['Hi'], interact_action: 'chat' }, 'npc', check, { inputActions }), /interact_action must name a declared input action/)
})

test('a custom npc is registered with no built-in behavior and rejects settings nothing would use', () => {
  const npc = parseNpc({ custom: true, id: 'guard', name: 'Guard', on_interact: 'guard_talked' }, 'npc', check)
  assert.deepEqual(npc, { custom: true, id: 'guard', names: ['Guard'], on_interact: 'guard_talked' })
  for (const field of ['dialogue', 'wander', 'interact_radius', 'interact_action']) {
    assert.throws(() => parseNpc({ custom: true, [field]: field === 'dialogue' ? ['x'] : 1 }, 'npc', check), new RegExp(`${field} cannot be set on a custom npc`))
  }
})

test('rejects invalid npc settings', () => {
  assert.throws(() => parseNpc({}, 'npc', check), /dialogue must be a non-empty list/)
  assert.throws(() => parseNpc({ dialogue: [] }, 'npc', check), /dialogue must be a non-empty list/)
  assert.throws(() => parseNpc({ dialogue: ['ok', ''] }, 'npc', check), /lines must be non-empty strings/)
  assert.throws(() => parseNpc({ dialogue: ['Hi'], mood: 'sad' }, 'npc', check), /has unsupported key "mood"/)
  assert.throws(() => parseNpc({ dialogue: ['Hi'], interact_radius: 0 }, 'npc', check), /interact_radius must be a number greater than 0/)
  assert.throws(() => parseNpc({ dialogue: ['Hi'], wander: { wait_min: 3, wait_max: 1 } }, 'npc', check), /wait_max must be a number of at least 3/)
  assert.throws(() => parseNpc({ dialogue: ['Hi'], wander: { idle_chance: 2 } }, 'npc', check), /idle_chance must be a number from 0 to 1/)
  assert.throws(() => parseNpc({ dialogue: ['Hi'], id: 'Bad Id' }, 'npc', check), /id must use lowercase/)
  assert.throws(() => parseNpc({ dialogue: ['Hi'], on_interact: 'Not-An-Event' }, 'npc', check), /on_interact must be an event name/)
})

test('ui defaults draw the built-in prompt and dialogue and no minimap', () => {
  const ui = parseUi(undefined, 'ui', check)
  assert.equal(ui.renderer, 'builtin')
  assert.equal(ui.prompt.text, 'Press {key} to talk')
  assert.equal(ui.prompt.enabled, true)
  assert.equal(ui.dialogue.show_name, true)
  assert.equal(ui.minimap.enabled, false)
  assert.deepEqual(ui.prompt.style, {})
})

test('every part of the ui can be restyled, repositioned and given its own images and fonts', () => {
  const ui = parseUi({
    prompt: { text: '[{key}] speak to {name}', style: { background: '#00000099', text_color: '#FFEEAA', font_size: 22, font: 'pixel_font', anchor: 'bottom', offset: [0, -40] } },
    dialogue: { show_name: false, style: { texture: 'panel', width: 640, height: 160, padding: 16, border_color: '#FFFFFF', border_width: 2, opacity: 0.9 }, name_style: { text_color: '#88CCFF' } },
    minimap: {
      shape: 'circle', size: [140, 140], anchor: 'bottom-left', offset: [20, 20], range: 30, rotate_with_player: true,
      style: { texture: 'ring', background: '#10182080' },
      markers: { player: { color: '#00FF88', size: 8, shape: 'triangle' }, npc: { texture: 'icon', size: 10 } },
    },
  }, 'ui', check, { hasAsset })
  assert.equal(ui.prompt.text, '[{key}] speak to {name}')
  assert.equal(ui.prompt.style.anchor, 'bottom')
  assert.equal(ui.dialogue.show_name, false)
  assert.equal(ui.dialogue.style.texture, 'panel')
  assert.equal(ui.minimap.enabled, true)
  assert.equal(ui.minimap.shape, 'circle')
  assert.equal(ui.minimap.range, 30)
  assert.equal(ui.minimap.rotate_with_player, true)
  assert.deepEqual(ui.minimap.markers.player, { color: '#00FF88', size: 8, shape: 'triangle' })
  assert.deepEqual(ui.minimap.markers.npc, { color: '#FFD166', size: 10, shape: 'dot', texture: 'icon' })
})

test('any ui part can be switched off', () => {
  const ui = parseUi({ prompt: { enabled: false }, dialogue: { enabled: false }, minimap: { enabled: false } }, 'ui', check)
  assert.equal(ui.prompt.enabled, false)
  assert.equal(ui.dialogue.enabled, false)
  assert.equal(ui.minimap.enabled, false)
})

test('renderer custom draws nothing and refuses built-in ui settings that would do nothing', () => {
  assert.deepEqual(parseUi({ renderer: 'custom' }, 'ui', check), { renderer: 'custom' })
  assert.throws(() => parseUi({ renderer: 'custom', minimap: {} }, 'ui', check), /ui\.minimap cannot be set when renderer is custom/)
  assert.throws(() => parseUi({ renderer: 'custom', prompt: { text: 'x' } }, 'ui', check), /ui\.prompt cannot be set when renderer is custom/)
})

test('rejects invalid ui settings', () => {
  assert.throws(() => parseUi({ renderer: 'magic' }, 'ui', check), /renderer must be builtin or custom/)
  assert.throws(() => parseUi({ theme: 'dark' }, 'ui', check), /has unsupported key "theme"/)
  assert.throws(() => parseUi({ prompt: { text: 'Press {button}' } }, 'ui', check), /unknown placeholder "\{button\}"; use \{key\} or \{name\}/)
  assert.throws(() => parseUi({ prompt: { style: { background: 'red' } } }, 'ui', check), /background must be a #RRGGBB or #RRGGBBAA color/)
  assert.throws(() => parseUi({ prompt: { style: { anchor: 'middle' } } }, 'ui', check), /anchor must be one of top-left/)
  assert.throws(() => parseUi({ dialogue: { style: { texture: 'nope' } } }, 'ui', check, { hasAsset }), /texture must name a declared image asset/)
  assert.throws(() => parseUi({ minimap: { shape: 'star' } }, 'ui', check), /shape must be one of rect, circle/)
  assert.throws(() => parseUi({ minimap: { size: [0, 100] } }, 'ui', check), /size must be two positive numbers/)
  assert.throws(() => parseUi({ minimap: { range: -5 } }, 'ui', check), /range must be a number greater than 0/)
  assert.throws(() => parseUi({ minimap: { markers: { player: { shape: 'cross' } } } }, 'ui', check), /markers\.player\.shape must be one of dot, square, triangle/)
  assert.throws(() => parseUi({ minimap: { markers: { enemy: {} } } }, 'ui', check), /markers has unsupported key "enemy"/)
})

test('parseStyle only keeps what was set so unset values mean the built-in look', () => {
  assert.deepEqual(parseStyle(undefined, 'style', check), {})
  assert.deepEqual(parseStyle({ font_size: 18 }, 'style', check), { font_size: 18 })
  assert.throws(() => parseStyle({ opacity: 3 }, 'style', check), /opacity must be a number from 0 to 1/)
  assert.throws(() => parseStyle({ corner_radius: 4 }, 'style', check), /has unsupported key "corner_radius"/)
})

test('a spawn rule makes seeded npcs from one template in a circle or a rectangle', () => {
  const circle = parseSpawn({ template: { dialogue: ['Hi'], wander: true }, count: 10, area: { radius: 14, min_radius: 3 }, seed: 7 }, 'spawn', check)
  assert.equal(circle.count, 10)
  assert.deepEqual(circle.area, { shape: 'circle', center: [0, 0], radius: 14, min_radius: 3 })
  assert.equal(circle.seed, 7)
  assert.equal(circle.assign, 'round_robin')
  const rect = parseSpawn({ template: { custom: true }, count: 3, area: { shape: 'rect', center: [5, -2], size: [20, 10] }, assign: 'random', y: 0.5, visual: { type: 'capsule' } }, 'spawn', check)
  assert.deepEqual(rect.area, { shape: 'rect', center: [5, -2], size: [20, 10] })
  assert.equal(rect.assign, 'random')
  assert.equal(rect.y, 0.5)
  assert.deepEqual(rect.visual, { type: 'capsule' })
})

test('rejects invalid spawn rules', () => {
  const template = { dialogue: ['Hi'] }
  assert.throws(() => parseSpawn({ template, count: -1, area: { radius: 5 } }, 'spawn', check), /count must be an integer from 0 to 500/)
  assert.throws(() => parseSpawn({ template, count: 501, area: { radius: 5 } }, 'spawn', check), /count must be an integer from 0 to 500/)
  assert.throws(() => parseSpawn({ template, count: 2.5, area: { radius: 5 } }, 'spawn', check), /count must be an integer from 0 to 500/)
  assert.throws(() => parseSpawn({ template, count: 2, area: {} }, 'spawn', check), /area\.radius must be a number greater than 0/)
  assert.throws(() => parseSpawn({ template, count: 2, area: { radius: 5, min_radius: 5 } }, 'spawn', check), /min_radius must be smaller than radius/)
  assert.throws(() => parseSpawn({ template, count: 2, area: { shape: 'rect' } }, 'spawn', check), /area\.size must be two positive numbers/)
  assert.throws(() => parseSpawn({ template, count: 2, area: { shape: 'rect', size: [4, 4], radius: 3 } }, 'spawn', check), /radius and min_radius are only for a circle/)
  assert.throws(() => parseSpawn({ template, count: 2, area: { radius: 5 }, assign: 'shuffle' }, 'spawn', check), /assign must be round_robin or random/)
  assert.throws(() => parseSpawn({ template: {}, count: 2, area: { radius: 5 } }, 'spawn', check), /template\.dialogue must be a non-empty list/)
})

test('a texture must be an image asset and a font must be a font asset', () => {
  assert.throws(() => parseUi({ prompt: { style: { texture: 'pixel_font' } } }, 'ui', check, { hasAsset }), /texture must name a declared image asset/)
  assert.throws(() => parseUi({ prompt: { style: { font: 'panel' } } }, 'ui', check, { hasAsset }), /font must name a declared font asset/)
  assert.throws(() => parseUi({ minimap: { markers: { npc: { texture: 'pixel_font' } } } }, 'ui', check, { hasAsset }), /markers\.npc\.texture must name a declared image asset/)
})
