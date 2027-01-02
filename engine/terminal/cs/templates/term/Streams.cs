using System;
using System.IO;

namespace __NS__.Term;

/// <summary>The program's input and output, which tests can replace. Env returns null for a variable that is not set.</summary>
public sealed class Streams
{
    public Stream? Stdin { get; }
    public Stream Stdout { get; }
    public Stream Stderr { get; }
    public Func<string, string?> Env { get; }
    public bool IsTty { get; }

    public Streams(Stream? stdin, Stream stdout, Stream stderr, Func<string, string?> env, bool isTty)
    {
        Stdin = stdin;
        Stdout = stdout;
        Stderr = stderr;
        Env = env;
        IsTty = isTty;
    }
}
