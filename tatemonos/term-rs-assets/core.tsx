/* @arkzen:meta
name: term-rs-assets
version: 1.0.0
description: A scaffolder with nested templates, a binary asset and the assets API
auth: false
*/

/* @arkzen:term:project
name: rsbuilder
binary: rsbuilder
mode: cli
runtimes: [rs]
*/

/* @arkzen:term:prompt:make
steps:
  - id: dir
    type: text
    message: Folder
    default: out
  - id: title
    type: text
    message: Title
    default: Hello
  - id: tags
    type: multiselect
    message: Tags
    choices: [a, b, c]
    default: [a]
result: answers
fallback:
  dir:
    flag: --dir
  title:
    flag: --title
  tags:
    flag: --tags
*/

/* @arkzen:term:command:make
description: Write the project files
prompt: make
examples:
  - cmd: make --no-input
    expect_stdout: created out/page.txt
  - cmd: make --no-input --dir ../evil
    expect_exit: 1
    expect_stderr: outside the current folder
*/

/* @arkzen:term:command:assets
description: List the assets, or show the size of one
args:
  - name: name
    type: string
examples:
  - cmd: assets
    expect_stdout: static/logo.bin
  - cmd: assets templates/page.txt
    expect_stdout: "/^\\d+ bytes/"
  - cmd: assets nope.txt
    expect_exit: 1
    expect_stderr: no such asset
*/

/* @arkzen:term:assets
include:
  - static/**
templates:
  - source: templates/page.txt
    target: "{{dir}}/page.txt"
    variables: [title, tags, dir]
  - source: templates/sub/deep.txt
    target: "{{dir}}/sub/{{ title }}.txt"
    variables: [title, dir]
  - source: static/logo.bin
    target: "{{dir}}/logo.bin"
    variables: [dir]
*/

/* @arkzen:term:handler:rs:assets */
use crate::assets::{asset_names, read_asset};

pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let name = ctx.arg("name").str();
    if name.is_empty() {
        for asset in asset_names() {
            ctx.out.line(asset);
        }
        return Ok(0);
    }
    let bytes = read_asset(&name)?;
    ctx.out.line(format!("{} bytes", bytes.len()));
    Ok(0)
}
/* @arkzen:term:handler:rs:assets:end */
