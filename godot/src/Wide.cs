using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json; using System.Threading.Tasks;
namespace Namma;

// The rest of the city, west of Indiranagar. Only its plan is stored (tools/godot/wide.py and country.py); the streets are built round the player as they move and taken away behind them.
public sealed partial class Wide
{
    public sealed class Square { public int i, j; public List<(float[][] r, int[] t)>[] flat = new List<(float[][], int[])>[6]; public List<float[]>[] line = new List<float[]>[6]; public List<(int c, float[] l)> wall = new(); public List<House> house = new(); public List<Leaf> gates = new(), hung = new(); public List<float[]> zebra = new(), hump = new(), tree = new(), park = new(), prop = new(), scar = new(), wild = new(), pole = new(); }
    public sealed class House { public float[] p; public int f, k, s; public int[] e, t; public Door[] r; }
    // A room behind a wall: which edge, how far along it from the left end, and the doorway
    public sealed class Door { public int edge; public float s, W, dx, hw; public string kind, look; public bool home; public int storeys; public Walls.Seg shut; public Leaf leaf; public Square at; public float x, z, nx, nz; } public readonly List<Door> doors = new(); (string n, float W, float dx, float hw, int f, string look)[] rooms;
    public Door[] Rooms(Square q, House b, int[] v) { var o = new Door[v.Length / 3]; for (int i = 0; i < o.Length; i++) { var k = rooms[v[i * 3 + 2]]; int e = v[i * 3], n = b.p.Length / 2, j = (e + 1) % n; float s = v[i * 3 + 1] / 100f, ax = b.p[e * 2], az = b.p[e * 2 + 1], cx = b.p[j * 2], cz = b.p[j * 2 + 1], L = U.Hyp(ax - cx, az - cz); o[i] = new Door { edge = e, s = s, kind = k.n, look = k.look, W = k.W, dx = k.dx, hw = k.hw, storeys = k.f, home = b.k == 0, at = q, x = cx + (ax - cx) * s / L, z = cz + (az - cz) * s / L, nx = (cz - az) / L, nz = -(cx - ax) / L }; } return o; }
    public const int ASPHALT = 0, FOOT = 1, PLOT = 2, GREEN = 3, WATER = 4, MEDIAN = 5, KERBS = 0, BANK = 1, DASH = 2, SOLID = 3, FENCE = 4, DOOR = 5; public const float T = 100;
    static readonly string[] KINDS = { "car", "sedan", "suv", "auto", "bike", "moto" }; public static readonly string[] PROPS = { "cart", "stall", "board", "box", "bin", "bollard", "pot", "rubbish" };
    public readonly Pack p = new("wide"); public JsonElement Head => p.Head; public readonly Dictionary<(int, int), Square> squares = new(); public readonly List<float[]> runs = new(); public readonly short[] H, D; public readonly byte[] K; public readonly int NX, NZ;
    public readonly List<Tower> towers;
    public Wide()
    {
        var h = p.Head; NX = h.GetProperty("NX").GetInt32(); NZ = h.GetProperty("NZ").GetInt32(); H = p.Get<short>(h.GetProperty("H").GetInt32(), NX * NZ).ToArray(); D = p.Get<short>(h.GetProperty("D").GetInt32(), NX * NZ).ToArray(); K = p.Get<byte>(h.GetProperty("K").GetInt32(), NX * NZ * 3).ToArray();
        rooms = h.GetProperty("rooms").EnumerateArray().Select(r => (r[0].GetString(), r[1].GetInt32() / 100f, r[4].GetInt32() / 100f, r[5].GetInt32() / 100f, r[3].GetInt32(), r[6].GetString())).ToArray(); var t = h.GetProperty("tiles"); int n = t[1].GetInt32(); var tab = p.Get<int>(t[0].GetInt32(), n * 4).ToArray(); var st = h.GetProperty("stream"); var s = p.Get<short>(st[0].GetInt32(), st[1].GetInt32()).ToArray(); var all = new Square[n]; Parallel.For(0, n, q => all[q] = Read(s, tab[q * 4], tab[q * 4 + 1], tab[q * 4 + 2])); foreach (var q in all) squares[(q.i, q.j)] = q; towers = Tower.Load(); foreach (var w in towers) if (w.house >= 0 && squares.TryGetValue((w.i, w.j), out var sq) && w.house < sq.house.Count) sq.house[w.house].f = w.foot;
        foreach (var r in h.GetProperty("poles").EnumerateArray()) { var f = Land.Nums(r); runs.Add(f); for (int i = 0; i + 2 < f.Length; i += 3) if (squares.TryGetValue(At(f[i], f[i + 1]), out var q)) q.pole.Add(i == 0 ? new[] { f[0], f[1], f[2] } : new[] { f[i], f[i + 1], f[i + 2], f[i - 3], f[i - 2], f[i - 1] }); }
    }
    public static (int, int) At(float x, float z) => ((int)MathF.Floor(x / T), (int)MathF.Floor(z / T));
    Square Read(short[] s, int i, int j, int at)
    {
        var q = new Square { i = i, j = j }; float ox = i * T, oz = j * T; int N() => s[at++]; float[] XY(int n) { var o = new float[n * 2]; for (int k = 0; k < n; k++) { o[k * 2] = ox + s[at++] / 100f; o[k * 2 + 1] = oz + s[at++] / 100f; } return o; } int[] I(int n) { var o = new int[n]; for (int k = 0; k < n; k++) o[k] = s[at++]; return o; } float Yaw() => (s[at++] + 31416) / 1e4f;
        for (int c = 0; c < 6; c++) { q.flat[c] = new(); for (int n = N(); n > 0; n--) { var r = new float[N()][]; for (int k = 0; k < r.Length; k++) r[k] = XY(N()); q.flat[c].Add((r, I(N() * 3))); } }
        for (int c = 0; c < 6; c++) { q.line[c] = new(); for (int n = N(); n > 0; n--) q.line[c].Add(XY(N())); }
        for (int n = N(); n > 0; n--) { int c = N(); q.wall.Add((c, XY(N()))); }
        for (int n = N(); n > 0; n--) { int m = N(); var b = new House { f = N(), k = N() }; b.s = N() | N() << 10; b.p = XY(m); b.e = I(m); b.t = I(N() * 3); b.r = Rooms(q, b, I(N() * 3)); q.house.Add(b); }
        foreach (var l in new[] { q.zebra, q.hump }) for (int n = N(); n > 0; n--) { var a = XY(1); l.Add(new[] { a[0], a[1], Yaw(), N() / 100f }); }
        for (int n = N(); n > 0; n--) { var a = XY(1); q.tree.Add(new[] { a[0], a[1], N() / 100f, N() }); }
        for (int n = N(); n > 0; n--) { var a = XY(1); q.park.Add(new[] { a[0], a[1], Yaw(), N() }); } for (int n = N(); n > 0; n--) { var a = XY(1); q.prop.Add(new[] { a[0], a[1], Yaw(), N() }); } for (int n = N(); n > 0; n--) { var a = XY(1); q.scar.Add(new[] { a[0], a[1], Yaw(), N() }); }
        for (int n = N(); n > 0; n--) { var a = XY(1); q.wild.Add(new[] { a[0], a[1], N() / 100f, N(), N() / 100f, Yaw() }); } return q;
    }
    public IEnumerable<float[]> Walks() { var h = p.Head; var n = h.GetProperty("walkpts"); var v = p.Get<int>(n[0].GetInt32(), n[1].GetInt32()).ToArray(); int at = 0; foreach (var w in h.GetProperty("walks").EnumerateArray()) { int m = w[1].GetInt32(); var o = new float[m * 2 + 1]; o[0] = w[0].GetSingle(); for (int i = 0; i < m * 2; i++) o[i + 1] = v[at++]; yield return o; } }
    public IEnumerable<Land.Parked> Parked() { foreach (var q in squares.Values) foreach (var v in q.park) { string k = KINDS[(int)v[3] / 8]; yield return new(k, v[0], v[1], v[2], Fleet.PAINTS[k][(int)v[3] % 8 % Fleet.PAINTS[k].Length]); } }
    // A house stops people everywhere but at its doorways, which open once the room is there
    void House_(Walls w, Square q, House b)
    {
        int n = b.p.Length / 2; float h = b.f * 3.2f; for (int i = 0; i < n; i++)
        {
            int j = (i + 1) % n; float ax = b.p[i * 2], az = b.p[i * 2 + 1], cx = b.p[j * 2], cz = b.p[j * 2 + 1], L = U.Hyp(ax - cx, az - cz), from = 0; Vector2 P(float m) => L < 1e-4f ? new(ax, az) : new(cx + (ax - cx) * m / L, cz + (az - cz) * m / L); Walls.Seg S(float m0, float m1) { var s = P(m0); var e = P(m1); return w.Add(s.X, s.Y, e.X, e.Y, 0, h); }
            foreach (var d in b.r) if (d.edge == i) { float m0 = d.s + d.dx - d.hw, m1 = d.s + d.dx + d.hw; S(from, m0); d.shut = S(m0, m1); from = m1; doors.Add(d); if (d.home) { var g = P(m0); q.hung.Add(d.leaf = new Leaf { kind = "door", x = g.X, z = g.Y, y = 0.17f, yaw = MathF.Atan2(d.nx, d.nz), w = d.hw * 2, h = 2.43f, shut = d.shut }); } } S(from, L);
        }
    }
    public static (float w, float yaw) Wing(float[] l) => (U.Hyp(l[^2] - l[0], l[^1] - l[1]) / 2, MathF.Atan2(-(l[^1] - l[1]), l[^2] - l[0]));
    // Both wings of a garden gate swing away from whoever comes
    static void Gate(Walls w, Square q, float[] l) { var (g, yaw) = Wing(l); if (g < 0.1f) return; float mx = (l[0] + l[^2]) / 2, mz = (l[1] + l[^1]) / 2; q.gates.Add(new Leaf { kind = "gate", x = l[0], z = l[1], y = KERB, yaw = yaw, w = g, h = 1.7f, side = 1, shut = w.Add(l[0], l[1], mx, mz, 0, 1.7f) }); q.gates.Add(new Leaf { kind = "gate", x = l[^2], z = l[^1], y = KERB, yaw = yaw + MathF.PI, w = g, h = 1.7f, side = 1, shut = w.Add(mx, mz, l[^2], l[^1], 0, 1.7f) }); }
    // Everything that cannot be walked or driven through
    public void Solid(Walls w)
    {
        void Line(float[] l, float h, bool shut = false) { for (int i = 0; i + 3 < l.Length; i += 2) w.Add(l[i], l[i + 1], l[i + 2], l[i + 3], 0, h); if (shut) w.Add(l[^2], l[^1], l[0], l[1], 0, h); }
        foreach (var q in squares.Values)
        {
            foreach (var b in q.house) House_(w, q, b); foreach (var (_, l) in q.wall) Line(l, 1.6f); foreach (var l in q.line[FENCE]) Line(l, 1.3f); foreach (var l in q.line[DOOR]) Gate(w, q, l); foreach (var l in q.line[BANK]) Line(l, 1.3f); foreach (var (r, _) in q.flat[MEDIAN]) foreach (var l in r) Line(l, 0.36f, true);
            foreach (var t in q.tree) w.Add(t[0], t[1], t[0], t[1], 0.24f * t[2]); foreach (var t in q.pole) w.Add(t[0], t[1], t[0], t[1], 0.14f); foreach (var t in q.prop) w.Add(t[0], t[1], t[0], t[1], new[] { 0.9f, 0.85f, 0.35f, 0.4f, 0.3f, 0.12f, 0.25f, 0.4f }[(int)t[3]] * 0.8f, 1); foreach (var t in q.wild) { int k = (int)t[3]; if (k is 0 or 1 or 2 or 4 or 5) w.Add(t[0], t[1], t[0], t[1], 0.24f * (k > 3 ? 1 : t[4])); else if (k == 6 && t[4] > 0.8f) w.Add(t[0], t[1], t[0], t[1], 0.7f * t[4], t[4] * 0.8f); }
        }
    }
}

