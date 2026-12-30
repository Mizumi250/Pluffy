package term

import (
	"io"
	"os"
	"strings"
	"unicode/utf8"
)

func cell(v any) string {
	switch x := v.(type) {
	case nil:
		return ""
	case string:
		return x
	case Value:
		return x.Str()
	case bool, int, int8, int16, int32, int64, uint, uint8, uint16, uint32, uint64, float32, float64:
		return Compact(x)
	}
	return Compact(v)
}

func rowGet(row any, key string) (any, bool) {
	switch r := row.(type) {
	case Object:
		return r.Get(key)
	case map[string]any:
		v, ok := r[key]
		return v, ok
	}
	return nil, false
}

func rowKeys(row any) []string {
	switch r := row.(type) {
	case Object:
		keys := make([]string, len(r))
		for i, p := range r {
			keys[i] = p.Key
		}
		return keys
	case map[string]any:
		o := Obj()
		for k, v := range r {
			o = append(o, Pair{k, v})
		}
		return rowKeys(o)
	}
	return nil
}

// FormatTable lays rows out as a plain text table. With no columns it uses every key, in the order they first appear.
func FormatTable(rows []any, columns ...string) string {
	cols := columns
	if len(cols) == 0 {
		seen := map[string]bool{}
		for _, row := range rows {
			for _, k := range rowKeys(row) {
				if !seen[k] {
					seen[k] = true
					cols = append(cols, k)
				}
			}
		}
	}
	if len(cols) == 0 {
		return ""
	}
	cells := make([][]string, len(rows))
	widths := make([]int, len(cols))
	for i, c := range cols {
		widths[i] = utf8.RuneCountInString(c)
	}
	for r, row := range rows {
		cells[r] = make([]string, len(cols))
		for i, c := range cols {
			v, _ := rowGet(row, c)
			cells[r][i] = cell(v)
			if n := utf8.RuneCountInString(cells[r][i]); n > widths[i] {
				widths[i] = n
			}
		}
	}
	line := func(values []string) string {
		parts := make([]string, len(values))
		for i, v := range values {
			parts[i] = v + strings.Repeat(" ", widths[i]-utf8.RuneCountInString(v))
		}
		return strings.TrimRight(strings.Join(parts, "  "), " ")
	}
	lines := []string{line(cols)}
	for _, r := range cells {
		lines = append(lines, line(r))
	}
	return strings.Join(lines, "\n") + "\n"
}

// Out is standard output.
type Out struct {
	w         io.Writer
	kind      string
	forceJSON bool
}

func (o *Out) put(text string) { _, _ = io.WriteString(o.w, text) }

// Line prints text and a newline.
func (o *Out) Line(text string) { o.put(text + "\n") }

// Write prints text as it is.
func (o *Out) Write(text string) { o.put(text) }

// JSON prints a value as indented JSON.
func (o *Out) JSON(v any) { o.put(Pretty(v) + "\n") }

// Table prints rows as a table.
func (o *Out) Table(rows []any, columns ...string) { o.put(FormatTable(rows, columns...)) }

// Data prints a value the way the command declares its output (json, table, lines or text). --json forces JSON.
func (o *Out) Data(v any) {
	if o.forceJSON || o.kind == "json" {
		o.JSON(v)
		return
	}
	switch items := v.(type) {
	case []any:
		switch o.kind {
		case "table":
			o.Table(items)
			return
		case "lines":
			for _, item := range items {
				o.Line(cell(item))
			}
			return
		}
	case []Object:
		list := make([]any, len(items))
		for i, item := range items {
			list[i] = item
		}
		o.Data(list)
		return
	case string:
		o.Line(items)
		return
	}
	o.JSON(v)
}

// ErrOut is standard error.
type ErrOut struct{ w io.Writer }

func (e *ErrOut) Line(text string)  { _, _ = io.WriteString(e.w, text+"\n") }
func (e *ErrOut) Write(text string) { _, _ = io.WriteString(e.w, text) }

// Stdin is standard input.
type Stdin struct {
	r     io.Reader
	IsTTY bool
}

// Read returns everything on standard input.
func (s *Stdin) Read() string {
	if s.r == nil {
		return ""
	}
	data, _ := io.ReadAll(s.r)
	return string(data)
}

func isTerminal(f *os.File) bool {
	info, err := f.Stat()
	return err == nil && info.Mode()&os.ModeCharDevice != 0
}
