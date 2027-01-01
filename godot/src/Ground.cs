using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Walls and posts to bump into: line segments in a grid of squares.
public sealed class Walls
{
    public sealed class Seg { public float ax, az, bx, bz, r, height; public int lv; public bool open; internal int seen; }
    public IEnumerable<Seg> All() => grid.Values.SelectMany(l => l).Distinct(); const float CELL = 8; readonly Dictionary<long, List<Seg>> grid = new(); int stamp; public int Floor; public List<Seg> aboard; /* the walls of a train on the move: storey 52 */ readonly List<Seg> found = new(64);
    static long Key(int i, int j) => i * 100003L + j; static int C(float v) => (int)MathF.Floor(v / CELL);
    public Seg Add(float ax, float az, float bx, float bz, float r = 0, float h = 10, int lv = -1, bool open = false)
    {
        var s = new Seg { ax = ax, az = az, bx = bx, bz = bz, r = r, height = h, lv = lv, open = open };
        for (int i = C(MathF.Min(ax, bx) - r); i <= C(MathF.Max(ax, bx) + r); i++) for (int j = C(MathF.Min(az, bz) - r); j <= C(MathF.Max(az, bz) + r); j++) { if (!grid.TryGetValue(Key(i, j), out var l)) grid[Key(i, j)] = l = new(); l.Add(s); } return s;
    }
    public List<Seg> Near(float x0, float z0, float x1, float z1) { found.Clear(); if (Floor == 52) { if (aboard != null) foreach (var s in aboard) if (!s.open) found.Add(s); return found; } int st = ++stamp; for (int i = C(x0); i <= C(x1); i++) for (int j = C(z0); j <= C(z1); j++) if (grid.TryGetValue(Key(i, j), out var l)) foreach (var s in l) if (s.seen != st) { s.seen = st; if (!s.open && (s.lv < 0 && Floor < 50 || s.lv == Floor)) found.Add(s); } return found; }
    public readonly record struct Hit(float nx, float nz, float depth);
    readonly List<Hit> hits = new(16);
    // Every wall the circle overlaps. What is lower than min is left out: people can step over a divider
    public List<Hit> Circle(float x, float z, float r, float min = 0)
    {
        hits.Clear(); foreach (var s in Near(x - r, z - r, x + r, z + r)) { if (s.height < min) continue; float ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez, t = l2 > 0 ? Math.Clamp(((x - s.ax) * ex + (z - s.az) * ez) / l2, 0, 1) : 0, dx = x - (s.ax + ex * t), dz = z - (s.az + ez * t), d = MathF.Sqrt(dx * dx + dz * dz), depth = r + s.r - d; if (depth > 0 && d > 1e-6f) hits.Add(new(dx / d, dz / d, depth)); } return hits;
    }
    // Every wall a vehicle's own outline overlaps: which way out, how far, and where along the vehicle it touches. (ox, oz) is where the vehicle was before, so that it is always put back on the side it came from
    public readonly record struct Touch(float nx, float nz, float depth, float at); readonly List<Touch> touches = new(16);
    public List<Touch> Box(float x, float z, float yaw, float hw, float hl, float ox, float oz)
    {
        touches.Clear(); float s = MathF.Sin(yaw), c = MathF.Cos(yaw), ex = MathF.Abs(s) * hl + MathF.Abs(c) * hw, ez = MathF.Abs(c) * hl + MathF.Abs(s) * hw; foreach (var w in Near(x - ex, z - ez, x + ex, z + ez))
        {
            // the wall as the vehicle sees it: u to its side, f ahead
            float au = (w.ax - x) * c - (w.az - z) * s, af = (w.ax - x) * s + (w.az - z) * c, bu = (w.bx - x) * c - (w.bz - z) * s, bf = (w.bx - x) * s + (w.bz - z) * c, du = bu - au, df = bf - af, len = MathF.Sqrt(du * du + df * df), W = hw + w.r, F = hl + w.r;
            if (len < 0.02f) { if (MathF.Abs(au) >= W || MathF.Abs(af) >= F) continue; float qu = Math.Clamp(au, -hw, hw), qf = Math.Clamp(af, -hl, hl), gu = qu - au, gf = qf - af, g = MathF.Sqrt(gu * gu + gf * gf); if (g >= w.r && g > 1e-4f) continue; float d, nu, nf; if (g > 1e-4f) { d = w.r - g; nu = gu / g; nf = gf / g; } else if (W - MathF.Abs(au) < F - MathF.Abs(af)) { d = W - MathF.Abs(au); nu = au > 0 ? -1 : 1; nf = 0; } else { d = F - MathF.Abs(af); nu = 0; nf = af > 0 ? -1 : 1; } touches.Add(new(nu * c + nf * s, -nu * s + nf * c, d, qf)); continue; }
            float t0 = 0, t1 = 1; bool Cut(float p, float d, float m) { if (MathF.Abs(d) < 1e-7f) return MathF.Abs(p) < m; float a = (-m - p) / d, b = (m - p) / d; if (a > b) (a, b) = (b, a); t0 = MathF.Max(t0, a); t1 = MathF.Min(t1, b); return t0 < t1; } if (!Cut(au, du, W) || !Cut(af, df, F)) continue;
            float mu = -df / len, mf = du / len, side = (ox - w.ax) * (mu * c + mf * s) + (oz - w.az) * (-mu * s + mf * c); if (side < 0) { mu = -mu; mf = -mf; } float dn = MathF.Abs(mu) * hw + MathF.Abs(mf) * hl + w.r + (au * mu + af * mf); if (dn <= 0) continue;
            float u0 = au + du * t0, u1 = au + du * t1, f0 = af + df * t0, f1 = af + df * t1; if (u0 > u1) (u0, u1) = (u1, u0); if (f0 > f1) (f0, f1) = (f1, f0); float best = dn, bn = mu, bm = mf, at = MathF.Abs(mf) < 0.06f ? (f0 + f1) / 2 : mf > 0 ? -hl : hl;
            if (dn > 0.5f && (t0 > 0 || t1 < 1)) { void Try(float d, float nu, float nf, float f) { if (d < best) { best = d; bn = nu; bm = nf; at = f; } } Try(u1 + hw, 1, 0, (f0 + f1) / 2); Try(hw - u0, -1, 0, (f0 + f1) / 2); Try(f1 + hl, 0, 1, -hl); Try(hl - f0, 0, -1, hl); } // the end of a wall can be met head on
            touches.Add(new(bn * c + bm * s, -bn * s + bm * c, best, at));
        }
        return touches;
    }
    public bool Blocked(float x, float z, float r, float min = 0) => Circle(x, z, r, min).Count > 0;
    // Move a person from a to b in short steps, sliding along walls; the way taken can never cross one
    public (float x, float z) Walk(float ax, float az, float bx, float bz, float r, float min = 0.4f)
    {
        int n = Math.Clamp((int)MathF.Ceiling(MathF.Sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)) / (r * 0.5f)), 1, 40); float dx = (bx - ax) / n, dz = (bz - az) / n, x = ax, z = az;
        for (int i = 0; i < n; i++) { float px = x + dx, pz = z + dz; for (int k = 0; k < 3; k++) { bool hit = false; foreach (var h in Circle(px, pz, r, min)) if (h.depth >= 0.002f) { hit = true; px += h.nx * h.depth; pz += h.nz * h.depth; } if (!hit) break; } if ((px != x || pz != z) && Clear(x, z, px, pz, min) < 1) break; x = px; z = pz; } return (x, z);
    }
    // Is there anything round, a pillar or a tree, within r of the way?
    public bool Round(float ax, float az, float bx, float bz, float r, float min) { float ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez; foreach (var s in Near(MathF.Min(ax, bx) - r, MathF.Min(az, bz) - r, MathF.Max(ax, bx) + r, MathF.Max(az, bz) + r)) { if (s.r <= 0 || s.height < min) continue; float t = l2 > 0 ? Math.Clamp(((s.ax - ax) * ex + (s.az - az) * ez) / l2, 0, 1) : 0, dx = ax + ex * t - s.ax, dz = az + ez * t - s.az; if (dx * dx + dz * dz < (s.r + r) * (s.r + r)) return true; } return false; }
    // How much of the way from a to b is free of walls taller than min (0 to 1)
    public float Clear(float ax, float az, float bx, float bz, float min)
    {
        float best = 1, dx = bx - ax, dz = bz - az; foreach (var s in Near(MathF.Min(ax, bx), MathF.Min(az, bz), MathF.Max(ax, bx), MathF.Max(az, bz))) { if (s.r > 0 || s.height < min) continue; float ex = s.bx - s.ax, ez = s.bz - s.az, den = dx * ez - dz * ex; if (MathF.Abs(den) < 1e-9f) continue; float t = ((s.ax - ax) * ez - (s.az - az) * ex) / den, u = ((s.ax - ax) * dz - (s.az - az) * dx) / den; if (t >= 0 && t < best && u >= 0 && u <= 1) best = t; } return best;
    }
}

