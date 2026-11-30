/* @arkzen:meta
name: term-cli-data
version: 1.0.0
description: A task list that keeps its data and settings in files
auth: false
*/

/* @arkzen:term:project
name: tasks
binary: tasks
mode: cli
runtimes: [ts]
license: MIT
*/

/* @arkzen:term:runtime:ts
framework: commander
*/

/* @arkzen:term:config
file: tasks.yaml
format: yaml
location: xdg
env_prefix: TASKS_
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

/* @arkzen:term:handler:ts:add */
export default function add({ args, data, out, exit, err }) {
  const result = data.tasks.add({ title: args.title })
  if ('problems' in result) { err.line(result.problems.join(', ')); exit(1) }
  out.line(`added ${result.record.id}`)
}
/* @arkzen:term:handler:ts:add:end */

/* @arkzen:term:handler:ts:list */
export default function list({ flags, data, config, out }) {
  const limit = flags.limit ?? config.limit
  out.data(data.tasks.find(flags.find ?? '').slice(0, limit))
}
/* @arkzen:term:handler:ts:list:end */

/* @arkzen:term:handler:ts:done */
export default function done({ args, data, out, err, exit }) {
  const result = data.tasks.update(args.id, { done: true })
  if ('problems' in result) { err.line(`no task ${args.id}`); exit(1) }
  out.line(`done ${args.id}`)
}
/* @arkzen:term:handler:ts:done:end */

/* @arkzen:term:handler:ts:settings */
export default function settings({ config, out }) {
  out.json(config)
}
/* @arkzen:term:handler:ts:settings:end */
