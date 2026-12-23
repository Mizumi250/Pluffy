# Game Feature Parity

This reference compares the Godot 4, Unity and Unreal Engine 5 game targets and tracks the gaps to close before any new capability is added. It follows the same idea as [`Backend-Feature-Parity.md`](./Backend-Feature-Parity.md): every engine uses its own native runtime, but a feature should behave the same from the Tatemono's point of view.

Parity means the same observable behavior, not identical pixels. Lighting, physics feel and rendering differ between engines. Where an engine has a built-in for something it should use it, and where it does not, the generator emits custom code.

Sources: the three DSL appendices in `PLUFF_GUIDELINES_v14.md`, the READMEs under `engine/game/`, and the validators in each `generator.js`. Nothing here was run in Godot, Unity or Unreal; the statuses describe what each generator accepts and emits.

## Status legend

| Mark | Meaning |
|---|---|
| ✅ | Supported by the generator |
| ➕ | Added in the parity pass (see "Changes in this pass") |
| 🟡 | Partly supported, see the note |
| ❌ | Not supported yet |
| n/a | Does not apply to that engine |

## Feature matrix

| Area | Godot | Unity | Unreal |
|---|---|---|---|
| Project settings (version, window size) | ✅ plus display, renderer | ✅ | ✅ plus `default_map` |
| Multiple scenes | ✅ | ✅ | ✅ (`-PluffScene=`) |
| Mesh primitives | plane, box, capsule, sphere, cylinder | cube, sphere, capsule, cylinder, plane, quad | cube, sphere, cylinder, cone, plane |
| Sprites | ✅ `Sprite3D`, `AnimatedSprite3D` | ✅ `sprite` | ❌ |
| Imported models placed in a scene | ❌ (files are copied only) | ✅ `model` | ❌ |
| Camera options (projection, FOV, ortho size) | 🟡 through node `properties` | ✅ plus background color | ✅ no background color |
| Directional light | ✅ | ✅ | ✅ |
| Point and spot lights | ➕ `OmniLight3D`, `SpotLight3D` | ✅ | ✅ |
| Color and emission on meshes | ✅ `material.color`, `material.emission` | ✅ | ✅ emission is a point-light approximation |
| Nested children | ✅ node tree | ✅ | ✅ |
| Static colliders | ✅ box, capsule, sphere shapes | ✅ 3D and 2D | 🟡 capsule derived from scale |
| Dynamic physics bodies | ➕ `RigidBody3D` | ✅ `rigidbody`, `rigidbody_2d` | ✅ `physics` |
| 2D gameplay | 🟡 `Node2D` allowed, nothing else 2D | ✅ top-down and platformer | ❌ |
| Character controller | ✅ run, jump, accel/decel, camera-relative | ✅ speed, jump, gravity, keys, ➕ run, accel/decel | ✅ same, ➕ run, accel/decel |
| Camera follow | ✅ plus zoom and orbit | ✅ offset, smoothing, ➕ wheel zoom, ➕ orbit | ✅ offset, smoothing, ➕ wheel zoom, ➕ orbit |
| Rotate component | ➕ node-level `rotate` | ✅ | ✅ |
| Audio playback | ➕ `audio` field on `AudioStreamPlayer`, `AudioStreamPlayer3D` | ✅ `audio_source` | ❌ |
| Central input actions | ✅ `godot:input` block | ➕ `input.actions` inside `unity:project` | ➕ `input.actions` inside `unreal:project` |
| Neutral key names | n/a (own `godot:input` names) | ➕ | ➕ |
| Several keys per action (`[W, Up]`) | ✅ `keys: [A, LEFT]` | ➕ | ➕ |
| Imported assets (images, audio, models) | ✅ images, audio, fonts, models, videos, data | ✅ images/SVG, models, audio | ➕ `unreal:assets`: images and `.wav` decoded at runtime, models copied (path only), no fonts |
| Procedural world (grid, props, seed) | ✅ | ❌ | ❌ |
| Explicit NPCs, dialogue, talk prompt (`npc` component, `ui`) | ❌ Godot has only the procedural world NPCs | ➕ | ❌ |
| Minimap | ✅ part of the world block | ➕ restylable, rect or circle | ❌ |
| NPCs, dialogue, minimap, interact prompt | ✅ | ❌ | ❌ |
| Sky, fog, ambient | ✅ shader sky, volumetric fog | 🟡 ambient and fog | 🟡 ambient (sky light) and fog |
| Post-processing | ✅ tonemap, glow, SSAO, SSIL, SSR | ❌ | ❌ |
| Sprite sheet animation | ✅ directional walk/run/idle | ❌ | ❌ |
| UI | 🟡 only generated dialogue and multiplayer panels | ❌ | ❌ |
| Multiplayer | ✅ ENet host/join | ❌ deferred | ❌ |
| Free files (`@arkzen:file`) | ✅ | ✅ | ✅ |
| Set any engine property on an object | ✅ flat `properties` | ➕ `properties` by component (reflection) | ➕ `properties` by component (reflection) |
| Event bus and declared events (`events` block, `event` field type) | ➕ `pluff_game.gd` | ➕ `PluffGame` | ➕ `UPluffGameSubsystem` |
| Tatemono-declared components with typed fields | ➕ `godot:component:<name>` | ➕ `unity:component:<name>` | ➕ `unreal:component:<name>` |
| Export targets | windows, linux, macos, web | windows, linux, macos, webgl | windows, linux, macos (development/shipping) |
| CI workflow | ❌ | ✅ GameCI | ❌ |
| Special modes | none | `dino_runner` template | none |

