package __PKG__.term;

import java.util.Map;
import java.util.function.Function;

/** What a handler gets. */
public final class Ctx {
    /** The command's full name, such as db.migrate. */
    public final String command;
    public final Out out;
    public final ErrOut err;
    public final Stdin stdin;
    private final Map<String, Value> args;
    private final Map<String, Value> flags;
    private final Function<String, String> env;

    Ctx(String command, Out out, ErrOut err, Stdin stdin, Map<String, Value> args, Map<String, Value> flags, Function<String, String> env) {
        this.command = command;
        this.out = out;
        this.err = err;
        this.stdin = stdin;
        this.args = args;
        this.flags = flags;
        this.env = env;
    }

    /** A positional argument by name. One that was not given and has no default is not set. */
    public Value arg(String name) { return args.getOrDefault(name, Value.NONE); }

    /** An option by name. */
    public Value flag(String name) { return flags.getOrDefault(name, Value.NONE); }

    /** An environment variable, or an empty string. */
    public String env(String name) {
        String v = env.apply(name);
        return v == null ? "" : v;
    }

    /** Ends the command with an exit code: return ctx.exit(4). */
    public int exit(int code) { return code; }
}
