import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { generateUnityProject } from './generator.js'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const TATEMONO_PATH = path.join(ROOT_DIR, 'tatemonos', 'dino-runner', 'core.tsx')

function withTempDir(run) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluff-unity-test-'))
  try {
    run(tempDir)
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

function createFixture(tempDir, name = 'dino-runner', source = fs.readFileSync(TATEMONO_PATH, 'utf8')) {
  const fixtureDir = path.join(tempDir, name)
  fs.mkdirSync(path.join(fixtureDir, 'assets'), { recursive: true })
  fs.copyFileSync(path.join(path.dirname(TATEMONO_PATH), 'assets', 'dino.svg'), path.join(fixtureDir, 'assets', 'dino.svg'))
  fs.copyFileSync(path.join(path.dirname(TATEMONO_PATH), 'assets', 'cactus.svg'), path.join(fixtureDir, 'assets', 'cactus.svg'))
  const tatemonoPath = path.join(fixtureDir, 'core.tsx')
  fs.writeFileSync(tatemonoPath, source.replace('name: dino-runner', `name: ${name}`))
  return tatemonoPath
}

test('generates a Unity project with SVG sprites and a playable runner', () => {
  withTempDir(tempDir => {
    const tatemonoPath = createFixture(tempDir)
    const outputDir = path.join(tempDir, 'project')

    const result = generateUnityProject({ tatemonoPath, outputDir })

    assert.equal(result.scene, 'Assets/Scenes/Main.unity')
    assert.equal(result.unityVersion, '6000.0.38f1')
    assert.equal(result.copiedAssetCount, 2)
    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Scenes', 'Main.unity')))
    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Resources', 'dino.svg')))
    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Resources', 'cactus.svg')))
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'DinoRunner.cs'), 'utf8'), /KeyCode\.Space/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'DinoRunner.cs'), 'utf8'), /Resources\.Load<Sprite>\("dino"\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'DinoRunner.cs'), 'utf8'), /camera\.orthographicSize = 5f/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'DinoRunner.cs'), 'utf8'), /KeyCode\.R/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'DinoRunner.cs'), 'utf8'), /new Color\(0\.2000f, 0\.5412f, 0\.3098f, 1f\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Packages', 'manifest.json'), 'utf8'), /com\.unity\.vectorgraphics/)
    assert.match(fs.readFileSync(path.join(outputDir, 'ProjectSettings', 'EditorBuildSettings.asset'), 'utf8'), /Assets\/Scenes\/Main\.unity/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Scenes', 'Main.unity'), 'utf8'), /7f5a48c11a654fd1a5b60123456789ab/)
    assert.match(fs.readFileSync(path.join(outputDir, '.github', 'workflows', 'unity-build.yml'), 'utf8'), /secrets\.UNITY_LICENSE/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Editor', 'PluffBuild.cs'), 'utf8'), /BuildPipeline\.BuildPlayer/)

    fs.writeFileSync(path.join(outputDir, 'stale-file.txt'), 'old output')
    generateUnityProject({ tatemonoPath, outputDir })
    assert.equal(fs.existsSync(path.join(outputDir, 'stale-file.txt')), false)
    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Scenes', 'Main.unity')))
  })
})

test('keeps existing runner visuals and pointer controls when optional blocks are absent', () => {
  withTempDir(tempDir => {
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
      .replace(/\/\* @arkzen:unity:visuals\r?\n[\s\S]*?\r?\n\*\/\r?\n\r?\n/, '')
      .replace(/\/\* @arkzen:unity:controls\r?\n[\s\S]*?\r?\n\*\/\r?\n\r?\n/, '')
    const tatemonoPath = createFixture(tempDir, 'default-runner', source)
    const outputDir = path.join(tempDir, 'project')

    generateUnityProject({ tatemonoPath, outputDir })

    const runner = fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'DinoRunner.cs'), 'utf8')
    assert.match(runner, /camera\.orthographicSize = 5f/)
    assert.match(runner, /Input\.GetKeyDown\(KeyCode\.R\) \|\| Input\.GetMouseButtonDown\(0\)/)
    assert.match(runner, /Input\.GetKeyDown\(KeyCode\.Space\) \|\| Input\.GetMouseButtonDown\(0\)/)
  })
})

test('rejects invalid runner settings and undeclared assets', () => {
  withTempDir(tempDir => {
    const invalidVersion = fs.readFileSync(TATEMONO_PATH, 'utf8').replace('unity_version: 6000.0.38f1', 'unity_version: 6.x')
    const invalidPath = createFixture(tempDir, 'invalid-game', invalidVersion)
    assert.throws(() => generateUnityProject({ tatemonoPath: invalidPath, outputDir: path.join(tempDir, 'version-output') }), /unity_version must be an explicit/)

    const invalidJump = fs.readFileSync(TATEMONO_PATH, 'utf8').replace('jump_key: Space', 'jump_key: SPACE')
    fs.writeFileSync(invalidPath, invalidJump.replace('name: dino-runner', 'name: invalid-game'))
    assert.throws(() => generateUnityProject({ tatemonoPath: invalidPath, outputDir: path.join(tempDir, 'jump-output') }), /jump_key must be one of/)

    const missingSprite = fs.readFileSync(TATEMONO_PATH, 'utf8').replace('dinosaur: dino', 'dinosaur: missing')
    fs.writeFileSync(invalidPath, missingSprite.replace('name: dino-runner', 'name: invalid-game'))
    assert.throws(() => generateUnityProject({ tatemonoPath: invalidPath, outputDir: path.join(tempDir, 'asset-output') }), /undeclared dinosaur asset/)
    assert.equal(fs.existsSync(path.join(tempDir, 'asset-output')), false)
  })
})

