## PART I - PACKAGES - @arkzen:pkg (npm, GitHub Packages, JSR, PyPI)

  A tatemono can also describe a reusable package: a TypeScript or Python library, a command line tool, React components, shared config, assets, a project template, a bundler plugin, or a client / types / validators / OpenAPI package generated from your own `database` and `api` blocks. Pluffy builds it, packs it, installs the packed archive into a fresh project and checks that it really works. **Pluffy never publishes and never stores credentials.** You run `npm publish`, `twine upload` or `npx jsr publish` yourself from the output folder.

  A package tatemono needs no web, native or Lynx page. A tatemono can hold several packages (every `pkg:project` then needs an id) and can hold both package blocks and an app.

## SECTION 32 - PACKAGE TATEMONOS: OVERVIEW, COMMANDS, VERIFIED STATUS

  **Build.** `node mizumi.js export <tatemono> package` builds every package of the tatemono for every registry it lists. Options: `--id=<package-id>`, `--target=<registry>`, `--no-verify`, `--stack=<frontend>`, `--backend=<name>`, `--api-url=<url>`, `--jsr-dry-run`. Output goes to `projects/package/<tatemono>/<package-id>/<registry>/` (gitignored); the packed archive (`.tgz`, or a wheel and an sdist in `dist/`) is inside, with `PLUFFY_REPORT.json` next to it.

  **Tools.** `node mizumi.js deps install package` installs the tools into `engine/package/` (tsdown, typescript, tsx, js-yaml, tinyglobby, @types) and creates `engine/package/.venv` with `build`, `hatchling` and `twine` for PyPI (needs Python 3.9+; without it only PyPI builds are affected). The derived kinds (`sdk`, `types`, `validators`, `openapi`) also need one web stack installed (`node mizumi.js deps install nextjs`) because they read the `database` and `api` blocks with the engine parser. `node engine/package/cli.js status` shows what is installed.

  **Scaffold.** `node mizumi.js new <name> --template=package` creates a starter (meta, project, npm target, source, exports, verify). `node mizumi.js block <name> pkg:<block>` adds one block (`--dry` prints it). `node mizumi.js check <name>` runs the checks.

  **Result of a build is one of three, and the tool never rounds up.**
  - `VERIFIED`: built, packed, installed from the archive and checked.
  - `FAILED`: a step failed; the step names which and why.
  - `UNVERIFIED`: a tool was missing or a check could not run (for example the JSR dry run needs Deno). Nothing is claimed as passed.

  **Not implemented yet** (the build prints "not implemented yet" instead of guessing): kind `backend`, registries crates.io, Go, Maven, NuGet and Packagist, `types_only`, `assets` `optimize`, and the `{package}` prefix of `@arkzen:file`.

