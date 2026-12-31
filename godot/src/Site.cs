using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json; using System.Threading.Tasks;
namespace Namma;

// One of the six great places of the campaign: buildings and grounds behind one gate, on two storeys. Its plan is in sites.json, its looks in two room files.
public sealed class Site
{
    public sealed record Hall(string id, string name, int lv, float x0, float z0, float x1, float z1, int zone, bool open, bool tall) { public bool Has(float x, float z) => x >= x0 && x <= x1 && z >= z0 && z <= z1; }
    public sealed record Yard_(string name, int zone, float x0, float z0, float x1, float z1); public sealed class Lock { public string id, key, room; public Vector2 a, b; public int lv; public float h, swing; public bool open, near; public Walls.Seg seg; public Node3D leaf; } public sealed class Cam { public float x, y, z, yaw, sweep; public int lv; public Node3D node; public bool off; }
    public static readonly string[] ZONES = { "public", "staff", "guard", "private" }; static int Zone(string z) => Array.IndexOf(ZONES, z);
    // The point on the road, which way in, and how high it lies
    static readonly (string n, string title, float x, float z, float ix, float iz, float y)[] AT = { ("palace", "Sampige Palace", -424, 699, 0, 1, 15.4f), ("base", "Kaala Shield camp", -3553.5f, -2130.8f, -1, 0, 0.28f), ("port", "Varuna Dock", -2100, 1248, 0, 1, 1.9f), ("hotel", "The Monsoon Grand", -1698, 1033, -1, 0, 15.0f), ("lab", "Nirmaya Labs", -4836, 984, -1, 0, 15.2f), ("fort", "Nagara Kote", -3755, 961, -1, 0, 1.2f) };
    public static float Foot(string room) { foreach (var a in AT) if (room.StartsWith(a.n)) return a.y; return 0; }
    public readonly string name, title; public readonly float W, D, L, y; public readonly Room house, yard; public readonly List<Hall> halls = new(); public readonly List<Yard_> yards = new(); public readonly List<(float x0, float z0, float x1, float z1, int way)> ramps = new(); public readonly Dictionary<string, (float x, float z, int lv, float yaw)> pts = new(); public readonly List<Lock> locks = new(); public readonly List<Veh> parked = new(); public readonly List<Cam> cams = new(); public readonly JsonElement head; public Roads roads; public readonly List<(float x, float z, int lv, float yaw, string kind)> hides = new(); Node3D extras;
    public bool Ready => house.ready && yard.ready;
    Site((string n, string title, float x, float z, float ix, float iz, float y) a, JsonElement h)
    {
        head = h; name = a.n; title = a.title; W = h.GetProperty("W").GetSingle(); D = h.GetProperty("D").GetSingle(); L = h.GetProperty("L").GetSingle(); y = a.y; Room R(string n) { float yaw = MathF.Atan2(-a.ix, -a.iz); return new Room { name = n, title = title, ax = a.x + a.ix * 16, az = a.z + a.iz * 16, y = y, yaw = yaw, s = MathF.Sin(yaw), c = MathF.Cos(yaw), open = true, big = true, rise = L, w = W + 4, d = D + 4 }; } house = R(name); yard = R(name + "_out");
        foreach (var r in h.GetProperty("rooms").EnumerateArray()) halls.Add(new(r[0].GetString(), r[1].GetString(), r[2].GetInt32(), r[3].GetSingle(), r[4].GetSingle(), r[5].GetSingle(), r[6].GetSingle(), Zone(r[7].GetString()), r[8].GetInt32() > 0, r[9].GetInt32() > 0)); foreach (var r in h.GetProperty("yards").EnumerateArray()) yards.Add(new(r[0].GetString(), Zone(r[1].GetString()), r[2].GetSingle(), r[3].GetSingle(), r[4].GetSingle(), r[5].GetSingle()));
        foreach (var r in h.GetProperty("ramps").EnumerateArray()) ramps.Add((r[0].GetSingle(), r[1].GetSingle(), r[2].GetSingle(), r[3].GetSingle(), r[4].GetInt32())); foreach (var p in h.GetProperty("pts").EnumerateObject()) { var q = Land.Nums(p.Value); pts[p.Name] = (q[0], q[1], (int)q[2], q[3]); }
        foreach (var q in h.GetProperty("hides").EnumerateArray()) { var p = house.World(q[0].GetSingle(), q[1].GetSingle()); float hy = house.yaw + q[3].GetSingle(); hides.Add((p.X + MathF.Sin(hy) * 0.8f, p.Y + MathF.Cos(hy) * 0.8f, q[2].GetInt32(), hy, q[4].GetString())); }
        foreach (var l in h.GetProperty("locks").EnumerateArray()) { float N(string k) => l.GetProperty(k).GetSingle(); bool ax = l.GetProperty("ax").GetString() == "y"; Vector2 P(float u) => ax ? house.World(u, -N("c")) : house.World(N("c"), -u); locks.Add(new Lock { id = l.GetProperty("id").GetString(), key = l.GetProperty("lock").GetString(), room = l.GetProperty("name").GetString(), a = P(N("u0")), b = P(N("u1")), lv = (int)N("lv"), h = N("h") }); }
        foreach (var q in h.GetProperty("cams").EnumerateArray()) { var f = Land.Nums(q); var p = house.World(f[0], f[1]); cams.Add(new Cam { x = p.X, z = p.Y, y = y + f[2], yaw = house.yaw + f[3], lv = (int)f[4] }); }
    }
    public static List<Site> All() { var raw = FileAccess.GetFileAsBytes("res://data/sites.json"); var o = new List<Site>(); if (raw.Length == 0) return o; var d = JsonDocument.Parse(raw).RootElement; foreach (var a in AT) if (d.TryGetProperty(a.n, out var h)) o.Add(new Site(a, h)); return o; }
    // --- The ground is made level, and what grew or stood there goes, before the streets are built
    public void Clear(Wide w)
    {
        var a = house.World(-W - 3, 11.5f); var b = house.World(W + 3, -D - 3); float x0 = MathF.Min(a.X, b.X), x1 = MathF.Max(a.X, b.X), z0 = MathF.Min(a.Y, b.Y), z1 = MathF.Max(a.Y, b.Y); pad = new Land.Pad(name, x0, z0, x1, z1, y + 0.055f);
        const float C = 10, OUT = 46; for (int j = (int)((z0 - OUT - Land.Z0) / C); j <= (z1 + OUT - Land.Z0) / C + 1; j++) for (int i = (int)((x0 - OUT - Land.X0) / C); i <= (x1 + OUT - Land.X0) / C + 1; i++)
        {
            if (i < 0 || j < 0 || i >= w.NX || j >= w.NZ) continue; float x = Land.X0 + i * C, z = Land.Z0 + j * C, d = U.Hyp(MathF.Max(0, MathF.Max(x0 - x, x - x1)), MathF.Max(0, MathF.Max(z0 - z, z - z1))), k = U.Clamp((d - 11) / (OUT - 11), 0, 1); k = k * k * (3 - 2 * k); var q = house.Local(x, z); float to = (y - 0.12f) * 100; if (name == "port" && -q.Y > D + 1) { to = -700; k = U.Clamp((-q.Y - D - 60) / 60, 0, 1) * 1; if (MathF.Abs(q.X) > W + 4) k = MathF.Max(k, U.Clamp((MathF.Abs(q.X) - W - 4) / 50, 0, 1)); } else if (q.Y > 0 && k > 0) k = MathF.Max(k, U.Clamp((q.Y - 12) / 6, 0, 1)); // the road keeps its own height
            if (k < 1) w.H[j * w.NX + i] = (short)(to + (w.H[j * w.NX + i] - to) * k);
        }
        bool In(float x, float z) => x > x0 - 1.5f && x < x1 + 1.5f && z > z0 - 1.5f && z < z1 + 1.5f; bool Any(float[] l) { for (int i = 0; i + 1 < l.Length; i += 2) if (In(l[i], l[i + 1])) return true; return false; }
        for (int i = (int)MathF.Floor(x0 / 100) - 1; i <= x1 / 100 + 1; i++) for (int j = (int)MathF.Floor(z0 / 100) - 1; j <= z1 / 100 + 1; j++) if (w.squares.TryGetValue((i, j), out var q)) { foreach (var l in new[] { q.tree, q.wild, q.park, q.prop, q.pole }) l.RemoveAll(t => In(t[0], t[1])); q.house.RemoveAll(h => Any(h.p)); q.wall.RemoveAll(l => Any(l.l)); foreach (int c in new[] { Wide.FENCE, Wide.DOOR, Wide.BANK }) q.line[c].RemoveAll(Any); }
        foreach (var t in head.GetProperty("trees").EnumerateArray()) { var p = house.World(t[0].GetSingle(), t[1].GetSingle()); if (w.squares.TryGetValue(Wide.At(p.X, p.Y), out var q)) q.tree.Add(new[] { p.X, p.Y, t[2].GetSingle(), t[3].GetSingle() }); }
    }
    public bool Inside(float x, float z) { var q = house.Local(x, z); return MathF.Abs(q.X) < W + 2 && q.Y < 1 && -q.Y < D + 2; } // within the walls
    public Land.Pad pad;
    // --- Where things are
    float Past => name == "port" ? 23 : 16; // the ship lies past the quay
    public bool Has(float x, float z, float m = 0) { var q = house.Local(x, z); return MathF.Abs(q.X) < W + 3 + m && q.Y < 11.5f + m && -q.Y < D + Past + m; } public Vector2 Mid => house.World(0, -D / 2);
    public (float x, float z, float y, int lv, float yaw) Point(string n) { if (!pts.TryGetValue(n, out var p)) throw new Exception($"{name} has no {n}"); var q = house.World(p.x, p.z); return (q.X, q.Y, y + p.lv * L, p.lv, house.yaw + p.yaw); }
    public Hall In(float x, float z, int lv) { var q = house.Local(x, z); foreach (var h in halls) if (h.lv == lv && h.Has(q.X, q.Y)) return h; return null; }
    public int[] remap; public (int zone, string name) ZoneAt(float x, float z, int lv) { var (k, t) = Plain(x, z, lv); return (remap != null && t != "Outside" ? remap[k] : k, t); }
    (int zone, string name) Plain(float x, float z, int lv) { var h = In(x, z, lv); if (h != null) return (h.zone, h.name); if (lv > 0) return (2, "Upper floor"); var q = house.Local(x, z); if (MathF.Abs(q.X) > W || q.Y > 0 || -q.Y > D) return (0, "Outside"); (int, string) o = (0, title); foreach (var r in yards) if (q.X >= r.x0 && q.X <= r.x1 && q.Y >= r.z0 && q.Y <= r.z1) o = (r.zone, r.name); return o; }
    float? Ramp(float a, float b, float m = 0.03f) { foreach (var (x0, z0, x1, z1, w) in ramps) if (a > x0 - m && a < x1 + m && b > z0 - m && b < z1 + m) return U.Clamp(w switch { 0 => (z1 - b) / (z1 - z0), 1 => (b - z0) / (z1 - z0), 2 => (a - x0) / (x1 - x0), _ => (x1 - a) / (x1 - x0) }, 0, 1); return null; }
    public float? Height(float x, float z, int lv) { if (!Has(x, z)) return null; var q = house.Local(x, z); if (Ramp(q.X, q.Y) is float t) return y + L * t; foreach (var h in halls) if (h.lv == lv && h.Has(q.X, q.Y)) return y + L * lv + 0.01f; return null; }
    public int Level(float x, float z, float h) { if (h < y + L * 0.5f || h > y + L * 2.5f) return 0; var q = house.Local(x, z); if (Ramp(q.X, q.Y, 0.3f) != null) return 1; foreach (var r in halls) if (r.lv == 1 && x == x && q.X > r.x0 - 0.3f && q.X < r.x1 + 0.3f && q.Y > r.z0 - 0.3f && q.Y < r.z1 + 0.3f) return 1; return 0; }
    // --- Coming and going
    public void Enter(Land land)
    {
        roads ??= new Roads(land, this); if (extras != null) return; extras = new Node3D(); house.node.AddChild(extras); Hang(); var wood = new StandardMaterial3D { AlbedoColor = new("#5a3722"), Roughness = 0.6f }; var brass = new StandardMaterial3D { AlbedoColor = new("#c9a24a"), Metallic = 0.8f, Roughness = 0.35f };
        foreach (var l in locks) { l.seg ??= land.walls.Add(l.a.X, l.a.Y, l.b.X, l.b.Y, 0.05f, 3, l.lv); var a = house.Local(l.a.X, l.a.Y); var b = house.Local(l.b.X, l.b.Y); float w = a.DistanceTo(b); l.leaf = new Node3D { Position = new(a.X, l.lv * L, a.Y), Rotation = new(0, MathF.Atan2(-(b.Y - a.Y), b.X - a.X), 0) }; l.leaf.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new(w, l.h, 0.07f) }, Position = new(w / 2, l.h / 2, 0), MaterialOverride = wood }); foreach (int s in new[] { -1, 1 }) l.leaf.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new(0.05f, 0.2f, 0.05f) }, Position = new(w - 0.14f, 1.05f, s * 0.06f), MaterialOverride = brass }); extras.AddChild(l.leaf); }
        foreach (var c in cams) { var n = new Node3D { Position = new(house.Local(c.x, c.z).X, c.y - y, house.Local(c.x, c.z).Y) }; n.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new(0.14f, 0.13f, 0.32f) }, MaterialOverride = new StandardMaterial3D { AlbedoColor = new("#e6e8ea"), Roughness = 0.5f } }); n.AddChild(new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.03f, Height = 0.06f, RadialSegments = 8, Rings = 4 }, Position = new(0.05f, 0.03f, 0.17f), MaterialOverride = new StandardMaterial3D { AlbedoColor = new("#ff2a1c"), EmissionEnabled = true, Emission = new("#ff2a1c"), EmissionEnergyMultiplier = 3 } }); extras.AddChild(n); c.node = n; }
    }
    public Node3D lamp; public static Node3D Chandelier()
    {
        var o = new Node3D(); var brass = new StandardMaterial3D { AlbedoColor = new("#d8a64a"), Metallic = 0.7f, Roughness = 0.3f, EmissionEnabled = true, Emission = new("#8a5a1c"), EmissionEnergyMultiplier = 0.35f }; var glow = new StandardMaterial3D { AlbedoColor = Colors.White, EmissionEnabled = true, Emission = new("#ffdf9a"), EmissionEnergyMultiplier = 3.2f }; var drop = new StandardMaterial3D { AlbedoColor = new(1, 1, 1, 0.5f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, Metallic = 0.3f, Roughness = 0.05f, EmissionEnabled = true, Emission = new("#c9b68a"), EmissionEnergyMultiplier = 0.6f }; void Part(Mesh m, Vector3 at, Material k) => o.AddChild(new MeshInstance3D { Mesh = m, Position = at, MaterialOverride = k, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        var st = new SurfaceTool(); void Many_(Mesh m, IEnumerable<Vector3> at, Material k) { st.Begin(Mesh.PrimitiveType.Triangles); foreach (var p in at) st.AppendFrom(m, 0, new Transform3D(Basis.Identity, p)); Part(st.Commit(), Vector3.Zero, k); } IEnumerable<Vector3> Round(int n, float r, float h) => Enumerable.Range(0, n).Select(i => new Vector3(MathF.Sin(i * MathF.Tau / n) * r, h, MathF.Cos(i * MathF.Tau / n) * r));
        Part(new TorusMesh { InnerRadius = 1.1f, OuterRadius = 1.18f, Rings = 36, RingSegments = 8 }, new(0, 0.3f, 0), brass); Part(new TorusMesh { InnerRadius = 0.66f, OuterRadius = 0.73f, Rings = 28, RingSegments = 8 }, new(0, 0.85f, 0), brass); Part(new CylinderMesh { TopRadius = 0.04f, BottomRadius = 0.16f, Height = 1.5f, RadialSegments = 12 }, new(0, 0.9f, 0), brass); Part(new SphereMesh { Radius = 0.2f, Height = 0.34f, RadialSegments = 14, Rings = 7 }, new(0, 0.12f, 0), brass); for (int i = 0; i < 4; i++) { float a = i * MathF.PI / 4; o.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new(2.24f, 0.03f, 0.03f) }, Position = new(0, 0.3f, 0), Rotation = new(0, a, 0), MaterialOverride = brass }); }
        var cup = new CylinderMesh { TopRadius = 0.03f, BottomRadius = 0.03f, Height = 0.16f, RadialSegments = 6, Rings = 1 }; var flame = new SphereMesh { Radius = 0.045f, Height = 0.12f, RadialSegments = 8, Rings = 4 }; Many_(cup, Round(12, 1.14f, 0.42f).Concat(Round(8, 0.7f, 0.97f)), brass); Many_(flame, Round(12, 1.14f, 0.56f).Concat(Round(8, 0.7f, 1.11f)), glow); Many_(new SphereMesh { Radius = 0.035f, Height = 0.12f, RadialSegments = 6, Rings = 3 }, Round(30, 1.14f, 0.18f).Concat(Round(20, 0.7f, 0.74f)).Concat(Round(20, 1.14f, 0.06f)), drop); return o;
    }
    public void Leave() { extras = null; lamp = null; foreach (var l in locks) { l.leaf = null; } foreach (var c in cams) c.node = null; }
    void Hang() { if (name != "palace" || extras == null || lamp != null) return; lamp = Chandelier(); var p = pts["under.chandelier"]; lamp.Position = new(p.x, 6.2f, p.z); extras.AddChild(lamp); lamp.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.02f, BottomRadius = 0.02f, Height = 1 }, Position = new(0, 2.05f, 0) }); }
    public void Reset() { Hang(); foreach (var l in locks) { l.open = false; if (l.seg != null) l.seg.open = false; l.swing = 0; } foreach (var c in cams) c.off = false; }
    // Locked doors let their own people through, and anyone quick enough behind them
    public void Doors(float dt, Foot foot, List<Walkers.Person> people)
    {
        foreach (var l in locks) { float x = (l.a.X + l.b.X) / 2, z = (l.a.Y + l.b.Y) / 2; l.near = false; if (l.open && foot.active && foot.lv == l.lv && U.Hyp(foot.x - x, foot.z - z) < 1.9f) l.near = true; if (!l.near) foreach (var w in people) if (w.lv == l.lv && w.rag == null && !w.animal && U.Hyp(w.x - x, w.z - z) < 1.6f && (w.vf > 0.2f || w.clip is "walk" or "run")) { l.near = true; break; } l.swing += ((l.near ? 1.7f : 0) - l.swing) * U.Damp(l.near ? 7 : 3, dt); if (l.swing < 0.004f) l.swing = 0; if (l.seg != null) l.seg.open = l.open || l.near || l.swing > 0.7f; if (l.leaf != null) { var a = house.Local(l.a.X, l.a.Y); var b = house.Local(l.b.X, l.b.Y); l.leaf.Rotation = new(0, MathF.Atan2(-(b.Y - a.Y), b.X - a.X) + l.swing, 0); } }
        foreach (var c in cams) { if (!c.off) c.sweep += dt; if (c.node != null) c.node.Rotation = new(0.35f, c.yaw - house.yaw + (c.off ? 0 : 0.7f * MathF.Sin(c.sweep * 0.5f)), 0); }
    }
    public static float Look(Cam c) => c.yaw + 0.7f * MathF.Sin(c.sweep * 0.5f);
    // --- The way from anywhere here to anywhere here, over both storeys
    public sealed class Roads
    {
        const float G = 0.5f; readonly Site s; readonly Land land; readonly int nx, nz, n; readonly bool[] open; readonly byte[] lift; readonly HashSet<int> cut = new(); /* neighbours with a railing between them */ readonly float bx, bz; sealed class Field { public int goal; public ushort[] d; public long used; } readonly List<Field> fields = new(); long clock; readonly int[] queue;
        public Roads(Land l, Site site)
        {
            land = l; s = site; bx = s.W + 3; bz = 11.5f; nx = (int)(bx * 2 / G) + 1; nz = (int)((s.D + s.Past - 2 + bz) / G) + 1; n = nx * nz; open = new bool[n * 2]; lift = new byte[n]; queue = new int[n * 2]; int was = land.walls.Floor; foreach (var k in s.locks) if (k.seg != null) k.seg.open = true;
            for (int lv = 0; lv < 2; lv++) { land.walls.Floor = lv; for (int i = 0; i < n; i++) { var q = Loc(i); var h = s.Ramp(q.X, q.Y, -0.02f); if (h is float t) { if (lv == 0) lift[i] = (byte)(t is > 0.4f and < 0.6f ? 2 : 1); if (lv == 0 ? t > 0.6f : t < 0.4f) continue; } else if (lv == 1 && !s.halls.Any(r => r.lv == 1 && r.Has(q.X, q.Y))) continue; else if (lv == 0 && -q.Y > s.D && s.name == "port") continue; var p = s.house.World(q.X, q.Y); open[i + lv * n] = !land.walls.Blocked(p.X + 0.004f, p.Y + 0.003f, h != null ? 0.2f : 0.27f, 0.4f); } for (int i = 0; i < n; i++) foreach (int k in new[] { 1, nx }) { int j = i + k; if (j >= n || k == 1 && i % nx == nx - 1 || !open[i + lv * n] || !open[j + lv * n] || s.Ramp_(At(i).X, At(i).Y) == s.Ramp_(At(j).X, At(j).Y)) continue; var a = At(i); var b = At(j); if (land.walls.Clear(a.X, a.Y, b.X, b.Y, 0.4f) < 1) cut.Add((i + lv * n) * 2 + (k == 1 ? 0 : 1)); } } land.walls.Floor = was; foreach (var k in s.locks) if (k.seg != null) k.seg.open = k.open;
        }
        Vector2 Loc(int i) => new(-bx + i % nx * G, bz - i / nx * G); Vector2 At(int i) { var q = Loc(i % n); return s.house.World(q.X, q.Y); } int Cell(float x, float z) { var q = s.house.Local(x, z); return Math.Clamp((int)MathF.Round((q.X + bx) / G), 0, nx - 1) + Math.Clamp((int)MathF.Round((bz - q.Y) / G), 0, nz - 1) * nx; }
        int Free(float x, float z, int lv) { int c = Cell(x, z), o = lv * n; land.walls.Floor = lv; int spare = open[c + o] ? c + o : -1; bool See(int k) { var m = At(k); return land.walls.Clear(x, z, m.X, m.Y, 0.4f) >= 0.99f; } if (spare >= 0 && See(spare)) return spare; int cx = c % nx, cz = c / nx; for (int r = 1; r < 7; r++) { int best = -1, bd = 999; for (int a = -r; a <= r; a++) for (int b = -r; b <= r; b++) { if (Math.Max(Math.Abs(a), Math.Abs(b)) != r) continue; int u = cx + a, v = cz + b; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; int k = u + v * nx + o; if (!open[k]) continue; int d = a * a + b * b; if (d >= bd) continue; if (!See(k)) { if (spare < 0) spare = k; continue; } bd = d; best = k; } if (best >= 0) return best; } return spare; }
        bool Cut(int a, int b) => cut.Count > 0 && cut.Contains(Math.Min(a, b) * 2 + (Math.Abs(a - b) == 1 ? 0 : 1));
        Field To(int goal)
        {
            clock++; foreach (var q in fields) if (q.goal == goal) { q.used = clock; return q; } Field f; if (fields.Count < 48) fields.Add(f = new Field { d = new ushort[n * 2] }); else { f = fields[0]; foreach (var q in fields) if (q.used < f.used) f = q; } f.goal = goal; f.used = clock; var d = f.d; Array.Fill(d, ushort.MaxValue); d[goal] = 0; int a = 0, b = 0; queue[b++] = goal;
            while (a < b) { int c = queue[a++], i = c % n, x = i % nx, z = i / nx, o = c - i; ushort v = (ushort)(d[c] + 1); void Try(int k) { if (open[k] && d[k] > v && !Cut(c, k)) { d[k] = v; queue[b++] = k; } } if (x + 1 < nx) Try(c + 1); if (x > 0) Try(c - 1); if (z + 1 < nz) Try(c + nx); if (z > 0) Try(c - nx); if (lift[i] == 2) Try(o == 0 ? c + n : c - n); } return f;
        }
        bool Straight(float ax, float az, float bx_, float bz_) { float d = MathF.Max(1e-4f, U.Hyp(bx_ - ax, bz_ - az)), sx = (bz_ - az) / d * 0.27f, sz = -(bx_ - ax) / d * 0.27f; return land.walls.Clear(ax + sx, az + sz, bx_ + sx, bz_ + sz, 0.4f) >= 0.99f && land.walls.Clear(ax - sx, az - sz, bx_ - sx, bz_ - sz, 0.4f) >= 0.99f && !land.walls.Round(ax, az, bx_, bz_, 0.26f, 0.4f); }
        // How far it is to walk, or -1
        public float Far(float x, float z, int lv, float tx, float tz, int tl) { int was = land.walls.Floor; int a = Free(x, z, lv), g = Free(tx, tz, tl); land.walls.Floor = was; if (a < 0 || g < 0) return -1; var f = To(g); return f.d[a] == ushort.MaxValue ? -1 : f.d[a] * G; }
        public Vector2 Next(float x, float z, int lv, float tx, float tz, int tl)
        {
            int was = land.walls.Floor; land.walls.Floor = lv; foreach (var k in s.locks) if (k.seg != null) k.seg.open = true;
            try
            {
                if (lv == tl && Straight(x, z, tx, tz) && s.Ramp_(x, z) == s.Ramp_(tx, tz)) return new(tx, tz); int a = Free(x, z, lv), g = Free(tx, tz, tl); land.walls.Floor = lv; if (a < 0 || g < 0) return new(tx, tz); var f = To(g); if (f.d[a] == ushort.MaxValue) return new(tx, tz); var best = At(a); int c = a;
                for (int i = 0; i < 22 && f.d[c] > 0; i++)
                {
                    int q = c % n, o = c - q, cx = q % nx, cz = q / nx, m = c, low = f.d[c] * 10; for (int u = -1; u <= 1; u++) for (int v = -1; v <= 1; v++) { int p = cx + u, r = cz + v; if (u == 0 && v == 0 || p < 0 || r < 0 || p >= nx || r >= nz) continue; int k = p + r * nx + o; if (!open[k] || u != 0 && v != 0 && (!open[cx + u + cz * nx + o] || !open[cx + (cz + v) * nx + o])) continue; if (u == 0 || v == 0 ? Cut(c, k) : Cut(c, c + u) || Cut(c, c + v * nx) || Cut(c + u, k) || Cut(c + v * nx, k)) continue; int w = f.d[k] * 10 + (u != 0 && v != 0 ? 0 : 1); if (f.d[k] < f.d[c] && w < low) { low = w; m = k; } }
                    if (m == c && lift[q] == 2) { int k = o == 0 ? c + n : c - n; if (open[k] && f.d[k] < f.d[c]) { c = k; continue; } } if (m == c) break; c = m; var t = At(c); if (c >= n != lv > 0) { best = t; if (i > 3) break; continue; } if (i > 0 && !Straight(x, z, t.X, t.Y)) break; best = t;
                }
                return best;
            }
            finally { land.walls.Floor = was; foreach (var k in s.locks) if (k.seg != null) k.seg.open = k.open || k.near || k.swing > 0.7f; }
        }
        public bool Open(float x, float z, int lv) => open[Cell(x, z) + lv * n]; public int Count => open.Count(o => o);
    }
    int Ramp_(float x, float z) { var q = house.Local(x, z); for (int i = 0; i < ramps.Count; i++) { var r = ramps[i]; if (q.X > r.x0 - 0.1f && q.X < r.x1 + 0.1f && q.Y > r.z0 - 0.1f && q.Y < r.z1 + 0.1f) return i; } return -1; }
}