test('rejects invalid Unity visual and control settings', () => {
  withTempDir(tempDir => {
    const source = fs.readFileSync(TATEMONO_PATH, 'utf8')
    const invalidColor = createFixture(tempDir, 'invalid-color', source.replace('#b3e0f5', 'blue'))
    assert.throws(() => generateUnityProject({ tatemonoPath: invalidColor, outputDir: path.join(tempDir, 'invalid-color-output') }), /background_color must be a #RRGGBB color/)

    const invalidCamera = createFixture(tempDir, 'invalid-camera', source.replace('camera_size: 5', 'camera_size: 0'))
    assert.throws(() => generateUnityProject({ tatemonoPath: invalidCamera, outputDir: path.join(tempDir, 'invalid-camera-output') }), /camera_size must be a positive number/)

    const invalidControls = createFixture(tempDir, 'invalid-controls', source.replace('restart_key: R', 'restart_key: SPACE'))
    assert.throws(() => generateUnityProject({ tatemonoPath: invalidControls, outputDir: path.join(tempDir, 'invalid-controls-output') }), /restart_key must be one of/)
  })
})

test('requires Unity SVG assets to exist and preserves an existing output on failure', () => {
  withTempDir(tempDir => {
    const tatemonoPath = createFixture(tempDir, 'missing-asset')
    const outputDir = path.join(tempDir, 'project')
    fs.mkdirSync(outputDir)
    fs.writeFileSync(path.join(outputDir, 'keep.txt'), 'existing project')
    fs.rmSync(path.join(path.dirname(tatemonoPath), 'assets', 'cactus.svg'))

    assert.throws(
      () => generateUnityProject({ tatemonoPath, outputDir }),
      /Required SVG asset "cactus" does not exist/
    )
    assert.equal(fs.readFileSync(path.join(outputDir, 'keep.txt'), 'utf8'), 'existing project')
    assert.equal(fs.readdirSync(tempDir).filter(name => name.startsWith('.project-staging-')).length, 0)
  })
})

test('generates a general Unity scene project with native objects, lighting, behaviors, and build targets', () => {
  withTempDir(tempDir => {
    const tatemonoDir = path.join(tempDir, 'scene-game')
    fs.mkdirSync(tatemonoDir, { recursive: true })
    const tatemonoPath = path.join(tatemonoDir, 'core.tsx')
    fs.writeFileSync(tatemonoPath, `/* @arkzen:meta
name: scene-game
version: 1.0.0
description: Unity scene game
auth: false
*/

/* @arkzen:unity:project
mode: scene
unity_version: 6000.0.38f1
name: Scene Game
main_scene: Assets/Scenes/Main.unity
width: 1280
height: 720
*/

/* @arkzen:unity:environment
ambient_color: "#aabbcc"
ambient_intensity: 0.8
fog_enabled: true
fog_color: "#ddeeff"
fog_density: 0.02
*/

/* @arkzen:unity:scene:main
path: Assets/Scenes/Main.unity
nodes:
  - name: Ground
    type: plane
    position: [0, -0.5, 0]
    color: "#338a4f"
    components:
      - type: box_collider
        size: [10, 0.1, 10]
  - name: Player
    type: capsule
    position: [0, 1, 0]
    components:
      - type: character_controller
        speed: 6
        jump_height: 2
        gravity: -9.81
        camera_relative: true
      - type: rotate
        axis: [0, 1, 0]
        speed: 10
  - name: Sun
    type: light
    light_type: directional
    intensity: 1.2
    shadows: true
  - name: MainCamera
    type: camera
    main: true
    position: [0, 4, -7]
    components:
      - type: camera_follow
        target: Player
        offset: [0, 4, -7]
*/
/* @arkzen:unity:scene:main:end */

/* @arkzen:unity:export
targets: [windows, linux, webgl]
*/
`)

    const outputDir = path.join(tempDir, 'project')
    const result = generateUnityProject({ tatemonoPath, outputDir })

    assert.equal(result.scene, 'Assets/Scenes/Main.unity')
    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Scenes', 'Main.unity')))
    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json')))
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8'), /"type": "character_controller"/)
    const runtime = fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'PluffSceneBootstrap.cs'), 'utf8')
    assert.match(runtime, /GameObject\.CreatePrimitive/)
    assert.match(runtime, /RenderSettings\.fog/)
    assert.match(runtime, /movement\.cameraRelative = data\.camera_relative/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Editor', 'PluffBuild.cs'), 'utf8'), /BuildWindows\(\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Editor', 'PluffBuild.cs'), 'utf8'), /BuildLinux\(\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'Assets', 'Editor', 'PluffBuild.cs'), 'utf8'), /BuildWebgl\(\)/)
    assert.match(fs.readFileSync(path.join(outputDir, 'ProjectSettings', 'EditorBuildSettings.asset'), 'utf8'), /Assets\/Scenes\/Main\.unity/)
  })
})

test('rejects invalid general Unity scene references, components, and build targets', () => {
  withTempDir(tempDir => {
    const tatemonoDir = path.join(tempDir, 'scene-game')
    fs.mkdirSync(tatemonoDir, { recursive: true })
    const tatemonoPath = path.join(tatemonoDir, 'core.tsx')
    const source = `/* @arkzen:meta
name: scene-game
version: 1.0.0
description: Unity scene game
auth: false
*/
/* @arkzen:unity:project
mode: scene
unity_version: 6000.0.38f1
name: Scene Game
main_scene: Assets/Scenes/Main.unity
*/
/* @arkzen:unity:scene:main
path: Assets/Scenes/Main.unity
nodes:
  - name: MainCamera
    type: camera
    main: true
  - name: CameraRig
    type: empty
    components:
      - type: camera_follow
        target: MissingTarget
*/
/* @arkzen:unity:scene:main:end */
`
    fs.writeFileSync(tatemonoPath, source)
    assert.throws(() => generateUnityProject({ tatemonoPath, outputDir: path.join(tempDir, 'invalid') }), /missing camera-follow target/)

    fs.writeFileSync(tatemonoPath, source.replace('MissingTarget', 'Anything').replace('type: camera_follow', 'type: unknown_behavior'))
    assert.throws(() => generateUnityProject({ tatemonoPath, outputDir: path.join(tempDir, 'invalid-component') }), /unsupported component/)

    fs.writeFileSync(tatemonoPath, source.replace('target: MissingTarget', 'target: MainCamera') + '\n/* @arkzen:unity:export\ntargets: [unsupported]\n*/\n')
    assert.throws(() => generateUnityProject({ tatemonoPath, outputDir: path.join(tempDir, 'invalid-target') }), /Unsupported Unity build target/)
  })
})

