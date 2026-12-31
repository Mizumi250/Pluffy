package __PKG__.term;

import java.util.ArrayList;
import java.util.List;

/** One command or subcommand. */
public final class Command {
    final String name;
    final String path;
    final String help;
    List<String> aliases = List.of();
    boolean hidden;
    boolean deprecated;
    String deprecatedNote = "";
    String after = "";
    List<ArgSpec> args = List.of();
    List<FlagSpec> flags = List.of();
    String output = "";
    List<Command> children = new ArrayList<>();
    CommandHandler handler;

    public Command(String name, String path, String help) {
        this.name = name;
        this.path = path;
        this.help = help;
    }

    public Command aliases(String... values) { this.aliases = List.of(values); return this; }
    public Command hidden() { this.hidden = true; return this; }
    public Command deprecated(String note) { this.deprecated = true; this.deprecatedNote = note; return this; }
    public Command after(String text) { this.after = text; return this; }
    public Command args(ArgSpec... specs) { this.args = List.of(specs); return this; }
    public Command flags(FlagSpec... specs) { this.flags = List.of(specs); return this; }
    public Command output(String kind) { this.output = kind; return this; }
    public Command children(Command... commands) { this.children = new ArrayList<>(List.of(commands)); return this; }
    public Command handler(CommandHandler fn) { this.handler = fn; return this; }

    Command find(String word) {
        for (Command child : children) {
            if (child.name.equals(word) || child.aliases.contains(word)) return child;
        }
        return null;
    }

    FlagSpec flag(String longName) {
        for (FlagSpec f : flags) if (f.name.equals(longName)) return f;
        return null;
    }

    FlagSpec shortFlag(String letter) {
        for (FlagSpec f : flags) if (!f.shortName.isEmpty() && f.shortName.equals(letter)) return f;
        return null;
    }
}
