using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Everything drawn over the picture: two joysticks, buttons, small map, menu.
public partial class Hud : Control
{
    public sealed class Stick { public int id = -1; public Vector2 at, knob; public float X => knob.X / R; public float Y => knob.Y / R; public const float R = 62; }
    public readonly Stick left = new(), right = new(); public bool walking, hand, menu, playing; public float look; int lookId = -1; public string say = "", street = "", stats = ""; public float sayT; public float speed, health = 100, load; public string loading = "Loading"; public bool canDoor; public string doorText = "Get out";
    public Action onDoor, onChange, onReset; public readonly Dictionary<string, string> opt = new() { ["Graphics"] = "High", ["Time"] = "Auto", ["Weather"] = "Auto", ["Frames a second"] = "60", ["People and traffic"] = "Normal", ["Frame counter"] = "On" };
    static readonly (string name, string[] of)[] ROWS = { ("Graphics", new[] { "Low", "Medium", "High", "Ultra" }), ("Time", new[] { "Auto", "Day", "Evening", "Night" }), ("Weather", new[] { "Auto", "Clear", "Rain" }), ("Frames a second", new[] { "60", "90", "120" }), ("People and traffic", new[] { "Few", "Normal", "Many" }), ("Frame counter", new[] { "On", "Off" }) };
    readonly List<(Rect2 r, Action go)> taps = new(); Font font; public Map map; public string device = ""; Vector2 S => GetViewportRect().Size; float inset;
    public override void _Ready() { SetAnchorsPreset(LayoutPreset.FullRect); MouseFilter = MouseFilterEnum.Ignore; font = GetThemeDefaultFont(); Load(); map = new Map { Position = new(0, 0), Size = new(150, 150), ClipContents = true, MouseFilter = MouseFilterEnum.Ignore, Visible = false }; AddChild(map); }
    void Load() { var c = new ConfigFile(); if (c.Load("user://settings.cfg") == Error.Ok) foreach (var (n, of) in ROWS) { string v = (string)c.GetValue("s", n, opt[n]); if (of.Contains(v)) opt[n] = v; } } void Save() { var c = new ConfigFile(); foreach (var (k, v) in opt) c.SetValue("s", k, v); c.Save("user://settings.cfg"); }
    public void Set(string k, string v) { opt[k] = v; Save(); onChange?.Invoke(); } public void Say(string t, float s = 3) { say = t; sayT = s; }
    Vector2 Hand => new(S.X - 214 - inset, S.Y - 62); Vector2 Door => new(S.X - 62 - inset, S.Y * 0.40f); Vector2 Menu => new(S.X - 42 - inset, 38);
    public override void _Input(InputEvent e)
    {
        if (e is InputEventScreenTouch t) { if (t.Pressed) Down(t.Index, t.Position); else Up(t.Index); } else if (e is InputEventScreenDrag d) { if (left.id == d.Index) Move(left, d.Position, walking); else if (right.id == d.Index) Move(right, d.Position, true); else if (lookId == d.Index) look += d.Relative.X; }
    }
    void Move(Stick s, Vector2 p, bool both) { var d = p - s.at; if (!both) d.Y = 0; s.knob = d.LimitLength(Stick.R); }
    void Down(int id, Vector2 p)
    {
        if (!playing) return; if (menu) { foreach (var (r, go) in taps.ToArray()) if (r.HasPoint(p)) { go(); return; } return; }
        if (p.DistanceTo(Menu) < 34) { menu = true; Release(); return; } if (canDoor && p.DistanceTo(Door) < 44) { onDoor?.Invoke(); return; } if (!walking && p.DistanceTo(Hand) < 38) { hand = true; handId = id; return; }
        var at = new Vector2(p.X, Mathf.Clamp(p.Y, 80, S.Y - 70)); if (p.X < S.X * 0.4f && p.Y > S.Y * 0.3f && left.id < 0) { left.id = id; left.at = at; left.knob = Vector2.Zero; } else if (p.X > S.X * 0.68f && p.Y > S.Y * 0.45f && right.id < 0) { right.id = id; right.at = at; right.knob = Vector2.Zero; } else if (lookId < 0) lookId = id;
    }
    int handId = -1; void Up(int id) { if (left.id == id) { left.id = -1; left.knob = Vector2.Zero; } if (right.id == id) { right.id = -1; right.knob = Vector2.Zero; } if (lookId == id) lookId = -1; if (handId == id) { handId = -1; hand = false; } } public void Release() { foreach (int i in new[] { left.id, right.id, lookId, handId }) if (i >= 0) Up(i); }
    public override void _Notification(int what) { if (what == NotificationWMGoBackRequest) { if (playing) { menu = !menu; Release(); } } else if (what == NotificationApplicationFocusOut) Release(); }
    static float Soft(float v, float p = 1.4f) => MathF.Sign(v) * MathF.Pow(MathF.Max(0, MathF.Abs(v) - 0.07f) / 0.93f, p); static float K(params Key[] k) => k.Any(q => Godot.Input.IsPhysicalKeyPressed(q)) ? 1 : 0;
    public Wheel Read(float dt) { float side = K(Key.Right, Key.D) - K(Key.Left, Key.A); if (walking) return default; float pedal = Soft(-right.Y, 1.1f); return new Wheel { steer = side != 0 ? side : Soft(left.X), gas = MathF.Max(K(Key.Up, Key.W), pedal), brake = MathF.Max(K(Key.Down, Key.S), -pedal), hand = hand || K(Key.Space) > 0 ? 1 : 0 }; }
    public (float x, float y, bool run) Go(float dt) { float side = K(Key.Right, Key.D) - K(Key.Left, Key.A), fwd = K(Key.Down, Key.S) - K(Key.Up, Key.W); if (right.id >= 0) look += Soft(right.X, 1.6f) * 460 * dt; return (side != 0 ? side : left.X, fwd != 0 ? fwd : left.Y, left.knob.Length() > Stick.R * 0.9f || K(Key.Shift) > 0); }
    public override void _Process(double dt) { if (sayT > 0) sayT -= (float)dt; var safe = DisplayServer.GetDisplaySafeArea(); var win = DisplayServer.WindowGetSize(); inset = OS.HasFeature("mobile") && win.X > 0 ? Mathf.Clamp(Mathf.Max(safe.Position.X, win.X - safe.End.X) * S.X / win.X, 0, 60) : 0; map.Position = new(14 + inset, 14); map.Visible = playing && !menu; map.QueueRedraw(); QueueRedraw(); }

