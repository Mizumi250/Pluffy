// C# runtime for NPCs, the dialogue and prompt UI, the minimap and the built-in NPC events. It is added to the
// generated runtime script and is driven by the shared schema in engine/game/common/game-schema.js: every value
// the DSL can set arrives as JSON and is applied here. The built-in look is drawn with IMGUI so it needs no
// packages; `ui.renderer: custom` switches the drawing off and leaves the logic and events running.

export function npcRuntimeCs() {
  return String.raw`public static class PluffData
{
    public static Dictionary<string, object> Map(Dictionary<string, object> map, string key)
    {
        object value;
        return map != null && map.TryGetValue(key, out value) ? value as Dictionary<string, object> : null;
    }
    public static List<object> List(Dictionary<string, object> map, string key)
    {
        object value;
        return map != null && map.TryGetValue(key, out value) ? value as List<object> : null;
    }
    public static string Text(Dictionary<string, object> map, string key, string fallback)
    {
        object value;
        return map != null && map.TryGetValue(key, out value) && value is string ? (string)value : fallback;
    }
    public static float Number(Dictionary<string, object> map, string key, float fallback)
    {
        object value;
        return map != null && map.TryGetValue(key, out value) && value is double ? (float)(double)value : fallback;
    }
    public static bool Flag(Dictionary<string, object> map, string key, bool fallback)
    {
        object value;
        return map != null && map.TryGetValue(key, out value) && value is bool ? (bool)value : fallback;
    }
    public static Vector2 Pair(Dictionary<string, object> map, string key, Vector2 fallback)
    {
        List<object> list = List(map, key);
        if (list == null || list.Count != 2 || !(list[0] is double) || !(list[1] is double)) return fallback;
        return new Vector2((float)(double)list[0], (float)(double)list[1]);
    }
    public static Color Hex(string hex, Color fallback)
    {
        Color color;
        return hex != null && ColorUtility.TryParseHtmlString(hex, out color) ? color : fallback;
    }
}

// The player the NPC system watches. The scene loader registers the movement controller it creates.
public static class PluffPlayer
{
    public static Transform Transform;
    public static readonly List<Behaviour> Controllers = new List<Behaviour>();

    public static void Reset() { Transform = null; Controllers.Clear(); }

    public static void Register(Behaviour controller)
    {
        Transform = controller.transform;
        Controllers.Add(controller);
    }

    public static void SetControllersEnabled(bool enabled)
    {
        foreach (Behaviour controller in Controllers) { if (controller != null) controller.enabled = enabled; }
    }
}

public sealed class PluffNpc : MonoBehaviour
{
    public static readonly List<PluffNpc> All = new List<PluffNpc>();

    public string npcId = "";
    public string displayName = "Wanderer";
    public bool isCustom;
    public List<List<string>> conversations = new List<List<string>>();
    public float interactRadius = 1.2f;
    public KeyCode[] interactKeys = new KeyCode[] { KeyCode.E };
    public string onInteract = "";
    public bool wanders;
    public float wanderRadius = 4f, wanderSpeed = 1.5f, waitMin = 1f, waitMax = 4f, idleChance = 0.25f;
    public bool Busy;

    int conversationIndex;
    Vector3 home;
    Vector3 direction;
    float timer;
    bool moving;

    public string Id { get { return npcId.Length > 0 ? npcId : name; } }

    public static PluffNpc Find(string id)
    {
        foreach (PluffNpc npc in All) { if (npc != null && npc.Id == id) return npc; }
        return null;
    }

    public int NextConversation()
    {
        int index = conversationIndex;
        conversationIndex = (conversationIndex + 1) % conversations.Count;
        return index;
    }

    void Awake() { All.Add(this); }
    void OnDestroy() { All.Remove(this); }
    void Start() { home = transform.position; PickAction(); }

    public void Configure(string json)
    {
        Dictionary<string, object> values = PluffJson.Parse(json) as Dictionary<string, object>;
        if (values == null) return;
        isCustom = PluffData.Flag(values, "custom", false);
        npcId = PluffData.Text(values, "id", "");
        List<object> names = PluffData.List(values, "names");
        if (names != null && names.Count > 0 && names[0] is string) displayName = (string)names[0];
        onInteract = PluffData.Text(values, "on_interact", "");
        if (isCustom) return;

        conversations.Clear();
        List<object> all = PluffData.List(values, "dialogue");
        if (all != null)
        {
            foreach (object conversation in all)
            {
                List<object> items = conversation as List<object>;
                if (items == null) continue;
                List<string> lines = new List<string>();
                foreach (object line in items) { if (line is string) lines.Add((string)line); }
                if (lines.Count > 0) conversations.Add(lines);
            }
        }
        interactRadius = PluffData.Number(values, "interact_radius", 1.2f);
        List<object> keys = PluffData.List(values, "interact_keys");
        if (keys != null)
        {
            List<KeyCode> parsed = new List<KeyCode>();
            foreach (object key in keys) { if (key is string) parsed.Add((KeyCode)Enum.Parse(typeof(KeyCode), (string)key)); }
            if (parsed.Count > 0) interactKeys = parsed.ToArray();
        }
        Dictionary<string, object> wander = PluffData.Map(values, "wander");
        wanders = wander != null;
        if (wander != null)
        {
            wanderRadius = PluffData.Number(wander, "radius", 4f);
            wanderSpeed = PluffData.Number(wander, "speed", 1.5f);
            waitMin = PluffData.Number(wander, "wait_min", 1f);
            waitMax = PluffData.Number(wander, "wait_max", 4f);
            idleChance = PluffData.Number(wander, "idle_chance", 0.25f);
        }
    }

    void Update()
    {
        if (isCustom || !wanders || Busy || wanderSpeed <= 0f) return;
        timer -= Time.deltaTime;
        if (timer <= 0f) PickAction();
        if (!moving) return;

        Vector3 step = direction * wanderSpeed * Time.deltaTime;
        Vector3 next = transform.position + step;
        Vector3 fromHome = next - home;
        fromHome.y = 0f;
        if (fromHome.magnitude > wanderRadius || Blocked(step.magnitude))
        {
            moving = false;
            timer = UnityEngine.Random.Range(waitMin, waitMax);
            return;
        }
        transform.position = next;
        transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(direction), 10f * Time.deltaTime);
    }

    void PickAction()
    {
        timer = UnityEngine.Random.Range(waitMin, waitMax);
        if (UnityEngine.Random.value < idleChance) { moving = false; return; }
        float angle = UnityEngine.Random.Range(0f, Mathf.PI * 2f);
        direction = new Vector3(Mathf.Cos(angle), 0f, Mathf.Sin(angle));
        moving = true;
    }

    bool Blocked(float distance)
    {
        RaycastHit hit;
        Vector3 origin = transform.position + Vector3.up * 0.3f;
        return Physics.SphereCast(origin, 0.25f, direction, out hit, distance + 0.3f);
    }
}

public sealed class PluffStyle
{
    public bool hasBackground;
    public Color background = new Color(0f, 0f, 0f, 0f);
    public Color textColor = Color.white;
    public Color borderColor = Color.white;
    public float borderWidth, padding, fontSize = 18f, opacity = 1f, width, height;
    public string anchor = "center";
    public Vector2 offset;
    public Texture2D texture;

    public PluffStyle Copy() { return (PluffStyle)MemberwiseClone(); }

    // Starts from the built-in look and overrides only what the Tatemono set.
    public PluffStyle With(Dictionary<string, object> map)
    {
        PluffStyle style = Copy();
        if (map == null) return style;
        if (map.ContainsKey("background")) { style.hasBackground = true; style.background = PluffData.Hex(PluffData.Text(map, "background", null), style.background); }
        style.textColor = PluffData.Hex(PluffData.Text(map, "text_color", null), style.textColor);
        style.borderColor = PluffData.Hex(PluffData.Text(map, "border_color", null), style.borderColor);
        style.borderWidth = PluffData.Number(map, "border_width", style.borderWidth);
        style.padding = PluffData.Number(map, "padding", style.padding);
        style.fontSize = PluffData.Number(map, "font_size", style.fontSize);
        style.opacity = PluffData.Number(map, "opacity", style.opacity);
        style.width = PluffData.Number(map, "width", style.width);
        style.height = PluffData.Number(map, "height", style.height);
        style.anchor = PluffData.Text(map, "anchor", style.anchor);
        style.offset = PluffData.Pair(map, "offset", style.offset);
        string texture = PluffData.Text(map, "texture", null);
        if (texture != null) style.texture = Resources.Load<Texture2D>(texture);
        return style;
    }
}

public sealed class PluffMarker
{
    public Color color = Color.white;
    public float size = 6f;
    public string shape = "dot";
    public Texture2D texture;

    public static PluffMarker From(Dictionary<string, object> map, PluffMarker fallback)
    {
        PluffMarker marker = new PluffMarker();
        marker.color = PluffData.Hex(PluffData.Text(map, "color", null), fallback.color);
        marker.size = PluffData.Number(map, "size", fallback.size);
        marker.shape = PluffData.Text(map, "shape", fallback.shape);
        string texture = PluffData.Text(map, "texture", null);
        if (texture != null) marker.texture = Resources.Load<Texture2D>(texture);
        return marker;
    }
}

public sealed class PluffNpcSystem : MonoBehaviour
{
    bool drawUi = true;
    bool promptEnabled = true, dialogueEnabled = true, showName = true, minimapEnabled;
    string promptText = "Press {key} to talk";
    PluffStyle promptStyle, dialogueStyle, nameStyle, minimapStyle;
    string minimapShape = "rect";
    Vector2 minimapSize = new Vector2(160f, 120f);
    float minimapRange;
    bool minimapRotate;
    PluffMarker playerMarker, npcMarker;

    PluffNpc nearest;
    PluffNpc talking;
    List<string> lines;
    int lineIndex;

    static Texture2D circleTexture, triangleTexture;

    public void Configure(string json)
    {
        promptStyle = new PluffStyle { hasBackground = true, background = new Color(0f, 0f, 0f, 0.67f), padding = 10f, fontSize = 18f, anchor = "bottom", offset = new Vector2(0f, 80f) };
        dialogueStyle = new PluffStyle { hasBackground = true, background = PluffData.Hex("#101820E6", Color.black), borderWidth = 2f, padding = 16f, fontSize = 20f, anchor = "bottom", offset = new Vector2(0f, 24f) };
        nameStyle = new PluffStyle { textColor = PluffData.Hex("#FFD166", Color.yellow), fontSize = 22f };
        minimapStyle = new PluffStyle { hasBackground = true, background = new Color(0f, 0f, 0f, 0.6f), borderWidth = 1f, anchor = "top-right", offset = new Vector2(12f, 12f) };
        playerMarker = new PluffMarker { color = Color.white, size = 6f, shape = "dot" };
        npcMarker = new PluffMarker { color = PluffData.Hex("#FFD166", Color.yellow), size = 5f, shape = "dot" };

        Dictionary<string, object> ui = PluffJson.Parse(json) as Dictionary<string, object>;
        if (ui == null) return;
        if (PluffData.Text(ui, "renderer", "builtin") == "custom") { drawUi = false; return; }

        Dictionary<string, object> prompt = PluffData.Map(ui, "prompt");
        promptEnabled = PluffData.Flag(prompt, "enabled", true);
        promptText = PluffData.Text(prompt, "text", promptText);
        promptStyle = promptStyle.With(PluffData.Map(prompt, "style"));

        Dictionary<string, object> dialogue = PluffData.Map(ui, "dialogue");
        dialogueEnabled = PluffData.Flag(dialogue, "enabled", true);
        showName = PluffData.Flag(dialogue, "show_name", true);
        dialogueStyle = dialogueStyle.With(PluffData.Map(dialogue, "style"));
        nameStyle = nameStyle.With(PluffData.Map(dialogue, "name_style"));

        Dictionary<string, object> minimap = PluffData.Map(ui, "minimap");
        minimapEnabled = PluffData.Flag(minimap, "enabled", false);
        minimapShape = PluffData.Text(minimap, "shape", "rect");
        minimapSize = PluffData.Pair(minimap, "size", minimapSize);
        minimapStyle = minimapStyle.With(PluffData.Map(minimap, "style"));
        minimapStyle.anchor = PluffData.Text(minimap, "anchor", minimapStyle.anchor);
        minimapStyle.offset = PluffData.Pair(minimap, "offset", minimapStyle.offset);
        object range;
        minimapRange = minimap != null && minimap.TryGetValue("range", out range) && range is double ? (float)(double)range : 0f;
        minimapRotate = PluffData.Flag(minimap, "rotate_with_player", false);
        Dictionary<string, object> markers = PluffData.Map(minimap, "markers");
        playerMarker = PluffMarker.From(PluffData.Map(markers, "player"), playerMarker);
        npcMarker = PluffMarker.From(PluffData.Map(markers, "npc"), npcMarker);
    }

    void Update()
    {
        if (talking != null)
        {
            if (PluffKeys.Pressed(talking.interactKeys)) AdvanceDialogue();
            return;
        }
        PluffNpc closest = FindNearest();
        if (closest != nearest)
        {
            if (nearest != null) PluffGame.Emit("npc_out_of_range", NpcData(nearest));
            nearest = closest;
            if (nearest != null) PluffGame.Emit("npc_in_range", NpcData(nearest));
        }
        if (nearest != null && PluffKeys.Pressed(nearest.interactKeys)) OpenDialogue(nearest);
    }

    PluffNpc FindNearest()
    {
        if (PluffPlayer.Transform == null) return null;
        Vector3 player = PluffPlayer.Transform.position;
        PluffNpc best = null;
        float bestDistance = float.MaxValue;
        foreach (PluffNpc npc in PluffNpc.All)
        {
            if (npc == null || npc.isCustom || npc.conversations.Count == 0) continue;
            Vector3 delta = npc.transform.position - player;
            delta.y = 0f;
            float distance = delta.magnitude;
            if (distance <= npc.interactRadius && distance < bestDistance) { best = npc; bestDistance = distance; }
        }
        return best;
    }

    static Dictionary<string, object> NpcData(PluffNpc npc)
    {
        Dictionary<string, object> data = new Dictionary<string, object>();
        data["npc"] = npc.Id;
        data["name"] = npc.displayName;
        return data;
    }

    void OpenDialogue(PluffNpc npc)
    {
        talking = npc;
        npc.Busy = true;
        lines = npc.conversations[npc.NextConversation()];
        lineIndex = 0;
        PluffPlayer.SetControllersEnabled(false);
        PluffGame.Emit("dialogue_open", NpcData(npc));
        if (npc.onInteract.Length > 0) PluffGame.Emit(npc.onInteract, NpcData(npc));
        EmitLine();
    }

    void EmitLine()
    {
        Dictionary<string, object> data = NpcData(talking);
        data["text"] = lines[lineIndex];
        data["index"] = (double)lineIndex;
        PluffGame.Emit("dialogue_line", data);
    }

    void AdvanceDialogue()
    {
        lineIndex++;
        if (lineIndex >= lines.Count) { CloseDialogue(); return; }
        EmitLine();
    }

    void CloseDialogue()
    {
        PluffNpc npc = talking;
        talking = null;
        PluffPlayer.SetControllersEnabled(true);
        if (npc == null) return;
        npc.Busy = false;
        PluffGame.Emit("dialogue_close", NpcData(npc));
    }

    void LateUpdate()
    {
        if (talking == null && lines != null && nearest == null) lines = null;
    }

    void OnGUI()
    {
        if (!drawUi) return;
        if (minimapEnabled) DrawMinimap();
        if (talking != null) { if (dialogueEnabled) DrawDialogue(); }
        else if (nearest != null && promptEnabled) DrawPrompt();
    }

    static string KeyLabel(KeyCode key)
    {
        if (key == KeyCode.Return) return "Enter";
        return key.ToString();
    }

    static Rect Place(string anchor, Vector2 size, Vector2 offset)
    {
        float x, y;
        if (anchor.EndsWith("left")) x = offset.x;
        else if (anchor.EndsWith("right")) x = Screen.width - size.x - offset.x;
        else x = (Screen.width - size.x) / 2f + offset.x;
        if (anchor.StartsWith("top")) y = offset.y;
        else if (anchor.StartsWith("bottom")) y = Screen.height - size.y - offset.y;
        else y = (Screen.height - size.y) / 2f + offset.y;
        return new Rect(x, y, size.x, size.y);
    }

    static Color Faded(Color color, float opacity)
    {
        color.a *= opacity;
        return color;
    }

    static GUIStyle TextStyle(PluffStyle style, FontStyle fontStyle)
    {
        GUIStyle label = new GUIStyle(GUI.skin.label);
        label.wordWrap = true;
        label.fontSize = Mathf.RoundToInt(style.fontSize);
        label.fontStyle = fontStyle;
        label.alignment = TextAnchor.UpperLeft;
        label.normal.textColor = Faded(style.textColor, style.opacity);
        return label;
    }

    static void DrawBox(Rect rect, PluffStyle style)
    {
        Color previous = GUI.color;
        if (style.texture != null)
        {
            GUI.color = new Color(1f, 1f, 1f, style.opacity);
            GUI.DrawTexture(rect, style.texture, ScaleMode.StretchToFill);
        }
        else if (style.hasBackground)
        {
            GUI.color = Faded(style.background, style.opacity);
            GUI.DrawTexture(rect, Texture2D.whiteTexture);
        }
        if (style.borderWidth > 0f)
        {
            float border = style.borderWidth;
            GUI.color = Faded(style.borderColor, style.opacity);
            GUI.DrawTexture(new Rect(rect.x, rect.y, rect.width, border), Texture2D.whiteTexture);
            GUI.DrawTexture(new Rect(rect.x, rect.yMax - border, rect.width, border), Texture2D.whiteTexture);
            GUI.DrawTexture(new Rect(rect.x, rect.y, border, rect.height), Texture2D.whiteTexture);
            GUI.DrawTexture(new Rect(rect.xMax - border, rect.y, border, rect.height), Texture2D.whiteTexture);
        }
        GUI.color = previous;
    }

    void DrawPrompt()
    {
        string text = promptText.Replace("{key}", KeyLabel(nearest.interactKeys[0])).Replace("{name}", nearest.displayName);
        GUIStyle label = TextStyle(promptStyle, FontStyle.Normal);
        label.wordWrap = false;
        Vector2 content = label.CalcSize(new GUIContent(text));
        Vector2 size = new Vector2(promptStyle.width > 0f ? promptStyle.width : content.x + promptStyle.padding * 2f, promptStyle.height > 0f ? promptStyle.height : content.y + promptStyle.padding * 2f);
        Rect rect = Place(promptStyle.anchor, size, promptStyle.offset);
        DrawBox(rect, promptStyle);
        GUI.Label(new Rect(rect.x + promptStyle.padding, rect.y + promptStyle.padding, rect.width - promptStyle.padding * 2f, rect.height - promptStyle.padding * 2f), text, label);
    }

    void DrawDialogue()
    {
        Vector2 size = new Vector2(dialogueStyle.width > 0f ? dialogueStyle.width : Mathf.Min(640f, Screen.width - 40f), dialogueStyle.height > 0f ? dialogueStyle.height : 150f);
        Rect rect = Place(dialogueStyle.anchor, size, dialogueStyle.offset);
        DrawBox(rect, dialogueStyle);
        float pad = dialogueStyle.padding;
        float top = rect.y + pad;
        if (showName)
        {
            float nameHeight = nameStyle.fontSize * 1.5f;
            GUI.Label(new Rect(rect.x + pad, top, rect.width - pad * 2f, nameHeight), talking.displayName, TextStyle(nameStyle, FontStyle.Bold));
            top += nameHeight;
        }
        GUI.Label(new Rect(rect.x + pad, top, rect.width - pad * 2f, rect.yMax - top - pad), lines[lineIndex], TextStyle(dialogueStyle, FontStyle.Normal));
    }

    static Texture2D Circle()
    {
        if (circleTexture == null)
        {
            int size = 64;
            circleTexture = new Texture2D(size, size, TextureFormat.RGBA32, false);
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = (x + 0.5f) / size * 2f - 1f;
                    float dy = (y + 0.5f) / size * 2f - 1f;
                    float alpha = Mathf.Clamp01((1f - Mathf.Sqrt(dx * dx + dy * dy)) * size * 0.5f);
                    circleTexture.SetPixel(x, y, new Color(1f, 1f, 1f, alpha));
                }
            }
            circleTexture.Apply();
        }
        return circleTexture;
    }

    static Texture2D Triangle()
    {
        if (triangleTexture == null)
        {
            int size = 64;
            triangleTexture = new Texture2D(size, size, TextureFormat.RGBA32, false);
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = (x + 0.5f) / size * 2f - 1f;
                    float height = (y + 0.5f) / size;
                    triangleTexture.SetPixel(x, y, new Color(1f, 1f, 1f, Mathf.Abs(dx) <= 1f - height ? 1f : 0f));
                }
            }
            triangleTexture.Apply();
        }
        return triangleTexture;
    }

    static void DrawMarker(Vector2 center, PluffMarker marker)
    {
        Rect rect = new Rect(center.x - marker.size / 2f, center.y - marker.size / 2f, marker.size, marker.size);
        Texture2D texture = marker.texture;
        Color previous = GUI.color;
        if (texture != null) GUI.color = Color.white;
        else
        {
            texture = marker.shape == "square" ? Texture2D.whiteTexture : (marker.shape == "triangle" ? Triangle() : Circle());
            GUI.color = marker.color;
        }
        GUI.DrawTexture(rect, texture);
        GUI.color = previous;
    }

    void DrawMinimap()
    {
        bool circle = minimapShape == "circle";
        Vector2 size = circle ? new Vector2(Mathf.Min(minimapSize.x, minimapSize.y), Mathf.Min(minimapSize.x, minimapSize.y)) : minimapSize;
        Rect rect = Place(minimapStyle.anchor, size, minimapStyle.offset);

        if (circle && minimapStyle.texture == null)
        {
            Color previous = GUI.color;
            GUI.color = Faded(minimapStyle.hasBackground ? minimapStyle.background : new Color(0f, 0f, 0f, 0.6f), minimapStyle.opacity);
            GUI.DrawTexture(rect, Circle());
            GUI.color = previous;
        }
        else DrawBox(rect, minimapStyle);

        if (PluffPlayer.Transform == null) return;
        Vector3 center = PluffPlayer.Transform.position;
        float half = minimapRange > 0f ? minimapRange : AutoRange(center);
        float yaw = minimapRotate ? PluffPlayer.Transform.eulerAngles.y * Mathf.Deg2Rad : 0f;
        float scale = Mathf.Min(rect.width, rect.height) / 2f / half;
        float radius = Mathf.Min(rect.width, rect.height) / 2f;

        GUI.BeginGroup(rect);
        Vector2 middle = new Vector2(rect.width / 2f, rect.height / 2f);
        foreach (PluffNpc npc in PluffNpc.All)
        {
            if (npc == null) continue;
            Vector3 delta = npc.transform.position - center;
            float x = delta.x * Mathf.Cos(yaw) - delta.z * Mathf.Sin(yaw);
            float y = delta.x * Mathf.Sin(yaw) + delta.z * Mathf.Cos(yaw);
            Vector2 point = new Vector2(middle.x + x * scale, middle.y - y * scale);
            if (circle ? (point - middle).magnitude > radius : (point.x < 0f || point.y < 0f || point.x > rect.width || point.y > rect.height)) continue;
            DrawMarker(point, npcMarker);
        }
        DrawMarker(middle, playerMarker);
        GUI.EndGroup();
    }

    // With no fixed range the map shows every NPC, and never zooms in closer than ten meters.
    float AutoRange(Vector3 center)
    {
        float farthest = 0f;
        foreach (PluffNpc npc in PluffNpc.All)
        {
            if (npc == null) continue;
            Vector3 delta = npc.transform.position - center;
            delta.y = 0f;
            farthest = Mathf.Max(farthest, delta.magnitude);
        }
        return Mathf.Max(10f, farthest * 1.15f);
    }
}

`
}
