package __PKG__.term;

import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** The whole program: its commands, and what runs when none is given. */
public final class App {
    final String binary;
    final String version;
    final String description;
    final List<Command> commands;
    final String defaultCommand;

    public App(String binary, String version, String description, String defaultCommand, List<Command> commands) {
        this.binary = binary;
        this.version = version;
        this.description = description;
        this.defaultCommand = defaultCommand;
        this.commands = commands;
    }

    /** Runs the program with the real input and output and returns its exit code. */
    public int main(String[] argv) {
        PrintStream out = new PrintStream(new FileOutputStream(FileDescriptor.out), false, StandardCharsets.UTF_8);
        PrintStream err = new PrintStream(new FileOutputStream(FileDescriptor.err), false, StandardCharsets.UTF_8);
        Streams streams = new Streams(System.in, out, err, System::getenv, System.console() != null);
        try {
            return run(argv, streams);
        } finally {
            out.flush();
            err.flush();
        }
    }

    /** Runs the program with the given arguments (without the program name) and returns its exit code. */
    public int run(String[] argv, Streams s) {
        PrintStream out = new PrintStream(s.stdout, false, StandardCharsets.UTF_8);
        PrintStream err = new PrintStream(s.stderr, false, StandardCharsets.UTF_8);
        try {
            return execute(new ArrayList<>(Arrays.asList(argv)), s, out, err);
        } finally {
            out.flush();
            err.flush();
        }
    }

    private int execute(List<String> argv, Streams s, PrintStream out, PrintStream err) {
        if (argv.isEmpty() && !defaultCommand.isEmpty()) argv = new ArrayList<>(Arrays.asList(defaultCommand.split("\\.")));
        Parse.Outcome res;
        try {
            res = Parse.parse(this, argv, s.env);
        } catch (UsageError e) {
            err.print("error: " + e.getMessage() + "\n");
            return 1;
        }
        if (res.version) { out.print(version + "\n"); return 0; }
        if (res.help) { out.print(Help.render(this, res.path)); return 0; }
        Command cmd = res.path.get(res.path.size() - 1);
        if (cmd.handler == null) { out.print(Help.render(this, res.path)); return 0; }
        if (cmd.deprecated) {
            String note = cmd.deprecatedNote.isEmpty() ? "" : ": " + cmd.deprecatedNote;
            err.print("warning: the command \"" + cmd.path + "\" is deprecated" + note + "\n");
        }
        Ctx ctx = new Ctx(cmd.path, new Out(out, cmd.output, res.json), new ErrOut(err), new Stdin(s.stdin, s.isTty), res.args, res.flags, s.env);
        try {
            return cmd.handler.run(ctx);
        } catch (Throwable t) {
            if (s.env.apply("DEBUG") != null) {
                if (t instanceof RuntimeException) throw (RuntimeException) t;
                if (t instanceof Error) throw (Error) t;
            }
            String message = t.getMessage() != null ? t.getMessage() : t.getClass().getName();
            err.print("error: " + message + "\n");
            return 1;
        }
    }
}
