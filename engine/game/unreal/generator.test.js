import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { generateUnrealProject } from './generator.js'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const TATEMONOS_DIR = path.join(ROOT_DIR, 'tatemonos')
const readSource = name => fs.readFileSync(path.join(TATEMONOS_DIR, name, 'core.tsx'), 'utf8')

function withTempDir(run) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluff-unreal-test-'))
  try {
    run(tempDir)
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

function createFixture(tempDir, name, source) {
  const fixtureDir = path.join(tempDir, name)
  fs.mkdirSync(fixtureDir, { recursive: true })
  const tatemonoPath = path.join(fixtureDir, 'core.tsx')
  fs.writeFileSync(tatemonoPath, source.replace(/^name: .+$/m, `name: ${name}`))
  return tatemonoPath
}

function generate(tempDir, name, source, outputName = 'project') {
  const tatemonoPath = createFixture(tempDir, name, source)
  const outputDir = path.join(tempDir, outputName)
  const result = generateUnrealProject({ tatemonoPath, outputDir })
  return { result, outputDir }
}

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const text = (outputDir, ...parts) => fs.readFileSync(path.join(outputDir, ...parts), 'utf8')

test('generates a complete Unreal C++ project for the scene starter', () => {
  withTempDir(tempDir => {
    const { result, outputDir } = generate(tempDir, 'unreal-scene-starter', readSource('unreal-scene-starter'))
    assert.equal(result.moduleName, 'UnrealSceneStarter')
    assert.equal(result.unrealVersion, '5.6')
    assert.equal(result.scene, 'main')
    assert.deepEqual(result.scenes, ['main'])

    for (const file of [
      'UnrealSceneStarter.uproject',
      'Config/DefaultEngine.ini', 'Config/DefaultGame.ini', 'Config/DefaultGameUserSettings.ini',
      'Content/PluffScenes/main.json',
      'Source/UnrealSceneStarter.Target.cs', 'Source/UnrealSceneStarterEditor.Target.cs',
      'Source/UnrealSceneStarter/UnrealSceneStarter.Build.cs',
      'Source/UnrealSceneStarter/UnrealSceneStarter.cpp', 'Source/UnrealSceneStarter/UnrealSceneStarter.h',
      'Source/UnrealSceneStarter/PluffGameMode.h', 'Source/UnrealSceneStarter/PluffGameMode.cpp',
      'Source/UnrealSceneStarter/PluffCharacter.h', 'Source/UnrealSceneStarter/PluffCharacter.cpp',
      'Source/UnrealSceneStarter/PluffComponents.h', 'Source/UnrealSceneStarter/PluffComponents.cpp',
      'Scripts/package-windows.bat', 'Scripts/package-linux.sh', '.gitignore', 'README.md',
    ]) assert.ok(fs.existsSync(path.join(outputDir, file)), `${file} should exist`)

    const uproject = readJson(path.join(outputDir, 'UnrealSceneStarter.uproject'))
    assert.equal(uproject.EngineAssociation, '5.6')
    assert.equal(uproject.Modules[0].Name, 'UnrealSceneStarter')

    const engineIni = text(outputDir, 'Config', 'DefaultEngine.ini')
    assert.match(engineIni, /GameDefaultMap=\/Engine\/Maps\/Entry/)
    assert.match(engineIni, /GlobalDefaultGameMode=\/Script\/UnrealSceneStarter\.PluffGameMode/)
    assert.match(text(outputDir, 'Config', 'DefaultGame.ini'), /DirectoriesToAlwaysStageAsNonUFS=\(Path="PluffScenes"\)/)
    assert.match(text(outputDir, 'Config', 'DefaultGame.ini'), /^ProjectID=[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/m)
    assert.match(text(outputDir, 'Config', 'DefaultGameUserSettings.ini'), /ResolutionSizeX=1280/)

    assert.match(text(outputDir, 'Source', 'UnrealSceneStarter', 'PluffGameMode.h'), /class UNREALSCENESTARTER_API APluffGameMode/)
    assert.match(text(outputDir, 'Source', 'UnrealSceneStarter', 'PluffGameMode.cpp'), /MainSceneKey = TEXT\("main"\)/)
    assert.match(text(outputDir, 'Source', 'UnrealSceneStarter', 'UnrealSceneStarter.cpp'), /IMPLEMENT_PRIMARY_GAME_MODULE\(FDefaultGameModuleImpl, UnrealSceneStarter, "UnrealSceneStarter"\)/)
    assert.match(text(outputDir, 'Source', 'UnrealSceneStarter', 'UnrealSceneStarter.Build.cs'), /"Json"/)
    assert.match(text(outputDir, 'Source', 'UnrealSceneStarter.Target.cs'), /class UnrealSceneStarterTarget : TargetRules/)
    assert.match(text(outputDir, 'Source', 'UnrealSceneStarterEditor.Target.cs'), /TargetType\.Editor/)

    assert.match(text(outputDir, 'Scripts', 'package-windows.bat'), /-platform=Win64 -clientconfig=Development/)
    assert.match(text(outputDir, 'Scripts', 'package-linux.sh'), /RunUAT\.sh/)
    if (process.platform !== 'win32') assert.ok(fs.statSync(path.join(outputDir, 'Scripts', 'package-linux.sh')).mode & 0o100, 'shell script is executable')
    assert.equal(fs.existsSync(path.join(outputDir, '.github')), false, 'Phase 1 ships no CI workflow')
    assert.equal(fs.existsSync(path.join(outputDir, 'Scripts', 'package-macos.sh')), false, 'only declared targets get scripts')
  })
})

test('scene JSON is converted to Unreal space (centimeters, Z-up, quaternions)', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'unreal-scene-starter', readSource('unreal-scene-starter'))
    const scene = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))
    assert.equal(scene.scene, 'main')
    assert.deepEqual(scene.environment.ambient, { color: '#a9c7d7', intensity: 0.8 })
    assert.deepEqual(scene.environment.fog, { density: 0.008, color: '#c5e0dc' })

    const byName = Object.fromEntries(scene.nodes.map(node => [node.name, node]))
    assert.deepEqual(byName.Ground.location, [0, 0, -50])
    assert.deepEqual(byName.Ground.scale, [20, 20, 1])
    assert.equal(byName.Ground.color, '#456b46')

    const player = byName.Player
    assert.deepEqual(player.location, [0, 0, 100])
    assert.deepEqual(player.scale, [1, 1, 2])
    const controller = player.components[0]
    assert.equal(controller.type, 'character_controller')
    assert.equal(controller.speed_cm, 500)
    assert.equal(controller.jump_height_cm, 160)
    assert.ok(Math.abs(controller.gravity_scale - 20 / 9.81) < 1e-5)
    assert.equal(controller.camera_relative, true)
    assert.deepEqual(controller.keys, { forward: 'W', backward: 'S', left: 'A', right: 'D', jump: 'SpaceBar' })

    assert.deepEqual(byName.Beacon.location, [100, 200, 100])
    assert.equal(byName.Beacon.emission, '#168a7d')
    assert.deepEqual(byName.Beacon.components[0], { type: 'rotate', axis: [0, 0, 1], degrees_per_second: 35 })

    assert.equal(byName.Sun.light_type, 'directional')
    assert.equal(byName.Sun.intensity, 1.2)
    assert.equal(byName.Sun.range_cm, undefined)
    assert.equal(byName.Sun.rotation.length, 4)

    const camera = byName.MainCamera
    assert.equal(camera.main, true)
    assert.equal(camera.field_of_view, 60)
    assert.deepEqual(camera.components[0], { type: 'camera_follow', target: 'Player', offset_cm: [-700, 0, 400], smooth_speed: 8 })
  })
})

