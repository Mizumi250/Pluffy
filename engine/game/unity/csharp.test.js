import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { generateUnityProject } from './generator.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(HERE, '..', '..', '..')
const hasTool = command => { try { return spawnSync(command, ['--version'], { encoding: 'utf8' }).status === 0 } catch { return false } }
const available = hasTool('mcs') && hasTool('mono')

const DECLARATIONS = `/* @arkzen:unity:events
enemy_died:
  description: An enemy ran out of health.
*/

/* @arkzen:unity:component:health
script: Assets/Scripts/Health.cs
fields:
  max: { type: number, default: 100, min: 1 }
  level: { type: integer, default: 3 }
  alive: { type: boolean, default: true }
  label: { type: string, default: "caf\\u00e9 \\"quoted\\" line" }
  team: { type: enum, values: [player, enemy], default: enemy }
  tint: { type: color, default: "#FF8800" }
  offset: { type: vector3, default: [1, 2, 3] }
  flat: { type: vector2, default: [4, 5] }
  target: { type: node }
  on_death: { type: event }
  extra: { type: any }
*/
/* @arkzen:unity:component:health:end */

/* @arkzen:file:health
path: Assets/Scripts/Health.cs
*/
class Health {}
/* @arkzen:file:health:end */
`

const PROJECT_EXTRA = `height: 720
input:
  actions:
    interact:
      keys: [F, ENTER]
ui:
  prompt: { text: "[{key}] speak to {name}", style: { background: "#00000099", text_color: "#FFEEAA", font_size: 22, anchor: bottom, offset: [0, 40], padding: 12 } }
  dialogue: { show_name: false, style: { texture: icon, width: 600, height: 180, opacity: 0.9, border_width: 3 }, name_style: { text_color: "#88CCFF" } }
  minimap: { shape: circle, size: [140, 140], anchor: bottom-left, offset: [20, 20], range: 30, rotate_with_player: true, markers: { player: { color: "#00FF88", size: 8, shape: triangle }, npc: { texture: icon, size: 10 } } }
`

const GROUND_COMPONENTS = `    properties:
      GameObject: { tag: Untagged, layer: 5 }
      Light: { range: 25, intensity: 1.5, shadows: Soft, color: "#FFAA00", name: Lamp }
    components:
      - type: npc
        id: elder_1
        name: Maren
        dialogue:
          - ["Hello, traveler.", "Welcome."]
          - ["Back again?"]
        wander: { radius: 5 }
        on_interact: met_elder
      - type: health
        max: 40
        target: Player
        on_death: enemy_died
        extra: { skills: [slash, dash], cooldown: 1.5, nested: { ok: true, none: null } }
      - type: box_collider
        size: [1, 1, 1]
`

test('the generated Unity C# compiles against a Unity API stub and its logic runs on the generator data', { skip: !available && 'needs mono-mcs and mono (apt install mono-mcs)', timeout: 120000 }, () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluff-csharp-'))
  try {
    const tatemonoDir = path.join(temp, 'rt-game')
    fs.mkdirSync(path.join(tatemonoDir, 'assets'), { recursive: true })
    fs.writeFileSync(path.join(tatemonoDir, 'assets', 'icon.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'))
    let source = fs.readFileSync(path.join(ROOT_DIR, 'tatemonos', 'unity-scene-starter', 'core.tsx'), 'utf8').replace('name: unity-scene-starter', 'name: rt-game')
    const edits = [
      ['height: 720\n', PROJECT_EXTRA],
      ['/* @arkzen:unity:environment', `${DECLARATIONS}\n/* @arkzen:unity:assets\nicon:\n  source: assets/icon.png\n*/\n\n/* @arkzen:unity:environment`],
      ['    components:\n      - type: box_collider\n        size: [1, 1, 1]\n', GROUND_COMPONENTS],
    ]
    for (const [from, to] of edits) {
      assert.ok(source.includes(from), `fixture anchor missing: ${from.slice(0, 40)}`)
      source = source.replace(from, to)
    }
    fs.writeFileSync(path.join(tatemonoDir, 'core.tsx'), source)
    const outputDir = path.join(temp, 'out')
    generateUnityProject({ tatemonoPath: path.join(tatemonoDir, 'core.tsx'), outputDir })

    const fx = path.join(temp, 'fx')
    fs.mkdirSync(fx)
    const scene = JSON.parse(fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8'))
    const ground = scene.nodes.find(node => node.name === 'Ground')
    const configOf = type => ground.components.find(component => component.type === type).config_json
    fs.writeFileSync(path.join(fx, 'npc.json'), configOf('npc'))
    fs.writeFileSync(path.join(fx, 'custom.json'), configOf('custom'))
    fs.writeFileSync(path.join(fx, 'ui.json'), scene.ui_json)
    fs.writeFileSync(path.join(fx, 'props.json'), ground.properties_json)
    const cases = { a: 'line1\nline2', b: 'tab\there', c: 'back\\slash', d: 'caf\u00e9 \u4e2d', e: 'quote"inside', n: [1e3, -0.5, 0, 12345678.5, 2.5e-3], t: true, f: false, z: null, nested: { list: [[1, 2], [3]], empty: {}, none: [] } }
    fs.writeFileSync(path.join(fx, 'json_cases.json'), JSON.stringify(cases).replace(/[\u0080-\uffff]/g, character => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`))

    const compiled = spawnSync('mcs', ['-target:exe', `-out:${path.join(temp, 'harness.exe')}`, path.join(HERE, 'csharp-check', 'UnityStubs.cs'), path.join(outputDir, 'Assets', 'Scripts', 'PluffSceneBootstrap.cs'), path.join(HERE, 'csharp-check', 'Harness.cs')], { encoding: 'utf8' })
    assert.equal(compiled.status, 0, `the generated C# does not compile:\n${compiled.stdout}${compiled.stderr}`)

    const ran = spawnSync('mono', [path.join(temp, 'harness.exe')], { encoding: 'utf8', env: { ...process.env, PLUFF_FX: fx } })
    assert.equal(ran.status, 0, `the C# checks failed:\n${ran.stdout}${ran.stderr}`)
    assert.match(ran.stdout, /\d+ checks, 0 failures/)
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
})
