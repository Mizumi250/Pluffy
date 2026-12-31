package __PKG__.term;

import java.util.ArrayList;
import java.util.List;

/** An argument or flag as the program received it. */
public final class Value {
    enum Kind { NONE, STR, INT, FLOAT, BOOL, LIST }

    static final Value NONE = new Value(Kind.NONE, "", 0, 0, false, List.of());

    final Kind kind;
    final String s;
    final long i;
    final double f;
    final boolean b;
    final List<Value> items;

    private Value(Kind kind, String s, long i, double f, boolean b, List<Value> items) {
        this.kind = kind;
        this.s = s;
        this.i = i;
        this.f = f;
        this.b = b;
        this.items = items;
    }

    static Value ofStr(String s) { return new Value(Kind.STR, s, 0, 0, false, List.of()); }
    static Value ofInt(long i) { return new Value(Kind.INT, "", i, 0, false, List.of()); }
    static Value ofFloat(double f) { return new Value(Kind.FLOAT, "", 0, f, false, List.of()); }
    static Value ofBool(boolean b) { return new Value(Kind.BOOL, "", 0, 0, b, List.of()); }
    static Value ofList(List<Value> items) { return new Value(Kind.LIST, "", 0, 0, false, List.copyOf(items)); }

    /** False when the value was not given and has no default. */
    public boolean isSet() { return kind != Kind.NONE; }

    /** The value as text. A list is joined with commas, and nothing is an empty string. */
    public String str() {
        switch (kind) {
            case STR: return s;
            case INT: return Long.toString(i);
            case FLOAT: return Json.number(f);
            case BOOL: return Boolean.toString(b);
            case LIST: {
                List<String> parts = new ArrayList<>();
                for (Value item : items) parts.add(item.str());
                return String.join(",", parts);
            }
            default: return "";
        }
    }

    /** The value as a whole number (0 when it is not one). */
    public long asLong() {
        switch (kind) {
            case INT: return i;
            case FLOAT: return (long) f;
            case BOOL: return b ? 1 : 0;
            case STR:
                try { return Long.parseLong(s.trim()); } catch (NumberFormatException e) { return 0; }
            default: return 0;
        }
    }

    public int asInt() { return (int) asLong(); }

    /** The value as a number (0 when it is not one). */
    public double asDouble() {
        switch (kind) {
            case FLOAT: return f;
            case INT: return i;
            case STR:
                try { return Double.parseDouble(s.trim()); } catch (NumberFormatException e) { return 0; }
            default: return 0;
        }
    }

    /** The value as true or false. */
    public boolean asBool() {
        switch (kind) {
            case BOOL: return b;
            case INT: return i != 0;
            case STR: return Parse.parseBool(s) == Boolean.TRUE;
            case LIST: return !items.isEmpty();
            default: return false;
        }
    }

    /** A list as its items. A single value is a list of one, and nothing is an empty list. */
    public List<Value> list() {
        if (kind == Kind.NONE) return List.of();
        if (kind == Kind.LIST) return items;
        return List.of(this);
    }

    public List<String> strs() {
        List<String> out = new ArrayList<>();
        for (Value v : list()) out.add(v.str());
        return out;
    }

    public List<Long> longs() {
        List<Long> out = new ArrayList<>();
        for (Value v : list()) out.add(v.asLong());
        return out;
    }

    public List<Double> doubles() {
        List<Double> out = new ArrayList<>();
        for (Value v : list()) out.add(v.asDouble());
        return out;
    }

    Object toJson() {
        switch (kind) {
            case STR: return s;
            case INT: return i;
            case FLOAT: return f;
            case BOOL: return b;
            case LIST: {
                List<Object> out = new ArrayList<>();
                for (Value v : items) out.add(v.toJson());
                return out;
            }
            default: return null;
        }
    }

    @Override
    public String toString() { return str(); }
}