## Gap backlog

Gaps are grouped by the order they are best closed in. Each item names the engine that needs the work.

### A. Cheap and consistent (no new engine systems)

| ID | Gap | Engine | Status |
|---|---|---|---|
| A1 | Point and spot lights | Godot | ➕ done |
| A2 | Neutral key names (`Space`, `Up`, `Shift`, `Enter`) | Unity, Unreal | ➕ done |
| A3 | Doc and code mismatch for `SphereShape3D` | Godot docs | ➕ done |
| A4 | `rotate` component | Godot | ➕ done |
| A5 | Camera options (projection, FOV, size) | Godot | already works through node `properties`; no change needed |
| A5b | Camera background color | Unreal | open (Unreal draws a sky, there is no flat background) |
| A6 | Mesh color and emission | Godot | already supported through `material`; the first version of this doc was wrong |
| A7 | `assets` block for images, models and audio | Unreal | ➕ done (images and `.wav` loaded at runtime, models by path, no fonts) |
| A8 | Cone and quad across engines (Unity has no cone, Unreal has no quad) | Unity, Unreal | open |
| A9 | Capsule primitive | Unreal | open |

### B. Shared behavior that needs engine-native code

| ID | Gap | Engine | Status |
|---|---|---|---|
| B1 | Dynamic physics bodies (`RigidBody3D`) | Godot | ➕ done |
| B2 | Audio playback node | Godot | ➕ done |
| B2b | Audio playback component (`audio_source`) | Unreal | open; `CreateSound` already builds a playable sound from a declared `.wav`, so this is now a small wrapper |
| B3 | Place imported models in a scene | Godot, Unreal | open |
| B4a | Several keys per action | Unity, Unreal | ➕ done |
| B4b | Shared `input.actions` mapping (inside `unity:project` and `unreal:project`, so no new block tags) | Unity, Unreal | ➕ done |
| B4c | Run/sprint and acceleration/deceleration on the character controller | Unity, Unreal | ➕ done |
| B5 | Camera wheel zoom | Unity, Unreal | ➕ done |
| B5b | Camera orbit (right-drag) | Unity, Unreal | ➕ done |
| B6 | Sprite support | Unreal | open |
| B7 | Collider components | Unreal | open |
| B8 | CI workflow | Godot, Unreal | open |

### C. Larger Godot features to port

| ID | Gap | Engine | Status |
|---|---|---|---|
| C1 | Procedural world, props and seed | Unity, Unreal | open |
| C2 | NPCs, dialogue, minimap and interact prompt, fully customizable | all three | design in [`Game-NPC-Parity-Design.md`](./Game-NPC-Parity-Design.md); ➕ shared schema done (`common/game-schema.js`), ➕ Unity done (explicit `npc`, `ui`, minimap, events), Unreal and Godot next, `spawn` rules not implemented anywhere |
| C3 | Sky, volumetric fog and post-processing | Unity, Unreal | open |
| C4 | Sprite sheet animation | Unity, Unreal | open |

### D. New capability areas (after A to C)

| ID | Gap | Engine | Status |
|---|---|---|---|
| D0 | Open components (`component:<name>`): the Tatemono declares and attaches its own logic | all three | design in [`Game-Open-Components-Design.md`](./Game-Open-Components-Design.md); ➕ shared schema done (`common/component-schema.js`), ➕ done in all three engines |
| D1 | UI layer (canvases, HUD, menus) | all three | open |
| D2 | Multiplayer | Unity, Unreal | open |
| D3 | 2D gameplay parity | Godot, Unreal | open |
| D4 | Web target | Unreal | open |

