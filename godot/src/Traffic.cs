using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Traffic signals at the bigger junctions: the two ends of a road get green together, and each signal shows the seconds left.
public sealed class Signals
{
    static readonly float[] GREEN = { 0, 13, 20, 28 }; const float AMBER = 3, CLEAR = 2; public sealed class Arm { public float yaw, from, green, half; public int cls; public List<Lane> lanes = new(); public Vector2 mid; } public sealed class Site { public List<Arm> arms; public float cycle, shift, x, z; } sealed class Head { public Arm arm; public Site site; public float x, z, yaw, reach; }
    public readonly Dictionary<int, Site> sites = new(); readonly List<Head> heads = new(); public float t; float next; Many lamps, digits; static readonly Color[] LIT = { Fleet.Lin("#ff2a1a"), Fleet.Lin("#ffb01f"), Fleet.Lin("#25e07a") };
    public Signals(List<Lane> lanes, Land land, Node3D into)
    {
        foreach (var g in lanes.Where(l => !l.isShort).GroupBy(l => l.ej))
        {
            var arms = new List<Arm>(); foreach (var l in g) { var a = arms.Find(q => MathF.Abs(U.Wrap(q.yaw - l.y1)) < 0.6f); if (a == null) arms.Add(a = new Arm { yaw = l.y1 }); a.cls = Math.Max(a.cls, l.cls); a.lanes.Add(l); } if (arms.Count < 3 || arms.Count(a => a.cls >= 2) < 2) continue; var p = arms[0].lanes[0].line[^1]; if (sites.Values.Any(s => U.Hyp(s.x - p.X, s.z - p.Y) < 55)) continue;
            arms.Sort((a, b) => a.yaw.CompareTo(b.yaw)); float at = 0; var done = new HashSet<Arm>(); foreach (var a in arms) { if (!done.Add(a)) continue; var o = arms.Find(q => !done.Contains(q) && MathF.Abs(U.Wrap(q.yaw - a.yaw)) > 2.6f); if (o != null) done.Add(o); float g2 = GREEN[Math.Max(a.cls, o?.cls ?? 0)] * (p.X < -600 && arms.Count > 3 ? 0.62f : 1); foreach (var q in new[] { a, o }) if (q != null) { q.from = at; q.green = g2; } at += g2 + AMBER + CLEAR; } var site = new Site { arms = arms, cycle = at, shift = sites.Count * 23 % at, x = p.X, z = p.Y }; sites[g.Key] = site; foreach (var a in arms) Place(a, site, land);
        }
        Build(into);
    }
    void Place(Arm arm, Site site, Land land)
    {
        var ends = arm.lanes.Select(l => l.line[^1]).ToArray(); float s = MathF.Sin(arm.yaw), c = MathF.Cos(arm.yaw); float Side(Vector2 p) => p.X * c - p.Y * s; var left = ends.MaxBy(Side); float d = 0.5f; while (d < 9 && land.Height(left.X + c * d, left.Y - s * d) < 0.1f) d += 0.25f; if (d >= 9) d = 2.4f;
        arm.half = (ends.Max(Side) - ends.Min(Side)) / 2 + 1.5f; arm.mid = ends.Aggregate((a, b) => a + b) / ends.Length; float x = left.X + c * (d + 0.45f), z = left.Y - s * (d + 0.45f); heads.Add(new Head { arm = arm, site = site, x = x, z = z, yaw = arm.yaw, reach = MathF.Min(5, d + 1.2f) }); land.walls.Add(x, z, x, z, 0.13f);
    }
    public (char s, float left) State(Site site, Arm arm) { float t = (this.t + site.shift) % site.cycle, d = (t - arm.from + site.cycle) % site.cycle; return d < arm.green ? ('g', arm.green - d) : d < arm.green + AMBER ? ('a', arm.green + AMBER - d) : ('r', site.cycle - d); }
    public (char s, float left) At(int j, float yaw) { if (!sites.TryGetValue(j, out var s)) return (' ', 0); return State(s, s.arms.MinBy(q => MathF.Abs(U.Wrap(q.yaw - yaw)))); }
    public bool? Walk(float x, float z) { foreach (var s in sites.Values) { if (MathF.Abs(s.x - x) > 60 || MathF.Abs(s.z - z) > 60) continue; foreach (var a in s.arms) if (U.Hyp(a.mid.X - x, a.mid.Y - z) < 14) { var (c, l) = State(s, a); return c == 'r' && l > 7; } } return null; }
    void Build(Node3D into)
    {
        var st = new StandardMaterial3D { AlbedoColor = new("#5b6165"), Roughness = 0.5f, Metallic = 0.4f }; var dark = new StandardMaterial3D { AlbedoColor = new("#141617"), Roughness = 0.6f }; var yel = new StandardMaterial3D { AlbedoColor = new("#d9b21c"), Roughness = 0.6f }; ArrayMesh Join(params (Material m, Vector3 size, Vector3 at)[] parts) { var o = new ArrayMesh(); foreach (var g in parts.GroupBy(p => p.m)) { var t = new SurfaceTool(); foreach (var p in g) t.AppendFrom(new BoxMesh { Size = p.size }, 0, new(Basis.Identity, p.at)); t.SetMaterial(g.Key); t.Commit(o); } return o; }
        var post = Join(new (Material, Vector3, Vector3)[] { (st, new(0.13f, 5.4f, 0.13f), new(0, 2.7f, 0)), (dark, new(0.42f, 1.2f, 0.2f), new(0, 3, -0.12f)), (dark, new(0.46f, 0.4f, 0.2f), new(0, 3.86f, -0.12f)) }.Concat(Enumerable.Range(0, 6).Select(i => (i % 2 == 1 ? (Material)dark : yel, new Vector3(0.15f, 0.22f, 0.15f), new Vector3(0, 0.35f + i * 0.22f, 0)))).Concat(Enumerable.Range(0, 3).Select(i => ((Material)dark, new Vector3(0.34f, 0.03f, 0.2f), new Vector3(0, 3.55f - i * 0.37f, -0.3f)))).ToArray()); var over = Join((dark, new(0.44f, 1.2f, 0.2f), new(0, 4.75f, -0.1f)), (dark, new(0.46f, 0.4f, 0.2f), new(0, 5.6f, -0.1f))); var bar = Join((st, new(1, 0.1f, 0.1f), new(-0.5f, 5.3f, 0)));
        Transform3D Put(Head h, float right, float y, float fwd, float sx = 1) { float s = MathF.Sin(h.yaw), k = MathF.Cos(h.yaw); return new(new Basis(Vector3.Up, h.yaw).Scaled(Vector3.One) * Basis.FromScale(new(sx, 1, 1)), new(h.x - k * right + s * fwd, y, h.z + s * right + k * fwd)); }
        // In squares, so that only the signals round here are drawn, not those of the whole city
        void Fixed(Mesh m, Func<Head, Transform3D> at) { foreach (var g in heads.Select(h => at(h)).GroupBy(t => (MathF.Floor(t.Origin.X / 150), MathF.Floor(t.Origin.Z / 150)))) { var l = g.ToArray(); var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = m, InstanceCount = l.Length }; for (int i = 0; i < l.Length; i++) mm.SetInstanceTransform(i, l[i]); into.AddChild(new MultiMeshInstance3D { Multimesh = mm, VisibilityRangeEnd = 420 }); } }
        Fixed(post, h => Put(h, 0, 0.1f, 0)); Fixed(bar, h => Put(h, 0, 0.1f, 0, h.reach)); Fixed(over, h => Put(h, h.reach, 0.1f, 0));
        var sh = new Shader { Code = "shader_type spatial;render_mode unshaded,cull_disabled;uniform float digits=0.;uniform sampler2D strip:filter_linear_mipmap;varying vec4 c;void vertex(){c=INSTANCE_CUSTOM;}void fragment(){vec3 k=c.rgb;if(digits>.5)k*=texture(strip,vec2((1.-UV.x+c.a)/11.,UV.y)).r;else{float r=length(UV-.5);if(r>.5)discard;k*=smoothstep(.62,.1,r);}ALBEDO=k*2.4;}" };
        var font = Image.CreateEmpty(704, 96, false, Image.Format.R8); string[] seg = { "abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg" }; for (int i = 0; i < 10; i++) foreach (char q in seg[i]) { var r = q switch { 'a' => new Rect2I(14, 6, 36, 9), 'g' => new Rect2I(14, 43, 36, 9), 'd' => new Rect2I(14, 80, 36, 9), 'f' => new Rect2I(9, 12, 9, 34), 'b' => new Rect2I(46, 12, 9, 34), 'e' => new Rect2I(9, 49, 9, 34), _ => new Rect2I(46, 49, 9, 34) }; font.FillRect(new Rect2I(r.Position + new Vector2I(i * 64, 0), r.Size), Colors.White); } font.GenerateMipmaps();
        ShaderMaterial M(float d) { var m = new ShaderMaterial { Shader = sh }; m.SetShaderParameter("digits", d); if (d > 0) m.SetShaderParameter("strip", ImageTexture.CreateFromImage(font)); return m; }
        lamps = new Many(into, new QuadMesh { Size = new(0.28f, 0.28f) }, M(0), Math.Max(1, heads.Count * 2), false, false); digits = new Many(into, new QuadMesh { Size = new(0.18f, 0.3f) }, M(1), Math.Max(1, heads.Count * 4), false, false); put = Put;
        var line = new StandardMaterial3D { AlbedoColor = new("#d9d9d2"), Roughness = 0.8f, RenderPriority = 5, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, NoDepthTest = false }; Fixed(new PlaneMesh { Size = new(1, 0.4f), Material = line }, h => new(new Basis(Vector3.Up, h.arm.yaw) * Basis.FromScale(new(h.arm.half * 2, 1, 1)), new(h.arm.mid.X + MathF.Sin(h.arm.yaw) * 0.5f, 0.03f, h.arm.mid.Y + MathF.Cos(h.arm.yaw) * 0.5f)));
    }
    Func<Head, float, float, float, float, Transform3D> put;
    public Vector3 eye; public void Update(float dt)
    {
        t += dt; if ((next -= dt) > 0) return; next = 0.2f; lamps.Count = digits.Count = 0;
        foreach (var h in heads) { if (MathF.Abs(h.x - eye.X) > 420 || MathF.Abs(h.z - eye.Z) > 420) continue; var (s, left) = State(h.site, h.arm); int on = "rag".IndexOf(s), sec = Math.Min(99, (int)MathF.Ceiling(left)); var c = LIT[on]; foreach (var (r, y, dy) in new[] { (0f, 3.47f, 3.96f), (h.reach, 5.22f, 5.7f) }) { lamps.Add(put(h, r, y - on * 0.37f, -0.235f, 1), new(c.R, c.G, c.B, 0)); for (int l = 0; l < 2; l++) digits.Add(put(h, r + (l > 0 ? 0.1f : -0.1f), dy, -0.235f, 1), new(c.R, c.G, c.B, l > 0 ? sec % 10 : sec >= 10 ? sec / 10 : 10)); } } lamps.Send(); digits.Send();
    }
}