test('generates Unity 2D physics and platformer/top-down controls from scene components', () => {
  withTempDir(tempDir => {
    const tatemonoDir = path.join(tempDir, 'scene-2d')
    fs.mkdirSync(path.join(tatemonoDir, 'assets'), { recursive: true })
    fs.copyFileSync(path.join(path.dirname(TATEMONO_PATH), 'assets', 'dino.svg'), path.join(tatemonoDir, 'assets', 'player.svg'))
    const tatemonoPath = path.join(tatemonoDir, 'core.tsx')
    fs.writeFileSync(tatemonoPath, `/* @arkzen:meta
name: scene-2d
version: 1.0.0
description: Unity 2D scene
auth: false
*/
/* @arkzen:unity:project
mode: scene
unity_version: 6000.0.38f1
name: 2D Scene
main_scene: Assets/Scenes/Main.unity
*/
/* @arkzen:unity:assets
player_art:
  source: assets/player.svg
*/
/* @arkzen:unity:scene:main
path: Assets/Scenes/Main.unity
nodes:
  - name: MainCamera
    type: camera
    main: true
    projection: orthographic
    orthographic_size: 5
  - name: Player
    type: sprite
    sprite: player_art
    components:
      - type: rigidbody_2d
      - type: box_collider_2d
        size: [0.8, 1]
      - type: platform_controller_2d
        speed: 6
        jump_velocity: 9
  - name: Wanderer
    type: sprite
    sprite: player_art
    components:
      - type: rigidbody_2d
        body_type: kinematic
        gravity_scale: 0
      - type: circle_collider_2d
        radius: 0.4
      - type: top_down_controller_2d
        speed: 2
*/
/* @arkzen:unity:scene:main:end */
`)

    const outputDir = path.join(tempDir, 'project')
    generateUnityProject({ tatemonoPath, outputDir })

    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Resources', 'player_art.svg')))
    assert.match(fs.readFileSync(path.join(outputDir, 'Packages', 'manifest.json'), 'utf8'), /com\.unity\.vectorgraphics/)
    const runtime = fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', 'PluffSceneBootstrap.cs'), 'utf8')
    assert.match(runtime, /BoxCollider2D/)
    assert.match(runtime, /Rigidbody2D/)
    assert.match(runtime, /PluffPlatformController2D/)
    assert.match(runtime, /PluffTopDownController2D/)
  })
})

test('accepts engine-neutral key names in Unity scene controllers', () => {
  withTempDir(tempDir => {
    const source = fs.readFileSync(path.join(ROOT_DIR, 'tatemonos', 'unity-scene-starter', 'core.tsx'), 'utf8')
      .replace('name: unity-scene-starter', 'name: neutral-keys')
      .replace('forward: W', 'forward: Up')
      .replace('jump: Space', 'jump: SPACE')
    const tatemonoDir = path.join(tempDir, 'neutral-keys')
    fs.mkdirSync(tatemonoDir, { recursive: true })
    const tatemonoPath = path.join(tatemonoDir, 'core.tsx')
    fs.writeFileSync(tatemonoPath, source)
    const outputDir = path.join(tempDir, 'output')
    generateUnityProject({ tatemonoPath, outputDir })
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.match(sceneJson, /"forward":\s*"UpArrow"/)
    assert.match(sceneJson, /"jump":\s*"Space"/)
  })
})

function generateUnityStarter(tempDir, name, patch) {
  const source = patch(fs.readFileSync(path.join(ROOT_DIR, 'tatemonos', 'unity-scene-starter', 'core.tsx'), 'utf8')
    .replace('name: unity-scene-starter', `name: ${name}`))
  const tatemonoDir = path.join(tempDir, name)
  fs.mkdirSync(tatemonoDir, { recursive: true })
  const tatemonoPath = path.join(tatemonoDir, 'core.tsx')
  fs.writeFileSync(tatemonoPath, source)
  const outputDir = path.join(tempDir, `${name}-out`)
  generateUnityProject({ tatemonoPath, outputDir })
  return outputDir
}

test('camera_follow zoom reaches the Unity scene data and the follow script', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'zoom-game', source => source.replace('smooth_speed: 8', 'smooth_speed: 8\n        zoom:\n          min_distance: 3\n          max_distance: 12\n          step: 0.5'))
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.match(sceneJson, /"min_distance":\s*3/)
    assert.match(sceneJson, /"step":\s*0\.5/)
    const scripts = fs.readdirSync(path.join(outputDir, 'Assets', 'Scripts')).map(file => fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', file), 'utf8')).join('\n')
    assert.match(scripts, /Input\.mouseScrollDelta\.y \* zoomStep/)
    assert.match(scripts, /PluffZoomData/)
  })
})

test('rejects invalid camera_follow zoom settings in Unity', () => {
  withTempDir(tempDir => {
    const withZoom = zoom => source => source.replace('smooth_speed: 8', `smooth_speed: 8\n        zoom:\n${zoom}`)
    assert.throws(() => generateUnityStarter(tempDir, 'zoom-order', withZoom('          min_distance: 10\n          max_distance: 4')), /min_distance must be smaller than max_distance/)
    assert.throws(() => generateUnityStarter(tempDir, 'zoom-key', withZoom('          speed: 3')), /zoom has unsupported key "speed"/)
  })
})

test('camera_follow orbit reaches the Unity scene data and the follow script', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'orbit-game', source => source.replace('smooth_speed: 8', 'smooth_speed: 8\n        orbit:\n          mouse_sensitivity: 0.01\n          min_pitch: 0.5\n          max_pitch: 1.3'))
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.match(sceneJson, /"mouse_sensitivity":\s*0\.01/)
    assert.match(sceneJson, /"max_pitch":\s*1\.3/)
    const scripts = fs.readdirSync(path.join(outputDir, 'Assets', 'Scripts')).map(file => fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', file), 'utf8')).join('\n')
    assert.match(scripts, /Input\.GetMouseButton\(1\)/)
    assert.match(scripts, /PluffOrbitData/)
  })
})

test('rejects invalid camera_follow orbit settings in Unity', () => {
  withTempDir(tempDir => {
    const withOrbit = orbit => source => source.replace('smooth_speed: 8', `smooth_speed: 8\n        orbit:\n${orbit}`)
    assert.throws(() => generateUnityStarter(tempDir, 'orbit-order', withOrbit('          min_pitch: 1.2\n          max_pitch: 0.5')), /max_pitch must be greater than min_pitch/)
    assert.throws(() => generateUnityStarter(tempDir, 'orbit-pi', withOrbit('          max_pitch: 4')), /max_pitch must not exceed PI/)
    assert.throws(() => generateUnityStarter(tempDir, 'orbit-key', withOrbit('          speed: 3')), /orbit has unsupported key "speed"/)
  })
})

test('a Unity controller action can be bound to several keys', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'multi-keys', source => source.replace('forward: W', 'forward: [W, Up]').replace('jump: Space', 'jump: [Space, Enter]'))
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.match(sceneJson, /"forward":\s*"W,UpArrow"/)
    assert.match(sceneJson, /"jump":\s*"Space,Return"/)
    assert.match(sceneJson, /"left":\s*"A"/)
    const scripts = fs.readdirSync(path.join(outputDir, 'Assets', 'Scripts')).map(file => fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', file), 'utf8')).join('\n')
    assert.match(scripts, /public static class PluffKeys/)
    assert.match(scripts, /PluffKeys\.Parse\(data\.forward\)/)
    assert.match(scripts, /PluffKeys\.Held\(forwardKey\)/)
    assert.match(scripts, /PluffKeys\.Pressed\(jumpKey\)/)
    assert.doesNotMatch(scripts, /Input\.GetKey\(forwardKey\)/)
  })
})