test('physics playground: physics bodies, point light and defaults', () => {
  withTempDir(tempDir => {
    const { outputDir, result } = generate(tempDir, 'unreal-physics-playground', readSource('unreal-physics-playground'))
    assert.equal(result.scene, 'arena')
    assert.match(text(outputDir, 'Source', 'UnrealPhysicsPlayground', 'PluffGameMode.cpp'), /MainSceneKey = TEXT\("arena"\)/)
    const scene = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'arena.json'))
    const byName = Object.fromEntries(scene.nodes.map(node => [node.name, node]))
    assert.deepEqual(byName.CrateBottom.components[0], { type: 'physics', mass: 20, use_gravity: true })
    assert.deepEqual(byName.FloatingOrb.components[0], { type: 'physics', mass: 1, use_gravity: false })
    assert.equal(byName.LampPost.light_type, 'point')
    assert.equal(byName.LampPost.range_cm, 1400)
    assert.equal(byName.LampPost.shadows, false)
    assert.equal(byName.LampPost.color, '#ffd9a0')
    assert.equal(byName.MainCamera.field_of_view, 70)
    assert.equal(scene.environment.fog, undefined)
    assert.ok(Math.abs(byName.Player.components[0].gravity_scale - 25 / 9.81) < 1e-5)
    assert.ok(fs.existsSync(path.join(outputDir, 'Scripts', 'package-macos.sh')))
  })
})

test('sky garden: orthographic camera, children, spot light', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'unreal-sky-garden', readSource('unreal-sky-garden'))
    const scene = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'garden.json'))
    const byName = Object.fromEntries(scene.nodes.map(node => [node.name, node]))
    const camera = byName.TopCamera
    assert.equal(camera.projection, 'orthographic')
    assert.equal(camera.field_of_view, undefined)
    assert.ok(Math.abs(camera.ortho_width - 2 * 9 * (1280 / 720) * 100) < 1e-3)
    assert.equal(byName.Pinwheel.type, 'empty')
    assert.deepEqual(byName.Pinwheel.children.map(child => child.name), ['BladeNorth', 'BladeSouth', 'BladeEast', 'BladeWest'])
    assert.deepEqual(byName.Pinwheel.children[0].location, [100, 0, 0])
    assert.equal(byName.LanternSpot.light_type, 'spot')
    assert.equal(byName.LanternSpot.spot_angle, 35)
    assert.equal(byName.LanternSpot.range_cm, 800)
  })
})

test('every shipped Unreal tatemono generates', () => {
  const names = fs.readdirSync(TATEMONOS_DIR).filter(name => name.startsWith('unreal-'))
  assert.ok(names.length >= 3, 'at least three Unreal tatemonos ship with Pluff')
  for (const name of names) {
    withTempDir(tempDir => {
      const result = generateUnrealProject({ tatemonoPath: path.join(TATEMONOS_DIR, name, 'core.tsx'), outputDir: path.join(tempDir, 'out') })
      assert.ok(fs.existsSync(path.join(tempDir, 'out', `${result.moduleName}.uproject`)), name)
    })
  }
})

test('regeneration replaces the whole folder and a failed run keeps the old output', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
    const { outputDir } = generate(tempDir, 'unreal-scene-starter', source)
    fs.writeFileSync(path.join(outputDir, 'stale.txt'), 'old')
    generate(tempDir, 'unreal-scene-starter', source)
    assert.equal(fs.existsSync(path.join(outputDir, 'stale.txt')), false)

    const broken = source.replace('type: cylinder', 'type: dodecahedron')
    assert.throws(() => generate(tempDir, 'unreal-scene-starter', broken), /type must be one of/)
    assert.ok(fs.existsSync(path.join(outputDir, 'UnrealSceneStarter.uproject')))
    assert.deepEqual(fs.readdirSync(tempDir).sort(), ['project', 'unreal-scene-starter'])
  })
})

test('@arkzen:file blocks are written last and can replace generated files', () => {
  withTempDir(tempDir => {
    const extra = `
/* @arkzen:file:extra-note
path: Source/Notes.txt
*/
hand written
/* @arkzen:file:extra-note:end */

/* @arkzen:file:settings
path: Config/DefaultGameUserSettings.ini
*/
[/Script/Engine.GameUserSettings]
ResolutionSizeX=800
/* @arkzen:file:settings:end */
`
    const { result, outputDir } = generate(tempDir, 'unreal-scene-starter', readSource('unreal-scene-starter') + extra)
    assert.deepEqual(result.freeFiles.written.sort(), ['Config/DefaultGameUserSettings.ini', 'Source/Notes.txt'])
    assert.deepEqual(result.freeFiles.overridden, ['Config/DefaultGameUserSettings.ini'])
    assert.match(text(outputDir, 'Source', 'Notes.txt'), /hand written/)
    assert.match(text(outputDir, 'Config', 'DefaultGameUserSettings.ini'), /ResolutionSizeX=800/)
  })
})

test('module names come from the tatemono name', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
    assert.equal(generate(tempDir, 'unreal-scene-starter', source).result.moduleName, 'UnrealSceneStarter')
  })
  withTempDir(tempDir => {
    const { result, outputDir } = generate(tempDir, '3d-demo', readSource('unreal-scene-starter'))
    assert.equal(result.moduleName, 'Pluff3dDemo')
    assert.ok(fs.existsSync(path.join(outputDir, 'Pluff3dDemo.uproject')))
    assert.match(text(outputDir, 'Source', 'Pluff3dDemo', 'PluffGameMode.h'), /PLUFF3DDEMO_API/)
  })
  withTempDir(tempDir => {
    assert.throws(() => generate(tempDir, 'engine', readSource('unreal-scene-starter')), /clashes with an engine module/)
  })
})

test('several scenes: main_scene defaults to the first and every scene gets a JSON file', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('main_scene: main\n', '')
      .replace('/* @arkzen:unreal:export', `/* @arkzen:unreal:scene:menu
nodes:
  - name: Backdrop
    type: plane
  - name: MenuCamera
    type: camera
    main: true
    position: [0, 3, -5]
*/
/* @arkzen:unreal:scene:menu:end */

/* @arkzen:unreal:export`)
    const { result, outputDir } = generate(tempDir, 'unreal-scene-starter', source)
    assert.equal(result.scene, 'main')
    assert.deepEqual(result.scenes, ['main', 'menu'])
    assert.ok(fs.existsSync(path.join(outputDir, 'Content', 'PluffScenes', 'menu.json')))
  })
})

