namespace __NS__.Term;

/// <summary>What a command runs. It returns the exit code; an exception is printed as "error: message" and exits with 1.</summary>
public delegate int CommandHandler(Ctx ctx);
