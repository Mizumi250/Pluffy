Pluffy Package plan, Phase 10: the export wizard offers "Package"

Paste this zip at the repo root, then:   node engine/package/phase10/apply.mjs     (--dry to preview; safe to run twice)

`node mizumi.js export` with no arguments lists your tatemonos and then the platforms each one can be exported for.
A tatemono with an @arkzen:pkg:project block now gets a "Package" entry: it builds, packs and verifies its packages
(the same as `node mizumi.js export <tatemono> package`). Edits mizumi.js and PLUFFY_RUN_GUIDE.md with small anchored
insertions. Needs the package tools: node mizumi.js deps install package. Delete engine/package/phase10/ when you like.
