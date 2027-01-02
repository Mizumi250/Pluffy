using System.IO;

namespace __NS__.Term;

/// <summary>Standard error.</summary>
public sealed class ErrOut
{
    private readonly TextWriter w;

    internal ErrOut(TextWriter w)
    {
        this.w = w;
    }

    public void Line(string text) => w.Write(text + "\n");

    public void Write(string text) => w.Write(text);
}
