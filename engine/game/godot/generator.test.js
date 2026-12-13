import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { generateGodotProject } from './generator.js'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const TATEMONO_PATH = path.join(ROOT_DIR, 'tatemonos', 'godot-game', 'core.tsx')

function withTempDir(run) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluff-godot-test-'))
  try {
    run(tempDir)
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

function copyTatemonoAssets(targetDir) {
  fs.cpSync(path.join(path.dirname(TATEMONO_PATH), 'assets'), targetDir, { recursive: true })
}

test('generates a Godot project from the Godot DSL blocks', () => {
  withTempDir(tempDir => {
    const outputDir = path.join(tempDir, 'project')
    const result = generateGodotProject({ tatemonoPath: TATEMONO_PATH, outputDir })

    assert.deepEqual(result.scenes, ['res://scenes/main.tscn', 'res://scenes/player.tscn'])
    assert.match(fs.readFileSync(path.join(outputDir, 'project.godot'), 'utf8'), /run\/main_scene="res:\/\/scenes\/main\.tscn"/)
    assert.match(fs.readFileSync(path.join(outputDir, 'project.godot'), 'utf8'), /renderer\/rendering_method="forward_plus"/)
    assert.match(fs.readFileSync(path.join(outputDir, 'project.godot'), 'utf8'), /PluffMultiplayer="\*res:\/\/scripts\/multiplayer\.gd"/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'multiplayer.gd'), 'utf8'), /create_server\(PORT, MAX_CLIENTS\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'multiplayer.gd'), 'utf8'), /create_client\(host, PORT\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _create_multiplayer_ui/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func spawn_network_player/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scenes', 'player.tscn'), 'utf8'), /CharacterBody3D/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /func _physics_process/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /func _receive_network_input/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /func _apply_network_state/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /const CAMERA_RELATIVE := true/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /"run_" if is_running else "walk_"/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /const ACTION_JUMP := "jump"/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /const JUMP_VELOCITY := 6\.5/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /var current_horizontal := Vector2\(velocity\.x, velocity\.z\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /current_horizontal\.move_toward\(target_horizontal, horizontal_rate \* delta\)/)
    assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /velocity\.x = direction\.x \* current_speed/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /Input\.is_action_just_pressed\(ACTION_JUMP\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /run_frames_per_second/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /run_row_offset/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /func _direction_for_input/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /func _create_component/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'camera_follow.gd'), 'utf8'), /func _process/)
    assert.match(fs.readFileSync(path.join(outputDir, 'export_presets.cfg'), 'utf8'), /platform="Windows Desktop"/)
    assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /var direction :=/)
    assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /var delta :=/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /var prop_delta :=/)
    assert.equal(result.missingOptionalAssets.length, 0)
    assert.equal(result.copiedAssetCount, 9)
    assert.ok(fs.existsSync(path.join(outputDir, 'assets', 'images', 'character1.png')))
    assert.ok(fs.existsSync(path.join(outputDir, 'assets', 'images', 'tile-grass.png')))
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /node\.texture = load\(texture_path\) as Texture2D/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _apply_world_environment/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /grid_width/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /_spawn_ethereane_world/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /WorldProps/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _create_world_character/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _create_sky\(/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /shader_type sky/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /ray_spokes/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /Environment\.BG_SKY/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /Environment\.AMBIENT_SOURCE_SKY/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /Sky\.PROCESS_MODE_REALTIME/)
    assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /SkyDome|depth_draw_never/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /sun_azimuth/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /volumetric_fog_enabled/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /ssao_enabled/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /ssil_enabled/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /ssr_enabled/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /TONE_MAPPER_ACES/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /glow_levels\/%d/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _update_npcs/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _update_interaction/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _update_minimap/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /sprite\.pixel_size = 0\.03125/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /sprite\.shaded = true/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /_dialogue_text\.add_theme_font_size_override/)
    assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /(?<!_)dialogue_text\./)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /npcSettings/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /func _create_ground_shadow/)
    assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /PlaneShape3D/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /BoxShape3D/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8'), /component\.name = str\(config\.get/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'camera_follow.gd'), 'utf8'), /far = 500\.0/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'camera_follow.gd'), 'utf8'), /const MAX_DISTANCE := 7\.5/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'camera_follow.gd'), 'utf8'), /MOUSE_BUTTON_WHEEL_UP/)
    assert.match(fs.readFileSync(path.join(outputDir, 'scripts', 'camera_follow.gd'), 'utf8'), /MOUSE_BUTTON_RIGHT/)
  })
})

