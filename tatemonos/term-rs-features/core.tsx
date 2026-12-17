/* @arkzen:meta
name: term-rs-features
version: 2.1.0
description: A command line program that uses every command feature
auth: false
*/

/* @arkzen:term:project
name: rsfeatures
binary: rsfeatures
mode: cli
runtimes: [rs]
license: MIT
default_command: status
*/

/* @arkzen:term:runtime:rs
framework: clap
min_version: "1.74"
*/

/* @arkzen:term:command:status
description: Show the program status
output: json
examples:
  - cmd: status
    expect_stdout: '/"ok": true/'
*/

/* @arkzen:term:command:sum
description: Add whole numbers together
args:
  - name: numbers
    type: int
    required: true
    variadic: true
examples:
  - cmd: sum 1 2 3
    expect_stdout: "6"
  - cmd: sum 1 x
    expect_exit: 1
    expect_stderr: Expected a whole number
*/

/* @arkzen:term:command:greet
description: Greet someone
args:
  - name: name
    type: string
    default: world
flags:
  - name: shout
    short: s
    type: bool
  - name: times
    short: n
    type: int
    default: 1
  - name: tag
    type: string
    repeatable: true
  - name: style
    type: choice
    choices: [plain, fancy]
    default: plain
    env: GREET_STYLE
  - name: color
    type: bool
    default: true
examples:
  - cmd: greet
    expect_stdout: "hello, world"
  - cmd: greet --shout Ada
    expect_stdout: "HELLO, ADA"
  - cmd: greet -n 2 --tag a --tag b Ada
    expect_stdout: "tags: a,b"
  - cmd: greet --no-color
    expect_stdout: "color: false"
*/

/* @arkzen:term:command:upper
description: Print standard input in capitals
stdin: true
*/

/* @arkzen:term:command:fail
description: Exit with a code
flags:
  - name: code
    short: c
    type: int
    default: 3
exit_codes:
  0: nothing went wrong
  3: the default failure
examples:
  - cmd: fail
    expect_exit: 3
  - cmd: fail --code 7
    expect_exit: 7
*/

/* @arkzen:term:command:die
description: Stop with ctx.exit
examples:
  - cmd: die
    expect_exit: 4
    expect_stderr: boom
*/

/* @arkzen:term:command:old
description: An old command
hidden: true
deprecated: use status instead
examples:
  - cmd: old
    expect_stdout: old
    expect_stderr: deprecated
*/

/* @arkzen:term:command:deploy
description: Deploy to an environment
flags:
  - name: env
    type: choice
    choices: [staging, prod]
    required: true
exit_codes:
  0: deployed
  1: usage error
examples:
  - cmd: deploy --env prod
    expect_stdout: "deploying to prod"
  - cmd: deploy
    expect_exit: 1
    expect_stderr: required option
*/

/* @arkzen:term:command:people
description: List people
output: table
examples:
  - cmd: people
    expect_stdout: '/name +age/'
  - cmd: people --json
    expect_stdout: '/"name": "Ada"/'
*/

/* @arkzen:term:command:db
description: Database tools
builtin: help
*/

/* @arkzen:term:command:db.migrate
description: Run migrations
aliases: [m]
flags:
  - name: dry-run
    type: bool
examples:
  - cmd: db migrate --dry-run
    expect_stdout: "migrate dry=true"
  - cmd: db m
    expect_stdout: "migrate dry=false"
*/

/* @arkzen:term:command:db.seed
description: Seed data
builtin: help
*/

/* @arkzen:term:command:db.seed.run
description: Run the seeds
examples:
  - cmd: db seed run
    expect_stdout: seeded
*/

/* @arkzen:term:command:completion
description: Print the shell completion script
builtin: completion
*/

/* @arkzen:term:handler:rs:status */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.data(&Json::object(vec![("ok", true.into()), ("version", "2.1.0".into())]));
    Ok(0)
}
/* @arkzen:term:handler:rs:status:end */

/* @arkzen:term:handler:rs:sum */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let total: i64 = ctx.arg("numbers").i64s().iter().sum();
    ctx.out.line(total.to_string());
    Ok(0)
}
/* @arkzen:term:handler:rs:sum:end */

/* @arkzen:term:handler:rs:greet */
use crate::scripts::text::shout;

pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    let base = format!("hello, {}", ctx.arg("name").str());
    let text = if ctx.flag("shout").bool() { shout(&base) } else { base };
    for _ in 0..ctx.flag("times").i64() {
        ctx.out.line(&text);
    }
    let tags = ctx.flag("tag").strs();
    if !tags.is_empty() {
        ctx.out.line(format!("tags: {}", tags.join(",")));
    }
    ctx.out.line(format!("style: {}", ctx.flag("style").str()));
    ctx.out.line(format!("color: {}", ctx.flag("color").bool()));
    Ok(0)
}
/* @arkzen:term:handler:rs:greet:end */

/* @arkzen:term:handler:rs:upper */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.write(ctx.stdin.read().to_uppercase());
    Ok(0)
}
/* @arkzen:term:handler:rs:upper:end */

/* @arkzen:term:handler:rs:fail */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    Ok(ctx.flag("code").i64() as i32)
}
/* @arkzen:term:handler:rs:fail:end */

/* @arkzen:term:handler:rs:die */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.err.line("boom");
    ctx.exit(4)
}
/* @arkzen:term:handler:rs:die:end */

/* @arkzen:term:handler:rs:old */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.line("old");
    Ok(0)
}
/* @arkzen:term:handler:rs:old:end */

/* @arkzen:term:handler:rs:deploy */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.line(format!("deploying to {}", ctx.flag("env").str()));
    Ok(0)
}
/* @arkzen:term:handler:rs:deploy:end */

/* @arkzen:term:handler:rs:people */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.data(&Json::Array(vec![
        Json::object(vec![("name", "Ada".into()), ("age", 36.into())]),
        Json::object(vec![("name", "Grace".into()), ("age", 45.into())]),
    ]));
    Ok(0)
}
/* @arkzen:term:handler:rs:people:end */

/* @arkzen:term:handler:rs:db.migrate */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.line(format!("migrate dry={}", ctx.flag("dry-run").bool()));
    Ok(0)
}
/* @arkzen:term:handler:rs:db.migrate:end */

/* @arkzen:term:handler:rs:db.seed.run */
pub fn handler(ctx: &mut Ctx) -> Result<i32> {
    ctx.out.line("seeded");
    Ok(0)
}
/* @arkzen:term:handler:rs:db.seed.run:end */

/* @arkzen:term:script:rs:text */
pub fn shout(text: &str) -> String {
    text.to_uppercase()
}
/* @arkzen:term:script:rs:text:end */

/* @arkzen:term:test:rs:text */
use rsfeatures::scripts::text::shout;

#[test]
fn shout_makes_capitals() {
    assert_eq!(shout("abc"), "ABC");
}
/* @arkzen:term:test:rs:text:end */
