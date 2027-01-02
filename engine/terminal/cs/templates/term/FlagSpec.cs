using System.Collections.Generic;

namespace __NS__.Term;

/// <summary>An option.</summary>
public sealed class FlagSpec
{
    internal readonly string Name;
    internal readonly Ty Kind;
    internal string ShortLetter = "";
    internal bool IsRequired;
    internal bool IsRepeatable;
    internal bool Negated;
    internal List<string> ChoiceList = new List<string>();
    internal string? DefaultText;
    internal string EnvName = "";
    internal string HelpText = "";

    public FlagSpec(string name, Ty kind)
    {
        Name = name;
        Kind = kind;
    }

    public FlagSpec Short(string letter) { ShortLetter = letter; return this; }
    public FlagSpec Required() { IsRequired = true; return this; }
    public FlagSpec Repeatable() { IsRepeatable = true; return this; }
    /// <summary>A switch that is on unless --no-name is given.</summary>
    public FlagSpec Negate() { Negated = true; return this; }
    public FlagSpec Choices(params string[] values) { ChoiceList = new List<string>(values); return this; }
    public FlagSpec DefaultValue(string text) { DefaultText = text; return this; }
    public FlagSpec Env(string name) { EnvName = name; return this; }
    public FlagSpec Help(string text) { HelpText = text; return this; }
}
