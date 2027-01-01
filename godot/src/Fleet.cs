using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

public sealed class Drive { public float top, pull, grip, @base, track, wheel, @lock, stop = 1, take = 1; }
public sealed class Kind { public string name, mat; public bool two; public float hw, hl, m, reach, spin; public float[] offs; public Drive drive; public Many close, near, far, shade; public ArrayMesh body, wheel, whole, small, pane, ownPane, room, roomFar, line; public Many glass, lining, inside, insideFar; public Vector3[] wheels; public int cap; public Craft.Made now, next; /* its shapes of today and of the future */ }
public enum Mode { Parked, Drive, Free, Rest, Hunt, Mine }

// One vehicle, wherever it is and whoever drives it.
public sealed class Veh
{ public float vy_; public float stall; /* its electronics are out until then */ static int born; public readonly float hl2 = ++born * 0.618f; /* a number of its own */ public float hx2, hz2; /* where it was when it last met the walls */
    public Kind k; public Mode mode; public Color paint; public float x, z, y, yaw, vx, vz, w, dmg, tilt, fall, far, px, pz, pyaw, rx, rz, ryaw, roll, still, rested, lastHit = -9, lastDv; public int crew = -1; public bool slump; public float shock; public bool traffic, brake, gone, open, driven, stolen; public (int, int) cell; public int[] rider; public Color shirt; public Action<float, float, float, float, float> onHit;
    // following a lane
    public Lane lane; public List<Vector2> path = new(); public List<float> cum = new(); public List<Gate> gates = new(); public List<float> leaves = new(); public List<int> holds = new(); public float s, v, wait, temper = 1, pull, grab, lag, side, aim, past = -1, idle, green = -99; public Veh block; public Veh lead; public string why = ""; public bool ends, held; public Hunt hunt; public Plan plan; public Ride own; public string tag; public float grab2; public int shots2; public float rest = U.Rnd() * 6, banged; public List<(Vector4 at, Vector4 by)> dents; public int dentN;
    // How hard and where it was hit, in the vehicle's own directions: the shape gives way there
    public void Dent(float wx, float wz, float nx, float nz, float dv, float high = 0.55f, float wide = 1) { if (k.wheel == null) return; float s = MathF.Sin(yaw), c = MathF.Cos(yaw), dx = wx - x, dz = wz - z, l = U.Clamp(dx * c - dz * s, -k.hw, k.hw), f = U.Clamp(dx * s + dz * c, -k.hl, k.hl), depth = MathF.Min(0.42f, 0.03f + (dv - 0.9f) * 0.036f), rad = MathF.Min(1.35f, 0.42f + dv * 0.075f) * wide; dents ??= new(); int q = dents.FindIndex(d => U.Hyp(d.at.X - l, d.at.Z - f) < 0.35f); if (q >= 0) { var (a, b) = dents[q]; dents[q] = (new(a.X, a.Y, a.Z, MathF.Max(a.W, rad)), new(b.X, b.Y, MathF.Min(0.5f, b.Z + depth * 0.7f), 0)); } else { if (dents.Count >= 10) dents.Remove(dents.MinBy(d => d.by.Z)); dents.Add((new(l, high, f, rad), new(nx * c - nz * s, nx * s + nz * c, depth, 0))); } dentN++; }
    public void Snap() { px = x; pz = z; pyaw = yaw; }
}
public sealed class Lane { public Vector2[] line; public int cls, start, end, ej; public bool isShort; public float L, y0, y1, x0, x1, z0, z1; }
public readonly record struct Gate(float s, int j, float yaw, bool straight);

