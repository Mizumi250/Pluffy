package __PKG__.term;

import java.util.List;

/** An option. */
public final class FlagSpec {
    final String name;
    final Ty ty;
    String shortName = "";
    boolean required;
    boolean repeatable;
    boolean negate;
    List<String> choices = List.of();
    String defaultText;
    String env = "";
    String help = "";

    public FlagSpec(String name, Ty ty) {
        this.name = name;
        this.ty = ty;
    }

    public FlagSpec shortName(String letter) { this.shortName = letter; return this; }
    public FlagSpec required() { this.required = true; return this; }
    public FlagSpec repeatable() { this.repeatable = true; return this; }
    /** A switch that is on unless --no-name is given. */
    public FlagSpec negate() { this.negate = true; return this; }
    public FlagSpec choices(String... values) { this.choices = List.of(values); return this; }
    public FlagSpec defaultValue(String text) { this.defaultText = text; return this; }
    public FlagSpec env(String name) { this.env = name; return this; }
    public FlagSpec help(String text) { this.help = text; return this; }
}
