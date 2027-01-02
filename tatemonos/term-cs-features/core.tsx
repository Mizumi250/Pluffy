/* @arkzen:meta
name: term-cs-features
version: 2.1.0
description: A command line program that uses every command feature
auth: false
*/

/* @arkzen:term:project
name: csfeatures
binary: csfeatures
mode: cli
runtimes: [cs]
license: MIT
default_command: status
*/

/* @arkzen:term:runtime:cs
package_name: Example.CsFeatures
min_version: 8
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
formats: [source, archive]
completions: [bash, zsh]
man_page: true
*/

/* @arkzen:term:handler:cs:status */
static int Run(Ctx ctx)
{
    ctx.Out.Data(Obj.Of("ok", true, "version", "2.1.0"));
    return 0;
}
/* @arkzen:term:handler:cs:status:end */

/* @arkzen:term:handler:cs:sum */
static int Run(Ctx ctx)
{
    long total = 0;
    foreach (long n in ctx.Arg("numbers").Longs()) total += n;
    ctx.Out.Line(total.ToString());
    return 0;
}
/* @arkzen:term:handler:cs:sum:end */

/* @arkzen:term:handler:cs:greet */
using Example.CsFeatures.Scripts;

static int Run(Ctx ctx)
{
    string text = "hello, " + ctx.Arg("name").Str();
    if (ctx.Flag("shout").AsBool()) text = Text.Shout(text);
    for (long i = 0; i < ctx.Flag("times").AsLong(); i++) ctx.Out.Line(text);
    List<string> tags = ctx.Flag("tag").Strs();
    if (tags.Count > 0) ctx.Out.Line("tags: " + string.Join(",", tags));
    ctx.Out.Line("style: " + ctx.Flag("style").Str());
    ctx.Out.Line("color: " + ctx.Flag("color").Str());
    return 0;
}
/* @arkzen:term:handler:cs:greet:end */

/* @arkzen:term:handler:cs:upper */
static int Run(Ctx ctx)
{
    ctx.Out.Write(ctx.Stdin.Read().ToUpperInvariant());
    return 0;
}
/* @arkzen:term:handler:cs:upper:end */

/* @arkzen:term:handler:cs:fail */
static int Run(Ctx ctx)
{
    return ctx.Flag("code").AsInt();
}
/* @arkzen:term:handler:cs:fail:end */

/* @arkzen:term:handler:cs:die */
static int Run(Ctx ctx)
{
    ctx.Err.Line("boom");
    return ctx.Exit(4);
}
/* @arkzen:term:handler:cs:die:end */

/* @arkzen:term:handler:cs:old */
static int Run(Ctx ctx)
{
    ctx.Out.Line("old");
    return 0;
}
/* @arkzen:term:handler:cs:old:end */

/* @arkzen:term:handler:cs:deploy */
static int Run(Ctx ctx)
{
    ctx.Out.Line("deploying to " + ctx.Flag("env").Str());
    return 0;
}
/* @arkzen:term:handler:cs:deploy:end */

/* @arkzen:term:handler:cs:people */
static int Run(Ctx ctx)
{
    ctx.Out.Data(new List<Obj> { Obj.Of("name", "Ada", "age", 36), Obj.Of("name", "Grace", "age", 45) });
    return 0;
}
/* @arkzen:term:handler:cs:people:end */

/* @arkzen:term:handler:cs:db.migrate */
static int Run(Ctx ctx)
{
    ctx.Out.Line("migrate dry=" + ctx.Flag("dry-run").Str());
    return 0;
}
/* @arkzen:term:handler:cs:db.migrate:end */

/* @arkzen:term:handler:cs:db.seed.run */
static int Run(Ctx ctx)
{
    ctx.Out.Line("seeded");
    return 0;
}
/* @arkzen:term:handler:cs:db.seed.run:end */

/* @arkzen:term:script:cs:text */
/// <summary>Makes text capitals.</summary>
public static string Shout(string text)
{
    return text.ToUpperInvariant();
}
/* @arkzen:term:script:cs:text:end */

/* @arkzen:term:test:cs:text */
using Example.CsFeatures.Scripts;

static void TestShoutMakesCapitals()
{
    Check.Equal(Text.Shout("abc"), "ABC");
}
/* @arkzen:term:test:cs:text:end */