// How high the ground is anywhere: city streets with kerbs and speed breakers, and the country round them.
public sealed class Land
{
    public const float SEA = -2, KERB = 0.13f, CELL = 10, Z0 = -3200; public static float X0 = -7300; static int NX = 921; const int NZ = 531, OLD = 321; const float HUMP = 1.4f;
    sealed class Tile { public List<float[][]> asphalt = new(), median = new(); public List<float[]> hump = new(); }
    public sealed class Strip { public Vector2[] line; public float[] y; public float half; public bool road; }
    readonly struct On { public readonly Strip s; public readonly float d, e, h; public On(Strip s, float d, float e, float h) { this.s = s; this.d = d; this.e = e; this.h = h; } }
    public record Pad(string name, float x0, float z0, float x1, float z1, float y); public record struct Parked(string kind, float x, float z, float yaw, string color);
    readonly Dictionary<(int, int), Tile> tiles = new(); readonly float[] H, D; public readonly List<Strip> strips = new(); public readonly List<Pad> pads = new(); readonly Dictionary<(int, int), List<(int, int)>> cells = new(); public readonly Walls walls = new(); public readonly List<Parked> parked = new(); public readonly Vector3 spawn; public readonly JsonElement net; public readonly JsonElement map; public float Slick;
    public readonly List<Vector3> lamps = new(); public readonly List<Walls.Seg> segs = new(); public Func<float, float, float?> inside;
    public readonly List<Site> sites = new(); public readonly Wide wide; public readonly Metro metro; readonly float x0; readonly int nx;
    // With wide off, the land is as it was before the city grew: only the build machine asks for that
    public Land(bool all = true)
    {
        var p = new Pack("ground"); var h = p.Head; net = h; if (!all) { x0 = -1300; nx = OLD; H = p.Get<float>(h.GetProperty("H").GetInt32(), OLD * NZ).ToArray(); D = p.Get<float>(h.GetProperty("D").GetInt32(), OLD * NZ).ToArray(); return; }
        wide = new Wide(); metro = new Metro(wide); metro.Clear(wide); x0 = X0; nx = NX; H = wide.H.Select(v => v / 100f).ToArray(); D = wide.D.Select(v => v / 100f).ToArray(); var was = p.Get<float>(h.GetProperty("D").GetInt32(), OLD * NZ).ToArray(); float Was(float x, float z) => was[Math.Clamp((int)((z - Z0) / CELL), 0, NZ - 1) * OLD + Math.Clamp((int)((x + 1300) / CELL), 0, OLD - 1)];
        { var s = h.GetProperty("seg"); int n = s[1].GetInt32(); var f = p.Get<float>(s[0].GetInt32(), n * 8); for (int i = 0; i < n; i++) { int o = i * 8; if (f[o + 5] == 60 || f[o] < -290 && f[o + 4] > 0 && Was(f[o], f[o + 1]) > 47 && Town(f[o], f[o + 1]) < 48 || f[o + 4] > 0.17f && f[o + 4] < 0.5f && f[o + 1] < -860 && metro.Dist(f[o], f[o + 1]) < 7 || f[o + 4] > 0.1f && f[o + 4] < 0.5f && f[o + 5] > 2 && metro.InHall(f[o], f[o + 1])) { segs.Add(new Walls.Seg()); continue; } /* the old edge of the world, and trees where there are streets now */ segs.Add(walls.Add(f[o], f[o + 1], f[o + 2], f[o + 3], f[o + 4], f[o + 5], (int)f[o + 6], f[o + 7] > 0)); } }
        { float a = X0 + 70, b = 1830, c = -3130, d = 1700; walls.Add(a, c, b, c, 0, 60); walls.Add(b, c, b, d, 0, 60); walls.Add(b, d, a, d, 0, 60); walls.Add(a, d, a, c, 0, 60); } sites = Site.All(); foreach (var s in sites) s.Clear(wide); H = wide.H.Select(v => v / 100f).ToArray(); wide.Solid(walls); Marks.Raise(wide, walls); metro.Solid(walls);
        foreach (var s in h.GetProperty("strips").EnumerateArray().Concat(wide.Head.GetProperty("strips").EnumerateArray())) { var l = Nums(s.GetProperty("line")); var q = new Vector2[l.Length / 2]; for (int i = 0; i < q.Length; i++) q[i] = new(l[i * 2], l[i * 2 + 1]); strips.Add(new Strip { line = q, y = Nums(s.GetProperty("y")), half = s.GetProperty("half").GetSingle(), road = s.GetProperty("road").GetBoolean() }); }
        for (int si = 0; si < strips.Count; si++) { var s = strips[si]; for (int i = 0; i + 1 < s.line.Length; i++) { Vector2 a = s.line[i], b = s.line[i + 1]; float r = s.half + 2.4f; for (int u = F(MathF.Min(a.X, b.X) - r); u <= F(MathF.Max(a.X, b.X) + r); u++) for (int v = F(MathF.Min(a.Y, b.Y) - r); v <= F(MathF.Max(a.Y, b.Y) + r); v++) { if (!cells.TryGetValue((u, v), out var c)) cells[(u, v)] = c = new(); c.Add((si, i)); } } }
        foreach (var q in h.GetProperty("pads").EnumerateArray().Concat(wide.Head.GetProperty("pads").EnumerateArray())) pads.Add(new(q.GetProperty("name").GetString(), q.GetProperty("x0").GetSingle(), q.GetProperty("z0").GetSingle(), q.GetProperty("x1").GetSingle(), q.GetProperty("z1").GetSingle(), q.GetProperty("y").GetSingle()));
        foreach (var q in wide.Head.GetProperty("pads").EnumerateArray()) { float F_(string k) => q.GetProperty(k).GetSingle(); float x0 = F_("x0"), x1 = F_("x1") - 5, z0 = F_("z0"), z1 = F_("z1"); walls.Add(x1, z0, x0, z0, 0.18f, 0.8f); walls.Add(x0, z0, x0, z1, 0.18f, 0.8f); walls.Add(x0, z1, x1, z1, 0.18f, 0.8f); } // the low wall round a car park on a hill
        foreach (var q in h.GetProperty("parked").EnumerateArray()) parked.Add(new(q[0].GetString(), q[1].GetSingle(), q[2].GetSingle(), q[3].GetSingle(), q[4].GetString()));
        foreach (var (a, b) in Rails) walls.Add(a.X, a.Y, b.X, b.Y, 0.06f, 0.8f);
        foreach (var s in sites) pads.Insert(0, s.pad); parked.AddRange(wide.Parked());
        { var s = h.GetProperty("spawn"); spawn = new(s.GetProperty("x").GetSingle(), s.GetProperty("yaw").GetSingle(), s.GetProperty("z").GetSingle()); }
        map = JsonDocument.Parse(Godot.FileAccess.GetFileAsBytes("res://data/map.json")).RootElement;
        foreach (var t in map.GetProperty("tiles").EnumerateArray()) { var q = new Tile(); foreach (var r in t.GetProperty("asphalt").EnumerateArray()) q.asphalt.Add(r.EnumerateArray().Select(Nums).ToArray()); foreach (var r in t.GetProperty("median").EnumerateArray()) q.median.Add(r.EnumerateArray().Select(Nums).ToArray()); foreach (var r in t.GetProperty("hump").EnumerateArray()) q.hump.Add(Nums(r)); tiles[(t.GetProperty("i").GetInt32(), t.GetProperty("j").GetInt32())] = q; }
        static float[] Cm(float[] r) => r.Select(v => v * 100).ToArray(); foreach (var (k, w) in wide.squares) { if (w.flat[Wide.ASPHALT].Count + w.flat[Wide.MEDIAN].Count + w.hump.Count == 0) continue; if (!tiles.TryGetValue(k, out var q)) tiles[k] = q = new(); foreach (var (r, _) in w.flat[Wide.ASPHALT]) q.asphalt.Add(r.Select(Cm).ToArray()); foreach (var (r, _) in w.flat[Wide.MEDIAN]) q.median.Add(r.Select(Cm).ToArray()); foreach (var b in w.hump) q.hump.Add(new[] { b[0] * 100, b[1] * 100, b[2], b[3] * 100 }); }
        foreach (var run in wide.runs) for (int i = 0; i + 2 < run.Length; i += 3) lamps.Add(new(run[i] + MathF.Sin(run[i + 2]) * 1.95f, 6.9f, run[i + 1] + MathF.Cos(run[i + 2]) * 1.95f));
        foreach (var run in map.GetProperty("poles").EnumerateArray()) foreach (var q in run.EnumerateArray().Skip(1)) { float yaw = q[2].GetSingle(); lamps.Add(new(q[0].GetSingle() / 100 + MathF.Sin(yaw) * 1.95f, 6.9f, q[1].GetSingle() / 100 + MathF.Cos(yaw) * 1.95f)); }
        metro.Settle(this);
    }
    // The steel rails beside hill and coast roads, by the same rule as City.Far draws them
    public IEnumerable<(Vector2, Vector2)> Rails { get { foreach (var s in wide.Head.GetProperty("strips").EnumerateArray()) { var l = Nums(s.GetProperty("line")); var y = Nums(s.GetProperty("y")); float half = s.GetProperty("half").GetSingle(); int n = y.Length; bool hill = s.GetProperty("hill").GetBoolean(); Vector2 P(int i) => new(l[i * 2], l[i * 2 + 1]); Vector2 O(int i) { var d = (P(Math.Min(n - 1, i + 1)) - P(Math.Max(0, i - 1))).Normalized(); return new(d.Y, -d.X); } for (int i = 0; i + 1 < n; i++) if (hill || y[i] > 6) for (int e = -1; e < 2; e += 2) { if (Namma.City.LandAt(wide, P(i) + O(i) * e * (half + 9)) > y[i] - 1.6f) continue; yield return (P(i) + O(i) * e * (half + 0.9f), P(i + 1) + O(i + 1) * e * (half + 0.9f)); } } } }
    public static float[] Nums(JsonElement e) { var o = new float[e.GetArrayLength()]; int i = 0; foreach (var v in e.EnumerateArray()) o[i++] = v.ValueKind == JsonValueKind.Number ? v.GetSingle() : 0; return o; }
    static int F(float v) => (int)MathF.Floor(v / 16); static float Ease(float a, float b, float v) { float t = Math.Clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    float Grid(float[] A, float x, float z) { int NX = nx; float u = Math.Clamp((x - x0) / CELL, 0, NX - 1.001f), v = Math.Clamp((z - Z0) / CELL, 0, NZ - 1.001f); int i = (int)u, j = (int)v, k = j * NX + i; float a = u - i, b = v - j; return a + b < 1 ? A[k] + (A[k + 1] - A[k]) * a + (A[k + NX] - A[k]) * b : A[k + NX + 1] + (A[k + NX] - A[k + NX + 1]) * (1 - a) + (A[k + 1] - A[k + NX + 1]) * (1 - b); }
    public static float Shore(float x) => 1420 + 38 * MathF.Sin(x / 260) + 22 * MathF.Sin(x / 97 + 1) - 30 * MathF.Exp(-MathF.Pow((x - 146) / 150, 2));
    bool Strip_(float x, float z, out On o) { o = default; if (!cells.TryGetValue((F(x), F(z)), out var c)) return false; float bd = 1e9f; bool any = false; foreach (var (si, i) in c) { var s = strips[si]; Vector2 a = s.line[i], b = s.line[i + 1]; float ex = b.X - a.X, ez = b.Y - a.Y, t = Math.Clamp(((x - a.X) * ex + (z - a.Y) * ez) / (ex * ex + ez * ez), 0, 1), d = MathF.Sqrt(Sq(x - a.X - ex * t) + Sq(z - a.Y - ez * t)), e = d - s.half; if (e < 2.2f && e < bd) { bd = e; any = true; o = new(s, d, e, s.y[i] + (s.y[i + 1] - s.y[i]) * t); } } return any; }
    static float Sq(float v) => v * v; Pad PadAt(float x, float z) { foreach (var p in pads) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p; return null; }
    public float Town(float x, float z) => Grid(D, x, z); public float Raw(float x, float z) => Grid(H, x, z); bool InTown(float x, float z) => x > -6200 && x < 1000 && z > -2300 && z < 900 && Grid(D, x, z) < 45;
    float Plan(float x, float z) { var p = PadAt(x, z); if (p != null) return p.y; if (!Strip_(x, z, out var s)) return Raw(x, z); return s.e <= 0 ? s.h : s.h + (Raw(x, z) - s.h) * Math.Clamp(s.e / 2.2f, 0, 1); }
    bool Out(float x, float z) => !InTown(x, z) || Strip_(x, z, out _) || PadAt(x, z) != null;
    static bool Inside(float[] r, float x, float z) { x *= 100; z *= 100; bool c = false; for (int i = 0, j = r.Length - 2; i < r.Length; j = i, i += 2) if (r[i + 1] > z != r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }
    static float Hump(float d) => MathF.Abs(d) < HUMP ? 0.05f * (1 + MathF.Cos(MathF.PI * d / HUMP)) : 0;
    Tile At(float x, float z) => tiles.GetValueOrDefault(((int)MathF.Floor(x / 100), (int)MathF.Floor(z / 100)));
    float City(float x, float z) { var t = At(x, z); if (t == null) return KERB; bool on = false; foreach (var r in t.asphalt) { if (!Inside(r[0], x, z)) continue; bool hole = false; for (int i = 1; i < r.Length; i++) if (Inside(r[i], x, z)) { hole = true; break; } if (!hole) { on = true; break; } } if (!on) return KERB; foreach (var h in t.hump) { float dx = x - h[0] / 100, dz = z - h[1] / 100, s = MathF.Sin(h[2]), c = MathF.Cos(h[2]), d = dx * s + dz * c; if (MathF.Abs(d) < HUMP && MathF.Abs(dx * c - dz * s) < h[3] / 200) return Hump(d); } return 0; }
    public float Base(float x, float z) => Out(x, z) ? Plan(x, z) : 0; // the large shape of the ground, without kerbs and speed breakers
    public float Height(float x, float z) => inside?.Invoke(x, z) is float h ? h : Out(x, z) ? Plan(x, z) : City(x, z);
    public float Foot(float x, float z) { if (inside?.Invoke(x, z) is float hi) return hi; if (Out(x, z)) return Plan(x, z); var t = At(x, z); if (t != null) foreach (var r in t.median) if (Inside(r[0], x, z)) return 0.36f; return City(x, z); }
    public bool Flat(float x, float z) => InTown(x, z) && !Strip_(x, z, out _); public float Water(float x, float z) => z < 1290 || inside?.Invoke(x, z) is float ? 0 : MathF.Max(0, SEA - Raw(x, z)); public float Open(float x, float z) => Ease(10, 170, Town(x, z));
    public bool OnRoad(float x, float z) { if (Strip_(x, z, out var s)) return s.s.road && s.e < 0; return InTown(x, z) && Foot(x, z) < 0.115f; }
    public int Surface(float x, float z) { if (!Out(x, z)) return 0; if ((Strip_(x, z, out var s) && s.e < 0.3f) || PadAt(x, z) != null) return 0; return z - Shore(x) > -116 ? 1 : 2; } // 0 road or paving, 1 sand, 2 grass and earth
    public readonly struct Rest { public readonly float y, pitch, roll, gx, gz; public Rest(float y, float p, float r, float gx, float gz) { this.y = y; pitch = p; roll = r; this.gx = gx; this.gz = gz; } }
    // How a vehicle of a given size lies on the land. City streets are level, so there it costs next to nothing
    public Rest Lie(float x, float z, float yaw, float half = 1.3f, float side = 0.7f) { if (Flat(x, z)) return default; float s = MathF.Sin(yaw), c = MathF.Cos(yaw); float B(float f, float r) => Base(x + s * f - c * r, z + c * f + s * r); float f = B(half, 0), b = B(-half, 0), r = B(0, side), l = B(0, -side), up = (f - b) / (2 * half), o = (l - r) / (2 * side); return new((f + b + r + l) / 4, -MathF.Atan(up), MathF.Atan(o), up * s + o * c, up * c - o * s); }
}
