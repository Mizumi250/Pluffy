Pluffy Package plan, Phase 8: GUI cards for packages

Paste this zip at the repo root, then:   node engine/package/phase8/apply.mjs     (--dry to preview; safe to run twice)

Edits only gui/renderer/menu.js (cards are data; each one builds a `node mizumi.js ...` command line):
  Export package   node mizumi.js export <tatemono> package [--target=<registry>] [--no-verify]   (Ship it)
  Package tools    node mizumi.js deps install package                                              (Stacks)
  the "package" template in the New tatemono card

Rebuild or restart the GUI app to see the cards. Not run inside Electron here: the card definitions were loaded in
Node and their command lines checked. Delete engine/package/phase8/ when you like.
