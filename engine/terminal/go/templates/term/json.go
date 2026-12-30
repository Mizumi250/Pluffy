package term

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"
)

// Pair is one key and value of an Object.
type Pair struct {
	Key   string
	Value any
}

// Object is a JSON object that keeps the order its keys were written in.
type Object []Pair

// Obj builds an Object from alternating keys and values: term.Obj("name", "Ada", "age", 36).
func Obj(pairs ...any) Object {
	out := make(Object, 0, len(pairs)/2)
	for i := 0; i+1 < len(pairs); i += 2 {
		out = append(out, Pair{Key: fmt.Sprint(pairs[i]), Value: pairs[i+1]})
	}
	return out
}

// Get returns the value for a key.
func (o Object) Get(key string) (any, bool) {
	for _, p := range o {
		if p.Key == key {
			return p.Value, true
		}
	}
	return nil, false
}

// Pretty is the value as JSON, two-space indented like JSON.stringify(value, null, 2).
func Pretty(v any) string {
	var b strings.Builder
	writeJSON(&b, v, 0, true)
	return b.String()
}

// Compact is the value as JSON on one line.
func Compact(v any) string {
	var b strings.Builder
	writeJSON(&b, v, 0, false)
	return b.String()
}

func quote(s string) string {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(s)
	return strings.TrimRight(buf.String(), "\n")
}

func pad(b *strings.Builder, level int, indent bool) {
	if !indent {
		return
	}
	b.WriteByte('\n')
	b.WriteString(strings.Repeat("  ", level))
}

func writeJSON(b *strings.Builder, v any, level int, indent bool) {
	switch x := v.(type) {
	case nil:
		b.WriteString("null")
	case bool:
		b.WriteString(strconv.FormatBool(x))
	case string:
		b.WriteString(quote(x))
	case int:
		b.WriteString(strconv.Itoa(x))
	case int8, int16, int32, int64, uint, uint8, uint16, uint32, uint64:
		b.WriteString(fmt.Sprint(x))
	case float32:
		writeJSON(b, float64(x), level, indent)
	case float64:
		if math.IsNaN(x) || math.IsInf(x, 0) {
			b.WriteString("null")
		} else {
			out, _ := json.Marshal(x)
			b.Write(out)
		}
	case Value:
		writeJSON(b, x.toAny(), level, indent)
	case Object:
		if len(x) == 0 {
			b.WriteString("{}")
			return
		}
		b.WriteByte('{')
		for i, p := range x {
			if i > 0 {
				b.WriteByte(',')
			}
			pad(b, level+1, indent)
			b.WriteString(quote(p.Key))
			b.WriteByte(':')
			if indent {
				b.WriteByte(' ')
			}
			writeJSON(b, p.Value, level+1, indent)
		}
		pad(b, level, indent)
		b.WriteByte('}')
	case map[string]any:
		keys := make([]string, 0, len(x))
		for k := range x {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		o := make(Object, 0, len(keys))
		for _, k := range keys {
			o = append(o, Pair{k, x[k]})
		}
		writeJSON(b, o, level, indent)
	case []any:
		if len(x) == 0 {
			b.WriteString("[]")
			return
		}
		b.WriteByte('[')
		for i, item := range x {
			if i > 0 {
				b.WriteByte(',')
			}
			pad(b, level+1, indent)
			writeJSON(b, item, level+1, indent)
		}
		pad(b, level, indent)
		b.WriteByte(']')
	case []Object:
		items := make([]any, len(x))
		for i, o := range x {
			items[i] = o
		}
		writeJSON(b, items, level, indent)
	case []string:
		items := make([]any, len(x))
		for i, s := range x {
			items[i] = s
		}
		writeJSON(b, items, level, indent)
	default:
		// anything else (a struct, a typed slice) goes through encoding/json and is read back in order
		raw, err := json.Marshal(x)
		if err != nil {
			b.WriteString("null")
			return
		}
		var back any
		dec := json.NewDecoder(bytes.NewReader(raw))
		dec.UseNumber()
		if dec.Decode(&back) != nil {
			b.WriteString("null")
			return
		}
		writeJSON(b, fromDecoded(back), level, indent)
	}
}

func fromDecoded(v any) any {
	switch x := v.(type) {
	case json.Number:
		if n, err := x.Int64(); err == nil {
			return n
		}
		f, _ := x.Float64()
		return f
	case []any:
		for i := range x {
			x[i] = fromDecoded(x[i])
		}
		return x
	case map[string]any:
		for k := range x {
			x[k] = fromDecoded(x[k])
		}
		return x
	}
	return v
}

func (v Value) toAny() any {
	switch v.kind {
	case kStr:
		return v.s
	case kInt:
		return v.i
	case kFloat:
		return v.f
	case kBool:
		return v.b
	case kList:
		items := make([]any, len(v.list))
		for i, item := range v.list {
			items[i] = item.toAny()
		}
		return items
	}
	return nil
}
