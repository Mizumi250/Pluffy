using Pluff.AspNet.Runtime;

var start = DateTimeOffset.FromUnixTimeSeconds(100);
var initial = PresencePollRegistry.RenewAt("module-a", "7", "device-a", "Ada", start);
Assert(initial["count"]!.GetValue<int>() == 1, "initial member count");
Assert(initial["ids"]![0]!.GetValue<string>() == "7", "presence ids are strings");
Assert(initial["hash"]!["7"]!["name"]!.GetValue<string>() == "Ada", "authenticated user name");

var duplicateDevice = PresencePollRegistry.RenewAt("module-a", "7", "device-b", "Ada", start.AddSeconds(20));
Assert(duplicateDevice["count"]!.GetValue<int>() == 1, "same user on multiple devices is one member");

var anotherUser = PresencePollRegistry.RenewAt("module-a", "8", "device-c", "Lin", start.AddSeconds(29));
Assert(anotherUser["count"]!.GetValue<int>() == 2, "active lease is included");
var expired = PresencePollRegistry.RenewAt("module-a", "9", "device-d", "Sam", start.AddSeconds(50));
Assert(expired["count"]!.GetValue<int>() == 2, "expired lease is removed");
var isolated = PresencePollRegistry.RenewAt("module-b", "9", "device-d", "Sam", start.AddSeconds(50));
Assert(isolated["count"]!.GetValue<int>() == 1, "presence is module-scoped");

Assert(PresencePollRegistry.IsValidPresenceId("client-uuid"), "valid presence_id");
Assert(!PresencePollRegistry.IsValidPresenceId(""), "missing presence_id");
Assert(!PresencePollRegistry.IsValidPresenceId("bad\nid"), "malformed presence_id");

static void Assert(bool condition, string label)
{
    if (!condition) throw new InvalidOperationException($"Contract test failed: {label}");
}
