# engine/terminal

Pluffy's terminal engine: command line tools and terminal UIs from `@arkzen:term:*` blocks.
Plan: `PLUFFY_TERMINAL_PLAN.md`.

## Status

- Step 1: the `term` block family is registered in the shared parser and validator and in every stack's types.
- Step 2: command line programs in TypeScript (commander). Builds, runs `--help`, `--version`, every command's examples and your tests.
- Step 3: prompts (`term:prompt`), scaffolders (a prompt plus `term:assets` templates), bundled assets, and a pseudo-terminal harness that drives the program like a person.
- Step 4: terminal UIs on Ink (`mode: tui`: the `table`, `list`, `form`, `text` and `status` widgets, `term:data`, keymaps, themes, `term:config`), games (`term:loop` with a `term:view` of `kind: loop`) and `mode: hybrid`.
- Step 5, `py`: the same features in Python (Click for commands, Textual for terminal UIs and games), including prompts, data, config, scaffolders, games and release files. See `py/`.
- Step 5, `rs` (so far): terminal UIs, games and hybrid programs in Rust (Ratatui, `mode: tui` and `mode: hybrid`, same screens as `py`, games with a Rust `term:view`), and command line programs in Rust (clap): commands, subcommands, aliases, arguments, flags, prompts (`term:prompt`), data (`term:data`) and settings (`term:config`), scaffolders and bundled assets (`term:assets`), built-ins (`help`, `version`, `completion`), completions, a man page, and your tests. See `rs/` and "Rust programs" below.
- Step 5, `go` (so far): command line programs in Go with the standard library only (commands, subcommands, aliases, arguments, flags, built-ins, completions, man pages, examples and your tests) and release files (`source`, `archive`, `single_binary`, `go_install`). See "Go programs".
- Step 5, `java` (so far): command line programs in Java with the JDK only, built with `javac` and `jar`, and release files (`source`, `archive`, `single_binary`). See "Java programs".
- Step 6: shell completions (bash, zsh, fish, PowerShell), man pages and release files (`source`, `archive`, `npm_bin`, `pip`) for `ts` and `py`, (`source`, `archive`, `single_binary`, `cargo_install`) for `rs`, and (`source`, `archive`, `single_binary`, `go_install`) for `go`, and (`source`, `archive`, `single_binary`) for `java`.
- Step 7: terminal integration in the starter and the editor support.
- Not built yet: the other widgets (`input`, `tabs`, `progress`, `gauge`, `log`, `tree`, `markdown`, `modal`), `grid` and `tabs` layouts, custom screens and widgets (`term:view` of `kind: screen` or `widget`, `on_start`, `on_key`), `sqlite`, mouse input; for `go`: prompts, data, config, assets, terminal UIs and games; the languages `cs` and `php`.

## Use

```
npm install                                         this folder's own dependencies (or: node engine/terminal/cli.js deps)
node engine/terminal/cli.js build <tatemono>        generate, install, build and verify
node engine/terminal/cli.js verify <tatemono>       run the checks again on what build produced
node engine/terminal/cli.js check <tatemono>        parse and validate only
```

Output goes to `projects/terminal/<tatemono>/<lang>/`. Options: `--lang=ts|py|rs`, `--out=<dir>`, `--no-install`, `--no-verify`.

`build` needs Node 22.12 or newer. The generated project is built with its own toolchain: npm for `ts`, a virtual environment and pip for `py`, cargo and the crates registry for `rs`, the `go` tool for `go` and a JDK (`javac`, `jar`) for `java` (no downloads).

Fixtures to try: `term-todo-cli`, `term-cli-features` (every command feature), `term-cli-prompts` (every question type), `term-create-site` (a scaffolder), `term-cli-data` (data and a yaml config in a command line program), `term-shelf` (a record manager on Ink), `term-tui-notes` (lists, text, two screens, ASCII borders, no alternate screen, soft delete), `term-snake` (a game), `term-hybrid-shelf` (commands and a terminal UI over one data file). Python has `term-py-*` fixtures of the same kinds, and `term-rs-features` covers every command feature in Rust.

## What the generated program looks like

```
package.json  tsconfig.json  README.md
src/cli.ts       commander wiring (generated)
src/runtime.ts   ctx, value parsers, output helpers (generated)
src/commands/    one file per term:handler:ts block, kept verbatim
src/scripts/     one file per term:script:ts block
tests/           your term:test:ts blocks, plus examples.test.ts built from the command examples
```

