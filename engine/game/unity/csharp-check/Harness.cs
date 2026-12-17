using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using UnityEngine;

public class FakeController : Behaviour { }

static class T
{
    static int checks, failures;
    public static void Eq(object expected, object actual, string what)
    {
        checks++;
        if (!object.Equals(expected, actual)) { failures++; Console.WriteLine("FAIL " + what + ": expected [" + expected + "] but got [" + actual + "]"); }
    }
    public static void Near(float expected, float actual, string what)
    {
        checks++;
        if (Math.Abs(expected - actual) > 0.01f) { failures++; Console.WriteLine("FAIL " + what + ": expected ~" + expected + " but got " + actual); }
    }
    public static void True(bool condition, string what)
    {
        checks++;
        if (!condition) { failures++; Console.WriteLine("FAIL " + what); }
    }
    public static int Done() { Console.WriteLine(checks + " checks, " + failures + " failures"); return failures == 0 ? 0 : 1; }
}

static class Program
{
    const BindingFlags Any = BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public;
    static string Fx(string name) { return File.ReadAllText(Path.Combine(Environment.GetEnvironmentVariable("PLUFF_FX"), name)); }
    static object Field(object o, string name) { return o.GetType().GetField(name, Any).GetValue(o); }
    static void Call(object o, string method) { o.GetType().GetMethod(method, Any).Invoke(o, null); }

    static int Main()
    {
        JsonReader();
        Config();
        Bus();
        Keys();
        NpcConfig();
        UiConfig();
        Properties();
        NpcBehavior();
        Wandering();
        return T.Done();
    }

    static void JsonReader()
    {
        Dictionary<string, object> v = (Dictionary<string, object>)PluffJson.Parse(Fx("json_cases.json"));
        T.Eq("line1" + (char)10 + "line2", v["a"], "json newline escape");
        T.Eq("tab" + (char)9 + "here", v["b"], "json tab escape");
        T.Eq("back" + (char)92 + "slash", v["c"], "json backslash escape");
        T.Eq("caf" + (char)0xe9 + " " + (char)0x4e2d, v["d"], "json unicode escapes");
        T.Eq("quote" + (char)34 + "inside", v["e"], "json quote escape");
        List<object> n = (List<object>)v["n"];
        T.Eq(1000.0, n[0], "json 1000"); T.Eq(-0.5, n[1], "json negative"); T.Eq(12345678.5, n[3], "json large"); T.Near(0.0025f, (float)(double)n[4], "json small");
        T.Eq(true, v["t"], "json true"); T.Eq(false, v["f"], "json false"); T.True(v["z"] == null, "json null");
        Dictionary<string, object> nested = (Dictionary<string, object>)v["nested"];
        T.Eq(2, ((List<object>)((List<object>)nested["list"])[0]).Count, "json nested list");
        T.Eq(0, ((Dictionary<string, object>)nested["empty"]).Count, "json empty object");
        T.Eq(0, ((List<object>)nested["none"]).Count, "json empty array");
        bool threw = false;
        try { PluffJson.Parse("{\"a\": [1, 2"); } catch (FormatException) { threw = true; }
        T.True(threw, "json truncated input throws FormatException");
    }

