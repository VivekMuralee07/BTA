using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Realistic people and animals (Microsoft Rocketbox, MIT), many at once: every movement was worked out
// beforehand as rows of bone positions, and the graphics chip bends the bodies.
public sealed class Crowd
{
    public static readonly int[] MEN = { 1, 2, 3, 4, 5, 15, 16, 17, 18, 19, 20, 21 }, WOMEN = { 6, 7, 8, 10, 23, 24, 25, 26 }; public const int PLAYER = 0, COW = 11, DOG = 12, GUARD = 22, BUILDER = 21, VEIL = 26;
    public static Color Cloth(int who) => who is BUILDER or VEIL or COW or DOG ? TINTS[0] : U.Pick(TINTS); // some clothes are never dyed
    public sealed class Clip { public int at, n; public float speed; public bool once; } public sealed class Model { public string name; public Dictionary<string, Clip> clips; public Many many, fine, plain, low, shade; public IEnumerable<Many> All => new[] { many, fine, plain, low, shade }.Where(m => m != null); public bool animal; public Skel skel; public Mesh lightest; }
    public sealed class Look { public string shown; public int row = -1, old = -1; public float fade; } // so that a change of movement is blended
    public readonly Model[] models; float dt = 0.016f; public static readonly Color[] TINTS = new[] { "#ffffff", "#ffffff", "#ffffff", "#ffffff" }.Select(Fleet.Lin).Concat(new[] { ("#e8e2d2", 0.25f), ("#b9cfe6", 0.3f), ("#a8322c", 0.35f), ("#c9762a", 0.4f), ("#d8b04a", 0.4f), ("#2f6e54", 0.35f), ("#2c5a94", 0.3f), ("#6d3a74", 0.35f), ("#b4527c", 0.4f), ("#7d8c5a", 0.4f), ("#8a5a3c", 0.45f), ("#4c5a68", 0.35f), ("#2f8a94", 0.35f) }.Select(q => Fleet.Lin(q.Item1) with { A = q.Item2 })).ToArray(); // a: how much of the cloth's own colour stays
    // Poses worked out live, such as a falling body: one line of a small picture each, sent once a frame
    public const int SLOTS = 64, WIDE = 69; readonly float[] poses = new float[WIDE * 4 * SLOTS]; readonly byte[] raw = new byte[WIDE * 16 * SLOTS]; readonly ImageTexture live = ImageTexture.CreateFromImage(Image.CreateEmpty(WIDE, SLOTS, false, Image.Format.Rgbaf)); readonly bool[] used = new bool[SLOTS]; bool fresh; readonly Vector3[] joints = new Vector3[32];
    // When in a movement the left foot is furthest ahead, so that walking can flow into running
    readonly Dictionary<(int, string), float> foot0 = new(); public float Foot0(int who, string clip) { if (foot0.TryGetValue((who, clip), out float f)) return f; var m = models[who]; var c = m.clips[clip]; float best = -9; int at = 0; for (int i = 0; i < c.n; i++) { var j = m.skel.Joints(m.skel.Row(c.at + i)); float d = j[m.skel.id["L_Foot"]].Z - j[m.skel.id["R_Foot"]].Z; if (d > best) { best = d; at = i; } } return foot0[(who, clip)] = at / (float)c.n; }
    // Things in people's hands: a phone, a glass of tea
    Many phone, cup; readonly Dictionary<(int, string), string> side = new(); void Carry(int who, string clip, Pose p, in Transform3D at)
    {
        var s = models[who].skel; if (!side.TryGetValue((who, clip), out var h)) { var c = models[who].clips[clip]; var a = s.Joints(s.Row(c.at + c.n / 2)); var hd = a[s.id["Head"]]; h = side[(who, clip)] = a[s.id["L_Hand"]].DistanceTo(hd) < a[s.id["R_Hand"]].DistanceTo(hd) ? "L" : "R"; }
        var j = s.Joints(p, joints2); Vector3 hand = j[s.id[h + "_Hand"]], d = (hand - j[s.id[h + "_Forearm"]]).Normalized(), to = j[s.id["Head"]] - hand; bool tea = clip == "drink"; Vector3 y = tea ? (Vector3.Up * 2 + d).Normalized() : clip == "phone" ? (d * 0.5f + Vector3.Up).Normalized() : d, z = (to - y * to.Dot(y)).Normalized(); (tea ? cup : phone).Add(at * new Transform3D(new Basis(y.Cross(z), y, z), hand + d * 0.085f + z * (tea ? 0.03f : 0.022f)), default);
    }
    readonly Vector3[] joints2 = new Vector3[32]; static bool Holds(string c) => c is "phone" or "text" or "drink"; static StandardMaterial3D Stuff(string c, float r) => new() { AlbedoColor = new Color(c), Roughness = r };
    public int Take() { for (int i = 0; i < SLOTS; i++) if (!used[i]) { used[i] = true; return i; } return -1; } public void Give(int i) => used[i] = false;
    public void Write(int slot, Skel r, Pose p) { r.Joints(p, joints); for (int i = 0; i < r.n; i++) { var m = new Transform3D(new Basis(p.rot[i]), joints[i]) * r.inv[i]; int o = (slot * WIDE + i * 3) * 4; Vector3 x = m.Basis.X, y = m.Basis.Y, z = m.Basis.Z, t = m.Origin; for (int k = 0; k < 3; k++) { poses[o + k * 4] = x[k]; poses[o + k * 4 + 1] = y[k]; poses[o + k * 4 + 2] = z[k]; poses[o + k * 4 + 3] = t[k]; } } fresh = true; }
    public (int a, int b, float mix) Index(int who, string clip, float t) { var c = models[who].clips[clip]; float f = Frame(c, clip, t); int a = (int)f, b = c.once ? Math.Min(c.n - 1, a + 1) : (a + 1) % c.n; return (c.at + a, c.at + b, f - a); }
    // Draw a body whose pose is in a slot
    public float Mouth; /* how wide mouths are open right now */ public void Live(int who, int slot, float x, float y, float z, float yaw, float size, Color tint, float speak = 0, string clip = null, Body body = null) { var m = models[who]; var at = U.Place(x, y, z, 0, yaw, 0, size); if (body != null && clip != null && Holds(clip) && m.clips.ContainsKey(clip)) Carry(who, clip, body.last, at); var row = new Color(-1 - slot, -1 - slot, 0, speak > 0 ? Mouth : speak); if (Close(m, U.Hyp(x - Eye.X, z - Eye.Z))) { m.fine.Add(at, row, tint); m.shade.Add(at, row, tint); } else m.many.Add(at, row, tint); }
    public float Near = 7; bool Close(Model m, float d) => m.fine != null && d < Near && m.fine.Count < m.fine.Cap; // everyone this near is drawn with every triangle
    public Crowd(Node3D into)
    {
        phone = new Many(into, new BoxMesh { Size = new(0.072f, 0.15f, 0.009f), Material = Stuff("#15171b", 0.25f) }, null, 16, false); cup = new Many(into, new CylinderMesh { TopRadius = 0.034f, BottomRadius = 0.027f, Height = 0.085f, RadialSegments = 12, Rings = 1, Material = Stuff("#a5632e", 0.15f) }, null, 16, false);
        var p = new Pack("people"); models = p.Head.GetProperty("people").EnumerateArray().Select((q, i) =>
        {
            int w = q.GetProperty("w").GetInt32(), h = q.GetProperty("h").GetInt32(); int O(string k) => q.GetProperty(k).GetInt32(); string name = q.GetProperty("name").GetString(); ulong f = 0;
            (ArrayMesh, Godot.Collections.Array, int) Shape(JsonElement g)
            {
                int O(string k) => g.GetProperty(k).GetInt32(); int n = O("n"), ni = O("ni"); var pos = p.Get<float>(O("pos"), n * 3); var uv = p.Get<float>(O("uv"), n * 2); var nor = p.Get<sbyte>(O("nor"), n * 3); var bi = p.Get<byte>(O("bi"), n * 4); var bw = p.Get<byte>(O("bw"), n * 4); var idx = p.Get<ushort>(O("idx"), ni);
                var V = new Vector3[n]; var N = new Vector3[n]; var U_ = new Vector2[n]; var A = new float[n * 4]; var B = new float[n * 4]; for (int k = 0; k < n; k++) { V[k] = new(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); N[k] = new Vector3(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]).Normalized(); U_[k] = new(uv[k * 2], uv[k * 2 + 1]); float s = 0; for (int j = 0; j < 4; j++) s += bw[k * 4 + j]; for (int j = 0; j < 4; j++) { A[k * 4 + j] = bi[k * 4 + j]; B[k * 4 + j] = bw[k * 4 + j] / MathF.Max(1, s); } }
                var I = new int[ni]; for (int k = 0; k < ni; k += 3) { I[k] = idx[k]; I[k + 1] = idx[k + 2]; I[k + 2] = idx[k + 1]; } var a = new Godot.Collections.Array(); a.Resize((int)Mesh.ArrayType.Max); a[(int)Mesh.ArrayType.Vertex] = V; a[(int)Mesh.ArrayType.Normal] = N; a[(int)Mesh.ArrayType.TexUV] = U_; a[(int)Mesh.ArrayType.Custom0] = A; a[(int)Mesh.ArrayType.Custom1] = B; a[(int)Mesh.ArrayType.Index] = I;
                f = ((ulong)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift) | ((ulong)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom1Shift); if (g.TryGetProperty("face", out var fc)) { a[(int)Mesh.ArrayType.Custom2] = p.Get<byte>(fc.GetInt32(), n * 4).ToArray(); f |= (ulong)Mesh.ArrayCustomFormat.Rgba8Snorm << (int)Mesh.ArrayFormat.FormatCustom2Shift; } // eyelids, jaw, eyeballs
                var o = new ArrayMesh(); o.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a, null, null, (Mesh.ArrayFormat)f); return (o, a, ni);
            }
            ArrayMesh full = null; if (q.TryGetProperty("fine", out var fq) && fq.ValueKind == JsonValueKind.Object) full = Shape(fq).Item1; var (mesh, a, ni) = Shape(q);
            // The same body with a quarter of the triangles, for shadows and for people far off
            var light = mesh; var im = new ImporterMesh(); im.AddSurface(Mesh.PrimitiveType.Triangles, a, null, new Godot.Collections.Dictionary(), null, "", f); im.GenerateLods(25, 60, new Godot.Collections.Array()); for (int k = 0; k < im.GetSurfaceLodCount(0); k++) { var li = im.GetSurfaceLodIndices(0, k); if (li.Length < ni / 5) break; var la = im.GetSurfaceArrays(0); la[(int)Mesh.ArrayType.Index] = li; light = new ArrayMesh(); light.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, la, null, null, (Mesh.ArrayFormat)f); if (li.Length < ni / 3) break; }
            if (OS.GetCmdlineUserArgs().Contains("--bare")) GD.Print($"body {name}: {ni / 3} triangles, light {light.SurfaceGetArrayIndexLen(0) / 3}");
            var rows = Image.CreateFromData(w, h, false, Image.Format.Rgbah, p.Get<byte>(O("bones"), w * h * 8).ToArray()); var bones = ImageTexture.CreateFromImage(rows); Texture2D Pic(string s) => ResourceLoader.Exists($"res://people/{name}{s}.webp") ? GD.Load<Texture2D>($"res://people/{name}{s}.webp") : null; var hd = Pic("_hd"); var nm = Pic("_n");
            var m = new ShaderMaterial { Shader = GD.Load<Shader>("res://shaders/people.gdshader") }; m.SetShaderParameter("map", hd ?? Pic("")); if (nm != null) { m.SetShaderParameter("nor", nm); m.SetShaderParameter("fine", 1f); } else m.SetShaderParameter("beast", 1f); if (full != null) { m.SetShaderParameter("face", 1f); m.SetShaderParameter("seed", i * 0.173f); var jw = q.GetProperty("jaw"); m.SetShaderParameter("jaw", new Vector2(jw[0].GetSingle(), jw[1].GetSingle())); } m.SetShaderParameter("bones", bones); m.SetShaderParameter("live", live);
            var sk = i is COW or DOG ? null : new Skel(q.GetProperty("rig"), rows); sk?.Feel(a); return new Model { lightest = light, name = name, animal = i is COW or DOG, skel = sk, many = new Many(into, i == 0 ? full : mesh, m, i == 0 ? 3 : 40, true), fine = i == 0 || full == null ? null : new Many(into, full, m, 8, true, false), plain = i == 0 ? null : new Many(into, mesh, m, 40, true, false), low = i == 0 ? null : new Many(into, light, m, 60, true, false), shade = i == 0 ? null : Dark(new Many(into, light, m, 40, true)), clips = q.GetProperty("clips").EnumerateObject().ToDictionary(c => c.Name, c => new Clip { at = c.Value.GetProperty("at").GetInt32(), n = c.Value.GetProperty("n").GetInt32(), speed = c.Value.GetProperty("speed").GetSingle(), once = c.Value.TryGetProperty("once", out var o) && o.ValueKind == JsonValueKind.True }) };
        }).ToArray();
    }
    public Vector3 Eye; public float Shade = 28; public void Begin(float dt, Vector3 eye) { this.dt = dt; Eye = eye; foreach (var m in models) foreach (var q in m.All) q.Count = 0; phone.Count = cup.Count = 0; Rays.walkers.Clear(); } public void End() { if (fresh) { fresh = false; Buffer.BlockCopy(poses, 0, raw, 0, raw.Length); live.Update(Image.CreateFromData(WIDE, SLOTS, false, Image.Format.Rgbaf, raw)); } foreach (var m in models) foreach (var q in m.All) q.Send(); phone.Send(); cup.Send(); }
    static Many Dark(Many m) { m.ShadowOnly(); return m; }
    static float Frame(Clip c, string name, float t) { float f = t * 30; if (c.once) return U.Clamp(f, 0, c.n - 1); if (name == "phone") { f %= 2 * c.n - 2; return f >= c.n - 1 ? 2 * c.n - 2 - f : f; } f %= c.n; return f < 0 ? f + c.n : f; }
    // Draw one body this frame. t: seconds into the movement
    public void Draw(int who, string clip, float t, float x, float y, float z, float yaw, float tilt, float size, Color tint, Look self = null, float speak = 0)
    {
        var m = models[who]; var c = m.clips[clip]; float f = Frame(c, clip, t); int a = (int)f, b = c.once ? Math.Min(c.n - 1, a + 1) : (a + 1) % c.n; float mix = f - a; int ra = c.at + a, rb = c.at + b;
        if (self != null) { if (self.shown != clip) { self.old = self.row; self.shown = clip; self.fade = 1; } self.row = ra; self.fade = MathF.Max(0, self.fade - dt * 6.5f); if (self.old >= 0 && self.fade > 0) { rb = self.old; mix = self.fade; } } var at = U.Place(x, y, z, tilt, yaw, 0, size); if (Rays.on) Rays.walkers.Add((who, ra, at)); if (Holds(clip) && m.skel != null && U.Hyp(x - Eye.X, z - Eye.Z) < 13) Carry(who, clip, m.skel.Row(ra), at); var row = new Color(ra, rb, mix, speak > 0 ? Mouth : speak); float d = U.Hyp(x - Eye.X, z - Eye.Z); if (Close(m, d)) { m.fine.Add(at, row, tint); m.shade.Add(at, row, tint); return; } if (m.plain == null || d < 7) { m.many.Add(at, row, tint); return; }
        if (d < Shade) m.shade.Add(at, row, tint); if (View.Sees(x, y + 1, z, 2)) (d > 24 ? m.low : m.plain).Add(at, row, tint);
    }
}

