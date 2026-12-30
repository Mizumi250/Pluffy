package term

import (
	"fmt"
	"strings"
)

// usageError is a mistake in how the program was called. It is printed as "error: ..." and exits with 1.
type usageError struct{ message string }

func (e *usageError) Error() string { return e.message }

func usage(format string, args ...any) *usageError { return &usageError{fmt.Sprintf(format, args...)} }

const tryHelp = "\n\nFor more information, try '--help'."

func valueName(name string) string { return strings.ToUpper(strings.ReplaceAll(name, "-", "_")) }

func flagLabel(f *FlagSpec) string {
	if f.Ty == Bool {
		return "--" + f.Name
	}
	return "--" + f.Name + " <" + valueName(f.Name) + ">"
}

func argLabel(a *ArgSpec) string {
	name := valueName(a.Name)
	switch {
	case a.Variadic && a.Required:
		return "<" + name + ">..."
	case a.Variadic:
		return "[" + name + "]..."
	case a.Required:
		return "<" + name + ">"
	}
	return "[" + name + "]"
}

// convert checks one piece of text against a type and a list of choices.
func convert(ty Ty, choices []string, text, label string) (Value, error) {
	if len(choices) > 0 {
		for _, c := range choices {
			if c == text {
				return str(text), nil
			}
		}
		return Value{}, usage("invalid value '%s' for '%s'\n  [possible values: %s]", text, label, strings.Join(choices, ", "))
	}
	switch ty {
	case Int:
		n, ok := parseInt(text)
		if !ok {
			return Value{}, usage("invalid value '%s' for '%s': Expected a whole number.", text, label)
		}
		return Value{kind: kInt, i: n}, nil
	case Float:
		n, ok := parseFloat(text)
		if !ok {
			return Value{}, usage("invalid value '%s' for '%s': Expected a number.", text, label)
		}
		return Value{kind: kFloat, f: n}, nil
	case Bool:
		b, ok := parseBool(text)
		if !ok {
			return Value{}, usage("invalid value '%s' for '%s': Expected true or false.", text, label)
		}
		return Value{kind: kBool, b: b}, nil
	}
	return str(text), nil
}

