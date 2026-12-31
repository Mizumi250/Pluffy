package __PKG__.term;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.function.Function;

/** The program's input and output, which tests can replace. env returns null for a variable that is not set. */
public final class Streams {
    public final InputStream stdin;
    public final OutputStream stdout;
    public final OutputStream stderr;
    public final Function<String, String> env;
    public final boolean isTty;

    public Streams(InputStream stdin, OutputStream stdout, OutputStream stderr, Function<String, String> env, boolean isTty) {
        this.stdin = stdin;
        this.stdout = stdout;
        this.stderr = stderr;
        this.env = env;
        this.isTty = isTty;
    }
}
