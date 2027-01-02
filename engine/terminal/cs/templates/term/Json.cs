using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Numerics;
using System.Text;

namespace __NS__.Term;

/// <summary>JSON writing that matches JSON.stringify(value, null, 2).</summary>
public static class Json
{
    /// <summary>The value as JSON, two-space indented.</summary>
    public static string Pretty(object? value)
    {
        StringBuilder b = new StringBuilder();
        Write(b, value, 0, true);
        return b.ToString();
    }

    /// <summary>The value as JSON on one line.</summary>
    public static string Compact(object? value)
    {
        StringBuilder b = new StringBuilder();
        Write(b, value, 0, false);
        return b.ToString();
    }

    internal static string Number(double d)
    {
        if (double.IsNaN(d) || double.IsInfinity(d)) return "null";
        if (d == Math.Floor(d) && Math.Abs(d) < 1e21)
        {
            if (d == 0) return "0";
            return new BigInteger(d).ToString(CultureInfo.InvariantCulture);
        }
        return Expand(d.ToString("R", CultureInfo.InvariantCulture));
    }

    // 1E-05 -> 0.00001, 1.5E+20 -> 150000000000000000000
    private static string Expand(string s)
    {
        int e = s.IndexOfAny(new[] { 'E', 'e' });
        if (e < 0) return s;
        string mantissa = s.Substring(0, e);
        int exponent = int.Parse(s.Substring(e + 1), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture);
        bool negative = mantissa.StartsWith("-", StringComparison.Ordinal);
        if (negative) mantissa = mantissa.Substring(1);
        int dot = mantissa.IndexOf('.');
        string digits = dot < 0 ? mantissa : mantissa.Remove(dot, 1);
        int point = (dot < 0 ? mantissa.Length : dot) + exponent;
        string result;
        if (point <= 0) result = "0." + new string('0', -point) + digits;
        else if (point >= digits.Length) result = digits + new string('0', point - digits.Length);
        else result = digits.Substring(0, point) + "." + digits.Substring(point);
        return (negative ? "-" : "") + result;
    }

    internal static string Quote(string s)
    {
        StringBuilder b = new StringBuilder("\"");
        foreach (char c in s)
        {
            switch (c)
            {
                case '"': b.Append("\\\""); break;
                case '\\': b.Append("\\\\"); break;
                case '\n': b.Append("\\n"); break;
                case '\r': b.Append("\\r"); break;
                case '\t': b.Append("\\t"); break;
                case '\b': b.Append("\\b"); break;
                case '\f': b.Append("\\f"); break;
                default:
                    if (c < 0x20) b.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
                    else b.Append(c);
                    break;
            }
        }
        return b.Append('"').ToString();
    }

    private static void Pad(StringBuilder b, int level, bool indent)
    {
        if (!indent) return;
        b.Append('\n');
        for (int k = 0; k < level; k++) b.Append("  ");
    }

    private static void WriteMap(StringBuilder b, List<KeyValuePair<string, object?>> pairs, int level, bool indent)
    {
        if (pairs.Count == 0)
        {
            b.Append("{}");
            return;
        }
        b.Append('{');
        bool first = true;
        foreach (KeyValuePair<string, object?> pair in pairs)
        {
            if (!first) b.Append(',');
            first = false;
            Pad(b, level + 1, indent);
            b.Append(Quote(pair.Key)).Append(':');
            if (indent) b.Append(' ');
            Write(b, pair.Value, level + 1, indent);
        }
        Pad(b, level, indent);
        b.Append('}');
    }

    private static void Write(StringBuilder b, object? v, int level, bool indent)
    {
        switch (v)
        {
            case null:
                b.Append("null");
                return;
            case Value val:
                Write(b, val.ToJson(), level, indent);
                return;
            case bool flag:
                b.Append(flag ? "true" : "false");
                return;
            case string text:
                b.Append(Quote(text));
                return;
            case char ch:
                b.Append(Quote(ch.ToString()));
                return;
            case double d:
                b.Append(Number(d));
                return;
            case float f:
                b.Append(Number(double.Parse(f.ToString("R", CultureInfo.InvariantCulture), CultureInfo.InvariantCulture)));
                return;
            case decimal m:
                b.Append(m.ToString(CultureInfo.InvariantCulture));
                return;
            case BigInteger big:
                b.Append(big.ToString(CultureInfo.InvariantCulture));
                return;
            case sbyte or byte or short or ushort or int or uint or long or ulong:
                b.Append(Convert.ToString(v, CultureInfo.InvariantCulture));
                return;
            case Obj obj:
                WriteMap(b, new List<KeyValuePair<string, object?>>(obj.Pairs), level, indent);
                return;
            case IDictionary map:
            {
                List<KeyValuePair<string, object?>> pairs = new List<KeyValuePair<string, object?>>();
                foreach (DictionaryEntry entry in map) pairs.Add(new KeyValuePair<string, object?>(Convert.ToString(entry.Key, CultureInfo.InvariantCulture) ?? "", entry.Value));
                pairs.Sort((x, y) => string.CompareOrdinal(x.Key, y.Key));
                WriteMap(b, pairs, level, indent);
                return;
            }
            case IEnumerable seq:
            {
                List<object?> items = new List<object?>();
                foreach (object? item in seq) items.Add(item);
                if (items.Count == 0)
                {
                    b.Append("[]");
                    return;
                }
                b.Append('[');
                for (int k = 0; k < items.Count; k++)
                {
                    if (k > 0) b.Append(',');
                    Pad(b, level + 1, indent);
                    Write(b, items[k], level + 1, indent);
                }
                Pad(b, level, indent);
                b.Append(']');
                return;
            }
            default:
                b.Append(Quote(v.ToString() ?? ""));
                return;
        }
    }
}