test('keeps immediate horizontal movement when acceleration options are omitted', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'instant-movement-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: instant-movement-game')
      .replace(/  acceleration: 18\r?\n  deceleration: 24\r?\n/, '')
    const tatemonoPath = path.join(fixtureDir, 'core.tsx')
    fs.writeFileSync(tatemonoPath, source)

    generateGodotProject({ tatemonoPath, outputDir: path.join(tempDir, 'output') })

    const playerScript = fs.readFileSync(path.join(tempDir, 'output', 'scripts', 'player.gd'), 'utf8')
    assert.match(playerScript, /velocity\.x = direction\.x \* current_speed/)
    assert.match(playerScript, /velocity\.z = direction\.z \* current_speed/)
    assert.doesNotMatch(playerScript, /var target_horizontal :=/)
  })
})

test('rejects undeclared jump actions and invalid camera zoom ranges', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'invalid-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: invalid-game')
    const tatemonoPath = path.join(fixtureDir, 'core.tsx')
    const outputDir = path.join(tempDir, 'output')

    fs.writeFileSync(tatemonoPath, source.replace('jump_action: jump', 'jump_action: missing_jump'))
    assert.throws(
      () => generateGodotProject({ tatemonoPath, outputDir }),
      /Player behavior refers to undeclared jump action "missing_jump"/
    )
    assert.equal(fs.existsSync(outputDir), false)

    fs.writeFileSync(tatemonoPath, source.replace('max_distance: 7.5', 'max_distance: 0.5'))
    assert.throws(
      () => generateGodotProject({ tatemonoPath, outputDir }),
      /Camera zoom\.max_distance must be at least min_distance/
    )
    assert.equal(fs.existsSync(outputDir), false)
  })
})

test('keeps multiplayer opt-in when its DSL block is absent', () => {
    withTempDir(tempDir => {
      const fixtureDir = path.join(tempDir, 'singleplayer-game')
      fs.mkdirSync(fixtureDir)
      copyTatemonoAssets(path.join(fixtureDir, 'assets'))
      const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
        .replace('name: godot-game', 'name: singleplayer-game')
        .replace(/\/\* @arkzen:godot:multiplayer\r?\n[\s\S]*?\/\* @arkzen:godot:multiplayer:end \*\/\r?\n/, '')
      const tatemonoPath = path.join(fixtureDir, 'core.tsx')
      const outputDir = path.join(tempDir, 'output')
      fs.writeFileSync(tatemonoPath, source)

      generateGodotProject({ tatemonoPath, outputDir })

      assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'project.godot'), 'utf8'), /PluffMultiplayer/)
      assert.equal(fs.existsSync(path.join(outputDir, 'scripts', 'multiplayer.gd')), false)
      assert.doesNotMatch(fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8'), /func _create_multiplayer_ui/)
    })
  })

test('rejects invalid ENet multiplayer settings and Web exports', () => {
    withTempDir(tempDir => {
      const fixtureDir = path.join(tempDir, 'invalid-multiplayer-game')
      fs.mkdirSync(fixtureDir)
      copyTatemonoAssets(path.join(fixtureDir, 'assets'))
      const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
        .replace('name: godot-game', 'name: invalid-multiplayer-game')
      const tatemonoPath = path.join(fixtureDir, 'core.tsx')
      const outputDir = path.join(tempDir, 'output')

      fs.writeFileSync(tatemonoPath, source.replace('port: 24567', 'port: 80'))
      assert.throws(
        () => generateGodotProject({ tatemonoPath, outputDir }),
        /multiplayer port must be an integer from 1024 to 65535/
      )
      assert.equal(fs.existsSync(outputDir), false)

      fs.writeFileSync(tatemonoPath, source.replace(/web:\r?\n    runnable: false/, 'web:\n    runnable: true'))
      assert.throws(
        () => generateGodotProject({ tatemonoPath, outputDir }),
        /ENet multiplayer does not support Web exports/
      )
      assert.equal(fs.existsSync(outputDir), false)
    })
  })

test('requires Forward+ for volumetric and screen-space effects', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'compatibility-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: compatibility-game')
      .replace('renderer: forward_plus', 'renderer: gl_compatibility')
    fs.writeFileSync(path.join(fixtureDir, 'core.tsx'), source)

    assert.throws(
      () => generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir: path.join(tempDir, 'output') }),
      /volumetric fog, SSAO, SSIL, SSR, and glow require renderer: forward_plus/
    )
    assert.equal(fs.existsSync(path.join(tempDir, 'output')), false)
  })
})

