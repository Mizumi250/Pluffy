using System;

namespace __NS__.Term;

/// <summary>Thrown by a failed check.</summary>
public sealed class CheckFailed : Exception
{
    public CheckFailed(string message) : base(message) { }
}

/// <summary>Small assertions for the tests of a program. A failed check throws CheckFailed.</summary>
public static class Check
{
    public static void IsTrue(bool condition, string message)
    {
        if (!condition) throw new CheckFailed(message);
    }

    public static void Equal(object? actual, object? expected)
    {
        if (!object.Equals(actual, expected)) throw new CheckFailed("expected <" + expected + "> but got <" + actual + ">");
    }

    public static void Contains(string? text, string part)
    {
        if (text == null || !text.Contains(part, StringComparison.Ordinal)) throw new CheckFailed("expected <" + text + "> to contain <" + part + ">");
    }

    public static void Fail(string message)
    {
        throw new CheckFailed(message);
    }
}
