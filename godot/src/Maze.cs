using Godot; using System; using System.Collections.Generic;
namespace Namma;

// The way round tables, counters and partitions: a room as a grid, and how far every square is from where somebody wants to be.
public sealed class Maze
{
    const float G = 0.3f, BODY = 0.26f; readonly Land land; readonly Room r; readonly int nx, nz; readonly Dictionary<int, bool[]> open = new(); bool vault; sealed class Field { public int lv, goal; public ushort[] d; public long used; } readonly List<Field> fields = new(); long clock; readonly Queue<int> queue = new();
    public Maze(Land l, Room room) { land = l; r = room; nx = (int)MathF.Ceiling(r.w * 2 / G) + 1; nz = (int)MathF.Ceiling(r.d / G) + 1; }
    Vector2 At(int c) => r.World(-r.w + c % nx * G, -(c / nx) * G); int Cell(float x, float z) { var q = r.Local(x, z); return Math.Clamp((int)MathF.Round((q.X + r.w) / G), 0, nx - 1) + Math.Clamp((int)MathF.Round(-q.Y / G), 0, nz - 1) * nx; }
    // Storeys 10 and up are the same rooms measured for the player, who is a little wider
    bool[] Open(int lv) { bool now = r.vaultWall?.open ?? false; if (now != vault) { vault = now; open.Clear(); fields.Clear(); } if (open.TryGetValue(lv, out var o)) return o; int was = land.walls.Floor; land.walls.Floor = lv % 10; o = new bool[nx * nz]; for (int i = 0; i < o.Length; i++) { var p = At(i); o[i] = !land.walls.Blocked(p.X + 0.004f, p.Y + 0.003f, lv > 9 ? 0.29f : BODY, 0.4f); } land.walls.Floor = was; return open[lv] = o; }
    // The open square nearest a point, on the same side of any thin wall if there is one
    int Free(bool[] o, float px, float pz) { int c = Cell(px, pz); bool See(int k) { var m = At(k); return land.walls.Clear(px, pz, m.X, m.Y, 0.4f) >= 0.99f; } if (o[c] && See(c)) return c; int spare = o[c] ? c : -1; int x = c % nx, z = c / nx; for (int k = 1; k < 7; k++) { int best = -1, bd = 999; for (int a = -k; a <= k; a++) for (int b = -k; b <= k; b++) { if (Math.Max(Math.Abs(a), Math.Abs(b)) != k) continue; int u = x + a, v = z + b; if (u < 0 || v < 0 || u >= nx || v >= nz || !o[u + v * nx]) continue; int d = a * a + b * b; if (d < bd) { if (!See(u + v * nx)) { if (spare < 0) spare = u + v * nx; continue; } bd = d; best = u + v * nx; } } if (best >= 0) return best; } return spare; }
    Field To(bool[] o, int lv, int goal) { clock++; foreach (var q in fields) if (q.lv == lv && q.goal == goal) { q.used = clock; return q; } Field f; if (fields.Count < 6) fields.Add(f = new Field { d = new ushort[nx * nz] }); else { f = fields[0]; foreach (var q in fields) if (q.used < f.used) f = q; } f.lv = lv; f.goal = goal; f.used = clock; Array.Fill(f.d, ushort.MaxValue); f.d[goal] = 0; queue.Clear(); queue.Enqueue(goal); while (queue.TryDequeue(out int c)) { int x = c % nx, z = c / nx; ushort n = (ushort)(f.d[c] + 1); void Try(int u, int v) { if (u < 0 || v < 0 || u >= nx || v >= nz) return; int k = u + v * nx; if (o[k] && f.d[k] > n) { f.d[k] = n; queue.Enqueue(k); } } Try(x + 1, z); Try(x - 1, z); Try(x, z + 1); Try(x, z - 1); } return f; }
    bool Straight(float ax, float az, float bx, float bz) { float d = MathF.Max(1e-4f, U.Hyp(bx - ax, bz - az)), sx = (bz - az) / d * 0.25f, sz = -(bx - ax) / d * 0.25f; return land.walls.Clear(ax + sx, az + sz, bx + sx, bz + sz, 0.4f) >= 0.99f && land.walls.Clear(ax - sx, az - sz, bx - sx, bz - sz, 0.4f) >= 0.99f; }
    public string Show(int lv) { var o = Open(lv); var s = new System.Text.StringBuilder(); for (int z = nz - 1; z >= 0; z--) { for (int x = 0; x < nx; x++) s.Append(o[x + z * nx] ? "." : "#"); s.Append("\n"); } return s.ToString(); }
    // Can the player walk here from the door (or, upstairs, from the top of the stairs)?
    public bool Reached(float x, float z, int lv) { var from = lv > 0 ? r.World((r.stairs[0] + r.stairs[1]) / 2, -(r.stairs[3] + MathF.Sign(r.stairs[3] - r.stairs[2]) * 0.5f)) : r.World(r.dx, -1.2f); int was = land.walls.Floor; land.walls.Floor = lv; try { var o = Open(lv + 10); int g = Free(o, from.X, from.Y), c = Cell(x, z); return g < 0 || o[c] && To(o, lv + 10, g).d[c] != ushort.MaxValue; } finally { land.walls.Floor = was; } }
    // The next point to make for on the way from (x, z) to (tx, tz) on this storey
    public Vector2 Next(float x, float z, float tx, float tz, int lv)
    {
        int was = land.walls.Floor; land.walls.Floor = lv; try
        {
            if (Straight(x, z, tx, tz)) return new(tx, tz); var o = Open(lv); int a = Free(o, x, z), g = Free(o, tx, tz); if (a < 0 || g < 0) return new(tx, tz); var f = To(o, lv, g); if (f.d[a] == ushort.MaxValue) return new(tx, tz); var best = At(a); int c = a; for (int i = 0; i < 16 && f.d[c] > 0; i++) { int cx = c % nx, cz = c / nx, n = c; int low = f.d[c] * 10; for (int u = -1; u <= 1; u++) for (int v = -1; v <= 1; v++) { int p = cx + u, q = cz + v; if (u == 0 && v == 0 || p < 0 || q < 0 || p >= nx || q >= nz) continue; int k = p + q * nx; if (!o[k] || u != 0 && v != 0 && (!o[cx + u + cz * nx] || !o[cx + (cz + v) * nx])) continue; int s = f.d[k] * 10 + (u != 0 && v != 0 ? 0 : 1); if (f.d[k] < f.d[c] && s < low) { low = s; n = k; } } if (n == c) break; c = n; var m = At(c); if (i > 0 && !Straight(x, z, m.X, m.Y)) break; best = m; } return best;
        }
        finally { land.walls.Floor = was; }
    }
}

