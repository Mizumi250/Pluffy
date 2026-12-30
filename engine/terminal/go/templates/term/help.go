package term

import (
	"strings"
)

func usageLine(binary string, path []*Command) string {
	cmd := path[len(path)-1]
	parts := []string{binary}
	for _, c := range path[1:] {
		parts = append(parts, c.Name)
	}
	parts = append(parts, optionsTag(cmd)...)
	for i := range cmd.Args {
		parts = append(parts, argLabel(&cmd.Args[i]))
	}
	if len(cmd.Children) > 0 {
		parts = append(parts, "[COMMAND]")
	}
	return strings.Join(parts, " ")
}

func optionsTag(cmd *Command) []string { return []string{"[OPTIONS]"} }

type row struct{ left, right string }

func columns(rows []row) []string {
	width := 0
	for _, r := range rows {
		if len(r.left) > width {
			width = len(r.left)
		}
	}
	lines := make([]string, len(rows))
	for i, r := range rows {
		line := "  " + r.left
		if r.right != "" {
			line += strings.Repeat(" ", width-len(r.left)+2) + r.right
		}
		lines[i] = strings.TrimRight(line, " ")
	}
	return lines
}

func quoteDefault(f *FlagSpec) string {
	return f.Default
}

// help is the text --help prints for the last command of path.
func help(app *App, path []*Command) string {
	cmd := path[len(path)-1]
	isRoot := len(path) == 1
	var b strings.Builder
	about := app.Description
	if !isRoot {
		about = cmd.Help
		if cmd.IsDeprecated {
			about += " (deprecated)"
		}
	}
	if about != "" {
		b.WriteString(about + "\n\n")
	}
	b.WriteString("Usage: " + usageLine(app.Binary, path) + "\n")

	if len(cmd.Children) > 0 {
		var rows []row
		for _, child := range cmd.Children {
			if child.Hidden {
				continue
			}
			text := child.Help
			if child.IsDeprecated {
				text += " (deprecated)"
			}
			if len(child.Aliases) > 0 {
				text += " [aliases: " + strings.Join(child.Aliases, ", ") + "]"
			}
			rows = append(rows, row{child.Name, text})
		}
		if len(rows) > 0 {
			b.WriteString("\nCommands:\n" + strings.Join(columns(rows), "\n") + "\n")
		}
	}

	if len(cmd.Args) > 0 {
		var rows []row
		for i := range cmd.Args {
			a := &cmd.Args[i]
			text := a.Help
			if a.HasDefault {
				text = strings.TrimSpace(text + " [default: " + a.Default + "]")
			}
			if len(a.Choices) > 0 {
				text = strings.TrimSpace(text + " [possible values: " + strings.Join(a.Choices, ", ") + "]")
			}
			rows = append(rows, row{argLabel(a), text})
		}
		b.WriteString("\nArguments:\n" + strings.Join(columns(rows), "\n") + "\n")
	}

	var rows []row
	for i := range cmd.Flags {
		f := &cmd.Flags[i]
		left := "    "
		if f.Short != "" {
			left = "-" + f.Short + ", "
		}
		left += flagLabel(f)
		text := f.Help
		if f.HasDefault && f.Ty != Bool {
			text = strings.TrimSpace(text + " [default: " + quoteDefault(f) + "]")
		}
		if f.Env != "" {
			text = strings.TrimSpace(text + " [env: " + f.Env + "]")
		}
		if len(f.Choices) > 0 {
			text = strings.TrimSpace(text + " [possible values: " + strings.Join(f.Choices, ", ") + "]")
		}
		rows = append(rows, row{left, text})
		if f.Negate {
			rows = append(rows, row{"    --no-" + f.Name, "Turn off --" + f.Name})
		}
	}
	if cmd.Output != "" && cmd.flag("json") == nil {
		rows = append(rows, row{"    --json", "Print machine readable JSON"})
	}
	rows = append(rows, row{"-h, --help", "Print help"})
	if isRoot {
		rows = append(rows, row{"-V, --version", "Print the version"})
	}
	b.WriteString("\nOptions:\n" + strings.Join(columns(rows), "\n") + "\n")

	if cmd.After != "" {
		b.WriteString("\n" + cmd.After + "\n")
	}
	return b.String()
}