test('rejects invalid Unity key lists', () => {
  withTempDir(tempDir => {
    const bind = value => source => source.replace('forward: W', `forward: ${value}`)
    assert.throws(() => generateUnityStarter(tempDir, 'keys-empty', bind('[]')), /keys\.forward must name one to four keys/)
    assert.throws(() => generateUnityStarter(tempDir, 'keys-many', bind('[W, A, S, D, Space]')), /keys\.forward must name one to four keys/)
    assert.throws(() => generateUnityStarter(tempDir, 'keys-dupe', bind('[W, Up, up]')), /lists the same key more than once/)
    assert.throws(() => generateUnityStarter(tempDir, 'keys-bad', bind('[W, F13]')), /keys\.forward is not a supported Unity key/)
  })
})

const UNITY_KEYS_BLOCK = '        keys:\n          forward: W\n          backward: S\n          left: A\n          right: D\n          jump: Space\n'
const INPUT_BLOCK = 'height: 720\ninput:\n  actions:\n    move_up:\n      keys: [I, UP]\n    move_down:\n      keys: [K]\n    jump:\n      keys: [SPACE, ENTER]\n    interact:\n      keys: [E]'

test('Unity controllers take their default keys from the project input actions', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'shared-input', source => source.replace(UNITY_KEYS_BLOCK, '').replace('height: 720', INPUT_BLOCK))
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.match(sceneJson, /"forward":\s*"I,UpArrow"/)
    assert.match(sceneJson, /"backward":\s*"K"/)
    assert.match(sceneJson, /"jump":\s*"Space,Return"/)
    assert.match(sceneJson, /"left":\s*"A"/)
  })
})

test('a Unity controller keeps its own keys over the project input actions', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'own-keys', source => source
      .replace('height: 720', INPUT_BLOCK)
      .replace(UNITY_KEYS_BLOCK, '        keys:\n          forward: Down\n'))
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.match(sceneJson, /"forward":\s*"DownArrow"/)
    assert.match(sceneJson, /"backward":\s*"K"/)
  })
})

test('rejects invalid Unity project input actions', () => {
  withTempDir(tempDir => {
    const withInput = block => source => source.replace('height: 720', `height: 720\ninput:\n${block}`)
    assert.throws(() => generateUnityStarter(tempDir, 'in-key', withInput('  bindings: {}')), /project\.input has unsupported key "bindings"/)
    assert.throws(() => generateUnityStarter(tempDir, 'in-name', withInput('  actions:\n    MoveUp:\n      keys: [W]')), /invalid action name "MoveUp"/)
    assert.throws(() => generateUnityStarter(tempDir, 'in-bad', withInput('  actions:\n    jump:\n      keys: [F13]')), /actions\.jump\.keys has unsupported key "F13"/)
    assert.throws(() => generateUnityStarter(tempDir, 'in-extra', withInput('  actions:\n    jump:\n      keys: [W]\n      hold: true')), /actions\.jump has unsupported key "hold"/)
  })
})

test('names the input action when its keys do not fit a Unity 2D controller', () => {
  withTempDir(tempDir => {
    const tatemonoDir = path.join(tempDir, 'unity-garden-topdown')
    fs.mkdirSync(tatemonoDir, { recursive: true })
    fs.cpSync(path.join(ROOT_DIR, 'tatemonos', 'unity-garden-topdown'), tatemonoDir, { recursive: true })
    const tatemonoPath = path.join(tatemonoDir, 'core.tsx')
    fs.writeFileSync(tatemonoPath, fs.readFileSync(tatemonoPath, 'utf8').replace('height: 720', 'height: 720\ninput:\n  actions:\n    move_up:\n      keys: [Space]'))
    assert.throws(() => generateUnityProject({ tatemonoPath, outputDir: path.join(tempDir, 'out') }), /keys\.up \(from input action "move_up"\) is not a supported Unity key/)
  })
})

test('a Unity controller without keys or project input keeps the WASD and Space defaults', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'default-keys', source => source.replace(UNITY_KEYS_BLOCK, ''))
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    for (const [slot, key] of [['forward', 'W'], ['backward', 'S'], ['left', 'A'], ['right', 'D'], ['jump', 'Space']]) {
      assert.match(sceneJson, new RegExp(`"${slot}":\\s*"${key}"`))
    }
  })
})

test('a Unity character can run and ramp its speed with run_multiplier, acceleration and deceleration', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'run-game', source => source
      .replace('        camera_relative: true\n', '        camera_relative: true\n        run_multiplier: 1.8\n        acceleration: 30\n        deceleration: 40\n'))
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.match(sceneJson, /"run_multiplier":\s*1\.8/)
    assert.match(sceneJson, /"acceleration":\s*30/)
    assert.match(sceneJson, /"deceleration":\s*40/)
    assert.match(sceneJson, /"run":\s*"LeftShift"/)
    const scripts = fs.readdirSync(path.join(outputDir, 'Assets', 'Scripts')).map(file => fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', file), 'utf8')).join('\n')
    assert.match(scripts, /targetSpeed \*= runMultiplier/)
    assert.match(scripts, /Vector3\.MoveTowards\(horizontalVelocity, desired/)
    assert.match(scripts, /movement\.runKey = PluffKeys\.Parse\(data\.run\)/)
  })
})

