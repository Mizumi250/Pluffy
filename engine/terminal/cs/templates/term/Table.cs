using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;

namespace __NS__.Term;

/// <summary>Plain text tables.</summary>
public static class Table
{
    internal static string Cell(object? v)
    {
        if (v == null) return "";
        if (v is string s) return s;
        if (v is Value val) return val.Str();
        return Json.Compact(v);
    }

    private static List<string> KeysOf(object? row)
    {
        List<string> keys = new List<string>();
        if (row is Obj obj) foreach (string k in obj.Keys) keys.Add(k);
        else if (row is IDictionary map) foreach (object? k in map.Keys) keys.Add(Convert.ToString(k, System.Globalization.CultureInfo.InvariantCulture) ?? "");
        return keys;
    }

    private static object? Lookup(object? row, string column)
    {
        if (row is Obj obj) return obj.Get(column);
        if (row is IDictionary map)
        {
            foreach (DictionaryEntry entry in map)
            {
                if (Convert.ToString(entry.Key, System.Globalization.CultureInfo.InvariantCulture) == column) return entry.Value;
            }
        }
        return null;
    }

    // The length in Unicode characters, so a character outside the basic plane counts once.
    private static int Width(string s)
    {
        int n = 0;
        foreach (char c in s) if (!char.IsLowSurrogate(c)) n++;
        return n;
    }

    /// <summary>Lays rows (Obj or dictionaries) out as a table. With no columns it uses every key, in the order they first appear.</summary>
    public static string Format(IEnumerable rows, params string[] columns)
    {
        List<object?> list = new List<object?>();
        foreach (object? row in rows) list.Add(row);
        List<string> cols = new List<string>(columns);
        if (cols.Count == 0)
        {
            HashSet<string> seen = new HashSet<string>();
            foreach (object? row in list)
            {
                foreach (string k in KeysOf(row))
                {
                    if (seen.Add(k)) cols.Add(k);
                }
            }
        }
        if (cols.Count == 0) return "";
        int[] widths = new int[cols.Count];
        for (int k = 0; k < cols.Count; k++) widths[k] = Width(cols[k]);
        List<string[]> cells = new List<string[]>();
        foreach (object? row in list)
        {
            string[] line = new string[cols.Count];
            for (int k = 0; k < cols.Count; k++)
            {
                line[k] = Cell(Lookup(row, cols[k]));
                widths[k] = Math.Max(widths[k], Width(line[k]));
            }
            cells.Add(line);
        }
        StringBuilder result = new StringBuilder();
        result.Append(Line(cols.ToArray(), widths)).Append('\n');
        foreach (string[] line in cells) result.Append(Line(line, widths)).Append('\n');
        return result.ToString();
    }

    private static string Line(string[] values, int[] widths)
    {
        StringBuilder b = new StringBuilder();
        for (int k = 0; k < values.Length; k++)
        {
            if (k > 0) b.Append("  ");
            b.Append(values[k]);
            int missing = widths[k] - Width(values[k]);
            for (int m = 0; m < missing; m++) b.Append(' ');
        }
        return b.ToString().TrimEnd(' ');
    }
}