It depends on commander and Node only. Nothing in it refers to Pluffy, and `build` checks that.

### The handler contract

A handler is the default export of its file. It receives one `ctx` object and may return a number to set the exit code.

```ts
export default async function add({ args, flags, out, err, stdin, env, exit, command }) {
  out.line(`added: ${args.title}`)
  return 0
}
```

- `args` and `flags` are keyed by name, in camelCase (`--dry-run` is `flags.dryRun`). A variadic argument is an array. A repeatable flag is an array. A switch that was not given is `false`.
- `out.line`, `out.write`, `out.json`, `out.table`, `out.data`. `out.data` prints in the command's declared `output` kind. A command with an `output` also gets `--json`.
- `err.line`, `err.write`. `stdin.read()` returns standard input, `stdin.isTTY` says whether one is attached.
- `exit(code)` stops the command. Throwing an error prints `error: message` and exits 1.
- Handler bodies are not type annotated by default, so the generated `tsconfig.json` sets `noImplicitAny` to false.
- Import your own scripts with a `.js` ending: `import { x } from '../scripts/x.js'`.

## Prompts

A command with `prompt: <name>` asks the prompt's questions before its handler runs, with `@inquirer/prompts` (pinned, Node 22.13 or newer). The answers reach the handler on `ctx` under the prompt's `result` name (default `answers`):

```ts
export default function survey({ profile, out }) {
  out.json(profile)
}
```

Every question can also be answered without a terminal. For each step the value is taken from, in order: a command argument or flag with the same name, the flag its `fallback` names, the environment variable its `fallback` names, then asked in a terminal, then the step's `default`. A required question with no value and no terminal stops with `missing value for "name": pass --name or set SURVEY_NAME`.

- Each `fallback.flag` becomes a real flag on the command. `--no-input` is added too, and stops all questions even in a terminal.
- Question types: `text`, `password`, `number`, `confirm`, `select`, `multiselect`, `path`, `autocomplete` (a search list, plain text when it has no `choices`), `editor` (opens `$EDITOR`).
- `validate`: `regex` for text, `min` and `max` for numbers (and for the length of text and lists), `length` for an exact length. The same rules run in a terminal and without one.
- `when: { earlier_step: value }` asks the question only when that earlier answer has that value. A list answer matches when it contains the value.
- Ctrl+C in a question exits with 130.

## Scaffolders and assets

A command with a `prompt`, no handler, and `term:assets` `templates` is a scaffolder: it asks the questions, then writes every template. In a template, `{{name}}` is replaced by the answer called `name`, but only for the names the template lists under `variables`. Other braces are left alone. Targets are relative to the current folder, a target that would leave it is refused, and existing files are never overwritten without `--force`. Binary templates are copied byte for byte. Only one command may be generated this way per project.

`term:assets` `include` globs and every template source are shipped with the program. With `embed: true` they are compiled into `src/assets.ts` (base64). Without it they are copied into the `dest` folder (default `assets`) beside the code and listed in `files`. A handler can read them with `import { readAsset } from '../assets.js'`.

## Data

`term:data` blocks give a program a store of records. A `mode: tui` program shows them on screens. A command line program gets them as `ctx.data.<name>`, opened the first time it is used:

```ts
export default function add({ args, data, out }) {
  const result = data.tasks.add({ title: args.title })      // { record } or { problems: [...] }
  if ('problems' in result) { out.line(result.problems.join(', ')); return 1 }
}
```

`add`, `update(id, patch)`, `remove(id)`, `get(id)`, `all()`, `find(text, sort?)`, `load()`, `save()`. A new record gets every field default. An update is checked as the whole record. Fields keep the order they were declared in. Writes go through a temporary file. A damaged file is reported with its path and never overwritten.

- Storage: `json` (a list of records) or `jsonl` (one per line). `sqlite` is not generated yet. `seed` records are written once, when the file does not exist. `soft_delete` keeps deleted records in the file with `deleted: true`.
- `id: auto` numbers records (`id`, 1, 2, ...). `id: <field>` makes that field the key, and it must be unique.
- Where the file lives: `location` is `xdg` (default, `~/.local/share/<binary>`), `home` or `cwd`. `<BINARY>_DATA_DIR` overrides it, in capitals with `_` for `-`. Verification and the generated example tests always set it, so nothing touches your own data.

## Settings

