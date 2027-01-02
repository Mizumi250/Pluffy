# Pluffy CLI / TUI Development Plan

Status: design and implementation log. The TypeScript CLI/TUI runtime, the Python runtime (CLI, TUI, games, release files), the Rust CLI runtime, and integrations recorded in Section 16 are implemented; the remaining language runtimes and listed limits remain planned. Written 2026-11-25 from a session that read the Pluffy repo (github.com/Mizumi250/Pluffy), the full DSL catalog and `FUTURE_PLANS.md`, and checked current framework status on npm, PyPI and crates.io.

This is Phase 5 of `FUTURE_PLANS.md`. That file only lists four bullets: "Introduce standalone CLI generation", "Introduce interactive Terminal User Interface (TUI) generation", "Allow generated terminal applications to operate independently", "Enable optional integration with Pluffy's existing ecosystem". This document is the design.

Some DSL names, header keys and CLI commands below are proposals; see Section 16 for implementation progress and verification. "Verified" means read in the repo, run in the sandbox, or checked against a registry. Everything else is a design choice or an unverified assumption, listed in section 13.

Scope: the FULL scope Mizumi asked for, not filtered into versions. Section 12 gives a work order, which is order only.

Decision from Mizumi: no integration with the rest of Pluffy for now. Each project is an exportable standalone project. The generated code has no Pluffy imports and no Pluffy runtime. (The roadmap's optional integration bullet is out of this document.)

---

## 1. What this is

A tatemono describes a terminal program. Pluffy generates a runnable, independent project in the chosen language. One family covers both CLI and TUI.

- CLI: runs, prints, exits (flags, subcommands, pipes, prompts).
- TUI: takes over the screen and reacts to keys and mouse until you quit.
- A TUI is a CLI with an interactive mode, so they share the command model, config, packaging and tests. Pluffy's own `mizumi.js` already works this way (verified): commands such as `export` and `start`, plus interactive pickers. The root `package.json` has no dependencies, and the picker is hand-written ANSI plus `readline` (`mizumi.js` lines 35, 55, 309, 330).
- `@arkzen:console` is NOT this. It declares Artisan-style commands for a backend (guideline Section 17, variants `php` and `ts`), not standalone programs.

Design rule: declarative parts are shared across languages (commands, args, flags, prompts, data, screens, keymaps, theme, config). Code bodies are written per language, the same way backend bodies work ("A YAML-only declaration is shared where supported; a code body belongs to its backend variant", catalog). TUI frameworks differ too much to share screen code: a React tree (Ink), an immediate-mode draw loop (Ratatui), an Elm-style model (Bubble Tea) and a widget class tree (Textual) are different paradigms.

---

## 2. Can a TUI do app-like and game-like things

Yes (from knowledge). Full applications exist: lazygit, k9s, btop, vim. Games are a classic terminal genre: roguelikes, text adventures, puzzle and card games, arcade games.

Real limits:
- The screen is a grid of character cells, not pixels. Images need terminal graphics protocols that only some terminals support.
- Input arrives as escape sequences. Key-release events are not universal, so fast real-time games are harder than turn-based or tick-based ones.
- Terminals differ in color depth, Unicode width handling and mouse support.

So the DSL supports both event-driven screens and a tick-loop mode for games and animations.

---

## 3. Projects it can create

Every project below can be created as plain code. The levels say how much Pluffy generates.

**CLI projects**
1. Single-purpose utility (converter, renamer, formatter)
2. Multi-command tool with subcommands
3. Scaffolder or generator (asks questions, writes files)
4. Task runner or automation
5. Data tool (CSV and JSON processors, filters)
6. API or HTTP client
7. Pipe filter (stdin to stdout)
8. Installer, setup wizard or config tool
9. Service controller (start, stop, status, watchers)
10. Shell helpers (completions, prompt, git hooks)
11. Prompt wizard (questions, selects, confirms, then exit)

**TUI projects**
12. Dashboard or monitor
13. File manager or browser
14. Editor or viewer (text, hex, markdown)
15. Data explorer (table and database browsers)
16. Dev console (git client, log viewer, test runner UI, REST client)
17. Record manager (forms and tables for notes, todos, inventory, kanban)
18. Productivity tools (calendar, timers, habit tracker)
19. Chat, mail and RSS clients
20. Learning tools (quizzes, tutorials, terminal slide decks)
21. REPL or custom shell
22. Visualizers (ASCII animations, screensavers)
23. Games (roguelikes, text adventures, puzzle, card and arcade games)
24. Hybrid: a CLI with an optional TUI mode

| Level | Projects | What the DSL does |
|---|---|---|
| Fully declared | 2, 3, 11, 17 | Commands, args, flags, prompt steps, and fields for forms and tables with local file storage are declared in YAML. Pluffy generates the whole program. |
| Scaffold plus your code | 1, 4 to 10, 12 to 16, 18 to 24 | Pluffy generates the command model, entry point, build and packaging. You write handlers and screens in the runtime's language. |
| Not promised | Media and audio players, SSH-served apps | They need native audio libraries or server setup that one export cannot guarantee. |

The record manager (17) is the Pluffy-specific idea: a standalone terminal app generated from field declarations, data in a local file, no backend.

---

## 4. Runtimes (languages and frameworks)

Runtimes follow the languages Pluffy already has. The runtime id is the language code used for backend variants in the catalog: `ts`, `py`, `rs`, `go`, `java`, `cs`, `php`.

| Lang | TUI framework | CLI parsing | Status |
|---|---|---|---|
| `ts` | Ink 8.0.0 (React renderer, node >=22, published 2026-10-03) | commander 15.1.0 (node >=22.12.0, 2026-11-07) | checked on npm |
| `py` | Textual 8.2.8 (2026-06-30) | Typer 0.29.2 (2026-11-18), Click 8.5.1 | checked on PyPI |
| `rs` | Ratatui 0.30.2 (2026-06-19) with crossterm 0.29.0 (2025-04-05) | clap 4.6.10 (2026-11-24) | checked on crates.io |
| `go` | Bubble Tea | Cobra | NOT checked (GitHub API returned nothing); from knowledge |
| `java` | per ecosystem | per ecosystem | NOT checked |
| `cs` | per ecosystem | per ecosystem | NOT checked |
| `php` | per ecosystem | per ecosystem | NOT checked |

Choices and exclusions:
- `ts` uses Ink because it renders React, which keeps the TSX bodies Pluffy already uses. This matches how Lynx is a separate renderer using TSX in the catalog.
- OpenTUI (`@opentui/core` 0.9.9, published 2026-11-23) is excluded for now: pre-1.0 and requires node >=26.4.0. The repo is active (pushed 2026-11-25, about 13.9k stars).
- `blessed` is excluded: last published 2015-09-03.
- Pin pre-1.0 and fast-moving packages.
- Java, C# and PHP get CLI parsing by default. Their TUI frameworks are not checked, so TUI for those languages is declared in scope but marked unverified until a framework is chosen and tested.

Single-binary output: Go and Rust produce native binaries (from knowledge). TypeScript can bundle to one executable through Node's single executable support or Bun's compile (from knowledge, untested). Python needs a bundler (untested).

---

## 5. Verified findings (repo)

| # | Finding | How verified |
|---|---|---|
| 1 | Unknown DSL families fail in the web parser. Game tatemonos fail `parseTatemono` today and `validateDslTags` writes an error JSON for the UI overlay. The watcher builds every folder with `@arkzen:meta`, logs the failure and moves on. A new `term` family hits the same problem unless the parser knows it. | Ran the real `parser.ts` under tsx (earlier session) |
| 2 | `validatePages` has a precedent exemption for tatemonos with no pages (`content.includes('/* @arkzen:file:')`). `free-demo` and `hello-native` parse OK. | Read and ran |
| 3 | The tag regex only recognises prefixes `web`, `native`, `desktop`. Other families need `:end` unless listed in `YAML_ONLY_TAGS`. | Read `parser.ts` |
| 4 | Catalog patterns for per-language code: `endpoint:<backend>:name`, `handler:<backend>:name`, `policy:<backend>:method`, with codes `php ts py java cs go rs`. Frames are code in the target's own language (`desktop:frame:electron` JS, `desktop:frame:tauri` Rust). | Read `PLUFF_DSL_CATALOG.md` |
| 5 | Existing identity and export blocks per target: `godot:project`, `unity:project`, `unreal:project`, `godot:export`, `unreal:export`; assets: `godot:assets`, `unity:assets`. | Read catalog |
| 6 | `export.js` has per-target early branches (Unreal precedent). `mizumi.js export <tat> <stack>` is the entry point. `mizumi publish` only pushes an exported `projects/` folder to GitHub. `start.js` launches long-running processes, not terminal programs. | Read |
| 7 | `engine/game/common/` helpers borrow `js-yaml` from `engine/frontend/nextjs/package.json` through `createRequire`. This breaks when `mizumi deps prune` removes Next's `node_modules`, and would break an exported standalone project. | Read `common/index.js`, `mizumi.js` |
| 8 | `shared-sync.ts` copies `engine-core` files plus `hooks`, `lib`, `stores` into every stack's `arkzen/core/`. Parser, validator and type changes must be synced to every stack. | Read `shared-sync.ts`, guideline 28B |
| 9 | Toolchains in the author's sandbox: node v22.23.5, python3. Not present: cargo, go, java, dotnet, php. Reachable registries: npm, PyPI, crates.io. | `which`, network config |

At the time this plan was written, nothing for the phase had been built or run. The later implementation and validation history is recorded in Section 16; the framework versions in Section 4 were originally checked from registry metadata.

---

## 6. Architecture

### 6.1 Where things live

```
engine/terminal/
  common/            command model, prompt model, data model, theme, keymap, verify harness, completions, man pages
  ts/                Ink + commander
  py/                Textual + Typer
  rs/                Ratatui + clap
  go/                Bubble Tea + Cobra
  java/  cs/  php/   per ecosystem
  package.json       OWN tool dependencies (js-yaml, archive helpers)
engine/shared/arkzen/engine-core/    parser.ts, validator.ts: term parsing and validation
projects/terminal/<tat>/<lang>/      export output (gitignored)
tatemonos/<tat>/core.tsx             source of truth
tatemonos/<tat>/assets/              levels, templates, art, wordlists
```

Why `engine/terminal/` at the root of `engine/`: switchable stacks sit inside a category folder (`frontend/`, `backend/`). Standalone target families get their own top-level folder, next to `engine/game/` and `engine/package/`.

### 6.2 Rules

1. The exported project has no Pluffy imports and no Pluffy runtime. It builds with the language's own toolchain.
2. Tools use their own `engine/terminal/package.json`. Never borrow from a stack (finding 7).
3. Runtime is chosen per tatemono (`runtimes:` in `term:project`), not globally. No `arkzen.json` key.
4. A tatemono may target several runtimes. Declarative blocks feed all of them. Code blocks are per language, so a runtime listed without its code blocks gets generated defaults where the project is fully declared, and a validation error where code is required.
5. Every program is non-interactive safe: when stdin or stdout is not a terminal, a TUI falls back to the CLI path or prints help, and prompts accept their answers as flags (from knowledge of terminal conventions; generated by the engine).
6. Output honours `NO_COLOR`, and supports `--json` where a command declares `output: json`.

### 6.3 Data flow

1. Watcher or export reads `core.tsx`.
2. `parseTatemono` parses `term:*` blocks into `parsed.term` (new field, same idea as `errorHandlers`).
3. For each runtime in `runtimes:`, the matching generator writes the project folder.
4. It builds with the language toolchain.
5. The verify runner runs the program (section 10).
6. Packaging writes the requested distribution formats.

### 6.4 Commands

- `node mizumi.js export <tat> terminal [--lang=<code>]` writes `projects/terminal/<tat>/<lang>/`, builds and verifies.
- `node mizumi.js deps install terminal` installs `engine/terminal/package.json`.
- `node mizumi.js new <name> --template=cli|tui|records|game` scaffolds a terminal tatemono.
- `node start.js --only=terminal` runs a rebuild watcher for a dev loop (TUI programs need a real terminal, so the watcher rebuilds and the user launches the program).

---

## 7. DSL reference

### 7.1 Patterns taken from the existing catalog

| Existing pattern | Reused as |
|---|---|
| `godot:project`, `unity:project`, `unreal:project` | `term:project` |
| `godot:export`, `unreal:export` | `term:export` |
| `godot:assets`, `unity:assets` | `term:assets` |
| `handler:<backend>:name`, `endpoint:<backend>:name` (codes `php ts py java cs go rs`) | `term:handler:<lang>:<name>`, `term:view:<lang>:<name>`, `term:script:<lang>:<name>`, `term:test:<lang>:<name>` |
| `web:script:name` (named helper module) | `term:script:<lang>:<name>` |
| `web:style`, `native:config`, `web:config` | `term:theme`, `term:config` |
| `database[:identifier]`, `jobs[:backend]:identifier` (optional identifier) | `term:*:<name>` identifiers |
| `desktop:frame:*` (per-target code in the target's language) | per-language view blocks |
| `@arkzen:file:id` | reused unchanged for any extra file |

Naming: one new family prefix, `term`, covering both CLI and TUI. It does not clash with `@arkzen:console`.

### 7.2 Shapes (existing, guideline Section 3D)

- Shape A: YAML only. Opening line has no `*/`, closed by a bare `*/`. No `:end`.
- Shape B: YAML header in the opening comment, `*/`, body, then `:end */`.
- Shape C: code block with `*/` on the same opening line, body, `:end */`.

Code blocks use Shape B when they need a header and Shape C when they do not. `:end */` is always required. Parser work: the same multi-line opener exemption that layout tags have.

### 7.3 Seventeen new markers

**YAML only (Shape A), 12**

| # | Marker | Repeat | Purpose |
|---|---|---|---|
| 1 | `@arkzen:term:project` | once | Identity, mode, runtimes, terminal behavior |
| 2 | `@arkzen:term:runtime:<lang>` | per language | Framework and build settings for one language |
| 3 | `@arkzen:term:config` | once | Config file, env vars, defaults |
| 4 | `@arkzen:term:theme` | once | Colors, styles, borders, fallbacks |
| 5 | `@arkzen:term:keymap[:name]` | per scope | Key and mouse bindings |
| 6 | `@arkzen:term:command:<name>` | per command | CLI command: args, flags, output, examples |
| 7 | `@arkzen:term:prompt:<name>` | per wizard | Interactive question flow |
| 8 | `@arkzen:term:screen:<name>` | per screen | Declared TUI screen: layout and widgets |
| 9 | `@arkzen:term:data:<name>` | per collection | Records with fields and local storage |
| 10 | `@arkzen:term:loop:<name>` | per loop | Tick loop for games and animations |
| 11 | `@arkzen:term:assets` | once | Bundled files and templates |
| 12 | `@arkzen:term:export` | once | Platforms, formats, completions, man page |

**Code (Shape B or C), 5**

| # | Marker | Repeat | Purpose |
|---|---|---|---|
| 13 | `@arkzen:term:handler:<lang>:<name>` | per command | Command handler code |
| 14 | `@arkzen:term:view:<lang>:<name>` | per view | Custom screen, widget or loop code |
| 15 | `@arkzen:term:script:<lang>:<name>` | per module | Shared helper module |
| 16 | `@arkzen:term:test:<lang>:<name>` | per file | Test code |
| 17 | `@arkzen:term:readme` | once | README markdown body |

`<lang>` is one of `ts`, `py`, `rs`, `go`, `java`, `cs`, `php`.
Command names may be dotted for subcommands, for example `db.migrate` for `tool db migrate`.

### 7.4 Header keys per block (proposed)

**`term:project`**
- `name`, `binary` (executable name, lowercase, no spaces), `version` (default `meta.version`), `description` (default `meta.description`), `author`, `license` (SPDX id), `homepage`
- `mode`: `cli` | `tui` | `hybrid`
- `runtimes[]`: language codes to generate
- `default_command` (command run when no subcommand is given, hybrid uses it to choose TUI)
- Terminal behavior: `alt_screen` (bool), `mouse` (bool), `min_size` (`{ width, height }`), `color` (`auto|16|256|truecolor|none`), `unicode` (`auto|ascii`), `title`
- `tui_flag`: flag name that starts TUI mode in a hybrid program (default `--tui`)

**`term:runtime:<lang>`**
- `framework`: `ink`, `commander`, `textual`, `typer`, `click`, `ratatui`, `clap`, `bubbletea`, `cobra`, and others per language
- `tui` (bool): use the TUI framework or CLI parsing only
- `dependencies`, `dev_dependencies`: in the language's own naming
- `min_version` (node, python, rustc, go, java, dotnet, php)
- `bundle`: `none` | `single_binary` | `zipapp` (per language support)
- `edition`, `features`, `module_path`, `package_name` for languages that need them

**`term:config`**
- `file` (name), `format` (`toml` | `json` | `yaml`), `location` (`xdg` | `home` | `cwd`), `env_prefix`
- `defaults` (object), `schema` (field types)
- `flags_override` (bool): flags override file and env, in that order of precedence

**`term:theme`**
- `palette`: named colors as hex or ANSI names
- `roles`: `primary`, `secondary`, `muted`, `success`, `warning`, `error`, `border`, `focus`, `selection`, each pointing at a palette color, optional bold, dim, underline
- `border`: `rounded` | `single` | `double` | `ascii`
- `fallback`: map to 16 colors for terminals without truecolor

**`term:keymap[:name]`**
- `scope` (screen name or `global`)
- `actions`: map of action id to key list, for example `quit: [q, ctrl+c]`
- `vim` (bool): add hjkl style navigation
- `mouse`: `click`, `scroll`, `drag` toggles
- `help` (bool): generate a help overlay from the actions

**`term:command:<name>`**
- `description`, `aliases[]`, `hidden`, `deprecated`
- `args[]`: `name`, `type` (`string|int|float|bool|path|choice`), `required`, `variadic`, `choices`, `default`, `description`
- `flags[]`: `name`, `short`, `type`, `default`, `env`, `required`, `repeatable`, `choices`, `description`
- `stdin` (bool): reads piped input; `output`: `text` | `json` | `table` | `lines`
- `prompt`: name of a `term:prompt` run before the handler when args are missing
- `exit_codes`: map of code to meaning
- `examples[]`: `cmd`, `expect_exit`, `expect_stdout` (substring or regex), `expect_stderr`. These double as generated smoke tests.
- `builtin`: `help` | `version` | `completion` | `none`. A command with `builtin` needs no handler block.

**`term:prompt:<name>`**
- `steps[]`: `id`, `type` (`text|password|number|confirm|select|multiselect|path|autocomplete|editor`), `message`, `default`, `choices`, `required`, `validate` (regex, min, max, length), `when` (condition on earlier step ids)
- `result`: name the answers object is passed under
- `fallback`: how each step is supplied when not interactive (flags or env)

**`term:screen:<name>`**
- `title`, `layout`: `rows` | `columns` | `grid` | `split` | `stack` | `tabs`, `size` weights
- `panes[]`: `widget`, `data` (a `term:data` name or a state key), `columns`, `bind`, `focus` order, `keymap` scope, `refresh` (seconds)
- Widget kinds in the DSL: `table`, `list`, `text`, `input`, `form`, `tabs`, `progress`, `gauge`, `log`, `tree`, `markdown`, `modal`, `status`
- `on_start`, `on_key` hooks name a `term:view` or handler for custom behavior
- Mapping of each widget to each framework is the largest open design item (section 13).

**`term:data:<name>`**
- `storage`: `json` | `jsonl` | `sqlite`, `file`, `location`
- `fields[]`: `name`, `type` (`string|text|int|float|bool|date|choice|tags`), `required`, `default`, `choices`, `searchable`, `sortable`, `display` (label, width, format), `validate`
- `id`: `auto` | field name; `sort` default; `soft_delete` (bool)
- `seed[]`: initial records
- Generates load, save, search, sort and validation for the runtime. `sqlite` needs a library per runtime and is unverified.

**`term:loop:<name>`**
- `tick_rate` (updates per second), `render`: `full` | `diff`, `size` (`{ width, height }`), `input`: `events` | `poll`
- `seed`: number or `random`; `pause_key`; `save_file`; `fixed_timestep` (bool)
- Logic comes from a `term:view` block with `kind: loop`.

**`term:assets`**
- `include[]` (globs under `tatemonos/<name>/assets/`), `embed` (bool: compile into the binary or ship beside it), `dest`
- `templates[]`: `source`, `target`, `variables[]` for scaffolder programs (placeholders written as `{{name}}`)

**`term:export`**
- `platforms[]`: `linux-x64`, `linux-arm64`, `macos-x64`, `macos-arm64`, `windows-x64`
- `formats[]`: `source`, `single_binary`, `archive` (tar.gz or zip), `npm_bin`, `pip`, `cargo_install`, `go_install`
- `completions[]`: `bash`, `zsh`, `fish`, `powershell`; `man_page` (bool); `embed_version` (bool)
- Cross-compilation is runtime dependent (Go and Rust natively, from knowledge; others need the target OS).

**`term:handler:<lang>:<name>`**
- Header optional: `command` (defaults to `<name>`), `async` (bool)
- Body is code in that language. It receives parsed `args`, `flags` and helpers for output, logging and exit (the helper object is generated per runtime, proposed as `ctx` with `out`, `err`, `exit`).

**`term:view:<lang>:<name>`**
- Header: `kind`: `screen` | `widget` | `loop`, `screen` (screen name to attach to)
- `loop` contract (proposed, per runtime): `init()`, `update(state, input, dt)`, `draw(state, frame)`
- Body is a TSX component for `ts` (Ink), a Rust render function for `rs` (Ratatui), a Model, Update, View triple for `go` (Bubble Tea), and a Widget or Screen class for `py` (Textual).

**`term:script:<lang>:<name>`** shared helper module, importable by handlers and views.

**`term:test:<lang>:<name>`** test file; the generator wires the language's test runner and runs it during verify.

**`term:readme`** body is markdown. If omitted, a README is generated from `description`, commands and install steps.

### 7.5 Existing DSL reused unchanged

- `@arkzen:meta` (name, version, description). A terminal tatemono is detected by `term:*` blocks.
- `@arkzen:file:id` for extra files. Optional new `{terminal}` path prefix starting inside the exported project (same idea as `{frontend}` and `{backend}`).
- The `assets/` folder convention.

### 7.6 Which blocks each project level uses

| Block | Fully declared CLI | Fully declared TUI | Scaffold plus code |
|---|---|---|---|
| project, runtime, export | R | R | R |
| command | R | O (for a hybrid CLI side) | R for CLI parts |
| prompt | O | O | O |
| screen, data, keymap | X | R | O |
| theme, config | O | O | O |
| handler | X (builtin or generated) | X | R per command |
| view | X | X | R for custom screens, widgets, loops |
| loop | X | X | R for games and animations |
| assets | O (scaffolder templates) | O | O |
| script, test, readme | O | O | O |

R = required, O = optional, X = not used.

### 7.7 Validator rules (proposed)

- Command names are unique; dotted subcommand paths resolve to a parent; flag names and short flags are unique per command.
- Types and `choices` agree; `required` args do not follow optional ones.
- Every non-`builtin` command has a handler block for each listed runtime unless the project is fully declared.
- Handler, view, script and test `<lang>` must appear in `runtimes`.
- Screens reference existing `term:data`, `term:keymap` scopes and `term:view` names; widget kinds are in the allowed set.
- A `term:loop` has a matching `term:view kind: loop` for every runtime that uses it.
- `term:data` field names and types are valid; `sqlite` storage warns when the runtime library is not chosen.
- `binary` is lowercase with no spaces; `version` is semver; `license` is a valid SPDX id.
- Theme colors are valid hex or ANSI names; `border` values are valid.
- `export.platforms` are valid for the runtime; warn when cross-compiling is not supported for it.
- Warn when a runtime's toolchain is not installed: that runtime will build only where possible and verify as UNVERIFIED.
- Reject any generated-code path that would import from Pluffy (rule 1).

---

## 8. Examples (illustrative, not compiled)

### 8.1 Multi-command CLI with a TypeScript handler

```tsx
/* @arkzen:meta
name: todo-cli
version: 1.0.0
description: Command line todo list
auth: false
*/

/* @arkzen:term:project
name: todo
binary: todo
mode: cli
runtimes: [ts]
license: MIT
*/

/* @arkzen:term:runtime:ts
framework: commander
*/

/* @arkzen:term:command:add
description: Add a todo item
args:
  - name: title
    type: string
    required: true
flags:
  - name: priority
    short: p
    type: choice
    choices: [low, normal, high]
    default: normal
examples:
  - cmd: add "buy milk"
    expect_exit: 0
*/

/* @arkzen:term:handler:ts:add */
export default async function add({ args, flags, out }) {
  out.line(`added: ${args.title} (${flags.priority})`)
}
/* @arkzen:term:handler:ts:add:end */
```

### 8.2 Prompt-only scaffolder

```tsx
/* @arkzen:term:project
name: create-site
binary: create-site
mode: cli
runtimes: [ts]
*/

/* @arkzen:term:prompt:site
steps:
  - id: name
    type: text
    message: Project name
    required: true
  - id: style
    type: select
    message: Pick a style
    choices: [plain, dark]
*/

/* @arkzen:term:command:create
description: Create a new site
prompt: site
*/

/* @arkzen:term:assets
templates:
  - source: templates/index.html
    target: "{{name}}/index.html"
    variables: [name, style]
*/
```

### 8.3 Fully declared record manager (TUI)

```tsx
/* @arkzen:term:project
name: shelf
binary: shelf
mode: tui
runtimes: [ts, rs]
mouse: true
*/

/* @arkzen:term:data:books
storage: json
file: books.json
fields:
  - name: title
    type: string
    required: true
    searchable: true
  - name: author
    type: string
  - name: read
    type: bool
    default: false
*/

/* @arkzen:term:screen:main
layout: split
panes:
  - widget: table
    data: books
    columns: [title, author, read]
    keymap: main
  - widget: form
    data: books
*/

/* @arkzen:term:keymap:main
actions:
  new: [n]
  edit: [e, enter]
  delete: [d]
  search: ["/"]
  quit: [q, ctrl+c]
*/
```

### 8.4 Game loop

```tsx
/* @arkzen:term:loop:snake
tick_rate: 12
size:
  width: 40
  height: 20
input: events
seed: random
*/

/* @arkzen:term:view:ts:snake
kind: loop
*/
export function init() {
  return { snake: [{ x: 5, y: 5 }], dir: 'right' }
}
export function update(state, input, dt) {
  return state
}
export function draw(state, frame) {}
/* @arkzen:term:view:ts:snake:end */
```

---

## 9. Engine work list

**Parser and validation (engine-core, then sync to every stack)**
- `parser.ts`: add `term` to the tag-prefix regex; register YAML-only tags (`project`, `runtime`, `config`, `theme`, `keymap`, `command`, `prompt`, `screen`, `data`, `loop`, `assets`, `export`) and code tags (`handler`, `view`, `script`, `test`, `readme`); multi-line opener exemption for Shape B; `parsed.term`; `validatePages` exemption when `term:*` blocks exist.
- `validator.ts`: the rules in 7.7.
- Each stack's `arkzen/types/index.ts`: `ArkzenTerm*` types (the parser imports `../types`).
- Check that the web watcher no longer logs errors for terminal tatemonos (finding 1).
- Do this in the same pass as the `ext` and `pkg` families. It is the same change.

**New engine folder**
- `engine/terminal/common/`: command model, prompt model, data model (load, save, search, sort, validate), theme and keymap resolution, completion and man page generators, verify harness.
- One folder per language (section 6.1), each with a generator and `node --test` tests in the style of `engine/game/unreal/generator.test.js`.
- `engine/terminal/package.json` for tool dependencies, installed by `deps install terminal`.
- Reuse the helper ideas from `engine/game/common/` (YAML reading, validators, asset lookup, staged replace) without importing from a stack's `node_modules`.

**Generators**
- Command model to each language's argument parser (commander, Typer, clap, Cobra, and so on).
- Prompt model to each language's prompt library or a generated plain-readline prompt.
- Declared screens to each framework's widgets (the widget mapping table is a design deliverable, section 13).
- Data model to a storage module per language.
- Loop model to a tick loop per runtime.

**CLI and export**
- `export.js`: `terminal` branch. `mizumi.js`: export wiring, menu, `deps install terminal`, `new --template`. Check how `cmdPublish` and `publishProject` treat the nested `projects/terminal/` folder (games share `projects/<engine>/`).
- `start.js`: `--only=terminal` rebuild watcher.
- `scaffold.js`: `BLOCKS` entries, `SHAPE_A_TAGS`, family parsing for `term`, templates `cli`, `tui`, `records`, `game`, cross-checks.
- `file-writer.ts`: optional `{terminal}` prefix.
- `gui/renderer/menu.js`: entries (game entries exist there).

**Editor tooling and docs**
- `vscode-extension/extension.js` (tag regex around line 342), `lib/snippets.js`, `lib/scaffold.mjs`, `syntaxes/tatemono.tmLanguage.json`.
- `PLUFF_GUIDELINES_v14.md` new Part, quick lookup table and Section 3 order list; `PLUFF_DSL_CATALOG.md`, `README.md`, `PLUFFY_RUN_GUIDE.md`, `FUTURE_PLANS.md` status.
- `scan.js`, `tatemono-index.js`, `descriptions.json`: AI training data and index need terminal examples once the DSL is stable.

---

## 10. Verification policy

- Every export builds with the language toolchain, then runs.
- CLI: run `--help` and `--version`, run each command's `examples` and check exit code and output, run generated and user tests.
- TUI: run the program inside a pseudo-terminal of the declared size, wait for the first frame, send a quit key, and check that it exits cleanly with no crash. Optional screen text snapshots. Python's standard library has a `pty` module that can drive this on Linux and macOS (from knowledge); Windows pseudo-terminal support is unverified.
- Non-interactive check: run with stdin and stdout not attached to a terminal and confirm the fallback path works.
- If a toolchain is missing, the export still writes the project where it can, marks it UNVERIFIED in the report, and never claims it passed.
- Verify the exported project builds and runs with no Pluffy files present.

---

## 11. Out of scope

- Media and audio players, SSH-served apps: not promised (they need native libraries or server setup a single export cannot guarantee).
- Image display through terminal graphics protocols: terminal dependent, not modeled in the DSL beyond referencing a file.
- Integration with the rest of Pluffy (backends, SDK packages, auth): deliberately excluded by Mizumi's decision. The roadmap's optional integration bullet is not part of this plan.
- Languages Pluffy does not have.

Distribution note: the exported project can be published by hand with the ecosystem's own tools, or later through the package system's `kind: cli`. The package plan (`PLUFFY_PACKAGE_PLAN.md`) listed the CLI boundary as an open item. Resolution: terminal programs are authored with `term:*` and distributed through `term:export formats`. The package system may publish the same output later, but there is no dependency in either direction.

---

## 12. Work order (order only, everything above is in scope)

1. Register the `term` family in the parser, validator, types, scaffold and VS Code, together with `ext` and `pkg`. Done when a terminal tatemono parses with zero web-watcher errors and existing tatemonos parse exactly as before.
2. `engine/terminal/common/` plus the `ts` CLI generator (commander), with build, `--help`, examples and tests verified. This runtime can be tested in the author's sandbox (node 22 present).
3. Prompts and declared TUI screens on `ts` with Ink, verified in a pseudo-terminal. Needs node 22 or newer (Ink 8 and commander 15 both require it).
4. `term:data` record manager, `term:loop`, themes, keymaps, config.
5. `py` runtime (Typer and Textual; python3 is present in the sandbox), then `rs`, `go`, and the other languages one at a time, each only after its toolchain is available to run the verify step.
6. Export formats: single binaries, archives, completions, man pages, platform matrix.
7. Tooling and docs: scaffold templates, menus, VS Code, guideline Part, catalog, README, run guide, `FUTURE_PLANS.md`, AI training data.

---

## 13. Risks and unverified items

- Nothing has been built or run for this phase. Framework versions come from registry metadata only.
- The widget mapping from the DSL widget set (`table`, `list`, `form`, `tabs`, `gauge`, `log`, `tree`, `markdown`, `modal`, and so on) to each framework is the largest open design item. Ink may need community components for tables or forms (not checked), Ratatui and Textual have built-in widgets (from knowledge), and Bubble Tea relies on a companion widget library (from knowledge).
- Bubble Tea, Cobra and all Java, C# and PHP framework choices are not checked.
- Ink 8 requires node 22 or newer, commander 15 requires 22.12 or newer, OpenTUI requires 26.4 or newer. Check against what `setup.js` and `PLUFFY_RUN_GUIDE.md` require today.
- Ink, Ratatui, Textual, Typer and clap versions move fast. Pin them.
- Single binary bundling for `ts` and `py` is untested.
- Pseudo-terminal verification is unverified on Windows.
- Key-release input, Unicode width and color depth differ across terminals, which affects games.
- `sqlite` storage in `term:data` needs a library per runtime and is unverified.
- Cross-compilation from one machine is runtime dependent and untested.
- `mizumi publish` and `projects/terminal/` nesting is unchecked.
- The `ctx` helper object, the loop contract and all header keys are proposals.

---

## 14. What the planning session did and did not read

Read fully: `FUTURE_PLANS.md`, `PLUFF_DSL_CATALOG.md` (149 lines). Read in the earlier sessions: `README.md`, `PLUFF_GUIDELINES_v14.md` Sections 1, 1B, 1C, 1D, 1G, 3, 3D, 4, 19C, 26B, 28B, 30, `parser.ts` tag validation, `validatePages` and `parseTatemono`, `shared-sync.ts`, `start.js` (header and spawn sections), the `mizumi.js` command list and `cmdPublish`, `engine/game/common/index.js`.
Read this session: the `mizumi.js` picker (lines 35 to 58, 309 to 334), the root `package.json`, the guideline's `@arkzen:console` section headings, `chat.js` header.
Checked on registries: ink, `@opentui/core`, `@opentui/react`, blessed, commander (npm); textual, typer, click (PyPI); ratatui, clap, crossterm (crates.io); GitHub activity for OpenTUI.
NOT read: guideline Section 17 body, Sections 2C to 2F, 1E, 1F and the game appendices, the backend generators, the Tauri Rust code, `export.js` beyond the earlier game and desktop sections.
NOT checked: Bubble Tea, Cobra, and every Java, C# and PHP terminal framework.

---

## 15. Start here in the next session

Paste this into the new Claude session along with the repo URL:

> Read `PLUFFY_TERMINAL_PLAN.md`, `PLUFFY_PACKAGE_PLAN.md` and `PLUFFY_EXTENSION_PLAN.md`, then read `engine/shared/arkzen/engine-core/parser.ts` (`validateDslTags`, `validatePages`, `parseTatemono`) and `shared-sync.ts`. Do step 1 only: register the `ext`, `pkg` and `term` families so tatemonos containing them parse with zero errors in the web watcher and existing tatemonos are unchanged. Show complete files, not diffs.

Constraints Mizumi has stated for this work: direct and decisive answers instead of option lists, complete file outputs instead of snippets or diffs, no unsolicited feature suggestions, read the actual source files before suggesting fixes, no em dashes. Mizumi wants the full scope listed, not split into versions, and wants terminal projects standalone with no Pluffy integration for now.

---

## 16. Progress log

### Step 1 (done): register the `term` family

Built on commit `5dc818c0b`, after the package session registered `pkg` (parser `v18.0`). The parser header note for `term` is `v19.0`.

Changed:
- `engine/shared/arkzen/engine-core/parser.ts`: new `parseTerm()`, `term` added to the tag lists, `ParsedTatemono.term`, page requirement waived for term tatemonos.
- `engine/shared/arkzen/engine-core/validator.ts`: new `validateTerm()` with every rule in section 7.7, wired into `validateTatemono`. Adds `child_process` for the toolchain check.
- `arkzen/types/index.ts` in the 8 frontend stacks: `ArkzenTerm` and friends, `term?` on `ParsedTatemono`. Types are not synced by `shared-sync`, so these are the only files under `engine/frontend` that changed. The per-stack `parser.ts` and `validator.ts` copies are regenerated by `shared-sync`.
- `scaffold.js`: 17 `term:*` blocks, templates `cli`, `tui`, `records`, `game`, dotted command names, tag parsing and lint for term. The tag scanner now ends a `term:` header at a `*/` that starts its own line, the same rule `ext:` uses, because globs such as `**/*.txt` contain `*/`. `vscode-extension/lib/scaffold.mjs` regenerated, `extension.js` has a two line change.
- New: `engine/terminal/` (own `package.json`, `scripts/sync-shared.mjs`, 127 tests), four fixtures `tatemonos/term-todo-cli`, `term-create-site`, `term-shelf`, `term-snake`.

Decisions made while building (header keys the plan left open):
- `term:keymap` scope defaults to the block name, or `global` for an unnamed keymap.
- `term:prompt` `when` is a mapping of an earlier step id to the value it must have. `fallback` is a mapping of step id to `{ flag, env }`.
- `term:screen` `size` is a list of positive weights, one per pane. Pane `focus` is a positive integer order, unique per screen.
- `term:view` with `kind: widget` needs `screen:`. `kind: screen` may name one. `kind: loop` uses the view name as the `term:loop` name.
- A command needs no handler when it has a `builtin`, or when it has a `prompt` and the project declares `assets.templates`. Every other command needs a handler for each listed runtime.
- A tui project needs at least one screen, a `kind: screen` view or a loop. A hybrid project also needs a command.
- A pure `cli` project cannot use a TUI framework, and a pure `tui` project cannot use a CLI-only framework.
- Unknown header keys are warnings, not errors.
- An SPDX id outside a built-in list of common ids is a warning.

Verified against the latest repo: all 68 tatemonos in `tatemonos/` parse to byte-identical results and get identical validator output, and the 13 that failed before still fail the same way. `mizumi check` output is unchanged for existing tatemonos. The 127 tests pass. `parser.ts` and `validator.ts` type-check clean in nextjs, react-vite, expo and react-native. `astro`, `lynx`, `react-inertia` and `tanstack-start` already had type errors before this step (same counts), none involve term. The four templates generate valid tatemonos.

Not verified: no web watcher or builder was run against a term tatemono (they treat it as a page-less tatemono, the same path `ext-tab-notes` takes). Not run on Windows. No generator exists yet.

Next: step 2, `engine/terminal/common` (the `ctx` helper contract, config and data handling, the pseudo-terminal test harness) and the `ts` commander generator.

### Step 2 (done): command line programs in TypeScript

Built on commit `ab1bcc49e`. Nothing outside `engine/terminal/` and the fixture changed, so the shared parser, validator, scaffold and stacks are untouched.

New:
- `engine/terminal/cli.js` with `build`, `verify`, `check`, `deps`.
- `engine/terminal/common/`: `read.js` (loads the real parser and validator through tsx), `model.js` (command tree, defaults), `run.js`, `shell.js`, `verify.js` (the CLI verification harness).
- `engine/terminal/ts/`: `generator.js`, `build.js`, `checks.js`, `templates/runtime.ts`, `templates/examples.test.ts`.
- Fixture `tatemonos/term-cli-features` (every command feature). `tatemonos/term-todo-cli` is built too.
- 50 tests: model, shell splitting, generator output, the verifier failing on broken programs, and an end to end build.

What `build` does for a `mode: cli` project with a `ts` runtime: generates the project, runs `npm install` and `tsc`, checks that the code imports only its own files, Node and declared packages, runs `--help`, `--version`, every command's `--help` and every command example, runs a non-interactive pass (no TTY, `NO_COLOR`, `TERM=dumb`, no escape codes), then runs the project's own `npm test`.

Decisions made while building:
- `ctx` is `{ command, args, flags, out, err, stdin, env, exit }`. Names are camelCase. A handler may return a number to set the exit code.
- A switch that is not given is `false`. A flag that is on by default also gets a `--no-<name>` form. A repeatable flag is an array.
- A command that declares `output` also gets `--json`. `out.data(value)` prints in the declared kind (json, table, lines, text).
- `expect_stdout` and `expect_stderr`: a value written as `/pattern/` is a regular expression (no flags), anything else is a substring. `expect_exit` defaults to 0.
- A command with `prompt` is refused (prompts are step 3). `mode: tui` and `mode: hybrid` are refused. A `builtin: completion` command is left out with a warning. `config`, `assets` and `export` are reported as declared but not generated.
- Pinned versions: commander 15.1.0, `typescript ^5.9`, `@types/node ^22`. `engines.node` is at least 22.12.0 because commander 15 needs it, and a lower `min_version` is raised with a warning.
- The generated code never mentions Pluffy, not even in a comment.

Verified: 177 tests pass (127 from step 1, 50 new), including a real `npm install` and `tsc` build of two fixtures with every verification step passing. The verifier has tests that feed it wrong programs (wrong version, wrong exit code, missing output, colors, a crash, a hang) and check it reports FAIL. `mizumi check` is clean on the new fixture.

Not verified: Windows. The npm registry was reachable here, so the offline skip path has not run. No terminal UI exists yet. `mizumi.js` and `export.js` are not wired to the terminal engine, so use `node engine/terminal/cli.js build <tatemono>` for now.

Next: step 3, prompts (`term:prompt`, scaffolders with `assets.templates`) and declared TUI screens on `ts` with Ink, plus the pseudo-terminal test harness.

### Step 3 (done, first half): prompts, scaffolders, assets and the pseudo-terminal harness

Built on commit `21d05d4d5`. Nothing outside `engine/terminal/` and two fixtures changed.

Work order change: step 3 in section 12 also lists declared TUI screens on Ink. They are NOT in this step. The declared `table` and `form` widgets read `term:data`, and screens need keymaps, both of which are step 4, so screens built now could not show anything. The Ink screens move to step 4 together with the record manager. Prompts, scaffolders, assets and the pseudo-terminal harness, which step 3 also needed, are done here.

New:
- `engine/terminal/common/pty.js` and `pty_driver.py`: run a program in a pseudo-terminal of a given size and play a script (`expect` text, `send` keys). Python standard library only. Linux and macOS.
- `engine/terminal/common/glob.js`, model fields for prompts and assets.
- `engine/terminal/ts/templates/prompts.ts`, `scaffold.ts`, `assets.ts` (copied into generated projects), and generator support for them.
- `verifyPrompts` in `common/verify.js`: three automatic checks per prompt command.
- Fixtures `tatemonos/term-cli-prompts` (every question type) and an updated `term-create-site` (examples).
- 38 more tests (88 in `engine/terminal`, 215 with step 1).

Decisions made while building:
- Prompts use `@inquirer/prompts` 8.8.1 (pinned). It needs Node 22.13 or newer, so `engines.node` is raised to `>=22.13.0` for a project with prompts (22.12.0 otherwise).
- A step's value comes from, in order: a command argument or flag with the step's name, the flag named in `fallback`, the environment variable named in `fallback`, a question in a terminal, then `default`. A required step with none of these stops with `missing value for "<id>": pass --flag or set ENV`.
- `fallback.flag` becomes a flag on the command. `--no-input` is added to every prompt command. `--force` is added to a scaffolder.
- `result` is the name the answers have on ctx (default `answers`). `Handler` takes `ctx: any`, so a handler can destructure it.
- `validate`: `regex` for strings, `min`/`max` for numbers and for the length of strings and lists, `length` for an exact length.
- A scaffolder is a command with a `prompt`, no handler, and `assets.templates`. Every template is written. Two scaffolders in one project are refused. Placeholders are `{{name}}`, replaced only for the names a template lists in `variables`. Targets are relative to the current folder, may not leave it, and never overwrite without `--force`. Binary files are copied unchanged.
- `assets.embed: true` compiles the files into `src/assets.ts` as base64. Otherwise they are copied to `assets.dest` (default `assets`) and added to `files`.
- The generator refuses an output folder that is not empty and was not made by it, or that overlaps the tatemono folder, because a rebuild deletes the old output.
- Verification runs every command in a fresh empty temp folder.
- Prompt checks: without a terminal the program names the missing input (or runs on defaults); in a terminal the first question appears and Ctrl+C exits with 130; when every question has a default, pressing Enter through all of them completes. A prompt that needs a typed answer, an editor, or a command with required arguments is reported UNVERIFIED for that check.

Verified: 215 tests pass, including real `npm install` and `tsc` builds of five projects, scripted interactive sessions through the pseudo-terminal (every question type, validation errors and fixing them, `when`, the editor, Ctrl+C mid-way, `--no-input`, an environment variable), a scaffolder writing real files, overwrite refusal and `--force`, a template trying to leave the folder, and a binary file embedded and copied byte for byte. The end to end suite ran three times in a row with the same result. The verifier has tests that feed it wrong programs.

Not verified: Windows (the pseudo-terminal harness is not supported there). `autocomplete` ignores `default` in a terminal (the search list has no default), the first match is chosen on Enter. `editor` was tested with `EDITOR=true`, not a real editor. Terminal screens do not exist yet.

Next: step 4, the Ink TUI: declared screens and widgets, `term:data` record manager, keymaps, themes, `term:loop`, `term:config`. It reuses the pseudo-terminal harness.

### Step 4 (done, first half): terminal UIs on Ink, data, themes, keymaps and config

Built on commit `97d9057dc`. Nothing outside `engine/terminal/` and the fixtures changed.

Work order change, again: step 4 in section 12 also lists `term:loop` games. They move to the next step with the remaining widgets, because games need the custom view contract and a raw render loop that the record manager does not share. This step is the record manager.

New:
- `engine/terminal/ts/templates/data.ts`, `config.ts` and `tui/*` (copied into generated projects): the store, the config loader, keys, theme, layout, the Ink app, its panes and the entry point.
- Generator support: `mode: tui` (Ink 8.0.0, React 19.3.0), definitions from the model, `ctx.data` and `ctx.config` for command line programs, config parsers (`yaml` 2.9.1, `smol-toml` 1.9.1) installed only for the format in use.
- `verifyTui` in `common/verify.js`.
- Fixtures `tatemonos/term-cli-data`, `term-tui-notes`; `term-shelf` now builds (keymap gained `sort`).
- 77 more tests (165 in `engine/terminal`, 292 with step 1).

Decisions made while building:
- Screens are an interpreter: the generated program reads `defs.ts` and draws it, instead of generating JSX per screen.
- Action ids are fixed (see the README). `quit`, `help` and the movement keys have defaults, so a keymap only needs to add keys. `select` (enter) means edit.
- A keymap's scope is its `scope` key, else its block name, else `global`. Pane keymap beats screen beats global.
- Form editing appends at the end of a field. There is no cursor inside a field yet.
- `text` widget: `bind` is a field of the selected record. A `status` widget shows the record count.
- The data folder is `<BINARY>_DATA_DIR`, else XDG, home or cwd by `location`. The config folder is `<BINARY>_CONFIG_DIR`, else the same idea.
- With no terminal a `mode: tui` program prints its first screen's tables. If it has none, it exits 1 with "needs a terminal".
- Hybrid mode, loops, custom views, sqlite and the other widgets are refused with a clear message, not generated half-way.

Bugs found by the tests and fixed in this step: records added from code had no field defaults, an update was validated as only the changed fields, the data block's declared `sort` was ignored, fields came out in the wrong order, keys arriving together were lost (state was read from a stale render), a Tab inside a pasted string was swallowed, the help overlay overflowed small terminals, and the generator could delete a source folder given as `--out` (it now refuses any folder that is not empty and not its own).

Verified: 292 tests pass. The end to end suite does real `npm install` and `tsc` builds of nine projects and drives the two UI fixtures through the pseudo-terminal (add, validation, edit, delete, search, sort, vim keys, help, focus, colors at truecolor, 16 colors and NO_COLOR, a damaged data file, two screens, ASCII mode, soft delete), and ran three times in a row with the same result. The verifier has tests that feed it broken terminal programs.

Not verified: Windows. A real terminal emulator (only the pseudo-terminal and escape codes were checked, not how a particular emulator draws them). Resizing a running program. Wide characters and right-to-left text. Mouse input does not exist.

Next: the rest of the Ink widgets and layouts, `term:loop` and `term:view`, hybrid mode, and then other languages.

### Step 4 (done, second half): games and hybrid programs

Built on commit `7ea72e9ef`. Nothing outside `engine/terminal/` and two fixtures changed.

Scope: `term:loop` games with a `term:view` of `kind: loop`, and `mode: hybrid`. Still not generated: the `input`, `tabs`, `progress`, `gauge`, `log`, `tree`, `markdown` and `modal` widgets, `grid` and `tabs` layouts, custom screens and widgets (`term:view` of `kind: screen` or `widget`, `on_start`, `on_key`), `sqlite`, mouse. They need one shared design for view state and are the next step.

New:
- `ts/templates/tui/frame.ts`, `random.ts`, `game-core.ts` (the session: no React, so it is unit tested directly) and `game.tsx` (the Ink view with the timer and keyboard), copied into generated projects.
- Generator support: the game view body is written to `src/views/<name>.ts` and imported by `defs.ts`. Hybrid programs get both the commands and the screens or game.
- `resolveColor` and `cellProps` in `theme.ts`, so a game cell can use a theme role, a palette name, an ANSI name or hex.
- `verifyTui` knows games (checked by title and first picture) and hybrid (started with its flag).
- Fixtures: `tatemonos/term-snake` is now a real game, new `tatemonos/term-hybrid-shelf`.
- 47 more tests (212 in `engine/terminal`, 339 with step 1).

Decisions made while building (the loop contract was only proposed in this plan):
- `init({ width, height, random, api })`, `update(state, input, dt, api)`, `draw(state, frame)`. `update` returns the next state, or nothing when it changed the state in place.
- `input.keys` are key names, `input.actions` are the keymap actions they are bound to (scope: the loop's name, then global). `quit` and `pause` actions are handled by the runtime. Any other action name is the game's.
- `api` has `width`, `height`, `random()`, `quit(code)`, `ticks`, `save(value)` and `load()`. `save_file` lives in the data folder. They throw without a `save_file`.
- `frame` is a grid of characters: `put`, `text`, `center`, `fill`, `box`, `clear`, `at`. One character is one cell. A style is `{ color, bold, dim, inverse, underline }`.
- `input: events` passes every key since the last update, `poll` only the latest. `fixed_timestep: true` gives `dt = 1 / tick_rate`, otherwise real time capped at a quarter second. `render: diff` turns on Ink's incremental rendering.
- `seed` as a number replays the same game, `random` picks one from the clock.
- With no terminal a game prints its first picture.
- A program has at most one game, and cannot have both a game and screens.
- Hybrid: `tui_flag` (default `--tui`) opens the UI. With no arguments the UI opens too, unless the project has a `default_command`, which runs instead. `framework` may be `ink` or `commander`.

Verified: 339 tests pass (127 step 1, 145 unit, 67 end to end). The end to end suite builds thirteen projects and ran three times in a row with the same result. It drives Snake through the pseudo-terminal (the playfield, running into the wall, restarting, pause really stopping the game, quitting with the terminal restored, a too small terminal) and plays the compiled game headlessly to the food to check growth, game over, the saved best score and loading it back. It also checks the hybrid program: the commands and the UI sharing one file, the flag, no arguments, and a default command.

Not verified: Windows. A real terminal emulator (only the escape codes were checked). Resizing a running game: the playfield is measured once at start. Wide characters in a game. Frame rate under load: updates use a timer and are not compensated for a slow terminal. With `render: diff` Ink sends only changed lines, so a test must wait for text that changes.

Next: the remaining widgets and custom screens, with a shared state model, then other languages.

### Step 6 (done for ts, not fully re-verified): completions, man pages and release files

Built on commit `868a5fbde`. Not wired into `mizumi.js`: run it with `node engine/terminal/cli.js export <tatemono>`.

New: shell completions for bash, zsh, fish and PowerShell (`common/completions.js`) and a `completion <shell>` command in the program (`builtin: completion`); a man page (`common/man.js`, `man_page: true`) with a structural linter; `export` (`ts/export.js`) making `source`, `archive` (plus a zip with a `.cmd` launcher when a windows platform is listed) and `npm_bin` files with `SHA256SUMS`, reproducible byte for byte; `embed_version: false`; `ts/options.js`, the one list of each command's options that completions, man pages and the program share.

Safety: releases are staged before installation. An empty destination or a previous release with a valid marker and matching checksums can be replaced; arbitrary non-empty directories and output paths that overlap the built project are refused.

Decisions: `single_binary` is skipped with a warning for ts. `completions` in `term:export` limits the shells, with none declared a `completion` command offers all four. A tui program gets a man page but no completions. Archives use a fixed time (`SOURCE_DATE_EPOCH` or 1970; zip uses 1980), sorted entries and no owners. `tar` 8 is used (7 and older have advisories).

The archive reports 212 of 212 unit tests and 19 of 19 export end-to-end tests passed before its last fixture change; those complete suites were not independently reproduced during this merge.

Verified locally: 112 focused completion, man-page, model, generator and release-safety tests passed; 14 Bash-dependent tests were skipped because Bash is unavailable. All 127 terminal registration tests passed. JavaScript syntax checks, `git diff --check`, and the CLI help smoke test passed.

Not verified locally: the full terminal suite, export end-to-end suite, generated-project build/export, actual shell execution (including zsh, fish and PowerShell), rendered man pages, and Windows.

### Step 7 (selective Phase 7 merge): terminal integration and starter/editor support

The Phase 7 archive is a source snapshot, not a patch. Its terminal changes were merged selectively to preserve Pluffy's existing web, SvelteKit, Tauri, Angular, DeCode and other project-specific behavior.

Merged work:
- Root CLI and standalone export routing for terminal projects, including dependency management and the opt-in `start --only=terminal` watcher.
- Pluffy Studio terminal starter cards, data-backed TUI starters, the screen/data prerequisite, and a playable TypeScript game starter.
- VS Code terminal block completions and syntax scopes, plus terminal tag recognition in the scanner and the terminal feature label in the Tatemono index.
- Reproducible release archive handling for production-only dependencies, and focused regression tests for starter generation and TUI exports.
- Terminal-specific updates to the README, run guide, DSL catalog, guidelines and this plan.

The archive's unrelated README, export, and configuration replacements were not copied. The generated training-data snapshots were also left untouched; the scanner now recognizes terminal tags, but regenerating those derived datasets needs a separate review.

Verification for this merge:
- Passed JavaScript syntax checks, terminal grammar JSON parsing, `git diff --check`, Pluffy and terminal CLI help smoke tests, `node mizumi.js check term-shelf`, the generated terminal feature index check, and an isolated `scan.js` fixture containing terminal YAML and code blocks.
- The new starter-template and no-data regression tests passed. Both new TUI archive tests passed, including production dependency filtering, export verification, and byte-for-byte reproducibility.
- The full `npm test` run was not green: the Node test portion reported 143 passed, 147 failed, and 22 skipped. It included generated-project `npm install` failures when registry DNS/network access failed in the sandbox; Bash-dependent and Windows pseudo-terminal checks are unavailable here. Treat the full suite as environment-blocked, not fully verified.

### Step 5 selective merge: Python CLI runtime

Merged the Python CLI implementation from `pluffy-step5-python.zip` on top of the Step 7 terminal work, without replacing newer local documentation or the Kotlin sections that were absent from the archive.

Added `engine/terminal/py/` and `tatemonos/term-py-features/`. The terminal dispatcher now supports Python generation, virtual-environment builds, import checks, verification, and tests; `engine/terminal/package.json` runs the new Python tests. The scaffold now emits a usable Python handler and identifies Click as the Python CLI framework.

The Python target supports command-line programs only, requires Python 3.10+, and does not yet support prompts, assets/scaffolders, data, config, TUIs, games, or release exports. `engine/terminal/cli.js export` remains TypeScript-only.

### Step 5 (continued): the `py` runtime, prompts, data, config and scaffolders

`runtimes: [py]` with `mode: cli` now also generates interactive prompts, `term:data` stores, `term:config`, and template scaffolders (a prompt command with no handler plus `term:assets` templates).

New: `py/templates/prompts.py`, `data.py`, `config.py`, `assets.py`, `scaffold.py`; the generator writes `prompt_defs.py` and `extras.py` (which hands `ctx.data` and `ctx.config` to handlers, opened on first use). Fixtures: `term-py-prompts`, `term-py-data` and `term-py-site`, ported from `term-cli-prompts`, `term-cli-data` and `term-create-site`. `ts/options.js` no longer assumes a TypeScript handler when it decides whether a command is a scaffolder.

Decisions and findings:
- Prompts use Click and the standard library, with no prompt library: numbered lists for `select` and `multiselect`, a hidden line for `password`, `click.edit` for `editor`. This keeps the program free of extra dependencies and predictable under the pseudo-terminal checks.
- Plain `input()` (and so `click.prompt`) loses a Ctrl+C that arrives just as it starts reading: measured at about 40% when the signal is sent the instant the prompt appears, which is what the verifier does. The generated reader waits on the terminal in 100 ms slices instead (0 of 30 lost). A person cannot hit that window, but a script can.
- Found by the new end-to-end test: the password prompt wrote its label before turning echo off, so anything typed immediately was echoed. The label is now written after echo is off.
- Choice errors read "Allowed choices are a, b, c", and a `number` that is a whole number is an `int`, so examples written for the TypeScript runtime hold for both.
- `ctx.data.<name>.add/update` return a result object (`ok`, `record`, `problems`) rather than the ts `{ record } | { problems }` union.
- Config: JSON needs nothing, YAML depends on PyYAML, TOML uses `tomllib` and adds `tomli` before Python 3.11.

Verified here (Linux, Python 3.12, Click 8.5.1): 20 py generator tests, 11 new end-to-end tests (a typed interactive session, a rejected answer asked again, data and config precedence, a broken config file, the scaffolder including overwrite and path-escape refusal) and the 8 earlier py end-to-end tests pass, as do the 127 registration and 243 unit tests. `term-py-prompts` 18 checks pass, `term-py-data` 15, `term-py-site` 14, `term-py-features` 45; the unverified ones are zsh, fish and PowerShell (not installed) and steps that need a typed answer.

Not done for py: terminal UIs (Textual) and games, `sqlite`, release files (`export` builds and verifies py but writes none), Windows (the prompt reader falls back to `getpass` and `readline`, untested). Not started: `rs`, `go`, `java`, `cs`, `php`.

### Step 5 (continued): the `py` runtime, terminal UIs (Textual)

`runtimes: [py]` with `mode: tui` or `mode: hybrid` now generates a Textual terminal UI, built and verified by `node engine/terminal/cli.js build <tatemono>` like the others.

New: `py/templates/tui/` (`keys.py`, `theme.py`, `panes.py`, `app.py`, `run.py`) plus a generated `tui/defs.py`; `parse_input` in `py/templates/data.py`; `Group` in `runtime.py` knows `root_flags`, so a hybrid program's `--tui` is not mistaken for an option of the default command. `ts/generator.js` now exports `checkTui` so both runtimes apply the same rules. Fixtures: `term-py-notes` (inline, two screens, a form), `term-py-shelf` (alternate screen, theme, minimum size) and `term-py-hybrid` (commands plus the UI).

Decisions and findings:
- One Textual app, drawn from plain state like the Ink one: a mode (browse, form, search, confirm, help), a cursor and filter per pane, and every key handled in one place, so the behavior matches the TypeScript UI rather than relying on Textual widgets. Panes are `Static` widgets with Rich text and a border title; layouts use Textual's `fr` sizes.
- Textual lets the app inherit no bindings (`inherit_bindings = False`, command palette off), so Ctrl+C reaches the program's own key handling like every other key; mouse reporting is off.
- `alt_screen: false` runs Textual in inline mode, which sizes the screen to its content; the generated CSS gives the inline screen the full terminal height so the panes keep their size.
- An Escape followed at once by another key is read by Textual as Alt+key, the usual terminal rule. The end-to-end tests wait for the redraw after Escape before the next key; a person cannot hit this, a script can.
- The framework rules stay in the shared validator: `textual` for `tui`, `textual` or `click` for `hybrid`, `click` for `cli`.

Verified here (Linux, Python 3.12, Textual 8.2.8, Click 8.5.1): the three fixtures pass every check the verifier makes (including entering and leaving the alternate screen, the cursor coming back, "terminal too small" below `min_size`, and the no-terminal printout). 12 new end-to-end tests drive real sessions in a pseudo-terminal (a typed new record saved to disk, validation errors, editing in place, delete with confirm and cancel, search, help, NO_COLOR, the hybrid program) and passed five runs in a row; the 6 new generator tests, the 127 registration, 249 unit and the earlier Python end-to-end suites (8 CLI, 11 prompts, data and scaffolder) pass, and a TypeScript TUI fixture still builds. The screens were also rendered through a terminal emulator and checked by eye.

Not done for py: games (`term:loop`, `term:view`), release files (`export` builds and verifies py but writes none), mouse input, Windows. Not started: `rs`, `go`, `java`, `cs`, `php`.

### Step 5 (completed for py): release files and games

The `py` runtime now matches the `ts` runtime feature for feature, except `sqlite` (also missing from ts), mouse input and Windows testing.

Release files: `py/export.js` (with `verifyExportsPy`). `export` takes `--format=source,archive,pip`. `archive` is `<binary>-<version>-py.tar.gz`: `bin/<binary>` (a launcher that needs only `python3` 3.10+ on the PATH, `PYTHON` picks another, it refuses an older one with a message), `lib/` with the program and the exact production packages the program was built and checked with (taken from the build environment, installed with `pip --no-deps --target`, launcher scripts and caches removed), the man page and completions. A `.zip` with a `.cmd` launcher is added when a `windows-*` platform is listed. `pip` is a wheel and an sdist built with `python -m build`. `source` leaves out `.venv`, `release`, `build`, caches. The release folder logic (marker, checksums, atomic swap, refusing to overwrite a stray folder) is the ts exporter's, now shared. `cli.js export` runs every runtime the tatemono lists, each into its own `release/` folder.

Games: `py/templates/tui/frame.py`, `rng.py`, `game_core.py`, `game.py`, plus `views/<name>.py` written from the `term:view:py` block. A game is `init(api)`, `update(state, input, dt, api)` and `draw(state, frame)` like the ts one; styles are dicts. `api.api` is the api itself, so ts code that calls `init({ ..., api })` ports as `init(api)`. Fixture: `term-py-snake`, with its own pytest rules in a `term:test:py` block.

Findings:
- The seeded generator is a bit-exact port of mulberry32. Checked against JavaScript for seeds 42, 0, 4294967295 and 123456789, and the TypeScript and Python snake games print byte-identical first pictures for seed 42.
- The wheel repeats byte for byte, but Python's tar writer puts the build time into the sdist. The export repacks the same files with the shared tar writer, so the sdist repeats too (with and without SOURCE_DATE_EPOCH).
- The archive check runs the full TUI verifier against the extracted archive with only the system Python, which proves Textual and the program work from the archive's own `lib/`.
- A Textual app must not call its theme `self.theme` (it is a Textual attribute).
- A game has no `term:data`, so `data.py` is written for every terminal UI.

Verified here (Linux, Python 3.12): 127 registration, 252 unit, py end-to-end 8 (cli), 11 (prompts, data, scaffolder), 12 (UI), 8 (export), 11 (games), plus the ts export suite (20) after the shared-code change, and one tatemono listing both `ts` and `py` built and exported in a single command. Not verified: Windows, zsh, fish and PowerShell completions, a real terminal emulator.

Left for py: `sqlite` storage (also missing for ts), mouse input, custom screens and widgets. Not started: `rs`, `go`, `java`, `cs`, `php`.

### Step 5 (rs, first part): command line programs in Rust

Built on commit `368922b`, in a sandbox with Rust 1.75 (`apt install cargo`) and crates.io reachable. Not present: go, dotnet, php (java is a JRE only), so those stay unstarted.

New: `engine/terminal/rs/` (`generator.js`, `build.js`, `checks.js`, `templates/runtime.rs`, `templates/examples_test.rs`, 12 unit and 10 end to end tests), fixture `tatemonos/term-rs-features` (the same commands as `term-py-features`, with Rust handlers), `--lang=rs` in `cli.js`.

What it makes: a cargo project with a library crate and a binary, clap for parsing, nothing else at run time. Commands, subcommands, aliases, hidden and deprecated commands, positional and variadic arguments, flags (string, int, float, bool, choice, tags, repeatable, required, env, default, `--no-<name>` for a switch that defaults on), `output` kinds with `--json`, `default_command`, the `help`, `version` and `completion` built-ins, completion scripts for four shells, a man page, `term:script:rs` and `term:test:rs` blocks, and a generated `tests/examples.rs` that runs the built binary on every command example. A handler is `pub fn handler(ctx: &mut Ctx) -> Result<i32>`; see `engine/terminal/README.md`.

Refused with a reason, never silently left out: `mode: tui` and `hybrid`, games and views, prompts, `term:assets`, `term:data`, `term:config`. `export` has no release files for rs yet. `edition` and `features` on `term:runtime:rs` are not read by the model yet.

Findings:
- clap 4.6.x, and 4.5.50 and newer, depend on `clap_lex` 1.x, which is Rust edition 2024 and needs Rust 1.85. The generated `Cargo.toml` holds clap at `>=4.5.0, <4.5.50` (verified: 4.5.49 and `clap_lex` 0.7.7), so the program builds on Rust 1.74 through current. The plan's table names clap 4.6.10; that is what a fresh resolve gives and it does not build on Rust older than 1.85.
- clap's own version output is `<name> <version>`; the program prints the bare version, like the ts and py programs, from a root `-V/--version` switch it declares itself.
- clap reports a missing option as "the following required arguments were not provided"; the runtime rewrites it to `required option not specified: --env <ENV>` so the three runtimes agree on the words the examples look for. Usage errors exit 1, as in ts and py.
- A subcommand's help only shows its parent in the usage line after `Command::build()`, so the runtime builds the tree before printing help for a group.
- With clap's default features off there is no color at all, so `NO_COLOR` and `TERM=dumb` need no special handling.
- A panic in a handler is caught, printed as `error: message` and ends with exit code 1 (set `DEBUG` for the normal report).

Verified here (Linux, Rust 1.75, Python 3.12, Node 22.23): 12 rs unit tests and 10 rs end to end tests pass; building `term-rs-features` passes 44 checks (help, version, every command, every example, a non-interactive run, completion output, bash syntax, `cargo test`) with no compiler warning, and 3 unverified (zsh, fish and PowerShell are not installed). The full existing suite still passes: 127 registration, 252 unit, py end to end 50, ts end to end 89. `cargo build --release` (with `lto` and `strip`) also works: the fixture's binary is 752 KB and runs. Not verified: Windows, zsh/fish/PowerShell completion syntax, and a Rust older than 1.75.

Left for rs: scaffolders and assets, Ratatui terminal UIs and games, release files (`cargo_install`, `archive`, `single_binary`). Not started: `go`, `java`, `cs`, `php`.

### Step 5 (rs), part 2: prompts

New: `rs/templates/prompts.rs` (the questions, validation and presets; 6 unit tests inside it that run with the program's own `cargo test`), `src/prompt_defs.rs` generated per tatemono, fixture `tatemonos/term-rs-prompts` (the same questions as `term-py-prompts`), `rs/e2e-prompts.test.js` (7 tests), 4 more unit tests in `rs/generator.test.js`. The runtime gained `Ctx.answers`, `Answers`, a tri-state switch (`--ok/--no-ok` where neither means "not answered") and `Json::from(&Value)`.

Design: the questions are plain lines like the Python runtime (numbered choices, Enter for the default), not a widget library, so there is no `inquire` or `dialoguer` and nothing to keep in step with a terminal-mode crate. The answers are on `ctx.answers` whatever the prompt's `result` is called, because Rust cannot name a field at run time. Crates are added only when a prompt needs them: `ctrlc` (any prompt), `rpassword` (a password step), `regex` (a `validate.regex`, which is therefore the Rust regex dialect with no look-around).

Findings:
- A signal death is not exit code 130. Under the verifier's pseudo-terminal a plain Rust program killed by Ctrl+C reports no exit code at all, so a `ctrlc` handler prints a newline and exits 130. The same handler is used when input closes (end of file).
- `ctrlc` 3.5.x (`nix` 0.32) needs Rust 1.85, like clap. Pinned: `ctrlc >=3.4.0, <3.4.6` (3.4.5 with `nix` 0.29), which builds on 1.75. (`rpassword` turned out to be a problem of its own, see Step 5 part 4.)
- A hidden answer must have echo switched off before the label is shown. With `rpassword::read_password` alone the label is printed first and a fast typist (or the test harness) is echoed. The runtime runs `stty -echo` first on Unix, and Ctrl+C at that moment runs `stty echo` first. (Windows uses `rpassword`, see part 4.) Verified: echo is off during the prompt, the exit code is 130, and the terminal's echo flag is back on after.
- clap checks a number or choice flag before the prompt logic runs, so `--age x` says clap's `Expected a number.` and `--color purple` says `possible values: ...`; the prompt's own messages (`must be at most 120`, `does not match ...`, `missing value for "name"`) cover everything that gets past clap.
- A bug found by the warnings test: `PossibleValuesParser` was imported by every program, so a program with no choice list had an unused import. Now only written when used.

Verified here (Linux, Rust 1.75): `term-rs-prompts` builds and passes 17 checks (examples, the no-terminal message, the first question and Ctrl+C, 1 unverified because its required name has no default, same as the Python fixture); a second program whose every question has a default passes "accepting every default completes". A typed session in a pseudo-terminal exercises bad input then good input for text, hidden password, number, confirm, select (by number and by the start of a name), multiselect (with a duplicate), path, autocomplete and editor (with `EDITOR` set to a script). Unit 16, rs end to end 10 + 7, both variants of `prompts.rs` (with and without the hidden-input and regex sections) build with no compiler warning. Not verified: Windows, and a real editor other than a script.

Left for rs: scaffolders and assets, Ratatui terminal UIs and games, release files.

### Step 5 (rs), part 3: data and config

New: `rs/templates/data.rs` (records, validation, search, natural sort, a JSON and JSONL store; 7 unit tests inside it), `rs/templates/config.rs` (json built in, yaml and toml as sections; 5 to 7 unit tests inside it), generated `src/data_defs.rs` and `src/config_def.rs`, fixture `tatemonos/term-rs-data` (the `term-cli-data` task list with Rust handlers), `rs/e2e-data.test.js` (9 tests), 3 more unit tests in `rs/generator.test.js`. The runtime gained a JSON parser (`Json::parse`), `Json` accessors (`str`, `i64`, `items`, `entries`, `set`, `remove`) and `Ctx.extras`, where `ctx.data(name)` and `ctx.config()` keep what they opened. The generated example tests run every example with `<BINARY>_DATA_DIR` and `<BINARY>_CONFIG_DIR` pointing into the example's own folder, as the verifier does.

Same behavior as `ts/templates/data.ts` and `config.ts`: the same messages (`title is required`, `year must be at most 2100`, `isbn "111" is already used`, `cannot read <path>: ...`), the same precedence (defaults, file, environment, flags), the same record order (`id` first, then the declared fields), and the same refusals (`sqlite`, a `deleted` field next to `soft_delete`).

Findings:
- `serde_yaml` 0.9 and `toml` 0.8 build on Rust 1.75 only with `serde` below 1.0.220 (newer ones go through `serde_core`) and `indexmap` below 2.10 (newer ones pull in `hashbrown` 0.16, edition 2024). They are declared as direct dependencies in the generated `Cargo.toml` to hold the resolver there, with a comment. `toml` needs `preserve_order` so the settings keep the order of the file, as `smol-toml` does.
- JSON needs no crate: data files and JSON settings use a 150 line parser in `runtime.rs`, which also gives the same `Json` for both.
- `ctx.data(name)` returns `Result<&mut Store>` and `ctx.config()` returns `Result<&Json>`, so a file that cannot be read ends as `error: cannot read <path>: <why>` with exit code 1, where `ts` throws. They are traits (`CtxData`, `CtxConfig`) that the handler file imports as `use ... as _`, so the runtime stays free of them when a program has no data or settings.
- Strings sort the way `Intl.Collator` with `numeric: true` does for ASCII ("item 2" before "item 10", case ignored); accent folding is not done.
- Dates are checked against the calendar (`2026-02-30` is refused).
- A name in the settings schema can be set from the environment alone (the `loud: bool` setting in the fixture), as in `ts`.

Verified here (Linux, Rust 1.75): `term-rs-data` builds and passes 14 checks; a second program (TOML settings, JSON storage, seed, a named key, a regex rule, soft delete, sort `-year`) is exercised across runs; data written by one run is read by the next; broken files are named in the error; `XDG_DATA_HOME` and `XDG_CONFIG_HOME` are used when no override is set; both programs build with no compiler warning. Unit 271, registration 127, rs end to end 10 + 7 + 9. Not verified: Windows paths, and `display.format` (ignored with a warning, as in `ts`).

### Parity with `ts`: what `rs` still lacks

| Feature | ts | py | rs |
|---|---|---|---|
| commands, arguments, flags, built-ins, examples | yes | yes | yes |
| prompts | yes | yes | yes |
| `term:data` (json, jsonl) | yes | yes | yes |
| `term:config` (json, yaml, toml) | yes | yes | yes |
| completions and man page | yes | yes | yes |
| scaffolders and `term:assets` | yes | yes | yes |
| terminal UIs (Ink / Textual / Ratatui): `table`, `list`, `form`, `text`, `status`, keymaps, themes | yes | yes | yes |
| games (`term:loop`, `term:view` of `kind: loop`) | yes | yes | no |
| `mode: hybrid` | yes | yes | yes |
| `export` release files | yes | yes | yes (source, archive, single_binary, cargo_install) |

### Step 5 (rs), part 4: scaffolders and assets

New: `rs/templates/scaffold.rs` (renders the templates and writes them; 5 unit tests inside it), the generated `src/assets.rs`, fixtures `tatemonos/term-rs-site` (the `term-py-site` scaffolder with a Rust CLI) and `tatemonos/term-rs-assets` (nested templates, an `include` glob, a binary asset, a list answer, and a handler that uses `asset_names` and `read_asset`), `rs/e2e-scaffold.test.js` (7 tests), 4 more unit tests and a classifier test in `rs/generator.test.js`. A prompting command with no handler and `term:assets` templates gets a generated handler and a `--force` flag; the same refusals as `ts` apply (two such commands, an undeclared prompt, a `dest` outside the project, a missing template source).

Same behavior as `ts/templates/scaffold.ts`: `{{name}}` and `{{ name }}` are replaced for the listed variables only, a list answer is joined with ", ", a file with a zero byte is copied untouched, `refusing to write "<rel>": it is outside the current folder`, `already exists: a, b (use --force to overwrite)`, and `created <rel>` for each file.

Differences from `ts` and `py`, on purpose:
- The assets are always compiled into the program with `include_bytes!` (the files are copied into the project's assets folder to be included), so the `embed` setting has no effect. A program is one file and works when copied elsewhere; tested by copying the binary into an empty folder and running it.
- The path check is by the text of the path (`..` and absolute paths are refused), not by resolving symbolic links on disk.
- All targets are checked before the first file is written, so a refusal never leaves some of the files behind (tested).

Findings:
- A dependency can break an old-Rust build between two runs of the same tests. `rtoolbox` 0.0.7, which every `rpassword` 7.x asks for (as "0.0", so any 0.0.x), was published after part 2 was verified and needs Rust 1.85. It cannot be held back from `Cargo.toml`, because 0.0.x releases do not unify: a direct `rtoolbox <0.0.7` just adds a second copy while `rpassword` still gets 0.0.7. No `rpassword` 7.x release avoids it. Fix: Unix never needed `rpassword` (it hides the answer with `stty`), so `rpassword` is now a Windows-only dependency (`[target.'cfg(windows)'.dependencies]`), which cargo does not download for other targets. Cost: a password step on Windows needs Rust 1.85 or newer. Where `stty` is missing on Unix the answer is typed in the open, with a warning. The Windows path is compiled by cargo only on Windows and is not verified here.
- The build helper had classified that failure as "the registry could not be reached", because the error says "failed to download", so seven end-to-end tests skipped and reported ok. A build failure that mentions `edition2024` (or a required rustc) is now a failure with a hint; only a network error is unverified. The suites were rerun with the skipped counts read: unit 275, registration 127, rs end to end 10 + 7 + 9 + 7, skipped 0.
- Rust regular expressions match `$` only at the very end of the text, like JavaScript, so an expectation `/^\d+ bytes$/` does not match output that ends with a newline. Both the verifier and the generated example test said so.

Left for rs: Ratatui terminal UIs and games, hybrid, release files.

### Step 5 (rs), part 5: release files

New: `rs/export.js` (`exportRs`, `verifyExportsRs`), `rs/e2e-export.test.js` (4 tests), `export` in `cli.js` now covers rs. Formats: `source` (project without `target/`, with `Cargo.lock`), `archive` (`<binary>-<version>-<host triple>.tar.gz` with `bin/<binary>`, README, LICENSE, man page, completions), `single_binary` (the optimized program as one file, named with the triple), `cargo_install` (the `.crate` that `cargo package` makes). Each is listed in `SHA256SUMS`. The program is built once per export with `cargo build --release --locked`, so the `Cargo.lock` that was tested is the one released.

Checks that ran: the source archive builds in a fresh target folder and prints its version; the archive runs from a folder with spaces in its name, through a symbolic link, and has no build folder or sources; the single file runs alone and is executable; the crate installs with `cargo install --path` into an empty root and prints its version; the man page and completions are inside when declared; source and archive repeat byte for byte when packed again from the same program.

Not verified or not done: the compiler is not asked to give the same program twice, so the archive repeating is about the packing, not the build. Only the host target is built, so a Windows or macOS archive is never made here (a warning says so when `platforms` names one). Windows paths. A published crate (`cargo publish`) is never attempted.

### Step 5 (rs), part 6: terminal UIs and hybrid (Ratatui)

`mode: tui` and `mode: hybrid` now generate for `rs`, with the same screens, panes (`table`, `list`, `form`, `text`, `status`), layouts (`rows`, `columns`, `split`, `stack`), keymaps (with `vim`), themes (palette, roles, border, fallback), `min_size`, `alt_screen: false`, `refresh`, search, sort, delete confirmation and help as the Python program. The generated `src/tui/` holds `types.rs`, `keys.rs`, `theme.rs`, `panes.rs`, `app.rs` (plain state, `handle(key, text)` and `draw`), `run.rs` and a generated `defs.rs`. Cargo gets `ratatui` (`>=0.26, <0.27`, crossterm only) and `crossterm` (`>=0.27, <0.28`). With no terminal the program prints the first screen's lists as a table, as in Python. A hybrid program opens the UI with its flag (`--tui`), or with no arguments when it has no `default_command`.

Without the alternate screen the picture is drawn over the visible screen after the old content is pushed into the scrollback (Ratatui's inline viewport asks the terminal where the cursor is, and a terminal that does not answer stops the program).

The pseudo-terminal driver now turns the cursor moves of a program that redraws only what changed into spaces and line breaks, so the text a test waits for is what a person reads. The Python terminal tests still pass with it.

Fixtures: `term-rs-notes` (two screens, form, search, delete, `alt_screen: false`) and `term-rs-hybrid` (commands and UI over the same data, `min_size`, alternate screen). Checks that ran: `build` passes both (8 and 13 checks, including "the first screen appears and q quits", the alternate screen being entered, left and the cursor shown again, and "terminal too small"); `rs/e2e-tui.test.js` (11 tests: typing a record into the form, validation errors, editing, delete, search, help, `NO_COLOR`, Ctrl+C, hybrid commands and `--tui`, the generated cargo tests and no Pluffy imports) passes; the other rs suites and the common, py and ts suites pass.

Not verified: the builds used Rust 1.97, so the claim that ratatui 0.26 builds on Rust 1.74 rests on the crates' own `rust-version`, not on a run with 1.74. Colors were checked only with `NO_COLOR` and the default `TERM=xterm-256color`, not by looking at a real terminal. Resizing while running is handled by redrawing but was not driven in a test. The mouse is ignored.

Left for rs: games (`term:loop`, `term:view`); see part 7. Not started: `go`, `java`, `cs`, `php`.

### Step 5 (rs), part 7: games (Ratatui)

A `term:loop` with a `@arkzen:term:view:rs:<name>` block of `kind: loop` now generates for `rs`, in `mode: tui` and `mode: hybrid`, with the same loop block as `ts` and `py` (`tick_rate`, `render`, `size`, `input: events | poll`, `seed`, `pause_key`, `save_file`, `fixed_timestep`). The view is Rust and must define `pub struct State`, `pub fn init(api: &mut Api) -> State`, `pub fn update(state: &mut State, input: &Input, dt: f64, api: &mut Api)` and `pub fn draw(state: &State, frame: &mut Frame)`; `build` refuses a view without them. `Api` has `width`, `height`, `ticks`, `random()`, `quit(code)`, `save(&Json)` and `load() -> Option<Json>`; `Frame` has `put`, `text`, `center`, `fill`, `draw_box`, `clear`, `at`, `lines` and `runs`, drawn with `Style::NONE.color("success").bold()`. `Api::new(width, height, seed, save_file)` makes an api for unit tests.

The generated `src/tui/` for a game holds `types.rs`, `keys.rs`, `theme.rs`, `frame.rs`, `rng.rs` (mulberry32, the same numbers as the TypeScript and Python generators), `game_core.rs` (no terminal in it), `game.rs` (the Ratatui renderer and timer), `defs.rs` and `run.rs`. The view is kept verbatim in `src/views/`. A game program has no `data.rs` unless the tatemono declares data.

Fixture: `term-rs-snake`. Checks that ran: `build` passes it (9 checks, including "without a terminal it prints the first picture" and the alternate screen being entered and left); `rs/e2e-game.test.js` (9 tests: the verifier, the first picture with seed 42 matching the TypeScript and Python ones, pausing and quitting, hitting the wall then restarting, the random numbers against the JavaScript ones, `api.quit(3)` giving exit code 3, a panic leaving the alternate screen, a terminal that is too small, and a view missing its functions being refused) and the six unit tests in the tatemono; `rs/e2e-tui.test.js`, `rs/generator.test.js`, `rs/e2e-export.test.js` and the common suites still pass.

Not verified: release files (`archive`, `single_binary`, `cargo_install`) of a game were not run, only those of the other rs programs. Colors, resizing and the Rust 1.74 minimum are unverified as in part 6. A game that panics prints Rust's panic message and exits with code 101, not the code 1 the Python runtime uses.

Left for rs: nothing in this step. Not started: `cs`, `php`. (`go` is in Step 5 (go) below.)

### Step 5 (go), part 1: command line programs in Go

`runtimes: [go]` with `mode: cli` now generates a Go module. Decision: the standard library only. The Go module proxy (`proxy.golang.org`) could not be reached from the build sandbox, so Cobra could not be fetched or tested; a program with no dependencies also builds anywhere, with no `go.sum`. A small argument parser, help printer, JSON writer and table formatter are generated into `term/` and follow the behavior and messages of the TypeScript, Python and Rust programs. The declared framework stays `cobra` (the validator's name for it); the generated program does not use it.

Layout: `go.mod`, `main.go`, `term/` (runtime), `cli/app.go` (command table), `cli/completions.go`, `commands/<name>/handler.go` (one package per handler, so helper names never clash), `scripts/` (package `scripts`), `tests/` (your tests and `examples_test.go`, which runs every example in process). A handler is `func Handler(ctx *term.Ctx) (int, error)`; the generator adds the package line and the `term` import. The module path is the binary name, or `module_path`.

Fixture: `term-go-features` (the same commands as `term-rs-features`). Files: `engine/terminal/go/{generator,build,checks}.js`, `go/templates/term/*.go`, `go/templates/examples_test.go`, `go/generator.test.js`, `go/e2e.test.js`; `model.js` now carries `modulePath`.

Checks that ran: `node engine/terminal/cli.js build term-go-features` (go build, go vet, go test, 45 run checks, 3 unverified because zsh, fish and pwsh are not installed); `go/*.test.js` (21 tests, including panics, usage errors, switches, repeated flags, `--`, negative numbers, standard input, default command) and the common, ts, py and rs generator suites (218 tests).

Not verified: Go 1.21 itself (only Go 1.24.7 was available; no newer language features were used on purpose), Windows, release files. Not built for go: prompts, data, config, assets, terminal UIs and games (a Go terminal UI needs a library such as Bubble Tea, which needs a dependency decision), `export`. Not started: `cs`, `php`.

### Step 5 (go), part 2: release files

`export` now works for `go` with `source`, `archive`, `single_binary` and `go_install` (`go/export.js`, `go/e2e-export.test.js`). Platforms listed in `export.platforms` are cross compiled on the host (Go needs no extra toolchain); programs are static and built with `-trimpath -buildvcs=false -ldflags "-s -w"`, so even the binaries repeat byte for byte and the check "building and packing it again gives the same bytes" covers the compiler too, unlike `rs`. `go_install` is a module zip in proxy form with `module@version/` paths; the check builds a file-based proxy folder (`GOPROXY=file://...`, `GOSUMDB=off`) and runs a real `go install module@version`. It is skipped with the reason when the module path has no host or the version is 2 or more without a `/vN` path.

Checks that ran: `node engine/terminal/cli.js export term-go-features --release=...` (38 checks, with linux-x64, linux-arm64, macos-arm64 and windows-x64; go_install skipped because the fixture's module path has no host and its version is 2.1.0); `go/e2e-export.test.js` (7 tests, including a real `go install` of the module zip, version 0.3.1, module path `github.com/acme/small-tool`).

Not verified: the macOS, Windows and arm64 programs were built and header-checked but never run; Windows archives are `.tar.gz` (no `.zip`); no code signing or notarization; `go install` from a real proxy or repository was not tried (only the file proxy).

### CI: `.github/workflows/engine-terminal.yml`

Same shape as the other engine workflows (path filters, weekly schedule, concurrency, pinned toolchains). Jobs: `fast`, `ts`, `py`, `rs`, `go`, `go-minimum` (Go 1.21, the version generated `go.mod` files ask for). Checked here: the YAML parses and `check` passes for all 26 `term-*` tatemonos. Not checked: the workflow itself has not run on GitHub. The toolchain versions follow `engine-package.yml`; if a job fails on a version that does not exist on the runner, change the pin. The Rust minimum (1.74) is not in CI because the newest clap and Ratatui may need a newer compiler.

### Step 5 (java), part 1: command line programs and release files in Java

`runtimes: [java]` with `mode: cli` generates a Java project built with the JDK only. Decision: no picocli, no Maven, no Gradle. Maven Central could not be reached from the build sandbox (and Maven had none of its plugins cached), so a pom could not be tested; a program with no dependencies compiles with `javac --release 17` and packs with `jar`. A small parser, help printer, JSON writer and table formatter are generated into `term/` and follow the behavior and messages of the other runtimes. JUnit is not used for the same reason: test blocks are static `test*` methods run by a generated `AllTests`, with a small `Check` helper.

Layout and contract: see "Java programs" in `engine/terminal/README.md`. A handler block holds imports then methods (`static int run(Ctx ctx) throws Exception`); the generator wraps it in `public final class Handler` with a public `execute` that the command table calls, so `run` may stay package private. Scripts and tests are the bodies of classes. The validator has no framework list for java (a framework name only produces a warning) and warns that `single_binary` is untested for java; the validator was not changed.

Release files: `source`, `archive`, `single_binary` (the runnable jar). The jar is reproducible (`--date`), so the source archive's jar is compared byte for byte with the shipped one.

Fixture: `term-java-features` (the same commands as the go and rs fixtures). Files: `engine/terminal/java/{generator,build,checks,export}.js`, `java/templates/`, `java/generator.test.js`, `java/e2e.test.js`, `java/e2e-export.test.js`; CI jobs `java` and `java-minimum` in `engine-terminal.yml`.

Checks that ran (JDK 21): `node engine/terminal/cli.js build term-java-features` (javac, jar, generated tests, 45 run checks; 3 unverified because zsh, fish and pwsh are not installed here); `export term-java-features` (19 checks); `java/*.test.js` (26 tests); the common, ts, py, rs and go generator suites (232 tests).

Not verified: Java 17 and Java 27 themselves (only 21 was available; `--release 17` keeps the code to the Java 17 API, and the CI jobs check 17 and 27); Windows (`.cmd` launcher never run); no `pom.xml` or `build.gradle`, and no publishing to Maven Central; `single_binary` is a jar, not a native program; no GraalVM native image. Not built for java: prompts, data, config, assets, terminal UIs and games (a Java terminal UI needs a library such as Lanterna or JLine). Not started: `cs`, `php`.

### Step 5 (php), part 1: command line programs and release files in PHP

`runtimes: [php]` with `mode: cli` generates a PHP 8.1+ project that uses the standard library only (no Symfony Console: Packagist could not be reached from the build sandbox). A small parser, help printer, JSON writer and table formatter are generated into `src/Term` with the same behavior and messages as the Go and Java runtimes, plus a tiny autoloader so no Composer install is needed (a dependency-free `composer.json` is generated and `composer validate` and `dump-autoload` were run). Tests are static `test*` methods run by a generated runner, no PHPUnit.

Release files: `source`, `archive`, `single_binary` (a `.phar` with a shebang; skipped with a note when the phar extension is missing). All three are reproducible.

Fixture: `term-php-features`. Files: `engine/terminal/php/{generator,build,checks,export}.js`, `php/templates/`, `php/generator.test.js`, `php/e2e.test.js`, `php/e2e-export.test.js`; CI jobs `php` and `php-minimum`.

Checks that ran (PHP 8.3.6): build of term-php-features (43 passed, 0 failed, 1 unverified: zsh), export (17 checks), `php/*.test.js` (28 tests), the common, ts, py, rs, go and java suites.

Not verified: PHP 8.1 and 8.4 themselves (CI checks them), Windows (`.cmd` launcher never run), macOS, zsh/fish/pwsh completions, the phar-missing path. Not built for php: prompts, data, config, assets, terminal UIs and games, dependencies.

### Step 5 (cs), part 1: C# programs and release files (written, not built here)

- `engine/terminal/cs/` generates a command line program that uses the .NET base class library only (no NuGet), with
  the same parser, help and messages as the Go and Java runtimes. Output: `<binary>.csproj`, `src/Term` runtime,
  `src/Cli/Program.cs`, `src/Commands/<name>/Handler.cs`, `src/Scripts`, and a `tests` project with its own runner.
- Release files: `source`, `archive`, `single_binary` (self contained, single file, per platform).
- Fixture: `tatemonos/term-cs-features`. Tests: `cs/generator.test.js` (19, run everywhere), `cs/e2e.test.js` and
  `cs/e2e-export.test.js` (skip when dotnet is missing).
- **Unverified:** the C# was never compiled, the e2e tests never ran, publish for every platform never ran. CI is the
  first check, so the `cs` job may fail on its first run; fix what it reports.
- Left for later: prompts, data, config, assets and terminal UIs for cs, and then `php`.
