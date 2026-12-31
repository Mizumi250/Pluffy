package __PKG__.term;

/** A mistake in how the program was called. It is printed as "error: ..." and exits with 1. */
final class UsageError extends Exception {
    private static final long serialVersionUID = 1L;

    UsageError(String message) {
        super(message, null, false, false);
    }
}
