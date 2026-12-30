package term

import (
	"fmt"
	"io"
	"os"
	"strings"
)

// Main runs the program with the real input and output and returns its exit code.
func (a *App) Main() int {
	return a.Run(os.Args[1:], Streams{Stdin: os.Stdin, Stdout: os.Stdout, Stderr: os.Stderr, Env: os.LookupEnv, IsTTY: isTerminal(os.Stdin)})
}

// Run runs the program with the given arguments (without the program name) and returns its exit code.
func (a *App) Run(argv []string, s Streams) (code int) {
	if s.Stdout == nil {
		s.Stdout = io.Discard
	}
	if s.Stderr == nil {
		s.Stderr = io.Discard
	}
	if s.Env == nil {
		s.Env = func(string) (string, bool) { return "", false }
	}
	stdout := func(text string) { _, _ = io.WriteString(s.Stdout, text) }
	stderr := func(text string) { _, _ = io.WriteString(s.Stderr, text) }

	if len(argv) == 0 && a.DefaultCommand != "" {
		argv = strings.Split(a.DefaultCommand, ".")
	}
	res, err := parse(a, argv, s.Env)
	if err != nil {
		stderr("error: " + err.Error() + "\n")
		return 1
	}
	if res.version {
		stdout(a.Version + "\n")
		return 0
	}
	if res.help {
		stdout(help(a, res.path))
		return 0
	}
	cmd := res.path[len(res.path)-1]
	if cmd.Handler == nil {
		stdout(help(a, res.path))
		return 0
	}
	if cmd.IsDeprecated {
		note := ""
		if cmd.Deprecated != "" {
			note = ": " + cmd.Deprecated
		}
		stderr(fmt.Sprintf("warning: the command \"%s\" is deprecated%s\n", cmd.Path, note))
	}
	ctx := &Ctx{
		Command: cmd.Path,
		Out:     &Out{w: s.Stdout, kind: cmd.Output, forceJSON: res.json},
		Err:     &ErrOut{w: s.Stderr},
		Stdin:   &Stdin{r: s.Stdin, IsTTY: s.IsTTY},
		args:    res.args,
		flags:   res.flags,
		env:     s.Env,
	}
	if _, debug := s.Env("DEBUG"); !debug {
		defer func() {
			if r := recover(); r != nil {
				stderr(fmt.Sprintf("error: %v\n", r))
				code = 1
			}
		}()
	}
	exit, herr := cmd.Handler(ctx)
	if herr != nil {
		stderr("error: " + herr.Error() + "\n")
		return 1
	}
	return exit
}

// Errorf makes an error a handler can return: it is printed as "error: message" and the program exits with 1.
func Errorf(format string, a ...any) error { return fmt.Errorf(format, a...) }
