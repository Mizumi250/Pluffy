using System.Collections;
using System.Collections.Generic;
using System.IO;
using JsonText = global::__NS__.Term.Json;
using TableText = global::__NS__.Term.Table;

namespace __NS__.Term;

/// <summary>Standard output.</summary>
public sealed class Out
{
    private readonly TextWriter w;
    private readonly string kind;
    private readonly bool forceJson;

    internal Out(TextWriter w, string kind, bool forceJson)
    {
        this.w = w;
        this.kind = kind;
        this.forceJson = forceJson;
    }

    /// <summary>Prints text and a newline.</summary>
    public void Line(string text) => w.Write(text + "\n");

    /// <summary>Prints text as it is.</summary>
    public void Write(string text) => w.Write(text);

    /// <summary>Prints a value as indented JSON.</summary>
    public void Json(object? value) => w.Write(JsonText.Pretty(value) + "\n");

    /// <summary>Prints rows (Obj or dictionaries) as a table.</summary>
    public void Table(IEnumerable rows, params string[] columns) => w.Write(TableText.Format(rows, columns));

    /// <summary>Prints a value the way the command declares its output (json, table, lines or text). --json forces JSON.</summary>
    public void Data(object? value)
    {
        if (forceJson || kind == "json")
        {
            Json(value);
            return;
        }
        if (value is IEnumerable seq && value is not string && value is not Obj && value is not IDictionary)
        {
            List<object?> items = new List<object?>();
            foreach (object? item in seq) items.Add(item);
            if (kind == "table")
            {
                Table(items);
                return;
            }
            if (kind == "lines")
            {
                foreach (object? item in items) Line(TableText.Cell(item));
                return;
            }
        }
        if (value is string text)
        {
            Line(text);
            return;
        }
        Json(value);
    }
}
