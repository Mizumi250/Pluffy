using System.Collections;
using System.Collections.Generic;

namespace __NS__.Term;

/// <summary>A JSON object that keeps the order its keys were written in: Obj.Of("name", "Ada", "age", 36).</summary>
public sealed class Obj : IEnumerable<KeyValuePair<string, object?>>
{
    private readonly List<KeyValuePair<string, object?>> items = new List<KeyValuePair<string, object?>>();

    public int Count => items.Count;

    public IEnumerable<string> Keys
    {
        get
        {
            foreach (KeyValuePair<string, object?> pair in items) yield return pair.Key;
        }
    }

    internal IReadOnlyList<KeyValuePair<string, object?>> Pairs => items;

    public static Obj Of(params object?[] pairs)
    {
        Obj result = new Obj();
        for (int i = 0; i + 1 < pairs.Length; i += 2) result.Put(pairs[i]?.ToString() ?? "", pairs[i + 1]);
        return result;
    }

    /// <summary>Sets a key (a key that exists keeps its place) and returns the object, so keys can be chained.</summary>
    public Obj Put(string key, object? value)
    {
        for (int i = 0; i < items.Count; i++)
        {
            if (items[i].Key == key)
            {
                items[i] = new KeyValuePair<string, object?>(key, value);
                return this;
            }
        }
        items.Add(new KeyValuePair<string, object?>(key, value));
        return this;
    }

    public Obj With(string key, object? value) => Put(key, value);

    /// <summary>Lets an object initializer work: new Obj { { "a", 1 } }.</summary>
    public void Add(string key, object? value) => Put(key, value);

    public bool Has(string key)
    {
        foreach (KeyValuePair<string, object?> pair in items) if (pair.Key == key) return true;
        return false;
    }

    public object? Get(string key)
    {
        foreach (KeyValuePair<string, object?> pair in items) if (pair.Key == key) return pair.Value;
        return null;
    }

    public object? this[string key]
    {
        get => Get(key);
        set => Put(key, value);
    }

    public IEnumerator<KeyValuePair<string, object?>> GetEnumerator() => items.GetEnumerator();

    IEnumerator IEnumerable.GetEnumerator() => items.GetEnumerator();
}