const invalidCases = [
  ['unquoted unreal_version', s => s.replace('unreal_version: "5.6"', 'unreal_version: 5.6'), /unreal_version must be a quoted string/],
  ['non-5 unreal_version', s => s.replace('unreal_version: "5.6"', 'unreal_version: "4.27"'), /must look like "5\.6"/],
  ['unknown project key', s => s.replace('width: 1280', 'width: 1280\nfps: 60'), /@arkzen:unreal:project has unsupported key "fps"/],
  ['non-scene mode', s => s.replace('mode: scene', 'mode: runner'), /mode must be "scene"/],
  ['bad default_map', s => s.replace('width: 1280', 'width: 1280\ndefault_map: ../escape'), /default_map must be an Unreal asset path/],
  ['unknown main_scene', s => s.replace('main_scene: main', 'main_scene: nope'), /main_scene "nope" must match a declared scene name/],
  ['missing project block', s => s.replace(/\/\* @arkzen:unreal:project[\s\S]*?\*\/\n/, ''), /A @arkzen:unreal:project block is required/],
  ['missing scene blocks', s => s.replace(/\/\* @arkzen:unreal:scene:main\n[\s\S]*?:end \*\/\n/, ''), /At least one @arkzen:unreal:scene:<name> block is required/],
  ['scene without :end', s => s.replace('/* @arkzen:unreal:scene:main:end */\n', ''), /must close with \/\* @arkzen:unreal:scene:main:end \*\//],
  ['unsupported node type', s => s.replace('type: sphere', 'type: capsule'), /type must be one of empty, cube, sphere, cylinder, cone, plane, camera, light/],
  ['duplicate node name', s => s.replace('name: Beacon', 'name: Ground'), /duplicates object name "Ground"/],
  ['bad position', s => s.replace('position: [2, 1, 1]', 'position: [2, 1]'), /position must be a three-number array/],
  ['zero scale', s => s.replace('scale: [0.6, 0.6, 0.6]', 'scale: [0, 0, 0]'), /scale cannot be \[0, 0, 0\]/],
  ['bad color', s => s.replace('color: "#56d9c2"', 'color: teal'), /color must be #RRGGBB/],
  ['unknown node key', s => s.replace('main: true', 'main: true\n    tag: hero'), /has unsupported key "tag"/],
  ['emission on non-mesh', s => s.replace('rotation: [45, -30, 0]', 'rotation: [45, -30, 0]\n    emission: "#ffffff"'), /emission is only supported by mesh objects/],
  ['light key on mesh', s => s.replace('name: Ground\n    type: cube', 'name: Ground\n    type: cube\n    intensity: 2'), /intensity is only supported by light objects/],
  ['camera key on mesh', s => s.replace('name: Ground\n    type: cube', 'name: Ground\n    type: cube\n    field_of_view: 90'), /field_of_view is only supported by camera objects/],
  ['unsupported component', s => s.replace('type: rotate', 'type: rigidbody'), /unsupported component "rigidbody"/],
  ['unsupported component key', s => s.replace('smooth_speed: 8', 'smooth_speed: 8\n        lag: 2'), /component "camera_follow" has unsupported key "lag"/],
  ['no camera', s => s.replace(/  - name: MainCamera[\s\S]*?smooth_speed: 8\n/, ''), /needs a camera/],
  ['no main camera', s => s.replace('main: true', 'main: false'), /exactly one camera with main: true/],
  ['two main cameras', s => s.replace('  - name: Sun', '  - name: SecondCamera\n    type: camera\n    main: true\n  - name: Sun'), /exactly one camera with main: true/],
  ['follow target missing', s => s.replace('target: Player', 'target: Nobody'), /missing camera-follow target "Nobody"/],
  ['camera_follow on a mesh', s => s.replace('type: rotate\n        axis: [0, 1, 0]\n        speed: 35', 'type: camera_follow\n        target: Player'), /camera_follow requires a camera object/],
  ['two player controllers', s => s.replace('  - name: Sun', '  - name: Player2\n    type: cylinder\n    components:\n      - type: character_controller\n  - name: Sun'), /can only have one character_controller/],
  ['unsupported key name', s => s.replace('jump: SpaceBar', 'jump: F13'), /keys\.jump must be a letter A-Z or one of SpaceBar/],
  ['unsupported key action', s => s.replace('jump: SpaceBar', 'jump: SpaceBar\n          crouch: S'), /keys has unsupported action "crouch"/],
  ['positive gravity', s => s.replace('speed: 5\n        jump_height', 'speed: 5\n        gravity: 9.8\n        jump_height'), /gravity must be a negative number/],
  ['rotate with character', s => s.replace('        camera_relative: true', '        camera_relative: true\n      - type: rotate'), /rotate cannot be combined with physics or character_controller/],
  ['duplicate component', s => s.replace('  - name: Sun', '  - name: Spinner\n    type: cube\n    components:\n      - type: rotate\n      - type: rotate\n  - name: Sun'), /declares component "rotate" more than once/],
  ['physics on a light', s => s.replace('shadows: true', 'shadows: true\n    components:\n      - type: physics'), /physics requires a mesh object/],
  ['physics on a child', s => s.replace('  - name: Sun', '  - name: Holder\n    type: empty\n    children:\n      - name: Crate\n        type: cube\n        components:\n          - type: physics\n  - name: Sun'), /physics objects must be top-level/],
  ['bad light type', s => s.replace('light_type: directional', 'light_type: area'), /light_type must be directional, point, or spot/],
  ['unknown environment key', s => s.replace('fog_density: 0.008', 'fog_density: 0.008\nbloom: 1'), /unreal:environment has unsupported key "bloom"/],
  ['bad export target', s => s.replace('targets: [windows, linux]', 'targets: [windows, webgl]'), /Unsupported Unreal package target "webgl"/],
  ['duplicate export target', s => s.replace('targets: [windows, linux]', 'targets: [windows, windows]'), /cannot contain duplicates/],
  ['bad export configuration', s => s.replace('targets: [windows, linux]', 'targets: [windows]\nconfiguration: debug'), /configuration must be one of development, shipping/],
  ['unknown export key', s => s.replace('targets: [windows, linux]', 'targets: [windows]\nsign: true'), /only supports targets and configuration/],
]

for (const [label, mutate, expected] of invalidCases) {
  test(`rejects: ${label}`, () => {
    withTempDir(tempDir => {
      const source = mutate(readSource('unreal-scene-starter'))
      assert.notEqual(source, readSource('unreal-scene-starter'), 'the mutation must change the source')
      assert.throws(() => generate(tempDir, 'unreal-scene-starter', source), expected)
      assert.equal(fs.existsSync(path.join(tempDir, 'project')), false, 'nothing is written when validation fails')
    })
  })
}

test('refuses an output folder inside the tatemono folder', () => {
  withTempDir(tempDir => {
    const tatemonoPath = createFixture(tempDir, 'unreal-scene-starter', readSource('unreal-scene-starter'))
    assert.throws(() => generateUnrealProject({ tatemonoPath, outputDir: path.join(tempDir, 'unreal-scene-starter', 'out') }), /cannot be inside the source Tatemono folder/)
    assert.throws(() => generateUnrealProject({ tatemonoPath, outputDir: tempDir }), /cannot contain the source Tatemono file/)
  })
})

test('requires a core.tsx file whose meta name matches its folder', () => {
  withTempDir(tempDir => {
    const wrongFile = path.join(tempDir, 'unreal-scene-starter', 'other.tsx')
    fs.mkdirSync(path.dirname(wrongFile), { recursive: true })
    fs.writeFileSync(wrongFile, readSource('unreal-scene-starter'))
    assert.throws(() => generateUnrealProject({ tatemonoPath: wrongFile, outputDir: path.join(tempDir, 'out') }), /expects a Tatemono core\.tsx file/)
    const folder = path.join(tempDir, 'renamed')
    fs.mkdirSync(folder)
    fs.writeFileSync(path.join(folder, 'core.tsx'), readSource('unreal-scene-starter'))
    assert.throws(() => generateUnrealProject({ tatemonoPath: path.join(folder, 'core.tsx'), outputDir: path.join(tempDir, 'out') }), /must match its Tatemono folder/)
  })
})

test('accepts engine-neutral key names and maps them to Unreal key names', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('forward: W', 'forward: Up')
      .replace('jump: SpaceBar', 'jump: Space')
    const { outputDir } = generate(tempDir, 'neutral-keys', source)
    const scene = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))
    const player = JSON.stringify(scene)
    assert.match(player, /"forward":"Up"/)
    assert.match(player, /"jump":"SpaceBar"/)
  })
})

