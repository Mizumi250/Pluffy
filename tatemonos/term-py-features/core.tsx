/* @arkzen:meta
name: term-py-features
version: 2.1.0
description: A command line program that uses every command feature
auth: false
*/

/* @arkzen:term:project
name: pyfeatures
binary: pyfeatures
mode: cli
runtimes: [py]
license: MIT
default_command: status
*/

/* @arkzen:term:runtime:py
framework: typer
min_version: "3.10"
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

/* @arkzen:term:handler:py:status */
def handler(ctx):
    ctx.out.data({"ok": True, "version": "2.1.0"})
/* @arkzen:term:handler:py:status:end */

/* @arkzen:term:handler:py:sum */
def handler(ctx):
    ctx.out.line(str(sum(ctx.args.numbers)))
/* @arkzen:term:handler:py:sum:end */

/* @arkzen:term:handler:py:greet */
from ..scripts.text import shout


def handler(ctx):
    base = f"hello, {ctx.args.name}"
    text = shout(base) if ctx.flags.shout else base
    for _ in range(ctx.flags.times):
        ctx.out.line(text)
    if ctx.flags.tag:
        ctx.out.line("tags: " + ",".join(ctx.flags.tag))
    ctx.out.line(f"style: {ctx.flags.style}")
    ctx.out.line(f"color: {str(ctx.flags.color).lower()}")
/* @arkzen:term:handler:py:greet:end */

/* @arkzen:term:handler:py:upper */
def handler(ctx):
    ctx.out.write(ctx.stdin.read().upper())
/* @arkzen:term:handler:py:upper:end */

/* @arkzen:term:handler:py:fail */
def handler(ctx):
    return ctx.flags.code
/* @arkzen:term:handler:py:fail:end */

/* @arkzen:term:handler:py:die */
def handler(ctx):
    ctx.err.line("boom")
    ctx.exit(4)
/* @arkzen:term:handler:py:die:end */

/* @arkzen:term:handler:py:old */
def handler(ctx):
    ctx.out.line("old")
/* @arkzen:term:handler:py:old:end */

/* @arkzen:term:handler:py:deploy */
def handler(ctx):
    ctx.out.line(f"deploying to {ctx.flags.env}")
/* @arkzen:term:handler:py:deploy:end */

/* @arkzen:term:handler:py:people */
def handler(ctx):
    ctx.out.data([{"name": "Ada", "age": 36}, {"name": "Grace", "age": 45}])
/* @arkzen:term:handler:py:people:end */

/* @arkzen:term:handler:py:db.migrate */
def handler(ctx):
    ctx.out.line(f"migrate dry={str(ctx.flags.dry_run).lower()}")
/* @arkzen:term:handler:py:db.migrate:end */

/* @arkzen:term:handler:py:db.seed.run */
def handler(ctx):
    ctx.out.line("seeded")
/* @arkzen:term:handler:py:db.seed.run:end */

/* @arkzen:term:script:py:text */
def shout(text: str) -> str:
    return text.upper()
/* @arkzen:term:script:py:text:end */

/* @arkzen:term:test:py:text */
from pyfeatures.scripts.text import shout


def test_shout_makes_capitals():
    assert shout("abc") == "ABC"
/* @arkzen:term:test:py:text:end */
