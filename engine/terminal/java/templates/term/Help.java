package __PKG__.term;

import java.util.ArrayList;
import java.util.List;

/** The text --help prints. */
final class Help {
    private Help() {}

    private static final class Row {
        final String left;
        final String right;

        Row(String left, String right) {
            this.left = left;
            this.right = right;
        }
    }

    private static String usageLine(String binary, List<Command> path) {
        Command cmd = path.get(path.size() - 1);
        List<String> parts = new ArrayList<>();
        parts.add(binary);
        for (int k = 1; k < path.size(); k++) parts.add(path.get(k).name);
        parts.add("[OPTIONS]");
        for (ArgSpec a : cmd.args) parts.add(Parse.argLabel(a));
        if (!cmd.children.isEmpty()) parts.add("[COMMAND]");
        return String.join(" ", parts);
    }

    private static List<String> columns(List<Row> rows) {
        int width = 0;
        for (Row r : rows) width = Math.max(width, r.left.length());
        List<String> lines = new ArrayList<>();
        for (Row r : rows) {
            StringBuilder line = new StringBuilder("  ").append(r.left);
            if (!r.right.isEmpty()) {
                for (int k = r.left.length(); k < width + 2; k++) line.append(' ');
                line.append(r.right);
            }
            lines.add(line.toString().stripTrailing());
        }
        return lines;
    }

    static String render(App app, List<Command> path) {
        Command cmd = path.get(path.size() - 1);
        boolean isRoot = path.size() == 1;
        StringBuilder b = new StringBuilder();
        String about = app.description;
        if (!isRoot) about = cmd.help + (cmd.deprecated ? " (deprecated)" : "");
        if (!about.isEmpty()) b.append(about).append("\n\n");
        b.append("Usage: ").append(usageLine(app.binary, path)).append('\n');

        List<Row> commands = new ArrayList<>();
        for (Command child : (isRoot ? app.commands : cmd.children)) {
            if (child.hidden) continue;
            String text = child.help + (child.deprecated ? " (deprecated)" : "");
            if (!child.aliases.isEmpty()) text += " [aliases: " + String.join(", ", child.aliases) + "]";
            commands.add(new Row(child.name, text));
        }
        if (!commands.isEmpty()) b.append("\nCommands:\n").append(String.join("\n", columns(commands))).append('\n');

        if (!cmd.args.isEmpty()) {
            List<Row> rows = new ArrayList<>();
            for (ArgSpec a : cmd.args) {
                String text = a.help;
                if (a.defaultText != null) text = (text + " [default: " + a.defaultText + "]").strip();
                if (!a.choices.isEmpty()) text = (text + " [possible values: " + String.join(", ", a.choices) + "]").strip();
                rows.add(new Row(Parse.argLabel(a), text));
            }
            b.append("\nArguments:\n").append(String.join("\n", columns(rows))).append('\n');
        }

        List<Row> rows = new ArrayList<>();
        for (FlagSpec f : cmd.flags) {
            String left = (f.shortName.isEmpty() ? "    " : "-" + f.shortName + ", ") + Parse.flagLabel(f);
            String text = f.help;
            if (f.defaultText != null && f.ty != Ty.BOOL) text = (text + " [default: " + f.defaultText + "]").strip();
            if (!f.env.isEmpty()) text = (text + " [env: " + f.env + "]").strip();
            if (!f.choices.isEmpty()) text = (text + " [possible values: " + String.join(", ", f.choices) + "]").strip();
            rows.add(new Row(left, text));
            if (f.negate) rows.add(new Row("    --no-" + f.name, "Turn off --" + f.name));
        }
        if (!cmd.output.isEmpty() && cmd.flag("json") == null) rows.add(new Row("    --json", "Print machine readable JSON"));
        rows.add(new Row("-h, --help", "Print help"));
        if (isRoot) rows.add(new Row("-V, --version", "Print the version"));
        b.append("\nOptions:\n").append(String.join("\n", columns(rows))).append('\n');

        if (!cmd.after.isEmpty()) b.append('\n').append(cmd.after).append('\n');
        return b.toString();
    }
}
