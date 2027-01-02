using System;
using System.Collections.Generic;

namespace __NS__.Term;

/// <summary>What a handler gets.</summary>
public sealed class Ctx
{
    /// <summary>The command's full name, such as db.migrate.</summary>
    public string Command { get; }
    public Out Out { get; }
    public ErrOut Err { get; }
    public Stdin Stdin { get; }
    private readonly Dictionary<string, Value> args;
    private readonly Dictionary<string, Value> flags;
    private readonly Func<string, string?> env;

    internal Ctx(string command, Out output, ErrOut error, Stdin input, Dictionary<string, Value> args, Dictionary<string, Value> flags, Func<string, string?> env)
    {
        Command = command;
        Out = output;
        Err = error;
        Stdin = input;
        this.args = args;
        this.flags = flags;
        this.env = env;
    }

    /// <summary>A positional argument by name. One that was not given and has no default is not set.</summary>
    public Value Arg(string name) => args.TryGetValue(name, out Value? v) ? v : Value.None;

    /// <summary>An option by name.</summary>
    public Value Flag(string name) => flags.TryGetValue(name, out Value? v) ? v : Value.None;

    /// <summary>An environment variable, or an empty string.</summary>
    public string Env(string name) => env(name) ?? "";

    /// <summary>Ends the command with an exit code: return ctx.Exit(4).</summary>
    public int Exit(int code) => code;
}
