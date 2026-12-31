package __PKG__.term;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Plain text tables. */
public final class Table {
    private Table() {}

    static String cell(Object v) {
        if (v == null) return "";
        if (v instanceof CharSequence) return v.toString();
        if (v instanceof Value) return ((Value) v).str();
        return Json.compact(v);
    }

    /** Lays rows (maps) out as a table. With no columns it uses every key, in the order they first appear. */
    public static String format(List<?> rows, String... columns) {
        List<String> cols = new ArrayList<>(List.of(columns));
        if (cols.isEmpty()) {
            Set<String> seen = new LinkedHashSet<>();
            for (Object row : rows) if (row instanceof Map) for (Object k : ((Map<?, ?>) row).keySet()) seen.add(String.valueOf(k));
            cols.addAll(seen);
        }
        if (cols.isEmpty()) return "";
        int[] widths = new int[cols.size()];
        for (int k = 0; k < cols.size(); k++) widths[k] = cols.get(k).codePointCount(0, cols.get(k).length());
        List<String[]> cells = new ArrayList<>();
        for (Object row : rows) {
            String[] line = new String[cols.size()];
            for (int k = 0; k < cols.size(); k++) {
                Object v = row instanceof Map ? ((Map<?, ?>) row).get(cols.get(k)) : null;
                line[k] = cell(v);
                widths[k] = Math.max(widths[k], line[k].codePointCount(0, line[k].length()));
            }
            cells.add(line);
        }
        StringBuilder out = new StringBuilder();
        out.append(line(cols.toArray(new String[0]), widths)).append('\n');
        for (String[] line : cells) out.append(line(line, widths)).append('\n');
        return out.toString();
    }

    private static String line(String[] values, int[] widths) {
        StringBuilder b = new StringBuilder();
        for (int k = 0; k < values.length; k++) {
            if (k > 0) b.append("  ");
            b.append(values[k]);
            int missing = widths[k] - values[k].codePointCount(0, values[k].length());
            for (int m = 0; m < missing; m++) b.append(' ');
        }
        int end = b.length();
        while (end > 0 && b.charAt(end - 1) == ' ') end--;
        return b.substring(0, end);
    }
}
