using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Chance that always comes out the same for the same house
public sealed class Dice { int s; public Dice(int seed) => s = seed; public float Next() { unchecked { s += 0x6d2b79f5; int t = (s ^ (int)((uint)s >> 15)) * (1 | s); t = (t + (t ^ (int)((uint)t >> 7)) * (61 | t)) ^ t; return MathF.Min(0.9999999f, ((uint)t ^ ((uint)t >> 14)) / 4294967296f); } } public int Pick(int n) => (int)(Next() * n); }

// How a square of streets is put together. The rules for the houses are those of the first neighbourhood (src/world/city.js), so that both look like one city.
public sealed partial class Wide
{
    const float KERB = 0.13f, FLOOR = 3.2f, BAY = 3.2f; public const float WOOD = 34;
    static Color C(string h) { var q = new Color(h).SrgbToLinear(); return new(MathF.Sqrt(q.R), MathF.Sqrt(q.G), MathF.Sqrt(q.B)); } static Color[] Cs(params string[] h) => h.Select(C).ToArray();
    static readonly Color[] WALLS = Cs("#e8dcc4", "#efe9dc", "#d8a583", "#c9cfca", "#e3c58c", "#b5bfa2", "#cda093", "#dcdfe0", "#f0dfae", "#c4a98c", "#e6e2da", "#a9b8bf", "#dfd3c3", "#c98f76", "#9fb3a6", "#e9cdb0"), FENCES = Cs("#d9cfba", "#c7b299", "#b9b5aa", "#d0a98a", "#e2ddd0", "#a9ad9a", "#c0a58e", "#cfcabc"), WASH = Cs("#d8d3c6", "#b23a3a", "#2f5f9a", "#d9a53a", "#4d8a62", "#8d5a9a", "#e9e4da", "#c8683c", "#31405a");
    static readonly Color[][] CLOTH = { Cs("#b8322a", "#ece4d4"), Cs("#1f6b4a", "#ece4d4"), Cs("#24508f", "#e8e6df"), Cs("#c98a1c", "#efe6cf"), Cs("#7a2b4a", "#d9b9a0"), Cs("#3b4044", "#8d9296") };
    public static readonly Color[] Sky = WALLS.Select(c => c.Lerp(new Color(0.75f, 0.73f, 0.7f), 0.35f)).ToArray(); static readonly Color GREY = C("#b0aaa0"), DARK = C("#1d1e20"), SLAB = C("#cfc8ba"), BACK = C("#3a3d40"), STONE = C("#5d534c"), CASING = C("#d9d8d2"), CLAY = C("#a4552f"), GLASS = C("#5f6d74");
    // What stands out from the wall in each picture of the facade: left, right, bottom, top, depth, kind
    static readonly Dictionary<int, float[][]> RELIEF = new()
    {
        [0] = new[] { Shade(0.65f, 2.55f, 2.4f), Sill(0.75f, 2.45f, 0.95f) }, [1] = new[] { Shade(0.3f, 2.9f, 2.4f), Sill(0.4f, 2.8f, 0.85f) }, [2] = new[] { Shade(0.2f, 2.95f, 2.38f) }, [3] = new[] { Pipe }, [4] = new[] { Shade(0.25f, 1.5f, 2.4f), Shade(1.7f, 2.95f, 2.4f), Sill(0.35f, 1.4f, 0.85f), Sill(1.8f, 2.85f, 0.85f) }, [5] = new[] { Shade(0.22f, 1.92f, 2.35f), Sill(0.32f, 1.82f, 0.95f), new[] { 2.03f, 2.62f, 1.1f, 1.52f, 0.34f, 2 } },
        [7] = new[] { Sill(0.2f, 3, 0.62f), new[] { -0.08f, 0.16f, 0, 3.2f, 0.12f, 3 }, new[] { 3.04f, 3.28f, 0, 3.2f, 0.12f, 3 } }, [9] = new[] { new[] { 0.1f, 3.1f, 2.52f, 2.68f, 0.22f, 1 } }, [11] = new[] { new[] { 0.2f, 3, 2.45f, 2.55f, 0.16f, 1 } }, [12] = new[] { Shade(0.15f, 3.05f, 2.58f) }, [13] = new[] { Shade(0.5f, 2.7f, 2.4f), Sill(0.6f, 2.6f, 0.98f) }, [15] = new[] { Pipe, new[] { 0.55f, 0.97f, 1.21f, 1.75f, 0.13f, 2 }, new[] { 1.05f, 1.47f, 1.21f, 1.75f, 0.13f, 2 } },
    };
    // Openings in each picture that get a frame of their own on the street side: left, right, bottom, top
    static readonly Dictionary<int, float[][]> OPEN = new() { [0] = new[] { new[] { 0.86f, 2.35f, 0.95f, 2.3f } }, [1] = new[] { new[] { 0.5f, 2.7f, 0.85f, 2.3f } }, [4] = new[] { new[] { 0.45f, 1.3f, 0.85f, 2.3f }, new[] { 1.9f, 2.75f, 0.85f, 2.3f } }, [5] = new[] { new[] { 0.42f, 1.72f, 0.95f, 2.25f } }, [13] = new[] { new[] { 0.7f, 2.5f, 0.98f, 2.3f } } };
    static float[] Shade(float a, float b, float y) => new[] { a, b, y, y + 0.1f, 0.52f, 0 }; static float[] Sill(float a, float b, float y) => new[] { a, b, y - 0.07f, y, 0.12f, 0 }; static float[] Pipe => new[] { 2.7f, 2.8f, 0, 3.2f, 0.12f, 1 };
    static readonly int[] SHOPS = { 8, 9, 9, 14, 6, 7, 10, 11 }, HOMES = { 12, 13, 11, 13, 15 }, PLAIN = { 0, 1, 4, 2, 1, 0 }, MIXED = { 0, 1, 5, 4, 2, 5 };
    // Everything one square is made of, while it is being made
    public sealed class Kit { public readonly Maker asphalt = new(true, false), foot = new(true, false), plot = new(true, false), green = new(true, false), kerb = new(true, false), median = new(true, false), marks = new(true, false), facade = new(true, true), cover = new(true, true) { keep = true }, wall = new(false, true), trim = new(false, true), fence = new(true, false), signs = new(true, false), wire = new(true, false); public readonly Spots box = new(), tank = new(), dish = new(), bush = new(), gate = new(), pole = new(), door = new(); public readonly List<(float x, float z, float s, float y)> bushes = new(); }