// Triangles in the making. Corners go round to the left as seen from the front, as in the browser game.
public sealed class Maker
{
    public readonly List<Vector3> v = new(), n = new(); public readonly List<Vector2> u = new(); public readonly List<Color> c = new(); public readonly List<int> i = new(); readonly bool paint, map; public Maker(bool map, bool paint) { this.map = map; this.paint = paint; }
    public void Quad(Vector3 a, Vector3 b, Vector3 c_, Vector3 d, Vector3 m, float u0 = 0, float v0 = 0, float u1 = 1, float v1 = 1, Color col = default) { int k = v.Count; v.Add(a); v.Add(b); v.Add(c_); v.Add(d); for (int q = 0; q < 4; q++) { n.Add(m); if (paint) c.Add(col); } if (map) { u.Add(new(u0, v0)); u.Add(new(u1, v0)); u.Add(new(u1, v1)); u.Add(new(u0, v1)); } i.Add(k); i.Add(k + 2); i.Add(k + 1); i.Add(k); i.Add(k + 3); i.Add(k + 2); }
    public void Flat((float[][] r, int[] t) g, float y, float size, Color col = default) { int k = v.Count; foreach (var r in g.r) for (int q = 0; q < r.Length; q += 2) { v.Add(new(r[q], y, r[q + 1])); n.Add(Vector3.Up); if (map) u.Add(new(r[q] / size, -r[q + 1] / size)); if (paint) c.Add(col); } foreach (int q in g.t) i.Add(k + q); }
    // A low wall that follows a line: both sides and the top
    public void Ribbon(float[] l, float half, float y0, float y1, float len, Color col = default, bool top = true, bool closed = false)
    {
        int m = l.Length / 2, e = closed ? m + 1 : m; Vector2 P(int q) => new(l[q % m * 2], l[q % m * 2 + 1]); Vector2 Off(int q) { var d = P(Math.Min(e - 1, q + 1)) - P(Math.Max(0, q - 1)); float L = d.Length(); if (L < 1e-5f) L = 1; return new(d.Y / L * half, -d.X / L * half); } float at = 0, h = (y1 - y0) / len;
        for (int q = 0; q + 1 < e; q++) { Vector2 a = P(q), b = P(q + 1), o = Off(q), w = Off(q + 1); float L = a.DistanceTo(b); if (L < 0.01f) continue; float to = at + L / len; var nn = new Vector3((b.Y - a.Y) / L, 0, -(b.X - a.X) / L); Vector3 V(Vector2 s, Vector2 f, float sg, float y) => new(s.X + f.X * sg, y, s.Y + f.Y * sg);
            Quad(V(b, w, 1, y0), V(a, o, 1, y0), V(a, o, 1, y1), V(b, w, 1, y1), nn, to, 0, at, h, col); Quad(V(a, o, -1, y0), V(b, w, -1, y0), V(b, w, -1, y1), V(a, o, -1, y1), -nn, at, 0, to, h, col); if (top) Quad(V(b, w, 1, y1), V(a, o, 1, y1), V(a, o, -1, y1), V(b, w, -1, y1), Vector3.Up, to, 0, at, 0.1f, col); at = to; }
    }
    public void Box(float x0, float y0, float z0, float x1, float y1, float z1, Color col)
    {
        Quad(new(x0, y0, z1), new(x1, y0, z1), new(x1, y1, z1), new(x0, y1, z1), Vector3.Back, col: col); Quad(new(x1, y0, z0), new(x0, y0, z0), new(x0, y1, z0), new(x1, y1, z0), Vector3.Forward, col: col); Quad(new(x1, y0, z1), new(x1, y0, z0), new(x1, y1, z0), new(x1, y1, z1), Vector3.Right, col: col); Quad(new(x0, y0, z0), new(x0, y0, z1), new(x0, y1, z1), new(x0, y1, z0), Vector3.Left, col: col); Quad(new(x0, y1, z1), new(x1, y1, z1), new(x1, y1, z0), new(x0, y1, z0), Vector3.Up, col: col);
    }
    public bool keep; public Godot.Collections.Array arrays; // kept for fronts that are changed later
    static readonly ulong SMALL = (ulong)Mesh.ArrayFormat.FlagCompressAttributes;
    // Checks without a screen use a stand-in for the graphics driver that only takes one thread at a time
    static readonly object gate = new(); static readonly bool blind = DisplayServer.GetName() == "headless"; public static T Alone<T>(Func<T> f) { if (!blind) return f(); lock (gate) return f(); }
    public ArrayMesh Mesh_(Material mat) => Alone(() => Commit(mat));
    ArrayMesh Commit(Material mat)
    {
        if (i.Count == 0) return null; var a = new Godot.Collections.Array(); a.Resize((int)Mesh.ArrayType.Max); a[(int)Mesh.ArrayType.Vertex] = v.ToArray(); a[(int)Mesh.ArrayType.Normal] = n.ToArray(); if (map) a[(int)Mesh.ArrayType.TexUV] = u.ToArray(); if (paint) a[(int)Mesh.ArrayType.Color] = c.ToArray(); a[(int)Mesh.ArrayType.Index] = i.ToArray();
        var tg = new float[v.Count * 4]; for (int k = 0; k < v.Count; k++) { var nn = n[k]; var t = MathF.Abs(nn.Y) > 0.9f ? Vector3.Right : Vector3.Up.Cross(nn).Normalized(); t = (t - nn * t.Dot(nn)).Normalized(); tg[k * 4] = t.X; tg[k * 4 + 1] = t.Y; tg[k * 4 + 2] = t.Z; tg[k * 4 + 3] = 1; } a[(int)Mesh.ArrayType.Tangent] = tg;
        var m = new ArrayMesh(); m.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a, null, null, (Mesh.ArrayFormat)SMALL); m.SurfaceSetMaterial(0, mat); if (keep) arrays = a; return m;
    }
}

