/* @arkzen:meta
name: godot-block-arena
version: 2.0.0
description: Godot 4 neon block arena. A walled arena with a central ziggurat, corner towers you climb by crate stairs, pillars, cover and a glowing robot fighter, with optional ENet multiplayer.
auth: false
*/

/* @arkzen:godot:project
godot_version: "4.3"
name: Block Arena
main_scene: res://scenes/arena.tscn
renderer: forward_plus
window:
  width: 1600
  height: 900
  resizable: true
*/
/* @arkzen:godot:project:end */

/* @arkzen:godot:world
name: block-arena
tile_size: 1
grid_width: 44
grid_depth: 44
block_height: 1
world_margin: 2
seed: 11
ground: false
minimap: false
props: {}
npcs:
  count: 0
visuals:
  sky:
    zenith_color: "#070a1c"
    horizon_color: "#3b2a73"
    cloud_speed: 0.001
    sun_azimuth: 0
    sun_elevation: -20
    ray_strength: 0.0
  fog:
    color: "#1a1440"
    density: 0.004
    volumetric: false
    volumetric_density: 0.0
  lighting:
    ambient_color: "#7a86d8"
    ambient_energy: 0.85
  post_processing:
    tonemap: aces
    glow: true
    glow_intensity: 1.0
    bloom: 0.3
    ssao: true
    ssao_radius: 1.2
    ssao_intensity: 1.0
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
  jump:
    deadzone: 0.2
    keys: [SPACE]
  sprint:
    deadzone: 0.2
    keys: [SHIFT]
*/
/* @arkzen:godot:input:end */

/* @arkzen:godot:assets
textures:
  floor_checker:
    source: assets/images/arena-checker.png
    filter: nearest
  wall_checker:
    source: assets/images/wall-checker.png
    filter: nearest
  crate:
    source: assets/images/crate.png
    filter: nearest
  pillar:
    source: assets/images/pillar.png
    filter: nearest
*/
/* @arkzen:godot:assets:end */

