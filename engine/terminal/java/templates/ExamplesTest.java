// Generated: runs the program the way a user would.
package __PKG__.tests;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

import __PKG__.cli.Program;
import __PKG__.term.Check;
import __PKG__.term.Streams;

public final class ExamplesTest {
    private static final String BINARY = __BINARY__;
    private static final String VERSION = __VERSION__;

    private static final class Example {
        final String label;
        final String[] args;
        final int exit;
        final String stdout;
        final String stderr;

        Example(String label, String[] args, int exit, String stdout, String stderr) {
            this.label = label;
            this.args = args;
            this.exit = exit;
            this.stdout = stdout;
            this.stderr = stderr;
        }
    }

    private static final Example[] EXAMPLES = new Example[] {
__EXAMPLES__
    };

    private static String[] run(String... args) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ByteArrayOutputStream err = new ByteArrayOutputStream();
        Streams streams = new Streams(new ByteArrayInputStream(new byte[0]), out, err, System::getenv, false);
        int code = Program.app().run(args, streams);
        return new String[] {Integer.toString(code), out.toString(StandardCharsets.UTF_8), err.toString(StandardCharsets.UTF_8)};
    }

    // An expectation written as /pattern/ is a regular expression, anything else is a substring.
    private static boolean matches(String text, String expectation) {
        if (expectation.length() > 2 && expectation.startsWith("/") && expectation.endsWith("/")) {
            return Pattern.compile(expectation.substring(1, expectation.length() - 1)).matcher(text).find();
        }
        return text.contains(expectation);
    }

    static void testHelpPrintsTheUsage() {
        String[] r = run("--help");
        Check.isTrue(r[0].equals("0") && r[1].contains(BINARY), "exit " + r[0] + ": " + r[1]);
    }

    static void testVersionPrintsTheVersion() {
        String[] r = run("--version");
        Check.isTrue(r[0].equals("0") && r[1].trim().equals(VERSION), "exit " + r[0] + ": " + r[1]);
    }

    static void testExamples() {
        StringBuilder problems = new StringBuilder();
        for (Example e : EXAMPLES) {
            String[] r = run(e.args);
            if (Integer.parseInt(r[0]) != e.exit) problems.append(e.label).append(": exit code ").append(r[0]).append(", expected ").append(e.exit).append(". stdout: ").append(r[1]).append(" stderr: ").append(r[2]).append('\n');
            if (e.stdout != null && !matches(r[1], e.stdout)) problems.append(e.label).append(": stdout did not match ").append(e.stdout).append(": ").append(r[1]).append('\n');
            if (e.stderr != null && !matches(r[2], e.stderr)) problems.append(e.label).append(": stderr did not match ").append(e.stderr).append(": ").append(r[2]).append('\n');
        }
        Check.isTrue(problems.length() == 0, problems.toString());
    }
}