    static void Config()
    {
        GameObject player = new GameObject("Player");
        PluffScene.Objects.Clear();
        PluffScene.Objects["Player"] = player.transform;
        PluffConfig config = new PluffConfig(Fx("custom.json"));
        T.Near(40f, config.GetNumber("max"), "config number");
        T.Eq(3, config.GetInt("level"), "config int");
        T.Eq(true, config.GetBool("alive"), "config bool");
        T.Eq("caf" + (char)0xe9 + " " + (char)34 + "quoted" + (char)34 + " line", config.GetString("label"), "config string with unicode and quotes");
        T.Eq("enemy", config.GetString("team"), "config enum as string");
        Color tint = config.GetColor("tint", Color.black);
        T.Near(1f, tint.r, "config color r"); T.Near(0.533f, tint.g, "config color g"); T.Near(0f, tint.b, "config color b");
        Vector3 offset = config.GetVector3("offset", Vector3.zero);
        T.Near(1f, offset.x, "config vector3 x"); T.Near(3f, offset.z, "config vector3 z");
        Vector2 flat = config.GetVector2("flat", Vector2.zero);
        T.Near(4f, flat.x, "config vector2 x"); T.Near(5f, flat.y, "config vector2 y");
        T.True(config.GetNode("target") == player, "config node resolves through the scene registry");
        T.Eq("enemy_died", config.GetString("on_death"), "config event name");
        Dictionary<string, object> extra = (Dictionary<string, object>)config.GetRaw("extra");
        T.Eq(2, ((List<object>)extra["skills"]).Count, "config any: list");
        T.Eq(1.5, extra["cooldown"], "config any: number");
        T.Eq(true, ((Dictionary<string, object>)extra["nested"])["ok"], "config any: nested bool");
        T.True(config.Has("max") && !config.Has("missing"), "config has");
        T.Near(7f, config.GetNumber("missing", 7f), "config number fallback");
        int keys = 0; foreach (string key in config.Keys) { keys++; }
        T.Eq(11, keys, "config keys");
        PluffConfig broken = new PluffConfig("{ not json");
        T.Near(2f, broken.GetNumber("x", 2f), "config survives invalid json");
        T.True(Debug.Errors.Count > 0, "invalid config data is logged");
        Debug.Errors.Clear();
    }

    static void Bus()
    {
        PluffGame.Clear();
        List<string> log = new List<string>();
        Action<Dictionary<string, object>> first = d => log.Add("first:" + d["v"]);
        Action<Dictionary<string, object>> thrower = d => { throw new InvalidOperationException("boom"); };
        Action<Dictionary<string, object>> last = d => log.Add("last:" + d["v"]);
        PluffGame.On("ping", first); PluffGame.On("ping", thrower); PluffGame.On("ping", last); PluffGame.On("ping", first);
        Dictionary<string, object> payload = new Dictionary<string, object>(); payload["v"] = 1.0;
        PluffGame.Emit("ping", payload);
        T.Eq("first:1,last:1", string.Join(",", log.ToArray()), "bus: every listener runs once, in order, past a thrower");
        T.Eq(1, Debug.Errors.Count, "bus: the failing listener is logged");
        Debug.Errors.Clear();
        PluffGame.Off("ping", first);
        log.Clear(); PluffGame.Emit("ping", payload);
        T.Eq("last:1", string.Join(",", log.ToArray()), "bus: off removes a listener");
        PluffGame.Emit("nobody_listens");
        PluffGame.On("empty", d => log.Add("empty:" + d.Count));
        log.Clear(); PluffGame.Emit("empty");
        T.Eq("empty:0", string.Join(",", log.ToArray()), "bus: emit without data gives an empty payload, not null");
        PluffGame.Clear();
        log.Clear(); PluffGame.Emit("ping", payload);
        T.Eq(0, log.Count, "bus: clear drops every listener");
    }

    static void Keys()
    {
        KeyCode[] keys = PluffKeys.Parse("W,UpArrow");
        T.Eq(2, keys.Length, "keys parse count"); T.Eq(KeyCode.UpArrow, keys[1], "keys parse second");
        Input.Down.Clear(); Input.PressedNow.Clear();
        T.True(!PluffKeys.Held(keys), "keys not held");
        Input.Down.Add(KeyCode.UpArrow);
        T.True(PluffKeys.Held(keys), "any key of the list counts as held");
        Input.PressedNow.Add(KeyCode.W);
        T.True(PluffKeys.Pressed(keys), "any key of the list counts as pressed");
        Input.Down.Clear(); Input.PressedNow.Clear();
    }

