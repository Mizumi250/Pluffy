/* @arkzen:meta
name: term-rs-data
version: 1.0.0
description: A task list that keeps its data and settings in files
auth: false
*/

/* @arkzen:term:project
name: rstasks
binary: rstasks
mode: cli
runtimes: [rs]
license: MIT
*/

/* @arkzen:term:runtime:rs
framework: clap
min_version: "1.74"
*/

/* @arkzen:term:config
file: rstasks.yaml
format: yaml
location: xdg
env_prefix: RSTASKS_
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

/* @arkzen:term:handler:rs:add */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let title = ctx.arg("title").str();
    let result = ctx.data("tasks")?.add(Json::object(vec![("title", title.into())]));
    match result {
        Ok(record) => {
            ctx.out.line(format!("added {}", record.get("id").map(|id| id.str()).unwrap_or_default()));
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
    let limit = if ctx.flag("limit").is_set() {
        ctx.flag("limit").i64()
    } else {
        ctx.config()?.get("limit").map(|v| v.i64()).unwrap_or(5)
    };
    let find = ctx.flag("find").str();
    let rows: Vec<Json> = ctx.data("tasks")?.find(&find, None).into_iter().take(limit.max(0) as usize).collect();
    ctx.out.data(&Json::Array(rows));
    Ok(0)
}
/* @arkzen:term:handler:rs:list:end */

/* @arkzen:term:handler:rs:done */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let id = ctx.arg("id").i64();
    let result = ctx.data("tasks")?.update(id, Json::object(vec![("done", true.into())]));
    match result {
        Ok(_) => {
            ctx.out.line(format!("done {}", id));
            Ok(0)
        }
        Err(_) => {
            ctx.err.line(format!("no task {}", id));
            ctx.exit(1)
        }
    }
}
/* @arkzen:term:handler:rs:done:end */

/* @arkzen:term:handler:rs:settings */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let config = ctx.config()?.clone();
    ctx.out.json(&config);
    Ok(0)
}
/* @arkzen:term:handler:rs:settings:end */
