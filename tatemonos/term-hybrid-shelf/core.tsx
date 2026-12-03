/* @arkzen:meta
name: term-hybrid-shelf
version: 1.0.0
description: A book shelf with commands and a terminal UI over the same data
auth: false
*/

/* @arkzen:term:project
name: hshelf
binary: hshelf
mode: hybrid
runtimes: [ts]
license: MIT
*/

/* @arkzen:term:runtime:ts
framework: ink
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

/* @arkzen:term:handler:ts:add */
export default function add({ args, flags, data, out, err, exit }) {
  const result = data.books.add({ title: args.title, ...(flags.author ? { author: flags.author } : {}) })
  if ('problems' in result) { err.line(result.problems.join(', ')); exit(1) }
  out.line(`added ${result.record.id}`)
}
/* @arkzen:term:handler:ts:add:end */

/* @arkzen:term:handler:ts:list */
export default function list({ data, out }) {
  out.data(data.books.find(''))
}
/* @arkzen:term:handler:ts:list:end */
