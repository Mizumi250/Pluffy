import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { generateGodotProject } from './generator.js'

// These tests run the generated Godot projects in a real headless Godot 4 and read what the scripts print. They need a
// Godot 4 binary: set GODOT_BIN to its path, or have `godot` on the PATH. Without one they are skipped.
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(HERE, '..', '..', '..')
const GODOT = process.env.GODOT_BIN || 'godot'
const godotVersion = (() => { try { const result = spawnSync(GODOT, ['--headless', '--version'], { encoding: 'utf8', timeout: 30000 }); return result.status === 0 ? result.stdout.trim() : '' } catch { return '' } })()
const available = /^4\./.test(godotVersion)
const skip = !available && 'needs a Godot 4 binary (set GODOT_BIN or put godot on the PATH)'

// Godot's headless mode has no GPU, and prints these harmless messages for any scene with a mesh, and when it exits.
const NOISE = [/Parameter "m" is null/, /mesh_get_surface_count/, /ObjectDB instances leaked at exit/, /resources still in use at exit/, /^\s+at: (cleanup|clear) \(/, /^\s*$/, /^Godot Engine v/]

function runGodot(projectDir, args, timeout = 120000) {
  const imported = spawnSync(GODOT, ['--headless', '--path', projectDir, '--import'], { encoding: 'utf8', timeout })
  assert.equal(imported.status, 0, `Godot could not import the project:\n${imported.stdout}${imported.stderr}`)
  const ran = spawnSync(GODOT, ['--headless', '--path', projectDir, ...args], { encoding: 'utf8', timeout })
  const lines = `${ran.stdout}${ran.stderr}`.split('\n')
  return { status: ran.status, lines, output: lines.join('\n'), problems: lines.filter(line => !NOISE.some(pattern => pattern.test(line)) && /SCRIPT ERROR|Parse Error|^ERROR:|^WARNING:|Invalid (call|access)/.test(line)) }
}

for (const name of ['godot-game', 'godot-block-arena', 'godot-crystal-cave', 'godot-sky-islands']) {
  test(`the ${name} example runs in headless Godot without script errors`, { skip, timeout: 240000 }, () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluff-godot-'))
    try {
      const outputDir = path.join(temp, 'project')
      generateGodotProject({ tatemonoPath: path.join(ROOT_DIR, 'tatemonos', name, 'core.tsx'), outputDir })
      const result = runGodot(outputDir, ['--quit-after', '240'])
      assert.equal(result.status, 0, `Godot exited with ${result.status}:\n${result.output}`)
      assert.deepEqual(result.problems, [], `the generated scripts reported problems:\n${result.problems.join('\n')}`)
    } finally {
      fs.rmSync(temp, { recursive: true, force: true })
    }
  })
}

const DECLARATIONS = `/* @arkzen:godot:events
enemy_died:
  description: An enemy ran out of health.
*/
/* @arkzen:godot:events:end */

/* @arkzen:godot:component:health
script: scripts/health.gd
fields:
  max: { type: number, default: 100, min: 1 }
  level: { type: integer, default: 3 }
  team: { type: enum, values: [player, enemy], default: enemy }
  label: { type: string, default: "caf\\u00e9 line" }
  tint: { type: color, default: "#FF8800" }
  offset: { type: vector3, default: [1, 2, 3] }
  target: { type: node }
  hit_sound: { type: asset, kind: audio }
  icon: { type: asset, kind: image }
  on_death: { type: event }
  extra: { type: any }
*/
/* @arkzen:godot:component:health:end */

/* @arkzen:godot:component:watcher
script: scripts/watcher.gd
fields:
  what: { type: string, required: true }
*/
/* @arkzen:godot:component:watcher:end */

/* @arkzen:file:health
path: scripts/health.gd
*/
extends Node
const PluffGame = preload("res://scripts/pluff_game.gd")
func pluff_configure(config: Dictionary) -> void:
\tprint("CONFIG parent=", get_parent().name, " max=", config["max"], " level=", config["level"], " team=", config["team"], " label=", config["label"], " tint=", config["tint"], " offset=", config["offset"])
\tprint("CONFIG target=", (config["target"] as Node).name if config.get("target") != null else "none", " sound=", config["hit_sound"] is AudioStream, " icon=", config["icon"] is Texture2D, " extra=", config.get("extra"), " on_death=", config["on_death"])
\tPluffGame.on(config["on_death"], _on_died)
\tPluffGame.on("ping", _on_ping)
\tPluffGame.emit("ping", {"from": get_parent().name})
\tPluffGame.emit(PluffGame.ENEMY_DIED, {"who": "goblin"})
func _on_ping(data: Dictionary) -> void:
\tprint("EVENT ping from=", data["from"], " received_by=", get_parent().name)
func _on_died(data: Dictionary) -> void:
\tprint("EVENT enemy_died who=", data["who"], " const=", PluffGame.ENEMY_DIED)
/* @arkzen:file:health:end */

/* @arkzen:file:watcher
path: scripts/watcher.gd
*/
extends Node3D
var frames := 0
var start_y := 0.0
var started := false
func pluff_configure(config: Dictionary) -> void:
\tprint("WATCHER ", config["what"], " parent=", get_parent().name, " base_is_node3d=", self is Node3D)
func _process(_delta: float) -> void:
\tvar parent := get_parent() as Node3D
\tif not started:
\t\tstart_y = parent.position.y
\t\tstarted = true
\tframes += 1
\tif frames == 40:
\t\tif parent is RigidBody3D:
\t\t\tprint("WATCH rigid_fell=", parent.position.y < start_y - 0.01)
\t\telse:
\t\t\tprint("WATCH rotated=", absf(parent.rotation.y) > 0.01)
\tif frames == 41 and get_parent().name == "Sun":
\t\tvar beeper := get_tree().current_scene.find_child("Beeper", true, false)
\t\tprint("AUDIO has_stream=", beeper.stream != null, " volume_db=", snappedf(beeper.volume_db, 0.01), " autoplay=", beeper.autoplay)
\t\tif beeper.stream is AudioStreamWAV:
\t\t\tprint("AUDIO wav loop_mode=", beeper.stream.loop_mode, " loop_end=", beeper.stream.loop_end)
\t\tget_tree().quit()
/* @arkzen:file:watcher:end */
`

