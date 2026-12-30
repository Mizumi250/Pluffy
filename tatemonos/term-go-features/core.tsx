/* @arkzen:meta
name: term-go-features
version: 2.1.0
description: A command line program that uses every command feature
auth: false
*/

/* @arkzen:term:project
name: gofeatures
binary: gofeatures
mode: cli
runtimes: [go]
license: MIT
default_command: status
*/

/* @arkzen:term:runtime:go
framework: cobra
min_version: "1.21"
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

/* @arkzen:term:export
platforms: [linux-x64, linux-arm64, macos-arm64, windows-x64]
formats: [source, archive, single_binary, go_install]
completions: [bash, zsh]
man_page: true
*/

/* @arkzen:term:handler:go:status */
func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Data(term.Obj("ok", true, "version", "2.1.0"))
	return 0, nil
}
/* @arkzen:term:handler:go:status:end */

/* @arkzen:term:handler:go:sum */
import "fmt"

func Handler(ctx *term.Ctx) (int, error) {
	var total int64
	for _, n := range ctx.Arg("numbers").Ints() {
		total += n
	}
	ctx.Out.Line(fmt.Sprint(total))
	return 0, nil
}
/* @arkzen:term:handler:go:sum:end */

/* @arkzen:term:handler:go:greet */
import (
	"fmt"
	"strings"

	"gofeatures/scripts"
)

func Handler(ctx *term.Ctx) (int, error) {
	base := "hello, " + ctx.Arg("name").Str()
	text := base
	if ctx.Flag("shout").Bool() {
		text = scripts.Shout(base)
	}
	for i := int64(0); i < ctx.Flag("times").Int(); i++ {
		ctx.Out.Line(text)
	}
	if tags := ctx.Flag("tag").Strs(); len(tags) > 0 {
		ctx.Out.Line("tags: " + strings.Join(tags, ","))
	}
	ctx.Out.Line("style: " + ctx.Flag("style").Str())
	ctx.Out.Line(fmt.Sprintf("color: %t", ctx.Flag("color").Bool()))
	return 0, nil
}
/* @arkzen:term:handler:go:greet:end */

/* @arkzen:term:handler:go:upper */
import "strings"

func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Write(strings.ToUpper(ctx.Stdin.Read()))
	return 0, nil
}
/* @arkzen:term:handler:go:upper:end */

/* @arkzen:term:handler:go:fail */
func Handler(ctx *term.Ctx) (int, error) {
	return int(ctx.Flag("code").Int()), nil
}
/* @arkzen:term:handler:go:fail:end */

/* @arkzen:term:handler:go:die */
func Handler(ctx *term.Ctx) (int, error) {
	ctx.Err.Line("boom")
	return ctx.Exit(4)
}
/* @arkzen:term:handler:go:die:end */

/* @arkzen:term:handler:go:old */
func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Line("old")
	return 0, nil
}
/* @arkzen:term:handler:go:old:end */

/* @arkzen:term:handler:go:deploy */
func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Line("deploying to " + ctx.Flag("env").Str())
	return 0, nil
}
/* @arkzen:term:handler:go:deploy:end */

/* @arkzen:term:handler:go:people */
func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Data([]any{
		term.Obj("name", "Ada", "age", 36),
		term.Obj("name", "Grace", "age", 45),
	})
	return 0, nil
}
/* @arkzen:term:handler:go:people:end */

/* @arkzen:term:handler:go:db.migrate */
import "fmt"

func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Line(fmt.Sprintf("migrate dry=%t", ctx.Flag("dry-run").Bool()))
	return 0, nil
}
/* @arkzen:term:handler:go:db.migrate:end */

/* @arkzen:term:handler:go:db.seed.run */
func Handler(ctx *term.Ctx) (int, error) {
	ctx.Out.Line("seeded")
	return 0, nil
}
/* @arkzen:term:handler:go:db.seed.run:end */

/* @arkzen:term:script:go:text */
import "strings"

// Shout makes text capitals.
func Shout(text string) string {
	return strings.ToUpper(text)
}
/* @arkzen:term:script:go:text:end */

/* @arkzen:term:test:go:text */
import (
	"testing"

	"gofeatures/scripts"
)

func TestShoutMakesCapitals(t *testing.T) {
	if got := scripts.Shout("abc"); got != "ABC" {
		t.Fatalf("got %q", got)
	}
}
/* @arkzen:term:test:go:text:end */
