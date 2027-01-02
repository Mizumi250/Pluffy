using System;
using System.Collections.Generic;
using System.Globalization;

namespace __NS__.Term;

/// <summary>An argument or flag as the program received it.</summary>
public sealed class Value
{
    internal enum K { None, Str, Int, Float, Bool, List }

    internal static readonly Value None = new Value(K.None, "", 0, 0, false, new List<Value>());

    internal readonly K Kind;
    private readonly string text;
    private readonly long whole;
    private readonly double real;
    private readonly bool flag;
    private readonly List<Value> elems;

    private Value(K kind, string text, long whole, double real, bool flag, List<Value> elems)
    {
        Kind = kind;
        this.text = text;
        this.whole = whole;
        this.real = real;
        this.flag = flag;
        this.elems = elems;
    }

    internal static Value OfStr(string text) => new Value(K.Str, text, 0, 0, false, new List<Value>());
    internal static Value OfInt(long whole) => new Value(K.Int, "", whole, 0, false, new List<Value>());
    internal static Value OfFloat(double real) => new Value(K.Float, "", 0, real, false, new List<Value>());
    internal static Value OfBool(bool flag) => new Value(K.Bool, "", 0, 0, flag, new List<Value>());
    internal static Value OfList(List<Value> items) => new Value(K.List, "", 0, 0, false, new List<Value>(items));

    /// <summary>False when the value was not given and has no default.</summary>
    public bool IsSet => Kind != K.None;

    /// <summary>The value as text. A list is joined with commas, and nothing is an empty string.</summary>
    public string Str()
    {
        switch (Kind)
        {
            case K.Str: return text;
            case K.Int: return whole.ToString(CultureInfo.InvariantCulture);
            case K.Float: return Json.Number(real);
            case K.Bool: return flag ? "true" : "false";
            case K.List:
            {
                List<string> parts = new List<string>();
                foreach (Value item in elems) parts.Add(item.Str());
                return string.Join(",", parts);
            }
            default: return "";
        }
    }

    /// <summary>The value as a whole number (0 when it is not one).</summary>
    public long AsLong()
    {
        switch (Kind)
        {
            case K.Int: return whole;
            case K.Float: return (long)real;
            case K.Bool: return flag ? 1 : 0;
            case K.Str:
            {
                long parsed;
                return long.TryParse(text.Trim(), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out parsed) ? parsed : 0;
            }
            default: return 0;
        }
    }

    public int AsInt() => (int)AsLong();

    /// <summary>The value as a number (0 when it is not one).</summary>
    public double AsDouble()
    {
        switch (Kind)
        {
            case K.Float: return real;
            case K.Int: return whole;
            case K.Str:
            {
                double parsed;
                return double.TryParse(text.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out parsed) ? parsed : 0;
            }
            default: return 0;
        }
    }

    /// <summary>The value as true or false.</summary>
    public bool AsBool()
    {
        switch (Kind)
        {
            case K.Bool: return flag;
            case K.Int: return whole != 0;
            case K.Str: return Parse.ParseBool(text) == true;
            case K.List: return elems.Count > 0;
            default: return false;
        }
    }

    /// <summary>A list as its items. A single value is a list of one, and nothing is an empty list.</summary>
    public List<Value> Items()
    {
        if (Kind == K.None) return new List<Value>();
        if (Kind == K.List) return new List<Value>(elems);
        return new List<Value> { this };
    }

    public List<string> Strs()
    {
        List<string> result = new List<string>();
        foreach (Value v in Items()) result.Add(v.Str());
        return result;
    }

    public List<long> Longs()
    {
        List<long> result = new List<long>();
        foreach (Value v in Items()) result.Add(v.AsLong());
        return result;
    }

    public List<double> Doubles()
    {
        List<double> result = new List<double>();
        foreach (Value v in Items()) result.Add(v.AsDouble());
        return result;
    }

    internal object? ToJson()
    {
        switch (Kind)
        {
            case K.Str: return text;
            case K.Int: return whole;
            case K.Float: return real;
            case K.Bool: return flag;
            case K.List:
            {
                List<object?> result = new List<object?>();
                foreach (Value v in elems) result.Add(v.ToJson());
                return result;
            }
            default: return null;
        }
    }

    public override string ToString() => Str();
}
