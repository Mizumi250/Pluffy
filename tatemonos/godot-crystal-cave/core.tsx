/* @arkzen:meta
name: godot-crystal-cave
version: 2.0.0
description: Godot 4 cave exploration game. Walk a glowing crystal cavern with real point lights from every crystal and mushroom, mining lamps, ore boulders and talkative miners.
auth: false
*/

/* @arkzen:godot:project
godot_version: "4.x"
name: Crystal Cave
main_scene: res://scenes/main.tscn
renderer: forward_plus
window:
  width: 1280
  height: 720
  resizable: true
display:
  viewport_width: 640
  viewport_height: 360
  stretch_mode: canvas_items
  pixel_art: true
*/
/* @arkzen:godot:project:end */

/* @arkzen:godot:world
name: crystal-cave
tile_size: 1
grid_width: 96
grid_depth: 64
block_height: 0.6
world_margin: 2
seed: 7
props:
  crystal_cyan:
    count: 26
    size: 1.5
    size_jitter: 0.3
    collision: true
    collision_radius: 0.35
    texture: crystal_cyan
    light:
      color: "#4cc9ff"
      energy: 1.7
      range: 5.5
      max: 12
  crystal_violet:
    count: 18
    size: 1.6
    size_jitter: 0.3
    collision: true
    collision_radius: 0.35
    texture: crystal_violet
    light:
      color: "#b26bff"
      energy: 1.6
      range: 5.5
      max: 10
  crystal_amber:
    count: 12
    size: 1.3
    size_jitter: 0.25
    collision: true
    collision_radius: 0.32
    texture: crystal_amber
    light:
      color: "#ffb347"
      energy: 1.6
      range: 5
      max: 8
  mushroom_teal:
    count: 44
    size: 0.9
    size_jitter: 0.3
    collision: false
    collision_radius: 0
    texture: mushroom_teal
    light:
      color: "#3fe0c0"
      energy: 0.8
      range: 2.8
      max: 10
  mushroom_purple:
    count: 34
    size: 0.85
    size_jitter: 0.3
    collision: false
    collision_radius: 0
    texture: mushroom_purple
  stalagmite:
    count: 46
    size: 2.2
    size_jitter: 0.3
    collision: true
    collision_radius: 0.45
    texture: stalagmite
  ore:
    count: 20
    size: 1.0
    size_jitter: 0.2
    collision: true
    collision_radius: 0.4
    texture: ore
  lamp:
    count: 16
    size: 1.8
    collision: false
    collision_radius: 0
    texture: lamp
    light:
      color: "#ffb44a"
      energy: 2.4
      range: 7.5
      max: 16
npcs:
  count: 8
  spawn_range: 16
  interact_radius: 1.4
  speed: 0.02
  wander_min: 60
  wander_max: 260
  interact_action: interact
  tint: true
  names: ["Brannoch the Miner", "Pip", "Old Tessa", "Dorrin", "Moss", "Quill the Mapper", "Hargrave", "Nell"]
dialogues:
  - ["Mind the glow, friend.", "The cyan crystals hum louder the deeper you walk."]
  - ["I mapped this tunnel twice.", "Both times it came out different. Cave's alive, I swear."]
  - ["Amber crystals are warm to the touch.", "Put a hand on one and the whole cavern feels calmer."]
  - ["Those purple ones? Don't lick them.", "Learned that the hard way. Three days of seeing sounds."]
  - ["My lamp runs on mushroom oil.", "Teal caps burn cleanest. The purple ones just smoke."]
  - ["Follow the lanterns if you get lost.", "Someone keeps lighting them. I have never seen who."]
  - ["There is gold in the dark boulders.", "Not much. Enough to feel clever about it."]
  - ["Listen... no drip, no echo.", "The cave is holding its breath."]
  - ["The old miners carved the first lamps.", "We just keep the oil topped up and hope."]
  - ["Deeper in, the floor turns to moss.", "It glows. Do not tell the others, it is my secret spot."]
visuals:
  sky:
    zenith_color: "#04060f"
    horizon_color: "#0f1f3a"
    gradient_texture: sky_layer_0
    cloud_layers: [sky_layer_1, sky_layer_2, sky_layer_3]
    cloud_speed: 0.0006
    sun_azimuth: 0
    sun_elevation: -30
    ray_strength: 0.0
  fog:
    color: "#0a1424"
    density: 0.012
    volumetric: true
    volumetric_density: 0.006
  lighting:
    ambient_color: "#4a62a0"
    ambient_energy: 0.62
  post_processing:
    tonemap: aces
    glow: true
    glow_intensity: 0.95
    bloom: 0.22
    ssao: true
    ssao_radius: 1.5
    ssao_intensity: 1.2
    ssil: false
    ssil_radius: 5.0
    ssil_intensity: 0.35
    ssr: false
    ssr_max_steps: 64
    ssr_depth_tolerance: 0.2
*/
/* @arkzen:godot:world:end */

