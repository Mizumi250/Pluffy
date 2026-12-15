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

// ---- custom components ----
const GODOT_HEALTH = `/* @arkzen:godot:component:health
script: scripts/health.gd
description: Hit points and a team.
fields:
  max: { type: number, default: 100, min: 1 }
  team: { type: enum, values: [player, enemy], default: enemy }
  target: { type: node }
  hit_sound: { type: asset, kind: audio }
  icon: { type: asset, kind: image }
  extra: { type: any }
*/
/* @arkzen:godot:component:health:end */

/* @arkzen:file:health
path: scripts/health.gd
*/
extends Node

func pluff_configure(config: Dictionary) -> void:
\tprint(config.get("max", 0))
/* @arkzen:file:health:end */
`

function generateGodotCustom(tempDir, name, { declaration = GODOT_HEALTH, use = '      - type: health\n        max: 40\n        team: player\n        target: Sun\n        hit_sound: beep\n        icon: ground\n        extra:\n          skills: [slash, dash]\n', playerUse = '', withAudio = true } = {}) {
  const fixtureDir = path.join(tempDir, name)
  fs.mkdirSync(fixtureDir)
  copyTatemonoAssets(path.join(fixtureDir, 'assets'))
  fs.mkdirSync(path.join(fixtureDir, 'assets', 'audio'), { recursive: true })
  fs.writeFileSync(path.join(fixtureDir, 'assets', 'audio', 'beep.wav'), tinyWav())
  let source = fs.readFileSync(TATEMONO_PATH, 'utf8')
    .replace('name: godot-game', `name: ${name}`)
    .replace('  - name: Sun\n    type: DirectionalLight3D', `  - name: Sun\n    type: DirectionalLight3D\n    components:\n${use}`)
  if (withAudio) source = source.replace('*/\n/* @arkzen:godot:assets:end */', 'audio:\n  beep:\n    source: assets/audio/beep.wav\n*/\n/* @arkzen:godot:assets:end */')
  if (playerUse) source = source.replace('components:\n  - type: CollisionShape3D\n    name: PlayerCollision', `components:\n${playerUse}  - type: CollisionShape3D\n    name: PlayerCollision`)
  source = `${declaration}\n${source}`
  const tatemonoPath = path.join(fixtureDir, 'core.tsx')
  fs.writeFileSync(tatemonoPath, source)
  const outputDir = path.join(tempDir, 'output')
  generateGodotProject({ tatemonoPath, outputDir })
  return outputDir
}

const readGodotMain = outputDir => fs.readFileSync(path.join(outputDir, 'scripts', 'main.gd'), 'utf8')

test('a declared custom component is spawned as a child node running the Tatemono script in Godot', () => {
  withTempDir(tempDir => {
    const outputDir = generateGodotCustom(tempDir, 'custom-game')
    const main = readGodotMain(outputDir)
    assert.match(main, /pluff_component\\+":\{\\+"script\\+":\\+"res:\/\/scripts\/health\.gd/)
    assert.match(main, /max\\+":40/)
    assert.match(main, /team\\+":\\+"player/)
    assert.match(main, /extra\\+":\{\\+"skills\\+":\[\\+"slash\\+",\\+"dash/)
    assert.match(main, /target\\+":\\+"node/)
    assert.match(main, /hit_sound\\+":\\+"asset/)
    assert.ok(fs.existsSync(path.join(outputDir, 'scripts', 'health.gd')), 'the Tatemono script is written by the @arkzen:file block')
  })
})

test('the Godot runtime creates custom components, resolves references and calls pluff_configure', () => {
  withTempDir(tempDir => {
    const outputDir = generateGodotCustom(tempDir, 'custom-runtime')
    const main = readGodotMain(outputDir)
    assert.match(main, /func _spawn_component\(config: Dictionary, parent: Node\) -> Node:\n\tvar component: Dictionary/)
    assert.match(main, /ClassDB\.instantiate\(script\.get_instance_base_type\(\)\) as Node/)
    assert.match(main, /node\.set_script\(script\)/)
    assert.match(main, /func _configure_components\(\) -> void:/)
    assert.match(main, /node\.call\("pluff_configure", values\)/)
    assert.match(main, /find_child\(str\(values\[field\]\), true, false\)/)
    assert.match(main, /_spawn_node\(node_config, self\)\n\t_configure_components\(\)/)
    assert.match(main, /func _spawn_node\(config: Dictionary, parent: Node\) -> Node:\n\tif config\.has\("pluff_component"\):\n\t\treturn _spawn_component\(config, parent\)/)
  })
})

test('custom component defaults are filled in for Godot', () => {
  withTempDir(tempDir => {
    const main = readGodotMain(generateGodotCustom(tempDir, 'custom-defaults', { use: '      - type: health\n' }))
    assert.match(main, /max\\+":100/)
    assert.match(main, /team\\+":\\+"enemy/)
  })
})

test('the Godot player scene can hold custom components at the top level', () => {
  withTempDir(tempDir => {
    const outputDir = generateGodotCustom(tempDir, 'custom-player', { use: '      - type: health\n', playerUse: '  - type: health\n    max: 150\n' })
    const player = fs.readFileSync(path.join(outputDir, 'scripts', 'player.gd'), 'utf8')
    assert.match(player, /max\\+":150/)
    assert.match(player, /func _create_component\(config: Dictionary, parent: Node\) -> Node:\n\tif config\.has\("pluff_component"\):/)
    assert.match(player, /_create_component\(config, self\)\n\t_configure_components\(\)/)
  })
})

test('rejects invalid custom component uses in Godot', () => {
  const use = lines => ({ use: `      - type: health\n${lines}` })
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-range', use('        max: 0\n')), /component "health"\.max must be at least 1/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-key', use('        mana: 5\n')), /has unsupported key "mana"; health declares max, team, target, hit_sound, icon, extra/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-enum', use('        team: neutral\n')), /team must be one of player, enemy/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-node', use('        target: Dragon\n')), /target must name an object in the same scene/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-kind', use('        hit_sound: ground\n')), /hit_sound must name a declared audio asset/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-image', use('        icon: beep\n')), /icon must name a declared image asset/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-missing', use('        hit_sound: nope\n')), /hit_sound must name a declared asset/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-twice', { use: '      - type: health\n      - type: health\n' }), /declares component "health" more than once/))
})

