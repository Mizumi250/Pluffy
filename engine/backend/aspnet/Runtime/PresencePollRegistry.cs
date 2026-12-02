using System.Text.Json.Nodes;

namespace Pluff.AspNet.Runtime;

public static class PresencePollRegistry
{
    private static readonly object Gate = new();
    private static readonly Dictionary<(string Module, string UserId, string PresenceId), (string Name, DateTimeOffset UpdatedAt)> Leases = new();
    private static readonly TimeSpan LeaseDuration = TimeSpan.FromSeconds(30);

    public static JsonObject Renew(string module, string userId, string presenceId, string name) =>
        RenewAt(module, userId, presenceId, name, DateTimeOffset.UtcNow);

    internal static JsonObject RenewAt(string module, string userId, string presenceId, string name, DateTimeOffset now)
    {
        lock (Gate)
        {
            foreach (var key in Leases
                .Where(entry => now - entry.Value.UpdatedAt >= LeaseDuration)
                .Select(entry => entry.Key)
                .ToArray())
                Leases.Remove(key);

            Leases[(module, userId, presenceId)] = (name, now);
            var members = Leases
                .Where(entry => entry.Key.Module == module)
                .OrderBy(entry => entry.Key.UserId, StringComparer.Ordinal)
                .GroupBy(entry => entry.Key.UserId, StringComparer.Ordinal)
                .ToArray();
            var ids = new JsonArray();
            var hash = new JsonObject();
            foreach (var member in members)
            {
                var memberId = member.Key;
                ids.Add(memberId);
                hash[memberId] = new JsonObject { ["name"] = member.First().Value.Name };
            }
            return new JsonObject { ["count"] = members.Length, ["ids"] = ids, ["hash"] = hash };
        }
    }

    public static bool IsValidPresenceId(string? value) =>
        !string.IsNullOrWhiteSpace(value) &&
        value == value.Trim() &&
        value.Length <= 255 &&
        !value.Any(char.IsControl);
}
