// Generated: runs every test method (a static method whose name starts with "Test") of the test classes.
using System;
using System.Reflection;

namespace __NS__.Tests;

public static class AllTests
{
    private static readonly Type[] Classes = new Type[]
    {
__CLASSES__
    };

    public static int Main(string[] args)
    {
        int passed = 0;
        int failed = 0;
        foreach (Type c in Classes)
        {
            MethodInfo[] methods = c.GetMethods(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly);
            Array.Sort(methods, (a, b) => string.CompareOrdinal(a.Name, b.Name));
            foreach (MethodInfo m in methods)
            {
                if (!m.Name.StartsWith("Test", StringComparison.Ordinal) || m.GetParameters().Length != 0) continue;
                string name = c.Name + "." + m.Name;
                try
                {
                    object? result = m.Invoke(null, null);
                    if (result is System.Threading.Tasks.Task task) task.GetAwaiter().GetResult();
                    passed++;
                    Console.Out.Write("ok   " + name + "\n");
                }
                catch (TargetInvocationException e)
                {
                    failed++;
                    Exception cause = e.InnerException ?? e;
                    Console.Out.Write("FAIL " + name + ": " + cause.GetType().Name + ": " + cause.Message + "\n");
                }
                catch (Exception e)
                {
                    failed++;
                    Console.Out.Write("FAIL " + name + ": " + e.GetType().Name + ": " + e.Message + "\n");
                }
            }
        }
        Console.Out.Write(passed + " passed, " + failed + " failed\n");
        return failed == 0 && passed > 0 ? 0 : 1;
    }
}