// Every vehicle apart from the player's own: parked, following a lane, knocked loose, or stopped after a knock.
public sealed partial class Traffic
{
    static readonly float[] LIMIT = { 0, 6.5f, 9.5f, 12.5f }; readonly Land land; readonly Fleet fleet; public readonly Signals signals; public int target = 90; public float range = 260, clock; public int lostSeen, lostStuck, lostEnd; int tick; public readonly List<Veh> moving = new(); readonly Dictionary<(int, int), List<Veh>> grid = new(); public readonly List<Lane> lanes = new(); public readonly Dictionary<int, List<Lane>> from = new(); readonly Dictionary<int, Dictionary<Veh, Gate>> junctions = new(); readonly List<Lane> good;
    public List<(float x, float z)> walkers = new(); public (float x, float z)? foot; public Action<Veh> onSpill; public Action<Veh, float> onShock; public Action<float, float, float> onCrash; const int CELL = 10;
    public Traffic(Land land, Fleet fleet, Node3D into)
    {
        this.land = land; this.fleet = fleet; foreach (var p in land.parked) { var k = fleet.kinds[p.kind]; Store(new Veh { k = k, mode = Mode.Parked, paint = Fleet.Lin(p.color), x = p.x, z = p.z, yaw = p.yaw, tilt = k.two ? 0.12f : 0 }); }
        Lanes(land.net.GetProperty("roads").EnumerateArray().Concat(land.wide.Head.GetProperty("roads").EnumerateArray())); good = lanes.Where(l => !l.isShort && l.L > 16).ToList(); signals = new Signals(lanes, land, into);
    }
    public static float JOIN = 26;
    void Lanes(IEnumerable<JsonElement> roads)
    {
        var root = new Dictionary<int, int>(); int Find(int i) { while (root.TryGetValue(i, out int r) && r != i) i = r; return i; } var ids = new Dictionary<string, int>(); int Id(JsonElement e) { if (e.ValueKind == JsonValueKind.Number) return e.GetInt32(); string s = e.GetString(); if (!ids.TryGetValue(s, out int i)) ids[s] = i = 1000000 + ids.Count; return i; } var list = roads.Select(r => (a: Id(r[0]), b: Id(r[1]), cls: r[2].GetInt32(), f: Land.Nums(r[3]), r: Land.Nums(r[4]), p: Pts(Land.Nums(r[5])))).ToList(); static Vector2[] Pts(float[] f) { var o = new Vector2[f.Length / 2]; for (int i = 0; i < o.Length; i++) o[i] = new(f[i * 2] / 100, f[i * 2 + 1] / 100); return o; } static float Len(Vector2[] p) { float s = 0; for (int i = 1; i < p.Length; i++) s += p[i].DistanceTo(p[i - 1]); return s; }
        var deg = new Dictionary<int, int>(); foreach (var r in list) if (Len(r.p) >= 15) foreach (int n in new[] { r.a, r.b }) deg[n] = deg.GetValueOrDefault(n) + 1;
        // The halves of a divided road cross another road a little apart: together they are one crossing, or vehicles would wait inside it. The first neighbourhood keeps its own rule
        bool Short(Vector2[] p, int a, int b) { float L = Len(p); return L < 15 || L < JOIN && p[0].X < -600 && deg.GetValueOrDefault(a) > 1 && deg.GetValueOrDefault(b) > 1; }
        foreach (var r in list) if (Short(r.p, r.a, r.b)) root[Find(r.a)] = Find(r.b); var arms = new Dictionary<int, int>();
        foreach (var r in list)
        {
            float L = Len(r.p); int A = Find(r.a), B = Find(r.b); bool sh = Short(r.p, r.a, r.b); if (!sh) foreach (int n in new[] { A, B }) arms[n] = arms.GetValueOrDefault(n) + 1;
            foreach (var (offs, back) in new[] { (r.f, false), (r.r, true) }) foreach (float off in offs)
            {
                var pts = r.p; var line = pts.Select((q, i) => { Vector2 u = pts[Math.Max(0, i - 1)], v = pts[Math.Min(pts.Length - 1, i + 1)]; float l = u.DistanceTo(v); if (l == 0) l = 1; return new Vector2(q.X + (v.Y - u.Y) / l * off / 100, q.Y - (v.X - u.X) / l * off / 100); }).ToList(); if (back) line.Reverse(); line = Trim(line, MathF.Min(sh ? 1 : 6, L * 0.35f));
                var lane = new Lane { line = line.ToArray(), cls = r.cls, isShort = sh, L = L, start = back ? r.b : r.a, end = back ? r.a : r.b, ej = back ? A : B, y0 = U.YawOf(line[0], line[1]), y1 = U.YawOf(line[^2], line[^1]), x0 = line.Min(p => p.X), x1 = line.Max(p => p.X), z0 = line.Min(p => p.Y), z1 = line.Max(p => p.Y) }; lanes.Add(lane); if (!from.TryGetValue(lane.start, out var o)) from[lane.start] = o = new(); o.Add(lane);
            }
        }
        foreach (var (k, n) in arms) if (n > 2) junctions[k] = new();
    }
    static List<Vector2> Trim(List<Vector2> line, float d) { List<Vector2> Cut(List<Vector2> l) { float left = d; l = new(l); while (l.Count > 1) { float L = l[0].DistanceTo(l[1]); if (L > left) { l[0] += (l[1] - l[0]) * left / L; return l; } if (l.Count == 2) return l; left -= L; l.RemoveAt(0); } return l; } var a = Cut(line); a.Reverse(); a = Cut(a); a.Reverse(); return a; }

