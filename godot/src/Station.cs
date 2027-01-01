using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// The stations of the metro, as places to walk into: stairs from the footpath, a hall over the road with tickets and gates, and two platforms above it.
// Each is drawn on paper in its own measure, u across and w along, with the stairs from the street at the side e; turned half round it fits any street.
public sealed partial class Metro
{
    public const float P = TOP + 1.17f, HALL = 4.95f, HW = 8.8f, HL = 38, EDGE = 3.6f, PSD = 3.74f, GATE = 7, Z0 = -13, Z1 = 22, SB = 3.5f, ST = -8.1f, SI = 6, SM = 7.1f, SO = 8.6f, SW = 2.6f; const int UPS = 28, UPI = 38; public static readonly float[] LANES = { -5.2f, -4.1f, -3, -1.9f, 1.9f, 3, 4.1f, 5.2f }; const float CABIN = 0.55f;
    public sealed class Stn
    {
        public int i, e, dir; public string name; public float d, yaw, S, C, ua = 9.6f, foot, top, land, ground; public Vector2 c; public bool flip; public readonly Walls.Seg[] flaps = new Walls.Seg[8]; public readonly float[] lane = new float[8], swing = new float[8]; public readonly List<Walls.Seg>[] gates = { new(), new() }; public readonly float[] open = new float[2]; public Node3D node; public Label3D[] due = new Label3D[8];
        public (float u, float w) In(float x, float z) { x -= c.X; z -= c.Y; return (x * C - z * S, x * S + z * C); } public Vector2 Out(float u, float w) => new(c.X + C * u + S * w, c.Y - S * u + C * w); public float ub => ua + SW; public void Turn(float y) { yaw = y; S = MathF.Sin(y); C = MathF.Cos(y); }
        public int Side(int way) => way > 0 == flip ? -1 : 1; // at which side of the station the trains of this direction stop: 1 is towards +u
        public Transform3D At => new(new Basis(Vector3.Up, yaw), new(c.X, 0, c.Y)); public Vector3 Door => Pos(e * (ua + SW / 2), foot + dir * 1.3f, ground); public Vector3 Pos(float u, float w, float y) { var p = Out(u, w); return new(p.X, y, p.Y); }
    }
    public readonly List<Stn> stns = new(); Walls walls; Land ground;
    // The line runs dead straight where there is a platform beside it
    void Straight() { foreach (var s in stops) { var (c, _) = At(s.d); var a = At(s.d - 42).p; var b = At(s.d + 42).p; var u = (b - a).Normalized(); for (int i = 0; i < line.Length; i++) { float k = MathF.Abs(cum[i] - s.d); if (k > 75) continue; var on = a + u * (line[i] - a).Dot(u); float m = U.Clamp((75 - k) / 30, 0, 1); line[i] = line[i].Lerp(on, m * m * (3 - 2 * m)); } } for (int i = 1; i < line.Length; i++) cum[i] = cum[i - 1] + line[i].DistanceTo(line[i - 1]); L = cum[^1]; foreach (var s in stops) { var (c, _) = At(s.d); var t = new Stn { i = stns.Count, name = s.name, d = s.d, c = c }; t.Turn(U.YawOf(At(s.d - 30).p, At(s.d + 30).p)); stns.Add(t); } }
    public bool InHall(float x, float z) { foreach (var s in stns) { if (MathF.Abs(x - s.c.X) > 30 || MathF.Abs(z - s.c.Y) > 30) continue; var (u, w) = s.In(x, z); if (MathF.Abs(u) < 10.4f && MathF.Abs(w) < 24) return true; } return false; }
    // Where a house of the old map reaches into a platform, its wall moves back to the edge
    public Vector3 Aside(Vector3 p) { if (p.X is > -200 or < -320 || p.Z is > -840 or < -960) return p; var s = stns[1]; var (u, w) = s.In(p.X, p.Z); float a = MathF.Abs(u); if (a is < 7.2f or > 9.06f || MathF.Abs(w) > 46) return p; var o = s.Out(MathF.Sign(u) * (9.06f + (a - 7.2f) * 0.02f), w); return new(o.X, p.Y, o.Y); }
    // Trees, poles and wires make room for the halls
    public void Clear(Wide w) { foreach (var s in stns) { var (ci, cj) = Wide.At(s.c.X, s.c.Y); for (int i = ci - 1; i <= ci + 1; i++) for (int j = cj - 1; j <= cj + 1; j++) if (w.squares.TryGetValue((i, j), out var q)) { q.tree.RemoveAll(t => InHall(t[0], t[1])); q.wild.RemoveAll(t => InHall(t[0], t[1])); for (int k = 0; k < q.pole.Count; k++) { var t = q.pole[k]; if (t.Length < 6) continue; for (float m = 0; m <= 1; m += 0.1f) if (InHall(Mathf.Lerp(t[0], t[3], m), Mathf.Lerp(t[1], t[4], m))) { q.pole[k] = t[..3]; break; } } q.pole.RemoveAll(t => InHall(t[0], t[1])); } } }
    // Where the stairs meet the street: the best free strip beside the hall, tried on both sides and in both directions
    public void Settle(Land l)
    {
        ground = l; walls = l.walls; foreach (var s in stns)
        {
            float yaw = s.yaw, best = 1e9f; (bool f, int e, int dir, float ua, float land) pick = default; foreach (bool f in new[] { false, true })
            {
                s.Turn(f ? yaw + MathF.PI : yaw); float pen = 0; foreach (var (kind, p, _, a, b) in pillars) { var (u, w) = s.In(p.X, p.Y); if (MathF.Abs(u) > 1 || MathF.Abs(w) > 40) continue; if (MathF.Abs(w - GATE) < 1.6f) pen += 40; if (kind == 2 && (MathF.Abs(w - SB - 2) < 3 || MathF.Abs(w - ST) < 2)) pen += 6; if (w > 18.5f && w < 23) pen += 5; }
                foreach (int e in new[] { -1, 1 }) foreach (int dir in new[] { 1, -1 }) for (float ua = 9.3f; ua < 11.3f; ua += 0.5f) for (float ld = 10; ld <= 19.5f; ld += 0.5f) { float top = ld + dir * 1.3f, foot = top + dir * 8.7f, bad = pen + (ua - 9.3f) * 0.6f; for (float w = 0; w < 10.6f && bad < best; w += 0.4f) for (float u = ua + 0.1f; u < ua + 2.6f; u += 0.5f) { var p = s.Out(e * u, top + dir * w); if (l.OnRoad(p.X, p.Y)) bad += w > 5 ? 3 : 1; if (l.walls.Blocked(p.X, p.Y, 0.3f)) bad += 4; } if (bad < best) { best = bad; pick = (f, e, dir, ua, ld); } }
            }
            s.flip = pick.f; s.Turn(pick.f ? yaw + MathF.PI : yaw); (s.e, s.dir, s.ua, s.land) = (pick.e, pick.dir, pick.ua, pick.land); s.top = s.land + s.dir * 1.3f; s.foot = s.top + s.dir * 8.7f; s.ground = l.Foot(s.Out(s.e * (s.ua + 1.3f), s.foot + s.dir * 0.6f).X, s.Out(s.e * (s.ua + 1.3f), s.foot + s.dir * 0.6f).Y); if (OS.GetCmdlineUserArgs().Contains("--metrosite")) GD.Print($"{s.name}: score {best:0.0} flip {s.flip} side {s.e} dir {s.dir} ua {s.ua} landing {s.land} foot {s.foot} ground {s.ground:0.00} door {s.Door}"); if (OS.GetCmdlineUserArgs().Contains("--metrosite")) for (int k = -1; k < 2; k += 2) { string row = ""; for (float w = -37.5f; w < 38; w += 1.5f) { float n = 9.9f; for (float u = 9.8f; u > 3.5f; u -= 0.3f) { var p = s.Out(k * u, w); if (walls.Blocked(p.X, p.Y, 0.05f, 5)) n = u; } row += n < 9.9f ? $"{n:0.0} " : ". "; } GD.Print($"   {(k > 0 ? "+" : "-")} side, tall things from: {row}"); } Walls_(s);
        }
    }
    void Walls_(Stn s)
    {
        Walls.Seg Add(float u0, float w0, float u1, float w1, int lv, float h = 3, float r = 0, bool open = false) { var a = s.Out(u0, w0); var b = s.Out(u1, w1); return walls.Add(a.X, a.Y, b.X, b.Y, r, h, lv, open); }
        int e = s.e; float ia = e * s.ua, ib = e * s.ub, far = s.land - s.dir * 1.3f, lo = MathF.Min(far, s.top), hi = MathF.Max(far, s.top); foreach (int lv in new[] { 0, 50 }) { Add(ia, s.foot, ia, s.top, lv); Add(ib, s.foot, ib, far, lv); Add((ia + ib) / 2, s.foot, (ia + ib) / 2, s.top + s.dir * 0.5f, lv, 1, 0.04f); } Add(ia, s.top, ib, s.top, 0); Add(e * HW, far, ib, far, 50); Add(e * HW, s.top, ia, s.top, 50);
        Add(-e * HW, Z0, -e * HW, Z1, 50); Add(e * HW, Z0, e * HW, lo, 50); Add(e * HW, hi, e * HW, Z1, 50); Add(-HW, Z0, HW, Z0, 50); Add(-HW, Z1, HW, Z1, 50);
        foreach (var (kind, p, yaw, a, b) in pillars) foreach (float o in kind == 1 ? new[] { 0f } : new[] { a, -b }) { var (u, w) = s.In(p.X + MathF.Cos(yaw) * o, p.Y - MathF.Sin(yaw) * o); if (MathF.Abs(u) < HW && w > Z0 && w < Z1) Add(u, w, u, w, 50, 10, kind == 1 ? 0.95f : 0.75f); }
        foreach (int k in new[] { -1, 1 })
        {
            foreach (int lv in new[] { 50, 51 }) { Add(k * SI, SB, k * SI, ST, lv); Add(k * SM, SB, k * SM, ST, lv, 1.1f); Add(k * SO, SB, k * SO, ST, lv); } Add(k * SI, ST, k * SO, ST, 50); Add(k * SI, SB, k * SO, SB, 51); // stairs inside
            Add(k * 1.35f, GATE, k * 1.35f, GATE, 50, 1.1f, 0.14f); Add(0, GATE, k * 1.35f, GATE, 50, 1.3f); Add(k * 5.75f, GATE, k * HW, GATE, 50, 1.3f); foreach (float u in new[] { 1.35f, 2.45f, 3.55f, 4.65f, 5.75f }) Add(k * u, GATE - 0.75f, k * u, GATE + 0.75f, 50, 1.05f, 0.13f); // gates
            Add(k * HW, -HL, k * HW, HL, 51); Add(k * EDGE, -HL, k * HW, -HL, 51); Add(k * EDGE, HL, k * HW, HL, 51); var g = s.gates[k > 0 ? 1 : 0]; float was = -HL; for (int q = 0; q < 12; q++) { float c = -29.7f + 5.4f * q; Add(k * PSD, was, k * PSD, c - 0.85f, 51, 1.35f); g.Add(Add(k * PSD, c - 0.85f, k * PSD, c + 0.85f, 51, 1.35f)); was = c + 0.85f; } Add(k * PSD, was, k * PSD, HL, 51, 1.35f);
            foreach (float w in BENCH) Add(k * 8.15f, w - 0.9f, k * 8.15f, w + 0.9f, 51, 0.5f, 0.26f);
        }
        for (int k = 0; k < 8; k++) s.flaps[k] = Add(LANES[k] - 0.4f, GATE, LANES[k] + 0.4f, GATE, 50, 1); Add(-6, 19.4f, -1.5f, 19.4f, 50, 1.1f); Add(-6, 19.4f, -6, Z1, 50, 3); Add(-1.5f, 19.4f, -1.5f, Z1, 50, 3); Add(2.2f, 21.6f, 5.6f, 21.6f, 50, 2); Add(-0.9f, 9.2f, 0.9f, 9.2f, 50, 1.2f, 0.45f); Add(-5.2f, Z0 + 1.6f, -1.6f, Z0 + 1.6f, 50, 1.1f); foreach (float u in new[] { -5.2f, -1.6f }) Add(u, Z0, u, Z0 + 1.6f, 50, 1.1f);
        foreach (int k in new[] { -1, 1 }) foreach (float u in new[] { 3.1f, 4 }) Add(k * u, 9.2f, k * u, 9.2f, 50, 2.1f, 0.07f);
    }
    static readonly float[] BENCH = { -31, -22, -14, 9, 18, 27 };
    // --- How high the floor is, and on which storey somebody is: 50 from the street stairs to the hall, 51 the platforms and the upper half of the stairs, 52 in a train
    bool OnStreet(Stn s, float u, float w, float m = 0) { u *= s.e; float a = MathF.Min(s.foot, s.top), b = MathF.Max(s.foot, s.top); return u > s.ua - m && u < s.ub + m && w >= a && w <= b; } bool OnLanding(Stn s, float u, float w) { u *= s.e; return u > HW - 0.1f && u < s.ub + 0.1f && MathF.Abs(w - s.land) < 1.45f; } static bool OnInner(float u, float w, float m = 0) { u = MathF.Abs(u); return u > SI - m && u < SO + m + 0.2f && w > ST && w < SB; }
    static float InnerY(float u, float w) { float t = (SB - w) / (SB - ST); return HALL + (P - HALL) * (MathF.Abs(u) < SM ? t : MathF.Ceiling(t * UPI) / UPI); } static float StreetY(Stn s, float w) { float t = (s.foot - w) / (s.foot - s.top); return s.ground + (HALL - s.ground) * MathF.Min(1, MathF.Ceiling(t * UPS) / UPS); }
    public Stn Near_(float x, float z, float r = 48) { foreach (var s in stns) if (MathF.Abs(x - s.c.X) < r && MathF.Abs(z - s.c.Y) < r) return s; return null; }
    public float? Height(float x, float z, int lv)
    {
        if (lv == 52) return P; if (Near_(x, z) is not Stn s) return null; var (u, w) = s.In(x, z); if (lv is 0 or 50 && OnStreet(s, u, w)) return StreetY(s, w); if (lv < 50) return null; if (OnInner(u, w)) return InnerY(u, w); if (lv == 51) return MathF.Abs(u) < 9.2f && MathF.Abs(w) < HL + 0.4f ? P : null; return MathF.Abs(u) < HW + 0.1f && w > Z0 - 0.2f && w < Z1 + 0.2f || OnLanding(s, u, w) ? HALL : null;
    }
    public int? Level(float x, float z, float y)
    {
        if (y < 0.7f) return null; if (y > P - 1.2f && y < P + 3 && Aboard(x, z) != null) return 52; if (Near_(x, z) is not Stn s) return null; var (u, w) = s.In(x, z); float a = MathF.Abs(u); if (y > 8.2f) return y < P + 4 && a < 9 && MathF.Abs(w) < HL + 0.3f ? 51 : null; if (y > HALL + 2.9f && !OnInner(u, w, 0.3f)) return null; return a < HW + 0.1f && w > Z0 - 0.2f && w < Z1 + 0.2f && y > 3.5f || OnInner(u, w, 0.3f) && y > 3.5f || OnLanding(s, u, w) && y > 3.5f || y > s.ground + 0.62f && OnStreet(s, u, w, 0.25f) ? 50 : null;
    }
    // --- The way from any spot in a station to any other, one corner at a time, for officers and passengers. Null: straight on
    enum Zone { Street, Stair, Hall, Paid, Up, Platform } (Zone z, int k) Where_(Stn s, float x, float z, float y, int lv) { var (u, w) = s.In(x, z); int k = u < 0 ? -1 : 1; if (lv < 50) return (Zone.Street, 0); if (lv == 51 && !OnInner(u, w)) return (Zone.Platform, k); if (OnInner(u, w)) return (Zone.Up, k); if (OnStreet(s, u, w) || OnLanding(s, u, w)) return (Zone.Stair, 0); return (w > GATE ? Zone.Hall : Zone.Paid, 0); }
    public Vector2? Way(float x, float z, float y, int lv, float tx, float tz, int tl)
    {
        if (lv < 50 && tl < 50 || lv == 52 || tl == 52 && lv < 50) return null; var s = Near_(x, z, 90) ?? Near_(tx, tz, 90); if (s == null) return null; var a = Where_(s, x, z, y, lv); var b = tl >= 50 && Near_(tx, tz) == s ? Where_(s, tx, tz, tl == 51 ? P : HALL, tl == 52 ? 51 : tl) : (Zone.Street, 0); if (a == b) return null; var (u, w) = s.In(x, z); float mid = s.e * (s.ua + 0.7f), lane = u < 0 ? -5.2f : 5.2f; Vector2 Go(float q, float r) => s.Out(q, r);
        if (a.z == Zone.Platform) return MathF.Abs(u) > 5.6f && w > SB - 0.5f ? Go(a.k * 5, w) : MathF.Abs(u) > 7.3f ? Go(a.k * 7.85f, ST + 1.5f) : w > ST - 0.8f ? Go(a.k * 5, ST - 1.4f) : Go(a.k * 7.85f, ST - 1.4f);
        if (a.z == Zone.Up) { bool rise = b.Item1 == Zone.Platform && b.Item2 == a.k; return Go(u, rise ? ST - 1.2f : SB + 1.3f); }
        if (a.z == Zone.Paid) { if (b.Item1 >= Zone.Up) { float q = b.Item2 * 6.55f; return w < SB ? MathF.Abs(u) > 5.2f ? Go(b.Item2 * 5, w) : Go(b.Item2 * 5, SB + 1.6f) : MathF.Abs(u - q) > 0.5f ? Go(q, SB + 1.3f) : Go(q, SB - 1.5f); } return MathF.Abs(u - lane) > 0.3f || w < GATE - 1.4f ? Go(lane, GATE - 1.1f) : Go(lane, GATE + 1.3f); }
        if (a.z == Zone.Hall) { if (b.Item1 >= Zone.Paid) return MathF.Abs(u - lane) > 0.3f ? Go(lane, MathF.Max(GATE + 1.3f, MathF.Min(w, 10.4f))) : Go(lane, GATE - 1.3f); return MathF.Abs(w - s.land) > 1 || u * s.e < 6 ? Go(s.e * 7.6f, s.land) : Go(mid, s.land); }
        if (a.z == Zone.Stair) { if (b.Item1 > Zone.Stair) return OnLanding(s, u, w) ? Go(s.e * 7.4f, s.land) : Go(mid, s.land); return OnLanding(s, u, w) && MathF.Abs(u - mid) > 0.3f ? Go(mid, s.land) : Go(mid, s.foot + s.dir * 1.5f); }
        return MathF.Abs(u - mid) < 0.45f && (w - s.foot) * s.dir < 2 && (w - s.foot) * s.dir > -3 ? Go(mid, s.land) : Go(mid, s.foot + s.dir * 1.4f);
    }
}
