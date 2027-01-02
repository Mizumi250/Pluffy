using System;
using System.Collections.Generic;
using System.Globalization;

namespace __NS__.Term;

/// <summary>Reads the command line.</summary>
internal static class Parse
{
    internal const string TryHelp = "\n\nFor more information, try '--help'.";

    /// <summary>What a parse decided.</summary>
    internal sealed class Outcome
    {
        internal readonly List<Command> Path = new List<Command>();
        internal bool Help;
        internal bool Version;
        internal bool Json;
        internal readonly Dictionary<string, Value> Args = new Dictionary<string, Value>();
        internal readonly Dictionary<string, Value> Flags = new Dictionary<string, Value>();
    }

    internal static bool? ParseBool(string text)
    {
        switch (text.Trim().ToLowerInvariant())
        {
            case "true": case "yes": case "1": case "on": return true;
            case "false": case "no": case "0": case "off": return false;
            default: return null;
        }
    }

    internal static long? ParseInt(string text)
    {
        string t = text.Trim();
        string body = t.StartsWith("+", StringComparison.Ordinal) || t.StartsWith("-", StringComparison.Ordinal) ? t.Substring(1) : t;
        if (body.Length == 0) return null;
        foreach (char c in body) if (c < '0' || c > '9') return null;
        long parsed;
        if (long.TryParse(t.StartsWith("+", StringComparison.Ordinal) ? t.Substring(1) : t, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out parsed)) return parsed;
        return null;
    }

    internal static double? ParseFloat(string text)
    {
        double parsed;
        if (!double.TryParse(text.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out parsed)) return null;
        if (double.IsNaN(parsed) || double.IsInfinity(parsed)) return null;
        return parsed;
    }

    internal static string ValueName(string name) => name.ToUpperInvariant().Replace('-', '_');

    internal static string FlagLabel(FlagSpec f) => f.Kind == Ty.Bool ? "--" + f.Name : "--" + f.Name + " <" + ValueName(f.Name) + ">";

    internal static string ArgLabel(ArgSpec a)
    {
        string name = ValueName(a.Name);
        if (a.IsVariadic && a.IsRequired) return "<" + name + ">...";
        if (a.IsVariadic) return "[" + name + "]...";
        return a.IsRequired ? "<" + name + ">" : "[" + name + "]";
    }

    private static UsageError Usage(string message) => new UsageError(message);

    /// <summary>Checks one piece of text against a type and a list of choices.</summary>
    internal static Value Convert(Ty kind, List<string> choices, string text, string label)
    {
        if (choices.Count > 0)
        {
            if (choices.Contains(text)) return Value.OfStr(text);
            throw Usage("invalid value '" + text + "' for '" + label + "'\n  [possible values: " + string.Join(", ", choices) + "]");
        }
        if (kind == Ty.Int)
        {
            long? n = ParseInt(text);
            if (n == null) throw Usage("invalid value '" + text + "' for '" + label + "': Expected a whole number.");
            return Value.OfInt(n.Value);
        }
        if (kind == Ty.Float)
        {
            double? n = ParseFloat(text);
            if (n == null) throw Usage("invalid value '" + text + "' for '" + label + "': Expected a number.");
            return Value.OfFloat(n.Value);
        }
        if (kind == Ty.Bool)
        {
            bool? b = ParseBool(text);
            if (b == null) throw Usage("invalid value '" + text + "' for '" + label + "': Expected true or false.");
            return Value.OfBool(b.Value);
        }
        return Value.OfStr(text);
    }

    internal static List<string> SplitTags(string text)
    {
        List<string> result = new List<string>();
        foreach (string p in text.Split(','))
        {
            string t = p.Trim();
            if (t.Length > 0) result.Add(t);
        }
        return result;
    }

    private static bool LooksNegativeNumber(string token)
    {
        if (token.Length < 2 || token[0] != '-') return false;
        char c = token[1];
        return (c >= '0' && c <= '9') || (c == '.' && token.Length > 2 && token[2] >= '0' && token[2] <= '9');
    }