    static void NpcConfig()
    {
        GameObject go = new GameObject("Ground");
        PluffNpc npc = go.AddComponent<PluffNpc>();
        npc.Configure(Fx("npc.json"));
        T.Eq(false, npc.isCustom, "npc not custom"); T.Eq("elder_1", npc.npcId, "npc id"); T.Eq("elder_1", npc.Id, "npc Id property");
        T.Eq("Maren", npc.displayName, "npc name"); T.Eq("met_elder", npc.onInteract, "npc on_interact");
        T.Eq(2, npc.conversations.Count, "npc conversations");
        T.Eq("Hello, traveler.", npc.conversations[0][0], "npc first line"); T.Eq(2, npc.conversations[0].Count, "npc first conversation length"); T.Eq("Back again?", npc.conversations[1][0], "npc second conversation");
        T.Near(1.2f, npc.interactRadius, "npc radius");
        T.Eq(2, npc.interactKeys.Length, "npc keys count"); T.Eq(KeyCode.F, npc.interactKeys[0], "npc key from the input action"); T.Eq(KeyCode.Return, npc.interactKeys[1], "npc second key");
        T.True(npc.wanders, "npc wanders"); T.Near(5f, npc.wanderRadius, "npc wander radius"); T.Near(1.5f, npc.wanderSpeed, "npc wander speed");
        T.Near(1f, npc.waitMin, "npc wait min"); T.Near(4f, npc.waitMax, "npc wait max"); T.Near(0.25f, npc.idleChance, "npc idle chance");
        T.Eq(0, npc.NextConversation(), "conversation cycle 0"); T.Eq(1, npc.NextConversation(), "conversation cycle 1"); T.Eq(0, npc.NextConversation(), "conversation cycle wraps");

        GameObject guardObject = new GameObject("Guard");
        PluffNpc guard = guardObject.AddComponent<PluffNpc>();
        guard.Configure("{\"custom\":true,\"id\":\"guard\",\"names\":[\"Guard\"]}");
        T.True(guard.isCustom && guard.conversations.Count == 0 && !guard.wanders, "custom npc has no built-in behavior");
        Call(guard, "Awake");
        T.True(PluffNpc.Find("guard") == guard, "custom npc is found by id");
    }

    static void UiConfig()
    {
        GameObject go = new GameObject("sys");
        PluffNpcSystem system = go.AddComponent<PluffNpcSystem>();
        system.Configure(Fx("ui.json"));
        T.Eq("[{key}] speak to {name}", Field(system, "promptText"), "prompt text");
        PluffStyle prompt = (PluffStyle)Field(system, "promptStyle");
        T.Near(22f, prompt.fontSize, "prompt font size"); T.Near(12f, prompt.padding, "prompt padding"); T.Eq("bottom", prompt.anchor, "prompt anchor");
        T.Near(40f, prompt.offset.y, "prompt offset"); T.True(prompt.hasBackground, "prompt background"); T.Near(0.6f, prompt.background.a, "prompt background alpha");
        T.Near(1f, prompt.textColor.r, "prompt text color");
        T.Eq(false, Field(system, "showName"), "dialogue name hidden");
        PluffStyle dialogue = (PluffStyle)Field(system, "dialogueStyle");
        T.Near(600f, dialogue.width, "dialogue width"); T.Near(180f, dialogue.height, "dialogue height"); T.Near(0.9f, dialogue.opacity, "dialogue opacity"); T.Near(3f, dialogue.borderWidth, "dialogue border");
        T.Near(16f, dialogue.padding, "dialogue keeps its built-in padding when not set");
        PluffStyle name = (PluffStyle)Field(system, "nameStyle");
        T.Near(0.533f, name.textColor.r, "name color r"); T.Near(22f, name.fontSize, "name keeps its built-in size");
        T.Eq(true, Field(system, "minimapEnabled"), "minimap on"); T.Eq("circle", Field(system, "minimapShape"), "minimap shape");
        T.Near(140f, ((Vector2)Field(system, "minimapSize")).x, "minimap size"); T.Near(30f, (float)Field(system, "minimapRange"), "minimap range"); T.Eq(true, Field(system, "minimapRotate"), "minimap rotates");
        PluffStyle map = (PluffStyle)Field(system, "minimapStyle");
        T.Eq("bottom-left", map.anchor, "minimap anchor"); T.Near(20f, map.offset.x, "minimap offset");
        PluffMarker player = (PluffMarker)Field(system, "playerMarker");
        T.Eq("triangle", player.shape, "player marker shape"); T.Near(8f, player.size, "player marker size"); T.Near(0f, player.color.r, "player marker color r"); T.Near(1f, player.color.g, "player marker color g");
        PluffMarker npcMarker = (PluffMarker)Field(system, "npcMarker");
        T.Near(10f, npcMarker.size, "npc marker size"); T.Eq("dot", npcMarker.shape, "npc marker keeps its default shape");

        PluffNpcSystem custom = new GameObject("custom").AddComponent<PluffNpcSystem>();
        custom.Configure("{\"renderer\":\"custom\"}");
        T.Eq(false, Field(custom, "drawUi"), "renderer custom draws nothing");
        PluffNpcSystem defaults = new GameObject("defaults").AddComponent<PluffNpcSystem>();
        defaults.Configure("{\"renderer\":\"builtin\",\"prompt\":{\"enabled\":true,\"text\":\"Press {key} to talk\",\"style\":{}},\"dialogue\":{\"enabled\":true,\"show_name\":true,\"style\":{},\"name_style\":{}},\"minimap\":{\"enabled\":false}}");
        T.Eq("Press {key} to talk", Field(defaults, "promptText"), "default prompt text");
        T.Eq(false, Field(defaults, "minimapEnabled"), "minimap off by default");
        T.Near(640f - 640f + 20f, ((PluffStyle)Field(defaults, "promptStyle")).padding + 10f, "built-in prompt padding is 10");
    }