// People on the footpaths, street dogs and cows, and anyone riding a vehicle. A walker follows a footpath line,
// steps round things in the way, and at the end crosses to another footpath nearby or turns back.
public sealed class Walkers
{
    public sealed class Path { public Vector2[] p; public float[] cum; public float L, x0, x1, z0, z1; public int busy; } public enum M { Walk, Stand, Kerb, Cross, Dodge, Down, Flee, Fight, Yield, Stare, Call, Cop, Act }
    public sealed class Person : Fighter
    {
        public bool den, blind; public float hx, hz, hideT, shy; // a place to hide behind, whether the player is hidden from here and for how long

        public float roofX, roofZ, roofY = float.NaN; public int k_ = U.R.Next(64); public float ox, oz; /* how far the picture of somebody in a train is ahead of them */ public int wild; public float wildT = 3 + U.Rnd() * 25, barkT = U.Rnd() * 20; internal int chat;         public int dir; internal Path path, next; internal bool nextEnd; public float s, off, size, wait, natural, pace, tilt, vx, vz, stuck, bend, sx, sz, temper, cool, think, side = 1, gap = 1.5f, reel, angry, head, jam, way; public int turn = 1; public Color tint; public M mode; public bool animal, brave, tough, beaten, victim, caller, cop, over; public Veh unit; public int lv; public float gate; public bool actor, foe, ally, sees, dead, searched; public float rise, gore, squash, drip, trace; public bool pooled; internal Vector2 smear; public string gun; public float full = 80, aimed, power = 1, skill, lost, steer; public int shots; internal List<Vector2> trail; internal float trailT; internal Vector2? step; public string tag; public (float x, float z)? face; internal Vector2 to, at; internal List<string> combo = new(); internal Person pal; internal Crowd.Look look = new();
        public bool Fighting => mode == M.Fight || angry > 0; public Person() { clip = "walk"; }
    }
    readonly Land land; public readonly Crowd crowd; readonly Signals signals; readonly List<Path> paths = new(); readonly Dictionary<(int, int), List<(Path p, bool end, Vector2 q)>> cells = new(); public readonly List<Person> list = new(); public int target = 60; public float range = 110; int tick; List<(Path p, float sum)> close; float cx, cz, cr, sum, room; public Action<Person, Veh, float> onKnock; public Action onReport; public Action<Person, float> onCop, onArmed; public float power = 9; public Func<Person, float, float, int, Vector2?> way; public Action<float, float, Action<Veh>> parked; readonly List<Veh> solid = new(); public Fx fx; public Action<Person> onDeath; List<Veh> cars = new(); Foot foot;
    static readonly string[] STAND = { "phone", "text", "text", "wait", "look", "idle" }; public readonly List<(float x, float z)> onRoad = new(); public Func<float, float, float, int> level = (_, _, _) => 0;
    public Walkers(Land land, Crowd crowd, Signals signals)
    {
        this.land = land; this.crowd = crowd; this.signals = signals;
        foreach (var f in land.net.GetProperty("walks").EnumerateArray().Select(Land.Nums).Concat(land.wide.Walks())) { var p = new List<Vector2>(); for (int i = 1; i + 1 < f.Length; i += 2) p.Add(new(f[i] / 100, f[i + 1] / 100)); var run = new List<Vector2> { p[0] }; void Out() { if (run.Count > 1) Make((int)f[0], run.ToArray()); } for (int i = 1; i < p.Count; i++) { if (land.walls.Clear(p[i - 1].X, p[i - 1].Y, p[i].X, p[i].Y, 0.4f) < 1) { Out(); run = new() { p[i] }; } else run.Add(p[i]); } Out(); }
        void Make(int busy, Vector2[] p) { var cum = new float[p.Length]; for (int i = 1; i < p.Length; i++) cum[i] = cum[i - 1] + p[i].DistanceTo(p[i - 1]); var w = new Path { p = p, cum = cum, L = cum[^1], busy = busy, x0 = p.Min(q => q.X), x1 = p.Max(q => q.X), z0 = p.Min(q => q.Y), z1 = p.Max(q => q.Y) }; paths.Add(w); foreach (bool e in new[] { false, true }) { var q = e ? p[^1] : p[0]; var k = ((int)MathF.Floor(q.X / 20), (int)MathF.Floor(q.Y / 20)); if (!cells.TryGetValue(k, out var l)) cells[k] = l = new(); l.Add((w, e, q)); } }
    }
    static Vector2 Along(Path w, float s) { int i = 1; while (i < w.cum.Length - 1 && w.cum[i] < s) i++; float d = w.cum[i] - w.cum[i - 1]; return w.p[i - 1].Lerp(w.p[i], U.Clamp((s - w.cum[i - 1]) / (d == 0 ? 1 : d), 0, 1)); } static float Heading(Person w) => U.YawOf(Along(w.path, MathF.Max(0, w.s - 0.5f)), Along(w.path, MathF.Min(w.path.L, w.s + 0.5f))) + (w.dir < 0 ? MathF.PI : 0);
    Path Pick(float x, float z) { if (close == null || U.Hyp(cx - x, cz - z) > 25 || cr != range) { close = new(); sum = 0; float len = 0, r = range; foreach (var p in paths) if (x > p.x0 - r && x < p.x1 + r && z > p.z0 - r && z < p.z1 + r) { close.Add((p, sum += p.L * p.busy)); len += MathF.Min(p.L, 2 * r); } cx = x; cz = z; cr = r; room = len / 9; } float q = U.Rnd() * sum; foreach (var (p, s) in close) if (s > q) return p; return null; }
    float Most => MathF.Min(target, close == null ? target : room);
    void Spawn(float ex, float ez, float eyaw, bool first)
    {
        var w = Pick(ex, ez); if (w == null) return; float s = U.Rnd() * w.L; var p = Along(w, s); float dx = p.X - ex, dz = p.Y - ez, d = U.Hyp(dx, dz); if (d > range || (!first && d < 45) || (!first && d < range * 0.75f && (dx * MathF.Sin(eyaw) + dz * MathF.Cos(eyaw)) / d > 0.35f)) return;
        float roll = U.Rnd(); bool cow = roll > 0.985f && w.busy == 1, dog = !cow && roll > 0.93f; int who = cow ? Crowd.COW : dog ? Crowd.DOG : U.Rnd() < 0.58f ? U.Pick(Crowd.MEN) : U.Pick(Crowd.WOMEN); float nat = crowd.models[who].clips["walk"].speed;
        var b = new Person { who = who, path = w, s = s, dir = U.Rnd() < 0.5f ? 1 : -1, x = p.X, z = p.Y, y = 0.13f, off = (U.Rnd() - 0.5f) * (w.busy > 1 ? 1.5f : 0.5f), t = U.Rnd() * 9, size = cow ? 1 : dog ? 0.8f : 0.93f + U.Rnd() * 0.1f, tint = Crowd.Cloth(who), animal = cow || dog, natural = nat, pace = nat * (0.82f + U.Rnd() * 0.36f) }; b.brave = !b.animal && U.Rnd() < (Crowd.WOMEN.Contains(who) ? 0.35f : 0.7f); b.tough = U.Rnd() < 0.3f; b.yaw = Heading(b);
        if (U.Rnd() < (cow ? 0.8f : dog ? 0.45f : 0.16f)) { b.mode = M.Stand; b.clip = b.animal ? "idle" : U.Pick(STAND); b.wait = 20 + U.Rnd() * 60; b.yaw = U.Rnd() * 6.28f; for (int i = 0; i < 3; i++) Solid(b); } (b.x, b.z) = land.walls.Walk(b.x, b.z, b.x + 0.01f, b.z, 0.25f); b.sx = b.x; b.sz = b.z; b.y = land.Foot(b.x, b.z); list.Add(b);
        if (!b.animal && b.mode == M.Stand && U.Rnd() < 0.5f) { int o = U.Rnd() < 0.5f ? U.Pick(Crowd.MEN) : U.Pick(Crowd.WOMEN); float fx = MathF.Sin(b.yaw), fz = MathF.Cos(b.yaw); if (o != who && land.walls.Clear(b.x, b.z, b.x + fx * 1.3f, b.z + fz * 1.3f, 0.6f) >= 1) { var pal = new Person { pal = b, who = o, path = w, s = s, dir = b.dir, x = b.x + fx * 1.05f, z = b.z + fz * 1.05f, y = b.y, yaw = b.yaw + MathF.PI, off = b.off + 0.62f, t = U.Rnd() * 4, size = 0.97f, natural = crowd.models[o].clips["walk"].speed, pace = b.pace, tint = Crowd.Cloth(o), mode = M.Stand, wait = b.wait, chat = 1, clip = "listen" }; pal.sx = pal.x; pal.sz = pal.z; b.pal = pal; b.chat = 2; b.clip = "talk"; list.Add(pal); } } // two people in conversation
        if (!b.animal && b.mode == M.Walk && U.Rnd() < 0.28f) { int o = U.Rnd() < 0.5f ? U.Pick(Crowd.MEN) : U.Pick(Crowd.WOMEN); if (o != who) { var pal = new Person { brave = U.Rnd() < 0.55f, pal = b, who = o, path = w, s = s, dir = b.dir, x = b.x, z = b.z, sx = b.x, sz = b.z, y = b.y, yaw = b.yaw, off = b.off + 0.62f, t = U.Rnd() * 9, size = 0.97f, natural = crowd.models[o].clips["walk"].speed, pace = b.pace, tint = Crowd.Cloth(o) }; b.pal = pal; list.Add(pal); } }
    }
    public void Populate(float x, float z, float yaw) { for (int i = 0; i < 6000 && list.Count < Most; i++) Spawn(x, z, yaw, true); }
    // Someone who was in or on a vehicle and now is not. With a shove they leave it flying
    public Person Eject(Veh b, float x, float z, Vector3? shove, bool brave, int who = 0, Color? tint = null, float hp = 85)
    {
        if (who == 0) who = b.rider != null ? b.rider[0] : U.Rnd() < 0.72f ? U.Pick(Crowd.MEN) : U.Pick(Crowd.WOMEN); (x, z) = land.walls.Walk(b.x, b.z, x, z, 0.25f); float n = crowd.models[who].clips["walk"].speed;
        var w = new Person { who = who, path = paths[0], dir = 1, x = x, z = z, sx = x, sz = z, y = land.Foot(x, z), size = 0.97f, natural = n, pace = n, tint = tint ?? (b.rider != null ? b.shirt : U.Pick(Crowd.TINTS)), yaw = b.yaw, clip = "idle", hp = hp, brave = brave, victim = true, tough = U.Rnd() < 0.3f }; list.Add(w);
        if (shove is Vector3 v) Hurl(w, v, 1, 0.5f + U.Rnd()); else if (brave) Fight(w); else Flee(w, 8); return w;
    }
    public void Spill(Veh b) { float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw); var w = Eject(b, b.x + c * b.fall, b.z - s * b.fall, new Vector3(b.vx * 0.8f + c * b.fall * 1.5f, 1.4f, b.vz * 0.8f - s * b.fall * 1.5f), U.Rnd() < 0.5f, hp: 70); Wound(w, MathF.Max(0, b.shock - 3) * (4 + U.Rnd() * 3.5f)); w.wait = 2.5f; if (b.rider != null && b.rider[1] > 0 && Eject(b, b.x - s * 0.7f + c * b.fall, b.z - c * 0.7f - s * b.fall, new Vector3(b.vx * 0.6f + c * b.fall * 1.9f, 1.2f, b.vz * 0.6f - s * b.fall * 1.9f), false, b.rider[1], Colors.White, 70) is Person o) Wound(o, MathF.Max(0, b.shock - 3) * (4 + U.Rnd() * 3.5f)); b.rider = null; b.traffic = false; b.shock = 0; }

    public void Step(float dt, float ex, float ez, float eyaw, List<Veh> threats, Foot f)
    {
        foot = f; cars = threats; var all = threats; (float x, float z)? at = f.active ? (f.x, f.z) : null;
        onRoad.Clear(); if (++tick % 20 == 0) { list.RemoveAll(w => { bool go = w.over || (!w.cop && !w.actor && !(w.foe && w.hp > 0) && U.Hyp(w.x - ex, w.z - ez) > range + 15); if (go) { w.rag?.End(); w.rag = null; w.DropBody(); } return go; }); Pick(ex, ez); for (int i = 0; i < 10 && list.Count < Most; i++) Spawn(ex, ez, eyaw, false); }
        for (int n = 0; n < list.Count; n++)
        {
            var w = list[n]; land.walls.Floor = w.lv; cars = threats = w.lv >= 50 ? none : all; /* the road is far below */ w.gate -= dt; if (w.act != null) { w.act.t += dt * w.act.rate; if (w.act.t > w.act.end) w.act = null; } w.st = MathF.Min(100, w.st + (w.act != null ? 2 : 15) * dt); w.poise = MathF.Max(0, w.poise - 9 * dt); if (w.kx != 0 || w.kz != 0) { w.x += w.kx * dt; w.z += w.kz * dt; float k = MathF.Exp(-7 * dt); w.kx *= k; w.kz *= k; if (MathF.Abs(w.kx) + MathF.Abs(w.kz) < 0.05f) w.kx = w.kz = 0; Solid(w); }
            if (w.rag != null)
            {
                w.rag.Step(dt, threats); w.x = w.sx = w.rag.X; w.z = w.sz = w.rag.Z; if (w.rag.rise < 0) { if (w.rag.still > 0.5f) w.wait -= dt; if (w.dead) w.wait = 9; if (w.wait < 0) w.rag.GetUp(); Bleed(w, threats, dt); }
                else if (w.rag.Standing) { w.yaw = w.rag.yaw; w.rag.End(); w.rag = null; w.y = land.Foot(w.x, w.z); w.hp = MathF.Max(w.hp, 35); w.pooled = false; After(w); } if (w.lv < 50 && land.OnRoad(w.x, w.z)) onRoad.Add((w.x, w.z)); continue;
            }
            if (w.gore > 0.35f && (w.drip -= dt) < 0 && w.drip > -40) { w.drip = 0.9f + U.Rnd(); w.trace += 0.05f; if (w.trace < 1.2f) fx?.Spot(w.x + U.Rnd() * 0.3f - 0.15f, w.y, w.z + U.Rnd() * 0.3f - 0.15f, 0.1f + U.Rnd() * 0.12f); } w.t += dt * (w.mode is M.Walk or M.Cross ? w.pace / w.natural : 1);
            if (w.mode == M.Down) { w.wait -= dt; bool up = w.wait < 0.7f; w.tilt += ((up ? 0 : -1.45f) - w.tilt) * U.Damp(up ? 5 : 9, dt); w.x += w.vx * dt; w.z += w.vz * dt; w.vx *= 1 - U.Damp(4, dt); w.vz *= 1 - U.Damp(4, dt); Solid(w); Keep(w); if (w.wait < 0) { w.tilt = 0; w.mode = M.Flee; w.wait = 5; } w.y += (land.Foot(w.x, w.z) - w.y) * U.Damp(14, dt); if (w.lv < 50 && land.OnRoad(w.x, w.z)) onRoad.Add((w.x, w.z)); continue; }
            if (w.mode is not (M.Cop or M.Act) || w == Watching) Watch(w, threats); if (w.rag != null) continue;
            if (w.animal && Beast != null && Beast(w, dt)) continue;
            switch (w.mode)
            {
                case M.Down: break; case M.Dodge: w.wait -= dt; w.x += MathF.Sin(w.yaw) * 3.4f * dt; w.z += MathF.Cos(w.yaw) * 3.4f * dt; Solid(w); if (w.wait < 0) Home(w); break; case M.Stand: w.wait -= dt; if (w.chat > 0 && w.pal != null && w.pal.mode == M.Stand) { string c = (int)(w.wait / 5.7f) % 2 == w.chat - 1 ? w.chat > 1 ? "talk" : "talk2" : "listen"; if (w.clip != c) { w.clip = c; w.t = 0; } } if (w.wait < 0) { w.mode = M.Walk; w.clip = "walk"; } break;
                case M.Flee: { w.wait -= dt; float away = at is var (fx, fz) && U.Hyp(fx - w.x, fz - w.z) < 40 ? MathF.Atan2(w.x - fx, w.z - fz) : w.yaw, ox = w.x, oz = w.z, can = crowd.models[w.who].clips[w.animal ? "walk" : "run"].speed, v = w.animal ? 2.4f : MathF.Max(3.1f, can * 0.8f); w.yaw += U.Wrap(away + w.bend - w.yaw) * U.Damp(7, dt); w.clip = w.animal ? "walk" : "run"; w.t += dt * (v / can - 1); w.x += MathF.Sin(w.yaw) * v * dt; w.z += MathF.Cos(w.yaw) * v * dt; Solid(w); if (U.Hyp(w.x - ox, w.z - oz) < v * dt * 0.4f) w.bend = w.bend != 0 ? -w.bend * 1.25f : U.Rnd() < 0.5f ? 1.1f : -1.1f; else w.bend *= 1 - U.Damp(0.25f, dt); if (w.wait < 0) { if (w.victim) { w.victim = false; w.mode = M.Call; w.wait = 4; w.caller = true; } else Home(w); } break; }
                case M.Stare: w.wait -= dt; if (at is var (ax, az)) w.at = new(ax, az); w.yaw += U.Wrap(MathF.Atan2(w.at.X - w.x, w.at.Y - w.z) - w.yaw) * U.Damp(5, dt); if (w.wait < 0) Home(w); break;
                case M.Call: w.wait -= dt; w.clip = "phone"; if (w.wait < 0) { w.caller = false; onReport?.Invoke(); w.mode = M.Stare; w.at = new(ex, ez); w.wait = 5; w.clip = "idle"; } break;
                case M.Yield: w.wait -= dt; w.clip = "hands"; w.yaw += U.Wrap(MathF.Atan2(f.x - w.x, f.z - w.z) - w.yaw) * U.Damp(7, dt); w.x -= MathF.Sin(w.yaw) * 0.7f * dt; w.z -= MathF.Cos(w.yaw) * 0.7f * dt; Solid(w); if (w.wait < 0) Flee(w, 9); break;
                case M.Act: if (w.face is var (cx, cz)) w.yaw += U.Wrap(MathF.Atan2(cx - w.x, cz - w.z) - w.yaw) * U.Damp(4, dt); break;
                case M.Fight: { w.temper -= dt; if (w.gun != null) { onArmed?.Invoke(w, dt); break; } float d = U.Hyp(f.x - w.x, f.z - w.z); if (w.foe && (!f.active || d > 6 || MathF.Abs(f.y - w.y) > 1.2f || d > 2.5f && land.walls.Clear(w.x, w.z, f.x, f.z, 0.5f) < 1)) { w.act = null; w.guard = 0; Seek(w, ex, ez, f.active ? f.lv : 0, d > (f.active ? 1 : 3.4f) ? 4.7f : 0, dt); break; } if (w.foe) w.temper = 20; if (!f.active || d > 20 || w.temper < 0) { w.act = null; Home(w); } else if (!w.foe && !w.tough && w.hp < 26 && w.act == null) { w.mode = M.Yield; w.wait = 2.6f; w.guard = 0; } else Square(w, dt, f, power * w.power); break; }
                case M.Cop: onCop?.Invoke(w, dt); break;
                case M.Kerb: { w.wait -= dt; var go = signals.Walk(w.x, w.z); bool clear = true; foreach (var v in threats) { float s = U.Hyp(v.vx, v.vz); if (s < 1.5f) continue; float mx = (w.x + w.to.X) / 2 - v.x, mz = (w.z + w.to.Y) / 2 - v.z, fw = (mx * v.vx + mz * v.vz) / s; if (fw > -3 && fw < s * 3.2f && MathF.Abs(mx * v.vz - mz * v.vx) / s < 5) { clear = false; break; } } if ((clear && go != false) || w.wait < -25) { w.mode = M.Cross; w.clip = "walk"; } break; }
                default: Stride(w, dt); break;
            }
            Keep(w); Pose(w, dt); w.y += (land.Foot(w.x, w.z) + w.rise - w.y) * U.Damp(14, dt); if (w.lv != 53) w.lv = level(w.x, w.z, w.y); if (w.lv < 50 && land.OnRoad(w.x, w.z)) onRoad.Add((w.x, w.z));
        } land.walls.Floor = 0;
    }
    // Walk as told: metres a second ahead and to the left
    public void Go(Person w, float vf, float vl, float dt) { w.vf = vf; w.vl = vl; w.x += (MathF.Sin(w.yaw) * vf + MathF.Cos(w.yaw) * vl) * dt; w.z += (MathF.Cos(w.yaw) * vf - MathF.Sin(w.yaw) * vl) * dt; Solid(w); solid.Clear(); parked?.Invoke(w.x, w.z, solid.Add); Block(w, solid); Block(w, cars); }
    // Make for a place at a run, through doors, up stairs and round whatever is in the way
    public void Seek(Person w, float tx, float tz, int lv, float v, float dt)
    {
        if (w.steer - dt <= 0 || w.step is not Vector2 was || U.Hyp(was.X - w.x, was.Y - w.z) < 0.3f) w.step = way?.Invoke(w, tx, tz, lv) ?? new Vector2(tx, tz); tx = w.step.Value.X; tz = w.step.Value.Y; float D = U.Hyp(tx - w.x, tz - w.z), run = crowd.models[w.who].clips["run"].speed; v = MathF.Min(v, 0.8f + D * 2); if (D < 0.15f) v = 0; solid.Clear(); parked?.Invoke(w.x, w.z, solid.Add); foreach (var b in cars) if (U.Hyp(b.x - w.x, b.z - w.z) < 9) solid.Add(b); if ((w.steer -= dt) <= 0) { w.steer = 0.13f; w.head = Turn(w, tx, tz); }
        w.yaw += U.Wrap((v > 0 ? w.head : MathF.Atan2(tx - w.x, tz - w.z)) - w.yaw) * U.Damp(11, dt); w.clip = v > 2.4f ? "run" : v > 0.1f ? "walk" : "guard"; if (v > 2.4f) w.t += dt * (v / run - 1); float ox = w.x, oz = w.z; w.vf = v; w.x += MathF.Sin(w.yaw) * v * dt; w.z += MathF.Cos(w.yaw) * v * dt; foreach (var (nx, nz, d) in land.walls.Circle(w.x, w.z, 0.24f, 0.4f)) { w.x += nx * d; w.z += nz * d; } Block(w, solid); if (v > 0.5f && U.Hyp(w.x - ox, w.z - oz) < v * dt * 0.3f) { if ((w.jam += dt) > 0.7f) { w.jam = 0; w.turn = -w.turn; } } else w.jam = MathF.Max(0, w.jam - dt * 0.3f);
    }
    float Turn(Person w, float tx, float tz)
    {
        float t = MathF.Atan2(tx - w.x, tz - w.z), D = U.Hyp(tx - w.x, tz - w.z); int turn = w.turn; bool Ok(float a) { float dx = MathF.Sin(a), dz = MathF.Cos(a), L = MathF.Min(2.6f, D); if (land.walls.Clear(w.x, w.z, w.x + dx * L, w.z + dz * L, 0.4f) < 0.98f) return false; foreach (var b in solid) foreach (float o in b.k.offs) { float ex = b.x + MathF.Sin(b.yaw) * o - w.x, ez = b.z + MathF.Cos(b.yaw) * o - w.z, f = ex * dx + ez * dz; if (f > 0 && f < L && MathF.Abs(ex * dz - ez * dx) < b.k.hw + 0.24f) return false; } return true; }
        if (Ok(t)) return t; for (float o = 0.35f; o < 2.8f; o += 0.35f) { if (Ok(t + o * turn)) return t + o * turn; if (o < 1.1f && Ok(t - o * turn)) { w.turn = -turn; return t - o * turn; } } return t + 1.5f * turn;
    }
    // Hurt for good: below nothing they are dead, and stay where they lie
    public void Wound(Person w, float dmg, bool shot = false)
    {
        if (dmg <= 0 || w.animal) { w.hp -= MathF.Max(0, dmg); return; } bool was = w.hp > 0; w.hp -= dmg; w.gore = MathF.Min(1, w.gore + dmg / (shot ? 75 : 95)); if (w.hp > 0) return; w.dead = w.beaten = true; w.caller = w.speak = false; if (was) onDeath?.Invoke(w);
    }
    // What a vehicle does to somebody: it grows with the square of the speed, as it does in life. Under 20 km/h bruises, at 45 few live
    void Crush(Person w, Veh v, float s) { float heavy = v.k.two ? 0.55f : v.k.name == "auto" ? 0.85f : v.k.name == "bus" ? 1.4f : 1; Wound(w, s * s * 0.5f * heavy * (0.8f + U.Rnd() * 0.4f)); if (w.dead) w.wait = 30; else w.wait += w.gore * 5; if (s > 5) fx?.Blood(w.x, w.y + 1, w.z, v.vx / s, v.vz / s, MathF.Min(1.3f, s / 13)); }
    // Lying in the road: a smear where the body slides, a pool where it stops, and worse if somebody drives over it
    void Bleed(Person w, List<Veh> threats, float dt)
    {
        w.squash -= dt; if (w.squash <= 0) foreach (var v in threats) { float dx = w.x - v.x, dz = w.z - v.z; if (MathF.Abs(dx) > 7 || MathF.Abs(dz) > 7) continue; float sp = U.Hyp(v.vx, v.vz), s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw); if (sp < 2.5f || MathF.Abs(dx * s + dz * c) > v.k.hl + 0.2f || MathF.Abs(dx * c - dz * s) > v.k.hw + 0.1f || w.rag.Y > w.y + 0.7f) continue; w.squash = 0.9f; if (w.rag.still > 0 || w.pooled) { Crush(w, v, MathF.Max(6, sp)); fx?.Smear(w.x, w.z, w.x + v.vx / sp * 2.2f, w.z + v.vz / sp * 2.2f, w.y, 0.24f); } break; }
        if (w.gore < 0.12f || fx == null) return; var at = new Vector2(w.x, w.z); if (w.rag.Y < w.y + 0.42f) { float d = at.DistanceTo(w.smear); if (d > 2) w.smear = at; else if (d > 0.45f) { fx.Smear(w.smear.X, w.smear.Y, at.X, at.Y, w.y, 0.1f + 0.16f * w.gore); w.smear = at; } } else w.smear = at;
        if (!w.pooled && w.rag.still > 0.35f) { w.pooled = true; var h = w.rag.Chest; fx.Pool(h.X, land.Foot(h.X, h.Y), h.Y, (w.dead ? 0.85f : 0.3f) + 0.55f * w.gore, w.dead ? 14 : 6); }
    }
    // Out of a wrecked vehicle: at the wheel too long gone, or on the ground beside it
    public void Limp(Person w) { w.brave = false; w.pace = w.natural * 0.62f; Home(w); }
    // Hit by a bullet
    public void Shot(Person w, float dmg, float dx, float dz, float push)
    {
        Wound(w, dmg, true); w.caller = false; if (w.cop) w.angry = 9; if (w.mode == M.Stand && w.foe) Fight(w); if (w.rag != null) { w.rag.Push(new(dx * push * 0.5f, 0.3f, dz * push * 0.5f)); if (w.hp <= 0) { w.dead = true; w.beaten = true; w.wait = MathF.Max(w.wait, 25); } return; } if (w.hp <= 0) { w.beaten = w.dead = true; w.poise = 0; Hurl(w, new(dx * push, 0.3f, dz * push), 1.7f, 24 + U.Rnd() * 9); if (w.rag == null && w.animal) w.over = true; return; }
        w.body ??= Body.Start(crowd, w); w.reel = 0.8f; w.Jolt(dx, dz, MathF.Min(1.3f, 0.4f + dmg / 40), 1.4f); w.kx += dx * push * 0.5f; w.kz += dz * push * 0.5f; w.stun = MathF.Max(w.stun, dmg > 20 ? 0.45f : 0.15f); w.aimed = MathF.Min(w.aimed, 0.4f); w.act = null; w.victim = true; if (!w.cop && !w.foe && w.mode != M.Act) Flee(w, 12);
    }
    public Person Add(int who, float x, float z, float yaw, Color tint, M mode) { float n = crowd.models[who].clips["walk"].speed; var w = new Person { who = who, path = paths[0], dir = 1, x = x, z = z, sx = x, sz = z, y = land.Foot(x, z), size = 0.98f, natural = n, pace = n, tint = tint, yaw = yaw, clip = "idle", mode = mode, wait = 1e9f, t = U.Rnd() * 5 }; list.Add(w); return w; }
    void Stride(Person w, float dt)
    {
        float tx, tz, pace = w.pace * (w.mode == M.Cross ? 1.15f : 1); if (w.mode == M.Cross) { tx = w.to.X; tz = w.to.Y; if (U.Hyp(tx - w.x, tz - w.z) < 0.8f) { w.path = w.next; w.dir = w.nextEnd ? -1 : 1; w.s = w.nextEnd ? w.path.L : 0; w.mode = M.Walk; } }
        else { w.s += pace * w.dir * dt; if (w.s < 0 || w.s > w.path.L) { Choose(w); return; } var a = Along(w.path, U.Clamp(w.s + w.dir * 1.6f, 0, w.path.L)); float h = Heading(w); tx = a.X + MathF.Cos(h) * w.off * w.dir; tz = a.Y - MathF.Sin(h) * w.off * w.dir; }
        w.yaw += U.Wrap(MathF.Atan2(tx - w.x, tz - w.z) - w.yaw) * U.Damp(6, dt); float ox = w.x, oz = w.z, d = U.Hyp(tx - w.x, tz - w.z), v = pace * MathF.Min(1.4f, MathF.Max(0.2f, d / 1.6f)); w.x += MathF.Sin(w.yaw) * v * dt; w.z += MathF.Cos(w.yaw) * v * dt; Solid(w); w.stuck = U.Hyp(w.x - ox, w.z - oz) < v * dt * 0.35f ? w.stuck + dt : 0; if (w.stuck > 2.5f) { w.stuck = 0; w.dir *= -1; w.off *= -0.7f; Home(w); }
    }
    static readonly List<Veh> none = new(); public Person Watching; public Func<Person, float, bool> Beast; public void Push(Person w) => Solid(w); public void Back(Person w) => Home(w);
    void Solid(Person w) { foreach (var (nx, nz, d) in land.walls.Circle(w.x, w.z, w.animal ? 0.3f : 0.24f, 0.4f)) { w.x += nx * d - nz * d * 0.7f; w.z += nz * d + nx * d * 0.7f; } }
    void Keep(Person w) { if (w.x == w.sx && w.z == w.sz) return; (w.x, w.z) = land.walls.Walk(w.sx, w.sz, w.x, w.z, w.animal ? 0.3f : 0.25f); w.sx = w.x; w.sz = w.z; } // never on the far side of a wall
    void Choose(Person w)
    {
        bool end = w.s > 0; var p = end ? w.path.p[^1] : w.path.p[0]; int ci = (int)MathF.Floor(p.X / 20), cj = (int)MathF.Floor(p.Y / 20); var near = new List<(Path p, bool e, Vector2 q, float d)>(); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) if (cells.TryGetValue((ci + i, cj + j), out var l)) foreach (var (o, e, q) in l) { float d = q.DistanceTo(p); if (o != w.path && d < 17 && land.walls.Clear(w.x, w.z, q.X, q.Y, 0.4f) == 1) near.Add((o, e, q, d)); }
        w.s = U.Clamp(w.s, 0, w.path.L); if (near.Count == 0 || U.Rnd() < 0.12f) { w.dir *= -1; return; } near.Sort((a, b) => a.d.CompareTo(b.d)); var n = near[Math.Min(near.Count - 1, (int)(U.Rnd() * U.Rnd() * near.Count))]; w.next = n.p; w.nextEnd = n.e; w.to = n.q; bool road = false; for (float t = 0.2f; t < 1; t += 0.2f) { var m = p.Lerp(n.q, t); if (land.OnRoad(m.X, m.Y)) road = true; } if (n.d > 1 && road) { w.mode = M.Kerb; w.clip = "idle"; w.wait = 0; w.yaw = MathF.Atan2(n.q.X - w.x, n.q.Y - w.z); } else w.mode = M.Cross;
    }
    void Home(Person w) { float best = 1e9f; void Scan(Path p) { for (float s = 0; s <= p.L; s += 1.5f) { var q = Along(p, s); float d = U.Hyp(q.X - w.x, q.Y - w.z); if (d < best) { float e = d + (land.walls.Clear(w.x, w.z, q.X, q.Y, 0.4f) < 1 ? 40 : 0); if (e < best) { best = e; w.s = s; w.path = p; } } } } Scan(w.path); if (best > 12) foreach (var p in paths) if (w.x > p.x0 - 40 && w.x < p.x1 + 40 && w.z > p.z0 - 40 && w.z < p.z1 + 40) Scan(p); w.guard = 0; w.combo.Clear(); w.mode = M.Walk; w.clip = "walk"; }
    // Jump clear of a vehicle bearing down; get knocked over if too late
    void Watch(Person w, List<Veh> threats)
    {
        foreach (var v in threats)
        {
            float dx = w.x - v.x, dz = w.z - v.z; if (MathF.Abs(dx) > 16 || MathF.Abs(dz) > 16) continue; float s = U.Hyp(v.vx, v.vz); if (s < 1.2f) continue; float fx = v.vx / s, fz = v.vz / s, f = dx * fx + dz * fz, l = dx * fz - dz * fx, wide = v.k.hw + 0.3f, q = l >= 0 ? 1 : -1;
            if (f > -v.k.hl && f < v.k.hl + 0.25f && MathF.Abs(l) < wide) { if (s > 2.2f && !w.animal && Hurl(w, new Vector3(v.vx * 0.75f + fz * q * 1.4f, 0.8f + s * 0.13f, v.vz * 0.75f - fx * q * 1.4f), 1.6f, 3 + s * 0.25f)) { Crush(w, v, s); onKnock?.Invoke(w, v, s); } else if (s > 2.2f) { w.mode = M.Down; w.clip = "idle"; w.wait = 2.6f + U.Rnd() + s * 0.1f; w.tilt = 0; float k = MathF.Min(7, s * 0.7f); w.vx = fx * k * 0.8f + fz * q * k * 0.7f; w.vz = fz * k * 0.8f - fx * q * k * 0.7f; w.yaw = MathF.Atan2(fx, fz); onKnock?.Invoke(w, v, s); } else { w.x += fz * q * 0.05f; w.z -= fx * q * 0.05f; } return; }
            if (w.mode != M.Dodge && f > 0 && f < s * (v.mode == Mode.Mine && w.k_ % 5 < 2 ? 0.34f : 1.05f) + v.k.hl && /* some look up too late */ MathF.Abs(l) < wide + 0.25f && (v.mode == Mode.Mine || w.mode != M.Cross)) { w.mode = M.Dodge; w.clip = crowd.models[w.who].clips.ContainsKey("run") ? "run" : "walk"; w.wait = 0.75f; w.yaw = MathF.Atan2(fz * q, -fx * q); return; }
        }
    }
    // Off the feet: from here the body moves by physics alone
    public bool Hurl(Person w, Vector3 v, float spin, float wait) { if (w.rag != null) { w.rag.Push(v); return true; } if (w.animal) return false; Keep(w); w.combo.Clear(); w.guard = 0; w.rag = Ragdoll.Start(crowd, land, w, v, spin); w.wait = wait; w.act = null; w.kx = w.kz = 0; if (w.rag == null) { w.mode = M.Down; w.clip = "idle"; w.tilt = 0; w.vx = v.X; w.vz = v.Z; w.wait = MathF.Max(w.wait, 1.5f); } return true; }
    // A blow lands. (dx, dz): which way it pushes
    public string Hurt(Person w, float dmg, float dx, float dz, float push, string move)
    {
        if (w.rag != null || w.animal || w.ally) return "miss"; var m = Fighter.MOVES[move]; if (w.foe && w.mode == M.Stand) Fight(w); bool block = w.Guarded(dx, dz) && move != "lowkick"; w.caller = false; if (w.cop) w.angry = 9; if (block) { w.st -= dmg * 2.2f; dmg *= 0.2f; push *= 0.5f; if (w.st <= 0) { w.st = 25; w.guard = 0; w.stun = 0.9f; } } else if (w.stun > 0) dmg *= 1.35f;
        w.hp -= dmg; w.poise += block ? 0 : dmg * (m.high > 1.3f ? 1.35f : 1); bool @out = w.hp <= 0, fall = @out || (!block && (w.poise > 46 || (m.heavy && w.poise > 30))); if (w.act != null && !block && (dmg > 8 || U.Rnd() < 0.6f)) { w.act = null; w.combo.Clear(); } if (w.body == null && !fall) { w.body = Body.Start(crowd, w); w.reel = 0.7f; } w.Jolt(dx, dz, (block ? 0.25f : 1) * MathF.Min(1.5f, dmg / 11), m.high);
        if (fall) { w.poise = 0; w.beaten |= @out; w.dead |= @out && w.foe; Hurl(w, new Vector3(dx * push * 1.1f, 0.35f + (m.heavy ? 0.45f : 0), dz * push * 1.1f), m.high > 1.3f ? 2.2f : m.high < 0.8f ? -0.6f : 1, @out ? 12 + U.Rnd() * 8 : 1.6f + U.Rnd()); } else { w.kx = dx * push; w.kz = dz * push; if (!block && m.heavy) w.stun = 0.7f; }
        w.victim = true; if (!w.cop && w.mode is not (M.Fight or M.Flee or M.Yield)) { if (w.brave && w.hp > 0) Fight(w); else Flee(w, 8 + U.Rnd() * 5); var pal = w.pal; if (pal != null && pal.rag == null && pal.mode != M.Fight && list.Contains(pal)) { if (pal.brave) Fight(pal); else Flee(pal, 7); } } else if (!w.cop && !w.foe && !w.tough && w.hp < 30 && U.Rnd() < 0.3f) Flee(w, 10); return block ? "block" : fall ? "fall" : "hit";
    }
    public void Fight(Person w) { w.mode = M.Fight; w.temper = 26; w.cool = 0.35f + U.Rnd() * 0.6f; } public void Flee(Person w, float s) { w.mode = M.Flee; w.wait = s; w.bend = 0; w.guard = 0; }
    // An actor whose part is over walks off like anybody else
    public void Release(Person w) { w.actor = w.ally = false; w.face = null; w.rise = 0; Home(w); }
    void After(Person w) { if (w.foe && !w.beaten) { Fight(w); return; } if (w.actor) { w.mode = M.Act; w.clip = "idle"; return; } float d = foot.active ? U.Hyp(foot.x - w.x, foot.z - w.z) : 99; if (w.cop) { w.mode = M.Cop; return; } if (w.beaten || w.gore > 0.3f && !w.foe && !w.cop) { w.brave = false; w.pace = w.natural * 0.62f; Home(w); return; } if (w.brave && w.hp > 40 && d < 9) Fight(w); else if (d < 14) Flee(w, 9); else Home(w); }
    // Trouble at (x, z): some run, some stare, and somebody rings the police
    public bool Alarm(float x, float z)
    {
        bool caller = list.Any(w => w.caller), any = false; foreach (var (w, d) in list.Where(w => !w.animal && !w.cop && !w.foe && !w.actor && w.rag == null && w.mode is not (M.Fight or M.Flee or M.Yield)).Select(w => (w, d: U.Hyp(w.x - x, w.z - z))).Where(q => q.d < 26).OrderBy(q => q.d).ToList())
        {
            any = true; if (!caller && d > 4 && land.walls.Clear(w.x, w.z, x, z, 1.5f) > 0.97f) { caller = true; w.caller = true; w.mode = M.Call; w.wait = 5.5f; w.clip = "phone"; w.yaw = MathF.Atan2(x - w.x, z - w.z); continue; } if (w.mode is M.Call or M.Cross) continue;
            if (d < 11 && U.Rnd() < 0.5f) Flee(w, 5 + U.Rnd() * 4); else if (d < 17 && w.mode != M.Stare) { w.mode = M.Stare; w.wait = 6 + U.Rnd() * 8; w.clip = "idle"; w.at = new(x, z); }
        } return caller || any;
    }
    static readonly string[][] JABS = { new[] { "punchL" }, new[] { "punchR" }, new[] { "punchL", "punchR" }, new[] { "lowkick" } }, COMBOS = { new[] { "punchL", "punchL", "punchR" }, new[] { "punchL", "punchR", "hook" }, new[] { "lowkick", "punchR" }, new[] { "punchL", "gut", "upper" }, new[] { "gut", "hook" }, new[] { "kick" }, new[] { "punchL", "hook" } };
    // A street fight. Each picks a moment, keeps a distance, covers up, tires, and may give in
    public void Square(Person w, float dt, Foot f, float power)
    {
        float d = U.Hyp(f.x - w.x, f.z - w.z), skill = w.skill > 0 ? w.skill : w.cop ? 0.75f : w.tough ? 0.6f : 0.35f, run = crowd.models[w.who].clips["run"].speed; w.yaw += U.Wrap(MathF.Atan2(f.x - w.x, f.z - w.z) - w.yaw) * U.Damp(w.act != null ? 5 : 9, dt); w.cool -= dt; w.guard = MathF.Max(0, w.guard - dt); float vf = 0, vl = 0; w.clip = w.guard > 0 ? "block" : "guard";
        if (w.stun > 0) { w.stun -= dt; w.act = null; w.guard = 0; w.clip = "dizzy"; vf = -0.35f; vl = MathF.Sin(w.t * 5) * 0.4f; }
        else if (w.act != null) { var m = Fighter.MOVES[w.act.name]; vf = w.act.t < m.hit && d > 1 ? MathF.Min(3.2f, (d - 0.95f) * 7) : 0; if (!w.act.done && w.act.t > m.hit) { w.act.done = true; string n = w.act.name; if (f.rag == null && land.walls.Clear(w.x, w.z, f.x, f.z, 0.5f) == 1) w.Strike(f, n, power, (g, dx, dz, push) => f.Hurt(g, dx, dz, push, w, n)); } }
        else
        {
            bool foes = list.Any(o => o != w && o.act != null && (o.mode == M.Fight || o.cop)), tired = w.st < 28; if ((w.think -= dt) < 0) { w.think = 0.22f + U.Rnd() * 0.4f; if (U.Rnd() < 0.35f) w.side = U.Rnd() < 0.5f ? 1 : -1; w.gap = f.rag != null ? 2.1f : tired ? 2.3f : foes ? 1.9f : U.Rnd() < 0.55f ? 1.12f : 1.6f; if (f.act != null && !f.act.done && d < 1.9f && U.Rnd() < skill) w.guard = 0.35f + U.Rnd() * 0.35f; }
            bool far = d > 4; vf = far ? MathF.Min(4.6f, MathF.Max(2.9f, run)) : d > w.gap + 0.1f ? MathF.Min(1.9f, (d - w.gap) * 3) : d < w.gap - 0.15f ? -1.05f : 0; vl = d < 3.5f ? w.side * (w.guard > 0 ? 0.25f : 0.55f) : 0; if (far) w.clip = "run";
            if (w.combo.Count > 0 && d < 1.6f && f.rag == null) { w.Start(w.combo[0]); w.combo.RemoveAt(0); } else if (d < 1.55f && f.rag == null && w.cool < 0 && !foes && !tired && w.guard <= 0) { var c = U.Pick(U.Rnd() < skill ? COMBOS : JABS); w.Start(c[0]); w.combo = c.Skip(1).ToList(); w.cool = 0.9f + U.Rnd() * 1.3f + (1 - skill) * 0.6f; }
        }
        if (w.clip == "run") w.t += dt * (vf / run - 1); w.vf = vf; w.vl = vl; w.x += (MathF.Sin(w.yaw) * vf + MathF.Cos(w.yaw) * vl) * dt; w.z += (MathF.Cos(w.yaw) * vf - MathF.Sin(w.yaw) * vl) * dt; Solid(w);
    }
    // Live pose for anyone in a fight nearby; everybody else uses the ready-made ones
    public float Close_ = 9; // within this every body is worked out live: it leans, turns its head and blends from one movement into the next
    void Look_(Person w, float dt)
    {
        w.vf = w.clip == "walk" ? crowd.models[w.who].clips["walk"].speed * w.pace : w.clip == "run" ? crowd.models[w.who].clips["run"].speed : 0; float dx = foot.x - w.x, dz = foot.z - w.z, d = U.Hyp(dx, dz), off = U.Wrap(MathF.Atan2(dx, dz) - w.yaw); bool me = foot.active && d < 4.5f && MathF.Abs(off) < 1.25f && w.clip is not ("text" or "phone") && (w.k_ & 3) != 0; float idle = w.clip is "idle" or "wait" ? MathF.Sin(w.t * 0.35f + w.k_) * 0.45f : 0; w.gaze = me ? off * 0.8f : idle; w.tip = 0;
    }
    void Pose(Person w, float dt) { w.reel = MathF.Max(0, w.reel - dt); bool on = w.rag == null && !w.animal && (w.mode == M.Fight || (w.cop && w.angry > 0) || w.reel > 0 || w.gun != null) && U.Hyp(crowd.Eye.X - w.x, crowd.Eye.Z - w.z) < (w.gun != null ? 45 : 22); w.easy = false; if (!on && w.rag == null && !w.animal && w.tilt == 0 && w.clip is "walk" or "run" or "idle" or "talk" or "wait" or "look" or "phone" or "text") { float d = U.Hyp(crowd.Eye.X - w.x, crowd.Eye.Z - w.z); if (d < (w.body != null ? Close_ + 1.5f : Close_) && View.Sees(w.x, w.y + 1, w.z, 2)) { on = w.easy = true; Look_(w, dt); } } if (w.gun == null) w.arm = 0; else if (w.arm == 0) { w.arm = w.gun == "pistol" ? 1 : 2; w.gunName = w.gun; } if (on) w.body ??= Body.Start(crowd, w); else w.DropBody(); w.body?.Update(dt, w, w.size, foot.active && foot.rag == null ? foot : null); w.vf = w.vl = 0; }
    public void Block(Person w, IEnumerable<Veh> vehicles) { foreach (var b in vehicles) { if (U.Hyp(b.x - w.x, b.z - w.z) > 5) continue; float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw); foreach (float o in b.k.offs) { float dx = w.x - b.x - s * o, dz = w.z - b.z - c * o, d = MathF.Max(1e-4f, U.Hyp(dx, dz)), q = b.k.hw + 0.27f; if (d < q) { w.x += dx / d * (q - d); w.z += dz / d * (q - d); } } } } public void Firm(Person w) => Solid(w); public Person Officer(Veh b, float x, float z) { var w = new Person { who = 5, cop = true, unit = b, path = paths[0], x = x, z = z, sx = x, sz = z, y = land.Height(x, z), yaw = b.yaw, head = b.yaw, t = U.Rnd() * 3, size = 1, mode = M.Cop, clip = "run", natural = crowd.models[5].clips["walk"].speed, pace = 1.5f, hp = 130, brave = true, cool = 0.5f, dir = 1, tint = Colors.White }; list.Add(w); return w; }
    public void Calm() { foreach (var w in list) { w.caller = false; if (!w.cop) continue; w.cop = false; w.angry = 0; w.gun = null; w.aiming = false; w.unit = null; w.brave = false; if (w.rag == null) { w.pace = w.natural; Home(w); } } } /* officers go back to their round on foot */ public void Clear(float x, float z, float r) => list.RemoveAll(w => { bool go = !w.actor && !w.foe && (w.Fighting || w.mode == M.Flee || (w.rag != null && U.Hyp(w.x - x, w.z - z) < r)); if (go) { w.rag?.End(); w.DropBody(); } return go; });
    static readonly Color KHAKI = Fleet.Lin("#d8c08a");
    float Gore(Person w) => fx is { gore: true } ? w.gore : 0;
    // Everyone on foot, then riders sitting on the vehicles near the camera
    public void Render(Vector3 eye, List<Veh> vehicles)
    {
        float far = range + 10; foreach (var w in list) if (U.Hyp(w.x - eye.X, w.z - eye.Z) < far) if (w.rag != null) crowd.Live(w.who, w.rag.slot, w.rag.ox + w.ox, 0, w.rag.oz + w.oz, 0, 1, w.tint, -Gore(w)); else if (w.body != null) crowd.Live(w.who, w.body.slot, w.x + w.ox, w.y, w.z + w.oz, w.yaw, w.size, w.tint, w.clip is "talk" or "talk2" or "phone" || w.speak ? 1 : -Gore(w), w.easy ? w.clip : null, w.body); else crowd.Draw(w.who, w.clip, w.t * (w.mode == M.Dodge ? 0.75f : 1), w.x + w.ox, w.y + (w.mode == M.Down ? 0.12f * MathF.Min(1, -w.tilt) : 0), w.z + w.oz, w.yaw, w.tilt, w.size, w.tint, w.look, w.clip is "talk" or "talk2" or "phone" || w.speak ? 1 : -Gore(w));
        foreach (var v in vehicles)
        {
            if (v.fall != 0 || !v.traffic || !(v.k.two || v.k.name == "auto") || U.Hyp(v.x - eye.X, v.z - eye.Z) > far) continue; if (v.rider == null) { v.rider = new[] { U.Pick(Crowd.MEN), U.Rnd() < 0.33f ? U.Pick(Crowd.WOMEN) : 0 }; v.shirt = U.Pick(Crowd.TINTS); } float s = MathF.Sin(v.ryaw), k = MathF.Cos(v.ryaw); void Put(int who, string clip, float right, float up, float fwd, Color t) => crowd.Draw(who, clip, 0, v.rx - k * right + s * fwd, v.y + up, v.rz + s * right + k * fwd, v.ryaw, 0, 0.97f, t); bool moto = v.k.name == "moto";
            if (v.k.name == "auto") { Put(v.rider[0], "drive", 0, 0.2f, 0.3f, KHAKI); if (v.rider[1] > 0) Put(v.rider[1], "sit", 0.26f, 0.24f, -0.5f, v.shirt); } else { Put(v.rider[0], "ride", 0, moto ? 0.24f : 0.2f, moto ? -0.18f : -0.24f, v.shirt); if (v.rider[1] > 0) Put(v.rider[1], "pillion", 0, 0.28f, moto ? -0.5f : -0.56f, Colors.White); }
        }
    }
}

