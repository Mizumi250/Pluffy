## SECTION 32E - FREE FILES IN A PACKAGE (@arkzen:file)

  A package tatemono can carry hand-written files, the same freedom the game and web DSLs have: any text file, any language, for the custom things the generated parts do not cover (a CHANGELOG, a TypeScript helper your source imports, a Python data file, an extra config, docs). The block is the normal one:

  ```
  /* @arkzen:file:helper
  path: src/helper.ts
  registry: npm
  */
  export const shout = (text: string): string => text.toUpperCase() + '!'
  /* @arkzen:file:helper:end */
  ```

  - **`path`** is relative to the package folder (`projects/package/<tatemono>/<package-id>/<registry>/`). A leading `/` or a `{package}/` prefix mean the same folder. `{frontend}`, `{app}`, `{desktop}` and `{backend}` are not available in a package.
  - **`package:`** names the package when the tatemono holds more than one (required then). **`registry:`** is one registry or a list (`npm`, `github`, `jsr`, `pypi`, `crates`, `go`, `maven`, `nuget`, `packagist`); without it the file goes to every registry of the package.
  - **`ship:`** `true` or `false`: is the file inside the published archive? Default: not for paths under `src/`, `test/`, `tests/`; yes for everything else. npm gets it in the `files` list, PyPI in the sdist (files inside `src/<import_name>/` are in the wheel), JSR in `publish.include`, crates.io in `include`. A file that is not shipped still sits in the build folder.
  - **When it is written:** after the generator wrote its own files and before the build. A TypeScript helper in `src/` is therefore part of the build and type check, and a free file with the same path as a generated one (for example `README.md` or `tsconfig.json`) replaces it and is reported as a warning. Always overwrites.
  - **Nothing is written unless every block is valid.** Ids and paths are unique per registry. Paths cannot escape the package (`..`, drive letters, null bytes), cannot touch `.git`, `node_modules`, `.env*`, `dist`, `build`, `target`, `__pycache__` or `.venv`, and cannot replace the manifest the tool derives from the build (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`, `composer.json`, `jsr.json`, `*.csproj`, `*.nuspec`, `PLUFFY_REPORT.json`; the same names are fine in a sub-folder).
  - **The web watcher leaves these blocks alone.** In a tatemono that has an `@arkzen:pkg:project` block the watcher only checks the paths and writes nothing, so they never land in `custom/`.
  - Do not put other `@arkzen:` markers inside a file body.

  Example: `engine/package/fixtures/greet-free` (an npm helper, a Python helper and data file, a changelog, a guide, a file that is not shipped).

## SECTION 32F - crates.io, GO, MAVEN CENTRAL, NUGET AND PACKAGIST

  These five registries build `library` packages from `@arkzen:pkg:source:<lang>` blocks (`rs`, `go`, `java`, `cs`, `php`) and `@arkzen:pkg:test:<lang>` blocks. One tatemono can build all of them: `engine/package/fixtures/greet-all` makes the same helper for seven registries.

  | Registry | Layout written | `pkg:target` keys |
  |---|---|---|
  | `crates` | `Cargo.toml`, `src/lib.rs` (the entry source), `src/<name>.rs`, `tests/<name>.rs` | `name`, `edition`, `rust_version`, `dependencies`, `dev_dependencies`, `features`, `categories` |
  | `go` | `go.mod`, `<name>.go` and `<name>_test.go` at the module root | `module_path` (required), `major_version`, `go_version`, `dependencies` |
  | `maven` | `pom.xml`, `src/main/java/<package>/<Class>.java`, `src/test/java/...` (JUnit 5 added) | `group_id`, `artifact_id` (required), `java_version`, `packaging`, `name`, `url`, `dependencies` (`group:artifact:version[:scope]`) |
  | `nuget` | `src/<id>.csproj`, `src/<name>.cs`, and `tests/<id>.Tests.csproj` (xUnit) when there are tests | `name` (the package id), `target_framework` or `target_frameworks`, `authors`, `tags`, `dependencies` |
  | `packagist` | `composer.json` (PSR-4 `Vendor\Package\` to `src/`), `src/<Class>.php`, `tests/`, `phpunit.xml.dist` | `name` (`vendor/package`), `php`, `require`, `require_dev`, `namespace` |

  **What is checked, and what is not.**
  - **Always:** the manifest parses (TOML, XML or JSON), the registry's name rules, every file sits where the registry expects it (Go package clauses agree, Java `package` lines match their folders, PHP files declare the PSR-4 namespace), and every `verify.import` symbol is declared in a source (a `pub` item, a capitalised Go identifier, a public Java, C# or PHP type).
  - **Only when the language's tool is installed** (`cargo`, `go`, `mvn`, `dotnet`, `php` with `composer`): build, test, pack, and a throwaway project that depends on the result. Without the tool the step is reported `UNVERIFIED`. The code for those toolchain steps was written without these tools available to the author, so treat the first run on a machine that has them as the real test, and report anything that fails.
  - Pluffy never tags, pushes, signs or uploads. Go and Packagist publish from a git tag, Maven Central needs a signed release (the generated `pom.xml` has a `release` profile for it) and your credentials, NuGet needs `dotnet nuget push` with your key, crates.io needs `cargo publish` with your token.
  - `verify.import` can name symbols per registry or language, because the names differ (Go exports `Greet`, Java has the class `Greeter`): `import: { default: [greet], go: [Greet], java: [Greeter] }`. A registry key wins over a language key, which wins over `default`.