// The way round walls and fences outdoors, found only when the straight line is shut. What is solid is remembered.
public sealed class Yard
{
    const float G = 0.6f; readonly Land land; readonly Dictionary<long, bool> open = new(); readonly PriorityQueue<long, float> queue = new(); readonly Dictionary<long, (float g, long from)> seen = new(); public Yard(Land l) { land = l; } static long Key(int x, int z) => ((long)(x + 100000) << 32) | (uint)(z + 100000); static (int x, int z) Of(long k) => ((int)(k >> 32) - 100000, (int)(k & 0xffffffff) - 100000);
    bool Open(int x, int z) { long k = Key(x, z); if (!open.TryGetValue(k, out var o)) { if (open.Count > 120000) open.Clear(); open[k] = o = !land.walls.Blocked(x * G + 0.004f, z * G + 0.003f, 0.3f, 0.4f); } return o; }
    public bool Straight(float ax, float az, float bx, float bz) { float d = MathF.Max(1e-4f, U.Hyp(bx - ax, bz - az)), sx = (bz - az) / d * 0.26f, sz = -(bx - ax) / d * 0.26f; return land.walls.Clear(ax + sx, az + sz, bx + sx, bz + sz, 0.4f) >= 0.99f && land.walls.Clear(ax - sx, az - sz, bx - sx, bz - sz, 0.4f) >= 0.99f; }
    public List<Vector2> Find(float x, float z, float tx, float tz, int most = 2600)
    {
        int gx = (int)MathF.Round(tx / G), gz = (int)MathF.Round(tz / G), sx = (int)MathF.Round(x / G), sz = (int)MathF.Round(z / G); queue.Clear(); seen.Clear(); long s = Key(sx, sz); seen[s] = (0, s); queue.Enqueue(s, 0); long best = s; float bh = 1e9f; float H(int a, int b) { int u = Math.Abs(a - gx), v = Math.Abs(b - gz); return Math.Max(u, v) + 0.41f * Math.Min(u, v); } int n = 0;
        while (queue.TryDequeue(out long k, out _) && n++ < most) { var (cx, cz) = Of(k); float h = H(cx, cz), g = seen[k].g; if (h < bh) { bh = h; best = k; } if (h < 1.5f) break; for (int u = -1; u <= 1; u++) for (int v = -1; v <= 1; v++) { if (u == 0 && v == 0) continue; int a = cx + u, b = cz + v; if (!Open(a, b) || u != 0 && v != 0 && (!Open(cx + u, cz) || !Open(cx, cz + v))) continue; long q = Key(a, b); float c = g + (u != 0 && v != 0 ? 1.41f : 1); if (seen.TryGetValue(q, out var o) && o.g <= c) continue; seen[q] = (c, k); queue.Enqueue(q, c + H(a, b) * 1.05f); } }
        if (bh > 6 && best != s && n >= most) { } var way = new List<Vector2>(); for (long k = best; k != s; k = seen[k].from) { var (a, b) = Of(k); way.Add(new(a * G, b * G)); } way.Reverse(); if (bh < 1.5f) way.Add(new(tx, tz)); return way;
    }
    // The furthest point of a known way that can be walked to directly
    public Vector2? Next(Walkers.Person w, float tx, float tz)
    {
        if (U.Hyp(tx - w.x, tz - w.z) > 90 || Straight(w.x, w.z, tx, tz)) { w.trail = null; return null; } if (w.trail == null || w.trailT <= 0 || w.trail.Count == 0) { w.trailT = 1.2f + U.Rnd() * 0.5f; w.trail = Find(w.x, w.z, tx, tz); } if (w.trail.Count == 0) return null;
        int at = 0; float bd = 1e9f; for (int i = 0; i < Math.Min(8, w.trail.Count); i++) { float d = w.trail[i].DistanceTo(new(w.x, w.z)); if (d < bd) { bd = d; at = i; } } if (at > 0) w.trail.RemoveRange(0, at); int far = Math.Min(1, w.trail.Count - 1); for (int i = 2; i < Math.Min(12, w.trail.Count); i += 2) { if (!Straight(w.x, w.z, w.trail[i].X, w.trail[i].Y)) break; far = i; } return w.trail[far];
    }
}