const NODES = `  - name: Lamp
    type: OmniLight3D
    properties: { light_energy: 2.0, omni_range: 8.0, position: [2, 3, 2] }
  - name: Beeper
    type: AudioStreamPlayer3D
    audio: { clip: beep, volume: 0.5, loop: true }
  - name: Crate
    type: RigidBody3D
    properties: { mass: 2.5, position: [3, 6, 0] }
    components:
      - type: CollisionShape3D
        name: CrateShape
        shape: { type: BoxShape3D, size: [1, 1, 1] }
      - type: watcher
        what: crate
  - name: Sun
    type: DirectionalLight3D
    rotate: { axis: [0, 1, 0], speed: 90 }
    components:
      - type: health
        max: 40
        target: Lamp
        hit_sound: beep
        icon: ground
        on_death: enemy_died
        extra: { skills: [slash, dash], nested: { ok: true } }
      - type: watcher
        what: sun`

function wavFile() {
  const samples = Buffer.alloc(1600)
  for (let index = 0; index < 800; index += 1) samples.writeInt16LE(Math.round(8000 * Math.sin(index / 8)), index * 2)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0); header.writeUInt32LE(36 + samples.length, 4); header.write('WAVE', 8); header.write('fmt ', 12)
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(8000, 24)
  header.writeUInt32LE(16000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(samples.length, 40)
  return Buffer.concat([header, samples])
}

test('custom components, events, rotate, rigid bodies and audio work in headless Godot', { skip, timeout: 240000 }, () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluff-godot-'))
  try {
    const tatemonoDir = path.join(temp, 'feat-game')
    fs.mkdirSync(path.join(tatemonoDir, 'assets', 'audio'), { recursive: true })
    fs.cpSync(path.join(ROOT_DIR, 'tatemonos', 'godot-game', 'assets'), path.join(tatemonoDir, 'assets'), { recursive: true })
    fs.writeFileSync(path.join(tatemonoDir, 'assets', 'audio', 'beep.wav'), wavFile())
    let source = fs.readFileSync(path.join(ROOT_DIR, 'tatemonos', 'godot-game', 'core.tsx'), 'utf8').replace('name: godot-game', 'name: feat-game')
    const edits = [
      ['*/\n/* @arkzen:godot:assets:end */', 'audio:\n  beep:\n    source: assets/audio/beep.wav\n*/\n/* @arkzen:godot:assets:end */'],
      ['  - name: Sun\n    type: DirectionalLight3D', NODES],
      ['components:\n  - type: CollisionShape3D\n    name: PlayerCollision', 'components:\n  - type: health\n    max: 150\n    hit_sound: beep\n    icon: ground\n    on_death: enemy_died\n  - type: CollisionShape3D\n    name: PlayerCollision'],
    ]
    for (const [from, to] of edits) {
      assert.ok(source.includes(from), `fixture anchor missing: ${from.slice(0, 40)}`)
      source = source.replace(from, to)
    }
    fs.writeFileSync(path.join(tatemonoDir, 'core.tsx'), `${DECLARATIONS}\n${source}`)
    const outputDir = path.join(temp, 'project')
    generateGodotProject({ tatemonoPath: path.join(tatemonoDir, 'core.tsx'), outputDir })

    const result = runGodot(outputDir, [])
    assert.equal(result.status, 0, `Godot exited with ${result.status}:\n${result.output}`)
    assert.deepEqual(result.problems, [], `the generated scripts reported problems:\n${result.problems.join('\n')}`)
    const expected = [
      [/CONFIG parent=Player max=150 level=3 team=enemy label=café line tint=#FF8800 offset=\[1, 2, 3\]/, 'a component in the player scene is configured with defaults filled in'],
      [/CONFIG target=none sound=true icon=true extra=<null> on_death=enemy_died/, 'asset fields arrive as loaded resources and an unset optional field is absent'],
      [/CONFIG parent=Sun max=40 level=3 team=enemy/, 'a component in the main scene is configured'],
      [/CONFIG target=Lamp sound=true icon=true extra=\{ "skills": \["slash", "dash"\], "nested": \{ "ok": true \} \} on_death=enemy_died/, 'node fields arrive as nodes, asset fields as resources and any fields as plain data'],
      [/EVENT ping from=Sun received_by=Sun/, 'a custom event reaches a listener'],
      [/EVENT enemy_died who=goblin const=enemy_died/, 'a declared event constant matches the event name'],
      [/WATCHER sun parent=Sun base_is_node3d=true/, 'a component script that extends Node3D is created from its own base type'],
      [/WATCHER crate parent=Crate base_is_node3d=true/, 'a component works on a RigidBody3D'],
      [/WATCH rigid_fell=true/, 'a RigidBody3D falls under gravity'],
      [/WATCH rotated=true/, 'the rotate field turns its node'],
      [/AUDIO has_stream=true volume_db=-6\.02 autoplay=true/, 'an audio node gets its stream, half volume and autoplay'],
      [/AUDIO wav loop_mode=1 loop_end=800/, 'looping is set up on a WAV stream'],
    ]
    for (const [pattern, meaning] of expected) {
      assert.match(result.output, pattern, `expected in the Godot output: ${meaning}`)
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
})