/* @arkzen:godot:scene:arena
path: res://scenes/arena.tscn
root:
  name: Arena
  type: Node3D
nodes:
  - name: WorldEnvironment
    type: WorldEnvironment
  - name: Sun
    type: DirectionalLight3D
    properties:
      shadow_enabled: true
      light_color: "#b8c4ff"
      light_energy: 0.9
      shadow_blur: 1.5
      directional_shadow_max_distance: 80.0
      rotation_degrees: [-58, 35, 0]
  - name: Floor
    type: StaticBody3D
    properties:
      position: [0, -0.5, 0]
    children:
      - name: FloorMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [44, 1, 44]
        material:
          albedo: floor_checker
          uv_scale: [22, 22, 1]
      - name: FloorCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [44, 1, 44]
  - name: NorthWall
    type: StaticBody3D
    properties:
      position: [0, 2, -22]
    children:
      - name: NorthWallMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [44, 4, 1]
        material:
          albedo: wall_checker
          uv_scale: [22, 2, 1]
      - name: NorthWallCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [44, 4, 1]
  - name: SouthWall
    type: StaticBody3D
    properties:
      position: [0, 2, 22]
    children:
      - name: SouthWallMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [44, 4, 1]
        material:
          albedo: wall_checker
          uv_scale: [22, 2, 1]
      - name: SouthWallCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [44, 4, 1]
  - name: EastWall
    type: StaticBody3D
    properties:
      position: [22, 2, 0]
    children:
      - name: EastWallMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1, 4, 44]
        material:
          albedo: wall_checker
          uv_scale: [22, 2, 1]
      - name: EastWallCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1, 4, 44]
  - name: WestWall
    type: StaticBody3D
    properties:
      position: [-22, 2, 0]
    children:
      - name: WestWallMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1, 4, 44]
        material:
          albedo: wall_checker
          uv_scale: [22, 2, 1]
      - name: WestWallCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1, 4, 44]
  - name: TrimNorth
    type: MeshInstance3D
    properties:
      position: [0, 3.8, -21.4]
    mesh:
      type: BoxMesh
      size: [43, 0.12, 0.12]
    material:
      color: "#3cf0ff"
      emission: "#3cf0ff"
      emission_energy: 2.2
  - name: TrimSouth
    type: MeshInstance3D
    properties:
      position: [0, 3.8, 21.4]
    mesh:
      type: BoxMesh
      size: [43, 0.12, 0.12]
    material:
      color: "#ff4fd8"
      emission: "#ff4fd8"
      emission_energy: 2.2
  - name: TrimEast
    type: MeshInstance3D
    properties:
      position: [21.4, 3.8, 0]
    mesh:
      type: BoxMesh
      size: [0.12, 0.12, 43]
    material:
      color: "#ffd23c"
      emission: "#ffd23c"
      emission_energy: 2.2
  - name: TrimWest
    type: MeshInstance3D
    properties:
      position: [-21.4, 3.8, 0]
    mesh:
      type: BoxMesh
      size: [0.12, 0.12, 43]
    material:
      color: "#6dff7a"
      emission: "#6dff7a"
      emission_energy: 2.2
  - name: StepOne
    type: StaticBody3D
    properties:
      position: [0, 0.25, 0]
    children:
      - name: StepOneMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [14, 0.5, 14]
        material:
          albedo: wall_checker
          uv_scale: [7, 7, 1]
          color: "#8aa0ff"
      - name: StepOneCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [14, 0.5, 14]
  - name: StepTwo
    type: StaticBody3D
    properties:
      position: [0, 0.75, 0]
    children:
      - name: StepTwoMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [10, 0.5, 10]
        material:
          albedo: wall_checker
          uv_scale: [5, 5, 1]
          color: "#a58aff"
      - name: StepTwoCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [10, 0.5, 10]
  - name: StepThree
    type: StaticBody3D
    properties:
      position: [0, 1.25, 0]
    children:
      - name: StepThreeMesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [6, 0.5, 6]
        material:
          albedo: wall_checker
          uv_scale: [3, 3, 1]
          color: "#ff8ad8"
      - name: StepThreeCollision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [6, 0.5, 6]
  - name: Beacon
    type: MeshInstance3D
    properties:
      position: [0, 1.6, 0]
    mesh:
      type: BoxMesh
      size: [1.2, 0.2, 1.2]
    material:
      color: "#3cf0ff"
      emission: "#3cf0ff"
      emission_energy: 2.2
  - name: Tower0
    type: StaticBody3D
    properties:
      position: [-16.5, 1.5, -16.5]
    children:
      - name: Tower0Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [5, 3, 5]
        material:
          albedo: wall_checker
          uv_scale: [3, 2, 1]
      - name: Tower0Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [5, 3, 5]
  - name: TowerLight0
    type: MeshInstance3D
    properties:
      position: [-16.5, 3.08, -16.5]
    mesh:
      type: BoxMesh
      size: [4.4, 0.1, 4.4]
    material:
      color: "#3cf0ff"
      emission: "#3cf0ff"
      emission_energy: 2.2
  - name: CrateLow0
    type: StaticBody3D
    properties:
      position: [-12.6, 0.75, -16.5]
    children:
      - name: CrateLow0Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: CrateLow0Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateMid0
    type: StaticBody3D
    properties:
      position: [-12.6, 0.75, -14.6]
    children:
      - name: CrateMid0Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#e6c08a"
      - name: CrateMid0Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateStack0
    type: StaticBody3D
    properties:
      position: [-12.6, 2.25, -16.5]
    children:
      - name: CrateStack0Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#d9a15a"
      - name: CrateStack0Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Tower1
    type: StaticBody3D
    properties:
      position: [16.5, 1.5, -16.5]
    children:
      - name: Tower1Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [5, 3, 5]
        material:
          albedo: wall_checker
          uv_scale: [3, 2, 1]
      - name: Tower1Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [5, 3, 5]
  - name: TowerLight1
    type: MeshInstance3D
    properties:
      position: [16.5, 3.08, -16.5]
    mesh:
      type: BoxMesh
      size: [4.4, 0.1, 4.4]
    material:
      color: "#ff4fd8"
      emission: "#ff4fd8"
      emission_energy: 2.2
  - name: CrateLow1
    type: StaticBody3D
    properties:
      position: [12.6, 0.75, -16.5]
    children:
      - name: CrateLow1Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: CrateLow1Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateMid1
    type: StaticBody3D
    properties:
      position: [12.6, 0.75, -14.6]
    children:
      - name: CrateMid1Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#e6c08a"
      - name: CrateMid1Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateStack1
    type: StaticBody3D
    properties:
      position: [12.6, 2.25, -16.5]
    children:
      - name: CrateStack1Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#d9a15a"
      - name: CrateStack1Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Tower2
    type: StaticBody3D
    properties:
      position: [-16.5, 1.5, 16.5]
    children:
      - name: Tower2Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [5, 3, 5]
        material:
          albedo: wall_checker
          uv_scale: [3, 2, 1]
      - name: Tower2Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [5, 3, 5]
  - name: TowerLight2
    type: MeshInstance3D
    properties:
      position: [-16.5, 3.08, 16.5]
    mesh:
      type: BoxMesh
      size: [4.4, 0.1, 4.4]
    material:
      color: "#ffd23c"
      emission: "#ffd23c"
      emission_energy: 2.2
  - name: CrateLow2
    type: StaticBody3D
    properties:
      position: [-12.6, 0.75, 16.5]
    children:
      - name: CrateLow2Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: CrateLow2Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateMid2
    type: StaticBody3D
    properties:
      position: [-12.6, 0.75, 14.6]
    children:
      - name: CrateMid2Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#e6c08a"
      - name: CrateMid2Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateStack2
    type: StaticBody3D
    properties:
      position: [-12.6, 2.25, 16.5]
    children:
      - name: CrateStack2Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#d9a15a"
      - name: CrateStack2Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Tower3
    type: StaticBody3D
    properties:
      position: [16.5, 1.5, 16.5]
    children:
      - name: Tower3Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [5, 3, 5]
        material:
          albedo: wall_checker
          uv_scale: [3, 2, 1]
      - name: Tower3Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [5, 3, 5]
  - name: TowerLight3
    type: MeshInstance3D
    properties:
      position: [16.5, 3.08, 16.5]
    mesh:
      type: BoxMesh
      size: [4.4, 0.1, 4.4]
    material:
      color: "#6dff7a"
      emission: "#6dff7a"
      emission_energy: 2.2
  - name: CrateLow3
    type: StaticBody3D
    properties:
      position: [12.6, 0.75, 16.5]
    children:
      - name: CrateLow3Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: CrateLow3Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateMid3
    type: StaticBody3D
    properties:
      position: [12.6, 0.75, 14.6]
    children:
      - name: CrateMid3Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#e6c08a"
      - name: CrateMid3Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: CrateStack3
    type: StaticBody3D
    properties:
      position: [12.6, 2.25, 16.5]
    children:
      - name: CrateStack3Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
          color: "#d9a15a"
      - name: CrateStack3Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Pillar0
    type: StaticBody3D
    properties:
      position: [-8, 2.5, -10]
    children:
      - name: Pillar0Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.2, 5, 1.2]
        material:
          albedo: pillar
          uv_scale: [1, 3, 1]
      - name: Pillar0Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.2, 5, 1.2]
  - name: Pillar1
    type: StaticBody3D
    properties:
      position: [8, 2.5, -10]
    children:
      - name: Pillar1Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.2, 5, 1.2]
        material:
          albedo: pillar
          uv_scale: [1, 3, 1]
      - name: Pillar1Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.2, 5, 1.2]
  - name: Pillar2
    type: StaticBody3D
    properties:
      position: [-8, 2.5, 10]
    children:
      - name: Pillar2Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.2, 5, 1.2]
        material:
          albedo: pillar
          uv_scale: [1, 3, 1]
      - name: Pillar2Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.2, 5, 1.2]
  - name: Pillar3
    type: StaticBody3D
    properties:
      position: [8, 2.5, 10]
    children:
      - name: Pillar3Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.2, 5, 1.2]
        material:
          albedo: pillar
          uv_scale: [1, 3, 1]
      - name: Pillar3Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.2, 5, 1.2]
  - name: Pillar4
    type: StaticBody3D
    properties:
      position: [-11, 2.5, 0]
    children:
      - name: Pillar4Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.2, 5, 1.2]
        material:
          albedo: pillar
          uv_scale: [1, 3, 1]
      - name: Pillar4Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.2, 5, 1.2]
  - name: Pillar5
    type: StaticBody3D
    properties:
      position: [11, 2.5, 0]
    children:
      - name: Pillar5Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.2, 5, 1.2]
        material:
          albedo: pillar
          uv_scale: [1, 3, 1]
      - name: Pillar5Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.2, 5, 1.2]
  - name: Cover0
    type: StaticBody3D
    properties:
      position: [-6, 0.6, -15]
    children:
      - name: Cover0Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover0Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Cover1
    type: StaticBody3D
    properties:
      position: [6, 0.6, -15]
    children:
      - name: Cover1Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover1Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Cover2
    type: StaticBody3D
    properties:
      position: [-6, 0.6, 15]
    children:
      - name: Cover2Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover2Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Cover3
    type: StaticBody3D
    properties:
      position: [6, 0.6, 15]
    children:
      - name: Cover3Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover3Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Cover4
    type: StaticBody3D
    properties:
      position: [-15, 0.6, -5]
      rotation_degrees: [0, 90, 0]
    children:
      - name: Cover4Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover4Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Cover5
    type: StaticBody3D
    properties:
      position: [15, 0.6, 5]
      rotation_degrees: [0, 90, 0]
    children:
      - name: Cover5Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover5Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Cover6
    type: StaticBody3D
    properties:
      position: [0, 0.6, -9.5]
    children:
      - name: Cover6Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover6Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Cover7
    type: StaticBody3D
    properties:
      position: [0, 0.6, 9.5]
    children:
      - name: Cover7Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [4, 1.2, 0.6]
        material:
          albedo: wall_checker
          uv_scale: [2, 1, 1]
          color: "#9fb0d8"
      - name: Cover7Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [4, 1.2, 0.6]
  - name: Crate0
    type: StaticBody3D
    properties:
      position: [-4, 0.75, -13]
    children:
      - name: Crate0Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate0Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Crate1
    type: StaticBody3D
    properties:
      position: [4, 0.75, -13]
    children:
      - name: Crate1Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate1Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Crate2
    type: StaticBody3D
    properties:
      position: [-13, 0.75, -12]
    children:
      - name: Crate2Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate2Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Crate3
    type: StaticBody3D
    properties:
      position: [13, 0.75, 12]
    children:
      - name: Crate3Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate3Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Crate4
    type: StaticBody3D
    properties:
      position: [-13, 0.75, 12]
    children:
      - name: Crate4Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate4Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Crate5
    type: StaticBody3D
    properties:
      position: [12, 0.75, -12]
    children:
      - name: Crate5Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate5Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Crate6
    type: StaticBody3D
    properties:
      position: [-18, 0.75, 3]
    children:
      - name: Crate6Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate6Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Crate7
    type: StaticBody3D
    properties:
      position: [18, 0.75, -3]
    children:
      - name: Crate7Mesh
        type: MeshInstance3D
        mesh:
          type: BoxMesh
          size: [1.5, 1.5, 1.5]
        material:
          albedo: crate
          uv_scale: [1, 1, 1]
      - name: Crate7Collision
        type: CollisionShape3D
        shape:
          type: BoxShape3D
          size: [1.5, 1.5, 1.5]
  - name: Player
    instance: res://scenes/fighter.tscn
  - name: CameraRig
    type: Node3D
    children:
      - name: Camera
        type: Camera3D
        properties:
          projection: perspective
          current: true
*/
/* @arkzen:godot:scene:arena:end */

