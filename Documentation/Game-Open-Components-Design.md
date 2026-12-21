# Open Components: the Tatemono builds the logic

The engine does not decide what a game is. A fighting system, an inventory, a quest log or a Genshin-style character kit is **logic the Tatemono writes**. The built-in components (rotate, camera follow, the NPC and UI defaults) are conveniences that must never lock anything. This document is the mechanism that makes that true: **custom components**.

Status: the shared schema (`engine/game/common/component-schema.js`) is done and **all three engines now support it end to end** (declaration block, scene use, runtime, tests).

## 1. What blocks a Tatemono today

Checked against the generators:

- **Unity and Unreal** accept only their fixed component lists. Any other component type or field is an error. A script added as a free file is never attached to an object and never receives settings.
- **Godot** accepts arbitrary node `properties`, but its behavior blocks are fixed to two names, `player` and `camera` (the generator asserts this). It has no way to attach your own script to an object either.

So in every engine, free files can add a script to the project, but nothing connects that script to the scene. Custom components are that connection.

## 2. The idea

1. A Tatemono **declares** a component: its name, its typed fields and the script that implements it.
2. A Tatemono **uses** it on any object like a built-in component, with its own field values.
3. The generator **checks** every use against the declaration, then hands the checked values to the script as data.

The declaration is identical in all three engines, so the data contract is the same everywhere. Only the script differs (GDScript, C# or C++), because that is the logic the Tatemono writes for that engine.

## 3. Declaring and using

Block name per engine: `@arkzen:godot:component:<name>`, `@arkzen:unity:component:<name>`, `@arkzen:unreal:component:<name>` (each with its engine's usual closing rule).

```yaml
# declaration
script: Assets/Scripts/Health.cs         # safe relative path, must exist in the generated project
class: Health                            # optional, default is the name in PascalCase
description: Hit points and a team.
fields:
  max:     { type: number, default: 100, min: 1 }
  level:   { type: integer, default: 1, min: 1 }
  team:    { type: enum, values: [player, enemy], default: enemy }
  tint:    { type: color, default: "#FF0000" }
  target:  { type: node }                # an object in the same scene
  weapon:  { type: asset, kind: model }  # a declared asset
  loot:    { type: list, of: asset, max_items: 3 }
  owner:   { type: string, required: true }
  extra:   { type: any }                 # any plain value, passed through untouched
```

```yaml
# use, on any object in a scene
- name: Goblin
  type: capsule
  components:
    - type: health
      max: 40
      team: enemy
      owner: goblin_camp
```

Field types: `number`, `integer` (with `min` and `max`), `boolean`, `string`, `color`, `vector2`, `vector3`, `enum` (with `values`), `list` (with `of` and `max_items`), `node`, `asset` (with `kind`: image, audio, model, font, data or any) and `any`. `any` is what makes it fully open: nested data such as skill tables or quest definitions pass through with no engine support needed. A field can be `required`, or have a `default`; not both.

What the generator rejects: a bad or reserved component name, an unsafe script path or wrong file extension, unknown keys in the declaration, a field named `type`, a default that breaks its own rules, an unknown field in a use, a missing required field, a wrong type or range, a `node` that is not in the scene, and an `asset` that is not declared or is the wrong kind.

## 4. How each engine runs it

Each engine attaches the script its own way, and the script receives a small config object with typed getters.

| | Unity | Unreal | Godot |
|---|---|---|---|
| Script language | C# | C++ | GDScript |
| Attached as | a `MonoBehaviour` added to the object | a `UActorComponent` added to the actor | a child `Node` named after the component, with the script set on it |
| Setup call | `PluffConfigure(PluffConfig config)` (from `IPluffComponent`) | `PluffConfigure(const FPluffConfig& Config)` (from a generated `UPluffComponent` base class) | `pluff_configure(config: Dictionary)` |
| Reading values | `config.GetNumber("max")`, `GetInt`, `GetBool`, `GetString`, `GetColor`, `GetVector2`, `GetVector3`, `GetList`, `GetNode("target")`, `GetNodes`, `GetAsset<T>("weapon")`, `GetAssets<T>`, `GetRaw("extra")` for `any` fields, `Has`, `Keys` | the same `Get*` names on `FPluffConfig` (`GetRaw` returns a `TSharedPtr<FJsonValue>`) | a plain `Dictionary` passed to `pluff_configure`; `node` fields arrive as nodes and `asset` fields as loaded resources |

A fighting system then looks like this, all written by the Tatemono: a `health` component, an `attack` component, and a few lines of game code. The engine only gives it the object, the values and the event hooks (below).

## 5. Related pieces that make it fully open

These are separate steps that build on this one.

- **`properties` on every object in Unity and Unreal (done)**, as Godot already has, so any engine setting can be set directly. It is a two-level mapping, target then property (`Light: { range: 25 }`), because those engines attach settings to components. The generator checks the shape (`common/properties-schema.js`); the runtime sets each value by reflection after all components exist and logs a warning for anything it cannot find or convert.
- **Events (done):** every engine now has a small event bus that is always present (`PluffGame.On/Off/Emit/Clear` in Unity, `UPluffGameSubsystem` in Unreal, `pluff_game.gd` in Godot), so components talk to each other without being hard-wired. A Tatemono can declare its event names in an `events` block (`@arkzen:<engine>:events`); declared names become constants in each engine and a component field of type `event` accepts only declared names, which catches typos when the Tatemono is generated. Undeclared names still work, so declaring is a safety net and not a lock. Payloads are plain data (a dictionary, or a JSON object in Unreal). The built-in events from the NPC design (`npc_in_range`, `dialogue_open` and so on) and typed payloads are not part of this step; they come with the NPC runtime.
- **`system:<name>`:** a game-wide script (a combat manager, a save system) started with the game.
- **`prefab:<name>`:** a reusable object template with components and children.
- **Built-ins as plain declarations:** once custom components work, `rotate`, `camera_follow` and the NPC defaults can be described in the same format, so the built-ins are just components that ship with the engine and can be replaced.

## 6. Plan

1. **Done:** the shared schema and tests.
2. **Unity (done):** `@arkzen:unity:component:<name>` blocks are read and checked, declared component types are allowed in scenes and checked against their declaration once all object names in the scene are known, the script must be written by an `@arkzen:file` block under `Assets/`, and the generated loader (`IPluffComponent`, `PluffConfig`, a small `PluffJson` reader, `AttachCustom`) adds the class and calls `PluffConfigure` after the whole scene is built. Asset references work for images, audio and models, because those are the kinds Unity assets can have.
3. **Unreal (done):** `@arkzen:unreal:component:<name>` blocks, deferred checking, and the generated `UPluffComponent` base class and `FPluffConfig`. The loader finds the class with `LoadClass` at `/Script/<Module>.<Class>`, creates it, calls `PluffConfigure` before registering it, and adds it to the actor after the whole scene is built. `{module}` works in the declaration's `script` path and in `@arkzen:file` paths, so Tatemonos do not have to compute the module name. `asset` fields now work too, because Unreal has an assets block (images, audio and models; read them with `GetAssetPath`, `GetTexture` and `GetSound`), and the class name is the UObject name without its `U` prefix.
4. **Godot (done):** `@arkzen:godot:component:<name>` blocks, deferred checking after the assets are known, and a generated runtime in both the scene script and the player script. A component is a child node created from the script's own base type; once the scene is built Godot calls `pluff_configure(values)` with node and asset fields already resolved. `class` is rejected because the script file is attached directly. `asset` fields work (images, audio, fonts and models). In the player scene only top-level uses are built, so nested uses are rejected instead of being ignored.
5. Docs, example Tatemonos (a small fighting system in each engine) and parity table updates after each step.

## 7. Risks

- The C#, C++ and GDScript cannot be compiled or run in the generator test environment, so each step needs a quick check in the engine.
- The Tatemono writes the script per engine. The data contract is the same everywhere, but the logic itself is engine code. That is the cost of not limiting what a game can do.
- Unreal needs the script compiled into the module, so a new C++ component means a rebuild, as with any Unreal C++.
