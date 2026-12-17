# NPC, Dialogue and Minimap: the open design

This replaces the first proposal. The rule is simple: **the Tatemono decides everything. The built-in features are only convenient defaults.** The same DSL works in Godot, Unity and Unreal, and each engine implements it its own way.

Status: the shared schema (`engine/game/common/game-schema.js`) is done and **Unity now implements it** (explicit `npc` components, the `ui` settings, the minimap and the built-in events). Unreal and Godot are next (see "Plan"). `spawn` rules are not implemented in any engine yet.

## 1. The three layers

1. **Defaults.** Write almost nothing and you get working NPCs, a talk prompt, a dialogue box and an optional minimap.
2. **Customize.** Every look and behavior value is a field in the DSL: colors, sizes, positions, fonts, images, text, shapes, speeds, radii, how NPCs are placed. Anything you leave out uses the built-in default, so a default is never forced.
3. **Bring your own.** Any built-in can be switched off and replaced with the Tatemono's own code and UI. Nothing is locked.

## 2. What you can set

### NPCs (an `npc` component on any scene object)

```yaml
- type: npc
  id: elder_1                   # lowercase id, for your own code
  name: [Maren, Tobin]          # one name or a list
  dialogue:                     # one conversation, or a list of conversations
    - "Hello, traveler."
    - "Welcome to this place."
  interact_radius: 1.2          # meters
  interact_action: interact     # a name from the project input actions
  wander:                       # leave out for a stationary NPC
    radius: 4
    speed: 1.5
    wait_min: 1
    wait_max: 4
    idle_chance: 0.25
  on_interact: met_elder        # an event name your own code can listen to
  custom: false                 # true = no built-in behavior at all, your code drives it
```

The defaults match the Godot world NPCs today (1.2 m radius, 1.5 m/s, 1 to 4 s pauses, 25% idle). A `custom: true` NPC is only registered so your code can find it; combining it with dialogue, wander or interact settings is an error, because nothing would use them.

### Placement

- **Explicit:** put the `npc` component on an object at the position you want.
- **Rules:** a `spawn` rule makes many NPCs from one template, in a circle or a rectangle, with a seed so the result is repeatable (like the Godot world). It also sets how names and conversations are assigned (`round_robin` or `random`), the height `y`, and an optional `visual` for what each one looks like.
- **Your own code:** `custom: true` plus your own script can place and move them any way you like.

### UI (a `ui` mapping)

```yaml
ui:
  prompt:
    text: "[{key}] speak to {name}"      # {key} and {name} are filled in
    style: { background: "#00000099", text_color: "#FFEEAA", font_size: 22,
             font: pixel_font, anchor: bottom, offset: [0, 40] }
  dialogue:
    show_name: true
    style: { texture: panel, width: 640, height: 160, padding: 16, opacity: 0.9 }
    name_style: { text_color: "#88CCFF" }
  minimap:                               # leave this out for no minimap
    shape: circle                        # rect or circle
    size: [140, 140]
    anchor: bottom-left
    offset: [20, 20]
    range: 30                            # meters shown, or auto
    rotate_with_player: true
    style: { texture: ring, background: "#10182080" }
    markers:
      player: { color: "#00FF88", size: 8, shape: triangle }
      npc:    { texture: icon, size: 10 }
```

- **Positions:** `anchor` picks one of nine places on the screen and `offset` is the margin in pixels from the anchored edge. From the left and top edges right and down are positive; from the right and bottom edges it pushes inward. On a centered axis `offset` is a plain shift. (The first draft of this document used a negative offset for "above the bottom edge"; the margin rule above is the one implemented.)
- **Style properties:** `background`, `text_color`, `border_color` (all `#RRGGBB` or `#RRGGBBAA`), `border_width`, `padding`, `font_size`, `opacity`, `width`, `height`, `anchor` (nine positions), `offset`, `font` and `texture` (names of declared assets). Only what you set is used.
- **Switch any part off:** `enabled: false` on the prompt, the dialogue or the minimap.
- **Draw it yourself:** `renderer: custom` stops the engine drawing anything. Setting `prompt`, `dialogue` or `minimap` together with it is an error, so nothing is silently ignored.

## 3. Bring your own: what your code can use

Every engine exposes the same names so one idea works everywhere. This part is designed and still to be built.

| What | Names |
|---|---|
| Events | `npc_in_range`, `npc_out_of_range`, `dialogue_open`, `dialogue_line`, `dialogue_close`, plus each NPC's own `on_interact` event |
| Readable state | the player position, the list of NPCs (id, name, position, in range), and the dialogue (open, which NPC, current line) |
| Commands | open, advance and close a dialogue |

Each engine carries this its own way: Godot signals on a `PluffGame` node, Unity C# events on a static `PluffGame` class, Unreal multicast delegates on a game subsystem. Your own scripts come in through the existing `@arkzen:file` free files, which all three engines already support.

## 4. How each engine will draw the built-in UI

The built-in look is deliberately simple so it needs no packages and no binary assets: Godot uses its `Control` nodes, Unity uses IMGUI, and Unreal uses the HUD canvas. If a Tatemono wants something richer (TextMeshPro, UMG, a custom shader), it sets `renderer: custom` and uses the events and state above. Styling therefore never depends on what the simple renderer can do.

## 5. Plan

1. **Done:** the shared schema and tests (`game-schema.js`): NPC, spawn rule, UI and style validation, used by all three engines.
2. **Unity (done):** the schema is wired into scene validation (`npc` component, `ui` in `unity:project`), and the generated C# has `PluffNpc` (wandering, with a forward check), `PluffNpcSystem` (nearest npc, dialogue, prompt, minimap, drawn with IMGUI) and `PluffPlayer`, and sends `npc_in_range`, `npc_out_of_range`, `dialogue_open`, `dialogue_line`, `dialogue_close` and each npc's `on_interact` through the shared event bus. Unity has no font assets, so `font` is rejected there. The generated C# is compiled and its logic is run by `engine/game/unity/csharp.test.js` when Mono is installed.
   Note: the five built-in event names are reserved in every engine because they share the schema, but only Unity sends them so far. In Unreal and Godot a Tatemono cannot declare them, and a component `event` field cannot name them, until those runtimes exist.
3. **Then, Unreal:** the same, with a component, an `AHUD` renderer and a game subsystem.
4. **Then, Godot:** accept the same `npc`, `spawn` and `ui` fields on scene nodes, mapped onto the existing world NPC code, with signals.
5. After each step the docs and the parity table are updated.

## 6. Risks

- The C# and C++ cannot be compiled here, so each runtime step needs a quick check in the engine, as in earlier batches.
- Wandering has no navigation mesh. NPCs avoid what a forward check hits, but do not path around large structures.
- Style properties are limited to the list above on purpose, because each one must work the same way in all three engines. New properties get added to the schema and all engines together.