/* @arkzen:godot:scene:fighter
path: res://scenes/fighter.tscn
root:
  name: Fighter
  type: CharacterBody3D
  properties:
    position: [0, 1.0, 12]
components:
  - type: CollisionShape3D
    name: FighterCollision
    shape:
      type: CapsuleShape3D
      radius: 0.35
      height: 1.4
  - type: MeshInstance3D
    name: FighterBody
    mesh:
      type: CapsuleMesh
      radius: 0.35
      height: 1.4
    material:
      color: "#4a6bff"
      metallic: 0.5
      roughness: 0.35
  - type: MeshInstance3D
    name: FighterBelt
    position: [0, -0.1, 0]
    mesh:
      type: CylinderMesh
      top_radius: 0.37
      bottom_radius: 0.37
      height: 0.1
    material:
      color: "#3cf0ff"
      emission: "#3cf0ff"
      emission_energy: 2.5
  - type: MeshInstance3D
    name: FighterHead
    position: [0, 0.82, 0]
    mesh:
      type: SphereMesh
      radius: 0.26
      height: 0.52
    material:
      color: "#eef2ff"
      metallic: 0.3
      roughness: 0.3
  - type: MeshInstance3D
    name: FighterEyes
    position: [0, 0.84, 0]
    mesh:
      type: SphereMesh
      radius: 0.275
      height: 0.18
    material:
      color: "#3cf0ff"
      emission: "#3cf0ff"
      emission_energy: 2.5
  - type: MeshInstance3D
    name: FighterAntenna
    position: [0, 1.22, 0]
    mesh:
      type: CylinderMesh
      top_radius: 0.02
      bottom_radius: 0.02
      height: 0.3
    material:
      color: "#9aa4c8"
  - type: MeshInstance3D
    name: FighterBeacon
    position: [0, 1.4, 0]
    mesh:
      type: SphereMesh
      radius: 0.07
      height: 0.14
    material:
      color: "#ff4fd8"
      emission: "#ff4fd8"
      emission_energy: 3.0
*/
/* @arkzen:godot:scene:fighter:end */

/* @arkzen:godot:behavior:player
script: res://scripts/fighter.gd
scene: res://scenes/fighter.tscn
language: gdscript
extends: CharacterBody3D
movement:
  input: [move_left, move_right, move_up, move_down]
  speed: 5.0
  run_action: sprint
  run_multiplier: 1.5
  jump_action: jump
  jump_velocity: 7.5
  acceleration: 22
  deceleration: 26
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
  offset: [0, 3.5, 5]
  smoothing: 0.08
look_at:
  target_offset: [0, 1, 0]
zoom:
  min_distance: 2
  max_distance: 9
  step: 0.5
  mouse_sensitivity: 0.006
  min_pitch: 0.3
  max_pitch: 1.2
*/
/* @arkzen:godot:behavior:camera:end */

/* @arkzen:godot:multiplayer
enabled: true
port: 27015
max_clients: 6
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
