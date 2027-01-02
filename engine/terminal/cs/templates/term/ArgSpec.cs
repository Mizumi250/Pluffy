using System.Collections.Generic;

namespace __NS__.Term;

/// <summary>A positional argument.</summary>
public sealed class ArgSpec
{
    internal readonly string Name;
    internal readonly Ty Kind;
    internal bool IsRequired;
    internal bool IsVariadic;
    internal List<string> ChoiceList = new List<string>();
    internal string? DefaultText;
    internal string HelpText = "";

    public ArgSpec(string name, Ty kind)
    {
        Name = name;
        Kind = kind;
    }

    public ArgSpec Required() { IsRequired = true; return this; }
    public ArgSpec Variadic() { IsVariadic = true; return this; }
    public ArgSpec Choices(params string[] values) { ChoiceList = new List<string>(values); return this; }
    public ArgSpec DefaultValue(string text) { DefaultText = text; return this; }
    public ArgSpec Help(string text) { HelpText = text; return this; }
}