/* @arkzen:godot:input
actions:
  move_left:
    deadzone: 0.2
    keys: [A, LEFT]
  move_right:
    deadzone: 0.2
    keys: [D, RIGHT]
  move_up:
    deadzone: 0.2
    keys: [W, UP]
  move_down:
    deadzone: 0.2
    keys: [S, DOWN]
  interact:
    deadzone: 0.2
    keys: [E, ENTER]
  run:
    deadzone: 0.2
    keys: [SHIFT]
  jump:
    deadzone: 0.2
    keys: [SPACE]
*/
/* @arkzen:godot:input:end */

/* @arkzen:godot:assets
textures:
  player_sheet:
    source: assets/images/explorer-sheet.png
    filter: nearest
    alpha: true
  ground:
    source: assets/images/cave-floor.png
    filter: nearest
  plain_ground:
    source: assets/images/cave-moss.png
    filter: nearest
  crystal_cyan:
    source: assets/images/crystal-cyan.png
    filter: nearest
    alpha: true
  crystal_violet:
    source: assets/images/crystal-violet.png
    filter: nearest
    alpha: true
  crystal_amber:
    source: assets/images/crystal-amber.png
    filter: nearest
    alpha: true
  mushroom_teal:
    source: assets/images/mushroom-teal.png
    filter: nearest
    alpha: true
  mushroom_purple:
    source: assets/images/mushroom-purple.png
    filter: nearest
    alpha: true
  stalagmite:
    source: assets/images/stalagmite.png
    filter: nearest
    alpha: true
  ore:
    source: assets/images/ore.png
    filter: nearest
    alpha: true
  lamp:
    source: assets/images/lamp.png
    filter: nearest
    alpha: true
  sky_layer_0:
    source: assets/images/sky-layer-0.png
    filter: nearest
  sky_layer_1:
    source: assets/images/sky-layer-1.png
    filter: nearest
  sky_layer_2:
    source: assets/images/sky-layer-2.png
    filter: nearest
  sky_layer_3:
    source: assets/images/sky-layer-3.png
    filter: nearest
*/
/* @arkzen:godot:assets:end */

/* @arkzen:godot:scene:main
path: res://scenes/main.tscn
root:
  name: Cave
  type: Node3D
nodes:
  - name: WorldEnvironment
    type: WorldEnvironment
  - name: Sun
    type: DirectionalLight3D
    properties:
      shadow_enabled: true
      light_color: "#8fb4ff"
      light_energy: 0.4
      shadow_blur: 2.0
      directional_shadow_max_distance: 60.0
      rotation_degrees: [-60, -30, 0]
  - name: Player
    instance: res://scenes/player.tscn
  - name: CameraRig
    type: Node3D
    children:
      - name: Camera
        type: Camera3D
        properties:
          projection: perspective
          size: 12
          current: true
*/
/* @arkzen:godot:scene:main:end */

/* @arkzen:godot:scene:player
path: res://scenes/player.tscn
root:
  name: Player
  type: CharacterBody3D
  properties:
    position: [0, 0.5, 0]
components:
  - type: CollisionShape3D
    name: PlayerCollision
    shape:
      type: CapsuleShape3D
      radius: 0.25
      height: 0.9
  - type: AnimatedSprite3D
    name: Sprite
    position: [0, 0.25, 0]
    texture: player_sheet
    pixel_size: 0.03125
    shaded: true
    billboard: enabled
    animation:
      columns: 6
      rows: 8
      directions: [down, left, right, up]
      idle_row_offset: 0
      walk_row_offset: 4
      frames_per_second: 8
      run_frames_per_second: 20
*/
/* @arkzen:godot:scene:player:end */

/* @arkzen:godot:behavior:player
script: res://scripts/player.gd
scene: res://scenes/player.tscn
language: gdscript
extends: CharacterBody3D
movement:
  input: [move_left, move_right, move_up, move_down]
  speed: 4.0
  run_action: run
  run_multiplier: 1.65
  jump_action: jump
  jump_velocity: 6.5
  acceleration: 18
  deceleration: 24
  camera_relative: true
  normalize_diagonal: true
  gravity: project_default
animation:
  moving: walk_{direction}
  idle: idle_{direction}
  facing_priority: dominant_axis
*/
/* @arkzen:godot:behavior:player:end */

/* @arkzen:godot:behavior:camera
script: res://scripts/camera_follow.gd
node: Camera
language: gdscript
target: ../../Player
projection: perspective
follow:
  offset: [0, 1.8, 2.1]
  smoothing: 0.09
look_at:
  target_offset: [0, 0.5, 0]
zoom:
  min_distance: 1.1
  max_distance: 7.5
  step: 0.35
  mouse_sensitivity: 0.0055
  min_pitch: 0.4
  max_pitch: 1.45
*/
/* @arkzen:godot:behavior:camera:end */

/* @arkzen:godot:multiplayer
enabled: true
port: 24571
max_clients: 8
sync_rate: 20
default_address: 127.0.0.1
*/
/* @arkzen:godot:multiplayer:end */

/* @arkzen:godot:export
presets:
  windows:
    runnable: true
  linux:
    runnable: true
  macos:
    runnable: true
  web:
    runnable: false
*/
/* @arkzen:godot:export:end */