test('rejects undeclared textures in Godot visual settings', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'unsafe-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: unsafe-game')
      .replace('cloud_layers: [sky_layer_1, sky_layer_2, sky_layer_3]', 'cloud_layers: [missing_sky_texture]')
    fs.writeFileSync(path.join(fixtureDir, 'core.tsx'), source)

    assert.throws(
      () => generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir: path.join(tempDir, 'output') }),
      /Godot world sky\.cloud_layers must reference declared textures/
    )
    assert.equal(fs.existsSync(path.join(tempDir, 'output')), false)
  })
})

test('regenerates an existing project and replaces its previous output', () => {
  withTempDir(tempDir => {
    const outputDir = path.join(tempDir, 'project')
    fs.mkdirSync(outputDir)
    fs.writeFileSync(path.join(outputDir, 'user-note.txt'), 'preserve me')

    const result = generateGodotProject({ tatemonoPath: TATEMONO_PATH, outputDir })

    assert.ok(fs.existsSync(path.join(outputDir, 'project.godot')))
    assert.equal(fs.existsSync(path.join(outputDir, 'user-note.txt')), false)
    assert.deepEqual(fs.readdirSync(tempDir), ['project'])
  })
})

test('copies declared assets into the generated res:// layout', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'godot-game')
    const sourceAssets = path.join(fixtureDir, 'assets')
    const outputDir = path.join(tempDir, 'project')
    copyTatemonoAssets(sourceAssets)
    fs.copyFileSync(TATEMONO_PATH, path.join(fixtureDir, 'core.tsx'))
    const audioBytes = Buffer.from('audio fixture')
    const dataBytes = Buffer.from('unreferenced data fixture')
    fs.writeFileSync(path.join(sourceAssets, 'ambient.wav'), audioBytes)
    fs.writeFileSync(path.join(sourceAssets, 'unreferenced.json'), dataBytes)

    const result = generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir })

    assert.deepEqual(fs.readFileSync(path.join(outputDir, 'assets', 'images', 'tile-grass.png')), fs.readFileSync(path.join(sourceAssets, 'images', 'tile-grass.png')))
    assert.deepEqual(fs.readFileSync(path.join(outputDir, 'assets', 'audio', 'ambient.wav')), audioBytes)
    assert.deepEqual(fs.readFileSync(path.join(outputDir, 'assets', 'data', 'unreferenced.json')), dataBytes)
    assert.equal(result.copiedAssetCount, 11)
  })
})

test('rejects a Godot scene path that escapes the generated project', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'unsafe-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: unsafe-game')
      .replace('path: res://scenes/main.tscn', 'path: res://../outside.tscn')
    fs.writeFileSync(path.join(fixtureDir, 'core.tsx'), source)

    assert.throws(
      () => generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir: path.join(tempDir, 'output') }),
      /safe res:\/\/ \.tscn path/
    )
    assert.equal(fs.existsSync(path.join(tempDir, 'output')), false)
  })
})

test('removes a partial export after a required asset is missing', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'unsafe-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: unsafe-game')
      .replace('assets/images/character1.png', 'assets/images/missing.png')
    fs.writeFileSync(path.join(fixtureDir, 'core.tsx'), source)
    const outputDir = path.join(tempDir, 'output')

    assert.throws(
      () => generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir }),
      /Required asset "player_sheet" does not exist under assets\/images\/missing\.png/
    )
    assert.equal(fs.existsSync(outputDir), false)
  })
})

test('preserves the existing project if regeneration fails', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'unsafe-game')
    fs.mkdirSync(fixtureDir)
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8').replace('name: godot-game', 'name: unsafe-game')
    fs.writeFileSync(path.join(fixtureDir, 'core.tsx'), source)
    const outputDir = path.join(tempDir, 'output')
    fs.mkdirSync(outputDir)
    fs.writeFileSync(path.join(outputDir, 'user-note.txt'), 'keep this project')

    assert.throws(
      () => generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir }),
      /Required asset "player_sheet" does not exist/
    )
    assert.equal(fs.readFileSync(path.join(outputDir, 'user-note.txt'), 'utf8'), 'keep this project')
    assert.equal(fs.readdirSync(tempDir).filter(name => name.startsWith('.output-staging-')).length, 0)
  })
})