test('still rejects unknown Unreal key names', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter').replace('jump: SpaceBar', 'jump: F13')
    assert.throws(() => generate(tempDir, 'bad-key', source), /keys\.jump must be a letter A-Z or one of/)
  })
})

test('camera_follow zoom is converted to centimeters and wired into the C++ component', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('smooth_speed: 8', 'smooth_speed: 8\n        zoom:\n          min_distance: 3\n          max_distance: 12\n          step: 0.5')
    const { outputDir } = generate(tempDir, 'zoom-keys', source)
    const scene = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))
    const camera = scene.nodes.find(node => node.name === 'MainCamera')
    assert.deepEqual(camera.components[0], {
      type: 'camera_follow', target: 'Player', offset_cm: [-700, 0, 400], smooth_speed: 8,
      zoom_min_cm: 300, zoom_max_cm: 1200, zoom_step_cm: 50,
    })
    const components = text(outputDir, 'Source', 'ZoomKeys', 'PluffComponents.cpp')
    assert.match(components, /EKeys::MouseWheelAxis/)
    assert.match(components, /ActiveOffset = Offset\.GetSafeNormal\(\) \* CurrentDistanceCm/)
    assert.match(text(outputDir, 'Source', 'ZoomKeys', 'PluffGameMode.cpp'), /zoom_step_cm/)
  })
})

test('rejects invalid camera_follow zoom settings in Unreal', () => {
  withTempDir(tempDir => {
    const withZoom = zoom => readSource('unreal-scene-starter').replace('smooth_speed: 8', `smooth_speed: 8\n        zoom:\n${zoom}`)
    assert.throws(() => generate(tempDir, 'zoom-order', withZoom('          min_distance: 10\n          max_distance: 4')), /min_distance must be smaller than max_distance/)
    assert.throws(() => generate(tempDir, 'zoom-key', withZoom('          speed: 3')), /zoom has unsupported key "speed"/)
    assert.throws(() => generate(tempDir, 'zoom-step', withZoom('          step: 0')), /zoom\.step must be a number/)
  })
})

test('camera_follow orbit uses Godot defaults and reaches the Unreal C++ component', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('smooth_speed: 8', 'smooth_speed: 8\n        orbit: {}')
    const { outputDir } = generate(tempDir, 'orbit-game', source)
    const scene = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))
    const camera = scene.nodes.find(node => node.name === 'MainCamera')
    assert.deepEqual(camera.components[0], {
      type: 'camera_follow', target: 'Player', offset_cm: [-700, 0, 400], smooth_speed: 8,
      orbit_sensitivity: 0.0055, orbit_min_pitch: 0.4, orbit_max_pitch: 1.45,
    })
    const components = text(outputDir, 'Source', 'OrbitGame', 'PluffComponents.cpp')
    assert.match(components, /EKeys::RightMouseButton/)
    assert.match(components, /EKeys::MouseX/)
    assert.match(text(outputDir, 'Source', 'OrbitGame', 'PluffGameMode.cpp'), /orbit_sensitivity/)
  })
})

test('rejects invalid camera_follow orbit settings in Unreal', () => {
  withTempDir(tempDir => {
    const withOrbit = orbit => readSource('unreal-scene-starter').replace('smooth_speed: 8', `smooth_speed: 8\n        orbit:\n${orbit}`)
    assert.throws(() => generate(tempDir, 'orbit-order', withOrbit('          min_pitch: 1.2\n          max_pitch: 0.5')), /max_pitch must be greater than min_pitch/)
    assert.throws(() => generate(tempDir, 'orbit-pi', withOrbit('          max_pitch: 4')), /max_pitch must not exceed PI/)
    assert.throws(() => generate(tempDir, 'orbit-key', withOrbit('          speed: 3')), /orbit has unsupported key "speed"/)
    assert.throws(() => generate(tempDir, 'orbit-sens', withOrbit('          mouse_sensitivity: 0')), /mouse_sensitivity must be a number/)
  })
})

test('an Unreal character action can be bound to several keys', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('forward: W', 'forward: [W, Up]')
      .replace('jump: SpaceBar', 'jump: [Space, Enter]')
    const { outputDir } = generate(tempDir, 'multi-keys', source)
    const scene = JSON.stringify(readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json')))
    assert.match(scene, /"forward":"W,Up"/)
    assert.match(scene, /"jump":"SpaceBar,Enter"/)
    assert.match(scene, /"left":"A"/)
    const character = text(outputDir, 'Source', 'MultiKeys', 'PluffCharacter.cpp')
    assert.match(character, /AnyKeyDown\(PlayerController, ForwardKeys\)/)
    assert.match(character, /AnyKeyJustPressed\(PlayerController, JumpKeys\)/)
    assert.match(text(outputDir, 'Source', 'MultiKeys', 'PluffGameMode.cpp'), /TArray<FKey> ParseKeyList/)
  })
})