    readonly Dictionary<Lane, List<Lane>> turns = new();
    // Where the road simply ends (often at the edge of the map) turn round into the lanes that start beside it
    List<Lane> Turn(Lane lane) { if (turns.TryGetValue(lane, out var t)) return t; var e = lane.line[^1]; t = lanes.Where(l => l != lane && l.line[0].DistanceTo(e) < 45 && !(l.isShort && !from.ContainsKey(l.end))).OrderBy(l => l.line[0].DistanceTo(e)).Take(2).ToList(); return turns[lane] = t; }
    Lane Next(Veh v, Lane lane) { if (v.plan != null) return Planned(v, lane); if (!from.TryGetValue(lane.end, out var all)) { all = Turn(lane); if (all.Count == 0) return null; } Lane best = null; float total = 0; foreach (var l in all) { float turn = MathF.Abs(U.Wrap(l.y0 - lane.y1)), w = l.cls * (turn < 0.5f ? 3 : 1); if (turn > 2.5f) w = 0.002f; if (v.k.name == "bus" && l.cls < 2) w *= 0.001f; total += w; if (U.Rnd() * total < w) best = l; } return best; }
    static void Push(Veh v, Vector2 q) { float d = q.DistanceTo(v.path[^1]); if (d < 0.02f) return; v.path.Add(q); v.cum.Add(v.cum[^1] + d); }
    void Extend(Veh v)
    {
        while (!v.ends && v.cum[^1] - v.s < 45)
        {
            var lane = v.lane; var n = Next(v, lane); if (n == null) { v.ends = true; break; } Vector2 a = v.path[^1], b = n.line[0]; float k = a.DistanceTo(b) * 0.42f; if (!lane.isShort && junctions.ContainsKey(lane.ej)) v.gates.Add(new(v.cum[^1], lane.ej, lane.y1, MathF.Abs(U.Wrap(n.y0 - lane.y1)) < 0.6f));
            Vector2 c1 = a + new Vector2(MathF.Sin(lane.y1), MathF.Cos(lane.y1)) * k, c2 = b - new Vector2(MathF.Sin(n.y0), MathF.Cos(n.y0)) * k; for (int i = 1; i <= 7; i++) { float t = i / 7f, u = 1 - t; Push(v, a * u * u * u + c1 * 3 * u * u * t + c2 * 3 * u * t * t + b * t * t * t); } if (!n.isShort) v.leaves.Add(v.cum[^1] + v.k.hl); for (int i = 1; i < n.line.Length; i++) Push(v, n.line[i]); v.lane = n;
        }
        int cut = 0; while (v.cum.Count - cut > 3 && v.cum[cut + 2] < v.s - 8) cut++; if (cut > 6) { v.cum.RemoveRange(0, cut); v.path.RemoveRange(0, cut); }
    }
    public string Ahead(Veh v) => string.Join(" ", new[] { 0f, 3, 8 }.Select(d => { var q = At(v, v.s + d); return $"{q.X:0.0},{q.Y:0.0}"; }));
    static Vector2 At(Veh v, float s) { var c = v.cum; int i = 1; while (i < c.Count - 1 && c[i] < s) i++; float d = c[i] - c[i - 1], t = U.Clamp((s - c[i - 1]) / (d == 0 ? 1 : d), 0, 1); return v.path[i - 1].Lerp(v.path[i], t); }
    void Route(Veh v, Lane lane, int i, Vector2 at) { v.lane = lane; v.path.Clear(); v.path.Add(at); v.cum.Clear(); v.cum.Add(0); v.s = 0; v.green = -99; v.idle = 0; v.gates.Clear(); v.leaves.Clear(); v.holds.Clear(); v.ends = false; v.side = v.aim = 0; v.past = -1; for (int q = i + 1; q < lane.line.Length; q++) Push(v, lane.line[q]); if (v.path.Count < 2) Push(v, at + new Vector2(MathF.Sin(lane.y1), MathF.Cos(lane.y1))); Extend(v); v.yaw = U.YawOf(at, At(v, 1)); v.Snap(); }

