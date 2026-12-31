package __PKG__.term;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Standard input. */
public final class Stdin {
    private final InputStream in;
    public final boolean isTty;

    Stdin(InputStream in, boolean isTty) {
        this.in = in;
        this.isTty = isTty;
    }

    /** Everything on standard input. */
    public String read() {
        if (in == null) return "";
        try {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }
}
