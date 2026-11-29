/* @arkzen:meta
name: godot-sky-islands
version: 2.0.0
description: Godot 4 floating-island exploration game. Walk bridges between grassy islands that hang in a golden-hour sky with a cloud sea below, lantern posts, trees, flowers and friendly locals.
auth: false
*/

/* @arkzen:godot:project
godot_version: "4.x"
name: Sky Islands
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
name: sky-islands
tile_size: 1
grid_width: 96
grid_depth: 96
block_height: 0.7
world_margin: 3
seed: 2026
terrain:
  mode: islands
  count: 9
  spawn_radius: 10
  min_radius: 6
  max_radius: 10
  gap: 4
  bridge_width: 2
  depth_layers: 4
props:
  tree_round:
    count: 70
    size: 2.4
    size_jitter: 0.25
    collision: true
    collision_radius: 0.35
    texture: tree_round
  tree_pine:
    count: 60
    size: 2.7
    size_jitter: 0.25
    collision: true
    collision_radius: 0.3
    texture: tree_pine
  flowers:
    count: 110
    size: 0.9
    size_jitter: 0.25
    collision: false
    collision_radius: 0
    texture: flowers
  rock:
    count: 40
    size: 1.0
    size_jitter: 0.3
    collision: true
    collision_radius: 0.4
    texture: rock
  lantern:
    count: 30
    size: 1.7
    collision: false
    collision_radius: 0
    texture: lantern
    light:
      color: "#ffc766"
      energy: 2.0
      range: 6.5
      max: 16
npcs:
  count: 7
  spawn_range: 14
  interact_radius: 1.4
  speed: 0.02
  wander_min: 80
  wander_max: 280
  interact_action: interact
  tint: true
  names: ["Aria the Keeper", "Beck", "Little Oro", "Captain Halvard", "Wren", "Sunniva", "Tom of the East"]
dialogues:
  - ["Welcome to the Drift!", "Every island here broke off the same mountain, long ago."]
  - ["Stay off the stone rims at dusk.", "The wind pulls at your ankles. Ask me how I know."]
  - ["Lanterns on every island.", "Lit by the sky-keepers. Nobody has ever caught them at it."]
  - ["The bridges hold, mostly.", "Bring good boots and a short memory."]
  - ["If you fall, you wake up on the home island.", "Nobody has explained that either. Enjoy it."]
  - ["Pine trees grow best on the east islands.", "The round ones like the sea of clouds. Something about the mist."]
  - ["See that glow on the horizon?", "That is where the sun sleeps. It sets slowly here."]
  - ["I came for the flowers.", "Stayed for the quiet. Mostly the quiet."]
visuals:
  sky:
    zenith_color: "#202f78"
    horizon_color: "#ffc2a0"
    gradient_texture: sky_layer_0
    cloud_layers: [sky_layer_1, sky_layer_2, sky_layer_3]
    cloud_speed: 0.006
    sun_azimuth: -35
    sun_elevation: 9
    ray_strength: 0.4
  fog:
    color: "#ffd2c0"
    density: 0.0014
    volumetric: true
    volumetric_density: 0.001
  lighting:
    ambient_color: "#ffd9cc"
    ambient_energy: 0.7
  post_processing:
    tonemap: aces
    glow: true
    glow_intensity: 0.6
    bloom: 0.1
    ssao: true
    ssao_radius: 1.5
    ssao_intensity: 1.1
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
    source: assets/images/pilot-sheet.png
    filter: nearest
    alpha: true
  ground:
    source: assets/images/island-grass.png
    filter: nearest
  plain_ground:
    source: assets/images/island-stone.png
    filter: nearest
  tree_round:
    source: assets/images/tree-round.png
    filter: nearest
    alpha: true
  tree_pine:
    source: assets/images/tree-pine.png
    filter: nearest
    alpha: true
  flowers:
    source: assets/images/flowers.png
    filter: nearest
    alpha: true
  rock:
    source: assets/images/rock.png
    filter: nearest
    alpha: true
  lantern:
    source: assets/images/lantern.png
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
  name: Sky
  type: Node3D
nodes:
  - name: WorldEnvironment
    type: WorldEnvironment
  - name: Sun
    type: DirectionalLight3D
    properties:
      shadow_enabled: true
      light_color: "#ffd0a0"
      light_energy: 1.45
      shadow_blur: 2.0
      shadow_bias: 0.035
      shadow_normal_bias: 1.4
      directional_shadow_max_distance: 96.0
      rotation_degrees: [-20, -35, 0]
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
port: 24572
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