    List<(Lane l, int i0, int i1)> near; float nx, nz, nr, room;
    List<(Lane l, int i0, int i1)> Near(float x, float z)
    {
        if (near != null && U.Hyp(nx - x, nz - z) < 30 && nr == range) return near; near = new(); float r = range, len = 0; foreach (var l in good) { if (x < l.x0 - r || x > l.x1 + r || z < l.z0 - r || z > l.z1 + r) continue; int i0 = 0, i1 = l.line.Length - 1; float L = l.L; if (L > 200) { bool Ok(Vector2 p) => U.Hyp(p.X - x, p.Y - z) < r + 20; i0 = Array.FindIndex(l.line, Ok); if (i0 < 0) continue; i1 = Math.Max(i0 + 1, Array.FindLastIndex(l.line, Ok)); if (i1 >= l.line.Length) { i1 = l.line.Length - 1; i0 = i1 - 1; } L *= (i1 - i0) / (float)(l.line.Length - 1); } len += L; for (float k = 0; k < L; k += 110) near.Add((l, i0, i1)); } nx = x; nz = z; nr = r; room = len / 34; return near;
    }
    float ease = 1; /* fewer set out while the queues near the player are long */ float Most => MathF.Min(target * ease, near == null ? target : room);
    static readonly string[] MIX = { "car", "sedan", "suv", "auto", "bike", "moto", "bus" };
    void Spawn(float ex, float ez, float eyaw, bool first)
    {
        var near = Near(ex, ez); if (near.Count == 0) return; var (lane, i0, i1) = U.Pick(near); int i = i0 + U.R.Next(Math.Max(1, i1 - i0)); var p = lane.line[i].Lerp(lane.line[i + 1], U.Rnd()); if (U.Rnd() > lane.cls / 3f + 0.15f) return; float dx = p.X - ex, dz = p.Y - ez, d = U.Hyp(dx, dz); if (d > range || d < (first ? 16 : 60)) return; if (!first && d < range * 0.72f && (dx * MathF.Sin(eyaw) + dz * MathF.Cos(eyaw)) / d > 0.3f) return; // never appear in plain view
        string kind; if (lane.cls > 1 && U.Rnd() < 0.05f && moving.Count(o => o.k.name == "police") < 3) kind = "police"; else { float[] w = lane.cls > 1 ? new[] { 3.4f, 2.2f, 2.2f, 3, 2.6f, 4, lane.cls > 2 ? 0.9f : 0.35f } : new[] { 3.4f, 2, 2, 2.4f, 2.6f, 3.4f, 0 }; float r = U.Rnd() * w.Sum(); int q = 0; while (q < 6 && (r -= w[q]) >= 0) q++; kind = MIX[q]; }
        var k = fleet.kinds[kind]; int crowd = 0, queue = 0; foreach (var o in moving) { float q = U.Hyp(o.x - p.X, o.z - p.Y); if (q < (k.two || o.k.two ? 2 : 3.6f) + k.hl + o.k.hl || (q < 55 && ++crowd > 9) || (!first && q < 60 && o.v < 0.5f && o.mode == Mode.Drive && ++queue > 2)) return; } // nobody joins the end of a queue
        var v = new Veh { k = k, mode = Mode.Drive, paint = Fleet.Lin(U.Pick(Fleet.PAINTS[kind])), x = p.X, z = p.Y, temper = 0.85f + U.Rnd() * 0.3f, v = LIMIT[lane.cls] * 0.6f, traffic = true }; Route(v, lane, i, p); moving.Add(v);
    }
    public void Populate(float x, float z, float yaw) { for (int i = 0; i < 4000 && moving.Count < Most; i++) Spawn(x, z, yaw, true); }