// A list of places for one shape
public sealed class Spots
{
    public readonly List<float> b = new(); public Vector3 lo = Vector3.One * 1e9f, hi = Vector3.One * -1e9f; readonly bool extra; public Spots(bool extra = false) { this.extra = extra; } public int Count => b.Count / (extra ? 20 : 16);
    public void Raw(Vector3 x, Vector3 y, Vector3 z, Vector3 p, Color c, Vector3 more = default) { b.Add(x.X); b.Add(y.X); b.Add(z.X); b.Add(p.X); b.Add(x.Y); b.Add(y.Y); b.Add(z.Y); b.Add(p.Y); b.Add(x.Z); b.Add(y.Z); b.Add(z.Z); b.Add(p.Z); b.Add(c.R); b.Add(c.G); b.Add(c.B); b.Add(c.A); if (extra) { b.Add(more.X); b.Add(more.Y); b.Add(more.Z); b.Add(0); } }
    public void Put(float x, float y, float z, float yaw, float s, Color c, Vector3 more = default) { float a = MathF.Sin(yaw) * s, k = MathF.Cos(yaw) * s; Raw(new(k, 0, -a), new(0, s, 0), new(a, 0, k), new(x, y, z), c, more); }
    public MultiMeshInstance3D Node(Mesh m) { if (b.Count == 0) return null; var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = extra, Mesh = m, InstanceCount = Count }; mm.Buffer = b.ToArray(); return new MultiMeshInstance3D { Multimesh = mm }; }
}