test('the Unity run key comes from keys.run, then the project run input action', () => {
  withTempDir(tempDir => {
    const fromInput = generateUnityStarter(tempDir, 'run-input', source => source
      .replace('        camera_relative: true\n', '        camera_relative: true\n        run_multiplier: 2\n')
      .replace('height: 720', 'height: 720\ninput:\n  actions:\n    run:\n      keys: [R, SHIFT]'))
    assert.match(fs.readFileSync(path.join(fromInput, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8'), /"run":\s*"R,LeftShift"/)
  })
  withTempDir(tempDir => {
    const own = generateUnityStarter(tempDir, 'run-own', source => source
      .replace('        camera_relative: true\n', '        camera_relative: true\n        run_multiplier: 2\n')
      .replace('          jump: Space\n', '          jump: Space\n          run: Q\n')
      .replace('height: 720', 'height: 720\ninput:\n  actions:\n    run:\n      keys: [R]'))
    assert.match(fs.readFileSync(path.join(own, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8'), /"run":\s*"Q"/)
  })
})

test('a Unity scene without run_multiplier produces no run settings', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'no-run', source => source)
    const sceneJson = fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
    assert.doesNotMatch(sceneJson, /run_multiplier|"run"|"acceleration"|"deceleration"/)
  })
})

test('rejects invalid Unity run settings', () => {
  withTempDir(tempDir => {
    const withField = line => source => source.replace('        camera_relative: true\n', `        camera_relative: true\n${line}`)
    assert.throws(() => generateUnityStarter(tempDir, 'run-low', withField('        run_multiplier: 0.5\n')), /run_multiplier must be a number/)
    assert.throws(() => generateUnityStarter(tempDir, 'accel-zero', withField('        acceleration: 0\n')), /acceleration must be a number/)
    assert.throws(() => generateUnityStarter(tempDir, 'run-key-only', source => source.replace('          jump: Space\n', '          jump: Space\n          run: Q\n')), /keys\.run requires run_multiplier/)
  })
})

// ---- custom components ----
const HEALTH_DECLARATION = `/* @arkzen:unity:component:health
script: Assets/Scripts/Health.cs
description: Hit points and a team.
fields:
  max: { type: number, default: 100, min: 1 }
  team: { type: enum, values: [player, enemy], default: enemy }
  target: { type: node }
  hit_sound: { type: asset, kind: audio }
  extra: { type: any }
*/
/* @arkzen:unity:component:health:end */

/* @arkzen:file:health
path: Assets/Scripts/Health.cs
*/
using UnityEngine;
public class Health : MonoBehaviour, IPluffComponent
{
    public float max;
    public void PluffConfigure(PluffConfig config) { max = config.GetNumber("max"); }
}
/* @arkzen:file:health:end */
`

function tinyWavBytes() {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0); header.writeUInt32LE(36, 4); header.write('WAVE', 8); header.write('fmt ', 12)
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(8000, 24)
  header.writeUInt32LE(16000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36)
  return header
}

function generateUnityCustom(tempDir, name, { projectExtra = '', declaration = HEALTH_DECLARATION, use = '      - type: health\n        max: 40\n        team: player\n        target: Player\n        extra:\n          skills: [slash, dash]\n', withAudio = true } = {}) {
  const tatemonoDir = path.join(tempDir, name)
  fs.mkdirSync(path.join(tatemonoDir, 'assets'), { recursive: true })
  fs.writeFileSync(path.join(tatemonoDir, 'assets', 'hit.wav'), tinyWavBytes())
  fs.writeFileSync(path.join(tatemonoDir, 'assets', 'icon.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'))
  const assetsBlock = withAudio ? '/* @arkzen:unity:assets\nhit:\n  source: assets/hit.wav\nicon:\n  source: assets/icon.png\n*/\n\n' : ''
  const source = fs.readFileSync(path.join(ROOT_DIR, 'tatemonos', 'unity-scene-starter', 'core.tsx'), 'utf8')
    .replace('name: unity-scene-starter', `name: ${name}`)
    .replace('height: 720\n', `height: 720\n${projectExtra}`)
    .replace('/* @arkzen:unity:environment', `${declaration}\n${assetsBlock}/* @arkzen:unity:environment`)
    .replace('  - name: Ground\n    type: cube\n    position: [0, -0.5, 0]\n    scale: [20, 1, 20]\n    color: "#456b46"\n    components:\n', `  - name: Ground\n    type: cube\n    position: [0, -0.5, 0]\n    scale: [20, 1, 20]\n    color: "#456b46"\n    components:\n${use}`)
  const tatemonoPath = path.join(tatemonoDir, 'core.tsx')
  fs.writeFileSync(tatemonoPath, source)
  const outputDir = path.join(tempDir, `${name}-out`)
  generateUnityProject({ tatemonoPath, outputDir })
  return outputDir
}

const readUnityScenes = outputDir => fs.readFileSync(path.join(outputDir, 'Assets', 'Resources', 'pluff_scenes', 'main.json'), 'utf8')
const readUnityScripts = outputDir => fs.readdirSync(path.join(outputDir, 'Assets', 'Scripts')).map(file => fs.readFileSync(path.join(outputDir, 'Assets', 'Scripts', file), 'utf8')).join('\n')

test('a declared custom component is attached with its checked values in Unity', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityCustom(tempDir, 'custom-game')
    const scene = JSON.parse(readUnityScenes(outputDir))
    const ground = scene.nodes.find(node => node.name === 'Ground')
    const custom = ground.components.find(component => component.type === 'custom')
    assert.equal(custom.component, 'health')
    assert.equal(custom.component_class, 'Health')
    assert.deepEqual(JSON.parse(custom.config_json), { max: 40, team: 'player', target: 'Player', extra: { skills: ['slash', 'dash'] } })
    assert.ok(ground.components.some(component => component.type === 'box_collider'), 'built-in components still work next to custom ones')
    assert.ok(fs.existsSync(path.join(outputDir, 'Assets', 'Scripts', 'Health.cs')), 'the Tatemono script is written by the @arkzen:file block')
  })
})

test('the Unity runtime can attach custom components and read their data', () => {
  withTempDir(tempDir => {
    const scripts = readUnityScripts(generateUnityCustom(tempDir, 'custom-runtime'))
    assert.match(scripts, /public interface IPluffComponent/)
    assert.match(scripts, /void PluffConfigure\(PluffConfig config\)/)
    assert.match(scripts, /public sealed class PluffConfig/)
    assert.match(scripts, /public float GetNumber\(string name/)
    assert.match(scripts, /public GameObject GetNode\(string name\)/)
    assert.match(scripts, /public T GetAsset<T>\(string name\)/)
    assert.match(scripts, /public static class PluffJson/)
    assert.match(scripts, /case "custom":/)
    assert.match(scripts, /void AttachCustom\(GameObject target, PluffComponentData data\)/)
    assert.match(scripts, /AttachCustom\(custom\.Key, custom\.Value\)/)
  })
})

test('custom component defaults are filled in and asset references are checked by kind', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityCustom(tempDir, 'custom-defaults', { use: '      - type: health\n        hit_sound: hit\n' })
    const custom = JSON.parse(readUnityScenes(outputDir)).nodes.find(node => node.name === 'Ground').components.find(component => component.type === 'custom')
    assert.deepEqual(JSON.parse(custom.config_json), { max: 100, team: 'enemy', hit_sound: 'hit' })
  })
})

