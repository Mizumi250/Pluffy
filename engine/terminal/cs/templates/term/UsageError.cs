using System;

namespace __NS__.Term;

/// <summary>A mistake in how the program was called. It is printed as "error: ..." and exits with 1.</summary>
internal sealed class UsageError : Exception
{
    internal UsageError(string message) : base(message) { }
}