    void DriveOn(Veh v, float dt, Veh me)
    {
        var K = v.k; Extend(v); var P = v.plan; bool brave = P?.bold ?? false, pass = false; float limit = P != null ? P.speed : LIMIT[v.lane.cls] * v.temper; if (K.name == "bus") limit *= 0.75f; if (K.name == "auto") limit *= 0.85f; Vector2 A = At(v, v.s + 3), B = At(v, v.s + 8); float bend = MathF.Abs(U.Wrap(U.YawOf(new(v.x, v.z), B) - v.yaw)) + MathF.Abs(U.Wrap(U.YawOf(A, B) - v.yaw)) * 0.5f, want = v.stall > clock || P?.halt == true ? 0 : MathF.Min(limit, (2.6f + 1.6f / MathF.Max(0.09f, bend) * 0.75f) * (brave ? 1.45f : 1)); bool red = false; Veh queue = null, block = null; float blockL = 0, blockF = 0;
        if (v.gates.Count > 0)
        {
            var g = v.gates[0]; float gap = g.s - v.s - K.hl; var users = junctions[g.j];
            if (gap < 4 + v.v * v.v / 5) { bool clear = true; var (lamp, _) = signals.At(g.j, g.yaw); bool same = g.s - v.green < 45; red = !same && (lamp == 'r' || (lamp == 'a' && gap > v.v * v.v / 8)); // a second signal just after the first belongs to the same crossing
                foreach (var (o, q) in users) { float d = MathF.Abs(U.Wrap(q.yaw - g.yaw)); if (o != v && !(d < 0.6f || (d > 2.5f && q.straight && g.straight))) clear = false; } if (brave) red = false; if (!red && !brave && v.wait < 22 && v.leaves.Count > 0) { var E = At(v, v.leaves[0] + 1.5f); float ey = U.YawOf(At(v, v.leaves[0]), At(v, v.leaves[0] + 3)), es = MathF.Sin(ey), ec = MathF.Cos(ey); foreach (var o in moving) if (o != v && o.v < 1.2f && MathF.Abs(o.x - E.X) < 6 && MathF.Abs(o.z - E.Y) < 6 && MathF.Abs(U.Wrap(o.yaw - ey)) < 1 && MathF.Abs((o.x - E.X) * ec - (o.z - E.Y) * es) < 1.5f && MathF.Abs((o.x - E.X) * es + (o.z - E.Y) * ec) < 2.2f + o.k.hl) { clear = false; break; } } if (!red && (clear || brave || v.wait > 22 || v.idle > 75)) { v.green = g.s; users[v] = g; v.holds.Add(g.j); v.gates.RemoveAt(0); } else want = MathF.Min(want, MathF.Sqrt(MathF.Max(0, 5 * (gap - 0.5f)))); }
        }
        while (v.leaves.Count > 0 && v.s > v.leaves[0]) { v.leaves.RemoveAt(0); if (v.holds.Count > 0) { if (junctions.TryGetValue(v.holds[0], out var u)) u.Remove(v); v.holds.RemoveAt(0); } }
        float sin = MathF.Sin(v.yaw), cos = MathF.Cos(v.yaw); bool inside = v.holds.Count > 0, bold = v.wait > (inside ? 7 : 16) || v.idle > 80, nearMe = U.Hyp(me.x - v.x, me.z - v.z) <= 14;
        // Vehicles that wait for each other in a circle: one of them goes first
        Veh first = null; if (v.wait > 0.7f && v.lead != null) { var q = v.lead; bool mine = true; int n = 0; for (; n < 8 && q != null && q != v && q.mode == Mode.Drive; n++) { if (q.wait > v.wait + 0.01f || MathF.Abs(q.wait - v.wait) <= 0.01f && q.GetHashCode() > v.GetHashCode()) mine = false; q = q.lead; } if (q == v && mine) first = v.lead; }
        void Look(Veh o, bool player)
        {
            if (brave && !player) { float ex = o.x - v.x, ez = o.z - v.z, e = ex * sin + ez * cos; if (o != v && o.plan == null && e > -4 && e < 24 && MathF.Abs(ex * cos - ez * sin) < K.hw + o.k.hw + 0.5f && MathF.Cos(o.yaw - v.yaw) > 0) pass = true; if (o.plan == null || o == v) return; } if (player && P?.ram == true && !P.halt) return;
            if (o == v || (bold && !player && (!nearMe || v.wait > 28))) return; if (o == first) return; float dx = o.x - v.x, dz = o.z - v.z, f = dx * sin + dz * cos; if (f < 0 || f > 34) return; float l = dx * cos - dz * sin - (v.aim - v.side), turn = U.Wrap(o.yaw - v.yaw), cs = MathF.Abs(MathF.Cos(turn)), sn = MathF.Abs(MathF.Sin(turn)); if (MathF.Abs(turn) > 2.3f && MathF.Abs(l) > 1 && !player) return; if (inside && v.wait > 1.5f && !player && o.mode == Mode.Drive && MathF.Abs(turn) > 0.6f && (o.holds.Count == 0 || o.wait > v.wait || v.wait > 5)) return; if (MathF.Abs(l) > K.hw + cs * o.k.hw + sn * o.k.hl + 0.25f) return;
            float gap = f - K.hl - cs * o.k.hl - sn * o.k.hw - (K.two ? 0.9f : 1.5f), th = MathF.Max(0, o.vx * sin + o.vz * cos), w = gap < 0 ? 0 : MathF.Sqrt(th * th + 6 * gap); if (w < want) { want = w; queue = o; if (o.mode != Mode.Drive && th < 0.3f) { block = o; blockL = dx * cos - dz * sin; blockF = f; } else block = null; }
        }
        foreach (var o in moving) Look(o, false); if (me.mode == Mode.Mine) Look(me, true); Around(v.x, v.z, o => { if (o.mode == Mode.Rest) Look(o, false); });
        void Person(float x, float z) { float dx = x - v.x, dz = z - v.z, f = dx * sin + dz * cos; if (f < 0 || f > 22 || MathF.Abs(dx * cos - dz * sin) > K.hw + 0.75f) return; float gap = f - K.hl - 1.4f, w = gap < 0 ? 0 : MathF.Sqrt(5 * gap); if (w < want) { want = w; queue = null; block = null; } } if (!brave) foreach (var (x, z) in walkers) Person(x, z); if (foot is var (fx, fz) && !(P?.ram == true)) Person(fx, fz);
        bool siren = false; if (K.name != "police" && !bold) foreach (var o in moving) if (o.mode == Mode.Hunt && o.hunt?.officer == null || o.plan?.bold == true) { float dx = v.x - o.x, dz = v.z - o.z, d = U.Hyp(dx, dz); if (d < 32 && U.Hyp(o.vx, o.vz) > 3 && dx * o.vx + dz * o.vz > 0 && MathF.Cos(o.yaw - v.yaw) > 0.5f) { siren = true; break; } } if (siren) want = MathF.Min(want, 4.5f); v.pull += ((siren && bend < 0.25f ? 0.75f : 0) - v.pull) * MathF.Min(1, dt * 1.6f) * (v.v > 0.4f ? 1 : 0); // a siren coming up: pull to the left and let it by
        if (brave) v.pull += ((pass ? -1.7f : 0) - v.pull) * MathF.Min(1, dt * 2.2f) * (v.v > 0.4f ? 1 : 0);
        if (v.grab > 0) { v.grab -= dt; want = 0; v.wait = 0; } // Held by a signal: each vehicle in the queue passes the word back, a little weaker every time, so a ring of vehicles can never hold itself up
        v.lead = queue; v.lag = red ? 0 : queue != null ? MathF.Min(99, queue.lag + 0.25f) : 99; v.held = v.lag < 9 && !inside; /* in the middle of a junction nobody waits for a light: clear it */
        v.why = v.v > 0.5f ? "" : red ? "red" : v.held ? "queue" : queue != null ? $"behind {queue.k.name} {queue.mode} wait {queue.wait:0}" : v.gates.Count > 0 && v.gates[0].s - v.s < 8 ? $"junction exit {(v.leaves.Count > 0 ? At(v, v.leaves[0] + 1.5f) : default)} users {string.Join(";", junctions[v.gates[0].j].Where(u => u.Key != v).Select(u => $"{u.Key.k.name}@{u.Key.x:0},{u.Key.z:0} v{u.Key.v:0} [{u.Key.why.Split(" users")[0]}] leaves {(u.Key.leaves.Count > 0 ? u.Key.leaves[0] - u.Key.s : -1):0} holds {u.Key.holds.Count}/{u.Key.leaves.Count}"))}" : "other"; if (block != null && !v.held && v.wait > 1.5f && v.aim == 0) Around(v, block, blockL, blockF, sin, cos); if (v.past >= 0 && v.s > v.past) { v.aim = 0; v.past = -1; } if (v.aim != v.side) { want = MathF.Min(want, 4.5f); v.side += U.Clamp(v.aim - v.side, -v.v * 0.45f * dt, v.v * 0.45f * dt); }
         v.v += U.Clamp(want - v.v, (v.grab > 0 ? -14 : -7.5f) * dt, (brave ? 4.6f : 2.3f) * dt); if (v.v < 0.05f && want < 0.3f) v.v = 0; v.idle = v.v < 0.4f ? v.idle + dt : MathF.Max(0, v.idle - dt * 8); v.wait = v.held ? MathF.Min(v.wait, 2) : v.v < 0.4f ? v.wait + dt : 0; v.roll = (v.roll + v.v * dt / (K.name == "bus" ? 0.48f : 0.305f) / MathF.Tau) % 1; v.brake = want < v.v - 0.25f || (v.v < 0.3f && want < 0.5f); v.s += v.v * dt;
        var m = At(v, v.s); float axle = K.hl * 0.62f, old = v.yaw; Vector2 ahead = At(v, v.s + axle), behind = At(v, MathF.Max(v.cum[0], v.s - axle)); { float ty = U.YawOf(behind, ahead); v.x = m.X + MathF.Cos(ty) * (v.side + v.pull); v.z = m.Y - MathF.Sin(ty) * (v.side + v.pull); } v.yaw += U.Wrap(U.YawOf(behind, ahead) - v.yaw) * MathF.Min(1, dt * 12); v.w = U.Wrap(v.yaw - old) / dt; v.vx = MathF.Sin(v.yaw) * v.v; v.vz = MathF.Cos(v.yaw) * v.v; if (v.ends && v.s > v.cum[^1] - 1 && P != null) Aim(v, P.way, true); else if (v.ends && v.s > v.cum[^1] - 1) { v.s = v.cum[^1] - 1; v.v = 0; v.idle += dt * 4; }
    }