## DSL inconsistencies to keep in mind

1. **Block shape.** Godot builds scenes from a `root` plus `components` (the Godot node tree). Unity and Unreal use a flat `nodes:` list with generic types. A shared feature has to be described as a neutral concept, not as a Godot node.
2. **Key names.** Unity and Unreal now accept the neutral spellings (A2). Godot still uses its own names in `godot:input`.
3. **Closing rules.** Godot blocks always end with `:end`. Unity blocks end with a bare `*/` except `unity:scene:<n>`. Unreal ends with a bare `*/` and requires `:end` on scenes.
4. **Required blocks.** Godot requires `behavior:player` and `behavior:camera`. Unity and Unreal use optional components instead.
5. **No mixing.** A tatemono cannot mix `godot:*`, `unity:*` and `unreal:*` blocks. A neutral game DSL would sit above the three, not replace them.

## Changes in this pass

- **A1.** `OmniLight3D` and `SpotLight3D` are accepted as Godot node types. Godot instantiates nodes through `ClassDB`, so their light properties (`omni_range`, `spot_range`, `spot_angle`, `light_energy`, `light_color`, `shadow_enabled`) pass through `properties`.
- **A2.** `normalizeKeyName()` in `engine/game/common/index.js` maps neutral key names to each engine's spelling. Unity (3D controller, top-down and platformer 2D controllers) and Unreal (`character_controller`) use it. The names each engine accepted before still work. One behavior change: Unreal used to reject `Space`, and now treats it as an alias of `SpaceBar`. Unknown names such as `F13` are still rejected.
- **A3.** The Godot appendix now lists `SphereShape3D`, which the validator already accepted.
- Tests were added for each change and one outdated Unreal assertion was updated to use `F13` as the invalid key.

### Second pass

- **A4.** Godot nodes can take `rotate: { axis, speed }` (local axis, degrees per second, defaults `[0, 1, 0]` and 45). The generated `main.gd` registers each rotating node and turns it every frame with `rotate_object_local`. It is accepted on `Node3D`, `MeshInstance3D`, `StaticBody3D`, lights and sprites, and rejected on other node types, with a zero axis or with unknown keys.
- **B1.** `RigidBody3D` is an accepted Godot node type, with `mass`, `gravity_scale` and other Godot properties passed through `properties`.
- **B5.** `camera_follow` takes an optional `zoom: { min_distance, max_distance, step }` in Unity and Unreal, in meters with defaults 2, 16 and 1. The mouse wheel moves the camera along its offset direction between the limits, like the Godot camera zoom. Unity reads `Input.mouseScrollDelta`; Unreal converts to centimeters and reads `EKeys::MouseWheelAxis`. Scenes without `zoom` generate exactly what they did before.
- **B5b.** `camera_follow` takes an optional `orbit: { mouse_sensitivity, min_pitch, max_pitch }` in Unity and Unreal with the Godot defaults (0.0055, 0.4 and 1.45). Holding the right mouse button turns the camera around its target; pitch is in radians from straight up, like Godot. It works with or without `zoom`. Unity reads `Input.mousePosition` and Unreal reads `EKeys::MouseX`, `EKeys::MouseY` and `EKeys::RightMouseButton`, so the feel of the sensitivity may need tuning per engine.
- **B2.** Godot has `AudioStreamPlayer` and `AudioStreamPlayer3D` nodes with an `audio: { clip, volume, loop, play_on_awake }` field, using the same field names as the Unity `audio_source` component. `clip` must be a name declared under `audio:` in `@arkzen:godot:assets`, which is checked at generation time. The generated `main.gd` loads the stream, applies volume and looping (Ogg, MP3 and 8 or 16 bit WAV) and sets `autoplay` before the node enters the tree. A tiny WAV is generated in the tests to exercise the asset copy.
- **B4a.** A `keys` action can list up to four distinct keys (`forward: [W, Up]`) in Unity (3D, top-down and platformer controllers) and Unreal. The generator joins them into one comma-separated string, so a single key still produces exactly the same value as before. The Unity runtime gained a small `PluffKeys` helper (`Parse`, `Held`, `Pressed`) and Unreal's character keeps a `TArray<FKey>` per action with `AnyKeyDown`, `AnyKeyJustPressed` and `AnyKeyJustReleased` helpers.
- **B4b.** `unity:project` and `unreal:project` accept `input: { actions: { <name>: { keys: [...] } } }`, the same shape as the Godot `godot:input` block. It lives in the project blocks because a new `unity:input` or `unreal:input` tag would also touch `scaffold.js`, the VS Code extension, `descriptions.json`, the DSL catalog and `mizumi check`. Controllers that set no `keys` of their own use the conventional actions `move_up`, `move_down`, `move_left`, `move_right` and `jump`; the controller's own `keys` win, and the old WASD and Space defaults remain the last fallback. Errors name the input action when its keys do not fit a controller (for example a 2D controller that cannot use `Space`). Other action names (`interact`, `run`) are validated but not used by any controller yet; they will be used when B4c and the NPC port land.
- **B4c.** `character_controller` takes `run_multiplier` (at least 1), `acceleration` and `deceleration` (m/s², positive) in Unity and Unreal, like the Godot player behavior. The run key is `keys.run`, else the project `run` input action, else `LeftShift`; `keys.run` without `run_multiplier` is an error. Unity ramps the horizontal velocity with `Vector3.MoveTowards` per phase (no rate means instant, as before). Unreal changes `MaxWalkSpeed` while the run key is held and maps the rates to `MaxAcceleration` and `BrakingDecelerationWalking`; a rate left out keeps the engine default, which is not instant, so the feel differs a little from Unity and Godot. Scenes that use none of these fields generate exactly what they did before (checked by tests in both engines).
- **Letters A-Z** are now accepted for every Unity and Unreal controller slot (previously only W, A, S, D), so a project input action such as `move_up: [I]` works. Unreal's key error now reads "must be a letter A-Z or one of SpaceBar, Up, ...".
- **Bug caught by the new tests:** the Unity generator pre-filled each controller's `keys` with the WASD defaults, which would have hidden the project input actions; it now starts from an empty mapping and falls back to the same defaults.
- **A7.** Unreal has an `@arkzen:unreal:assets` block with the same shape as Unity's. Files are copied to `Content/PluffAssets/` with a `manifest.json` and staged for packaged builds; the module now depends on `ImageWrapper`. At runtime `UPluffGameSubsystem` gives `AssetPath`, `LoadTexture` (ImageWrapper decode into a transient `UTexture2D`) and `CreateSound` (a 16 bit PCM `.wav` parsed by hand into a `USoundWaveProcedural`, with looping by refilling on underflow). Models are copied and available by path only, since Unreal cannot import them at runtime without a plugin. Component `asset` fields now work in Unreal, checked by kind. This C++ cannot be compiled here, so it needs a build in Unreal.
- **A5 and A6** were corrected: Godot already handled camera properties and mesh color and emission, so no code was needed.

