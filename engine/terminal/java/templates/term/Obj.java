package __PKG__.term;

import java.util.LinkedHashMap;

/** A JSON object that keeps the order its keys were written in: Obj.of("name", "Ada", "age", 36). */
public final class Obj extends LinkedHashMap<String, Object> {
    private static final long serialVersionUID = 1L;

    public static Obj of(Object... pairs) {
        Obj out = new Obj();
        for (int i = 0; i + 1 < pairs.length; i += 2) out.put(String.valueOf(pairs[i]), pairs[i + 1]);
        return out;
    }

    /** put that returns the object, so keys can be chained. */
    public Obj with(String key, Object value) {
        put(key, value);
        return this;
    }
}