test('rejects invalid custom component uses in Unity', () => {
  const use = lines => ({ use: `      - type: health\n${lines}` })
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'c-range', use('        max: 0\n')), /component "health"\.max must be at least 1/))
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'c-key', use('        mana: 5\n')), /has unsupported key "mana"; health declares max, team, target, hit_sound, extra/))
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'c-enum', use('        team: neutral\n')), /team must be one of player, enemy/))
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'c-node', use('        target: Dragon\n')), /target must name an object in the same scene/))
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'c-kind', use('        hit_sound: icon\n')), /hit_sound must name a declared audio asset/))
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'c-asset', use('        hit_sound: missing\n')), /hit_sound must name a declared asset/))
})

test('an undeclared component type points the Tatemono to the component block', () => {
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'c-undeclared', { use: '      - type: mana\n' }), /unsupported component "mana"; declare your own with @arkzen:unity:component:<name>/))
})

test('rejects invalid custom component declarations in Unity', () => {
  const declared = body => `/* @arkzen:unity:component:health\n${body}\n*/\n/* @arkzen:unity:component:health:end */\n`
  const file = path => `/* @arkzen:file:health\npath: ${path}\n*/\nclass Health {}\n/* @arkzen:file:health:end */\n`
  const attempt = (name, declaration, pattern) => withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, name, { declaration, use: '      - type: health\n' }), pattern))
  attempt('d-nofile', declared('script: Assets/Scripts/Health.cs'), /script "Assets\/Scripts\/Health\.cs" must be provided with an @arkzen:file block/)
  attempt('d-outside', declared('script: Scripts/Health.cs') + file('Scripts/Health.cs'), /script must be under Assets\//)
  attempt('d-ext', declared('script: Assets/Scripts/Health.gd') + file('Assets/Scripts/Health.gd'), /script must end with \.cs/)
  attempt('d-reserved', declared('script: Assets/Scripts/Health.cs').replace(/component:health/g, 'component:rotate') + file('Assets/Scripts/Health.cs'), /name "rotate" is already a built-in component/)
  attempt('d-field', declared('script: Assets/Scripts/Health.cs\nfields:\n  max: { type: float }') + file('Assets/Scripts/Health.cs'), /fields\.max\.type must be one of/)
})

test('a Unity scene without custom components still builds and uses no custom data', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'no-custom', source => source)
    assert.doesNotMatch(readUnityScenes(outputDir), /"custom"|config_json":\s*"\{/)
  })
})

// ---- properties ----
const withGroundProperties = lines => source => source.replace('  - name: Ground\n    type: cube\n', `  - name: Ground\n    type: cube\n    properties:\n${lines}`)

test('node properties reach the Unity scene data as one JSON string', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityStarter(tempDir, 'props-game', withGroundProperties('      Renderer: { shadowCastingMode: Off, receiveShadows: false }\n      GameObject: { tag: Untagged, layer: 2 }\n      Config: { table: { rows: [1, 2] }, tint: "#FFAA00", offset: [0, 1, 0] }\n'))
    const ground = JSON.parse(readUnityScenes(outputDir)).nodes.find(node => node.name === 'Ground')
    assert.equal(Object.hasOwn(ground, 'properties'), false, 'the object form is replaced by the JSON string')
    assert.deepEqual(JSON.parse(ground.properties_json), {
      Renderer: { shadowCastingMode: 'Off', receiveShadows: false },
      GameObject: { tag: 'Untagged', layer: 2 },
      Config: { table: { rows: [1, 2] }, tint: '#FFAA00', offset: [0, 1, 0] },
    })
  })
})

test('the Unity runtime applies properties by reflection after components exist', () => {
  withTempDir(tempDir => {
    const scripts = readUnityScripts(generateUnityStarter(tempDir, 'props-runtime', withGroundProperties('      Renderer: { receiveShadows: false }\n')))
    assert.match(scripts, /public static class PluffProperties/)
    assert.match(scripts, /public string name, type, color, emission, sprite, model, projection, light_type, properties_json;/)
    assert.match(scripts, /propertyJobs\.Add\(new KeyValuePair<GameObject, string>\(gameObject, data\.properties_json\)\)/)
    assert.match(scripts, /AttachCustom\(custom\.Key, custom\.Value\);\n\s+foreach \(KeyValuePair<GameObject, string> job in propertyJobs\) PluffProperties\.Apply\(job\.Key, job\.Value\);/)
    assert.match(scripts, /type\.GetProperty\(name, flags\)/)
    assert.match(scripts, /Enum\.Parse\(type, label, true\)/)
    assert.match(scripts, /typeof\(UnityEngine\.Object\)\.IsAssignableFrom\(type\)/)
  })
})

test('a Unity object without properties has no properties data', () => {
  withTempDir(tempDir => {
    const ground = JSON.parse(readUnityScenes(generateUnityStarter(tempDir, 'no-props', source => source))).nodes.find(node => node.name === 'Ground')
    assert.equal(Object.hasOwn(ground, 'properties_json'), false)
  })
})

test('rejects invalid node properties in Unity', () => {
  withTempDir(tempDir => assert.throws(() => generateUnityStarter(tempDir, 'p-empty', withGroundProperties('      Light: {}\n')), /properties\.Light must be a non-empty mapping/))
  withTempDir(tempDir => assert.throws(() => generateUnityStarter(tempDir, 'p-target', withGroundProperties('      "Light.range": { a: 1 }\n')), /invalid target name "Light\.range"/))
  withTempDir(tempDir => assert.throws(() => generateUnityStarter(tempDir, 'p-name', withGroundProperties('      Light: { "a b": 1 }\n')), /invalid property name "a b"/))
  withTempDir(tempDir => assert.throws(() => generateUnityStarter(tempDir, 'p-shape', source => source.replace('  - name: Ground\n    type: cube\n', '  - name: Ground\n    type: cube\n    properties: 5\n')), /properties must be a mapping of targets to property mappings/))
})

// ---- events ----
const UNITY_EVENTS_BLOCK = `/* @arkzen:unity:events
enemy_died:
  description: An enemy ran out of health.
level_up: {}
*/
/* @arkzen:unity:events:end */
`
const HEALTH_WITH_EVENT = UNITY_EVENTS_BLOCK + HEALTH_DECLARATION.replace('  extra: { type: any }\n', '  extra: { type: any }\n  on_death: { type: event }\n  watch: { type: list, of: event }\n')