test('declared components only go inside components lists, and undeclared ones point to the block', () => {
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'c-undeclared', { use: '      - type: mana\n' }), /unsupported node type "mana"; declare your own component with @arkzen:godot:component:<name>/))
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'c-children')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    fs.mkdirSync(path.join(fixtureDir, 'assets', 'audio'), { recursive: true })
    fs.writeFileSync(path.join(fixtureDir, 'assets', 'audio', 'beep.wav'), tinyWav())
    const source = `${GODOT_HEALTH}\n${fs.readFileSync(TATEMONO_PATH, 'utf8')}`
      .replace('name: godot-game', 'name: c-children')
      .replace('  - name: Sun\n    type: DirectionalLight3D', '  - name: Sun\n    type: DirectionalLight3D\n    children:\n      - type: health')
    fs.writeFileSync(path.join(fixtureDir, 'core.tsx'), source)
    assert.throws(() => generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir: path.join(tempDir, 'output') }), /components you declare can only be used inside a components list/)
  })
})

test('rejects custom components nested below the top level of the Godot player scene', () => {
  withTempDir(tempDir => {
    const fixtureDir = path.join(tempDir, 'c-nested')
    fs.mkdirSync(fixtureDir)
    copyTatemonoAssets(path.join(fixtureDir, 'assets'))
    fs.mkdirSync(path.join(fixtureDir, 'assets', 'audio'), { recursive: true })
    fs.writeFileSync(path.join(fixtureDir, 'assets', 'audio', 'beep.wav'), tinyWav())
    const source = `${GODOT_HEALTH}\n${fs.readFileSync(TATEMONO_PATH, 'utf8')}`
      .replace('name: godot-game', 'name: c-nested')
      .replace('  - type: AnimatedSprite3D\n    name: Sprite\n', '  - type: AnimatedSprite3D\n    name: Sprite\n    components:\n      - type: health\n')
    fs.writeFileSync(path.join(fixtureDir, 'core.tsx'), source)
    assert.throws(() => generateGodotProject({ tatemonoPath: path.join(fixtureDir, 'core.tsx'), outputDir: path.join(tempDir, 'output') }), /below the top level of the player scene/)
  })
})

test('rejects invalid custom component declarations in Godot', () => {
  const declared = body => `/* @arkzen:godot:component:health\n${body}\n*/\n/* @arkzen:godot:component:health:end */\n`
  const file = path => `/* @arkzen:file:health\npath: ${path}\n*/\nextends Node\n/* @arkzen:file:health:end */\n`
  const attempt = (name, declaration, pattern) => withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, name, { declaration, use: '      - type: health\n' }), pattern))
  attempt('d-nofile', declared('script: scripts/health.gd'), /script "scripts\/health\.gd" must be provided with an @arkzen:file block/)
  attempt('d-ext', declared('script: scripts/health.cs') + file('scripts/health.cs'), /script must end with \.gd/)
  attempt('d-unsafe', declared('script: ../health.gd') + file('scripts/health.gd'), /script must be a safe relative path/)
  attempt('d-class', declared('script: scripts/health.gd\nclass: Health') + file('scripts/health.gd'), /cannot set class, because Godot attaches the script file directly/)
  attempt('d-field', declared('script: scripts/health.gd\nfields:\n  max: { type: float }') + file('scripts/health.gd'), /fields\.max\.type must be one of/)
})

