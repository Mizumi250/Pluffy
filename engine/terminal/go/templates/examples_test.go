// Generated: runs the program the way a user would.
package tests

import (
	"bytes"
	"os"
	"regexp"
	"strings"
	"testing"

	"__MODULE__/cli"
	"__MODULE__/term"
)

const binary = __BINARY__
const version = __VERSION__

type example struct {
	label                string
	args                 []string
	expectExit           int
	stdout, stderr       string
	hasStdout, hasStderr bool
}

var examples = []example{
__EXAMPLES__
}

func run(args ...string) (int, string, string) {
	var out, errOut bytes.Buffer
	code := cli.App().Run(args, term.Streams{Stdin: strings.NewReader(""), Stdout: &out, Stderr: &errOut, Env: os.LookupEnv})
	return code, out.String(), errOut.String()
}

// An expectation written as /pattern/ is a regular expression, anything else is a substring.
func matches(text, expectation string) bool {
	if len(expectation) > 2 && strings.HasPrefix(expectation, "/") && strings.HasSuffix(expectation, "/") {
		return regexp.MustCompile(expectation[1 : len(expectation)-1]).MatchString(text)
	}
	return strings.Contains(text, expectation)
}

func TestHelpPrintsTheUsage(t *testing.T) {
	code, out, _ := run("--help")
	if code != 0 || !strings.Contains(out, binary) {
		t.Fatalf("exit %d: %s", code, out)
	}
}

func TestVersionPrintsTheVersion(t *testing.T) {
	code, out, _ := run("--version")
	if code != 0 || strings.TrimSpace(out) != version {
		t.Fatalf("exit %d: %q", code, out)
	}
}

func TestExamples(t *testing.T) {
	for _, e := range examples {
		code, out, errOut := run(e.args...)
		if code != e.expectExit {
			t.Errorf("%s: exit code %d, expected %d. stdout: %s stderr: %s", e.label, code, e.expectExit, out, errOut)
		}
		if e.hasStdout && !matches(out, e.stdout) {
			t.Errorf("%s: stdout did not match %s: %s", e.label, e.stdout, out)
		}
		if e.hasStderr && !matches(errOut, e.stderr) {
			t.Errorf("%s: stderr did not match %s: %s", e.label, e.stderr, errOut)
		}
	}
}