    static bool Inside(float[] r, float x, float z) { bool c = false; for (int i = 0, j = r.Length - 2; i < r.Length; j = i, i += 2) if (r[i + 1] > z != r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }
    static void Build(House b, Kit B)
    {
        var late = new Dice(b.s ^ 5151); var r = new Dice(b.s); int n = b.p.Length / 2, floors = b.f; bool tall = floors > 7, shop = b.k > 0, boutique = b.k == 2 && r.Next() < 0.2f && floors < 5, arched = r.Next() < 0.4f, office = !boutique && b.k == 2 && (r.Next() < 0.35f || tall && r.Next() < 0.8f); int upper = boutique ? 19 : office ? 6 : b.k == 2 && r.Next() < 0.5f ? 7 : -1, trim = r.Pick(6); bool balcony = !office && !boutique && r.Next() < 0.55f; var col = office && tall ? GLASS.Lerp(WALLS[r.Pick(16)], 0.35f) : WALLS[r.Pick(16)]; float h = floors * FLOOR + KERB;
        float Glow(int id) { float k = id switch { 8 => 0.95f, 10 or 14 or 16 or 17 => 1, 6 => 0.38f, 19 => 0.5f, _ => 0.42f }; return late.Next() < k ? (80 + MathF.Floor(MathF.Pow(late.Next(), 1.6f) * 175)) / 255 : 0; } Vector2 P(int i) => new(b.p[i % n * 2], b.p[i % n * 2 + 1]);
        for (int i = 0; i < n; i++)
        {
            Vector2 a = P(i), c = P(i + 1); float L = a.DistanceTo(c); if (L < 0.05f) continue; float nx = (c.Y - a.Y) / L, nz = -(c.X - a.X) / L; var N = new Vector3(nx, 0, nz); Vector2 t2 = (a - c) / L; var mine = b.r.Where(d => d.edge == i).ToArray(); int face = b.e[i], bays = Math.Max(1, (int)MathF.Round(L / BAY)); bool narrow = L / bays < 1.9f; Vector3 W(float m, float y, float d) => new(c.X + t2.X * m + nx * d, y, c.Y + t2.Y * m + nz * d); // along the wall from its left, up, out
            var fancy = new Dice(b.s + i * 211 + 5); bool framed = face == 1 && !tall && !office && !boutique && fancy.Next() < 0.7f; var edge = fancy.Next() < 0.6f ? CASING : SLAB; // painted frames round the windows
            void Box(float m0, float m1, float ya, float yb, float d, Color paint) => B.box.Raw(new(t2.X * (m1 - m0), 0, t2.Y * (m1 - m0)), new(0, yb - ya, 0), new(nx * (d - 0.004f), 0, nz * (d - 0.004f)), W(m0, ya, 0.004f), paint);
            void Quad(Maker to, float m0, float m1, float ya, float yb, float d, float u0, float v0, float u1, float v1, Color paint) => to.Quad(W(m0, ya, d), W(m1, ya, d), W(m1, yb, d), W(m0, yb, d), N, u0, v0, u1, v1, paint);
            void Relief(int id, float m0, float m1, float ya, float yb)
            {
                if (framed && OPEN.TryGetValue(id, out var gaps)) foreach (var q in gaps) { float sx = (m1 - m0) / 3.2f, sy = (yb - ya) / 3.2f, x0 = m0 + q[0] * sx, x1 = m0 + q[1] * sx, y0 = ya + q[2] * sy, y1 = ya + q[3] * sy; Box(x0 - 0.13f, x0, y0, y1, 0.07f, edge); Box(x1, x1 + 0.13f, y0, y1, 0.07f, edge); Box(x0 - 0.13f, x1 + 0.13f, y1, y1 + 0.1f, 0.09f, edge); foreach (float m in new[] { x0 + 0.02f, x1 - 0.12f }) Box(m, m + 0.1f, y0 - 0.2f, y0 - 0.07f, 0.1f, edge); }
                if (!RELIEF.TryGetValue(id, out var l)) return; float kx = (m1 - m0) / 3.2f, ky = (yb - ya) / 3.2f; int U = id % 4, V = 4 - id / 4;
                foreach (var q in l) { float x0 = m0 + q[0] * kx, x1 = m0 + q[1] * kx, y0 = ya + q[2] * ky, y1 = ya + q[3] * ky; Box(x0, x1, y0, y1, q[4], q[5] == 3 ? STONE : q[5] > 0 ? CASING : col); if (q[5] == 2) Quad(B.facade, x0, x1, y0, y1, q[4] + 0.01f, (U + q[0] / 3.2f) / 4, (V + q[2] / 3.2f) / 5, (U + q[1] / 3.2f) / 4, (V + q[3] / 3.2f) / 5, col with { A = 0 }); }
            }
            bool Made(float m) { foreach (var q in mine) if (MathF.Abs(m - q.s) < q.W / 2 + 0.3f || MathF.Abs(m - q.s - q.dx) < q.hw + 0.5f) return true; return false; }
            void Piece(Maker to, float m0, float m1, float ya, float yb, int id, float u0 = 0, float u1 = 1, float v0 = 0, float v1 = 1) { const float e = 0.004f; int U = id % 4, V = 4 - id / 4; Quad(to, m0, m1, ya, yb, 0, (U + u0) / 4 + e, (V + v0) / 5 + e, (U + u1) / 4 - e, (V + v1) / 5 - e, col with { A = u1 - u0 < 0.3f && id == 3 ? 0 : Glow(id) }); }
            void Bare(float m0, float m1, float ya, float yb, Func<int, int> pick) { if (m1 - m0 < 0.02f) return; int k = Math.Max(1, (int)MathF.Round((m1 - m0) / BAY)); float w = (m1 - m0) / k; for (int j = 0; j < k; j++) if (w < 2.2f) Piece(B.facade, m0 + w * j, m0 + w * (j + 1), ya, yb, 3, 0.3f, 0.5f); else { int id = pick(j); Piece(B.facade, m0 + w * j, m0 + w * (j + 1), ya, yb, id); Relief(id, m0 + w * j, m0 + w * (j + 1), ya, yb); } }
            // The ground floor with rooms behind it is put together piece by piece
            void Fronted(float ya, float yb)
            {
                var q = new Dice(b.s + i * 31); float x = 0; foreach (var m in mine)
                {
                    if (m.home) // the picture of a house door has the door cut out; a real one hangs there
                    {
                        float d = m.s + m.dx, x0 = MathF.Max(x, d - 0.9f), wide = MathF.Min(3.2f, L - x0), bw = wide < 3 ? MathF.Min(wide, 1.72f) : 3.2f, cut = bw / 3.2f; const float top = 2.6f; float K(float y) => (y - ya) / (yb - ya); Bare(x, x0, ya, yb, j => j > 0 || q.Next() < 0.7f ? 13 : 15); if (bw >= 3) Relief(12, x0, x0 + bw, ya, yb); else Box(x0 + 0.1f, x0 + bw, 2.6f, 2.7f, 0.55f, col);
                        Piece(B.facade, x0, d - m.hw, ya, yb, 12, 0, 0.105f); Piece(B.facade, d + m.hw, x0 + bw, ya, yb, 12, 0.46f, MathF.Max(0.47f, cut)); Piece(B.facade, d - m.hw, d + m.hw, top, yb, 12, 0.105f, 0.46f, K(top)); Piece(B.facade, d - m.hw, d + m.hw, ya, 0.17f, 12, 0.105f, 0.46f, 0, K(0.17f)); x = x0 + bw;
                        float s = nx, c = nz, w = m.hw * 2; var g = W(d - m.hw, 0.17f, 0); B.door.Raw(new(c * w, 0, -s * w), new(0, top - 0.17f, 0), new(s, 0, c), g, Colors.White);
                    }
                    else // a picture of a shop stands in until the player comes near
                    {
                        float m0 = m.s - m.W / 2, m1 = m.s + m.W / 2; int n2 = Math.Max(1, (int)MathF.Round(m.W / BAY)); var look = LOOKS[m.look]; Bare(x, m0, ya, yb, j => j > 0 ? 13 : 15); for (int j = 0; j < n2; j++) Piece(B.cover, m0 + m.W * j / n2, m0 + m.W * (j + 1) / n2, ya, yb, look[j % 2]); x = m1;
                    }
                }
                Bare(x, L, ya, yb, j => shop ? j > 0 ? 13 : 15 : q.Next() < 0.7f ? 13 : 15);
            }
            if (mine.Length > 0) Fronted(0, FLOOR + KERB);
            for (int f = 0; f <= floors; f++)
            {
                float ya = f == 0 ? 0 : f * FLOOR + KERB, yb = f == floors ? h + 0.95f : (f + 1) * FLOOR + KERB;
                for (int k = 0; k < bays; k++)
                {
                    float x = r.Next(); int id = 3; if (f == floors || face == 2 || narrow) id = boutique ? 18 : 3; else if (boutique) id = face != 1 ? x < 0.75f ? 18 : 19 : f == 0 ? arched ? 16 : 17 : f == 1 && arched ? 16 : 19; else if (office && tall && f > 0) id = 6; else if (f == 0) id = shop && face == 1 ? SHOPS[(int)(x * 8)] : face == 1 ? HOMES[(int)(x * 5)] : x < 0.55f ? 13 : x < 0.72f ? 15 : 3; else if (upper >= 0 && face == 1) id = upper; else if (face == 1) id = x < 0.62f ? PLAIN[trim] : MIXED[r.Pick(6)]; else id = x < 0.4f ? 3 : x < 0.75f ? 0 : x < 0.88f ? 4 : 5;
                    if (f == 0 && mine.Length > 0) continue; int U = id % 4, V = 4 - id / 4; const float e = 0.004f; bool plain = f == floors || face == 2 || narrow || (id == 3 && k % 3 != 1); float u0 = plain ? 0.3f : 0, u1 = plain ? 0.5f : 1, v0 = f == floors ? 0.5f : 0, v1 = f == floors ? 0.75f : 1, m0 = L * k / bays, m1 = L * (k + 1) / bays; Quad(B.facade, m0, m1, ya, yb, 0, (U + u0) / 4 + e, (V + v0) / 5 + e, (U + u1) / 4 - e, (V + v1) / 5 - e, col with { A = plain ? 0 : Glow(id) }); if (!plain) Relief(id, m0, m1, ya, yb);
                }
            }
            if (face != 2 && L > 1.5f) Box(0, L, h + 0.9f, h + 1, 0.1f, GREY);
            if (tall && L > 3 && face != 2) { for (int k = 0; k <= bays; k++) { float m = MathF.Min(L - 0.12f, MathF.Max(0.12f, L * k / bays)); Box(m - 0.1f, m + 0.1f, Made(m) ? FLOOR + KERB : 0, h + 0.9f, 0.24f, office ? CASING : col); } for (int f = 1; f < floors; f++) Box(0, L, f * FLOOR + KERB - 0.16f, f * FLOOR + KERB + 0.06f, 0.14f, office ? CASING : SLAB); } // tower blocks: ribs from the street to the roof
            else if (face == 1 && L > 3 && !boutique)
            {
                if (framed) // a moulded edge on small brackets under the roof, and long and short stones up the corners
                {
                    Box(0, L, h - 0.22f, h - 0.1f, 0.2f, edge); Box(0, L, h - 0.1f, h + 0.06f, 0.3f, edge); int nb = (int)(L / 0.75f); for (int k = 0; k < nb; k++) { float m = L * (k + 0.5f) / nb; Box(m - 0.06f, m + 0.06f, h - 0.44f, h - 0.22f, 0.2f, edge); }
                    if (fancy.Next() < 0.55f) for (int k = 0; k * 0.42f < h - 0.9f; k++) { float w = k % 2 == 0 ? 0.42f : 0.26f, y = 0.2f + k * 0.42f; if (!Made(0.2f) || y > FLOOR) Box(0, w, y, y + 0.36f, 0.055f, edge); if (!Made(L - 0.2f) || y > FLOOR) Box(L - w, L, y, y + 0.36f, 0.055f, edge); }
                }
                var deco = new Dice(b.s + i * 97); for (int f = 1; f <= floors; f++) Box(0, L, f * FLOOR + KERB - 0.1f, f * FLOOR + KERB + 0.05f, 0.08f, f == floors ? GREY : col); if (deco.Next() < 0.6f && !office) for (int k = 0; k <= bays; k++) { const float w = 0.17f; float m = MathF.Min(L - w, MathF.Max(w, L * k / bays)); if (Made(m)) continue; Box(m - w, m + w, 0, deco.Next() < 0.5f && shop ? FLOOR + KERB - 0.1f : h, 0.1f, shop ? STONE : col); }
                for (int f = 1; f < floors; f++) for (int k = 0; k < bays; k++) if (deco.Next() < (shop ? 0.3f : 0.12f) && !(balcony && !shop)) { float m = L * (k + 0.5f) / bays + (deco.Next() - 0.5f) * 0.7f, y = f * FLOOR + KERB + 0.16f; Box(m - 0.42f, m + 0.42f, y, y + 0.56f, 0.36f, CASING); Quad(B.facade, m - 0.42f, m + 0.42f, y, y + 0.56f, 0.37f, (1 + 2.03f / 3.2f) / 4, (3 + 1.1f / 3.2f) / 5, (1 + 2.62f / 3.2f) / 4, (3 + 1.52f / 3.2f) / 5, CASING with { A = 0 }); Box(m - 0.36f, m + 0.36f, y - 0.07f, y, 0.34f, DARK); Box(m + 0.36f, m + 0.4f, y - 0.9f, y, 0.05f, CASING); }
            }
            if (face != 1 || L < 3) continue; var told = new HashSet<Door>(); void Sign(int cell, float m0, float m1, float ya, float yb, float d) { float cu = cell % 4 / 4f, cv = 1 - (cell / 4 + 1) / 16f; Quad(B.signs, m0, m1, ya, yb, d, cu + 0.002f, cv + 0.001f, cu + 0.248f, cv + 0.0615f, default); }
            if (shop)
            {
                int count = Math.Max(1, (int)MathF.Round(L / 5.2f)); for (int k = 0; k < count; k++)
                {
                    float w = L / count, sw = MathF.Min(w - 0.3f, 4.6f), mid = L * (k + 0.5f) / count, d = sw / 2, sh = MathF.Min(1.05f, sw / 4); int name = r.Pick(64); foreach (var o in mine) if (!told.Contains(o) && MathF.Abs(mid - o.s) < o.W / 2 + 0.6f) { told.Add(o); var set = BOARDS[o.kind]; name = set[name % set.Length] + (name > 31 ? 32 : 0); break; } Box(mid - d, mid + d, 2.72f, 2.72f + sh, 0.17f, BACK); Sign(name, mid - d, mid + d, 2.72f, 2.72f + sh, 0.18f);
                    if (r.Next() < 0.55f) // a cloth awning in stripes
                    {
                        var pair = CLOTH[r.Pick(6)]; const float y1 = 2.68f, y0 = 2.24f, o = 1.25f; int m = Math.Max(4, (int)MathF.Round(sw / 0.42f)); var sl = new Vector3(nx * (y1 - y0), o, nz * (y1 - y0)).Normalized(); for (int j = 0; j < m; j++) { var cl = pair[j % 2] with { A = 0.5f }; /* marked as cloth: glass, in the city of tomorrow */ float q0 = mid - d + 2 * d * j / m, q1 = mid - d + 2 * d * (j + 1) / m; Vector3 a0 = W(q0, y0, o), a1 = W(q1, y0, o), b0 = W(q0, y1, 0.02f), b1 = W(q1, y1, 0.02f), dn = new(0, -0.2f, 0); B.trim.Quad(a0, a1, b1, b0, sl, col: cl); B.trim.Quad(b0, b1, a1, a0, -sl, col: cl); B.trim.Quad(a0 + dn, a1 + dn, a1, a0, N, col: cl); B.trim.Quad(a1 + dn, a0 + dn, a0, a1, -N, col: cl); }
                    }
                    if (r.Next() < 0.45f) // a sign that sticks out over the footpath, read from both sides
                    {
                        float m = mid + d * 0.96f, y = floors > 1 ? 3.95f : 3.75f, cu = name % 4 / 4f, cv = 1 - (name / 4 + 1) / 16f; var tt = new Vector3(t2.X, 0, t2.Y); foreach (float s in new[] { 0.05f, -0.05f }) { Vector3 e1 = W(m + s, y, s > 0 ? 1.82f : 0.12f), e0 = W(m + s, y, s > 0 ? 0.12f : 1.82f), up = new(0, 0.42f, 0); B.signs.Quad(e1, e0, e0 + up, e1 + up, tt * MathF.Sign(s), cu + 0.002f, cv + 0.001f, cu + 0.248f, cv + 0.0615f); } Box(m - 0.045f, m + 0.045f, y + 0.01f, y + 0.41f, 1.8f, DARK);
                    }
                    if (floors > 1 && r.Next() < 0.3f) { float y = FLOOR + 2.62f; Box(mid - d * 0.8f, mid + d * 0.8f, y, y + sh * 0.8f, 0.11f, BACK); Sign(r.Pick(64), mid - d * 0.8f, mid + d * 0.8f, y, y + sh * 0.8f, 0.12f); }
                }
            }
            if (balcony && L > 4) for (int f = 1; f < floors; f++)
            {
                float y = f * FLOOR + KERB, m0 = L * 0.06f, m1 = L * (shop ? 0.94f : 0.55f + r.Next() * 0.35f), len = m1 - m0; const float d = 0.95f; Box(m0, m1, y - 0.14f, y, d, SLAB); Quad(B.fence, m0, m1, y, y + 0.95f, d, 0, 0, len, 1, default); var tt = new Vector3(t2.X, 0, t2.Y); foreach (float m in new[] { m0, m1 }) { Vector3 s = W(m, y, 0), e = W(m, y, d), up = new(0, 0.95f, 0); B.fence.Quad(s, e, e + up, s + up, -tt, 0, 0, 1, 1); }
                var own = new Dice(b.s + f * 13 + i); if (own.Next() < 0.4f) { float u = 0.12f + own.Next() * 0.3f, line = y + 2.02f; Box(m0 + len * 0.02f, m0 + len * 0.98f, line, line + 0.012f, 0.6f, DARK); while (u < 0.86f) { float w = (0.35f + own.Next() * 0.75f) / len, high = 0.5f + own.Next() * 0.7f; var cl = WASH[own.Pick(9)]; Vector3 g0 = W(m0 + len * u, line - high, 0.62f), g1 = W(m0 + len * (u + w), line - high, 0.62f), up = new(0, high, 0); B.trim.Quad(g0, g1, g1 + up, g0 + up, N, col: cl); B.trim.Quad(g1, g0, g0 + up, g1 + up, -N, col: cl); u += w + 0.06f / len + own.Next() * 0.12f; } }
                if (own.Next() < 0.5f) for (float u = 0.08f; u < 0.95f; u += (0.5f + own.Next() * 1.1f) / len) { float m = m0 + len * u; var g = W(m, y, d - 0.27f); var cl = own.Next() < 0.7f ? CLAY : CASING; B.box.Raw(tt * 0.22f, new(0, 0.22f, 0), N * 0.22f, g - tt * 0.11f, cl); B.bushes.Add((g.X + nx * 0.11f, g.Z + nz * 0.11f, 0.2f + own.Next() * 0.13f, y + 0.18f)); }
            }
        }
        { int k = B.wall.v.Count; for (int i = 0; i < n; i++) { var q = P(i); B.wall.v.Add(new(q.X, h, q.Y)); B.wall.n.Add(Vector3.Up); B.wall.c.Add(GREY); } foreach (int q in b.t) B.wall.i.Add(k + q); }
        float cx = 0, cz = 0; for (int i = 0; i < n; i++) { cx += P(i).X / n; cz += P(i).Y / n; }
        if (Inside(b.p, cx, cz)) { float s = (1.3f + r.Next()) * (tall ? 1.8f : 1); bool room = r.Next() < 0.6f || tall; if (room) B.wall.Box(cx - s, h, cz - s, cx + s, h + 2.5f, cz + s, col); B.tank.Put(cx + (r.Next() - 0.5f) * 2, room && r.Next() < 0.7f ? h + 2.5f : h, cz + (r.Next() - 0.5f) * 2, 0, 0.8f + r.Next() * 0.5f, Colors.White); }
        var top = new Dice(b.s ^ 777); for (int i = 0; i < n; i++) if (b.e[i] == 1)
        {
            Vector2 a = P(i), c = P(i + 1); float L = a.DistanceTo(c); if (L < 4) continue; float nx = (c.Y - a.Y) / L, nz = -(c.X - a.X) / L; Vector2 On(float u, float v) => new(c.X + (a.X - c.X) * u - nx * v, c.Y + (a.Y - c.Y) * u - nz * v); if (!tall) for (int k = 0; k < L / 6; k++) if (top.Next() < 0.45f) { var q = On(0.1f + top.Next() * 0.8f, 0.5f); B.dish.Put(q.X, h + 0.95f, q.Y, 2.2f + q.X % 1 * 0.3f, 0.85f + top.Next() * 0.3f, Colors.White); }
            if (shop && floors > 1 && !tall && L > 7 && top.Next() < 0.22f) { float w = MathF.Min(L * 0.8f, 9.6f), hh = w / 4, y = h + 1.5f, u0 = 0.5f - w / 2 / L, u1 = 0.5f + w / 2 / L, cu, cv; int cell = top.Pick(64); cu = cell % 4 / 4f; cv = 1 - (cell / 4 + 1) / 16f; Vector2 p = On(u0, 0.35f), q = On(u1, 0.35f), p2 = On(u0, 0.42f), q2 = On(u1, 0.42f); Vector3 V(Vector2 s, float up) => new(s.X, y + up, s.Y); B.signs.Quad(V(p, 0), V(q, 0), V(q, hh), V(p, hh), new(nx, 0, nz), cu + 0.002f, cv + 0.001f, cu + 0.248f, cv + 0.0615f); B.wall.Quad(V(q2, 0), V(p2, 0), V(p2, hh), V(q2, hh), new(-nx, 0, -nz), col: BACK); for (int k = 0; k < 4; k++) { var g = On(u0 + (u1 - u0) * (k + 0.5f) / 4, 0.6f); B.wall.Box(g.X - 0.05f, h, g.Y - 0.05f, g.X + 0.05f, y + hh * 0.8f, g.Y + 0.05f, BACK); } }
        }
    }

    // Which picture stands in for each kind of shop from far away, and which boards suit it
    static readonly Dictionary<string, int[]> LOOKS = new() { ["kirana"] = new[] { 10, 10 }, ["salon"] = new[] { 8, 6 }, ["cafe"] = new[] { 14, 14 }, ["boutique"] = new[] { 16, 17 }, ["office"] = new[] { 6, 6 }, ["gadgets"] = new[] { 8, 8 } };
    static readonly Dictionary<string, int[]> BOARDS = new() { ["kirana"] = new[] { 0, 21 }, ["cafe"] = new[] { 1, 18, 24, 10 }, ["salon"] = new[] { 28, 14 }, ["boutique"] = new[] { 5, 7, 17, 16 }, ["office"] = new[] { 26, 30, 14 }, ["gadgets"] = new[] { 11, 8 }, ["pharmacy"] = new[] { 3 }, ["arcade"] = new[] { 30, 16 }, ["darshini"] = new[] { 4, 9 }, ["jewels"] = new[] { 25 }, ["gym"] = new[] { 22 }, ["clinic"] = new[] { 19 }, ["police"] = new[] { 26 } };
    static float Hump(float d) => MathF.Abs(d) < 1.4f ? 0.05f * (1 + MathF.Cos(MathF.PI * d / 1.4f)) : 0;
    public static Kit Make(Square t)
    {
        var B = new Kit(); foreach (var g in t.flat[ASPHALT]) B.asphalt.Flat(g, 0, 3.4f); foreach (var g in t.flat[FOOT]) B.foot.Flat(g, KERB, 2.4f); foreach (var g in t.flat[PLOT]) B.plot.Flat(g, KERB - 0.01f, 3); foreach (var g in t.flat[GREEN]) B.green.Flat(g, KERB - 0.01f, 4); foreach (var l in t.line[KERBS]) B.kerb.Ribbon(l, 0.1f, -0.02f, KERB + 0.03f, 2);
        foreach (var g in t.flat[MEDIAN]) { B.plot.Flat(g, 0.3f, 3); var q = g.r[0]; var rr = new Dice((int)(q[0] * 100 + q[1] * 100)); float x0 = 1e9f, x1 = -1e9f, z0 = 1e9f, z1 = -1e9f; for (int i = 0; i < q.Length; i += 2) { x0 = MathF.Min(x0, q[i]); x1 = MathF.Max(x1, q[i]); z0 = MathF.Min(z0, q[i + 1]); z1 = MathF.Max(z1, q[i + 1]); } for (float k = (x1 - x0 + z1 - z0) / 0.6f; k > 0; k--) { float x = x0 + rr.Next() * (x1 - x0), z = z0 + rr.Next() * (z1 - z0); if (Inside(q, x, z)) B.bushes.Add((x, z, 0.75f + rr.Next() * 0.5f, 0.25f)); } foreach (var r in g.r) B.median.Ribbon(r, 0.1f, -0.02f, 0.36f, 2, closed: true); }
        foreach (var b in t.house) Build(b, B);
        foreach (var (c, l) in t.wall) { B.wall.Ribbon(l, 0.09f, 0, 1.55f, 2, FENCES[c % 8]); B.wall.Ribbon(l, 0.14f, 1.55f, 1.63f, 2, SLAB); var q = new Dice((int)(l[0] * 100 + l[1] * 100)); for (int i = 0; i + 3 < l.Length; i += 2) { float L = U.Hyp(l[i + 2] - l[i], l[i + 3] - l[i + 1]); for (float d = 0.8f; d < L - 0.6f; d += 1.3f + q.Next() * 2.6f) if (q.Next() < 0.6f) B.bushes.Add((l[i] + (l[i + 2] - l[i]) * d / L, l[i + 1] + (l[i + 3] - l[i + 1]) * d / L, 0.85f + q.Next() * 0.6f, q.Next() < 0.7f ? 1.05f : KERB)); } }
        foreach (var l in t.line[DOOR]) { float ax = l[0], az = l[1], bx = l[^2], bz = l[^1], w = U.Hyp(bx - ax, bz - az) / 2, yaw = MathF.Atan2(-(bz - az), bx - ax), s = MathF.Sin(yaw), c = MathF.Cos(yaw); if (w < 0.1f) continue; B.gate.Raw(new(c * w, 0, -s * w), new(0, 1.7f, 0), new(s, 0, c), new(ax, KERB, az), Colors.White); B.gate.Raw(new(-c * w, 0, s * w), new(0, 1.7f, 0), new(-s, 0, -c), new(bx, KERB, bz), Colors.White); foreach (var (x, z) in new[] { (ax, az), (bx, bz) }) { B.wall.Box(x - 0.17f, 0, z - 0.17f, x + 0.17f, 1.95f, z + 0.17f, SLAB); B.wall.Box(x - 0.22f, 1.95f, z - 0.22f, x + 0.22f, 2.03f, z + 0.22f, SLAB); } }
        foreach (var l in t.line[FENCE]) B.fence.Ribbon(l, 0.01f, KERB, 1.35f, 1.2f, top: false); foreach (var l in t.line[BANK]) { B.median.Ribbon(l, 0.22f, -1.6f, 0.5f, 2); B.fence.Ribbon(l, 0.01f, 0.5f, 1.45f, 1.2f, top: false); }
        // Paint on the road
        void Line(float x0, float z0, float x1, float z1, float half) { float L = U.Hyp(x1 - x0, z1 - z0), ox = (z1 - z0) / L * half, oz = -(x1 - x0) / L * half; const float y = 0.02f; B.marks.Quad(new(x1 + ox, y, z1 + oz), new(x0 + ox, y, z0 + oz), new(x0 - ox, y, z0 - oz), new(x1 - ox, y, z1 - oz), Vector3.Up, x0, z0, x0 + L, z0 + half * 2); }
        void Along(float[] l, float on, float off, float half) { float carry = 0; for (int i = 0; i + 3 < l.Length; i += 2) { float x0 = l[i], z0 = l[i + 1], dx = l[i + 2] - x0, dz = l[i + 3] - z0, L = U.Hyp(dx, dz); if (L < 0.05f) continue; for (float d = -carry; d < L; d += on + off) { float a = MathF.Max(0, d), b = MathF.Min(L, d + on); if (b > a + 0.05f) Line(x0 + dx * a / L, z0 + dz * a / L, x0 + dx * b / L, z0 + dz * b / L, half); } carry = (L + carry) % (on + off); } }
        foreach (var l in t.line[DASH]) Along(l, 2, 3, 0.06f); foreach (var l in t.line[SOLID]) Along(l, 1e6f, 1, 0.05f); foreach (var q in t.zebra) { float s = MathF.Sin(q[2]), c = MathF.Cos(q[2]), w = q[3]; for (float d = -w / 2 + 0.5f; d < w / 2 - 0.2f; d++) { float x = q[0] + c * d, z = q[1] - s * d; Line(x - s * 1.5f, z - c * 1.5f, x + s * 1.5f, z + c * 1.5f, 0.25f); } }
        foreach (var q in t.hump) { float s = MathF.Sin(q[2]), c = MathF.Cos(q[2]), w = q[3] / 2 - 0.1f; Vector3 At(float d, float k) => new(q[0] + s * d + c * k, 0.012f + Hump(d), q[1] + c * d - s * k); for (int i = 0; i < 8; i++) { float d0 = -1.4f + i * 0.35f, d1 = d0 + 0.35f, sl = (Hump(d1) - Hump(d0)) / 0.35f; B.median.Quad(At(d0, -w), At(d0, w), At(d1, w), At(d1, -w), new Vector3(-sl * s, 1, -sl * c).Normalized(), 0, 0, w, 0.2f); } }
        foreach (var q in t.pole) { B.pole.Put(q[0], KERB, q[1], q[2], 1, Colors.White); if (q.Length > 3) Wires(B.wire, q); } return B;
    }
    static readonly (float dx, float y, float sag)[] WIRES = { (-0.75f, 8.1f, 0.5f), (0, 8.1f, 0.55f), (0.75f, 8.1f, 0.5f), (-0.55f, 7.36f, 0.7f), (0.55f, 7.36f, 0.75f), (0.1f, 6.2f, 0.9f), (0.12f, 6.05f, 1.15f) };
    static void Wires(Maker o, float[] q) { foreach (var (dx, y, sag) in WIRES) { Vector2 A = new(q[3] + MathF.Cos(q[5]) * dx, q[4] - MathF.Sin(q[5]) * dx), B = new(q[0] + MathF.Cos(q[2]) * dx, q[1] - MathF.Sin(q[2]) * dx); Vector3 P(float t) { var g = A.Lerp(B, t); return new(g.X, y - 4 * sag * t * (1 - t), g.Y); } for (int s = 0; s < 7; s++) { Vector3 a = P(s / 7f), b = P((s + 1) / 7f), d = (b - a).Normalized(); int k = o.v.Count; o.v.AddRange(new[] { a, b, b, a }); for (int i = 0; i < 4; i++) o.n.Add(d); o.u.AddRange(new Vector2[] { new(-1, 0), new(-1, 0), new(1, 0), new(1, 0) }); o.i.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 }); } } }
}