test('a Godot scene without custom components has no component data', () => {
  withTempDir(tempDir => {
    const outputDir = path.join(tempDir, 'output')
    generateGodotProject({ tatemonoPath: TATEMONO_PATH, outputDir })
    assert.doesNotMatch(readGodotMain(outputDir), /pluff_component\\+"/)
  })
})

// ---- events ----
const GODOT_EVENTS_BLOCK = `/* @arkzen:godot:events
enemy_died:
  description: An enemy ran out of health.
level_up: {}
*/
/* @arkzen:godot:events:end */
`
const GODOT_HEALTH_WITH_EVENT = GODOT_EVENTS_BLOCK + GODOT_HEALTH.replace('  extra: { type: any }\n', '  extra: { type: any }\n  on_death: { type: event }\n  watch: { type: list, of: event }\n')
const readGodotBus = outputDir => fs.readFileSync(path.join(outputDir, 'scripts', 'pluff_game.gd'), 'utf8')

test('declared events become constants in the Godot event script', () => {
  withTempDir(tempDir => {
    const bus = readGodotBus(generateGodotCustom(tempDir, 'events-game', { declaration: GODOT_HEALTH_WITH_EVENT }))
    assert.match(bus, /# An enemy ran out of health\.\nconst ENEMY_DIED := "enemy_died"\nconst LEVEL_UP := "level_up"\n/)
  })
})

test('the Godot event script has on, off, emit and clear that skip freed listeners', () => {
  withTempDir(tempDir => {
    const bus = readGodotBus(generateGodotCustom(tempDir, 'events-bus', { declaration: GODOT_HEALTH_WITH_EVENT }))
    assert.match(bus, /^extends RefCounted/)
    for (const signature of ['static func on(event_name: String, handler: Callable) -> void:', 'static func off(event_name: String, handler: Callable) -> void:', 'static func emit(event_name: String, data: Dictionary = {}) -> void:', 'static func clear() -> void:']) {
      assert.ok(bus.includes(signature), `missing ${signature}`)
    }
    assert.match(bus, /static func _listeners\(\) -> Dictionary:\n\tif not Engine\.has_meta\("pluff_events"\):\n\t\tEngine\.set_meta\("pluff_events", \{\}\)\n\treturn Engine\.get_meta\("pluff_events"\)/)
    assert.match(bus, /for handler in handlers\.duplicate\(\):\n\t\tvar callable := handler as Callable\n\t\tif callable\.is_valid\(\):\n\t\t\tcallable\.call\(data\)\n\t\telse:\n\t\t\thandlers\.erase\(handler\)/)
  })
})

test('the Godot event script exists even when no events are declared, with no constants', () => {
  withTempDir(tempDir => {
    const outputDir = path.join(tempDir, 'output')
    generateGodotProject({ tatemonoPath: TATEMONO_PATH, outputDir })
    const bus = readGodotBus(outputDir)
    assert.match(bus, /static func emit\(/)
    assert.doesNotMatch(bus, /^const /m)
  })
})

test('an event field in a Godot component only accepts declared events', () => {
  withTempDir(tempDir => {
    const main = readGodotMain(generateGodotCustom(tempDir, 'events-field', { declaration: GODOT_HEALTH_WITH_EVENT, use: '      - type: health\n        on_death: enemy_died\n        watch: [enemy_died, level_up]\n' }))
    assert.match(main, /on_death\\+":\\+"enemy_died/)
    assert.match(main, /watch\\+":\[\\+"enemy_died\\+",\\+"level_up/)
  })
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'events-typo', { declaration: GODOT_HEALTH_WITH_EVENT, use: '      - type: health\n        on_death: enemy_dead\n' }), /on_death must name a declared event/))
  withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, 'events-none', { declaration: GODOT_HEALTH.replace('  extra: { type: any }\n', '  extra: { type: any }\n  on_death: { type: event }\n'), use: '      - type: health\n        on_death: enemy_died\n' }), /on_death must name a declared event/))
})

test('rejects invalid Godot event declarations', () => {
  const attempt = (name, body, pattern) => withTempDir(tempDir => assert.throws(() => generateGodotCustom(tempDir, name, { declaration: `/* @arkzen:godot:events\n${body}\n*/\n/* @arkzen:godot:events:end */\n${GODOT_HEALTH}`, use: '      - type: health\n' }), pattern))
  attempt('ev-name', 'EnemyDied: {}', /event name "EnemyDied" must use lowercase/)
  attempt('ev-key', 'enemy_died:\n  payload: {}', /has unsupported key "payload"/)
  attempt('ev-shape', 'enemy_died: 5', /enemy_died must be a mapping/)
})