test('rejects invalid Unreal key lists', () => {
  withTempDir(tempDir => {
    const bind = value => readSource('unreal-scene-starter').replace('forward: W', `forward: ${value}`)
    assert.throws(() => generate(tempDir, 'keys-empty', bind('[]')), /keys\.forward must name one to four keys/)
    assert.throws(() => generate(tempDir, 'keys-many', bind('[W, A, S, D, Up]')), /keys\.forward must name one to four keys/)
    assert.throws(() => generate(tempDir, 'keys-dupe', bind('[W, W]')), /lists the same key more than once/)
    assert.throws(() => generate(tempDir, 'keys-bad', bind('[W, F13]')), /keys\.forward must be a letter A-Z or one of/)
  })
})

const UNREAL_KEYS_BLOCK = '        keys:\n          forward: W\n          backward: S\n          left: A\n          right: D\n          jump: SpaceBar\n'
const UNREAL_INPUT = 'height: 720\ninput:\n  actions:\n    move_up:\n      keys: [I, UP]\n    move_down:\n      keys: [K]\n    jump:\n      keys: [SPACE, ENTER]\n    interact:\n      keys: [E]'

test('the Unreal character takes its default keys from the project input actions', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
    assert.ok(source.includes(UNREAL_KEYS_BLOCK), 'the starter keys block changed; update this test')
    const { outputDir } = generate(tempDir, 'shared-input', source.replace(UNREAL_KEYS_BLOCK, '').replace('height: 720', UNREAL_INPUT))
    const scene = JSON.stringify(readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json')))
    assert.match(scene, /"forward":"I,Up"/)
    assert.match(scene, /"backward":"K"/)
    assert.match(scene, /"jump":"SpaceBar,Enter"/)
    assert.match(scene, /"left":"A"/)
  })
})

test('an Unreal character keeps its own keys over the project input actions', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
    const { outputDir } = generate(tempDir, 'own-keys', source.replace(UNREAL_KEYS_BLOCK, '        keys:\n          forward: Down\n').replace('height: 720', UNREAL_INPUT))
    const scene = JSON.stringify(readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json')))
    assert.match(scene, /"forward":"Down"/)
    assert.match(scene, /"backward":"K"/)
  })
})

test('rejects invalid Unreal project input actions', () => {
  withTempDir(tempDir => {
    const withInput = block => readSource('unreal-scene-starter').replace('height: 720', `height: 720\ninput:\n${block}`)
    assert.throws(() => generate(tempDir, 'in-key', withInput('  bindings: {}')), /project\.input has unsupported key "bindings"/)
    assert.throws(() => generate(tempDir, 'in-name', withInput('  actions:\n    MoveUp:\n      keys: [W]')), /invalid action name "MoveUp"/)
    assert.throws(() => generate(tempDir, 'in-bad', withInput('  actions:\n    jump:\n      keys: [F13]')), /actions\.jump\.keys has unsupported key "F13"/)
  })
})

test('an Unreal character can run and tune acceleration and braking', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('        camera_relative: true\n', '        camera_relative: true\n        run_multiplier: 1.8\n        acceleration: 25\n        deceleration: 35\n')
    const { outputDir } = generate(tempDir, 'run-game', source)
    const scene = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))
    const player = scene.nodes.find(node => node.name === 'Player').components.find(component => component.type === 'character_controller')
    assert.equal(player.run_multiplier, 1.8)
    assert.equal(player.acceleration_cm, 2500)
    assert.equal(player.deceleration_cm, 3500)
    assert.equal(player.keys.run, 'LeftShift')
    const character = text(outputDir, 'Source', 'RunGame', 'PluffCharacter.cpp')
    assert.match(character, /MaxWalkSpeed = WalkSpeedCm \* \(AnyKeyDown\(PlayerController, RunKeys\)/)
    assert.match(character, /BrakingDecelerationWalking = DecelerationCm/)
    assert.match(text(outputDir, 'Source', 'RunGame', 'PluffGameMode.cpp'), /acceleration_cm/)
  })
})

test('the Unreal run key comes from keys.run, then the project run input action', () => {
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('        camera_relative: true\n', '        camera_relative: true\n        run_multiplier: 2\n')
      .replace('height: 720', 'height: 720\ninput:\n  actions:\n    run:\n      keys: [R, SHIFT]')
    const { outputDir } = generate(tempDir, 'run-input', source)
    assert.match(JSON.stringify(readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))), /"run":"R,LeftShift"/)
  })
  withTempDir(tempDir => {
    const source = readSource('unreal-scene-starter')
      .replace('        camera_relative: true\n', '        camera_relative: true\n        run_multiplier: 2\n')
      .replace('          jump: SpaceBar\n', '          jump: SpaceBar\n          run: Q\n')
    const { outputDir } = generate(tempDir, 'run-own', source)
    assert.match(JSON.stringify(readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))), /"run":"Q"/)
  })
})

test('an Unreal scene without run_multiplier produces no run settings', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'no-run', readSource('unreal-scene-starter'))
    assert.doesNotMatch(JSON.stringify(readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))), /run_multiplier|"run"|acceleration_cm|deceleration_cm/)
  })
})

test('rejects invalid Unreal run settings', () => {
  withTempDir(tempDir => {
    const withField = line => readSource('unreal-scene-starter').replace('        camera_relative: true\n', `        camera_relative: true\n${line}`)
    assert.throws(() => generate(tempDir, 'run-low', withField('        run_multiplier: 0.5\n')), /run_multiplier must be a number/)
    assert.throws(() => generate(tempDir, 'accel-zero', withField('        acceleration: 0\n')), /acceleration must be a number/)
    assert.throws(() => generate(tempDir, 'run-key-only', readSource('unreal-scene-starter').replace('          jump: SpaceBar\n', '          jump: SpaceBar\n          run: Q\n')), /keys\.run requires run_multiplier/)
  })
})

// ---- custom components ----
const UNREAL_HEALTH = `/* @arkzen:unreal:component:health
script: Source/{module}/Health.h
description: Hit points and a team.
fields:
  max: { type: number, default: 100, min: 1 }
  team: { type: enum, values: [player, enemy], default: enemy }
  target: { type: node }
  extra: { type: any }
*/
/* @arkzen:unreal:component:health:end */

/* @arkzen:file:health_h
path: Source/{module}/Health.h
*/
#pragma once
#include "PluffComponents.h"
#include "Health.generated.h"
UCLASS()
class UHealth : public UPluffComponent
{
    GENERATED_BODY()
public:
    virtual void PluffConfigure(const FPluffConfig& Config) override;
};
/* @arkzen:file:health_h:end */
`

function generateUnrealCustom(tempDir, name, { assetsBlock = '', files = {}, declaration = UNREAL_HEALTH, use = '      - type: health\n        max: 40\n        team: player\n        target: Player\n        extra:\n          skills: [slash, dash]\n' } = {}) {
  for (const [relative, contents] of Object.entries(files)) {
    const target = path.join(tempDir, name, relative)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, contents)
  }
  const source = readSource('unreal-scene-starter')
    .replace('/* @arkzen:unreal:project', `${declaration}\n${assetsBlock}/* @arkzen:unreal:project`)
    .replace('    components:\n      - type: rotate\n', `    components:\n${use}      - type: rotate\n`)
  return generate(tempDir, name, source)
}

