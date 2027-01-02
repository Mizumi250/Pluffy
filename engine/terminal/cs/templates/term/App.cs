using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace __NS__.Term;

/// <summary>The whole program: its commands, and what runs when none is given.</summary>
public sealed class App
{
    internal readonly string Binary;
    internal readonly string Version;
    internal readonly string Description;
    internal readonly List<Command> Commands;
    internal readonly string DefaultCommand;

    public App(string binary, string version, string description, string defaultCommand, List<Command> commands)
    {
        Binary = binary;
        Version = version;
        Description = description;
        DefaultCommand = defaultCommand;
        Commands = commands;
    }

    /// <summary>Runs the program with the real input and output and returns its exit code.</summary>
    public int Start(string[] argv)
    {
        Streams streams = new Streams(
            Console.OpenStandardInput(),
            Console.OpenStandardOutput(),
            Console.OpenStandardError(),
            name => Environment.GetEnvironmentVariable(name),
            !Console.IsInputRedirected && !Console.IsOutputRedirected);
        return Run(argv, streams);
    }

    /// <summary>Runs the program with the given arguments (without the program name) and returns its exit code.</summary>
    public int Run(string[] argv, Streams s)
    {
        UTF8Encoding utf8 = new UTF8Encoding(false);
        StreamWriter output = new StreamWriter(s.Stdout, utf8, 1024, true);
        StreamWriter error = new StreamWriter(s.Stderr, utf8, 1024, true);
        try
        {
            return Execute(new List<string>(argv), s, output, error);
        }
        finally
        {
            output.Flush();
            error.Flush();
        }
    }

    private int Execute(List<string> argv, Streams s, TextWriter output, TextWriter error)
    {
        if (argv.Count == 0 && DefaultCommand.Length > 0) argv = new List<string>(DefaultCommand.Split('.'));
        Parse.Outcome res;
        try
        {
            res = Parse.Read(this, argv, s.Env);
        }
        catch (UsageError e)
        {
            error.Write("error: " + e.Message + "\n");
            return 1;
        }
        if (res.Version)
        {
            output.Write(Version + "\n");
            return 0;
        }
        if (res.Help)
        {
            output.Write(Help.Render(this, res.Path));
            return 0;
        }
        Command cmd = res.Path[res.Path.Count - 1];
        if (cmd.Fn == null)
        {
            output.Write(Help.Render(this, res.Path));
            return 0;
        }
        if (cmd.IsDeprecated)
        {
            string note = cmd.DeprecatedNote.Length == 0 ? "" : ": " + cmd.DeprecatedNote;
            error.Write("warning: the command \"" + cmd.Path + "\" is deprecated" + note + "\n");
        }
        Ctx ctx = new Ctx(cmd.Path, new Out(output, cmd.OutputKind, res.Json), new ErrOut(error), new Stdin(s.Stdin, s.IsTty), res.Args, res.Flags, s.Env);
        try
        {
            return cmd.Fn(ctx);
        }
        catch (Exception e)
        {
            if (s.Env("DEBUG") != null) throw;
            error.Write("error: " + e.Message + "\n");
            return 1;
        }
    }
}