public sealed class Fleet
{
    public static bool future; public readonly Dictionary<string, Kind> kinds = new(); readonly List<Many> all = new();
    public static readonly Dictionary<string, string[]> PAINTS = new() { ["pod"] = new[] { "#e9edf0", "#20262c", "#d8452e", "#2f6fd0", "#e0b23c", "#3b9a72" }, ["police"] = new[] { "#f4f4f2" }, ["car"] = new[] { "#f1f1ee", "#f1f1ee", "#d5d7d8", "#8f9599", "#2b2f34", "#a3191c", "#1d3f6e", "#eceae4" }, ["sedan"] = new[] { "#f1f1ee", "#eceae4", "#c9cccd", "#3a3f44", "#5a1a1f", "#f1f1ee", "#7c8a94", "#20344f" }, ["suv"] = new[] { "#c01d1f", "#f1f1ee", "#e9e7e1", "#33383c", "#4b5a4a", "#f1f1ee", "#8f9599", "#b5532a" }, ["auto"] = new[] { "#ffffff" }, ["bike"] = new[] { "#25282c", "#a01a1e", "#1f4a80", "#8c8f92", "#25282c", "#c9a227", "#3a3d40", "#e8e8e4" }, ["moto"] = new[] { "#17181b", "#17181b", "#7a1216", "#17181b", "#1b3f78", "#2c2f33", "#17181b", "#8f1a1c" }, ["bus"] = new[] { "#2465a8", "#2465a8", "#2f7f56", "#2465a8", "#b3352b" } };
    public Fleet(Node3D into)
    {
        this.into = into;        var p = new Pack("vehicles"); var geos = p.Head.GetProperty("geos"); ArrayMesh G(JsonElement e, string q) => e.TryGetProperty(q, out var v) && v.GetInt32() >= 0 ? p.Shape(geos[v.GetInt32()]) : null;
        var cut = Cabin.Lists(); foreach (var e in p.Head.GetProperty("kinds").EnumerateObject())
        {
            var q = e.Value; var s = q.GetProperty("spec"); var d = q.GetProperty("drive"); float N(JsonElement a, string n) => a.GetProperty(n).GetSingle(); var k = new Kind { name = e.Name, mat = q.GetProperty("mat").GetString(), two = s.GetProperty("two").GetBoolean(), hw = N(s, "hw"), hl = N(s, "hl"), m = N(s, "m"), reach = N(s, "reach"), spin = N(s, "spin"), offs = Land.Nums(s.GetProperty("offs")), drive = new Drive { top = N(d, "top"), pull = N(d, "pull"), grip = N(d, "grip"), @base = N(d, "base"), track = N(d, "track"), wheel = N(d, "wheel"), @lock = N(d, "lock") }, body = G(q, "body"), wheel = G(q, "wheel"), whole = G(q, "near"), wheels = q.GetProperty("wheels").EnumerateArray().Select(w => new Vector3(w[0].GetSingle(), w[1].GetSingle(), w[2].GetSingle())).ToArray() };
            var mat = k.mat == "painted" ? Mats.Get("painted") : Mats.Body(k.name, true); var low = G(q, "far") ?? k.whole; k.close = new Many(into, k.whole, mat, 24, false); k.near = new Many(into, k.whole, mat, 70, false, false); k.far = new Many(into, low, k.mat == "painted" ? mat : Mats.Body(k.name, true, false), 420, false, false); k.shade = new Many(into, low, mat, 160, false); k.shade.ShadowOnly(); all.Add(k.close); all.Add(k.near); all.Add(k.far); all.Add(k.shade); kinds[k.name] = k;
            if (k.mat != "painted") { var c = cut.GetProperty(k.name); k.pane = Cabin.Part(k.whole, c.GetProperty("near")); k.ownPane = Cabin.Part(k.body, c.GetProperty("body")); k.line = Cabin.Part(k.whole, c.GetProperty("lining")); k.room = Mats.Room(k.name, true); k.roomFar = Mats.Room(k.name, false); Many M(Mesh m, Material q, int cap) { var n = new Many(into, m, q, cap, false, false); all.Add(n); return n; } k.glass = M(k.pane, Mats.Glass(k.name), 94); k.lining = M(k.line, Mats.Lining(k.name), 94); k.inside = M(k.room, Mats.Cabin, 16); k.insideFar = M(k.roomFar, Mats.Cabin, 94); } k.now = new() { body = k.body, wheel = k.wheel, whole = k.whole, far = low, pane = k.ownPane, line = k.line }; k.small = k.pane;
        }
        { var k = new Kind { name = "pod", mat = "painted", hw = 1.15f, hl = 2.15f, m = 950, reach = 2.5f, spin = 0.3f, offs = new[] { -1.1f, 0, 1.1f }, wheels = Array.Empty<Vector3>(), drive = new Drive { top = 46, pull = 9, grip = 8, @base = 2.6f, take = 1, track = 1.8f, wheel = 0.3f, @lock = 0.5f } }; var made = Craft.Of_(k); var mat = Mats.Craft("pod", true, false); k.whole = k.body = made.whole; k.close = new Many(into, made.whole, mat, 8, false); k.near = new Many(into, made.whole, mat, 12, false, false); k.far = new Many(into, made.far, mat, 24, false, false); k.shade = new Many(into, made.far, mat, 10, false); k.shade.ShadowOnly(); all.Add(k.close); all.Add(k.near); all.Add(k.far); all.Add(k.shade); k.now = k.next = made; kinds["pod"] = k; }
    }
    // The same vehicles in the shape of another time
    public void Switch(bool to)
    {
        if (to == future) return; future = to; foreach (var k in kinds.Values)
        {
            if (k.name == "pod") continue; var n = to ? k.next ??= Craft.Of_(k) : k.now; k.body = n.body; k.wheel = n.wheel; k.whole = n.whole; k.ownPane = n.pane; k.pane = to ? n.pane : k.small; k.line = n.line; bool flat = k.mat == "painted" && !to; Material near = flat ? Mats.Get("painted") : Mats.Body(k.name, true), far = flat ? near : Mats.Body(k.name, true, false); k.close.Use(k.whole, near); k.near.Use(k.whole, near); k.far.Use(n.far, far); k.shade.Use(n.far, near); if (k.glass != null) { k.glass.Use(k.pane, Mats.Glass(k.name)); k.lining.Use(k.line, Mats.Lining(k.name)); }
        }
        fine.Clear(); foreach (var h in hurt) { h.node.QueueFree(); } hurt.Clear();
    }
    public static Color Lin(string hex) => new Color(hex).SrgbToLinear();
    public void Begin() { Rays.cars.Clear(); foreach (var m in all) m.Count = 0; foreach (var h in hurt) h.used = false; }
    // Vehicles that have been hit are drawn one by one, each with its own dents
    sealed class Hurt { public MeshInstance3D node, pane; public ShaderMaterial mat, clear; public Veh v; public int n = -1; public bool used; } readonly List<Hurt> hurt = new(); readonly Node3D into; readonly Dictionary<string, Mesh> fine = new();
    public Mesh Fine(string key, Mesh m) { if (!fine.TryGetValue(key, out var f)) fine[key] = f = Split.Mesh(m, 0.2f); return f; }
    public static void Dents(ShaderMaterial m, Veh v) { int n = v.dents?.Count ?? 0; var a = new Vector4[10]; var b = new Vector4[10]; for (int i = 0; i < n; i++) (a[i], b[i]) = v.dents[i]; m.SetShaderParameter("dents", n); m.SetShaderParameter("dent_at", a); m.SetShaderParameter("dent_by", b); }
    public static Color Trim(Veh b) => b.own is { stripe: not "" } r && b.k.wheel != null ? new Color(r.stripe) : new Color(0, 0, 0, 0);
    bool One(Veh b, in Transform3D t)
    {
        var h = hurt.Find(q => q.v == b) ?? hurt.Find(q => !q.used && (q.v == null || q.v.far > 80 || q.v.mode == Mode.Mine)); if (h == null) { if (hurt.Count >= 12) return false; hurt.Add(h = new Hurt { node = new MeshInstance3D(), pane = new MeshInstance3D { CastShadow = GeometryInstance3D.ShadowCastingSetting.Off } }); into.AddChild(h.node); h.node.AddChild(h.pane); }
        if (h.v != b) { if (h.v?.k != b.k) { h.mat = Mats.Body(b.k.name, false); h.node.Mesh = Fine(b.k.name + "+", b.k.whole); h.node.MaterialOverride = h.mat; h.clear = Mats.Glass(b.k.name); h.pane.Mesh = Fine(b.k.name + "~", b.k.pane); h.pane.MaterialOverride = h.clear; } h.v = b; h.n = -1; } if (h.n != b.dentN) { h.n = b.dentN; Dents(h.mat, b); Dents(h.clear, b); h.node.SetInstanceShaderParameter("paint", b.paint.LinearToSrgb()); h.node.SetInstanceShaderParameter("trim", Trim(b)); } h.used = true; h.node.Visible = true; h.node.Transform = t; h.node.SetInstanceShaderParameter("lamps", new Vector4(0.35f, b.brake ? 1 : 0, 0.001f + b.roll % 1f * 0.998f, b.mode is Mode.Drive or Mode.Hunt ? 1 : 0)); return true;
    }
    // How full a vehicle is: its own number, somebody at the wheel, how likely each other seat is taken
    public static Color Aboard(Veh b, bool drives) => new(MathF.Abs(b.paint.R * 9.1f + b.paint.B * 5.7f + b.hl2) % 1f, b.slump ? 0.75f : drives ? 1 : 0, b.k.name == "bus" ? 1 : 2 + Crew(b), 0);
    // Who sits beside and behind the driver, a bit for each seat
    public static int Crew(Veh b) { if (b.crew < 0) { b.crew = 0; if (b.k.mat != "painted" && b.k.name != "bus") for (int i = 0; i < 3; i++) if (MathF.Abs(MathF.Sin(b.hl2 * 91.7f + i * 7.3f) * 437.5f) % 1 < (b.k.name == "police" ? 0.5f : 0.28f)) b.crew |= 1 << i; } return b.crew; }
    public void Draw(Veh b, in Transform3D t, float d) { if (d < 28.5f && b.k.glass != null && View.Sees(t.Origin.X, t.Origin.Y + 1, t.Origin.Z, b.k.hl + 1)) { var who = Aboard(b, b.traffic || b.mode is Mode.Drive or Mode.Hunt); (d < 11 && b.k.inside.Count < b.k.inside.Cap ? b.k.inside : b.k.insideFar).Add(t, who); if (b.dents == null) { b.k.lining.Add(t, who); b.k.glass.Add(t, who); } /* a crushed car has its own glass, and its lining would stick out */ } if ((b.dents != null || b.own is { stripe: not "" } && b.k.wheel != null) && d < 70 && One(b, t)) return; float a = b.k.mat == "painted" && !future && b.k.name != "pod" ? 1 : b.roll % 1f * 0.999f + (b.brake ? 2 : 0) + (b.mode is Mode.Drive or Mode.Hunt ? 4 : 0); var c = new Color(b.paint.R, b.paint.G, b.paint.B, a); if (Rays.on && d < 46) Rays.cars.Add((b.k.whole, b.k.close.Node.MaterialOverride, t, b.paint)); if (d < View.Full && b.k.close.Count < b.k.close.Cap) { b.k.close.Add(t, c); return; } if (d < View.Shadow) b.k.shade.Add(t, c); if (View.Sees(t.Origin.X, t.Origin.Y + 1, t.Origin.Z, b.k.hl + 2)) (d > 42 || b.k.near.Count >= b.k.near.Cap ? b.k.far : b.k.near).Add(t, c); }
    public void End() { foreach (var m in all) m.Send(); foreach (var h in hurt) if (!h.used) h.node.Visible = false; }
}


