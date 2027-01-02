using System;
using System.Collections.Generic;
using System.Text;

namespace __NS__.Term;

/// <summary>The text --help prints.</summary>
internal static class Help
{
    private sealed class Row
    {
        internal readonly string Left;
        internal readonly string Right;

        internal Row(string left, string right)
        {
            Left = left;
            Right = right;
        }
    }

    private static string UsageLine(string binary, List<Command> path)
    {
        Command cmd = path[path.Count - 1];
        List<string> parts = new List<string>();
        parts.Add(binary);
        for (int k = 1; k < path.Count; k++) parts.Add(path[k].Name);
        parts.Add("[OPTIONS]");
        foreach (ArgSpec a in cmd.ArgList) parts.Add(Parse.ArgLabel(a));
        if (cmd.Kids.Count > 0) parts.Add("[COMMAND]");
        return string.Join(" ", parts);
    }

    private static List<string> Columns(List<Row> rows)
    {
        int width = 0;
        foreach (Row r in rows) width = Math.Max(width, r.Left.Length);
        List<string> lines = new List<string>();
        foreach (Row r in rows)
        {
            StringBuilder line = new StringBuilder("  ").Append(r.Left);
            if (r.Right.Length > 0)
            {
                for (int k = r.Left.Length; k < width + 2; k++) line.Append(' ');
                line.Append(r.Right);
            }
            lines.Add(line.ToString().TrimEnd());
        }
        return lines;
    }

    internal static string Render(App app, List<Command> path)
    {
        Command cmd = path[path.Count - 1];
        bool isRoot = path.Count == 1;
        StringBuilder b = new StringBuilder();
        string about = app.Description;
        if (!isRoot) about = cmd.HelpText + (cmd.IsDeprecated ? " (deprecated)" : "");
        if (about.Length > 0) b.Append(about).Append("\n\n");
        b.Append("Usage: ").Append(UsageLine(app.Binary, path)).Append('\n');

        List<Row> commands = new List<Row>();
        foreach (Command child in (isRoot ? app.Commands : cmd.Kids))
        {
            if (child.IsHidden) continue;
            string text = child.HelpText + (child.IsDeprecated ? " (deprecated)" : "");
            if (child.AliasList.Count > 0) text += " [aliases: " + string.Join(", ", child.AliasList) + "]";
            commands.Add(new Row(child.Name, text));
        }
        if (commands.Count > 0) b.Append("\nCommands:\n").Append(string.Join("\n", Columns(commands))).Append('\n');

        if (cmd.ArgList.Count > 0)
        {
            List<Row> argRows = new List<Row>();
            foreach (ArgSpec a in cmd.ArgList)
            {
                string text = a.HelpText;
                if (a.DefaultText != null) text = (text + " [default: " + a.DefaultText + "]").Trim();
                if (a.ChoiceList.Count > 0) text = (text + " [possible values: " + string.Join(", ", a.ChoiceList) + "]").Trim();
                argRows.Add(new Row(Parse.ArgLabel(a), text));
            }
            b.Append("\nArguments:\n").Append(string.Join("\n", Columns(argRows))).Append('\n');
        }

        List<Row> rows = new List<Row>();
        foreach (FlagSpec f in cmd.FlagList)
        {
            string left = (f.ShortLetter.Length == 0 ? "    " : "-" + f.ShortLetter + ", ") + Parse.FlagLabel(f);
            string text = f.HelpText;
            if (f.DefaultText != null && f.Kind != Ty.Bool) text = (text + " [default: " + f.DefaultText + "]").Trim();
            if (f.EnvName.Length > 0) text = (text + " [env: " + f.EnvName + "]").Trim();
            if (f.ChoiceList.Count > 0) text = (text + " [possible values: " + string.Join(", ", f.ChoiceList) + "]").Trim();
            rows.Add(new Row(left, text));
            if (f.Negated) rows.Add(new Row("    --no-" + f.Name, "Turn off --" + f.Name));
        }
        if (cmd.OutputKind.Length > 0 && cmd.Flag("json") == null) rows.Add(new Row("    --json", "Print machine readable JSON"));
        rows.Add(new Row("-h, --help", "Print help"));
        if (isRoot) rows.Add(new Row("-V, --version", "Print the version"));
        b.Append("\nOptions:\n").Append(string.Join("\n", Columns(rows))).Append('\n');

        if (cmd.AfterText.Length > 0) b.Append('\n').Append(cmd.AfterText).Append('\n');
        return b.ToString();
    }
}
