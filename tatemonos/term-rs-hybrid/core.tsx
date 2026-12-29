/* @arkzen:meta
name: term-rs-hybrid
version: 1.0.0
description: A book shelf with commands and a terminal UI over the same data
auth: false
*/

/* @arkzen:term:project
name: rshelf
binary: rshelf
mode: hybrid
runtimes: [rs]
min_size:
  width: 50
  height: 12
license: MIT
*/

/* @arkzen:term:runtime:rs
framework: ratatui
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

/* @arkzen:term:handler:rs:add */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let mut record = Json::object(vec![("title", ctx.arg("title").str().into())]);
    if ctx.flag("author").is_set() {
        record.set("author", ctx.flag("author").str());
    }
    match ctx.data("books")?.add(record) {
        Ok(saved) => {
            ctx.out.line(format!("added {}", saved.get("id").map(|id| id.str()).unwrap_or_default()));
            Ok(0)
        }
        Err(problems) => {
            ctx.err.line(problems.join(", "));
            ctx.exit(1)
        }
    }
}
/* @arkzen:term:handler:rs:add:end */

/* @arkzen:term:handler:rs:list */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let rows = ctx.data("books")?.find("", None);
    ctx.out.data(&Json::Array(rows));
    Ok(0)
}
/* @arkzen:term:handler:rs:list:end */
