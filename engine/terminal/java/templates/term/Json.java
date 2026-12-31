package __PKG__.term;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** JSON writing that matches JSON.stringify(value, null, 2). */
public final class Json {
    private Json() {}

    /** The value as JSON, two-space indented. */
    public static String pretty(Object value) {
        StringBuilder b = new StringBuilder();
        write(b, value, 0, true);
        return b.toString();
    }

    /** The value as JSON on one line. */
    public static String compact(Object value) {
        StringBuilder b = new StringBuilder();
        write(b, value, 0, false);
        return b.toString();
    }

    static String number(double d) {
        if (Double.isNaN(d) || Double.isInfinite(d)) return "null";
        if (d == Math.rint(d) && Math.abs(d) < 1e21) return new BigDecimal(d).toPlainString();
        String text = Double.toString(d);
        if (text.contains("E")) text = BigDecimal.valueOf(d).stripTrailingZeros().toPlainString();
        return text;
    }

    static String quote(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (int k = 0; k < s.length(); k++) {
            char c = s.charAt(k);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                case '\b': b.append("\\b"); break;
                case '\f': b.append("\\f"); break;
                default:
                    if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                    else b.append(c);
            }
        }
        return b.append('"').toString();
    }

    private static void pad(StringBuilder b, int level, boolean indent) {
        if (!indent) return;
        b.append('\n');
        for (int k = 0; k < level; k++) b.append("  ");
    }

    private static void write(StringBuilder b, Object v, int level, boolean indent) {
        if (v == null) { b.append("null"); return; }
        if (v instanceof Value) { write(b, ((Value) v).toJson(), level, indent); return; }
        if (v instanceof Boolean) { b.append(v); return; }
        if (v instanceof Double || v instanceof Float) { b.append(number(((Number) v).doubleValue())); return; }
        if (v instanceof Number) { b.append(v); return; }
        if (v instanceof CharSequence || v instanceof Character) { b.append(quote(v.toString())); return; }
        if (v instanceof Map) {
            Map<?, ?> map = (Map<?, ?>) v;
            if (map.isEmpty()) { b.append("{}"); return; }
            Map<?, ?> ordered = v instanceof java.util.LinkedHashMap ? map : sorted(map);
            b.append('{');
            boolean first = true;
            for (Map.Entry<?, ?> e : ordered.entrySet()) {
                if (!first) b.append(',');
                first = false;
                pad(b, level + 1, indent);
                b.append(quote(String.valueOf(e.getKey()))).append(':');
                if (indent) b.append(' ');
                write(b, e.getValue(), level + 1, indent);
            }
            pad(b, level, indent);
            b.append('}');
            return;
        }
        if (v instanceof Collection || v.getClass().isArray()) {
            List<Object> items = new ArrayList<>();
            if (v instanceof Collection) items.addAll((Collection<?>) v);
            else for (int k = 0; k < java.lang.reflect.Array.getLength(v); k++) items.add(java.lang.reflect.Array.get(v, k));
            if (items.isEmpty()) { b.append("[]"); return; }
            b.append('[');
            for (int k = 0; k < items.size(); k++) {
                if (k > 0) b.append(',');
                pad(b, level + 1, indent);
                write(b, items.get(k), level + 1, indent);
            }
            pad(b, level, indent);
            b.append(']');
            return;
        }
        b.append(quote(v.toString()));
    }

    private static Map<String, Object> sorted(Map<?, ?> map) {
        Map<String, Object> out = new TreeMap<>();
        for (Map.Entry<?, ?> e : map.entrySet()) out.put(String.valueOf(e.getKey()), e.getValue());
        return out;
    }
}
