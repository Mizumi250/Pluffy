package __PKG__.term;

import java.io.PrintStream;

/** Standard error. */
public final class ErrOut {
    private final PrintStream w;

    ErrOut(PrintStream w) { this.w = w; }

    public void line(String text) { w.print(text + "\n"); }

    public void write(String text) { w.print(text); }
}