const customOf = (outputDir, nodeName = 'Beacon') => readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json')).nodes.find(node => node.name === nodeName).components.find(component => component.type === 'custom')

test('a declared custom component is attached with its checked values in Unreal', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'custom-game')
    const custom = customOf(outputDir)
    assert.equal(custom.component, 'health')
    assert.equal(custom.component_path, '/Script/CustomGame.Health')
    assert.deepEqual(custom.config, { max: 40, team: 'player', target: 'Player', extra: { skills: ['slash', 'dash'] } })
    assert.ok(fs.existsSync(path.join(outputDir, 'Source', 'CustomGame', 'Health.h')), 'the Tatemono header is written by the @arkzen:file block')
  })
})

test('the Unreal runtime can attach custom components and read their data', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'custom-runtime')
    const header = text(outputDir, 'Source', 'CustomRuntime', 'PluffComponents.h')
    assert.match(header, /struct FPluffConfig/)
    assert.match(header, /class CUSTOMRUNTIME_API UPluffComponent : public UActorComponent/)
    assert.match(header, /virtual void PluffConfigure\(const FPluffConfig& Config\) \{\}/)
    const components = text(outputDir, 'Source', 'CustomRuntime', 'PluffComponents.cpp')
    for (const method of ['GetNumber', 'GetInt', 'GetBool', 'GetString', 'GetColor', 'GetVector2', 'GetVector3', 'GetList', 'GetNode', 'GetNodes', 'GetRaw', 'Keys', 'Has']) {
      assert.match(components, new RegExp(`FPluffConfig::${method}\\(`))
    }
    const gameMode = text(outputDir, 'Source', 'CustomRuntime', 'PluffGameMode.cpp')
    assert.match(gameMode, /void APluffGameMode::ResolveCustomComponents\(\)/)
    assert.match(gameMode, /LoadClass<UActorComponent>\(nullptr, \*Pending\.ClassPath\)/)
    assert.match(gameMode, /PluffComponent->PluffConfigure\(Config\)/)
    assert.match(gameMode, /ResolveFollowTargets\(\);\n    ResolveCustomComponents\(\);/)
    assert.match(text(outputDir, 'Source', 'CustomRuntime', 'PluffGameMode.h'), /struct FPluffPendingCustom/)
  })
})

test('custom component defaults are filled in for Unreal', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'custom-defaults', { use: '      - type: health\n' })
    assert.deepEqual(customOf(outputDir).config, { max: 100, team: 'enemy' })
  })
})

test('rejects invalid custom component uses in Unreal', () => {
  const use = lines => ({ use: `      - type: health\n${lines}` })
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'c-range', use('        max: 0\n')), /component "health"\.max must be at least 1/))
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'c-key', use('        mana: 5\n')), /has unsupported key "mana"; health declares max, team, target, extra/))
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'c-enum', use('        team: neutral\n')), /team must be one of player, enemy/))
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'c-node', use('        target: Dragon\n')), /target must name an object in the same scene/))
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'c-twice', { use: '      - type: health\n      - type: health\n' }), /declares component "health" more than once/))
})

test('an undeclared component type points the Tatemono to the component block in Unreal', () => {
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'c-undeclared', { use: '      - type: mana\n' }), /declare your own with @arkzen:unreal:component:<name>/))
})

test('rejects invalid custom component declarations in Unreal', () => {
  const declared = body => `/* @arkzen:unreal:component:health\n${body}\n*/\n/* @arkzen:unreal:component:health:end */\n`
  const file = path => `/* @arkzen:file:health_h\npath: ${path}\n*/\nclass UHealth {};\n/* @arkzen:file:health_h:end */\n`
  const attempt = (name, declaration, pattern) => withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, name, { declaration, use: '      - type: health\n' }), pattern))
  attempt('d-nofile', declared('script: Source/{module}/Health.h'), /script "Source\/DNofile\/Health\.h" must be provided with an @arkzen:file block/)
  attempt('d-outside', declared('script: Health.h') + file('Health.h'), /script must be under Source\/DOutside\//)
  attempt('d-ext', declared('script: Source/{module}/Health.cs') + file('Source/DExt/Health.cs'), /script must end with \.h/)
  attempt('d-reserved', declared('script: Source/{module}/Health.h').replace(/component:health/g, 'component:physics') + file('Source/DReserved/Health.h'), /name "physics" is already a built-in component/)
  // Unreal has no assets block yet, so an asset reference can never name a declared asset.
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'd-asset', {
    declaration: declared('script: Source/{module}/Health.h\nfields:\n  sound: { type: asset, kind: audio }') + file('Source/DAsset/Health.h'),
    use: '      - type: health\n        sound: hit\n',
  }), /sound must name a declared asset/))
})

test('an Unreal scene without custom components has no custom data', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'no-custom', readSource('unreal-scene-starter'))
    assert.doesNotMatch(JSON.stringify(readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json'))), /"custom"|component_path/)
  })
})

// ---- properties ----
const withBeaconProperties = lines => readSource('unreal-scene-starter').replace('    emission: "#168a7d"\n', `    emission: "#168a7d"\n    properties:\n${lines}`)

test('node properties reach the Unreal scene data unchanged', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'props-game', withBeaconProperties('      Actor: { bHidden: false, InitialLifeSpan: 30 }\n      PointLightComponent: { AttenuationRadius: 900, bUseInverseSquaredFalloff: false }\n      Config: { table: { rows: [1, 2] }, tint: "#FFAA00" }\n'))
    const beacon = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json')).nodes.find(node => node.name === 'Beacon')
    assert.deepEqual(beacon.properties, {
      Actor: { bHidden: false, InitialLifeSpan: 30 },
      PointLightComponent: { AttenuationRadius: 900, bUseInverseSquaredFalloff: false },
      Config: { table: { rows: [1, 2] }, tint: '#FFAA00' },
    })
  })
})

