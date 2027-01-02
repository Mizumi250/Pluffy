using System.Collections.Generic;

namespace __NS__.Term;

/// <summary>One command or subcommand.</summary>
public sealed class Command
{
    internal readonly string Name;
    internal readonly string Path;
    internal readonly string HelpText;
    internal List<string> AliasList = new List<string>();
    internal bool IsHidden;
    internal bool IsDeprecated;
    internal string DeprecatedNote = "";
    internal string AfterText = "";
    internal List<ArgSpec> ArgList = new List<ArgSpec>();
    internal List<FlagSpec> FlagList = new List<FlagSpec>();
    internal string OutputKind = "";
    internal List<Command> Kids = new List<Command>();
    internal CommandHandler? Fn;

    public Command(string name, string path, string help)
    {
        Name = name;
        Path = path;
        HelpText = help;
    }

    public Command Aliases(params string[] values) { AliasList = new List<string>(values); return this; }
    public Command Hidden() { IsHidden = true; return this; }
    public Command Deprecated(string note) { IsDeprecated = true; DeprecatedNote = note; return this; }
    public Command After(string text) { AfterText = text; return this; }
    public Command Args(params ArgSpec[] specs) { ArgList = new List<ArgSpec>(specs); return this; }
    public Command Flags(params FlagSpec[] specs) { FlagList = new List<FlagSpec>(specs); return this; }
    public Command Output(string kind) { OutputKind = kind; return this; }
    public Command Children(params Command[] commands) { Kids = new List<Command>(commands); return this; }
    public Command Handler(CommandHandler fn) { Fn = fn; return this; }

    internal Command? Find(string word)
    {
        foreach (Command child in Kids)
        {
            if (child.Name == word || child.AliasList.Contains(word)) return child;
        }
        return null;
    }

    internal FlagSpec? Flag(string longName)
    {
        foreach (FlagSpec f in FlagList) if (f.Name == longName) return f;
        return null;
    }

    internal FlagSpec? ShortFlag(string letter)
    {
        foreach (FlagSpec f in FlagList) if (f.ShortLetter.Length > 0 && f.ShortLetter == letter) return f;
        return null;
    }
}
