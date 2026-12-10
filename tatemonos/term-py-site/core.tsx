/* @arkzen:meta
name: term-py-site
version: 1.0.0
description: Prompt-only site scaffolder
auth: false
*/

/* @arkzen:term:project
name: pycreate-site
binary: pycreate-site
mode: cli
runtimes: [py]
*/

/* @arkzen:term:prompt:site
steps:
  - id: name
    type: text
    message: Project name
    required: true
    validate:
      regex: "^[a-z][a-z0-9-]*$"
  - id: style
    type: select
    message: Pick a style
    choices: [plain, dark]
    default: plain
  - id: title
    type: text
    message: Page title
    when:
      style: dark
result: answers
fallback:
  name:
    flag: --name
    env: PYSITE_NAME
  style:
    flag: --style
*/

/* @arkzen:term:command:create
description: Create a new site
prompt: site
examples:
  - cmd: create --name demo
    expect_stdout: created demo/index.html
  - cmd: create --name demo --style dark
    expect_stdout: created demo/index.html
  - cmd: create --name Bad_Name
    expect_exit: 1
    expect_stderr: does not match
  - cmd: create
    expect_exit: 1
    expect_stderr: missing value for "name"
*/

/* @arkzen:term:assets
templates:
  - source: templates/index.html
    target: "{{name}}/index.html"
    variables: [name, style, title]
*/
