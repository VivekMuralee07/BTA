using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json; using System.Threading.Tasks;
namespace Namma;

// The tall towers. Each stands on a real building of the plan (tools/godot/towers.py), which stays as its base with its shops and doors.
// Four kinds: glass, stone grid, flats with balconies, and ribbons of windows. Windows, mullions and the rooms behind them are drawn by tower.gdshader; what stands out from the wall is built here.
public sealed class Tower
{
    public float x, z, yaw, w, d; public int foot, floors, style, seed, i, j, house; public float Y0 => foot * 3.2f + 0.1f; public float Top => Y0 + floors * Lift; public float Lift => style == 2 ? 3.2f : 3.8f;
    public static List<Tower> Load() { const string f = "res://data/towers.json"; var o = new List<Tower>(); if (!FileAccess.FileExists(f)) return o; foreach (var t in JsonDocument.Parse(FileAccess.GetFileAsString(f)).RootElement.GetProperty("towers").EnumerateArray()) { var a = t.EnumerateArray().Select(q => q.GetSingle()).ToArray(); o.Add(new Tower { x = a[0], z = a[1], yaw = a[2], w = a[3], d = a[4], foot = (int)a[5], floors = (int)a[6], style = (int)a[7], seed = (int)a[8], i = (int)a[9], j = (int)a[10], house = (int)a[11] }); } return o; }
    static readonly string[] NAMES = { "SAMPIGE TOWER", "KAVERI ONE", "NANDI HEIGHTS", "BANYAN SQUARE", "PEARL HOUSE", "HALLI TOWER", "NEEM COURT", "JACARANDA", "GARDEN CITY ONE", "MAYURA", "HOYSALA PLACE", "TUNGA TOWER", "CHAMPAKA", "GULMOHAR", "KOEL TERRACE", "LOTUS POINT", "MALNAD HOUSE", "VRUSHABHA", "SANDAL WHARF", "MONSOON TOWER", "COFFEE EXCHANGE", "BHADRA", "RAIN TREE", "AMBARI" }; public string Name => NAMES[(seed / 7 + i * 5 + j * 3 & 0xffff) % NAMES.Length];

