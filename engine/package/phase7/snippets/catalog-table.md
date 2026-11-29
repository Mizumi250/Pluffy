## Packages

A tatemono can describe a reusable package. `node mizumi.js export <name> package`
builds it, packs it and checks the installed archive. Kinds, keys and limits are in
[PLUFF_GUIDELINES_v14.md](./PLUFF_GUIDELINES_v14.md) (Part I).

| DSL marker | Purpose |
|---|---|
| `@arkzen:pkg:project[:id]` | Package identity: name, kind, version, license, registry targets. |
| `@arkzen:pkg:target:<registry>[:id]` | Registry-specific fields for `npm`, `github`, `jsr` or `pypi`. |
| `@arkzen:pkg:exports[:id]` | Public surface: entry points, output formats, commands. |
| `@arkzen:pkg:build[:id]` | Build options for npm packages. |
| `@arkzen:pkg:verify[:id]` | What the installed package must export and which commands must run. |
| `@arkzen:pkg:sdk[:id]` | Typed HTTP client generated from the `api`, `routes` and auth blocks. |
| `@arkzen:pkg:types[:id]` | Types generated from `api` and `database` blocks. |
| `@arkzen:pkg:validators[:id]` | Validation rules as functions, checked against the shared conformance vectors. |
| `@arkzen:pkg:openapi[:id]` | The OpenAPI 3.1 document as a package. |
| `@arkzen:pkg:assets[:id]` | Files from `tatemonos/<name>/assets/` shipped byte for byte. |
| `@arkzen:pkg:template[:id]` | A project template with an `npm create` style scaffolder. |
| `@arkzen:pkg:plugin[:id]` | Settings for a bundler or linter plugin package. |
| `@arkzen:pkg:backend[:id]` | Reserved for installable backend modules (not implemented yet). |
| `@arkzen:pkg:source:<lang>:<name>` | One source file of the package, written as is (code block, needs `:end`). |
| `@arkzen:pkg:test:<lang>:<name>` | One test file of the package (code block, needs `:end`). |
| `@arkzen:pkg:readme[:id]` | README markdown body (code block, needs `:end`). |

