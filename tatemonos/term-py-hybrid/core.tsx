/* @arkzen:meta
name: term-py-hybrid
version: 1.0.0
description: A book shelf with commands and a terminal UI over the same data
auth: false
*/

/* @arkzen:term:project
name: hshelf
binary: hshelf
mode: hybrid
runtimes: [py]
license: MIT
*/

/* @arkzen:term:runtime:py
framework: textual
*/

/* @arkzen:term:data:books
storage: json
file: books.json
sort: title
fields:
  - name: title
    type: string
    required: true
    searchable: true
    sortable: true
  - name: author
    type: string
*/

/* @arkzen:term:command:add
description: Add a book
args:
  - name: title
    type: string
    required: true
flags:
  - name: author
    short: a
    type: string
examples:
  - cmd: add Dune --author Herbert
    expect_stdout: added 1
*/

/* @arkzen:term:command:list
description: List the books
output: table
examples:
  - cmd: list
*/

/* @arkzen:term:screen:main
title: Shelf
layout: split
size: [3, 2]
panes:
  - widget: table
    data: books
    columns: [title, author]
    keymap: main
    focus: 1
  - widget: form
    data: books
    focus: 2
*/

/* @arkzen:term:keymap:main
actions:
  new: [n]
  edit: [e, enter]
  delete: [d]
  search: ["/"]
  quit: [q]
*/

/* @arkzen:term:handler:py:add */
def handler(ctx):
    record = {"title": ctx.args.title}
    if ctx.flags.author:
        record["author"] = ctx.flags.author
    result = ctx.data.books.add(record)
    if not result.ok:
        ctx.err.line(", ".join(result.problems))
        ctx.exit(1)
    ctx.out.line(f"added {result.record['id']}")
/* @arkzen:term:handler:py:add:end */

/* @arkzen:term:handler:py:list */
def handler(ctx):
    ctx.out.data(ctx.data.books.find(""))
/* @arkzen:term:handler:py:list:end */
