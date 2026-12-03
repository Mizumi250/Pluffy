using System.Text.Json.Nodes;
using Pluff.AspNet.Engine;
using Pluff.AspNet.Runtime;

Assert(BroadcastSse.Cursor("42", "8") == 42, "Last-Event-ID takes precedence");
Assert(BroadcastSse.Cursor("invalid", "8") == 0, "invalid Last-Event-ID resets cursor");
Assert(BroadcastSse.Cursor(null, "-1") == 0, "negative after_id resets cursor");
Assert(BroadcastSse.Frame(9, "sample.created", new JsonObject { ["id"] = 9 })
    == "id: 9\nevent: message\ndata: {\"event\":\"sample.created\",\"data\":{\"id\":9}}\n\n",
    "SSE message frame follows contract");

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

var projectedResource = new JsonObject
{
    ["id"] = 7,
    ["name"] = "Ada",
    ["deleted_at"] = null
};
ApiResourceProjection.Apply(projectedResource);
Assert(!projectedResource.ContainsKey("deleted_at") && projectedResource["name"]?.GetValue<string>() == "Ada",
    "resource projection removes deleted_at only");

var previousDbDriver = Environment.GetEnvironmentVariable("ARKZEN_DB_DRIVER");
var queueDatabaseDirectory = Path.Combine(Path.GetTempPath(), $"pluff-queue-contract-{Guid.NewGuid():N}");
TatemonoDatabase? queueDatabase = null;
try
{
    Environment.SetEnvironmentVariable("ARKZEN_DB_DRIVER", "sqlite");
    queueDatabase = new TatemonoDatabase(queueDatabaseDirectory);
    await using (var connection = await queueDatabase.OpenAsync("queue-contract", CancellationToken.None))
    {
        await queueDatabase.EnsureQueueTablesAsync(connection, CancellationToken.None);
        Assert(await queueDatabase.HasColumnAsync(connection, "jobs", "payload", CancellationToken.None),
            "database column presence is detected");
        Assert(!await queueDatabase.HasColumnAsync(connection, "jobs", "user_id", CancellationToken.None),
            "missing database column is detected");
        await ScriptDatabase.ExecuteAsync(
            connection,
            """
            INSERT INTO "jobs" ("queue", "payload", "attempts", "reserved_at", "available_at", "created_at")
            VALUES (@queue, @payload, 0, NULL, 1, 1)
            """,
            new Dictionary<string, object?> { ["@queue"] = "default", ["@payload"] = "{\"job\":\"send-mail\"}" });
    }

    await using (var connection = await queueDatabase.OpenAsync("queue-contract", CancellationToken.None))
    {
        var jobs = await ScriptDatabase.QueryAsync(connection, "SELECT * FROM \"jobs\"");
        Assert(jobs.Count == 1 && jobs[0]["attempts"]?.ToString() == "0", "queued jobs survive reconnecting");
        await ScriptDatabase.ExecuteAsync(
            connection,
            """
            INSERT INTO "failed_jobs" ("queue", "payload", "exception", "failed_at")
            VALUES (@queue, @payload, @exception, @failed_at)
            """,
            new Dictionary<string, object?>
            {
                ["@queue"] = "default",
                ["@payload"] = "{\"job\":\"send-mail\"}",
                ["@exception"] = "test failure",
                ["@failed_at"] = DateTime.UtcNow.ToString("O")
            });
        var failures = await ScriptDatabase.QueryAsync(connection, "SELECT * FROM \"failed_jobs\"");
        Assert(failures.Count == 1 && failures[0]["exception"]?.GetValue<string>() == "test failure", "failed jobs are persisted");
    }
}
finally
{
    try
    {
        if (queueDatabase is not null)
            await queueDatabase.RemoveAsync("queue-contract", CancellationToken.None);
        if (Directory.Exists(queueDatabaseDirectory)) Directory.Delete(queueDatabaseDirectory, recursive: true);
    }
    finally
    {
        Environment.SetEnvironmentVariable("ARKZEN_DB_DRIVER", previousDbDriver);
    }
}

var previousDirectory = Environment.CurrentDirectory;
var factoryRoot = Path.Combine(Path.GetTempPath(), $"pluff-factory-contract-{Guid.NewGuid():N}");
Directory.CreateDirectory(factoryRoot);
try
{
    Environment.CurrentDirectory = factoryRoot;
    var engine = new BackendEngine(new BackgroundTaskQueue());
    var factoryPayload = JsonNode.Parse(
        """
        {
          "name": "factory-contract",
          "databases": [{
            "table": "users",
            "columns": {
              "id": { "type": "integer", "primary": true },
              "name": { "type": "string", "nullable": false },
              "email": { "type": "string" },
              "active": { "type": "boolean" },
              "created_at": { "type": "timestamp" }
            }
          }],
          "apis": [{
            "model": "User",
            "controller": "UserController",
            "factory": true
          }]
        }
        """)!.AsObject();
    var build = await engine.BuildAsync(factoryPayload, CancellationToken.None);
    Assert(build.Status == 200, $"factory-enabled module compiles: {build.Body["message"]}");
    var factoryFile = Directory.GetFiles(Path.Combine(factoryRoot, "generated"), "UserFactory.cs", SearchOption.AllDirectories)
        .Single();
    var factorySource = await File.ReadAllTextAsync(factoryFile);
    Assert(factorySource.Contains("CreateManyAsync"), "factory source supports batches");
    Assert(factorySource.Contains("email"), "factory source includes schema columns");
    Assert(!factorySource.Contains("ASP.NET factory generation is not implemented"), "factory warning is removed");
    await engine.RemoveAsync(new JsonObject { ["name"] = "factory-contract" }, CancellationToken.None);
}
finally
{
    Environment.CurrentDirectory = previousDirectory;
    if (Directory.Exists(factoryRoot)) Directory.Delete(factoryRoot, recursive: true);
}

static void Assert(bool condition, string label)
{
    if (!condition) throw new InvalidOperationException($"Contract test failed: {label}");
}