    static readonly Color INK = new(0.04f, 0.06f, 0.08f, 0.55f), PAPER = new(1, 1, 1, 0.92f), GOLD = new("#ffd23f"), DIM = new(1, 1, 1, 0.32f);
    void Text(string t, Vector2 at, int size, Color c, HorizontalAlignment a = HorizontalAlignment.Left, float w = -1) { var p = a == HorizontalAlignment.Center ? at - new Vector2(w / 2, 0) : a == HorizontalAlignment.Right ? at - new Vector2(w, 0) : at; DrawStringOutline(font, p, t, a, w, size, 4, new Color(0, 0, 0, 0.55f * c.A)); DrawString(font, p, t, a, w, size, c); }
    void Pill(Rect2 r, Color c) => DrawStyleBox(new StyleBoxFlat { BgColor = c, CornerRadiusTopLeft = 12, CornerRadiusTopRight = 12, CornerRadiusBottomLeft = 12, CornerRadiusBottomRight = 12 }, r);
    void Base(Stick s, Vector2 home, string up, string down, string side) { bool on = s.id >= 0; var at = on ? s.at : home; DrawCircle(at, Stick.R + 8, new Color(0.04f, 0.06f, 0.08f, on ? 0.38f : 0.24f)); DrawArc(at, Stick.R + 8, 0, Mathf.Tau, 48, DIM, 2, true); if (up != "") { Text(up, at + new Vector2(0, -Stick.R + 14), 14, PAPER, HorizontalAlignment.Center, 90); Text(down, at + new Vector2(0, Stick.R - 2), 14, PAPER, HorizontalAlignment.Center, 90); } else if (side != "") { Text("‹", at + new Vector2(-Stick.R + 4, 8), 24, PAPER, HorizontalAlignment.Center, 30); Text("›", at + new Vector2(Stick.R - 4, 8), 24, PAPER, HorizontalAlignment.Center, 30); } DrawCircle(at + s.knob, 28, new Color(1, 1, 1, on ? 0.75f : 0.42f)); }
    public override void _Draw()
    {
        taps.Clear(); if (!playing) { DrawRect(new(Vector2.Zero, S), new Color(0.06f, 0.1f, 0.13f)); Text("Namma Indiranagar", new(S.X / 2, S.Y * 0.42f), 44, PAPER, HorizontalAlignment.Center, 800); Text(loading, new(S.X / 2, S.Y * 0.52f), 18, DIM with { A = 0.8f }, HorizontalAlignment.Center, 800); DrawRect(new(S.X / 2 - 160, S.Y * 0.58f, 320, 6), DIM); DrawRect(new(S.X / 2 - 160, S.Y * 0.58f, 320 * load, 6), GOLD); Credit(); return; }
        if (menu) { Panel(); return; }
        Base(left, new(118 + inset, S.Y - 112), "", "", walking ? "" : "s"); Base(right, new(S.X - 106 - inset, S.Y - 112), walking ? "" : "GO", "BRAKE", "");
        if (!walking) { DrawCircle(Hand, 30, hand ? new Color(0.85f, 0.2f, 0.15f, 0.8f) : INK); Text("P", Hand + new Vector2(0, 8), 22, PAPER, HorizontalAlignment.Center, 60); Text($"{MathF.Abs(speed) * 3.6f:0}", new(S.X / 2, S.Y - 48), 40, PAPER, HorizontalAlignment.Center, 200); Text("km/h", new(S.X / 2, S.Y - 30), 13, PAPER, HorizontalAlignment.Center, 100); }
        if (canDoor) { DrawCircle(Door, 38, INK); DrawArc(Door, 38, 0, Mathf.Tau, 40, GOLD, 2, true); var w = doorText.Split('\n'); for (int i = 0; i < w.Length; i++) Text(w[i], Door + new Vector2(0, 5 + (i - (w.Length - 1) / 2f) * 16), 14, PAPER, HorizontalAlignment.Center, 90); }
        DrawCircle(Menu, 22, INK); for (int i = -1; i < 2; i++) DrawLine(Menu + new Vector2(-9, i * 6), Menu + new Vector2(9, i * 6), PAPER, 2.5f, true);
        var bar = new Rect2(map.Position.X, map.Position.Y + 156, 150, 7); DrawRect(bar, INK); DrawRect(new(bar.Position, new(150 * Mathf.Clamp(health / 100, 0, 1), 7)), health > 40 ? new Color("#5fd38a") : new Color("#ff6a4d")); if (street != "") Text(street, bar.Position + new Vector2(0, 24), 14, PAPER);
        if (opt["Frame counter"] == "On") { int i = 0; foreach (var l in stats.Split('\n')) Text(l, new(S.X - 78 - inset, 30 + i++ * 16), 13, PAPER, HorizontalAlignment.Right, 420); } if (sayT > 0) { var w = font.GetStringSize(say, HorizontalAlignment.Left, -1, 18).X + 36; Pill(new(S.X / 2 - w / 2, 24, w, 36), INK); Text(say, new(S.X / 2, 48), 18, PAPER with { A = Mathf.Min(1, sayT * 2) }, HorizontalAlignment.Center, w); } Credit();
    }
    void Credit() => Text("© OpenStreetMap contributors", new(S.X / 2, S.Y - 8), 12, PAPER, HorizontalAlignment.Center, 320);
    void Panel()
    {
        DrawRect(new(Vector2.Zero, S), new Color(0.02f, 0.04f, 0.06f, 0.72f)); float x = S.X / 2 - 330, y = 44; Text("Namma Indiranagar", new(x, y), 28, PAPER); y += 14;
        foreach (var (n, of) in ROWS) { Text(n, new(x, y + 30), 17, PAPER); float bx = x + 190; foreach (var o in of) { var r = new Rect2(bx, y + 4, 108, 42); bool on = opt[n] == o; Pill(r, on ? GOLD : new Color(1, 1, 1, 0.12f)); DrawString(font, r.Position + new Vector2(0, 27), o, HorizontalAlignment.Center, r.Size.X, 16, on ? new Color(0.1f, 0.1f, 0.1f) : PAPER); string name = n, val = o; taps.Add((r, () => { opt[name] = val; Save(); onChange?.Invoke(); })); bx += 118; } y += 52; }
        void B(string t, float bx, float w, Action a) { var r = new Rect2(bx, y + 14, w, 48); Pill(r, new Color(1, 1, 1, 0.18f)); DrawString(font, r.Position + new Vector2(0, 31), t, HorizontalAlignment.Center, w, 17, PAPER); taps.Add((r, a)); } B("Continue", x, 200, () => menu = false); B("Back to the start", x + 212, 220, () => { menu = false; onReset?.Invoke(); }); B("Close the game", x + 444, 216, () => GetTree().Quit()); Text(device, new(S.X / 2, S.Y - 26), 12, DIM with { A = 0.7f }, HorizontalAlignment.Center, 900); Credit();
    }
}