test('supports point and spot lights next to the directional sun', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'lamp-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const lamps = `  - name: Lamp\n    type: OmniLight3D\n    properties:\n      light_energy: 2.0\n      omni_range: 8.0\n      position: [2, 3, 2]\n  - name: Spot\n    type: SpotLight3D\n    properties:\n      spot_range: 12.0\n      spot_angle: 35.0\n      position: [0, 5, 0]\n  - name: Sun\n    type: DirectionalLight3D`
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: lamp-game')
      .replace('  - name: Sun\n    type: DirectionalLight3D', lamps)
    assert.ok(source.includes('OmniLight3D'), 'fixture should contain the point light')
    const tatemonoPath = path.join(fixtureDir, 'core.tsx')
    fs.writeFileSync(tatemonoPath, source)
    generateGodotProject({ tatemonoPath, outputDir: path.join(tempDir, 'output') })
    const mainScript = fs.readFileSync(path.join(tempDir, 'output', 'scripts', 'main.gd'), 'utf8')
    assert.match(mainScript, /OmniLight3D/)
    assert.match(mainScript, /SpotLight3D/)
  })
})

test('rejects light node types that Godot does not support in the DSL', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'bad-light-game')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace('name: godot-game', 'name: bad-light-game')
      .replace('  - name: Sun\n    type: DirectionalLight3D', '  - name: Sun\n    type: PointLight3D')
    const tatemonoPath = path.join(fixtureDir, 'core.tsx')
    fs.writeFileSync(tatemonoPath, source)
    assert.throws(() => generateGodotProject({ tatemonoPath, outputDir: path.join(tempDir, 'output') }), /unsupported node type "PointLight3D"/)
  })
})

function generateWithSunPatch(tempDir, name, sunReplacement) {
  const fixtureDir = path.join(tempDir, name)
  fs.mkdirSync(fixtureDir)
  copyTatemonoAssets(path.join(fixtureDir, 'assets'))
  const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
    .replace('name: godot-game', `name: ${name}`)
    .replace('  - name: Sun\n    type: DirectionalLight3D', sunReplacement)
  const tatemonoPath = path.join(fixtureDir, 'core.tsx')
  fs.writeFileSync(tatemonoPath, source)
  const outputDir = path.join(tempDir, 'output')
  generateGodotProject({ tatemonoPath, outputDir })
  return outputDir
}