    // Something stands in the way and will not move: go round it on whichever side there is road
    void Around(Veh v, Veh o, float l, float f, float sin, float cos)
    {
        float turn = U.Wrap(o.yaw - v.yaw), wide = v.k.hw + MathF.Abs(MathF.Cos(turn)) * o.k.hw + MathF.Abs(MathF.Sin(turn)) * o.k.hl + 0.45f, best = 0;
        foreach (float d in new[] { l - wide, l + wide }) { if (MathF.Abs(v.side + d) > 6.5f || (best != 0 && MathF.Abs(d) > MathF.Abs(best))) continue; bool ok = true; for (float q = MathF.Max(2, f - 3); q < f + 5 && ok; q += 2) foreach (float e in new[] { -v.k.hw, 0, v.k.hw }) if (land.Height(v.x + sin * q + cos * (d + e), v.z + cos * q - sin * (d + e)) - land.Base(v.x + sin * q + cos * (d + e), v.z + cos * q - sin * (d + e)) > 0.1f || land.walls.Blocked(v.x + sin * q + cos * (d + e), v.z + cos * q - sin * (d + e), 0.2f, 0.4f)) { ok = false; break; } if (ok) best = d; }
        if (best == 0) return; v.aim = v.side + best; v.past = v.s + f + o.k.reach + v.k.hl + 2;
    }

    void Walls(Veh b)
    {
        float ox = b.hx2 == 0 && b.hz2 == 0 || U.Hyp(b.hx2 - b.x, b.hz2 - b.z) > 3 ? b.x : b.hx2, oz = ox == b.x ? b.z : b.hz2; for (int turn = 0; turn < 3; turn++)
        {
            Namma.Walls.Touch best = default; foreach (var q in land.walls.Box(b.x, b.z, b.yaw, b.k.hw, b.k.hl, ox, oz)) if (q.depth > best.depth) best = q; if (best.depth <= 0.001f) break; var (nx, nz, d, o) = best; b.x += nx * d; b.z += nz * d;
            float px = MathF.Sin(b.yaw) * o - nx * b.k.hw, pz = MathF.Cos(b.yaw) * o - nz * b.k.hw, vn = (b.vx + b.w * pz) * nx + (b.vz - b.w * px) * nz; if (vn >= 0) continue; float arm = pz * nx - px * nz, J = -1.2f * vn / (1 / b.k.m + arm * arm / b.k.spin); Impulse(b, px, pz, nx * J, nz * J); Damage(b, b.x + px, b.z + pz, nx, nz, J / b.k.m);
        }
        if (land.walls.Clear(ox, oz, b.x, b.z, 0) < 1) { b.x = ox; b.z = oz; b.vx *= -0.1f; b.vz *= -0.1f; } b.hx2 = b.x; b.hz2 = b.z;
    }
    static void Impulse(Veh b, float px, float pz, float jx, float jz) { b.vx += jx / b.k.m; b.vz += jz / b.k.m; b.w = U.Clamp(b.w + (pz * jx - px * jz) / b.k.spin, -7, 7); }
    void Slide(Veh b, float dt)
    {
        float sin = MathF.Sin(b.yaw), cos = MathF.Cos(b.yaw), f = b.vx * sin + b.vz * cos, r = b.vx * cos - b.vz * sin; bool fallen = b.k.two && b.fall != 0; float Cut(float v, float a) => v - MathF.Sign(v) * MathF.Min(MathF.Abs(v), a * dt); var l = land.Lie(b.x, b.z, b.yaw, b.k.hl * 0.7f, b.k.hw * 0.8f); if ((l.gx != 0 || l.gz != 0) && !(U.Hyp(b.vx, b.vz) < 0.3f && U.Hyp(l.gx, l.gz) < 0.3f)) { float k = 9.81f * dt / (1 + l.gx * l.gx + l.gz * l.gz); f -= (l.gx * sin + l.gz * cos) * k; r -= (l.gx * cos - l.gz * sin) * k; }
        f = Cut(f, fallen ? 6 : b.traffic ? 3 : 4.5f); r = Cut(r, fallen ? 6 : 7.5f); b.w = Cut(b.w, 3.2f) * MathF.Exp(-1.2f * dt); b.vx = f * sin + r * cos; b.vz = f * cos - r * sin; b.x += b.vx * dt; b.z += b.vz * dt; b.yaw += b.w * dt; if (fallen) b.tilt += (1.32f * b.fall - b.tilt) * MathF.Min(1, dt * 7); Walls(b);
        b.still = U.Hyp(b.vx, b.vz) < 0.2f && MathF.Abs(b.w) < 0.12f ? b.still + dt : 0; if (b.still > 0.4f && (!fallen || MathF.Abs(b.tilt) > 1.2f)) { b.mode = Mode.Rest; b.vx = b.vz = b.w = 0; b.rested = clock; moving.Remove(b); Store(b); }
    }
    // Two vehicles touching: find the deepest overlap and trade momentum there
    void Touch(Veh a, Veh b)
    {
        if (a == b || (((a.hunt?.ghost ?? false) || (b.hunt?.ghost ?? false)) && a.mode != Mode.Mine) || U.Hyp(a.x - b.x, a.z - b.z) > a.k.reach + b.k.reach) return; float ra = a.k.hw * 0.98f, rb = b.k.hw * 0.98f, sa = MathF.Sin(a.yaw), ca = MathF.Cos(a.yaw), sb = MathF.Sin(b.yaw), cb = MathF.Cos(b.yaw), D = 0, nx = 0, nz = 0, cx = 0, cz = 0;
        foreach (float i in a.k.offs) foreach (float j in b.k.offs) { float dx = a.x + sa * i - b.x - sb * j, dz = a.z + ca * i - b.z - cb * j, d = U.Hyp(dx, dz), o = ra + rb - d; if (o > D && d > 1e-5f) { D = o; nx = dx / d; nz = dz / d; cx = b.x + sb * j + nx * (rb - o / 2); cz = b.z + cb * j + nz * (rb - o / 2); } } if (D == 0) return;
        float A = a.k.m, B = b.k.m, pax = cx - a.x, paz = cz - a.z, pbx = cx - b.x, pbz = cz - b.z, rvx = a.vx + a.w * paz - b.vx - b.w * pbz, rvz = a.vz - a.w * pax - b.vz + b.w * pbx, vn = rvx * nx + rvz * nz, aa = paz * nx - pax * nz, ab = pbz * nx - pbx * nz, inv = 1 / A + aa * aa / a.k.spin, ib = 1 / B + ab * ab / b.k.spin, J = vn < 0 ? -1.14f * vn / (inv + ib) : 0; bool loose = b.mode is Mode.Free or Mode.Hunt || J / B > 0.35f; if (!loose) { ib = 0; J = vn < 0 ? -1.05f * vn / inv : 0; }
        float share = loose ? B / (A + B) : 1; a.x += nx * D * share; a.z += nz * D * share; if (loose) { if (b.mode != Mode.Free) Loosen(b); b.x -= nx * D * (1 - share); b.z -= nz * D * (1 - share); } if (J == 0) return;
        float tx = -nz, tz = nx, vt = rvx * tx + rvz * tz, F = U.Clamp(-vt / (inv + ib) * 0.5f, -0.35f * J, 0.35f * J), jx = nx * J + tx * F, jz = nz * J + tz * F; Impulse(a, pax, paz, jx, jz); if (loose) Impulse(b, pbx, pbz, -jx, -jz); if (b.k.two && J / B > 1.1f && b.fall == 0) { b.fall = ab > 0 ? 1 : -1; b.shock = MathF.Max(J / B, U.Hyp(a.vx - b.vx, a.vz - b.vz)); if (b.traffic) onSpill?.Invoke(b); } Damage(a, cx, cz, nx, nz, J / A); Damage(b, cx, cz, -nx, -nz, J / B);
    }
    public void Loosen(Veh b) { if (b.mode == Mode.Hunt) return; if (b.mode is Mode.Parked or Mode.Rest) { Unstore(b); moving.Add(b); } else Release(b); b.mode = Mode.Free; b.still = 0; b.Snap(); }
    void Damage(Veh b, float x, float z, float nx, float nz, float dv) { if (dv < 0.9f) return; if (b.onHit != null && b.mode == Mode.Mine) { b.onHit(x, z, nx, nz, dv); return; } if (b.lastHit > clock - 0.1f && dv < b.lastDv * 1.3f) return; b.lastHit = clock; b.lastDv = dv; b.dmg = MathF.Min(100, b.dmg + (dv - 0.9f) * 7); b.Dent(x, z, nx, nz, dv); onCrash?.Invoke(x, z, dv); onShock?.Invoke(b, dv); }
    void Remove(Veh b) { if (b.tag != null) own.Remove(b); if (b.mode is Mode.Drive or Mode.Free or Mode.Hunt) { Release(b); moving.Remove(b); } else Unstore(b); }
    void Release(Veh b) { foreach (int j in b.holds) if (junctions.TryGetValue(j, out var u)) u.Remove(b); b.holds.Clear(); }