// The small map in the corner. It turns with the player.
public partial class Map : Control
{
    public readonly List<(Vector2[] p, int cls, string name, Rect2 box)> roads = new(); public Vector2 at; public float yaw, reach = 130; static readonly float[] W = { 2, 3, 5, 7 }; static readonly Color[] C = { new("#d5d9dc"), new("#ffffff"), new("#ffffff"), new("#ffd672") };
    public string Street() { string best = ""; float bd = 22; foreach (var r in roads) { if (r.name == "" || !r.box.Grow(20).HasPoint(at)) continue; for (int i = 1; i < r.p.Length; i++) { float d = Geometry2D.GetClosestPointToSegment(at, r.p[i - 1], r.p[i]).DistanceTo(at) - r.cls * 1.5f; if (d < bd) { bd = d; best = r.name; } } } return best; }
    public override void _Draw() { var c = Size / 2; DrawRect(new(Vector2.Zero, Size), new Color("#aebfae") with { A = 0.86f }); float k = c.X / reach, s = MathF.Sin(yaw), q = MathF.Cos(yaw); Vector2 P(Vector2 p) { var d = (p - at) * k; return c + new Vector2(-(d.X * q - d.Y * s), -(d.X * s + d.Y * q)); } var view = new Rect2(at - Vector2.One * reach * 1.5f, Vector2.One * reach * 3); for (int pass = 0; pass < 4; pass++) foreach (var r in roads) if (r.cls == pass && r.box.Intersects(view)) DrawPolyline(r.p.Select(P).ToArray(), C[pass], W[pass]); DrawColoredPolygon(new[] { c + new Vector2(0, -9), c + new Vector2(6, 7), c + new Vector2(0, 3), c + new Vector2(-6, 7) }, new Color("#1a6dff")); DrawRect(new(Vector2.Zero, Size), new Color(1, 1, 1, 0.6f), false, 2); }
}
