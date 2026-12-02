using System.Text.Json.Nodes;

namespace Pluff.AspNet.Runtime;

public static class ApiResourceProjection
{
    public static void Apply(JsonObject row) => row.Remove("deleted_at");

    public static void Apply(IEnumerable<JsonObject> rows)
    {
        foreach (var row in rows) Apply(row);
    }
}