`term:config` gives a command line program `ctx.config`, read the first time it is used. In order, lowest first: `defaults`, the file (`json`, `yaml` or `toml`, in `location`), environment variables (`env_prefix` plus the name in capitals, typed by `schema`), then a flag of the same name when `flags_override` is on. `<BINARY>_CONFIG_DIR` overrides the folder. A broken file is reported with its path. A `mode: tui` program does not read it yet.

## Terminal UIs

`mode: tui` generates an Ink program driven by your `term:screen`, `term:keymap`, `term:theme` and `term:data` blocks. It runs in the alternate screen unless `alt_screen: false`, and it puts the terminal back when it quits.

Layouts: `rows`, `columns`, `split` (two panes side by side) and `stack` (only the focused pane). `size` gives the weights. Widgets: `table`, `list` (rows of a data block), `form` (details of the selected record, and the editor for new and changed ones), `text` (one field of the selected record, `bind: field`), `status`. Several screens are reached with the `next_screen` and `prev_screen` actions. `refresh: <seconds>` on a pane reloads its data from disk.

Actions a keymap can bind: `up`, `down`, `left`, `right`, `top`, `bottom`, `pageup`, `pagedown`, `select`, `new`, `edit`, `delete`, `search`, `sort`, `quit`, `help`, `save`, `cancel`, `next_pane`, `prev_pane`, `next_screen`, `prev_screen`. Others do nothing and the generator warns. Unbound actions have defaults: arrows, `home`/`end`, `pageup`/`pagedown`, `enter` (edit), `tab` and `shift+tab` (panes), `esc`, `ctrl+s`, `ctrl+c` (always quits), `?` (help). `vim: true` adds `h j k l g G`. A keymap's `scope` is a screen name or `global`. The pane's keymap beats the screen's, which beats the global one.

- `new` and `edit` open the form pane for the same data (a screen with none says so). In the form: `tab` or `down` for the next field, `enter` for the next field or to save on the last, `ctrl+s` to save, `esc` to cancel, `space` toggles a yes/no field and cycles a choice, `left` and `right` cycle a choice, `ctrl+u` clears a field. Text is added at the end of a field and `backspace` removes the last character. Every problem is listed at once and nothing is saved until there are none.
- `delete` asks first (`y` confirms). `search` filters live, `enter` keeps the filter and `esc` clears it. `sort` cycles the `sortable` fields, ascending then descending. `help` lists the keys and fits any terminal size.
- Keys that arrive together (a paste) are handled one by one.
- `min_size`: a smaller terminal shows a message instead of a broken screen.
- Colors come from `term:theme`. `NO_COLOR` or `color: none` removes all color and keeps the selection visible. Below truecolor the `fallback` colors are used, otherwise the palette's colors. `unicode: ascii` or `border: ascii` draws plain `+-|` borders.
- With no terminal, the program prints the first screen's tables and lists as plain text, or says a terminal is needed.

Not generated (and refused, never silently left out): the `input`, `tabs`, `progress`, `gauge`, `log`, `tree`, `markdown` and `modal` widgets, `grid` and `tabs` layouts, custom screens and widgets (`term:view` of `kind: screen` or `widget`, `on_start`, `on_key`), `sqlite`, a program with both screens and a game, and more than one game. Mouse input and `display.format` are ignored with a warning.

## Games

A `term:loop` with a `term:view` of the same name and `kind: loop` is a game. The view body exports three functions:

```ts
export function init({ width, height, random, api }) { return { score: 0 } }   // the first state
export function update(state, input, dt, api) { return { ...state, score: state.score + 1 } }
export function draw(state, frame) { frame.text(0, 0, `Score ${state.score}`) }
```

- `update` runs `tick_rate` times a second. It returns the next state, or nothing when it changed the state in place. `dt` is in seconds: `1 / tick_rate` with `fixed_timestep: true`, otherwise the real time since the last update, never more than a quarter of a second.
- `input.keys` are the key names pressed since the last update (`up`, `space`, `a`). `input.actions` are the keymap actions those keys are bound to, so `up: [up, w]` in the keymap gives `'up'` for either key. `input.has('left')` and `input.pressed('a')` answer yes or no. With `input: poll` only the latest key is passed, with `events` (the default) every key is.
- `quit` and `pause` actions are handled for you. `pause_key` adds another pause key. A paused game stops updating, drops keys, and shows PAUSED. The keymap scope for a game is the loop's name, then `global`. Any other action name (`restart`, `boost`) is yours to read.
- `api`: `width` and `height` (the playfield in cells), `random()` (numbers in [0, 1) from `seed`: a number replays the same game, `random` picks one), `quit(code)`, `ticks` (updates so far), and `save(value)` and `load()` which keep a value in `save_file` in the data folder (they throw if the loop has no `save_file`, and `load()` gives `undefined` before the first save).
- `frame` is a grid of characters: `put(x, y, char, style)`, `text(x, y, string, style)`, `center(y, string, style)`, `fill(x, y, w, h, char, style)`, `box(x, y, w, h, style)`, `clear()`, `at(x, y)`, `width`, `height`. Anything outside the grid is ignored, and one character is one cell (no wide characters). A style is `{ color, bold, dim, inverse, underline }`, and a color is a theme role (`success`), a palette name, an ANSI name (`red`, `bright-blue`) or a hex value.
- `size` is the playfield. Without it the game fills the terminal less its border and the title and key lines. A terminal smaller than that says how big it must be. `render: diff` redraws only what changed.
- With no terminal the program prints the first picture, which is the same every time for a given seed.
- A game cannot be combined with screens in one program, and a program has one game.