func splitTags(text string) []string {
	var out []string
	for _, p := range strings.Split(text, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

func looksNegativeNumber(token string) bool {
	if len(token) < 2 || token[0] != '-' {
		return false
	}
	c := token[1]
	return c >= '0' && c <= '9' || (c == '.' && len(token) > 2 && token[2] >= '0' && token[2] <= '9')
}

func (c *Command) find(name string) *Command {
	for _, child := range c.Children {
		if child.Name == name {
			return child
		}
		for _, a := range child.Aliases {
			if a == name {
				return child
			}
		}
	}
	return nil
}

func (c *Command) flag(long string) *FlagSpec {
	for i := range c.Flags {
		if c.Flags[i].Name == long {
			return &c.Flags[i]
		}
	}
	return nil
}

func (c *Command) shortFlag(short string) *FlagSpec {
	for i := range c.Flags {
		if c.Flags[i].Short != "" && c.Flags[i].Short == short {
			return &c.Flags[i]
		}
	}
	return nil
}

// what a parse decided
type outcome struct {
	path    []*Command // the commands walked, outermost first
	help    bool
	version bool
	args    map[string]Value
	flags   map[string]Value
	json    bool
}

// parse reads the command line. root holds the program's own commands.
func parse(app *App, argv []string, env func(string) (string, bool)) (*outcome, error) {
	root := &Command{Name: app.Binary, Children: app.Commands}
	cur := root
	out := &outcome{path: []*Command{root}}

	var positionals []string
	given := map[string][]string{} // flag name -> values as typed ("" for a switch)
	switches := map[string]bool{}  // a --no-x switch seen
	onlyPositional := false

	reset := func() {
		positionals = nil
		given = map[string][]string{}
		switches = map[string]bool{}
	}

	setFlag := func(f *FlagSpec, value string, hasValue bool) error {
		if f.Ty == Bool {
			if hasValue {
				return usage("unexpected value '%s' for '--%s' found; no more were expected", value, f.Name)
			}
			given[f.Name] = append(given[f.Name], "true")
			return nil
		}
		given[f.Name] = append(given[f.Name], value)
		return nil
	}

	for i := 0; i < len(argv); i++ {
		tok := argv[i]
		switch {
		case onlyPositional:
			positionals = append(positionals, tok)
		case tok == "--":
			onlyPositional = true
		case tok == "-h" || tok == "--help":
			out.help = true
			return out, nil
		case (tok == "-V" || tok == "--version") && cur == root:
			out.version = true
			return out, nil
		case strings.HasPrefix(tok, "--"):
			name, value, hasValue := strings.Cut(tok[2:], "=")
			if f := cur.flag(name); f != nil {
				if f.Ty != Bool && !hasValue {
					if i+1 >= len(argv) {
						return nil, usage("a value is required for '%s' but none was supplied%s", flagLabel(f), tryHelp)
					}
					i++
					value = argv[i]
				}
				if err := setFlag(f, value, hasValue); err != nil {
					return nil, err
				}
				continue
			}
			if strings.HasPrefix(name, "no-") {
				if f := cur.flag(name[3:]); f != nil && f.Negate {
					if hasValue {
						return nil, usage("unexpected value '%s' for '--%s' found; no more were expected", value, name)
					}
					switches[f.Name] = true
					delete(given, f.Name)
					continue
				}
			}
			if name == "json" && cur.Output != "" && cur.flag("json") == nil {
				out.json = true
				continue
			}
			return nil, usage("unexpected argument '--%s' found%s", name, tryHelp)
		case len(tok) > 1 && tok[0] == '-' && !looksNegativeNumber(tok):
			shorts := tok[1:]
			for len(shorts) > 0 {
				s := shorts[:1]
				shorts = shorts[1:]
				f := cur.shortFlag(s)
				if f == nil {
					return nil, usage("unexpected argument '-%s' found%s", s, tryHelp)
				}
				if f.Ty == Bool {
					if err := setFlag(f, "", false); err != nil {
						return nil, err
					}
					continue
				}
				value := strings.TrimPrefix(shorts, "=")
				if shorts == "" {
					if i+1 >= len(argv) {
						return nil, usage("a value is required for '%s' but none was supplied%s", flagLabel(f), tryHelp)
					}
					i++
					value = argv[i]
				}
				given[f.Name] = append(given[f.Name], value)
				break
			}
		default:
			if len(cur.Children) > 0 && len(positionals) == 0 {
				child := cur.find(tok)
				if child == nil {
					return nil, usage("unrecognized subcommand '%s'%s", tok, tryHelp)
				}
				cur = child
				out.path = append(out.path, child)
				reset()
				continue
			}
			positionals = append(positionals, tok)
		}
	}

	out.args = map[string]Value{}
	out.flags = map[string]Value{}
	if cur == root {
		return out, nil
	}

	// positional arguments
	var missing []string
	used := 0
	for k := range cur.Args {
		a := &cur.Args[k]
		label := argLabel(a)
		if a.Variadic {
			var items []Value
			for ; used < len(positionals); used++ {
				v, err := convert(a.Ty, a.Choices, positionals[used], label)
				if err != nil {
					return nil, err
				}
				items = append(items, v)
			}
			if len(items) == 0 && a.Required {
				missing = append(missing, label)
			}
			out.args[a.Name] = list(items)
			continue
		}
		if used < len(positionals) {
			v, err := convert(a.Ty, a.Choices, positionals[used], label)
			if err != nil {
				return nil, err
			}
			used++
			out.args[a.Name] = v
			continue
		}
		switch {
		case a.HasDefault:
			v, err := convert(a.Ty, a.Choices, a.Default, label)
			if err != nil {
				return nil, err
			}
			out.args[a.Name] = v
		case a.Required:
			missing = append(missing, label)
		}
	}
	if used < len(positionals) {
		return nil, usage("unexpected argument '%s' found%s", positionals[used], tryHelp)
	}

	// options: typed value, then the environment, then the default
	var missingFlags []string
	for k := range cur.Flags {
		f := &cur.Flags[k]
		label := flagLabel(f)
		values := given[f.Name]
		fromEnv := false
		if len(values) == 0 && f.Env != "" && !switches[f.Name] {
			if v, ok := env(f.Env); ok && v != "" {
				values, fromEnv = []string{v}, true
			}
		}
		switch {
		case f.Ty == Bool:
			on := f.Negate && !switches[f.Name]
			if len(values) > 0 {
				if fromEnv {
					b, ok := parseBool(values[0])
					if !ok {
						return nil, usage("invalid value '%s' for '%s': Expected true or false.", values[0], label)
					}
					on = b
				} else {
					on = true
				}
			}
			out.flags[f.Name] = Value{kind: kBool, b: on}
		case f.Repeatable || f.Ty == Tags:
			var items []Value
			for _, raw := range values {
				parts := []string{raw}
				if f.Ty == Tags {
					parts = splitTags(raw)
				}
				for _, p := range parts {
					v, err := convert(tagType(f.Ty), f.Choices, p, label)
					if err != nil {
						return nil, err
					}
					items = append(items, v)
				}
			}
			if len(items) == 0 && f.HasDefault {
				for _, p := range splitTags(f.Default) {
					v, err := convert(tagType(f.Ty), f.Choices, p, label)
					if err != nil {
						return nil, err
					}
					items = append(items, v)
				}
			}
			if len(items) == 0 && f.Required {
				missingFlags = append(missingFlags, label)
			}
			out.flags[f.Name] = list(items)
		default:
			text, ok := "", false
			if len(values) > 0 {
				text, ok = values[len(values)-1], true
			} else if f.HasDefault {
				text, ok = f.Default, true
			}
			if !ok {
				if f.Required {
					missingFlags = append(missingFlags, label)
				}
				continue
			}
			v, err := convert(f.Ty, f.Choices, text, label)
			if err != nil {
				return nil, err
			}
			out.flags[f.Name] = v
		}
	}
	if len(missingFlags) > 0 {
		return nil, usage("required option not specified: %s%s", strings.Join(missingFlags, ", "), tryHelp)
	}
	if len(missing) > 0 {
		return nil, usage("missing required argument: %s%s", strings.Join(missing, ", "), tryHelp)
	}
	return out, nil
}

func tagType(ty Ty) Ty {
	if ty == Tags {
		return Str
	}
	return ty
}