test('the Unreal runtime applies properties by reflection after components exist', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'props-runtime', withBeaconProperties('      Actor: { bHidden: false }\n'))
    const gameMode = text(outputDir, 'Source', 'PropsRuntime', 'PluffGameMode.cpp')
    assert.match(gameMode, /UObject\* FindPropertyOwner\(AActor\* Actor, const FString& TypeName\)/)
    assert.match(gameMode, /bool SetPropertyFromJson\(UObject\* Owner, const FString& Name, const TSharedPtr<FJsonValue>& Value\)/)
    assert.match(gameMode, /FindPropertyByName\(FName\(\*Name\)\)/)
    for (const kind of ['FEnumProperty', 'FByteProperty', 'FBoolProperty', 'FNumericProperty', 'FStrProperty', 'FNameProperty', 'FStructProperty']) {
      assert.match(gameMode, new RegExp(`CastField<${kind}>`))
    }
    for (const struct of ['FVector', 'FVector2D', 'FRotator', 'FLinearColor', 'FColor']) {
      assert.match(gameMode, new RegExp(`TBaseStructure<${struct}>::Get\\(\\)`))
    }
    assert.match(gameMode, /void APluffGameMode::ApplyNodeProperties\(\)/)
    assert.match(gameMode, /ResolveCustomComponents\(\);\n    ApplyNodeProperties\(\);/)
    assert.match(gameMode, /PendingProperties\.Add\(PendingProps\)/)
    assert.match(text(outputDir, 'Source', 'PropsRuntime', 'PluffGameMode.h'), /struct FPluffPendingProperties/)
  })
})

test('an Unreal object without properties has no properties data', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'no-props', readSource('unreal-scene-starter'))
    const beacon = readJson(path.join(outputDir, 'Content', 'PluffScenes', 'main.json')).nodes.find(node => node.name === 'Beacon')
    assert.equal(Object.hasOwn(beacon, 'properties'), false)
  })
})

test('rejects invalid node properties in Unreal', () => {
  withTempDir(tempDir => assert.throws(() => generate(tempDir, 'p-empty', withBeaconProperties('      Actor: {}\n')), /properties\.Actor must be a non-empty mapping/))
  withTempDir(tempDir => assert.throws(() => generate(tempDir, 'p-target', withBeaconProperties('      "Point.Light": { a: 1 }\n')), /invalid target name "Point\.Light"/))
  withTempDir(tempDir => assert.throws(() => generate(tempDir, 'p-name', withBeaconProperties('      Actor: { "a b": 1 }\n')), /invalid property name "a b"/))
  withTempDir(tempDir => assert.throws(() => generate(tempDir, 'p-shape', readSource('unreal-scene-starter').replace('    emission: "#168a7d"\n', '    emission: "#168a7d"\n    properties: [1]\n')), /properties must be a mapping of targets to property mappings/))
})

// ---- events ----
const UNREAL_EVENTS_BLOCK = `/* @arkzen:unreal:events
enemy_died:
  description: An enemy ran out of health.
level_up: {}
*/
`
const UNREAL_HEALTH_WITH_EVENT = UNREAL_EVENTS_BLOCK + UNREAL_HEALTH.replace('  extra: { type: any }\n', '  extra: { type: any }\n  on_death: { type: event }\n  watch: { type: list, of: event }\n')

test('declared events become typed constants in the Unreal header', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'events-game', { declaration: UNREAL_HEALTH_WITH_EVENT })
    const header = text(outputDir, 'Source', 'EventsGame', 'PluffComponents.h')
    assert.match(header, /namespace PluffEvents\n\{\n    \/\/ An enemy ran out of health\.\n    static const FName EnemyDied\(TEXT\("enemy_died"\)\);\n    static const FName LevelUp\(TEXT\("level_up"\)\);\n\}/)
  })
})

test('the Unreal runtime has an event subsystem that is cleared when a level starts', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'events-bus', { declaration: UNREAL_HEALTH_WITH_EVENT })
    const header = text(outputDir, 'Source', 'EventsBus', 'PluffComponents.h')
    assert.match(header, /DECLARE_MULTICAST_DELEGATE_OneParam\(FPluffEventDelegate, const TSharedPtr<FJsonObject>&\);/)
    assert.match(header, /class EVENTSBUS_API UPluffGameSubsystem : public UGameInstanceSubsystem/)
    assert.match(header, /FPluffEventDelegate& Event\(FName Name\) \{ return Events\.FindOrAdd\(Name\); \}/)
    assert.match(header, /void Emit\(FName Name, const TSharedPtr<FJsonObject>& Data = nullptr\);/)
    assert.match(header, /static UPluffGameSubsystem\* Get\(const UObject\* WorldContext\);/)
    const components = text(outputDir, 'Source', 'EventsBus', 'PluffComponents.cpp')
    assert.match(components, /GameInstance->GetSubsystem<UPluffGameSubsystem>\(\)/)
    assert.match(components, /const FPluffEventDelegate Copy = \*Delegate;\n        Copy\.Broadcast\(/)
    const gameMode = text(outputDir, 'Source', 'EventsBus', 'PluffGameMode.cpp')
    assert.match(gameMode, /Super::BeginPlay\(\);\n\n    \/\/ Drop listeners left over from a previous level[^\n]*\n    if \(UPluffGameSubsystem\* PluffEvents = UPluffGameSubsystem::Get\(this\)\)\n    \{\n        PluffEvents->ClearAll\(\);/)
  })
})

test('the Unreal event subsystem exists even when no events are declared, with no constants', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'no-events', readSource('unreal-scene-starter'))
    const header = text(outputDir, 'Source', 'NoEvents', 'PluffComponents.h')
    assert.match(header, /class NOEVENTS_API UPluffGameSubsystem/)
    assert.doesNotMatch(header, /namespace PluffEvents/)
  })
})

test('an event field in an Unreal component only accepts declared events', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'events-field', { declaration: UNREAL_HEALTH_WITH_EVENT, use: '      - type: health\n        on_death: enemy_died\n        watch: [enemy_died, level_up]\n' })
    assert.deepEqual(customOf(outputDir).config, { max: 100, team: 'enemy', on_death: 'enemy_died', watch: ['enemy_died', 'level_up'] })
  })
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'events-typo', { declaration: UNREAL_HEALTH_WITH_EVENT, use: '      - type: health\n        on_death: enemy_dead\n' }), /on_death must name a declared event/))
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'events-none', { declaration: UNREAL_HEALTH.replace('  extra: { type: any }\n', '  extra: { type: any }\n  on_death: { type: event }\n'), use: '      - type: health\n        on_death: enemy_died\n' }), /on_death must name a declared event/))
})

test('rejects invalid Unreal event declarations', () => {
  const attempt = (name, body, pattern) => withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, name, { declaration: `/* @arkzen:unreal:events\n${body}\n*/\n${UNREAL_HEALTH}`, use: '      - type: health\n' }), pattern))
  attempt('ev-name', 'EnemyDied: {}', /event name "EnemyDied" must use lowercase/)
  attempt('ev-key', 'enemy_died:\n  payload: {}', /has unsupported key "payload"/)
  attempt('ev-shape', 'enemy_died: 5', /enemy_died must be a mapping/)
})

