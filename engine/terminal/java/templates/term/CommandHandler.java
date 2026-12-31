package __PKG__.term;

/** What a command runs. It returns the exit code; an exception is printed as "error: message" and exits with 1. */
@FunctionalInterface
public interface CommandHandler {
    int run(Ctx ctx) throws Exception;
}