    // Kinds of surface, told to the shader in the last colour channel
    const int CURTAIN = 0, GRID = 1, FLATS = 2, RIBBON = 3, LOUVRE = 4, SOLID = 5, LAMP = 6, BEACON = 7, RAIL = 8, ROOF = 9;
    static Color C(string h, int kind) { var q = new Color(h).SrgbToLinear(); return new(MathF.Sqrt(q.R), MathF.Sqrt(q.G), MathF.Sqrt(q.B), (kind + 0.5f) / 16); } static Color As(Color c, int kind) => c with { A = (kind + 0.5f) / 16 };
    static readonly string[] GLASS = { "#5f7f92", "#4c6b74", "#6b7f86", "#3f5668", "#7c8f8a", "#58717c" }, STONE = { "#d8cbb4", "#c7c2b8", "#b98f70", "#e4ddd0", "#a9aaa6" }, PLASTER = { "#ece6da", "#dccfb8", "#d9dcdb", "#e0c6ae", "#c9d0cc" }, ACCENT = { "#9a5a3c", "#3f4a52", "#7c6a58", "#4f6157", "#8c3f34" };
    readonly Maker m = new(true, true); Transform3D at;
    static List<Vector2> Shape(float w, float d, float cut, int round) // a rectangle whose corners are cut off or rounded
    {
        var o = new List<Vector2>(); foreach (var (sx, sz, a0) in new[] { (-1f, 1f, 270f), (1f, 1f, 0f), (1f, -1f, 90f), (-1f, -1f, 180f) }) { if (cut <= 0) { o.Add(new(sx * w, sz * d)); continue; } var c = new Vector2(sx * (w - cut), sz * (d - cut)); for (int k = 0; k <= round; k++) { float a = (a0 + 90f * k / round) * MathF.PI / 180; o.Add(c + new Vector2(MathF.Sin(a), MathF.Cos(a)) * cut); } } return o;
    }
    void Ring(List<Vector2> p, float y0, float y1, Color c, float u0 = 0, bool inside = false) { float u = u0 + seed % 97 * 64; for (int k = 0; k < p.Count; k++) { var a = p[k]; var b = p[(k + 1) % p.Count]; float L = a.DistanceTo(b); if (L < 0.01f) continue; var n = new Vector3(-(b.Y - a.Y) / L, 0, (b.X - a.X) / L); if (!inside) m.Quad(new(a.X, y0, a.Y), new(b.X, y0, b.Y), new(b.X, y1, b.Y), new(a.X, y1, a.Y), n, u, y0 - Y0, u + L, y1 - Y0, c); else m.Quad(new(b.X, y0, b.Y), new(a.X, y0, a.Y), new(a.X, y1, a.Y), new(b.X, y1, b.Y), -n, u, y0 - Y0, u + L, y1 - Y0, c); u += L; } }
    void Cap(List<Vector2> p, float y, Color c) { int k = m.v.Count; foreach (var q in p) { m.v.Add(new(q.X, y, q.Y)); m.n.Add(Vector3.Up); m.u.Add(q); m.c.Add(c); } for (int i = 1; i + 1 < p.Count; i++) { m.i.Add(k); m.i.Add(k + i + 1); m.i.Add(k + i); } }
    void Under(List<Vector2> p, float y, Color c) { int k = m.v.Count; foreach (var q in p) { m.v.Add(new(q.X, y, q.Y)); m.n.Add(Vector3.Down); m.u.Add(q); m.c.Add(c); } for (int i = 1; i + 1 < p.Count; i++) { m.i.Add(k); m.i.Add(k + i); m.i.Add(k + i + 1); } }
    void Box(float x0, float y0, float z0, float x1, float y1, float z1, Color c) => m.Box(x0, y0, z0, x1, y1, z1, c);
    void Slab(List<Vector2> p, float y0, float y1, Color c, bool under = true) { Ring(p, y0, y1, c); Cap(p, y1, c); if (under) Under(p, y0, c); }
    // What is on every high roof: the plant room, cooling units, a crane for the window cleaners, a mast with red lights
    void Roof(float w, float d, float y, Dice r, Color trim, bool mast, bool fine)
    {
        float pw = w * 0.5f, pd = d * 0.45f, h = 4.2f + r.Next() * 3; Box(-pw, y, -pd, pw, y + h, pd, C("#8f9294", LOUVRE)); Box(-pw - 0.2f, y + h, -pd - 0.2f, pw + 0.2f, y + h + 0.3f, pd + 0.2f, trim); if (fine) { var steel = C("#a5a9aa", SOLID); for (int k = 0; k < 5; k++) { float x = -w * 0.75f + k * w * 0.36f, z = d * 0.72f; if (MathF.Abs(x) < w - 1.5f) { Box(x - 0.9f, y, z - 0.9f, x + 0.9f, y + 1.9f, z + 0.9f, steel); Box(x - 0.7f, y + 1.9f, z - 0.7f, x + 0.7f, y + 2.15f, z + 0.7f, C("#3a3d40", SOLID)); } } Box(w * 0.7f, y, -d * 0.5f, w * 0.7f + 1.4f, y + 2.4f, -d * 0.5f + 1.4f, steel); Box(w * 0.7f + 0.5f, y + 2.4f, -d * 0.5f + 0.5f, w + 1.6f, y + 2.8f, -d * 0.5f + 0.9f, steel); }
        if (mast) { float t = y + h + 12 + r.Next() * 16; var s = C("#c9cccd", SOLID); Box(-0.55f, y + h, -0.55f, 0.55f, y + h + (t - y - h) * 0.55f, 0.55f, s); Box(-0.22f, y + h + (t - y - h) * 0.55f, -0.22f, 0.22f, t, 0.22f, s); Box(-0.4f, t, -0.4f, 0.4f, t + 0.8f, 0.4f, C("#ff3020", BEACON)); }
        foreach (var (sx, sz) in new[] { (1, 1), (-1, -1) }) Box(sx * (w - 0.5f) - 0.3f, y + 1.4f, sz * (d - 0.5f) - 0.3f, sx * (w - 0.5f) + 0.3f, y + 2f, sz * (d - 0.5f) + 0.3f, C("#ff3020", BEACON));
    }
    public ArrayMesh Build(bool fine, Material mat)
    {
        m.v.Clear(); m.n.Clear(); m.u.Clear(); m.c.Clear(); m.i.Clear(); var r = new Dice(seed * 31 + 7); float y = Y0 - 0.4f, L = Lift, top = Top; string Of(string[] l) => l[r.Pick(l.Length)]; var roof = C("#8c8880", ROOF);
        if (style == 0) // glass from foot to crown, blades on its face, dark belts for the machines
        {
            var g = C(Of(GLASS), CURTAIN); var trim = C(r.Next() < 0.5f ? "#c3c8ca" : "#4a5056", SOLID); float cut = r.Next() < 0.4f ? 0 : 1.6f + r.Next() * 2.5f; int round = r.Next() < 0.5f ? 1 : 5; var p = Shape(w, d, cut, round); var q = Shape(w - 0.7f, d - 0.7f, cut, round); int belt = 11 + r.Pick(5); float from = y; for (int f = belt; f < floors - 5; f += belt) { float b = Y0 + f * L; Ring(p, from, b, g); Ring(q, b, b + L, C("#4b5054", LOUVRE)); Under(p, b + L, trim); Cap(p, b, trim); from = b + L; }
            float crown = top + L * (1.2f + r.Next() * 1.6f); Ring(p, from, crown, g); Ring(p, top + 0.2f, crown, As(g, RAIL), 0, true); Cap(p, top, roof); Ring(Shape(w + 0.08f, d + 0.08f, cut, round), crown - 0.5f, crown + 0.15f, C("#ffe9c8", LAMP)); float step = r.Next() < 0.5f ? 3 : 4.5f, deep = 0.28f + r.Next() * 0.3f; bool four = r.Next() < 0.6f;
            void Blades(float half, float off, bool along) { int n = (int)((half - cut) * 2 / step); if (!fine && n > 0) n = Math.Max(1, n / 2); for (int k = 0; k <= n; k++) { float a = -(half - cut) + k * (half - cut) * 2 / Math.Max(1, n); foreach (int s in new[] { 1, -1 }) { float e0 = s * off, e1 = s * (off + deep), lo = MathF.Min(e0, e1), hi = MathF.Max(e0, e1); if (along) Box(a - 0.07f, y + L, lo, a + 0.07f, crown - 0.6f, hi, trim); else Box(lo, y + L, a - 0.07f, hi, crown - 0.6f, a + 0.07f, trim); } } } Blades(w, d, true); if (four) Blades(d, w, false); Roof(w, d, top, r, trim, r.Next() < 0.35f, fine);
        }
        else if (style == 1) // a stone grid that steps back as it rises
        {
            var g = C(Of(STONE), GRID); var s = As(g, SOLID); float a = w, b = d, from = y; int[] steps = { (int)(floors * (0.52f + r.Next() * 0.1f)), (int)(floors * (0.78f + r.Next() * 0.08f)), floors }; for (int k = 0; k < 3; k++)
            {
                float to = Y0 + steps[k] * L; var p = Shape(a, b, 0, 0); Ring(p, from, to, g); int nx = Math.Max(2, (int)MathF.Round(a * 2 / 6.4f)), nz = Math.Max(2, (int)MathF.Round(b * 2 / 6.4f)); for (int i = 0; i <= nx; i++) foreach (int e in new[] { 1, -1 }) { float px = -a + i * 2 * a / nx, z0 = e * b, z1 = e * (b + 0.45f); Box(px - 0.42f, from, MathF.Min(z0, z1), px + 0.42f, to + 0.9f, MathF.Max(z0, z1), s); } for (int i = 0; i <= nz; i++) foreach (int e in new[] { 1, -1 }) { float pz = -b + i * 2 * b / nz, x0 = e * a, x1 = e * (a + 0.45f); Box(MathF.Min(x0, x1), from, pz - 0.42f, MathF.Max(x0, x1), to + 0.9f, pz + 0.42f, s); }
                for (float h = from + L * 6; h < to - L * 2 && fine; h += L * 6) Slab(Shape(a + 0.6f, b + 0.6f, 0, 0), h - 0.18f, h + 0.18f, s); Slab(Shape(a + 0.75f, b + 0.75f, 0, 0), to - 0.5f, to + 0.3f, s); Cap(p, to + 0.31f, roof); if (k < 2) Ring(Shape(a + 0.5f, b + 0.5f, 0, 0), to + 0.3f, to + 1.3f, s); from = to + 0.3f; if (k < 2) { a -= 1.9f + a * 0.08f; b -= 1.9f + b * 0.08f; }
            }
            Ring(Shape(a + 0.5f, b + 0.5f, 0, 0), top + 0.3f, top + 0.5f, C("#ffdca0", LAMP)); float y1 = top + 0.3f; for (int i = 0; i < 2; i++) { a *= 0.66f; b *= 0.66f; Ring(Shape(a, b, 0, 0), y1, y1 + 4.6f, g); Slab(Shape(a + 0.4f, b + 0.4f, 0, 0), y1 + 4.6f, y1 + 5.1f, s); y1 += 5.1f; } float t = y1 + 9 + r.Next() * 14; Box(-0.5f, y1, -0.5f, 0.5f, y1 + (t - y1) * 0.5f, 0.5f, C("#b9a46a", SOLID)); Box(-0.18f, y1 + (t - y1) * 0.5f, -0.18f, 0.18f, t, 0.18f, C("#b9a46a", SOLID)); Box(-0.35f, t, -0.35f, 0.35f, t + 0.7f, 0.35f, C("#ff3020", BEACON));
        }
        else if (style == 2) // flats: a balcony on every floor, blank blades between them
        {
            var wall = C(Of(PLASTER), FLATS); var s = As(wall, SOLID); var hot = C(Of(ACCENT), SOLID); var rail = C("#9fb0b4", RAIL); var p = Shape(w, d, 0, 0); Ring(p, y, top, wall); Cap(p, top, roof); Ring(Shape(w, d, 0, 0), top, top + 1.1f, s); Ring(p, top, top + 1.1f, s, 0, true); bool swap = d > w; float A = swap ? d : w, B = swap ? w : d, bay = A * 0.72f; void In(float a0, float h0, float b0, float a1, float h1, float b1, Color c) { if (swap) Box(MathF.Min(b0, b1), h0, a0, MathF.Max(b0, b1), h1, a1, c); else Box(a0, h0, MathF.Min(b0, b1), a1, h1, MathF.Max(b0, b1), c); }
            foreach (int e in new[] { 1, -1 })
            {
                foreach (float a in new[] { -A * 0.08f, A * 0.08f - 0.5f, -A - 0.05f, A - 0.45f }) In(a, y, e * (B - 0.1f), a + 0.5f, top + 2.6f, e * (B + 1.75f), hot); int jump = fine ? 1 : 2; for (int f = 1; f < floors; f += jump) { float h = Y0 + f * L; foreach (int k in new[] { -1, 1 }) { float a0 = k < 0 ? -A + 0.5f : A * 0.08f + 0.05f, a1 = k < 0 ? -A * 0.08f - 0.05f : A - 0.5f; if (f % 7 == 3 && k > 0) a0 += (a1 - a0) * 0.35f; In(a0, h - 0.2f, e * B, a1, h, e * (B + 1.6f), s); In(a0, h, e * (B + 1.5f), a1, h + 1.05f, e * (B + 1.56f), rail); } }
                if (fine) for (int f = 2; f < floors; f += 3) { float h = Y0 + f * L + 0.5f; foreach (int k in new[] { -1, 1 }) In(k * A * 0.03f - 0.35f, h, e * B, k * A * 0.03f + 0.35f, h + 0.55f, e * (B + 0.35f), C("#d5d6d2", LOUVRE)); } // cooling units between the blades
            }
            In(-A * 0.3f, top, -B * 0.5f, A * 0.3f, top + 5.2f, B * 0.5f, s); In(-A * 0.34f, top + 5.2f, -B * 0.6f, A * 0.34f, top + 5.6f, B * 0.6f, hot); foreach (float a in new[] { -A * 0.18f, A * 0.12f }) In(a, top + 5.6f, -1.3f, a + 2.6f, top + 7.8f, 1.3f, C("#2f3336", SOLID)); Box(-0.3f, top + 7.6f, -0.3f, 0.3f, top + 8.3f, 0.3f, C("#ff3020", BEACON)); Ring(Shape(w + 0.06f, d + 0.06f, 0, 0), top + 0.8f, top + 1f, C("#ffe2b8", LAMP));
        }
        else // ribbons of glass between pale bands, rounded corners, a sun shade over every floor
        {
            var band = C(Of(new[] { "#e6e6e1", "#cfd3d2", "#d8cdbb", "#aeb6b8" }), RIBBON); var s = As(band, SOLID); float cut = MathF.Min(w, d) * (0.25f + r.Next() * 0.35f); int round = fine ? 6 : 4; var p = Shape(w, d, cut, round); int split = (int)(floors * (0.55f + r.Next() * 0.2f)); float mid = Y0 + split * L; bool step = r.Next() < 0.6f; Ring(p, y, step ? mid : top, band); float a = w, b = d; if (step) { Slab(Shape(w + 0.3f, d + 0.3f, cut, round), mid, mid + 0.5f, s); Cap(p, mid + 0.51f, C("#5f7a46", ROOF)); a = w - 2.4f; b = d - 2.4f; Ring(Shape(w - 0.1f, d - 0.1f, cut, round), mid + 0.5f, mid + 1.6f, C("#9fb0b4", RAIL)); Ring(Shape(a, b, cut * 0.9f, round), mid + 0.5f, top, band); }
            for (int f = 1; f < floors; f += fine ? 1 : 3) { bool low = !step || f <= split; var o = Shape((low ? w : a) + 0.55f, (low ? d : b) + 0.55f, (low ? cut : cut * 0.9f) + 0.1f, fine ? 4 : 3); float h = Y0 + f * L; Ring(o, h - 0.1f, h + 0.1f, s); if (fine) { Cap(o, h + 0.1f, s); Under(o, h - 0.1f, s); } }
            var t = Shape(a, b, step ? cut * 0.9f : cut, round); Ring(t, top, top + 3.2f, As(s, LOUVRE)); Ring(t, top, top + 3.2f, s, 0, true); Cap(t, top, roof); Ring(Shape(a + 0.1f, b + 0.1f, step ? cut * 0.9f : cut, round), top + 2.9f, top + 3.4f, C("#dff0ff", LAMP)); Roof(a * 0.8f, b * 0.8f, top, r, s, r.Next() < 0.6f, fine);
        }
        if (fine) Measure(); at = new(new Basis(Vector3.Up, yaw), new(x, 0, z)); for (int k = 0; k < m.v.Count; k++) { m.v[k] = at * m.v[k]; m.n[k] = at.Basis * m.n[k]; } return m.Mesh_(mat);
    }
    // How high the tower really is over every half metre of its plan, in centimetres, taken from the shape that is drawn: what one stands on is what one sees
    public bool[] rim; /* only the top of a wall or a rail here: it stops one, nobody stands on it */ public ushort[] high; public const float CELL = 0.5f; public int NX => 2 * (int)MathF.Ceiling((w + 3) / CELL); public int NZ => 2 * (int)MathF.Ceiling((d + 3) / CELL);
    public bool Rim(float px, float pz) => Cell(px, pz) is var k && k >= 0 && rim != null && rim[k]; int Cell(float px, float pz) { float s = MathF.Sin(yaw), c = MathF.Cos(yaw); px -= x; pz -= z; int i = (int)MathF.Floor((px * c - pz * s) / CELL) + NX / 2, j = (int)MathF.Floor((px * s + pz * c) / CELL) + NZ / 2; return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }
    public float High(float px, float pz) { int k = high == null ? -1 : Cell(px, pz); return k < 0 || high[k] == 0 ? -1e9f : high[k] / 100f; }
    void Measure()
    {
        int nx = NX, nz = NZ; var flat = new ushort[nx * nz]; var wall = new ushort[nx * nz]; void Put(ushort[] o, float X, float Z, float h) { int i = (int)MathF.Floor(X / CELL) + nx / 2, j = (int)MathF.Floor(Z / CELL) + nz / 2; if (i < 0 || j < 0 || i >= nx || j >= nz) return; var q = (ushort)Math.Clamp((int)MathF.Round(h * 100), 0, 65535); if (q > o[j * nx + i]) o[j * nx + i] = q; }
        for (int t = 0; t + 2 < m.i.Count; t += 3)
        {
            Vector3 a = m.v[m.i[t]], b = m.v[m.i[t + 1]], c = m.v[m.i[t + 2]]; float ny = (b.Z - a.Z) * (c.X - a.X) - (b.X - a.X) * (c.Z - a.Z);
            if (MathF.Abs(ny) < 0.05f * (b - a).Cross(c - a).Length()) { foreach (var (p, q) in new[] { (a, b), (b, c), (c, a) }) { int n = 1 + (int)(U.Hyp(q.X - p.X, q.Z - p.Z) / 0.2f); for (int k = 0; k <= n; k++) { var e = p.Lerp(q, k / (float)n); Put(wall, e.X * 0.999f, e.Z * 0.999f, e.Y); } } continue; } // a wall: the top of it
            float x0 = MathF.Min(a.X, MathF.Min(b.X, c.X)), x1 = MathF.Max(a.X, MathF.Max(b.X, c.X)), z0 = MathF.Min(a.Z, MathF.Min(b.Z, c.Z)), z1 = MathF.Max(a.Z, MathF.Max(b.Z, c.Z)); for (float X = (MathF.Floor(x0 / CELL) + 0.5f) * CELL; X <= x1; X += CELL) for (float Z = (MathF.Floor(z0 / CELL) + 0.5f) * CELL; Z <= z1; Z += CELL) { float u = ((c.X - X) * (b.Z - Z) - (b.X - X) * (c.Z - Z)) / ny, v = ((a.X - X) * (c.Z - Z) - (c.X - X) * (a.Z - Z)) / ny, w_ = 1 - u - v; if (u < -0.001f || v < -0.001f || w_ < -0.001f) continue; Put(flat, X, Z, a.Y * u + b.Y * v + c.Y * w_); }
        }
        rim = new bool[nx * nz]; for (int k = 0; k < flat.Length; k++) if (wall[k] > flat[k] + 4) { rim[k] = true; flat[k] = wall[k]; } high = flat;
    }
    // For the test: the drawn surface straight below a point, after Build
    public float Below(float px, float y, float pz) { float best = -1e9f; for (int t = 0; t + 2 < m.i.Count; t += 3) { Vector3 a = m.v[m.i[t]], b = m.v[m.i[t + 1]], c = m.v[m.i[t + 2]]; if (Geometry3D.RayIntersectsTriangle(new(px, y, pz), Vector3.Down, a, b, c) is { VariantType: Variant.Type.Vector3 } h) best = MathF.Max(best, h.AsVector3().Y); } return best; }
    public static void All(List<Tower> l, Action<Mesh, float, float, bool> put) { var mat = new ShaderMaterial { Shader = GD.Load<Shader>("res://shaders/tower.gdshader") }; Parallel.ForEach(l, t => { put(t.Build(true, mat), 0, 520, true); put(t.Build(false, mat), 520, 0, false); }); }
    // The name over the top floor, on the two sides that see most of the city
    public void Sign(Node3D into) { if (seed % 3 == 1 || style == 2) return; var b = new Basis(Vector3.Up, yaw); float h = style == 1 ? Top - 1.4f : Top + 1.4f; foreach (int e in new[] { 1, -1 }) { var n = new Label3D { Text = Name, FontSize = 64, PixelSize = MathF.Min(0.045f, w * 1.5f / (Name.Length * 40f)), Position = new Vector3(x, h, z) + b * new Vector3(0, 0, e * (d + 1f)), Rotation = new(0, yaw + (e < 0 ? MathF.PI : 0), 0), Modulate = new("#fff6e4"), OutlineSize = 0, DoubleSided = false, VisibilityRangeEnd = 1400 }; into.AddChild(n); } }
}