// Which of them is near, and asking the right one about floors and ways
public sealed class Sites
{
    public readonly List<Site> all; readonly Land land; readonly Rooms rooms; public Site here; public Action<Site> onEnter; public bool idle;
    public Sites(Land l, Rooms r) { land = l; rooms = r; all = l.sites; var was = l.inside; l.inside = (x, z) => { if (here != null) { var h = here.Height(x, z, land.walls.Floor); if (h != null) return h; } return was(x, z); }; }
    public int Level(float x, float z, float y) => here != null && here.Has(x, z) ? here.Level(x, z, y) : rooms.Level(x, z, y);
    public Site Find(string n) => all.Find(s => s.name == n);
    public Site Close(float x, float z, float m = 0) { foreach (var s in all) if (s.Has(x, z, m)) return s; return null; }
    public Vector2? Way(Walkers.Person w, float x, float z, int lv)
    {
        var s = here; if (s == null || !s.Ready || s.roads == null || !s.Has(w.x, w.z)) return rooms.Way(w, x, z, lv); if (!s.Has(x, z)) { var g = s.house.World(0, 8); if (U.Hyp(g.X - w.x, g.Y - w.z) < 4 || s.house.Local(w.x, w.z).Y > 4) return rooms.Way(w, x, z, lv); (x, z, lv) = (g.X, g.Y, 0); } return s.roads.Next(w.x, w.z, w.lv, x, z, lv);
    }
    public void Force(Site s) { rooms.Force(s.yard); rooms.Force(s.house); s.Enter(land); if (here != s) { here = s; onEnter?.Invoke(s); } }
    public void Update(float dt, float x, float z, Foot foot, List<Walkers.Person> people)
    {
        Site best = null; float bd = 400; foreach (var s in all) { var m = s.Mid; float d = U.Hyp(m.X - x, m.Y - z) - (s == here ? 40 : 0); if (d < bd) { bd = d; best = s; } }
        foreach (var s in all) if (s != best && (s.house.ready || s.yard.ready)) { s.Leave(); rooms.Drop(s.house); rooms.Drop(s.yard); if (here == s) here = null; }
        if (best == null) return; if (!best.Ready) { rooms.Want(best.yard); rooms.Want(best.house); return; } if (here != best) { here = best; best.Enter(land); onEnter?.Invoke(best); }
        var q = best.house.Local(x, z); if (best.house.inner != null) best.house.inner.Visible = U.Hyp(best.Mid.X - x, best.Mid.Y - z) < 175; best.Doors(dt, foot, people);
    }
}