test('declared events become typed constants in the Unity runtime', () => {
  withTempDir(tempDir => {
    const scripts = readUnityScripts(generateUnityCustom(tempDir, 'events-game', { declaration: HEALTH_WITH_EVENT }))
    assert.match(scripts, /public static class PluffEvents\n\{\n    \/\/ An enemy ran out of health\.\n    public const string EnemyDied = "enemy_died";\n    public const string LevelUp = "level_up";\n\}/)
  })
})

test('the Unity runtime has an event bus that survives a failing listener and is cleared on load', () => {
  withTempDir(tempDir => {
    const scripts = readUnityScripts(generateUnityCustom(tempDir, 'events-bus', { declaration: HEALTH_WITH_EVENT }))
    assert.match(scripts, /public static class PluffGame/)
    for (const method of ['On(string name, Action<Dictionary<string, object>> handler)', 'Off(string name, Action<Dictionary<string, object>> handler)', 'Emit(string name, Dictionary<string, object> data = null)', 'Clear()']) {
      assert.ok(scripts.includes(`public static void ${method}`), `missing ${method}`)
    }
    assert.match(scripts, /foreach \(Action<Dictionary<string, object>> handler in list\.ToArray\(\)\)\n\s+\{\n\s+try \{ handler\(payload\); \}\n\s+catch \(Exception error\) \{ Debug\.LogException\(error\); \}/)
    assert.match(scripts, /PluffGame\.Clear\(\);\n\s+PluffPlayer\.Reset\(\);\n\s+PluffNpc\.All\.Clear\(\);\n\s+TextAsset json = Resources\.Load<TextAsset>/)
  })
})

test('the event bus exists even when no events are declared, with no constants class', () => {
  withTempDir(tempDir => {
    const scripts = readUnityScripts(generateUnityStarter(tempDir, 'no-events', source => source))
    assert.match(scripts, /public static class PluffGame/)
    assert.doesNotMatch(scripts, /class PluffEvents/)
  })
})

test('an event field in a Unity component only accepts declared events', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityCustom(tempDir, 'events-field', { declaration: HEALTH_WITH_EVENT, use: '      - type: health\n        on_death: enemy_died\n        watch: [enemy_died, level_up]\n' })
    const custom = JSON.parse(readUnityScenes(outputDir)).nodes.find(node => node.name === 'Ground').components.find(component => component.type === 'custom')
    const values = JSON.parse(custom.config_json)
    assert.equal(values.on_death, 'enemy_died')
    assert.deepEqual(values.watch, ['enemy_died', 'level_up'])
  })
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'events-typo', { declaration: HEALTH_WITH_EVENT, use: '      - type: health\n        on_death: enemy_dead\n' }), /on_death must name a declared event/))
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'events-none', { declaration: HEALTH_DECLARATION.replace('  extra: { type: any }\n', '  extra: { type: any }\n  on_death: { type: event }\n'), use: '      - type: health\n        on_death: enemy_died\n' }), /on_death must name a declared event/))
})

test('rejects invalid Unity event declarations', () => {
  const attempt = (name, body, pattern) => withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, name, { declaration: `/* @arkzen:unity:events\n${body}\n*/\n/* @arkzen:unity:events:end */\n${HEALTH_DECLARATION}`, use: '      - type: health\n' }), pattern))
  attempt('ev-name', 'EnemyDied: {}', /event name "EnemyDied" must use lowercase/)
  attempt('ev-key', 'enemy_died:\n  payload: {}', /has unsupported key "payload"/)
  attempt('ev-shape', 'enemy_died: 5', /enemy_died must be a mapping/)
})

// ---- npc, dialogue ui and minimap ----
const NPC_USE = '      - type: npc\n        id: elder_1\n        name: Maren\n        dialogue:\n          - "Hello, traveler."\n          - "Welcome."\n        wander: { radius: 5 }\n        on_interact: met_elder\n'
const generateUnityNpc = (tempDir, name, options = {}) => generateUnityCustom(tempDir, name, { declaration: '', use: NPC_USE, ...options })
const groundComponents = outputDir => JSON.parse(readUnityScenes(outputDir)).nodes.find(node => node.name === 'Ground').components
const npcOf = outputDir => JSON.parse(groundComponents(outputDir).find(component => component.type === 'npc').config_json)

test('an npc component reaches the Unity scene data with the Godot defaults filled in', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityNpc(tempDir, 'npc-game')
    assert.deepEqual(npcOf(outputDir), {
      custom: false, id: 'elder_1', names: ['Maren'], on_interact: 'met_elder',
      dialogue: [['Hello, traveler.', 'Welcome.']], interact_radius: 1.2, interact_action: 'interact',
      wander: { radius: 5, speed: 1.5, wait_min: 1, wait_max: 4, idle_chance: 0.25 },
      interact_keys: ['E'],
    })
    assert.ok(groundComponents(outputDir).some(component => component.type === 'box_collider'), 'built-in components still work next to an npc')
  })
})

test('the npc talk keys come from the project interact input action', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityNpc(tempDir, 'npc-keys', { projectExtra: 'input:\n  actions:\n    interact:\n      keys: [F, ENTER]\n' })
    assert.deepEqual(npcOf(outputDir).interact_keys, ['F', 'Return'])
  })
  withTempDir(tempDir => {
    const use = NPC_USE.replace('        on_interact: met_elder\n', '        interact_action: talk\n')
    const outputDir = generateUnityNpc(tempDir, 'npc-action', { use, projectExtra: 'input:\n  actions:\n    talk:\n      keys: [T]\n' })
    assert.deepEqual([npcOf(outputDir).interact_action, npcOf(outputDir).interact_keys], ['talk', ['T']])
  })
})

test('a scene with an npc gets the ui data, and a scene without npcs does not', () => {
  withTempDir(tempDir => {
    const scene = JSON.parse(readUnityScenes(generateUnityNpc(tempDir, 'npc-ui')))
    const ui = JSON.parse(scene.ui_json)
    assert.equal(ui.renderer, 'builtin')
    assert.equal(ui.prompt.text, 'Press {key} to talk')
    assert.equal(ui.minimap.enabled, false)
  })
  withTempDir(tempDir => assert.equal(Object.hasOwn(JSON.parse(readUnityScenes(generateUnityStarter(tempDir, 'npc-none', source => source))), 'ui_json'), false))
})