    static void Properties()
    {
        GameObject lamp = new GameObject("Lamp");
        Light light = lamp.AddComponent<Light>();
        Debug.Warnings.Clear();
        PluffProperties.Apply(lamp, Fx("props.json"));
        T.Eq("Untagged", lamp.tag, "properties: GameObject.tag"); T.Eq(5, lamp.layer, "properties: GameObject.layer (number to int)");
        T.Near(25f, light.range, "properties: float"); T.Near(1.5f, light.intensity, "properties: float 1.5");
        T.Eq(LightShadows.Soft, light.shadows, "properties: enum by name");
        T.Near(1f, light.color.r, "properties: color r"); T.Near(0.667f, light.color.g, "properties: color g");
        T.Eq("Lamp", light.name, "properties: string on the component");
        T.Eq(0, Debug.Warnings.Count, "properties: a valid set warns about nothing");

        PluffProperties.Apply(lamp, "{\"Missing\":{\"a\":1},\"Light\":{\"nope\":1,\"range\":\"bad\",\"intensity\":2}}");
        T.Eq(3, Debug.Warnings.Count, "properties: missing component, missing property and bad value each warn");
        T.Near(2f, light.intensity, "properties: valid values still apply next to bad ones");
        T.Near(25f, light.range, "properties: a bad value leaves the old one");
        Debug.Warnings.Clear();
    }

