using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

public sealed class Goal { public float x, z; public Dictionary<int, float> D = new(); public Dictionary<Lane, float> goals = new(); }
public sealed class Plan { public Goal way; public float speed, stood, loose, stuck; public bool bold, ram, halt; }

// Vehicles with somewhere to be: racers, runaways, cars that are followed and cars that follow. And those a mission leaves standing.
public sealed partial class Traffic
{
    public readonly List<Veh> own = new(); Dictionary<int, List<Lane>> into; public Veh Tagged(string tag) => own.Find(b => b.tag == tag);
    static (float d, float s) Touch(Lane l, float x, float z) { float bd = 1e9f, bs = 0, s = 0; for (int i = 1; i < l.line.Length; i++) { Vector2 p = l.line[i - 1], u = l.line[i] - p; float L = MathF.Max(1e-6f, u.Length()); u /= L; float t = U.Clamp((x - p.X) * u.X + (z - p.Y) * u.Y, 0, L), d = U.Hyp(x - p.X - u.X * t, z - p.Y - u.Y * t); if (d < bd) { bd = d; bs = s + t; } s += L; } return (bd, bs); }
    // How far every crossing is from a place, along the lanes
    public Goal Reach(float x, float z)
    {
        if (into == null) { into = new(); foreach (var l in lanes) { if (!into.TryGetValue(l.end, out var o)) into[l.end] = o = new(); o.Add(l); } } var near = lanes.Select(l => Touch(l, x, z)).ToArray(); var usable = Core(); float low = 1e9f; for (int i = 0; i < near.Length; i++) if (usable.Contains(lanes[i])) low = MathF.Min(low, near[i].d); var g = new Goal(); var open = new PriorityQueue<int, float>(); float pd = 1e9f;
        for (int i = 0; i < near.Length; i++) { var l = lanes[i]; if (near[i].d > low + 9 || !usable.Contains(l)) continue; g.goals[l] = near[i].s; float d = near[i].s + near[i].d; if (near[i].d < pd) { pd = near[i].d; float s = near[i].s; g.x = l.line[0].X; g.z = l.line[0].Y; for (int k = 1; k < l.line.Length; k++) { float L = l.line[k].DistanceTo(l.line[k - 1]); if (s <= L || k == l.line.Length - 1) { var p = l.line[k - 1].Lerp(l.line[k], MathF.Min(1, s / MathF.Max(1e-5f, L))); g.x = p.X; g.z = p.Y; break; } s -= L; } } if (d < g.D.GetValueOrDefault(l.start, 1e9f)) { g.D[l.start] = d; open.Enqueue(l.start, d); } }
        while (open.TryDequeue(out int n, out float d)) { if (d > g.D[n] + 1e-3f || !into.TryGetValue(n, out var ls)) continue; foreach (var l in ls) if (g.D.GetValueOrDefault(l.start, 1e9f) > d + l.L + 2) { g.D[l.start] = d + l.L + 2; open.Enqueue(l.start, d + l.L + 2); } } return g;
    }
    // Lanes that lead somewhere and can be reached: not the stubs at the edge of the map
    HashSet<Lane> core; HashSet<Lane> Core() { if (core != null) return core; var seenF = Walk(true); var seenB = Walk(false); core = lanes.Where(l => seenF.Contains(l.start) && seenB.Contains(l.end)).ToHashSet(); return core; HashSet<int> Walk(bool fwd) { var at = lanes.Where(l => l.cls == 3 && MathF.Abs(l.line[0].X) < 60 && MathF.Abs(l.line[0].Y + 200) < 250).First(); var seen = new HashSet<int> { at.start }; var q = new Queue<int>(seen); while (q.Count > 0) { int n = q.Dequeue(); if (!(fwd ? from : into).TryGetValue(n, out var ls)) continue; foreach (var l in ls) if (seen.Add(fwd ? l.end : l.start)) q.Enqueue(fwd ? l.end : l.start); } return seen; } }
    static float Left(Plan p, Lane l) => p.way.goals.TryGetValue(l, out float s) ? s : l.L + p.way.D.GetValueOrDefault(l.end, 9000);
    Lane Planned(Veh v, Lane lane) { if (!from.TryGetValue(lane.end, out var all)) return null; Lane b = null; float bs = 1e9f; foreach (var l in all) { float s = Left(v.plan, l) + (MathF.Abs(U.Wrap(l.y0 - lane.y1)) > 2.5f ? 60 : 0); if (s < bs) { bs = s; b = l; } } return b; }
    public Veh Send(string kind, string color, float x, float z, float? yaw, string tag, Plan plan)
    {
        Lane best = null; int bi = 0; Vector2 at = default; float bs = 1e9f; foreach (var l in lanes) for (int i = 0; i + 1 < l.line.Length; i++) { Vector2 p = l.line[i], u = l.line[i + 1] - p; float L2 = MathF.Max(1e-5f, u.LengthSquared()), t = U.Clamp(((x - p.X) * u.X + (z - p.Y) * u.Y) / L2, 0, 0.98f); var a = p + u * t; float s = U.Hyp(a.X - x, a.Y - z) + (yaw == null ? 0 : (1 - MathF.Cos(MathF.Atan2(u.X, u.Y) - yaw.Value)) * 12) + MathF.Min(60, Left(plan, l) * 0.02f); if (s < bs) { bs = s; best = l; bi = i; at = a; } }
        foreach (var o in moving.ToList()) if (o.plan == null && U.Hyp(o.x - at.X, o.z - at.Y) < 9) Remove(o); var v = new Veh { k = fleet.kinds[kind], mode = Mode.Drive, paint = Fleet.Lin(color), x = at.X, z = at.Y, temper = 1, traffic = true, plan = plan, tag = tag }; Route(v, best, bi, at); moving.Add(v); own.Add(v); return v;
    }
    // Another place to make for: carry on, or turn round in the road if that is much shorter
    public void Aim(Veh v, Goal way, bool must = false)
    {
        v.plan.way = way; if (v.mode != Mode.Drive) return; v.ends = false; var l0 = v.lane; float rest = v.cum[^1] - v.s, on = l0.L - rest; float D(Lane l) => way.D.GetValueOrDefault(l.end, 9000); float bs = must ? 1e9f : (way.goals.TryGetValue(l0, out float g0) && g0 > on ? g0 - on : rest + D(l0)) - 40; Lane best = null; int bi = 0;
        foreach (var l in lanes) { if (v.x < l.x0 - 13 || v.x > l.x1 + 13 || v.z < l.z0 - 13 || v.z > l.z1 + 13) continue; float s = 0; for (int i = 0; i + 1 < l.line.Length; i++) { Vector2 p = l.line[i], u = l.line[i + 1] - p; float L = MathF.Max(1e-6f, u.Length()); u /= L; float t = (v.x - p.X) * u.X + (v.z - p.Y) * u.Y; if (t >= -1 && t <= L + 1 && U.Hyp(v.x - p.X - u.X * t, v.z - p.Y - u.Y * t) < 13 && MathF.Abs(U.Wrap(MathF.Atan2(u.X, u.Y) - v.yaw)) > 2) { float at = s + t, c = 30 + (way.goals.TryGetValue(l, out float g) && g > at ? g - at : l.L - at + D(l)); if (c < bs) { bs = c; best = l; bi = i; } } s += L; } }
        if (best == null) return; float yaw = v.yaw; Release(v); Route(v, best, bi, new(v.x, v.z)); v.yaw = yaw; v.Snap();
    }
    // Knocked out of its lane but still going: back to the nearest one
    void Rejoin(Veh b) { Lane best = null; int bi = 0; float bd = 90; foreach (var l in lanes) for (int i = 0; i + 1 < l.line.Length; i++) { float d = U.Hyp(l.line[i].X - b.x, l.line[i].Y - b.z) + (1 - MathF.Cos(U.YawOf(l.line[i], l.line[i + 1]) - b.yaw)) * 6; if (d < bd) { bd = d; best = l; bi = i; } } if (best == null) return; float yaw = b.yaw; Unstore(b); b.mode = Mode.Drive; b.v = b.wait = 0; Route(b, best, bi, new(b.x, b.z)); b.yaw = yaw; b.Snap(); moving.Add(b); }
    void Plans(float dt)
    {
        for (int i = own.Count - 1; i >= 0; i--)
        {
            var v = own[i]; var p = v.plan; if (p == null || p.halt) continue; if (v.mode == Mode.Rest) { if (v.fall == 0 && v.traffic && clock - v.rested > 0.4f) Rejoin(v); continue; } if (v.mode != Mode.Drive) continue; bool still = U.Hyp(v.vx, v.vz) < 0.8f && p.speed > 1;
            if (p.bold) { p.stuck = still ? p.stuck + dt : 0; if (p.stuck < 2.5f) continue; p.stuck = 1.5f; float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw), bd = 16; Veh best = null; void Try(Veh o) { if (o == v || o.plan != null || o.tag != null || o.driven) return; float dx = o.x - v.x, dz = o.z - v.z, d = U.Hyp(dx, dz); if (d < bd && dx * s + dz * c > -1) { bd = d; best = o; } } foreach (var o in moving) Try(o); if (best != null) Remove(best); if (p.loose > 0 && (p.loose -= dt) <= 0) p.bold = false; }
            else { p.stood = still ? p.stood + dt : MathF.Max(0, p.stood - dt * 3); if (p.stood > 9) { p.bold = true; p.loose = 9; p.stood = 0; } }
            if (p.loose > 0 && p.bold && (p.loose -= dt) <= 0) p.bold = false;
        }
    }
    public IEnumerable<Veh> Standing { get { foreach (var c in grid.Values) foreach (var b in c) yield return b; } }
    // A free place at the kerb near here, taken from whoever is parked there, or at the edge of the road
    public (float x, float z, float yaw) Slot(float x, float z, float r, List<(float x, float z)> busy, string kind = "car")
    {
        Veh best = null; float bd = r; var K = fleet.kinds[kind]; if (kind != "bus") foreach (var b in Standing) { if (b.mode != Mode.Parked || b.tag != null || b.driven || (!K.two && (b.k.two || (kind != "auto" && b.k.name == "auto")))) continue; float d = U.Hyp(b.x - x, b.z - z); if (d < bd && !busy.Any(q => U.Hyp(q.x - b.x, q.z - b.z) < 7)) { bd = d; best = b; } } if (best != null) { Remove(best); return (best.x, best.z, best.yaw); }
        float ad = 1e9f, u = 0, v = 0, yaw = 0; foreach (var l in good) { if (x < l.x0 - 200 || x > l.x1 + 200 || z < l.z0 - 200 || z > l.z1 + 200) continue; for (int i = 0; i + 1 < l.line.Length; i++) { Vector2 p = l.line[i], q = l.line[i + 1]; int n = Math.Max(1, (int)(p.DistanceTo(q) / 8)); for (int k = 0; k < n; k++) { var a = p.Lerp(q, k / (float)n); float d = U.Hyp(a.X - x, a.Y - z) + (l.L < 30 ? 12 : 0); if (d < ad && !busy.Any(o => U.Hyp(o.x - a.X, o.z - a.Y) < 9)) { ad = d; u = a.X; v = a.Y; yaw = U.YawOf(p, q); } } } }
        float c = MathF.Cos(yaw), s = MathF.Sin(yaw), w = K.hw, off = 0; bool Free(float o) { foreach (int e in new[] { -1, 0, 1 }) if (land.walls.Blocked(u + c * o + s * e * K.hl * 0.7f, v - s * o + c * e * K.hl * 0.7f, w + 0.15f, 0.1f)) return false; return true; } for (float o = 0; o < 7; o += 0.3f) { if (!Free(o)) break; off = o; if (land.Height(u + c * (o - w), v - s * (o - w)) - land.Base(u + c * (o - w), v - s * (o - w)) > 0.1f) break; } return (u + c * off, v - s * off, yaw);
    }
    // A vehicle standing somewhere, ready for the player
    public Veh Stand(string kind, string color, float x, float z, float yaw, string tag, float dmg = 0) { Sweep(x, z, 7, fleet.kinds[kind].hl); var b = new Veh { k = fleet.kinds[kind], mode = Mode.Rest, paint = Fleet.Lin(color), x = x, z = z, yaw = yaw, dmg = dmg, tilt = fleet.kinds[kind].two ? 0.12f : 0, tag = tag, open = true, driven = true, rested = clock + 1e6f }; b.Snap(); Store(b); if (tag != null) own.Add(b); return b; }
    public void Sweep(float x, float z, float r, float hl = 2.4f) { foreach (var o in moving.ToList()) if (o.plan == null && o.tag == null && U.Hyp(o.x - x, o.z - z) < r) Remove(o); Around(x, z, o => { if (o.tag == null && U.Hyp(o.x - x, o.z - z) < o.k.hl + hl) Remove(o); }); }
    public void Untag(Veh keep = null) { foreach (var b in own.ToList()) { if (b == keep) { b.tag = null; b.plan = null; continue; } if (b.mode != Mode.Mine) Remove(b); } own.Clear(); }
}
