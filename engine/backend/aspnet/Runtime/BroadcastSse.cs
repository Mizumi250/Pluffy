using System.Globalization;
using System.Text.Json.Nodes;

namespace Pluff.AspNet.Runtime;

public static class BroadcastSse
{
    public static long Cursor(string? lastEventId, string? afterId)
    {
        var value = string.IsNullOrWhiteSpace(lastEventId) ? afterId : lastEventId;
        return long.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var cursor) && cursor >= 0
            ? cursor
            : 0;
    }

    public static string Frame(long id, string eventName, JsonObject data)
    {
        var message = new JsonObject
        {
            ["event"] = eventName,
            ["data"] = data.DeepClone()
        };
        return $"id: {id}\nevent: message\ndata: {message.ToJsonString()}\n\n";
    }
}