test('every part of the ui can be restyled from the Unity project block', () => {
  withTempDir(tempDir => {
    const projectExtra = `ui:
  prompt: { text: "[{key}] speak to {name}", style: { background: "#00000099", text_color: "#FFEEAA", font_size: 22, anchor: bottom, offset: [0, 40] } }
  dialogue: { show_name: false, style: { texture: icon, width: 640, height: 160, padding: 16, opacity: 0.9 } }
  minimap: { shape: circle, size: [140, 140], anchor: bottom-left, offset: [20, 20], range: 30, rotate_with_player: true, markers: { player: { color: "#00FF88", size: 8, shape: triangle }, npc: { texture: icon, size: 10 } } }
`
    const ui = JSON.parse(JSON.parse(readUnityScenes(generateUnityNpc(tempDir, 'npc-restyle', { projectExtra }))).ui_json)
    assert.equal(ui.prompt.text, '[{key}] speak to {name}')
    assert.equal(ui.prompt.style.font_size, 22)
    assert.equal(ui.dialogue.show_name, false)
    assert.equal(ui.dialogue.style.texture, 'icon')
    assert.equal(ui.minimap.enabled, true)
    assert.equal(ui.minimap.shape, 'circle')
    assert.equal(ui.minimap.range, 30)
    assert.deepEqual(ui.minimap.markers.player, { color: '#00FF88', size: 8, shape: 'triangle' })
    assert.deepEqual(ui.minimap.markers.npc, { color: '#FFD166', size: 10, shape: 'dot', texture: 'icon' })
  })
})

test('a minimap alone starts the ui system, and renderer custom keeps the logic but draws nothing', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityCustom(tempDir, 'minimap-only', { declaration: '', use: '      - type: rotate\n', projectExtra: 'ui:\n  minimap: {}\n' })
    assert.equal(JSON.parse(JSON.parse(readUnityScenes(outputDir)).ui_json).minimap.enabled, true)
  })
  withTempDir(tempDir => {
    const ui = JSON.parse(JSON.parse(readUnityScenes(generateUnityNpc(tempDir, 'npc-custom-ui', { projectExtra: 'ui:\n  renderer: custom\n' }))).ui_json)
    assert.deepEqual(ui, { renderer: 'custom' })
  })
})

test('a custom npc is only registered and needs no ui system', () => {
  withTempDir(tempDir => {
    const outputDir = generateUnityNpc(tempDir, 'npc-registered', { use: '      - type: npc\n        custom: true\n        id: guard\n        name: Guard\n' })
    assert.deepEqual(npcOf(outputDir), { custom: true, id: 'guard', names: ['Guard'] })
    assert.equal(Object.hasOwn(JSON.parse(readUnityScenes(outputDir)), 'ui_json'), false)
  })
})

test('the Unity runtime wanders npcs, runs dialogue, draws the ui and sends the built-in events', () => {
  withTempDir(tempDir => {
    const scripts = readUnityScripts(generateUnityNpc(tempDir, 'npc-runtime'))
    for (const type of ['public sealed class PluffNpc : MonoBehaviour', 'public sealed class PluffNpcSystem : MonoBehaviour', 'public static class PluffPlayer', 'public sealed class PluffStyle', 'public sealed class PluffMarker', 'public static class PluffData']) {
      assert.ok(scripts.includes(type), `missing ${type}`)
    }
    for (const event of ['npc_in_range', 'npc_out_of_range', 'dialogue_open', 'dialogue_line', 'dialogue_close']) {
      assert.match(scripts, new RegExp(`PluffGame\\.Emit\\("${event}"`))
    }
    assert.match(scripts, /void OnGUI\(\)/)
    assert.match(scripts, /Physics\.SphereCast\(origin, 0\.25f, direction, out hit, distance \+ 0\.3f\)/)
    assert.match(scripts, /PluffPlayer\.SetControllersEnabled\(false\)/)
    assert.match(scripts, /case "npc":\n\s+\{\n\s+PluffNpc npc = gameObject\.AddComponent<PluffNpc>\(\);\n\s+npc\.Configure\(data\.config_json\);/)
    assert.match(scripts, /systemObject\.AddComponent<PluffNpcSystem>\(\)\.Configure\(scene\.ui_json\)/)
    assert.equal((scripts.match(/PluffPlayer\.Register\(movement\);/g) ?? []).length, 3, 'all three movement controllers register the player')
    assert.match(scripts, /public string name, type, color, emission, sprite, model, projection, light_type, properties_json;/)
    assert.match(scripts, /public string ui_json;/)
  })
})

test('npc events can be listened to from a component event field, and cannot be declared again', () => {
  withTempDir(tempDir => {
    const declaration = HEALTH_DECLARATION.replace('  extra: { type: any }\n', '  extra: { type: any }\n  trigger: { type: event }\n')
    const outputDir = generateUnityCustom(tempDir, 'npc-event-field', { declaration, use: '      - type: health\n        trigger: dialogue_open\n' })
    const custom = groundComponents(outputDir).find(component => component.type === 'custom')
    assert.equal(JSON.parse(custom.config_json).trigger, 'dialogue_open')
  })
  withTempDir(tempDir => assert.throws(() => generateUnityCustom(tempDir, 'npc-event-redeclare', { declaration: `/* @arkzen:unity:events\nnpc_in_range: {}\n*/\n${HEALTH_DECLARATION}`, use: '      - type: health\n' }), /event "npc_in_range" is built in and cannot be declared/))
})

test('rejects invalid npc and ui settings in Unity', () => {
  const use = lines => ({ use: `      - type: npc\n${lines}` })
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'n-nodialogue', use('        name: Maren\n')), /component "npc"\.dialogue must be a non-empty list/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'n-key', use('        dialogue: ["Hi"]\n        mood: sad\n')), /has unsupported key "mood"/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'n-names', use('        dialogue: ["Hi"]\n        name: [Maren, Tobin]\n')), /name must be one name; a list of names is for spawn rules/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'n-action', use('        dialogue: ["Hi"]\n        interact_action: chat\n')), /interact_action must name a declared input action/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'n-twice', { use: `${NPC_USE}${NPC_USE}` }), /declares component "npc" more than once/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'u-key', { projectExtra: 'ui:\n  theme: dark\n' }), /project\.ui has unsupported key "theme"/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'u-color', { projectExtra: 'ui:\n  prompt: { style: { background: red } }\n' }), /background must be a #RRGGBB or #RRGGBBAA color/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'u-texture', { projectExtra: 'ui:\n  dialogue: { style: { texture: hit } }\n' }), /texture must name a declared image asset/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'u-font', { projectExtra: 'ui:\n  prompt: { style: { font: icon } }\n' }), /font must name a declared font asset/))
  withTempDir(tempDir => assert.throws(() => generateUnityNpc(tempDir, 'u-custom', { projectExtra: 'ui:\n  renderer: custom\n  minimap: {}\n' }), /ui\.minimap cannot be set when renderer is custom/))
})
