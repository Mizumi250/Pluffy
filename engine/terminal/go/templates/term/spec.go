package term

import "io"

// Handler is what a command runs. It returns the exit code, or an error that is printed as "error: message" (exit code 1).
type Handler func(ctx *Ctx) (int, error)

// Ty is the type of an argument or flag.
type Ty int

const (
	Str Ty = iota
	Int
	Float
	Bool
	Tags
)

// ArgSpec is a positional argument.
type ArgSpec struct {
	Name       string
	Ty         Ty
	Required   bool
	Variadic   bool
	Choices    []string
	Default    string
	HasDefault bool
	Help       string
}

// FlagSpec is an option.
type FlagSpec struct {
	Name       string
	Short      string
	Ty         Ty
	Required   bool
	Repeatable bool
	Choices    []string
	Default    string
	HasDefault bool
	Env        string
	Help       string
	// A switch that is on unless --no-<name> is given.
	Negate bool
}

// Command is one command or subcommand.
type Command struct {
	Name         string
	Path         string
	Help         string
	Aliases      []string
	Hidden       bool
	Deprecated   string
	IsDeprecated bool
	After        string
	Args         []ArgSpec
	Flags        []FlagSpec
	Output       string
	Children     []*Command
	Handler      Handler
}

// App is the whole program.
type App struct {
	Binary         string
	Version        string
	Description    string
	Commands       []*Command
	DefaultCommand string
}

// Ctx is what a handler gets.
type Ctx struct {
	Command string
	Out     *Out
	Err     *ErrOut
	Stdin   *Stdin
	args    map[string]Value
	flags   map[string]Value
	env     func(string) (string, bool)
}

// Arg returns a positional argument by name. One that was not given and has no default is not set.
func (c *Ctx) Arg(name string) Value { return c.args[name] }

// Flag returns an option by name.
func (c *Ctx) Flag(name string) Value { return c.flags[name] }

// Env returns an environment variable, or an empty string.
func (c *Ctx) Env(name string) string {
	v, _ := c.env(name)
	return v
}

// Exit ends the command with an exit code: return ctx.Exit(4).
func (c *Ctx) Exit(code int) (int, error) { return code, nil }

// Streams are the program's input and output, which tests can replace.
type Streams struct {
	Stdin  io.Reader
	Stdout io.Writer
	Stderr io.Writer
	Env    func(string) (string, bool)
	IsTTY  bool
}
