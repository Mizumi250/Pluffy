package __PKG__.term;

import java.io.PrintStream;
import java.util.ArrayList;
import java.util.List;

/** Standard output. */
public final class Out {
    private final PrintStream w;
    private final String kind;
    private final boolean forceJson;

    Out(PrintStream w, String kind, boolean forceJson) {
        this.w = w;
        this.kind = kind;
        this.forceJson = forceJson;
    }

    /** Prints text and a newline. */
    public void line(String text) { w.print(text + "\n"); }

    /** Prints text as it is. */
    public void write(String text) { w.print(text); }

    /** Prints a value as indented JSON. */
    public void json(Object value) { w.print(Json.pretty(value) + "\n"); }

    /** Prints rows (maps) as a table. */
    public void table(List<?> rows, String... columns) { w.print(Table.format(rows, columns)); }

    /** Prints a value the way the command declares its output (json, table, lines or text). --json forces JSON. */
    public void data(Object value) {
        if (forceJson || kind.equals("json")) { json(value); return; }
        if (value instanceof List) {
            List<?> items = (List<?>) value;
            if (kind.equals("table")) { table(items); return; }
            if (kind.equals("lines")) {
                List<String> lines = new ArrayList<>();
                for (Object item : items) lines.add(Table.cell(item));
                for (String l : lines) line(l);
                return;
            }
        }
        if (value instanceof CharSequence) { line(value.toString()); return; }
        json(value);
    }
}