// Cuts long edges in halves until a shape is fine enough to bend. An edge is cut or not by its length alone, so
// neighbouring triangles always agree and no gaps open.
public static class Split
{
    struct P { public Vector3 v, n; public Vector2 uv; public Color c; public Vector4 q; public static P Mid(P a, P b) => new() { v = (a.v + b.v) / 2, n = (a.n + b.n).Normalized(), uv = (a.uv + b.uv) / 2, c = a.c.Lerp(b.c, 0.5f), q = (a.q + b.q) / 2 }; }
    public static ArrayMesh Mesh(Mesh m, float edge)
    {
        var o = new ArrayMesh(); for (int s = 0; s < m.GetSurfaceCount(); s++)
        {
            var a = m.SurfaceGetArrays(s); var v = (Vector3[])a[0]; var n = (Vector3[])a[1]; var c = a[3].VariantType == Variant.Type.Nil ? null : (Color[])a[3]; var uv = a[4].VariantType == Variant.Type.Nil ? null : (Vector2[])a[4]; var q = a[6].VariantType == Variant.Type.Nil ? null : (float[])a[6]; int w = q == null ? 0 : q.Length / v.Length; var ix = a[12].VariantType == Variant.Type.Nil ? null : (int[])a[12]; if (ix == null || ix.Length == 0) ix = Enumerable.Range(0, v.Length).ToArray();
            P Get(int i) => new() { v = v[i], n = n[i], uv = uv == null ? default : uv[i], c = c == null ? Colors.White : c[i], q = w == 0 ? default : new(q[i * w], w > 1 ? q[i * w + 1] : 0, w > 2 ? q[i * w + 2] : 0, w > 3 ? q[i * w + 3] : 0) }; var list = new List<P>(ix.Length); foreach (int i in ix) list.Add(Get(i));
            for (int pass = 0; pass < 4; pass++) { var next = new List<P>(list.Count * 2); bool any = false; for (int i = 0; i < list.Count; i += 3) { P x = list[i], y = list[i + 1], z = list[i + 2]; bool L(P g, P h) => g.v.DistanceTo(h.v) > edge; void T(P g, P h, P k) { next.Add(g); next.Add(h); next.Add(k); } bool wheel = x.q.Z > 0.5f, A = !wheel && L(x, y), B = !wheel && L(y, z), C = !wheel && L(z, x); any |= A || B || C; P ab = P.Mid(x, y), bc = P.Mid(y, z), ca = P.Mid(z, x); if (A && B && C) { T(x, ab, ca); T(ab, y, bc); T(ca, bc, z); T(ab, bc, ca); } else if (A && B) { T(x, ab, z); T(ab, bc, z); T(ab, y, bc); } else if (B && C) { T(y, bc, x); T(bc, ca, x); T(bc, z, ca); } else if (C && A) { T(z, ca, y); T(ca, ab, y); T(ca, x, ab); } else if (A) { T(x, ab, z); T(ab, y, z); } else if (B) { T(y, bc, x); T(bc, z, x); } else if (C) { T(z, ca, y); T(ca, x, y); } else T(x, y, z); } list = next; if (!any) break; }
            var st = new SurfaceTool(); st.Begin(Godot.Mesh.PrimitiveType.Triangles); if (w > 0) st.SetCustomFormat(0, SurfaceTool.CustomFormat.RgbaFloat); foreach (var p in list) { st.SetNormal(p.n); st.SetUV(p.uv); st.SetColor(p.c); if (w > 0) st.SetCustom(0, new(p.q.X, p.q.Y, p.q.Z, p.q.W)); st.AddVertex(p.v); } st.Index(); st.Commit(o);
        }
        return o;
    }
}
