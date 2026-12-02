  **In package tatemonos**

  `@arkzen:file` also works next to `@arkzen:pkg:*` blocks (Part I, Section 32E). The package builder writes the files INTO the package (`projects/package/<tatemono>/<package-id>/<registry>/`) and the web watcher only checks them and writes nothing, so they never land in `custom/`.

  - `path` is relative to the package folder; `{package}/` and a leading `/` mean the same folder. The other tokens are not available.
  - Optional header keys: `package:` (several packages), `registry:` (one registry or a list), `ship:` (is it inside the published archive).
  - Written after the generator's own files and before the build; a free file with the same path as a generated one replaces it (reported). Manifests (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`, `composer.json`, ...) cannot be replaced.

