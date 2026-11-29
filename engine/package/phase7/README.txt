Pluffy Package plan, Phase 7: docs and editor tooling

Paste this zip at the repo root, then:   node engine/package/phase7/apply.mjs     (--dry to preview; safe to run twice)

It inserts small anchored edits, so changes other sessions made to the same files stay:
  PLUFF_GUIDELINES_v14.md   Part I (Sections 32, 32B, 32C, 32D), a quick lookup row, a table of contents entry, the Section 3 order list
  PLUFF_DSL_CATALOG.md      a "Packages" table
  README.md                 a "Package it" bullet
  PLUFFY_RUN_GUIDE.md       section 7B "Build a package"
  PLUFFY_PACKAGE_PLAN.md    the status line (what is done and what is not)
  vscode-extension/lib/snippets.js   completions for the pkg blocks, and closing tags for pkg:source / pkg:test / pkg:readme
If an anchor is missing it stops before writing anything and tells you which one.

After applying: reload the VS Code window to pick up the new completions. node tatemono-index.js --check reports the
guidelines as out of date even on a clean checkout (the generated Part H); run node mizumi.js index to refresh it.
Delete engine/package/phase7/ when you like.