    static (int, int) C(float x, float z) => ((int)MathF.Floor(x / CELL), (int)MathF.Floor(z / CELL)); public readonly List<Veh> high = new(); /* pods that stand on a roof, out of the way of the street */ public void Store(Veh b) { if (b.k.name == "pod" && b.y > land.Height(b.x, b.z) + 1.5f) { high.Add(b); return; } b.cell = C(b.x, b.z); if (!grid.TryGetValue(b.cell, out var l)) grid[b.cell] = l = new(); l.Add(b); } void Unstore(Veh b) { if (high.Remove(b)) return; if (grid.TryGetValue(b.cell, out var l)) l.Remove(b); }
    public void Around(float x, float z, Action<Veh> fn) { var (i, j) = C(x, z); for (int p = i - 1; p <= i + 1; p++) for (int q = j - 1; q <= j + 1; q++) if (grid.TryGetValue((p, q), out var l)) for (int n = l.Count - 1; n >= 0; n--) if (n < l.Count) fn(l[n]); }
    // The player takes a vehicle away, driven or not, or leaves one behind
    public void Take(Veh b) { b.slump = false; if (moving.Remove(b)) Release(b); else Unstore(b); b.traffic = false; }
    public void Stall(Veh b, float s) => b.stall = clock + s; public Skies sky; public void Leave(Veh b) { if (b.k.name == "pod") b.y = sky.Floor(b.x, b.z, b.y); b.mode = Mode.Rest; b.rested = clock + 1e6f; b.driven = b.open = true; b.traffic = false; b.vx = b.vz = b.w = 0; b.brake = false; b.tilt = b.k.two ? 0.12f : 0; b.Snap(); Store(b); }
    public Veh Nearest(float x, float z, float r) { Veh best = null; float bd = r; void Try(Veh b) { if (b.fall != 0 && !b.k.two) return; float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw), dx = x - b.x, dz = z - b.z, f = MathF.Abs(dx * s + dz * c) - b.k.hl, l = MathF.Abs(dx * c - dz * s) - b.k.hw, d = U.Hyp(MathF.Max(0, f), MathF.Max(0, l)); if (d < bd) { bd = d; best = b; } } Around(x, z, Try); foreach (var b in moving) Try(b); return best; }
    public Veh Pod(float x, float y, float z, float r) { Veh best = null; foreach (var b in high) { float d = U.Hyp(b.x - x, b.z - z); if (d < r && MathF.Abs(b.y - y) < 2) { r = d; best = b; } } return best; } public Veh StandPod(float x, float y, float z, float yaw) { var b = new Veh { k = fleet.kinds["pod"], mode = Mode.Rest, paint = Fleet.Lin(U.Pick(Fleet.PAINTS["pod"])), x = x, y = y, z = z, yaw = yaw, driven = true, open = true, rested = clock + 1e6f }; b.Snap(); Store(b); return b; }

    public void Step(Veh me, bool inside, float ex, float ez, float eyaw, float dt)
    {
        clock += dt; signals.Update(dt); Plans(dt); foreach (var b in moving) if (b.mode == Mode.Free) b.Snap();
        if (tick++ % 2 == 0) for (int i = moving.Count - 1; i >= 0; i--) { var v = moving[i]; if (v.mode != Mode.Drive) continue; v.Snap(); DriveOn(v, dt * 2, me); if (v.gone) { if (U.Hyp(v.x - ex, v.z - ez) < 170) lostEnd++; Remove(v); } }
        for (int i = moving.Count - 1; i >= 0; i--) if (moving[i].mode == Mode.Free) Slide(moving[i], dt); for (int i = moving.Count - 1; i >= 0; i--) { var b = moving[i]; if (b.mode != Mode.Hunt) continue; b.Snap(); if (b.stall > clock) { b.vx *= MathF.Exp(-1.6f * dt); b.vz *= MathF.Exp(-1.6f * dt); b.w *= 0.95f; b.brake = true; } else onHunt?.Invoke(b, dt); b.x += b.vx * dt; b.z += b.vz * dt; b.yaw += b.w * dt; if (b.hunt == null || !b.hunt.ghost) Walls(b); b.roll = ((b.roll + (b.vx * MathF.Sin(b.yaw) + b.vz * MathF.Cos(b.yaw)) * dt / (0.345f * MathF.Tau)) % 1 + 1) % 1; } bool Loose(Veh b) => b.mode is Mode.Free or Mode.Hunt; var hot = moving.Where(Loose).ToList(); if (inside) hot.Insert(0, me);
        foreach (var a in hot) { for (int i = moving.Count - 1; i >= 0; i--) { var b = moving[i]; if (a != b && !(Loose(b) && a != me && hot.IndexOf(b) < hot.IndexOf(a))) Touch(a, b); } Around(a.x, a.z, b => Touch(a, b)); }
        if (tick % 30 != 0) return; int close = 0, still = 0; Veh spare = null, tired = null; float far = 0, worn = 0;
        for (int i = moving.Count - 1; i >= 0; i--)
        {
            var v = moving[i]; if (v.mode != Mode.Drive || v.plan != null) continue; float dx = v.x - ex, dz = v.z - ez, d = U.Hyp(dx, dz); bool seen = d < 45 || (d < 230 && (dx * MathF.Sin(eyaw) + dz * MathF.Cos(eyaw)) / d > 0.25f);
            if (d > range + 25 || ((v.wait > 30 || v.idle > 50) && !seen)) { if (d <= range + 25) lostStuck++; Remove(v); continue; } // only ever taken away out of sight
            if (d < 150 && v.v < 0.5f) still++; if (!seen && v.v < 0.5f && d + v.wait > worn) { worn = d + v.wait; tired = v; } if (d < 130) close++; else if (!seen && d + v.wait * 4 > far) { far = d + v.wait * 4; spare = v; }
        }
        ease = U.Clamp(ease + (close > 20 && still > close * 0.6f ? -0.01f : 0.008f), 0.65f, 1); if (moving.Count > Most + 1 && tired != null) { if (tired == spare) spare = null; Remove(tired); }
        if (moving.Count >= Most && close < Most * 0.3f && spare != null) Remove(spare); // the streets here are empty: move one over from where nobody looks
        Around(ex, ez, b => Resume(b, me)); Near(ex, ez); for (int i = 0; i < 24 && moving.Count < Most; i++) Spawn(ex, ez, eyaw, false);
    }
    // --- Police cars on a call
    public Action<Veh, float> onHunt; public void Engage(Veh b) { Release(b); b.mode = Mode.Hunt; } public void Drop(Veh b) => Remove(b);
    public void StandDown(Veh b) { moving.Remove(b); b.mode = Mode.Rest; b.hunt = null; b.rested = clock; b.vx = b.vz = b.w = 0; Store(b); }
    public Veh CallPolice(float x, float z, float view, Func<Lane, bool> can, bool close = false)
    {
        var near = lanes.Where(l => !l.isShort && x > l.x0 - 200 && x < l.x1 + 200 && z > l.z0 - 200 && z < l.z1 + 200 && can(l)).ToList(); if (near.Count == 0) return null; for (int n = 0; n < 400; n++) { var l = U.Pick(near); int i = U.R.Next(l.line.Length - 1); var p = l.line[i]; float dx = p.X - x, dz = p.Y - z, d = U.Hyp(dx, dz); if (close ? d < 32 || d > 95 || land.walls.Clear(x, z, p.X, p.Y, 1.5f) > 0.97f : d < 85 || d > 190 || (d < 150 && (dx * MathF.Sin(view) + dz * MathF.Cos(view)) / d > 0.4f)) continue; if (moving.Any(o => U.Hyp(o.x - p.X, o.z - p.Y) < 8)) continue;
            var b = new Veh { k = fleet.kinds["police"], mode = Mode.Hunt, paint = Fleet.Lin(Fleet.PAINTS["police"][0]), x = p.X, z = p.Y, yaw = U.YawOf(p, l.line[i + 1]), temper = 1.1f, traffic = true }; b.Snap(); moving.Add(b); return b; } return null;
    }
    // A fist or boot against the bodywork. Riders of two-wheelers come off
    public bool Punch(Veh b, float x, float z, float nx, float nz, bool heavy) { if (b.k.two) { if (b.fall != 0 || (b.mode != Mode.Drive && !heavy)) return false; Loosen(b); b.vx = b.vx * 0.5f + nx * 1.4f; b.vz = b.vz * 0.5f + nz * 1.4f; b.fall = nx * MathF.Cos(b.yaw) - nz * MathF.Sin(b.yaw) > 0 ? 1 : -1; if (b.traffic) onSpill?.Invoke(b); return true; } b.dmg = MathF.Min(100, b.dmg + (heavy ? 4.5f : 2)); b.Dent(x, z, nx, nz, heavy ? 2.8f : 1.7f, 0.85f, 0.7f); return false; }
    // The driver has got out: the vehicle stands where it is, open to anyone
    public void Abandon(Veh b) { if (moving.Remove(b)) Release(b); else Unstore(b); b.mode = Mode.Rest; b.rested = clock + 1e6f; b.traffic = b.driven = false; b.open = true; b.vx = b.vz = b.w = 0; b.rider = null; b.Snap(); Store(b); }
    void Resume(Veh b, Veh me) // shaken but drivable: rejoin the nearest lane going roughly the same way
    {
        if (b.mode != Mode.Rest || !b.traffic || b.plan != null || b.dmg >= 45 || b.fall != 0 || clock - b.rested < 3 || U.Hyp(me.x - b.x, me.z - b.z) < 6) return; Lane best = null; int bi = 0; float bd = 9; foreach (var l in lanes) { if (b.x < l.x0 - 9 || b.x > l.x1 + 9 || b.z < l.z0 - 9 || b.z > l.z1 + 9) continue; for (int i = 0; i + 1 < l.line.Length; i++) { Vector2 p = l.line[i], q = l.line[i + 1], at = new(b.x, b.z); if (MathF.Abs(U.Wrap(U.YawOf(p, q) - b.yaw)) > 1.2f) continue; float d = Geometry2D.GetClosestPointToSegment(at, p, q).DistanceTo(at); if (d < bd) { bd = d; best = l; bi = i; } } }
        if (best == null) return; float yaw = b.yaw; Unstore(b); b.mode = Mode.Drive; b.v = b.wait = 0; Route(b, best, bi, new(b.x, b.z)); b.yaw = yaw; b.Snap(); moving.Add(b);
    }

    public void Render(Vector3 eye, float one, float reach)
    {
        fleet.Begin(); float half = ((tick + 1) % 2 + one) / 2;
        foreach (var b in moving) { float a = b.mode == Mode.Drive ? half : one; b.rx = b.px + (b.x - b.px) * a; b.rz = b.pz + (b.z - b.pz) * a; b.ryaw = b.pyaw + U.Wrap(b.yaw - b.pyaw) * a; Put(b, b.k.two && b.fall == 0 ? U.Clamp(b.w * -0.25f, -0.35f, 0.35f) : b.tilt, eye); }
        int n = (int)MathF.Ceiling(reach / CELL); var (i, j) = C(eye.X, eye.Z); for (int p = i - n; p <= i + n; p++) for (int q = j - n; q <= j + n; q++) if (grid.TryGetValue((p, q), out var l)) foreach (var b in l) if (U.Hyp(b.x - eye.X, b.z - eye.Z) < reach) { b.rx = b.x; b.rz = b.z; b.ryaw = b.yaw; Put(b, b.tilt, eye); } foreach (var b in high) if (U.Hyp(b.x - eye.X, b.z - eye.Z) < reach * 1.4f) { b.rx = b.x; b.rz = b.z; b.ryaw = b.yaw; Put(b, 0, eye); } fleet.End();
    }
    void Put(Veh b, float lean, Vector3 eye) { if (b.k.name == "pod") { b.far = MathF.Max(U.Hyp(b.rx - eye.X, b.rz - eye.Z), MathF.Abs(b.y - eye.Y) * 0.7f); fleet.Draw(b, U.Place(b.rx, b.y, b.rz, 0, b.ryaw, b.tilt), b.far); return; } var l = land.Lie(b.rx, b.rz, b.ryaw, b.k.hl * 0.65f, b.k.hw * 0.8f); b.y = l.y; b.far = U.Hyp(b.rx - eye.X, b.rz - eye.Z); float up = b.mode == Mode.Drive ? 0 : b.fall != 0 ? 0.22f * MathF.Min(1, MathF.Abs(b.tilt)) : land.Height(b.x, b.z) - land.Base(b.x, b.z); fleet.Draw(b, U.Place(b.rx, l.y + up, b.rz, l.pitch, b.ryaw, lean + l.roll), b.far); }
}
