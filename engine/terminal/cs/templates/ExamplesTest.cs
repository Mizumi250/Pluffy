// Generated: runs the program the way a user would.
using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using __NS__.Cli;
using __NS__.Term;

namespace __NS__.Tests;

public static class ExamplesTest
{
    private const string BinaryName = __BINARY__;
    private const string VersionText = __VERSION__;

    private sealed class ExampleCase
    {
        internal readonly string Label;
        internal readonly string[] Args;
        internal readonly int Exit;
        internal readonly string? Stdout;
        internal readonly string? Stderr;

        internal ExampleCase(string label, string[] args, int exit, string? stdout, string? stderr)
        {
            Label = label;
            Args = args;
            Exit = exit;
            Stdout = stdout;
            Stderr = stderr;
        }
    }

    private static readonly ExampleCase[] Examples = new ExampleCase[]
    {
__EXAMPLES__
    };

    private static (int Code, string Out, string Err) RunProgram(string[] args)
    {
        MemoryStream output = new MemoryStream();
        MemoryStream error = new MemoryStream();
        Streams streams = new Streams(new MemoryStream(new byte[0]), output, error, name => Environment.GetEnvironmentVariable(name), false);
        int code = Program.Build().Run(args, streams);
        return (code, Encoding.UTF8.GetString(output.ToArray()), Encoding.UTF8.GetString(error.ToArray()));
    }

    // An expectation written as /pattern/ is a regular expression, anything else is a substring.
    private static bool Matches(string text, string expectation)
    {
        if (expectation.Length > 2 && expectation.StartsWith("/", StringComparison.Ordinal) && expectation.EndsWith("/", StringComparison.Ordinal))
        {
            return Regex.IsMatch(text, expectation.Substring(1, expectation.Length - 2));
        }
        return text.Contains(expectation, StringComparison.Ordinal);
    }

    public static void TestHelpPrintsTheUsage()
    {
        var r = RunProgram(new string[] { "--help" });
        Check.IsTrue(r.Code == 0 && r.Out.Contains(BinaryName, StringComparison.Ordinal), "exit " + r.Code + ": " + r.Out);
    }

    public static void TestVersionPrintsTheVersion()
    {
        var r = RunProgram(new string[] { "--version" });
        Check.IsTrue(r.Code == 0 && r.Out.Trim() == VersionText, "exit " + r.Code + ": " + r.Out);
    }

    public static void TestExamples()
    {
        StringBuilder problems = new StringBuilder();
        foreach (ExampleCase e in Examples)
        {
            var r = RunProgram(e.Args);
            if (r.Code != e.Exit) problems.Append(e.Label).Append(": exit code ").Append(r.Code).Append(", expected ").Append(e.Exit).Append(". stdout: ").Append(r.Out).Append(" stderr: ").Append(r.Err).Append('\n');
            if (e.Stdout != null && !Matches(r.Out, e.Stdout)) problems.Append(e.Label).Append(": stdout did not match ").Append(e.Stdout).Append(": ").Append(r.Out).Append('\n');
            if (e.Stderr != null && !Matches(r.Err, e.Stderr)) problems.Append(e.Label).Append(": stderr did not match ").Append(e.Stderr).Append(": ").Append(r.Err).Append('\n');
        }
        Check.IsTrue(problems.Length == 0, problems.ToString());
    }
}