## How each engine is verified

The generator tests (`node --test "engine/game/**/*.test.js"`) check what is generated. Beyond that, each engine has a different level of checking, and the optional ones skip themselves when their tool is missing.

| Engine | What runs | Needs | What it proves | What it cannot prove |
|---|---|---|---|---|
| Godot | `godot/runtime.test.js` generates the four example Tatemonos and a feature fixture, then runs them in a real headless Godot 4 and reads what the scripts print | a Godot 4 binary (`GODOT_BIN` or `godot` on the PATH) | the generated GDScript loads and runs with no script errors; custom components, events, `rotate`, rigid bodies and audio behave as documented | rendering, input and anything needing a GPU or a window |
| Unity | `unity/csharp.test.js` compiles the generated C# against a small stub of the Unity API and runs a test program on the generator's own JSON | `mcs` and `mono` | the C# is valid and typed, and its logic (JSON reader, config, events, keys, properties, NPC behavior) does what is intended | behavior inside the real engine, because the stub is my reading of the Unity API |
| Unreal | `unreal/cpp-check.test.js` compiles the generated `.wav` parser with a C++ compiler and runs it on valid and malformed files under sanitizers | `g++` | that one parser | everything else in the Unreal C++ (it needs the engine to build) |

The Godot headless run prints two harmless message kinds that the tests ignore: `mesh_get_surface_count ... Parameter "m" is null` for any scene with a mesh (Godot's no-GPU renderer prints it for a one-box scene too) and a leak notice when it exits.

Anything marked "needs a build in Unreal" elsewhere in this document is still unchecked.

## How to close a gap

1. Define the Tatemono-level behavior in one sentence (for example "an NPC wanders inside radius R and shows a prompt when the player is within D").
2. Add the validator rules and the DSL fields to each engine that lacks it, using the shared helpers in `engine/game/common/`.
3. Implement it natively per engine: a built-in node or component where one exists, generated custom code where it does not.
4. Add a generator test per engine and a line in the DSL appendix.
5. Move the row in this document from open to done.
