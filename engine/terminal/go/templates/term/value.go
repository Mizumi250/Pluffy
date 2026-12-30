package term

import (
	"strconv"
	"strings"
)

type kind int

const (
	kNone kind = iota
	kStr
	kInt
	kFloat
	kBool
	kList
)

// Value is an argument or flag as the program received it.
type Value struct {
	kind kind
	s    string
	i    int64
	f    float64
	b    bool
	list []Value
}

// IsSet is false when the value was not given and has no default.
func (v Value) IsSet() bool { return v.kind != kNone }

// Str is the value as text. A list is joined with commas, and nothing is an empty string.
func (v Value) Str() string {
	switch v.kind {
	case kStr:
		return v.s
	case kInt:
		return strconv.FormatInt(v.i, 10)
	case kFloat:
		return strconv.FormatFloat(v.f, 'g', -1, 64)
	case kBool:
		return strconv.FormatBool(v.b)
	case kList:
		parts := make([]string, len(v.list))
		for i, item := range v.list {
			parts[i] = item.Str()
		}
		return strings.Join(parts, ",")
	}
	return ""
}

// Int is the value as a whole number (0 when it is not one).
func (v Value) Int() int64 {
	switch v.kind {
	case kInt:
		return v.i
	case kFloat:
		return int64(v.f)
	case kBool:
		if v.b {
			return 1
		}
	case kStr:
		n, _ := strconv.ParseInt(strings.TrimSpace(v.s), 10, 64)
		return n
	}
	return 0
}

// Float is the value as a number (0 when it is not one).
func (v Value) Float() float64 {
	switch v.kind {
	case kFloat:
		return v.f
	case kInt:
		return float64(v.i)
	case kStr:
		n, _ := strconv.ParseFloat(strings.TrimSpace(v.s), 64)
		return n
	}
	return 0
}

// Bool is the value as true or false.
func (v Value) Bool() bool {
	switch v.kind {
	case kBool:
		return v.b
	case kInt:
		return v.i != 0
	case kStr:
		b, ok := parseBool(v.s)
		return ok && b
	case kList:
		return len(v.list) > 0
	}
	return false
}

// List is a list as its items. A single value is a list of one, and nothing is an empty list.
func (v Value) List() []Value {
	switch v.kind {
	case kNone:
		return nil
	case kList:
		return append([]Value(nil), v.list...)
	}
	return []Value{v}
}

func (v Value) Strs() []string {
	items := v.List()
	out := make([]string, len(items))
	for i, item := range items {
		out[i] = item.Str()
	}
	return out
}

func (v Value) Ints() []int64 {
	items := v.List()
	out := make([]int64, len(items))
	for i, item := range items {
		out[i] = item.Int()
	}
	return out
}

func (v Value) Floats() []float64 {
	items := v.List()
	out := make([]float64, len(items))
	for i, item := range items {
		out[i] = item.Float()
	}
	return out
}

func parseBool(text string) (bool, bool) {
	switch strings.ToLower(strings.TrimSpace(text)) {
	case "true", "yes", "1", "on":
		return true, true
	case "false", "no", "0", "off":
		return false, true
	}
	return false, false
}

func parseInt(text string) (int64, bool) {
	t := strings.TrimSpace(text)
	body := t
	if strings.HasPrefix(body, "+") || strings.HasPrefix(body, "-") {
		body = body[1:]
	}
	if body == "" {
		return 0, false
	}
	for _, c := range body {
		if c < '0' || c > '9' {
			return 0, false
		}
	}
	n, err := strconv.ParseInt(t, 10, 64)
	return n, err == nil
}

func parseFloat(text string) (float64, bool) {
	n, err := strconv.ParseFloat(strings.TrimSpace(text), 64)
	if err != nil || n != n || n > 1.7976931348623157e308 || n < -1.7976931348623157e308 {
		return 0, false
	}
	return n, true
}

func str(s string) Value       { return Value{kind: kStr, s: s} }
func list(items []Value) Value { return Value{kind: kList, list: items} }
