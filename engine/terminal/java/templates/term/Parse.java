package __PKG__.term;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/** Reads the command line. */
final class Parse {
    private Parse() {}

    static final String TRY_HELP = "\n\nFor more information, try '--help'.";

    /** What a parse decided. */
    static final class Outcome {
        final List<Command> path = new ArrayList<>();
        boolean help;
        boolean version;
        boolean json;
        final Map<String, Value> args = new HashMap<>();
        final Map<String, Value> flags = new HashMap<>();
    }

    static Boolean parseBool(String text) {
        switch (text.trim().toLowerCase(Locale.ROOT)) {
            case "true": case "yes": case "1": case "on": return Boolean.TRUE;
            case "false": case "no": case "0": case "off": return Boolean.FALSE;
            default: return null;
        }
    }

    static Long parseInt(String text) {
        String t = text.trim();
        String body = t.startsWith("+") || t.startsWith("-") ? t.substring(1) : t;
        if (body.isEmpty()) return null;
        for (int k = 0; k < body.length(); k++) if (body.charAt(k) < '0' || body.charAt(k) > '9') return null;
        try {
            return Long.parseLong(t.startsWith("+") ? t.substring(1) : t);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static Double parseFloat(String text) {
        try {
            double d = Double.parseDouble(text.trim());
            return Double.isNaN(d) || Double.isInfinite(d) ? null : d;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static String valueName(String name) { return name.toUpperCase(Locale.ROOT).replace('-', '_'); }

    static String flagLabel(FlagSpec f) {
        return f.ty == Ty.BOOL ? "--" + f.name : "--" + f.name + " <" + valueName(f.name) + ">";
    }

    static String argLabel(ArgSpec a) {
        String name = valueName(a.name);
        if (a.variadic && a.required) return "<" + name + ">...";
        if (a.variadic) return "[" + name + "]...";
        return a.required ? "<" + name + ">" : "[" + name + "]";
    }

    private static UsageError usage(String message) { return new UsageError(message); }

    /** Checks one piece of text against a type and a list of choices. */
    static Value convert(Ty ty, List<String> choices, String text, String label) throws UsageError {
        if (!choices.isEmpty()) {
            if (choices.contains(text)) return Value.ofStr(text);
            throw usage("invalid value '" + text + "' for '" + label + "'\n  [possible values: " + String.join(", ", choices) + "]");
        }
        switch (ty) {
            case INT: {
                Long n = parseInt(text);
                if (n == null) throw usage("invalid value '" + text + "' for '" + label + "': Expected a whole number.");
                return Value.ofInt(n);
            }
            case FLOAT: {
                Double n = parseFloat(text);
                if (n == null) throw usage("invalid value '" + text + "' for '" + label + "': Expected a number.");
                return Value.ofFloat(n);
            }
            case BOOL: {
                Boolean b = parseBool(text);
                if (b == null) throw usage("invalid value '" + text + "' for '" + label + "': Expected true or false.");
                return Value.ofBool(b);
            }
            default:
                return Value.ofStr(text);
        }
    }

    static List<String> splitTags(String text) {
        List<String> out = new ArrayList<>();
        for (String p : text.split(",")) {
            String t = p.trim();
            if (!t.isEmpty()) out.add(t);
        }
        return out;
    }

    private static boolean looksNegativeNumber(String token) {
        if (token.length() < 2 || token.charAt(0) != '-') return false;
        char c = token.charAt(1);
        return (c >= '0' && c <= '9') || (c == '.' && token.length() > 2 && token.charAt(2) >= '0' && token.charAt(2) <= '9');
    }

    private static Ty elementType(Ty ty) { return ty == Ty.TAGS ? Ty.STR : ty; }

    static Outcome parse(App app, List<String> argv, Function<String, String> env) throws UsageError {
        Command root = new Command(app.binary, "", app.description);
        root.children = app.commands;
        Command cur = root;
        Outcome out = new Outcome();
        out.path.add(root);

        List<String> positionals = new ArrayList<>();
        Map<String, List<String>> given = new HashMap<>();
        Set<String> switches = new HashSet<>();
        boolean onlyPositional = false;

        for (int i = 0; i < argv.size(); i++) {
            String tok = argv.get(i);
            if (onlyPositional) { positionals.add(tok); continue; }
            if (tok.equals("--")) { onlyPositional = true; continue; }
            if (tok.equals("-h") || tok.equals("--help")) { out.help = true; return out; }
            if ((tok.equals("-V") || tok.equals("--version")) && cur == root) { out.version = true; return out; }
            if (tok.startsWith("--")) {
                String body = tok.substring(2);
                int eq = body.indexOf('=');
                String name = eq < 0 ? body : body.substring(0, eq);
                String value = eq < 0 ? "" : body.substring(eq + 1);
                boolean hasValue = eq >= 0;
                FlagSpec f = cur.flag(name);
                if (f != null) {
                    if (f.ty == Ty.BOOL) {
                        if (hasValue) throw usage("unexpected value '" + value + "' for '--" + f.name + "' found; no more were expected");
                        given.computeIfAbsent(f.name, k -> new ArrayList<>()).add("true");
                        continue;
                    }
                    if (!hasValue) {
                        if (i + 1 >= argv.size()) throw usage("a value is required for '" + flagLabel(f) + "' but none was supplied" + TRY_HELP);
                        value = argv.get(++i);
                    }
                    given.computeIfAbsent(f.name, k -> new ArrayList<>()).add(value);
                    continue;
                }
                if (name.startsWith("no-")) {
                    FlagSpec n = cur.flag(name.substring(3));
                    if (n != null && n.negate) {
                        if (hasValue) throw usage("unexpected value '" + value + "' for '--" + name + "' found; no more were expected");
                        switches.add(n.name);
                        given.remove(n.name);
                        continue;
                    }
                }
                if (name.equals("json") && !cur.output.isEmpty() && cur.flag("json") == null) { out.json = true; continue; }
                throw usage("unexpected argument '--" + name + "' found" + TRY_HELP);
            }
            if (tok.length() > 1 && tok.charAt(0) == '-' && !looksNegativeNumber(tok)) {
                String shorts = tok.substring(1);
                while (!shorts.isEmpty()) {
                    String s = shorts.substring(0, 1);
                    shorts = shorts.substring(1);
                    FlagSpec f = cur.shortFlag(s);
                    if (f == null) throw usage("unexpected argument '-" + s + "' found" + TRY_HELP);
                    if (f.ty == Ty.BOOL) {
                        given.computeIfAbsent(f.name, k -> new ArrayList<>()).add("true");
                        continue;
                    }
                    String value = shorts.startsWith("=") ? shorts.substring(1) : shorts;
                    if (shorts.isEmpty()) {
                        if (i + 1 >= argv.size()) throw usage("a value is required for '" + flagLabel(f) + "' but none was supplied" + TRY_HELP);
                        value = argv.get(++i);
                    }
                    given.computeIfAbsent(f.name, k -> new ArrayList<>()).add(value);
                    break;
                }
                continue;
            }
            if (!cur.children.isEmpty() && positionals.isEmpty()) {
                Command child = cur.find(tok);
                if (child == null) throw usage("unrecognized subcommand '" + tok + "'" + TRY_HELP);
                cur = child;
                out.path.add(child);
                positionals = new ArrayList<>();
                given = new HashMap<>();
                switches = new HashSet<>();
                continue;
            }
            positionals.add(tok);
        }

        if (cur == root) return out;

        // positional arguments
        List<String> missing = new ArrayList<>();
        int used = 0;
        for (ArgSpec a : cur.args) {
            String label = argLabel(a);
            if (a.variadic) {
                List<Value> items = new ArrayList<>();
                for (; used < positionals.size(); used++) items.add(convert(a.ty, a.choices, positionals.get(used), label));
                if (items.isEmpty() && a.required) missing.add(label);
                out.args.put(a.name, Value.ofList(items));
                continue;
            }
            if (used < positionals.size()) {
                out.args.put(a.name, convert(a.ty, a.choices, positionals.get(used++), label));
            } else if (a.defaultText != null) {
                out.args.put(a.name, convert(a.ty, a.choices, a.defaultText, label));
            } else if (a.required) {
                missing.add(label);
            }
        }
        if (used < positionals.size()) throw usage("unexpected argument '" + positionals.get(used) + "' found" + TRY_HELP);

        // options: typed value, then the environment, then the default
        List<String> missingFlags = new ArrayList<>();
        for (FlagSpec f : cur.flags) {
            String label = flagLabel(f);
            List<String> values = given.getOrDefault(f.name, List.of());
            boolean fromEnv = false;
            if (values.isEmpty() && !f.env.isEmpty() && !switches.contains(f.name)) {
                String v = env.apply(f.env);
                if (v != null && !v.isEmpty()) { values = List.of(v); fromEnv = true; }
            }
            if (f.ty == Ty.BOOL) {
                boolean on = f.negate && !switches.contains(f.name);
                if (!values.isEmpty()) {
                    if (fromEnv) {
                        Boolean b = parseBool(values.get(0));
                        if (b == null) throw usage("invalid value '" + values.get(0) + "' for '" + label + "': Expected true or false.");
                        on = b;
                    } else {
                        on = true;
                    }
                }
                out.flags.put(f.name, Value.ofBool(on));
            } else if (f.repeatable || f.ty == Ty.TAGS) {
                List<Value> items = new ArrayList<>();
                for (String raw : values) {
                    List<String> parts = f.ty == Ty.TAGS ? splitTags(raw) : List.of(raw);
                    for (String p : parts) items.add(convert(elementType(f.ty), f.choices, p, label));
                }
                if (items.isEmpty() && f.defaultText != null) {
                    for (String p : splitTags(f.defaultText)) items.add(convert(elementType(f.ty), f.choices, p, label));
                }
                if (items.isEmpty() && f.required) missingFlags.add(label);
                out.flags.put(f.name, Value.ofList(items));
            } else {
                String text = null;
                if (!values.isEmpty()) text = values.get(values.size() - 1);
                else if (f.defaultText != null) text = f.defaultText;
                if (text == null) {
                    if (f.required) missingFlags.add(label);
                    continue;
                }
                out.flags.put(f.name, convert(f.ty, f.choices, text, label));
            }
        }
        if (!missingFlags.isEmpty()) throw usage("required option not specified: " + String.join(", ", missingFlags) + TRY_HELP);
        if (!missing.isEmpty()) throw usage("missing required argument: " + String.join(", ", missing) + TRY_HELP);
        return out;
    }
}
