/* @arkzen:meta
name: term-java-features
version: 2.1.0
description: A command line program that uses every command feature
auth: false
*/

/* @arkzen:term:project
name: javafeatures
binary: javafeatures
mode: cli
runtimes: [java]
license: MIT
default_command: status
*/

/* @arkzen:term:runtime:java
package_name: com.example.javafeatures
min_version: 17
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

/* @arkzen:term:handler:java:status */
static int run(Ctx ctx) {
    ctx.out.data(Obj.of("ok", true, "version", "2.1.0"));
    return 0;
}
/* @arkzen:term:handler:java:status:end */

/* @arkzen:term:handler:java:sum */
static int run(Ctx ctx) {
    long total = 0;
    for (long n : ctx.arg("numbers").longs()) total += n;
    ctx.out.line(Long.toString(total));
    return 0;
}
/* @arkzen:term:handler:java:sum:end */

/* @arkzen:term:handler:java:greet */
import java.util.List;

import com.example.javafeatures.scripts.Text;

static int run(Ctx ctx) {
    String base = "hello, " + ctx.arg("name").str();
    String text = ctx.flag("shout").asBool() ? Text.shout(base) : base;
    for (long i = 0; i < ctx.flag("times").asLong(); i++) ctx.out.line(text);
    List<String> tags = ctx.flag("tag").strs();
    if (!tags.isEmpty()) ctx.out.line("tags: " + String.join(",", tags));
    ctx.out.line("style: " + ctx.flag("style").str());
    ctx.out.line("color: " + ctx.flag("color").asBool());
    return 0;
}
/* @arkzen:term:handler:java:greet:end */

/* @arkzen:term:handler:java:upper */
static int run(Ctx ctx) {
    ctx.out.write(ctx.stdin.read().toUpperCase());
    return 0;
}
/* @arkzen:term:handler:java:upper:end */

/* @arkzen:term:handler:java:fail */
static int run(Ctx ctx) {
    return ctx.flag("code").asInt();
}
/* @arkzen:term:handler:java:fail:end */

/* @arkzen:term:handler:java:die */
static int run(Ctx ctx) {
    ctx.err.line("boom");
    return ctx.exit(4);
}
/* @arkzen:term:handler:java:die:end */

/* @arkzen:term:handler:java:old */
static int run(Ctx ctx) {
    ctx.out.line("old");
    return 0;
}
/* @arkzen:term:handler:java:old:end */

/* @arkzen:term:handler:java:deploy */
static int run(Ctx ctx) {
    ctx.out.line("deploying to " + ctx.flag("env").str());
    return 0;
}
/* @arkzen:term:handler:java:deploy:end */

/* @arkzen:term:handler:java:people */
import java.util.List;

static int run(Ctx ctx) {
    ctx.out.data(List.of(Obj.of("name", "Ada", "age", 36), Obj.of("name", "Grace", "age", 45)));
    return 0;
}
/* @arkzen:term:handler:java:people:end */

/* @arkzen:term:handler:java:db.migrate */
static int run(Ctx ctx) {
    ctx.out.line("migrate dry=" + ctx.flag("dry-run").asBool());
    return 0;
}
/* @arkzen:term:handler:java:db.migrate:end */

/* @arkzen:term:handler:java:db.seed.run */
static int run(Ctx ctx) {
    ctx.out.line("seeded");
    return 0;
}
/* @arkzen:term:handler:java:db.seed.run:end */

/* @arkzen:term:script:java:text */
/** Makes text capitals. */
public static String shout(String text) {
    return text.toUpperCase();
}
/* @arkzen:term:script:java:text:end */

/* @arkzen:term:test:java:text */
import com.example.javafeatures.scripts.Text;

static void testShoutMakesCapitals() {
    Check.equal(Text.shout("abc"), "ABC");
}
/* @arkzen:term:test:java:text:end */
