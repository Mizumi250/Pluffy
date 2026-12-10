/* @arkzen:meta
name: term-py-data
version: 1.0.0
description: A task list that keeps its data and settings in files
auth: false
*/

/* @arkzen:term:project
name: pytasks
binary: pytasks
mode: cli
runtimes: [py]
license: MIT
*/

/* @arkzen:term:runtime:py
framework: click
*/

/* @arkzen:term:config
file: tasks.yaml
format: yaml
location: xdg
env_prefix: PYTASKS_
defaults:
  limit: 5
  greeting: hello
schema:
  limit: int
  loud: bool
flags_override: true
*/

/* @arkzen:term:data:tasks
storage: jsonl
file: tasks.jsonl
sort: title
fields:
  - name: title
    type: string
    required: true
    searchable: true
    sortable: true
  - name: done
    type: bool
    default: false
*/

/* @arkzen:term:command:add
description: Add a task
args:
  - name: title
    type: string
    required: true
examples:
  - cmd: add "buy milk"
    expect_stdout: added 1
*/

/* @arkzen:term:command:list
description: List tasks
flags:
  - name: limit
    type: int
  - name: find
    type: string
output: table
examples:
  - cmd: list
*/

/* @arkzen:term:command:done
description: Mark a task as done
args:
  - name: id
    type: int
    required: true
examples:
  - cmd: done 7
    expect_exit: 1
    expect_stderr: no task 7
*/

/* @arkzen:term:command:settings
description: Show the settings in effect
examples:
  - cmd: settings
    expect_stdout: '/"limit": 5/'
*/

/* @arkzen:term:handler:py:add */
def handler(ctx):
    result = ctx.data.tasks.add({"title": ctx.args.title})
    if not result.ok:
        ctx.err.line(", ".join(result.problems))
        ctx.exit(1)
    ctx.out.line(f"added {result.record['id']}")
/* @arkzen:term:handler:py:add:end */

/* @arkzen:term:handler:py:list */
def handler(ctx):
    limit = ctx.flags.limit if ctx.flags.limit is not None else ctx.config.limit
    ctx.out.data(ctx.data.tasks.find(ctx.flags.find or "")[:limit])
/* @arkzen:term:handler:py:list:end */

/* @arkzen:term:handler:py:done */
def handler(ctx):
    result = ctx.data.tasks.update(ctx.args.id, {"done": True})
    if not result.ok:
        ctx.err.line(f"no task {ctx.args.id}")
        ctx.exit(1)
    ctx.out.line(f"done {ctx.args.id}")
/* @arkzen:term:handler:py:done:end */

/* @arkzen:term:handler:py:settings */
def handler(ctx):
    ctx.out.json(ctx.config.as_dict())
/* @arkzen:term:handler:py:settings:end */