    private static Ty ElementType(Ty kind) => kind == Ty.Tags ? Ty.Str : kind;

    private static void Give(Dictionary<string, List<string>> given, string name, string value)
    {
        List<string>? list;
        if (!given.TryGetValue(name, out list))
        {
            list = new List<string>();
            given[name] = list;
        }
        list.Add(value);
    }

    internal static Outcome Read(App app, List<string> argv, Func<string, string?> env)
    {
        Command root = new Command(app.Binary, "", app.Description);
        root.Kids = app.Commands;
        Command cur = root;
        Outcome res = new Outcome();
        res.Path.Add(root);

        List<string> positionals = new List<string>();
        Dictionary<string, List<string>> given = new Dictionary<string, List<string>>();
        HashSet<string> switches = new HashSet<string>();
        bool onlyPositional = false;

        for (int i = 0; i < argv.Count; i++)
        {
            string tok = argv[i];
            if (onlyPositional) { positionals.Add(tok); continue; }
            if (tok == "--") { onlyPositional = true; continue; }
            if (tok == "-h" || tok == "--help") { res.Help = true; return res; }
            if ((tok == "-V" || tok == "--version") && cur == root) { res.Version = true; return res; }
            if (tok.StartsWith("--", StringComparison.Ordinal))
            {
                string body = tok.Substring(2);
                int eq = body.IndexOf('=');
                string name = eq < 0 ? body : body.Substring(0, eq);
                string value = eq < 0 ? "" : body.Substring(eq + 1);
                bool hasValue = eq >= 0;
                FlagSpec? f = cur.Flag(name);
                if (f != null)
                {
                    if (f.Kind == Ty.Bool)
                    {
                        if (hasValue) throw Usage("unexpected value '" + value + "' for '--" + f.Name + "' found; no more were expected");
                        Give(given, f.Name, "true");
                        continue;
                    }
                    if (!hasValue)
                    {
                        if (i + 1 >= argv.Count) throw Usage("a value is required for '" + FlagLabel(f) + "' but none was supplied" + TryHelp);
                        i++;
                        value = argv[i];
                    }
                    Give(given, f.Name, value);
                    continue;
                }
                if (name.StartsWith("no-", StringComparison.Ordinal))
                {
                    FlagSpec? n = cur.Flag(name.Substring(3));
                    if (n != null && n.Negated)
                    {
                        if (hasValue) throw Usage("unexpected value '" + value + "' for '--" + name + "' found; no more were expected");
                        switches.Add(n.Name);
                        given.Remove(n.Name);
                        continue;
                    }
                }
                if (name == "json" && cur.OutputKind.Length > 0 && cur.Flag("json") == null) { res.Json = true; continue; }
                throw Usage("unexpected argument '--" + name + "' found" + TryHelp);
            }
            if (tok.Length > 1 && tok[0] == '-' && !LooksNegativeNumber(tok))
            {
                string shorts = tok.Substring(1);
                while (shorts.Length > 0)
                {
                    string letter = shorts.Substring(0, 1);
                    shorts = shorts.Substring(1);
                    FlagSpec? sf = cur.ShortFlag(letter);
                    if (sf == null) throw Usage("unexpected argument '-" + letter + "' found" + TryHelp);
                    if (sf.Kind == Ty.Bool)
                    {
                        Give(given, sf.Name, "true");
                        continue;
                    }
                    string sv = shorts.StartsWith("=", StringComparison.Ordinal) ? shorts.Substring(1) : shorts;
                    if (shorts.Length == 0)
                    {
                        if (i + 1 >= argv.Count) throw Usage("a value is required for '" + FlagLabel(sf) + "' but none was supplied" + TryHelp);
                        i++;
                        sv = argv[i];
                    }
                    Give(given, sf.Name, sv);
                    break;
                }
                continue;
            }
            if (cur.Kids.Count > 0 && positionals.Count == 0)
            {
                Command? child = cur.Find(tok);
                if (child == null) throw Usage("unrecognized subcommand '" + tok + "'" + TryHelp);
                cur = child;
                res.Path.Add(child);
                positionals = new List<string>();
                given = new Dictionary<string, List<string>>();
                switches = new HashSet<string>();
                continue;
            }
            positionals.Add(tok);
        }

        if (cur == root) return res;

        // positional arguments
        List<string> missing = new List<string>();
        int used = 0;
        foreach (ArgSpec a in cur.ArgList)
        {
            string label = ArgLabel(a);
            if (a.IsVariadic)
            {
                List<Value> items = new List<Value>();
                for (; used < positionals.Count; used++) items.Add(Convert(a.Kind, a.ChoiceList, positionals[used], label));
                if (items.Count == 0 && a.IsRequired) missing.Add(label);
                res.Args[a.Name] = Value.OfList(items);
                continue;
            }
            if (used < positionals.Count)
            {
                res.Args[a.Name] = Convert(a.Kind, a.ChoiceList, positionals[used], label);
                used++;
            }
            else if (a.DefaultText != null)
            {
                res.Args[a.Name] = Convert(a.Kind, a.ChoiceList, a.DefaultText, label);
            }
            else if (a.IsRequired)
            {
                missing.Add(label);
            }
        }
        if (used < positionals.Count) throw Usage("unexpected argument '" + positionals[used] + "' found" + TryHelp);

        // options: typed value, then the environment, then the default
        List<string> missingFlags = new List<string>();
        foreach (FlagSpec f in cur.FlagList)
        {
            string label = FlagLabel(f);
            List<string>? givenValues;
            List<string> values = given.TryGetValue(f.Name, out givenValues) ? givenValues : new List<string>();
            bool fromEnv = false;
            if (values.Count == 0 && f.EnvName.Length > 0 && !switches.Contains(f.Name))
            {
                string? fromEnvText = env(f.EnvName);
                if (!string.IsNullOrEmpty(fromEnvText))
                {
                    values = new List<string> { fromEnvText };
                    fromEnv = true;
                }
            }
            if (f.Kind == Ty.Bool)
            {
                bool on = f.Negated && !switches.Contains(f.Name);
                if (values.Count > 0)
                {
                    if (fromEnv)
                    {
                        bool? parsed = ParseBool(values[0]);
                        if (parsed == null) throw Usage("invalid value '" + values[0] + "' for '" + label + "': Expected true or false.");
                        on = parsed.Value;
                    }
                    else
                    {
                        on = true;
                    }
                }
                res.Flags[f.Name] = Value.OfBool(on);
            }
            else if (f.IsRepeatable || f.Kind == Ty.Tags)
            {
                List<Value> items = new List<Value>();
                foreach (string raw in values)
                {
                    List<string> parts = f.Kind == Ty.Tags ? SplitTags(raw) : new List<string> { raw };
                    foreach (string p in parts) items.Add(Convert(ElementType(f.Kind), f.ChoiceList, p, label));
                }
                if (items.Count == 0 && f.DefaultText != null)
                {
                    foreach (string d in SplitTags(f.DefaultText)) items.Add(Convert(ElementType(f.Kind), f.ChoiceList, d, label));
                }
                if (items.Count == 0 && f.IsRequired) missingFlags.Add(label);
                res.Flags[f.Name] = Value.OfList(items);
            }
            else
            {
                string? text = null;
                if (values.Count > 0) text = values[values.Count - 1];
                else if (f.DefaultText != null) text = f.DefaultText;
                if (text == null)
                {
                    if (f.IsRequired) missingFlags.Add(label);
                    continue;
                }
                res.Flags[f.Name] = Convert(f.Kind, f.ChoiceList, text, label);
            }
        }
        if (missingFlags.Count > 0) throw Usage("required option not specified: " + string.Join(", ", missingFlags) + TryHelp);
        if (missing.Count > 0) throw Usage("missing required argument: " + string.Join(", ", missing) + TryHelp);
        return res;
    }
}
