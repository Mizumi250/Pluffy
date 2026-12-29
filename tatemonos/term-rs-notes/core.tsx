/* @arkzen:meta
name: term-rs-notes
version: 1.0.0
description: Notes in a terminal, with two screens (Rust)
auth: false
*/

/* @arkzen:term:project
name: rsnotes
binary: rsnotes
mode: tui
runtimes: [rs]
alt_screen: false
unicode: ascii
color: 16
*/

/* @arkzen:term:runtime:rs
framework: ratatui
*/

/* @arkzen:term:data:notes
storage: jsonl
file: notes.jsonl
soft_delete: true
sort: title
fields:
  - name: title
    type: string
    required: true
    searchable: true
    sortable: true
  - name: body
    type: text
  - name: pinned
    type: bool
    sortable: true
  - name: tags
    type: tags
  - name: due
    type: date
  - name: count
    type: int
    validate:
      min: 0
      max: 9
seed:
  - title: First note
    body: Hello from the seed
  - title: Another note
    body: Second body
    pinned: true
*/

/* @arkzen:term:screen:main
title: Notes
layout: rows
size: [2, 1]
panes:
  - widget: list
    data: notes
    columns: [title, due]
    focus: 1
  - widget: text
    data: notes
    bind: body
    focus: 2
*/

/* @arkzen:term:screen:edit
title: Edit notes
layout: columns
size: [3, 2]
panes:
  - widget: table
    data: notes
    columns: [title, pinned, count]
    focus: 1
  - widget: form
    data: notes
    focus: 2
*/

/* @arkzen:term:keymap
actions:
  quit: [q]
  next_screen: ["]"]
  prev_screen: ["["]
  new: [n]
  edit: [e]
  delete: [d]
  search: ["/"]
  sort: [s]
*/