## Hybrid programs

`mode: hybrid` is a command line program and a terminal UI in one. The commands work as in `mode: cli`, and the screens (or the game) work as in `mode: tui`. They share the same data and settings.

- `tui_flag` (default `--tui`) opens the terminal UI, and `--help` lists it.
- Running with no arguments opens the terminal UI, unless the project has a `default_command`, which runs instead.
- Without a terminal, the flag prints the first screen's tables, like a `mode: tui` program does.
- `framework` may be `ink` or `commander`. Both are installed.


## Pseudo-terminal harness

`common/pty.js` runs a program in a real terminal of a given size and plays a script of expected output and keystrokes (arrow keys, space, Enter, Ctrl+C). A step's `delay` waits until the program has been quiet for that long, and an environment value of `null` removes the variable. It uses Python's standard library `pty`, so it needs `python3` and works on Linux and macOS. Where it cannot run, the checks that need it are reported UNVERIFIED, never passed.

`build` runs these checks on a `mode: tui` program: without a terminal it prints the data, in a terminal the first screen appears and the quit key leaves cleanly, the alternate screen is left and the cursor shown again, and below `min_size` it says the terminal is too small.

`build` runs these checks on every command with a prompt: without a terminal it names the missing input, in a terminal the first question appears and Ctrl+C exits with 130, and (when every question has a default) pressing Enter through all of them completes.

## Tests

```
npm test             sync the shared parser, then run every test
```

`ts/e2e.test.js` does a real `npm install` and `tsc` build in a temp folder. It skips, with the reason, when the registry cannot be reached.

`common/core/` and `common/types/` are generated copies of the shared engine files (gitignored). Edit the originals in `engine/shared`.

## Rust programs

`runtimes: [rs]` with `mode: cli` generates a cargo project that depends on clap and the standard library only. Needs Rust 1.74 or newer. clap is held below 4.5.50, because clap 4.5.50 and newer pull in a crate written in Rust edition 2024 (Rust 1.85).

```
Cargo.toml  README.md  .gitignore
src/main.rs      calls cli::main
src/lib.rs       the modules, so tests can use them
src/cli.rs       clap wiring (generated)
src/runtime.rs   ctx, values, JSON, output helpers (generated)
src/commands/    one file per term:handler:rs block, kept verbatim
src/scripts/     one file per term:script:rs block
tests/           your term:test:rs blocks, plus examples.rs built from the command examples
```

A handler is `pub fn handler(ctx: &mut Ctx) -> Result<i32>` in a `term:handler:rs` block. `use crate::runtime::*;` is added for you. `Result` is `std::result::Result<T, Box<dyn Error>>`, so `?` works and `Err("message".into())` prints `error: message` and exits 1.

```rust
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let name = ctx.arg("name").str();
    for _ in 0..ctx.flag("times").i64() { ctx.out.line(format!("hello, {name}")); }
    Ok(0)
}
```