## SECTION 32B - THE @arkzen:pkg BLOCKS

  YAML-only blocks use Shape A (a bare `*/` closes the comment, no `:end`). `source`, `test` and `readme` are code blocks: `:end` is required, with a YAML header when they need one (Shape B) and without (Shape C). The optional `:<id>` selects a package when the tatemono holds more than one; a block can also name its package with `package: <id>`.

  | Block | Shape | Purpose |
  |---|---|---|
  | `@arkzen:pkg:project[:id]` | A | Identity: `name`, `kind`, `version` (default `meta.version`), `description`, `license` (SPDX), `author`, `repository`, `homepage`, `bugs`, `keywords`, `visibility`, `workspace_only`, `runtime`, `targets: [npm, github, jsr, pypi, ...]`. Required. |
  | `@arkzen:pkg:target:<registry>[:id]` | A | Registry fields. Every registry in `targets` needs one. |
  | `@arkzen:pkg:exports[:id]` | A | `entries` (subpath to a source name, or `{ from: web:components:Name }` / `{ from: web:style:Name }`), `formats` (`esm`, `cjs`, `dts`), `bin` (command to source name; Python: `cli:main` is source `cli`, function `main`). |
  | `@arkzen:pkg:build[:id]` | A | npm only: `tool: tsdown`, `external`, `sourcemap`, `minify`, `clean`, `target`, `platform`, `include`. |
  | `@arkzen:pkg:verify[:id]` | A | `import: [symbols]` that must be exported, `run: [{ args, contains, exit, command }]` for commands, `type_check`, `install`, `pack_contents`, `max_size`, `license_check`. |
  | `@arkzen:pkg:sdk[:id]` | A | `languages: [ts, py]`, `client_name`, `base_url_env`, `auth: bearer\|none`, `include`, `exclude`, `style: class\|functions`, `retries`. |
  | `@arkzen:pkg:types[:id]` | A | `languages`, `from: api\|database\|both`, `include`, `exclude`. |
  | `@arkzen:pkg:validators[:id]` | A | `languages`, `include`, `exclude`, `emit_vectors` (ship the shared conformance vectors as the package's own test). |
  | `@arkzen:pkg:openapi[:id]` | A | `include`, `exclude`, `server_url`, `backend`, `include_docs_html`. |
  | `@arkzen:pkg:assets[:id]` | A | `include` (globs under `tatemonos/<name>/assets/`), `dest`, `index` (generate a module mapping names to paths). |
  | `@arkzen:pkg:template[:id]` | A | `dir` (default `template`, under `tatemonos/<name>/assets/`), `bin` (command name), `variables: [{ name, prompt, default }]`, `ignore`, `post_install` (printed, never run). |
  | `@arkzen:pkg:plugin[:id]` | A | `host` (vite, eslint, tailwind, rollup, webpack, esbuild, postcss, babel, prettier), `peer_range`, `name_prefix`, `entry`. |
  | `@arkzen:pkg:backend[:id]` | A | Reserved for kind `backend` (not implemented yet). |
  | `@arkzen:pkg:source:<lang>:<name>` | B / C | One source file in its own language (`ts`, `py`, ...). Header keys: `entry: true`, `path`, `ext`. |
  | `@arkzen:pkg:test:<lang>:<name>` | B / C | One test file. TypeScript tests run with `tsx --test`; Python tests run with `unittest` (or `pytest` when a test uses it) against the INSTALLED wheel. |
  | `@arkzen:pkg:readme[:id]` | C | README markdown. A minimal one is generated when omitted. |

  Registry fields (`pkg:target`):
  - `npm`: `name` (`@scope/name`), `access`, `tag`, `provenance`, `engines`, `side_effects`, `dependencies`, `peer_dependencies`, `optional_dependencies`, `dev_dependencies`.
  - `github` (GitHub Packages, an npm package scoped to its owner): `owner` (required), `name`; the package is published as `@owner/name` to `npm.pkg.github.com`. Set `repository` in `pkg:project`.
  - `jsr`: `name` must be `@scope/name`. TypeScript is shipped as written plus a `jsr.json`.
  - `pypi`: `name`, `requires_python`, `import_name` (default: the normalised name with `_`), `typed` (adds `py.typed`), `classifiers`, `dependencies` (map `name: ">=1"` or a list of requirement strings), `extras`, `entry_points`.

## SECTION 32C - KINDS AND REGISTRIES

  | Kind | What it makes | Registries | Language of the sources |
  |---|---|---|---|
  | `library` | Your own code | npm, github, jsr, pypi | `ts` / `py` source blocks |
  | `cli` | Commands (`exports bin`) | npm, github, pypi | `ts` / `py` |
  | `components` | React components and CSS (`exports entries` with `from: web:components:Name`) | npm, github | the tatemono's own web blocks |
  | `config` | Files shipped as written (`.js`, `.json`), no build | npm, github | `ts` blocks with `ext: js` or a `path:` |
  | `assets` | Files from `tatemonos/<name>/assets/`, byte for byte | npm, github | none (an optional generated index) |
  | `template` | An `npm create` style scaffolder | npm, github | none |
  | `plugin` | A bundler or linter plugin | npm, github | `ts` |
  | `sdk` | Typed HTTP client from `api`, `routes` and `auth` | npm, github (ts); pypi (py) | generated |
  | `types` | Types from `api` and `database` | npm, github (ts); pypi (py TypedDict) | generated |
  | `validators` | Validation rules as functions | npm, github (ts); pypi (py) | generated |
  | `openapi` | The OpenAPI 3.1 document | npm, github; pypi (package data) | generated |
  | `backend` | Installable backend module | not implemented | - |

  Which blocks a kind needs (R) or refuses (X) is checked by the validator: `library` R exports and source; `cli` R exports and source; `components` R exports; `config` R exports; `assets` R exports and assets; `template` R template, X exports; `plugin` R exports, source and plugin; `sdk` / `types` / `validators` / `openapi` R their own block. Every kind needs `project` and a `target` for each registry it lists.

  One tatemono can target several registries: `targets: [npm, pypi]` with `pkg:source:ts:*` and `pkg:source:py:*` blocks builds both from the same file. The npm build ignores the `py` sources and the PyPI build ignores the `ts` ones. For the derived kinds, `languages: [ts, py]` says which languages to generate; each build generates the one that matches its registry.

## SECTION 32D - WHAT IS CHECKED, AND GOTCHAS

  **Every build:** the package is installed from its packed archive into a throwaway project (a fresh virtual environment for Python) and imported there. The manifest is written from the files the build really produced.
  - `library` / `cli` / `plugin`: ES module and CommonJS imports, type declarations, `verify.import` symbols, `pkg:test` blocks, commands run from the installed package. Plugins also get a contract check (Vite: an object with a `name`; ESLint: `rules`, `configs` or `processors`).
  - `components`: type-checked against React's types, rendered with `react-dom/server`.
  - `assets`: every file is compared with its source by SHA-256; `template`: the scaffolder is run, placeholders must be filled, `.gitignore` must survive, a non-empty target must be refused.
  - `sdk`: every operation is called against a mock HTTP server (method, path, Authorization header, body, 422 becomes `ApiError`), plus a strict type check of typed calls.
  - `validators`: all 177 shared conformance vectors from `engine/backend/conformance/validation-vectors.json`, run against the installed package. `unique` and `exists` need a database and always pass here; the backend enforces them.
  - `types`: sample objects built from the schemas are type-checked. `openapi`: every `$ref` resolves and the operation count matches.

  **Gotchas**
  - A glob such as `**/*.svg` contains `*/` and ends the block comment early. Write `"**\/*.svg"` in double quotes (`\/` is a valid YAML escape for `/`).
  - A published package cannot import from the Pluffy stack (`@/arkzen/core`, the router adapter). The validator rejects it.
  - A Python package with one source block uses that source as `__init__.py`; with several, mark one `entry: true`, name one `__init__`, or set `exports entries "." <name>`.
  - Semver becomes PEP 440 for PyPI (`1.2.3-beta.1` is `1.2.3b1`); build metadata (`+x`) is dropped because PyPI rejects it.
  - Template folders store `.gitignore` as `_gitignore` inside the package (npm never packs `.gitignore`) and rename it on copy. Files matching `ignore` are not shipped.
  - Node APIs in an npm package need `"@types/node"` in `dev_dependencies`; `cli` packages get it automatically.
  - `include: [notes, auth]`: `auth` selects the generated auth routes when `meta.auth` is true.
  - Licenses with full text bundled: MIT, ISC, BSD-2-Clause, BSD-3-Clause, 0BSD, Unlicense. Any other SPDX id gets a placeholder LICENSE and a warning.

  **Real examples** live in `engine/package/fixtures/`: `greet-kit` (library), `greet-py`, `greet-both` (npm and PyPI from one file), `demo-cli`, `demo-py-cli`, `ui-kit` (components), `eslint-config-kit` (config), `brand-assets` (assets), `create-demo-app` (template), `vite-plugin-demo` (plugin), `greet-github`, `greet-jsr`, `notes-sdk`, `notes-types`, `notes-validators`, `notes-openapi`. Copy one folder into `tatemonos/` (same folder name) to try it, and delete the copy afterwards.