    static void NpcBehavior()
    {
        PluffPlayer.Reset(); PluffNpc.All.Clear(); PluffGame.Clear();
        GameObject playerObject = new GameObject("Player");
        FakeController controller = playerObject.AddComponent<FakeController>(); controller.enabled = true;
        PluffPlayer.Register(controller);
        GameObject npcObject = new GameObject("Ground");
        PluffNpc npc = npcObject.AddComponent<PluffNpc>();
        Call(npc, "Awake"); npc.Configure(Fx("npc.json")); npc.wanders = false;
        npcObject.transform.position = new Vector3(0.6f, 0f, 0f);
        PluffNpcSystem system = new GameObject("sys").AddComponent<PluffNpcSystem>();
        system.Configure(Fx("ui.json"));

        List<string> log = new List<string>();
        foreach (string e in new string[] { "npc_in_range", "npc_out_of_range", "dialogue_open", "dialogue_line", "dialogue_close", "met_elder" })
        {
            string name = e;
            PluffGame.On(name, d => log.Add(name + (d.ContainsKey("text") ? ":" + d["text"] + "#" + d["index"] : "") + "@" + d["npc"]));
        }
        Input.Down.Clear(); Input.PressedNow.Clear();

        Call(system, "Update");
        T.Eq("npc_in_range@elder_1", string.Join(",", log.ToArray()), "walking up to an npc sends npc_in_range");

        log.Clear(); Input.PressedNow.Add(KeyCode.F); Call(system, "Update");
        T.Eq("dialogue_open@elder_1,met_elder@elder_1,dialogue_line:Hello, traveler.#0@elder_1", string.Join(",", log.ToArray()), "pressing the talk key opens the first conversation");
        T.True(!controller.enabled, "the player controller is frozen during a dialogue"); T.True(npc.Busy, "the npc stands still while talking");

        log.Clear(); Call(system, "Update");
        T.Eq("dialogue_line:Welcome.#1@elder_1", string.Join(",", log.ToArray()), "pressing again shows the next line");
        log.Clear(); Call(system, "Update");
        T.Eq("dialogue_close@elder_1", string.Join(",", log.ToArray()), "pressing after the last line closes the dialogue");
        T.True(controller.enabled, "the player controller is unfrozen after the dialogue"); T.True(!npc.Busy, "the npc is free again");

        log.Clear(); Call(system, "Update");
        T.Eq("dialogue_open@elder_1,met_elder@elder_1,dialogue_line:Back again?#0@elder_1", string.Join(",", log.ToArray()), "the next talk opens the next conversation");
        Call(system, "Update");
        Input.PressedNow.Clear();
        log.Clear();
        playerObject.transform.position = new Vector3(50f, 0f, 0f);
        Call(system, "Update");
        T.Eq("npc_out_of_range@elder_1", string.Join(",", log.ToArray()), "walking away sends npc_out_of_range");

        PluffNpc far = new GameObject("Far").AddComponent<PluffNpc>();
        Call(far, "Awake"); far.Configure("{\"custom\":true,\"id\":\"far\"}");
        playerObject.transform.position = new Vector3(0.6f, 0f, 0f);
        log.Clear(); Call(system, "Update");
        T.Eq("npc_in_range@elder_1", string.Join(",", log.ToArray()), "a custom npc is never picked for dialogue");
    }

    static void Wandering()
    {
        PluffNpc.All.Clear();
        GameObject go = new GameObject("Walker");
        PluffNpc npc = go.AddComponent<PluffNpc>();
        Call(npc, "Awake"); npc.Configure("{\"custom\":false,\"dialogue\":[[\"hi\"]],\"interact_radius\":1.2,\"wander\":{\"radius\":3,\"speed\":2,\"wait_min\":0.2,\"wait_max\":0.5,\"idle_chance\":0.1}}");
        go.transform.position = new Vector3(10f, 0f, 10f);
        Call(npc, "Start");
        Time.deltaTime = 0.1f;
        float farthest = 0f; bool moved = false;
        for (int frame = 0; frame < 3000; frame++)
        {
            Call(npc, "Update");
            Vector3 delta = go.transform.position - new Vector3(10f, 0f, 10f);
            if (delta.magnitude > 0.05f) moved = true;
            farthest = Math.Max(farthest, delta.magnitude);
        }
        T.True(moved, "a wandering npc actually moves");
        T.True(farthest <= 3.0f + 0.25f, "a wandering npc never leaves its radius (farthest " + farthest + ")");
        T.Near(0f, go.transform.position.y - 0f, "a wandering npc stays at ground height");
        npc.Busy = true;
        Vector3 before = go.transform.position;
        for (int frame = 0; frame < 100; frame++) Call(npc, "Update");
        T.True((go.transform.position - before).magnitude < 0.0001f, "a busy npc does not move");
    }
}