test('generates a rotate field that spins a node every frame', () => {
  withTempDir(tempDir => {
    const outputDir = generateWithSunPatch(tempDir, 'spin-game', '  - name: Sun\n    type: DirectionalLight3D\n    rotate:\n      axis: [0, 1, 0]\n      speed: 30')
    const mainScript = fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8')
    assert.match(mainScript, /rotate\\+":\{\\+"axis\\+":\[0,1,0\],\\+"speed\\+":30\}/)
    assert.match(mainScript, /func _process\(delta: float\) -> void:\n\t_update_rotators\(delta\)/)
    assert.match(mainScript, /func _update_rotators\(delta: float\) -> void:\n\tfor rotator in _rotators:/)
    assert.match(mainScript, /rotate_object_local/)
  })
})

test('rejects invalid rotate settings', () => {
  withTempDir(tempDir => {
    assert.throws(() => generateWithSunPatch(tempDir, 'zero-axis', '  - name: Sun\n    type: DirectionalLight3D\n    rotate:\n      axis: [0, 0, 0]'), /rotate\.axis must be three numbers that are not all zero/)
  })
  withTempDir(tempDir => {
    assert.throws(() => generateWithSunPatch(tempDir, 'bad-key', '  - name: Sun\n    type: DirectionalLight3D\n    rotate:\n      rpm: 3'), /rotate has unsupported key "rpm"/)
  })
  withTempDir(tempDir => {
    assert.throws(() => generateWithSunPatch(tempDir, 'bad-type', '  - name: Sun\n    type: WorldEnvironment\n    rotate:\n      speed: 10\n  - name: Sun2\n    type: DirectionalLight3D'), /rotate is not supported on WorldEnvironment nodes/)
  })
})

test('supports RigidBody3D physics bodies with a collision shape and mesh', () => {
  withTempDir(tempDir => {
    const crate = [
      '  - name: Crate',
      '    type: RigidBody3D',
      '    properties:',
      '      mass: 2.5',
      '      gravity_scale: 1.0',
      '      position: [3, 4, 0]',
      '    components:',
      '      - type: CollisionShape3D',
      '        name: CrateShape',
      '        shape:',
      '          type: BoxShape3D',
      '          size: [1, 1, 1]',
      '      - type: MeshInstance3D',
      '        name: CrateMesh',
      '        mesh:',
      '          type: BoxMesh',
      '  - name: Sun',
      '    type: DirectionalLight3D',
    ].join('\n')
    const outputDir = generateWithSunPatch(tempDir, 'crate-game', crate)
    const mainScript = fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8')
    assert.match(mainScript, /RigidBody3D/)
    assert.match(mainScript, /mass\\+":2\.5/)
    assert.match(mainScript, /type\\+":\\+"RigidBody3D/)
  })
})

function tinyWav() {
  const samples = Buffer.alloc(800)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0); header.writeUInt32LE(36 + samples.length, 4); header.write('WAVE', 8)
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(8000, 24); header.writeUInt32LE(16000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34)
  header.write('data', 36); header.writeUInt32LE(samples.length, 40)
  return Buffer.concat([header, samples])
}

function generateWithAudio(tempDir, name, audioNodes, { declareAudio = true } = {}) {
  const fixtureDir = path.join(tempDir, name)
  fs.mkdirSync(fixtureDir)
  copyTatemonoAssets(path.join(fixtureDir, 'assets'))
  fs.mkdirSync(path.join(fixtureDir, 'assets', 'audio'), { recursive: true })
  fs.writeFileSync(path.join(fixtureDir, 'assets', 'audio', 'beep.wav'), tinyWav())
  let source = fs.readFileSync(TATEMONO_PATH, 'utf8')
    .replace('name: godot-game', `name: ${name}`)
    .replace('  - name: Sun\n    type: DirectionalLight3D', `${audioNodes}\n  - name: Sun\n    type: DirectionalLight3D`)
  if (declareAudio) source = source.replace('*/\n/* @arkzen:godot:assets:end */', 'audio:\n  beep:\n    source: assets/audio/beep.wav\n*/\n/* @arkzen:godot:assets:end */')
  const tatemonoPath = path.join(fixtureDir, 'core.tsx')
  fs.writeFileSync(tatemonoPath, source)
  const outputDir = path.join(tempDir, 'output')
  generateGodotProject({ tatemonoPath, outputDir })
  return outputDir
}

function findFile(dir, fileName) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) { const found = findFile(full, fileName); if (found) return found }
    else if (entry.name === fileName) return full
  }
  return null
}

const BEEP_NODE = '  - name: Beeper\n    type: AudioStreamPlayer3D\n    audio:\n      clip: beep\n      volume: 0.5\n      loop: true'

test('plays a declared audio clip from an AudioStreamPlayer3D node', () => {
  withTempDir(tempDir => {
    const outputDir = generateWithAudio(tempDir, 'audio-game', BEEP_NODE)
    const mainScript = fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8')
    assert.match(mainScript, /func _apply_audio\(node: Node, config: Dictionary\) -> void:\n\tif config\.is_empty\(\):/)
    assert.match(mainScript, /_apply_audio\(node, config\.get\("audio", \{\}\)\)/)
    assert.match(mainScript, /clip\\+":\\+"beep/)
    assert.ok(findFile(outputDir, 'beep.wav'), 'the declared audio file should be copied into the project')
  })
})

test('rejects invalid audio settings in Godot', () => {
  withTempDir(tempDir => assert.throws(() => generateWithAudio(tempDir, 'audio-type', '  - name: Beeper\n    type: Node3D\n    audio:\n      clip: beep'), /audio is only supported on AudioStreamPlayer/))
  withTempDir(tempDir => assert.throws(() => generateWithAudio(tempDir, 'audio-key', '  - name: Beeper\n    type: AudioStreamPlayer\n    audio:\n      clip: beep\n      pitch: 2'), /audio has unsupported key "pitch"/))
  withTempDir(tempDir => assert.throws(() => generateWithAudio(tempDir, 'audio-volume', '  - name: Beeper\n    type: AudioStreamPlayer\n    audio:\n      clip: beep\n      volume: 3'), /audio\.volume must be a number from 0 to 1/))
  withTempDir(tempDir => assert.throws(() => generateWithAudio(tempDir, 'audio-undeclared', BEEP_NODE, { declareAudio: false }), /Scene audio clip "beep" must be declared under the audio assets/))
  withTempDir(tempDir => assert.throws(() => generateWithAudio(tempDir, 'audio-texture', '  - name: Beeper\n    type: AudioStreamPlayer\n    audio:\n      clip: ground'), /Scene audio clip "ground" must be declared under the audio assets/))
})