// ---- assets ----
const PNG_BYTES = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const WAV_BYTES = Buffer.concat([Buffer.from('RIFF'), Buffer.from([40, 0, 0, 0]), Buffer.from('WAVEfmt '), Buffer.from([16, 0, 0, 0, 1, 0, 1, 0, 0x40, 0x1f, 0, 0, 0x80, 0x3e, 0, 0, 2, 0, 16, 0]), Buffer.from('data'), Buffer.from([4, 0, 0, 0, 1, 0, 2, 0])])
const ASSET_FILES = { 'assets/hero.png': PNG_BYTES, 'assets/hit.wav': WAV_BYTES, 'assets/crate.obj': 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n' }
const ASSETS_BLOCK = `/* @arkzen:unreal:assets
hero:
  source: assets/hero.png
hit: assets/hit.wav
crate:
  source: assets/crate.obj
*/
`
const ASSET_DECLARATION = UNREAL_HEALTH.replace('  extra: { type: any }\n', '  extra: { type: any }\n  portrait: { type: asset, kind: image }\n  sound: { type: asset, kind: audio }\n  mesh: { type: asset, kind: model }\n  any_file: { type: asset }\n')
const assetOptions = (extra = {}) => ({ assetsBlock: ASSETS_BLOCK, files: ASSET_FILES, declaration: ASSET_DECLARATION, use: '      - type: health\n', ...extra })

test('declared assets are copied into Content/PluffAssets with a manifest and staged for packaging', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'assets-game', assetOptions())
    const folder = path.join(outputDir, 'Content', 'PluffAssets')
    assert.deepEqual(fs.readdirSync(folder).sort(), ['crate.obj', 'hero.png', 'hit.wav', 'manifest.json'])
    assert.deepEqual(fs.readFileSync(path.join(folder, 'hero.png')), PNG_BYTES)
    assert.deepEqual(readJson(path.join(folder, 'manifest.json')), {
      hero: { file: 'hero.png', kind: 'image' }, hit: { file: 'hit.wav', kind: 'audio' }, crate: { file: 'crate.obj', kind: 'model' },
    })
    const ini = text(outputDir, 'Config', 'DefaultGame.ini')
    assert.match(ini, /\+DirectoriesToAlwaysStageAsNonUFS=\(Path="PluffScenes"\)\n\+DirectoriesToAlwaysStageAsNonUFS=\(Path="PluffAssets"\)/)
  })
})

test('a project without assets has no assets folder and the original staging only', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'no-assets', readSource('unreal-scene-starter'))
    assert.equal(fs.existsSync(path.join(outputDir, 'Content', 'PluffAssets')), false)
    assert.doesNotMatch(text(outputDir, 'Config', 'DefaultGame.ini'), /PluffAssets/)
  })
})

test('the Unreal module depends on ImageWrapper so images can be decoded at runtime', () => {
  withTempDir(tempDir => {
    const { outputDir } = generate(tempDir, 'build-deps', readSource('unreal-scene-starter'))
    assert.match(text(outputDir, 'Source', 'BuildDeps', 'BuildDeps.Build.cs'), /"Json",\n\s+"ImageWrapper"/)
  })
})

test('the Unreal runtime loads declared images and sounds by name', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'assets-runtime', assetOptions())
    const header = text(outputDir, 'Source', 'AssetsRuntime', 'PluffComponents.h')
    assert.match(header, /class ASSETSRUNTIME_API UPluffProceduralSound : public USoundWaveProcedural/)
    assert.match(header, /FString AssetPath\(const FString& Name\);/)
    assert.match(header, /UTexture2D\* LoadTexture\(const FString& Name\);/)
    assert.match(header, /USoundWaveProcedural\* CreateSound\(const FString& Name, bool bLoop = false\);/)
    assert.match(header, /UPROPERTY\(\)\n\s+TMap<FString, TObjectPtr<UTexture2D>> TextureCache;/)
    for (const getter of ['FString GetAssetPath(const FString& Name) const;', 'UTexture2D* GetTexture(const FString& Name) const;', 'USoundWaveProcedural* GetSound(const FString& Name, bool bLoop = false) const;']) {
      assert.ok(header.includes(getter), `missing ${getter}`)
    }
    const source = text(outputDir, 'Source', 'AssetsRuntime', 'PluffComponents.cpp')
    assert.match(source, /FModuleManager::LoadModuleChecked<IImageWrapperModule>\(TEXT\("ImageWrapper"\)\)/)
    assert.match(source, /Wrapper->GetRaw\(ERGBFormat::BGRA, 8, Raw\)/)
    assert.match(source, /UTexture2D::CreateTransient\(Wrapper->GetWidth\(\), Wrapper->GetHeight\(\), PF_B8G8R8A8\)/)
    assert.match(source, /bool ParseWav\(const TArray<uint8>& Bytes, int32& Channels, int32& SampleRate, TArray<uint8>& Pcm\)/)
    assert.match(source, /if \(Format != 1 \|\| Bits != 16 \|\| ChannelCount < 1 \|\| ChannelCount > 2\)/)
    assert.match(source, /PluffAssets/)
    assert.match(text(outputDir, 'Source', 'AssetsRuntime', 'PluffGameMode.cpp'), /Config\.Game = UPluffGameSubsystem::Get\(this\);/)
  })
})

test('a custom component can take asset fields in Unreal, checked by kind', () => {
  withTempDir(tempDir => {
    const { outputDir } = generateUnrealCustom(tempDir, 'assets-field', assetOptions({ use: '      - type: health\n        portrait: hero\n        sound: hit\n        mesh: crate\n        any_file: hit\n' }))
    assert.deepEqual(customOf(outputDir).config, { max: 100, team: 'enemy', portrait: 'hero', sound: 'hit', mesh: 'crate', any_file: 'hit' })
  })
  const use = lines => assetOptions({ use: `      - type: health\n${lines}` })
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'a-kind', use('        portrait: hit\n')), /portrait must name a declared image asset/))
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'a-model', use('        sound: crate\n')), /sound must name a declared audio asset/))
  withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, 'a-missing', use('        portrait: nope\n')), /portrait must name a declared asset/))
})

test('rejects invalid Unreal asset declarations', () => {
  const attempt = (name, block, pattern, files = ASSET_FILES) => withTempDir(tempDir => assert.throws(() => generateUnrealCustom(tempDir, name, assetOptions({ assetsBlock: `/* @arkzen:unreal:assets\n${block}\n*/\n`, files })), pattern))
  attempt('a-name', 'Hero: assets/hero.png', /Invalid Unreal asset name "Hero"/)
  attempt('a-ext', 'hero: assets/hero.gif', /unsupported file extension/)
  attempt('a-mp3', 'hit: assets/hit.mp3', /unsupported file extension/)
  attempt('a-escape', 'hero: assets/../secret.png', /must stay under assets\//)
  attempt('a-outside', 'hero: other/hero.png', /must stay under assets\//)
  attempt('a-extra', 'hero:\n  source: assets/hero.png\n  size: 4', /must be a source path or a mapping with only a source/)
  attempt('a-nosource', 'hero:\n  source: 5', /must have a source path/)
  attempt('a-nofile', 'ghost: assets/ghost.png', /Required asset "ghost" does not exist/, { 'assets/other.png': PNG_BYTES })
  attempt('a-nodir', 'ghost: assets/ghost.png', /Tatemono assets\/ must be a regular directory/, {})
})
