package __PKG__.term;

import java.util.List;

/** A positional argument. */
public final class ArgSpec {
    final String name;
    final Ty ty;
    boolean required;
    boolean variadic;
    List<String> choices = List.of();
    String defaultText;
    String help = "";

    public ArgSpec(String name, Ty ty) {
        this.name = name;
        this.ty = ty;
    }

    public ArgSpec required() { this.required = true; return this; }
    public ArgSpec variadic() { this.variadic = true; return this; }
    public ArgSpec choices(String... values) { this.choices = List.of(values); return this; }
    public ArgSpec defaultValue(String text) { this.defaultText = text; return this; }
    public ArgSpec help(String text) { this.help = text; return this; }
}
