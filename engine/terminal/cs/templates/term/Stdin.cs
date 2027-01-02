using System.IO;
using System.Text;

namespace __NS__.Term;

/// <summary>Standard input.</summary>
public sealed class Stdin
{
    private readonly Stream? input;

    public bool IsTty { get; }

    internal Stdin(Stream? input, bool isTty)
    {
        this.input = input;
        IsTty = isTty;
    }

    /// <summary>Everything on standard input.</summary>
    public string Read()
    {
        if (input == null) return "";
        try
        {
            using (StreamReader reader = new StreamReader(input, new UTF8Encoding(false), true, 4096, true))
            {
                return reader.ReadToEnd();
            }
        }
        catch (IOException)
        {
            return "";
        }
    }
}