- `ctx.arg(name)` and `ctx.flag(name)` return a `Value`, by the name as declared (`dry-run`). Read it with `.str()`, `.i64()`, `.f64()`, `.bool()`, `.strs()`, `.i64s()`, `.f64s()`, `.opt_str()` and `.is_set()`. A variadic argument, a repeatable flag and a `tags` value are lists. A switch that was not given is `false`.
- `ctx.out.line`, `write`, `json`, `table` and `data` (in the command's declared `output` kind; a command with an `output` also gets `--json`). Build JSON with `Json::object(vec![("name", "Ada".into()), ("age", 36.into())])`.
- `ctx.err.line`, `ctx.stdin.read()`, `ctx.stdin.is_tty`, `ctx.env("NAME")`, `ctx.command`.
- `return ctx.exit(4);` stops with an exit code. A panic prints `error: message` and exits 1 (set `DEBUG` to see the usual panic report).
- Usage errors print `error: ...` and exit 1, like the other runtimes.
- A command with a `prompt` asks its questions before the handler runs, and the answers are on `ctx.answers` (`ctx.answers.get("age").i64()`, or `ctx.answers.to_json()`); the prompt's `result` name is not used. Each step can also be answered with the flag and environment variable its `fallback` names (`--ok/--no-ok` for a confirm), and every prompting command gets `--no-input`. Without a terminal, or with `--no-input`, a step with no answer takes its default, or stops with `error: missing value for "id": pass --name or set NAME`. Questions are plain lines (numbered choices, Enter for the default), Ctrl+C or a closed input exits 130, and a `password` answer is not echoed. A `validate.regex` uses the Rust `regex` crate, so it has no look-around. The crates are added only when needed: `ctrlc` for any prompt and `regex` for a regex rule (both held to versions that build on Rust 1.74). A password is hidden with `stty` on Unix; on Windows `rpassword` does it, so a password step on Windows needs Rust 1.85 or newer. Where `stty` is missing the answer is typed in the open and a warning says so.
- `ctx.data("tasks")?` opens a `term:data` block (json or jsonl, in the folder `<BINARY>_DATA_DIR` names, else the platform's data folder) and returns a `Store`: `add(record)`, `update(id, changes)`, `remove(id)`, `get(id)`, `all()` and `find(text, sort)`. A record is a `Json::object`. `add` and `update` return `Ok(record)` or `Err(problems)`, every problem written the way the other runtimes write it. Ids are numbered for you (`id: auto`) or taken from a field you name; `soft_delete` marks a record instead of removing it; `seed` records are written the first time the file is missing; the file is written through a temporary file. `parse_input(field, text)`, `validate`, `search` and `sort_by` are in `crate::data` for handlers that need them.
- `ctx.config()?` returns the settings as a `Json` object: the defaults, then the config file (`<BINARY>_CONFIG_DIR`, json, yaml or toml), then environment variables (`env_prefix` plus the setting's name in capitals, read as the type `schema` gives), then flags of the same name when `flags_override` is on.
- A yaml or toml settings file adds `serde_yaml` or `toml`, held with `serde` and `indexmap` below the releases that need Rust 1.85. JSON settings and all data files are read by a parser in `runtime.rs`, so they need nothing. `serde_yaml` is no longer developed, though it still works.
- A command with a `prompt`, no handler, and `term:assets` templates is a scaffolder: it asks the questions, then writes every template into the current folder (`{{name}}` is replaced by the answer called `name`, for the variables each template lists), prints `created <path>` for each, refuses a target outside the current folder, and refuses to overwrite a file unless `--force` is given. It checks every target before writing the first, so nothing is half written. A template that holds a zero byte is copied as it is.
- The asset files (the `include` globs, plus every template source) are copied into the project's assets folder and compiled into the program, so it is one file and works wherever it is copied; `embed` makes no difference for `rs`. A handler can use them: `crate::assets::asset_names()` and `crate::assets::read_asset("static/logo.bin")?` (a `&'static [u8]`).
- In your tests, use the library crate: `use my_tool::scripts::text::shout;` (the binary name with `-` as `_`).
- Not generated (and refused, never silently left out): `sqlite` storage. `edition` and `features` on `term:runtime:rs` are not read yet.

### Rust games

A `term:loop` with a `@arkzen:term:view:rs:<name>` block of `kind: loop` is a game, with the same loop block as the other languages. The view is Rust, kept as written in `src/views/`:

```rust
use crate::tui::frame::{Frame, Style};
use crate::tui::game_core::{Api, Input};

pub struct State { pub score: i64 }
pub fn init(api: &mut Api) -> State { State { score: 0 } }
pub fn update(state: &mut State, input: &Input, dt: f64, api: &mut Api) { if input.has("up") { state.score += 1 } }
pub fn draw(state: &State, frame: &mut Frame) { frame.text(0, 0, &format!("Score {}", state.score), Style::NONE.color("success")) }
```

- `Input` has `keys`, `actions`, `has(action)` and `pressed(key)`. `Api` has `width`, `height`, `ticks`, `random()` (the same numbers as the TypeScript and Python games for a seed), `quit(code)`, `save(&Json)` and `load() -> Option<Json>` (both panic when the loop has no `save_file`).
- `Frame` has `put(x, y, char, style)`, `text`, `center`, `fill`, `draw_box`, `clear`, `at`, `lines`, `width` and `height`; coordinates are `i32` and anything outside the grid is ignored. A style is `Style::NONE` with `.color("success")` (a theme role, a palette name, an ANSI name or a hex value), `.bold()`, `.dim()`, `.inverse()` or `.underline()`.
- In your tests, `Api::new(width, height, seed, save_file)` makes an api without a session.
- A panic in the game restores the terminal first, prints Rust's message and exits with code 101.

## Go programs

`runtimes: [go]` with `mode: cli` generates a Go module that uses the standard library only. Needs Go 1.21 or newer (`min_version` raises it). There is no cobra: the module proxy is not needed to build the program, and a small argument parser and help printer in `term/` stand in for it. `framework: cobra` is still the name the project declares.

```
go.mod  README.md  .gitignore  main.go
term/                the runtime (generated): values, JSON, output, the parser, the help printer
cli/app.go           the command table (generated), cli/completions.go
commands/<name>/     one package per term:handler:go block, kept verbatim
scripts/             one file per term:script:go block, all in package scripts
tests/               term:test:go blocks, plus examples_test.go (generated from the examples)
```

A handler is written without a package line or the `term` import, which the generator adds. It defines `func Handler(ctx *term.Ctx) (int, error)`: it returns the exit code, or an error that is printed as `error: message` (exit code 1). The module path is the binary name (or `module_path`), so a handler reaches a script with `import "<module>/scripts"`.

`ctx.Arg(name)` and `ctx.Flag(name)` return a value with `Str()`, `Int()`, `Float()`, `Bool()`, `Strs()`, `Ints()`, `Floats()`, `List()` and `IsSet()`. Output: `ctx.Out.Line`, `Write`, `JSON`, `Table(rows, columns...)` and `Data(v)` (which follows the command's `output`, and `--json` forces JSON); `ctx.Err.Line`; `ctx.Stdin.Read()` and `ctx.Stdin.IsTTY`; `ctx.Env(name)`; `return ctx.Exit(4)`. JSON values are `term.Obj("name", "Ada", "age", 36)` (keeps key order), `[]any`, strings, numbers and bools. A panic in a handler prints `error: message` and exits with 1 (set `DEBUG` to see the stack).

Same behavior as the other runtimes: `-V/--version`, `-h/--help`, `--json` for commands with an `output`, `--no-<flag>` for a switch that is on by default, flags from the environment (`env`), `choice` lists, repeatable flags, variadic arguments, `--` and negative numbers, aliases, hidden and deprecated commands, `default_command`, and the usage messages (`error: unexpected argument '--x' found`, `required option not specified: --env <ENV>`, `invalid value 'x' for '[NUMBERS]...': Expected a whole number.`).

Refused with the reason, not left out silently: prompts, `term:data`, `term:config`, `term:assets`, terminal UIs and games, and `dependencies` (the program builds without the module proxy). `build` runs `go build`, `go vet`, the generated example tests, your tests and the same run checks as the other runtimes. Fixture: `term-go-features`.

### Go release files

`node engine/terminal/cli.js export <tatemono> --lang=go` makes the files in the `term:export` block. Go compiles for other systems without extra tools, so every platform in `platforms` (`linux-x64`, `linux-arm64`, `macos-x64`, `macos-arm64`, `windows-x64`) is built on any machine; with no `platforms` it is the machine's own. Programs are built static (`CGO_ENABLED=0`) with `-trimpath`, so the same sources give the same bytes.

- `source`: `<name>-<version>-source.tar.gz`, the generated module without `bin/` and `release/`.
- `archive`: `<name>-<version>-<platform>.tar.gz` per platform: `bin/<binary>` (`.exe` on Windows), `README.md`, `man/`, `completions/`. Windows archives are `.tar.gz` too.
- `single_binary`: the bare program per platform, `<name>-<version>-<platform>[.exe]`.
- `go_install`: `<name>-<version>-module.zip`, a module zip in the form the Go module proxy serves. The check serves it from a folder, runs `go install <module>@v<version>` against it and runs the result. It needs a `module_path` with a host (`github.com/owner/repo`), and for version 2 or more a path ending in `/v2`; otherwise it is skipped with the reason. `go install` names the program after the last part of the module path.

Every file is listed in `SHA256SUMS`. The check runs only the programs for this machine's platform; the others are checked by their file header (ELF, Mach-O, PE and the CPU), not run. Tests: `go/e2e-export.test.js`.

## Continuous integration

`.github/workflows/engine-terminal.yml` runs on changes to `engine/terminal/`, `engine/shared/` and the `term-*` tatemonos, weekly, and on demand. Jobs: `fast` (shared and generator tests, and `check` on every `term-*` tatemono), then `ts`, `py`, `rs`, `go`, `java`, `php` and `cs`, which build and run the generated programs with the real toolchain (Node 26.15, Python 3.13.3, Rust 1.100.1, Go 1.27.5, Java 27, PHP 8.4, .NET 8; zsh and fish are installed for the completion checks), `go-minimum`, which repeats the Go tests with Go 1.21, `java` (Java 27) and `java-minimum` (Java 17), `php` (PHP 8.4), `php-minimum` (PHP 8.1) and `cs` (.NET 8, its first real build). The Rust minimum version is not tested in CI.

## Java programs

`runtimes: [java]` with `mode: cli` generates a Java project that uses the JDK only. Needs a JDK 17 or newer (`javac` and `jar`); the program is compiled with `--release 17`. There is no picocli and no Maven or Gradle file: Maven Central is not needed, and a small argument parser and help printer in `term/` stand in for picocli. A `pom.xml` is not generated yet.

```
README.md  .gitignore
src/main/java/<package>/Main.java          starts the program
src/main/java/<package>/term/              the runtime (generated)
src/main/java/<package>/cli/Program.java   the command table (generated), cli/Completions.java
src/main/java/<package>/commands/<name>/   one package per term:handler:java block, class Handler
src/main/java/<package>/scripts/           one class per term:script:java block
src/test/java/<package>/tests/             term:test:java blocks, ExamplesTest (from the examples), AllTests
bin/<binary>.jar  bin/<binary>  bin/<binary>.cmd   (built: the jar and its two launchers)
```

The package is `package_name` in the runtime block (`com.example.tool`), or the binary name. A handler block holds imports first (they are moved above the class) and then the methods; the generator writes the package line and `public final class Handler` around it and adds `import <package>.term.*`. It defines `static int run(Ctx ctx) throws Exception`: it returns the exit code, or throws, and the message is printed as `error: message` (exit code 1; set `DEBUG` to see the stack). A script block is the body of a class in `<package>.scripts` named after the script in CamelCase (`text` is `Text`), so its methods must be `public static` to be called from a handler. A test block is the body of `<Name>Test`: every static method whose name starts with `test` runs, and `Check.equal`, `Check.contains`, `Check.isTrue` and `Check.fail` are there to assert. JUnit is not used.

`ctx.arg(name)` and `ctx.flag(name)` return a `Value` with `str()`, `asLong()`, `asInt()`, `asDouble()`, `asBool()`, `strs()`, `longs()`, `doubles()`, `list()` and `isSet()`. Output: `ctx.out.line`, `write`, `json`, `table(rows, columns...)` and `data(v)` (which follows the command's `output`, and `--json` forces JSON); `ctx.err.line`; `ctx.stdin.read()` and `ctx.stdin.isTty`; `ctx.env(name)`; `return ctx.exit(4)`. JSON values are `Obj.of("name", "Ada", "age", 36)` (keeps key order), `List`, `Map`, strings, numbers and booleans. The behavior and messages are the same as the other runtimes.

Refused with the reason, not left out silently: prompts, `term:data`, `term:config`, `term:assets`, terminal UIs and games, and `dependencies`. `build` runs `javac`, `jar`, your tests and the generated example tests, and the same run checks as the other runtimes. Fixture: `term-java-features`.

### Java release files

`export --lang=java` makes `source` (`<name>-<version>-source.tar.gz`), `archive` (`<name>-<version>.tar.gz`: `bin/<binary>.jar`, the launchers `bin/<binary>` and `bin/<binary>.cmd`, `README.md`, `man/`, `completions/`) and `single_binary` (`<name>-<version>.jar`, which runs with `java -jar`; it is a jar and not a native program, and the validator warns about that format for java). A jar runs on any system that has Java, so `platforms` is ignored with a note. The class files and the jar do not depend on the time or the folder, so the same sources give the same jar; the check builds the source archive alone and compares its jar with the shipped one. The launcher follows symbolic links and uses `JAVA_HOME` when it is set. Tests: `java/e2e-export.test.js`.

## PHP programs

`--lang=php` makes a command line program in PHP, using PHP 8.1 or newer and its standard library only. A small argument parser and help printer made for the generator stand where symfony/console would be, so the program runs with `php` and needs no Composer install, no vendor folder and no download. Behavior and messages match the other runtimes.

Write a `@arkzen:term:runtime:php` block with `package_name` (the namespace, such as `Acme\Tools` or `Acme.Tools`; the default comes from the binary name) and `min_version` (8.1 or newer). A `term:handler:php` block is the `use` lines and then the methods; the generator wraps them in a class. It must define `static function run(Ctx $ctx): int`. Scripts (`term:script:php`) are classes in `Scripts`, tests (`term:test:php`) are static methods named `test*`, run by a generated runner (no PHPUnit).

What the project has: `main.php`, `autoload.php` (a small class loader, no Composer needed), `composer.json` (no dependencies, only the autoload map), `src/Term` (the runtime), `src/Cli/Program.php`, `src/Commands`, `src/Scripts`, `tests`, `bin/<binary>` and `bin/<binary>.cmd` (made by the build).

The build checks every file with `php -l`, writes the launchers, and runs the generated example tests and yours. Not generated yet (refused with a reason): prompts, term:data, term:config, term:assets, terminal UIs and games, and dependencies.

### PHP release files

`source`, `archive` and `single_binary`. PHP runs anywhere PHP does, so the files are not made per platform (export platforms is ignored with a note). The source archive runs and passes its own tests on its own. The archive holds the program, both launchers, the man page and completions, and no tests. `single_binary` is one `.phar` with a shebang line (needs the phar extension to make it; it is skipped with a note when missing). All three are reproducible byte for byte and listed in SHA256SUMS.

## C# programs

`--lang=cs` makes a command line program with the .NET base class library only: no NuGet package, so it builds with the
dotnet SDK (8 or newer) and needs nothing downloaded. A small argument parser and help printer are generated beside
your code, and behave like the other runtimes (same messages, same exit codes).

> **Not verified here.** The computer this was written on has no .NET SDK, so the generated C# has never been
> compiled or run by its author. The generator is covered by tests that run everywhere (layout, refusals, names,
> string literals); the build, the run checks and the release files are checked by the `cs` job in CI, which is the
> first real check. `build` reports `dotnet (UNVERIFIED)` when dotnet is not installed.

Layout: `<binary>.csproj`, `src/Main.cs`, `src/Term/` (runtime), `src/Cli/Program.cs` (the command table),
`src/Commands/<name>/Handler.cs`, `src/Scripts/<Name>.cs`, `tests/`.

Blocks: `@arkzen:term:runtime:cs` (`package_name` is the namespace, `min_version` the .NET major version, 8 or newer),
`@arkzen:term:handler:cs:<command>`, `@arkzen:term:script:cs:<name>`, `@arkzen:term:test:cs:<name>`.

A handler block is `using` lines, then members, with `static int Run(Ctx ctx)` in them; the generator adds the
namespace and `public static class Handler`. A script block is `using` lines then static members, in a static class in
`<namespace>.Scripts`. A test block is `using` lines then static methods named `Test...` (use `Check.Equal`,
`Check.IsTrue`, `Check.Contains`); `AllTests` runs them with reflection, so no test package is needed.

Errors thrown by a handler print `error: message` and exit 1 (set `DEBUG` to get the stack trace). Not generated yet,
and refused with the reason: prompts, `term:data`, `term:config`, `term:assets`, terminal UIs and games, dependencies.

Build and run: `dotnet build -c Release`, then `dotnet bin/Release/net8.0/<binary>.dll`. Tests:
`dotnet build tests/<binary>.Tests.csproj -c Release`, then `dotnet tests/bin/Release/net8.0/<binary>.Tests.dll`.

### C# release files

`export --lang=cs` makes `source`, `archive` and `single_binary`. The program is published self contained as one
file (`dotnet publish -r <rid> --self-contained -p:PublishSingleFile=true`) for each platform in `export.platforms`
(the host only when none is listed): linux-x64, linux-arm64, macos-x64, macos-arm64, windows-x64. Publishing for a
platform downloads that platform's runtime pack from NuGet, so it needs a network. `archive` holds the program with the
man page and completions. Each file is in `SHA256SUMS`.

> **Not verified here**, for the same reason as above. Only the archive and source packing are known to be
> deterministic (the same published program gives the same archive); nothing is claimed about the published program's
> bytes. Programs for other platforms are checked for their file header only; the host's is run.
