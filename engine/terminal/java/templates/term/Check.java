package __PKG__.term;

import java.util.Objects;

/** Small assertions for the tests of a program. A failed check throws an AssertionError. */
public final class Check {
    private Check() {}

    public static void isTrue(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    public static void equal(Object actual, Object expected) {
        if (!Objects.equals(actual, expected)) throw new AssertionError("expected <" + expected + "> but got <" + actual + ">");
    }

    public static void contains(String text, String part) {
        if (text == null || !text.contains(part)) throw new AssertionError("expected <" + text + "> to contain <" + part + ">");
    }

    public static void fail(String message) {
        throw new AssertionError(message);
    }
}
