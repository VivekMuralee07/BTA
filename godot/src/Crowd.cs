using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Realistic people and animals (Microsoft Rocketbox, MIT), many at once: every movement was worked out
// beforehand as rows of bone positions, and the graphics chip bends the bodies.
public sealed class Crowd
{
    public static readonly int[] MEN = { 1, 2, 3, 4, 5 }, WOMEN = { 6, 7, 8, 10 }; public const int PLAYER = 0, COW = 11, DOG = 12;
    public sealed class Clip { public int at, n; public float speed; public bool once; } public sealed class Model { public string name; public Dictionary<string, Clip> clips; public Many many, plain; public bool animal; }
    public sealed class Look { public string shown; public int row = -1, old = -1; public float fade; } // so that a change of movement is blended
    public readonly Model[] models; float dt = 0.016f; public static readonly Color[] TINTS = new[] { "#ffffff", "#ffffff", "#f2dccb", "#cfe0f2", "#f3ddb0", "#d9efd6", "#e7d3ee", "#f0c4bd" }.Select(Fleet.Lin).ToArray();
    public Crowd(Node3D into)
    {
        var p = new Pack("people"); models = p.Head.GetProperty("people").EnumerateArray().Select((q, i) =>
        {
            int n = q.GetProperty("n").GetInt32(), ni = q.GetProperty("ni").GetInt32(), w = q.GetProperty("w").GetInt32(), h = q.GetProperty("h").GetInt32(); int O(string k) => q.GetProperty(k).GetInt32(); string name = q.GetProperty("name").GetString();
            var pos = p.Get<float>(O("pos"), n * 3); var uv = p.Get<float>(O("uv"), n * 2); var nor = p.Get<sbyte>(O("nor"), n * 3); var bi = p.Get<byte>(O("bi"), n * 4); var bw = p.Get<byte>(O("bw"), n * 4); var idx = p.Get<ushort>(O("idx"), ni);
            var V = new Vector3[n]; var N = new Vector3[n]; var U_ = new Vector2[n]; var A = new float[n * 4]; var B = new float[n * 4]; for (int k = 0; k < n; k++) { V[k] = new(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); N[k] = new Vector3(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]).Normalized(); U_[k] = new(uv[k * 2], uv[k * 2 + 1]); float s = 0; for (int j = 0; j < 4; j++) s += bw[k * 4 + j]; for (int j = 0; j < 4; j++) { A[k * 4 + j] = bi[k * 4 + j]; B[k * 4 + j] = bw[k * 4 + j] / MathF.Max(1, s); } }
            var I = new int[ni]; for (int k = 0; k < ni; k += 3) { I[k] = idx[k]; I[k + 1] = idx[k + 2]; I[k + 2] = idx[k + 1]; } var a = new Godot.Collections.Array(); a.Resize((int)Mesh.ArrayType.Max); a[(int)Mesh.ArrayType.Vertex] = V; a[(int)Mesh.ArrayType.Normal] = N; a[(int)Mesh.ArrayType.TexUV] = U_; a[(int)Mesh.ArrayType.Custom0] = A; a[(int)Mesh.ArrayType.Custom1] = B; a[(int)Mesh.ArrayType.Index] = I;
            var f = ((ulong)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift) | ((ulong)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom1Shift); var mesh = new ArrayMesh(); mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a, null, null, (Mesh.ArrayFormat)f);
            var bones = ImageTexture.CreateFromImage(Image.CreateFromData(w, h, false, Image.Format.Rgbah, p.Get<byte>(O("bones"), w * h * 8).ToArray())); Texture2D Pic(string s) => ResourceLoader.Exists($"res://people/{name}{s}.webp") ? GD.Load<Texture2D>($"res://people/{name}{s}.webp") : null; var hd = Pic("_hd"); var nm = Pic("_n");
            var m = new ShaderMaterial { Shader = GD.Load<Shader>("res://shaders/people.gdshader") }; m.SetShaderParameter("map", hd ?? Pic("")); if (nm != null) { m.SetShaderParameter("nor", nm); m.SetShaderParameter("fine", 1f); } m.SetShaderParameter("bones", bones);
            return new Model { name = name, animal = i is COW or DOG, many = new Many(into, mesh, m, i == 0 ? 2 : 40, true), plain = i == 0 ? null : new Many(into, mesh, m, 40, true, false), clips = q.GetProperty("clips").EnumerateObject().ToDictionary(c => c.Name, c => new Clip { at = c.Value.GetProperty("at").GetInt32(), n = c.Value.GetProperty("n").GetInt32(), speed = c.Value.GetProperty("speed").GetSingle(), once = c.Value.TryGetProperty("once", out var o) && o.ValueKind == JsonValueKind.True }) };
        }).ToArray();
    }
    public Vector3 Eye; public float Shade = 28; public void Begin(float dt, Vector3 eye) { this.dt = dt; Eye = eye; foreach (var m in models) { m.many.Count = 0; if (m.plain != null) m.plain.Count = 0; } } public void End() { foreach (var m in models) { m.many.Send(); m.plain?.Send(); } }
    static float Frame(Clip c, string name, float t) { float f = t * 30; if (c.once) return U.Clamp(f, 0, c.n - 1); if (name == "phone") { f %= 2 * c.n - 2; return f >= c.n - 1 ? 2 * c.n - 2 - f : f; } f %= c.n; return f < 0 ? f + c.n : f; }
    // Draw one body this frame. t: seconds into the movement
    public void Draw(int who, string clip, float t, float x, float y, float z, float yaw, float tilt, float size, Color tint, Look self = null)
    {
        var m = models[who]; var c = m.clips[clip]; float f = Frame(c, clip, t); int a = (int)f, b = c.once ? Math.Min(c.n - 1, a + 1) : (a + 1) % c.n; float mix = f - a; int ra = c.at + a, rb = c.at + b;
        if (self != null) { if (self.shown != clip) { self.old = self.row; self.shown = clip; self.fade = 1; } self.row = ra; self.fade = MathF.Max(0, self.fade - dt * 6.5f); if (self.old >= 0 && self.fade > 0) { rb = self.old; mix = self.fade; } } (m.plain != null && U.Hyp(x - Eye.X, z - Eye.Z) > Shade ? m.plain : m.many).Add(U.Place(x, y, z, tilt, yaw, 0, size), new(ra, rb, mix, 0), tint);
    }
}

// People on the footpaths, street dogs and cows, and anyone riding a vehicle. A walker follows a footpath line,
// steps round things in the way, and at the end crosses to another footpath nearby or turns back.
public sealed class Walkers
{
    public sealed class Path { public Vector2[] p; public float[] cum; public float L, x0, x1, z0, z1; public int busy; } public enum M { Walk, Stand, Kerb, Cross, Dodge, Down, Flee }
    public sealed class Person { public int who, dir; internal Path path, next; internal bool nextEnd; public float s, x, y, z, yaw, off, t, size, wait, natural, pace, tilt, vx, vz, stuck, bend, sx, sz; public Color tint; internal M mode; public string clip = "walk"; public bool animal; internal Vector2 to; internal Crowd.Look look = new(); }
    readonly Land land; readonly Crowd crowd; readonly Signals signals; readonly List<Path> paths = new(); readonly Dictionary<(int, int), List<(Path p, bool end, Vector2 q)>> cells = new(); public readonly List<Person> list = new(); public int target = 60; public float range = 110; int tick; List<(Path p, float sum)> close; float cx, cz, cr, sum, room; public Action<Person, float> onKnock;
    public readonly List<(float x, float z)> onRoad = new();
    public Walkers(Land land, Crowd crowd, Signals signals)
    {
        this.land = land; this.crowd = crowd; this.signals = signals;
        foreach (var e in land.net.GetProperty("walks").EnumerateArray()) { var f = Land.Nums(e); var p = new List<Vector2>(); for (int i = 1; i + 1 < f.Length; i += 2) p.Add(new(f[i] / 100, f[i + 1] / 100)); var run = new List<Vector2> { p[0] }; void Out() { if (run.Count > 1) Make((int)f[0], run.ToArray()); } for (int i = 1; i < p.Count; i++) { if (land.walls.Clear(p[i - 1].X, p[i - 1].Y, p[i].X, p[i].Y, 0.4f) < 1) { Out(); run = new() { p[i] }; } else run.Add(p[i]); } Out(); }
        void Make(int busy, Vector2[] p) { var cum = new float[p.Length]; for (int i = 1; i < p.Length; i++) cum[i] = cum[i - 1] + p[i].DistanceTo(p[i - 1]); var w = new Path { p = p, cum = cum, L = cum[^1], busy = busy, x0 = p.Min(q => q.X), x1 = p.Max(q => q.X), z0 = p.Min(q => q.Y), z1 = p.Max(q => q.Y) }; paths.Add(w); foreach (bool e in new[] { false, true }) { var q = e ? p[^1] : p[0]; var k = ((int)MathF.Floor(q.X / 20), (int)MathF.Floor(q.Y / 20)); if (!cells.TryGetValue(k, out var l)) cells[k] = l = new(); l.Add((w, e, q)); } }
    }
    static Vector2 Along(Path w, float s) { int i = 1; while (i < w.cum.Length - 1 && w.cum[i] < s) i++; float d = w.cum[i] - w.cum[i - 1]; return w.p[i - 1].Lerp(w.p[i], U.Clamp((s - w.cum[i - 1]) / (d == 0 ? 1 : d), 0, 1)); } static float Heading(Person w) => U.YawOf(Along(w.path, MathF.Max(0, w.s - 0.5f)), Along(w.path, MathF.Min(w.path.L, w.s + 0.5f))) + (w.dir < 0 ? MathF.PI : 0);
    Path Pick(float x, float z) { if (close == null || U.Hyp(cx - x, cz - z) > 25 || cr != range) { close = new(); sum = 0; float len = 0, r = range; foreach (var p in paths) if (x > p.x0 - r && x < p.x1 + r && z > p.z0 - r && z < p.z1 + r) { close.Add((p, sum += p.L * p.busy)); len += MathF.Min(p.L, 2 * r); } cx = x; cz = z; cr = r; room = len / 9; } float q = U.Rnd() * sum; foreach (var (p, s) in close) if (s > q) return p; return null; }
    float Most => MathF.Min(target, close == null ? target : room);
    void Spawn(float ex, float ez, float eyaw, bool first)
    {
        var w = Pick(ex, ez); if (w == null) return; float s = U.Rnd() * w.L; var p = Along(w, s); float dx = p.X - ex, dz = p.Y - ez, d = U.Hyp(dx, dz); if (d > range || (!first && d < 45) || (!first && d < range * 0.75f && (dx * MathF.Sin(eyaw) + dz * MathF.Cos(eyaw)) / d > 0.35f)) return;
        float roll = U.Rnd(); bool cow = roll > 0.985f && w.busy == 1, dog = !cow && roll > 0.93f; int who = cow ? Crowd.COW : dog ? Crowd.DOG : U.Rnd() < 0.58f ? U.Pick(Crowd.MEN) : U.Pick(Crowd.WOMEN); float nat = crowd.models[who].clips["walk"].speed;
        var b = new Person { who = who, path = w, s = s, dir = U.Rnd() < 0.5f ? 1 : -1, x = p.X, z = p.Y, y = 0.13f, off = (U.Rnd() - 0.5f) * (w.busy > 1 ? 1.5f : 0.5f), t = U.Rnd() * 9, size = cow ? 1 : dog ? 0.8f : 0.93f + U.Rnd() * 0.1f, tint = Crowd.TINTS[U.R.Next(cow || dog ? 2 : 8)], animal = cow || dog, natural = nat, pace = nat * (0.82f + U.Rnd() * 0.36f) }; b.yaw = Heading(b);
        if (U.Rnd() < (cow ? 0.8f : dog ? 0.45f : 0.16f)) { b.mode = M.Stand; b.clip = !b.animal && U.Rnd() < 0.5f ? "phone" : "idle"; b.wait = 20 + U.Rnd() * 60; b.yaw = U.Rnd() * 6.28f; for (int i = 0; i < 3; i++) Solid(b); } (b.x, b.z) = land.walls.Walk(b.x, b.z, b.x + 0.01f, b.z, 0.25f); b.sx = b.x; b.sz = b.z; b.y = land.Foot(b.x, b.z); list.Add(b);
        if (!b.animal && b.mode == M.Walk && U.Rnd() < 0.28f) { int o = U.Rnd() < 0.5f ? U.Pick(Crowd.MEN) : U.Pick(Crowd.WOMEN); if (o != who) list.Add(new Person { who = o, path = w, s = s, dir = b.dir, x = b.x, z = b.z, sx = b.x, sz = b.z, y = b.y, yaw = b.yaw, off = b.off + 0.62f, t = U.Rnd() * 9, size = 0.97f, natural = crowd.models[o].clips["walk"].speed, pace = b.pace, tint = U.Pick(Crowd.TINTS) }); }
    }
    public void Populate(float x, float z, float yaw) { for (int i = 0; i < 6000 && list.Count < Most; i++) Spawn(x, z, yaw, true); }
    // Someone thrown off a two-wheeler, or pulled out of a car
    public Person Drop(Veh b, float x, float z, bool down) { (x, z) = land.walls.Walk(b.x, b.z, x, z, 0.25f); int who = b.rider != null ? b.rider[0] : U.Rnd() < 0.72f ? U.Pick(Crowd.MEN) : U.Pick(Crowd.WOMEN); float n = crowd.models[who].clips["walk"].speed; var w = new Person { who = who, path = paths[0], dir = 1, x = x, z = z, sx = x, sz = z, y = land.Foot(x, z), size = 0.97f, natural = n, pace = n, tint = b.rider != null ? b.shirt : U.Pick(Crowd.TINTS), yaw = b.yaw, clip = "idle", mode = down ? M.Down : M.Flee, wait = down ? 3 : 8, tilt = down ? -0.6f : 0, vx = down ? b.vx * 0.5f : 0, vz = down ? b.vz * 0.5f : 0 }; list.Add(w); return w; }

    public void Step(float dt, float ex, float ez, float eyaw, List<Veh> threats, (float x, float z)? foot)
    {
        onRoad.Clear(); if (++tick % 20 == 0) { list.RemoveAll(w => U.Hyp(w.x - ex, w.z - ez) > range + 15); Pick(ex, ez); for (int i = 0; i < 10 && list.Count < Most; i++) Spawn(ex, ez, eyaw, false); }
        foreach (var w in list)
        {
            w.t += dt * (w.mode is M.Walk or M.Cross ? w.pace / w.natural : 1);
            if (w.mode == M.Down) { w.wait -= dt; bool up = w.wait < 0.7f; w.tilt += ((up ? 0 : -1.45f) - w.tilt) * U.Damp(up ? 5 : 9, dt); w.x += w.vx * dt; w.z += w.vz * dt; w.vx *= 1 - U.Damp(4, dt); w.vz *= 1 - U.Damp(4, dt); Solid(w); Keep(w); if (w.wait < 0) { w.tilt = 0; w.mode = M.Flee; w.wait = 5; } w.y += (land.Foot(w.x, w.z) - w.y) * U.Damp(14, dt); if (land.OnRoad(w.x, w.z)) onRoad.Add((w.x, w.z)); continue; }
            Watch(w, threats);
            switch (w.mode)
            {
                case M.Down: break; case M.Dodge: w.wait -= dt; w.x += MathF.Sin(w.yaw) * 3.4f * dt; w.z += MathF.Cos(w.yaw) * 3.4f * dt; Solid(w); if (w.wait < 0) Home(w); break; case M.Stand: w.wait -= dt; if (w.wait < 0) { w.mode = M.Walk; w.clip = "walk"; } break;
                case M.Flee: { w.wait -= dt; float away = foot is var (fx, fz) && U.Hyp(fx - w.x, fz - w.z) < 40 ? MathF.Atan2(w.x - fx, w.z - fz) : w.yaw, ox = w.x, oz = w.z, can = crowd.models[w.who].clips.TryGetValue("run", out var rc) ? rc.speed : w.natural, v = MathF.Max(3.1f, can * 0.8f); w.yaw += U.Wrap(away + w.bend - w.yaw) * U.Damp(7, dt); w.clip = rc != null ? "run" : "walk"; w.t += dt * (v / can - 1); w.x += MathF.Sin(w.yaw) * v * dt; w.z += MathF.Cos(w.yaw) * v * dt; Solid(w); if (U.Hyp(w.x - ox, w.z - oz) < v * dt * 0.4f) w.bend = w.bend != 0 ? -w.bend * 1.25f : U.Rnd() < 0.5f ? 1.1f : -1.1f; else w.bend *= 1 - U.Damp(0.25f, dt); if (w.wait < 0) Home(w); break; }
                case M.Kerb: { w.wait -= dt; var go = signals.Walk(w.x, w.z); bool clear = true; foreach (var v in threats) { float s = U.Hyp(v.vx, v.vz); if (s < 1.5f) continue; float mx = (w.x + w.to.X) / 2 - v.x, mz = (w.z + w.to.Y) / 2 - v.z, f = (mx * v.vx + mz * v.vz) / s; if (f > -3 && f < s * 3.2f && MathF.Abs(mx * v.vz - mz * v.vx) / s < 5) { clear = false; break; } } if ((clear && go != false) || w.wait < -25) { w.mode = M.Cross; w.clip = "walk"; } break; }
                default: Stride(w, dt); break;
            }
            Keep(w); w.y += (land.Foot(w.x, w.z) - w.y) * U.Damp(14, dt); if (land.OnRoad(w.x, w.z)) onRoad.Add((w.x, w.z));
        }
    }
    void Stride(Person w, float dt)
    {
        float tx, tz, pace = w.pace * (w.mode == M.Cross ? 1.15f : 1); if (w.mode == M.Cross) { tx = w.to.X; tz = w.to.Y; if (U.Hyp(tx - w.x, tz - w.z) < 0.8f) { w.path = w.next; w.dir = w.nextEnd ? -1 : 1; w.s = w.nextEnd ? w.path.L : 0; w.mode = M.Walk; } }
        else { w.s += pace * w.dir * dt; if (w.s < 0 || w.s > w.path.L) { Choose(w); return; } var a = Along(w.path, U.Clamp(w.s + w.dir * 1.6f, 0, w.path.L)); float h = Heading(w); tx = a.X + MathF.Cos(h) * w.off * w.dir; tz = a.Y - MathF.Sin(h) * w.off * w.dir; }
        w.yaw += U.Wrap(MathF.Atan2(tx - w.x, tz - w.z) - w.yaw) * U.Damp(6, dt); float ox = w.x, oz = w.z, d = U.Hyp(tx - w.x, tz - w.z), v = pace * MathF.Min(1.4f, MathF.Max(0.2f, d / 1.6f)); w.x += MathF.Sin(w.yaw) * v * dt; w.z += MathF.Cos(w.yaw) * v * dt; Solid(w); w.stuck = U.Hyp(w.x - ox, w.z - oz) < v * dt * 0.35f ? w.stuck + dt : 0; if (w.stuck > 2.5f) { w.stuck = 0; w.dir *= -1; w.off *= -0.7f; Home(w); }
    }
    void Solid(Person w) { foreach (var (nx, nz, d) in land.walls.Circle(w.x, w.z, w.animal ? 0.3f : 0.24f, 0.4f)) { w.x += nx * d - nz * d * 0.7f; w.z += nz * d + nx * d * 0.7f; } }
    void Keep(Person w) { if (w.x == w.sx && w.z == w.sz) return; (w.x, w.z) = land.walls.Walk(w.sx, w.sz, w.x, w.z, w.animal ? 0.3f : 0.25f); w.sx = w.x; w.sz = w.z; } // never on the far side of a wall
    void Choose(Person w)
    {
        bool end = w.s > 0; var p = end ? w.path.p[^1] : w.path.p[0]; int ci = (int)MathF.Floor(p.X / 20), cj = (int)MathF.Floor(p.Y / 20); var near = new List<(Path p, bool e, Vector2 q, float d)>(); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) if (cells.TryGetValue((ci + i, cj + j), out var l)) foreach (var (o, e, q) in l) { float d = q.DistanceTo(p); if (o != w.path && d < 17 && land.walls.Clear(w.x, w.z, q.X, q.Y, 0.4f) == 1) near.Add((o, e, q, d)); }
        w.s = U.Clamp(w.s, 0, w.path.L); if (near.Count == 0 || U.Rnd() < 0.12f) { w.dir *= -1; return; } near.Sort((a, b) => a.d.CompareTo(b.d)); var n = near[Math.Min(near.Count - 1, (int)(U.Rnd() * U.Rnd() * near.Count))]; w.next = n.p; w.nextEnd = n.e; w.to = n.q; bool road = false; for (float t = 0.2f; t < 1; t += 0.2f) { var m = p.Lerp(n.q, t); if (land.OnRoad(m.X, m.Y)) road = true; } if (n.d > 1 && road) { w.mode = M.Kerb; w.clip = "idle"; w.wait = 0; w.yaw = MathF.Atan2(n.q.X - w.x, n.q.Y - w.z); } else w.mode = M.Cross;
    }
    void Home(Person w) { float best = 1e9f; void Scan(Path p) { for (float s = 0; s <= p.L; s += 1.5f) { var q = Along(p, s); float d = U.Hyp(q.X - w.x, q.Y - w.z); if (d < best) { float e = d + (land.walls.Clear(w.x, w.z, q.X, q.Y, 0.4f) < 1 ? 40 : 0); if (e < best) { best = e; w.s = s; w.path = p; } } } } Scan(w.path); if (best > 12) foreach (var p in paths) if (w.x > p.x0 - 40 && w.x < p.x1 + 40 && w.z > p.z0 - 40 && w.z < p.z1 + 40) Scan(p); w.mode = M.Walk; w.clip = "walk"; }
    // Jump clear of a vehicle bearing down; get knocked over if too late
    void Watch(Person w, List<Veh> threats)
    {
        foreach (var v in threats)
        {
            float dx = w.x - v.x, dz = w.z - v.z; if (MathF.Abs(dx) > 16 || MathF.Abs(dz) > 16) continue; float s = U.Hyp(v.vx, v.vz); if (s < 1.2f) continue; float fx = v.vx / s, fz = v.vz / s, f = dx * fx + dz * fz, l = dx * fz - dz * fx, wide = v.k.hw + 0.3f, q = l >= 0 ? 1 : -1;
            if (f > -v.k.hl && f < v.k.hl + 0.25f && MathF.Abs(l) < wide) { if (s > 2.2f) { w.mode = M.Down; w.clip = "idle"; w.wait = 2.6f + U.Rnd() + s * 0.1f; w.tilt = 0; float k = MathF.Min(7, s * 0.7f); w.vx = fx * k * 0.8f + fz * q * k * 0.7f; w.vz = fz * k * 0.8f - fx * q * k * 0.7f; w.yaw = MathF.Atan2(fx, fz); onKnock?.Invoke(w, s); } else { w.x += fz * q * 0.05f; w.z -= fx * q * 0.05f; } return; }
            if (w.mode != M.Dodge && f > 0 && f < s * 1.05f + v.k.hl && MathF.Abs(l) < wide + 0.25f && (v.mode == Mode.Mine || w.mode != M.Cross)) { w.mode = M.Dodge; w.clip = crowd.models[w.who].clips.ContainsKey("run") ? "run" : "walk"; w.wait = 0.75f; w.yaw = MathF.Atan2(fz * q, -fx * q); return; }
        }
    }
    static readonly Color KHAKI = Fleet.Lin("#d8c08a");
    // Everyone on foot, then riders sitting on the vehicles near the camera
    public void Render(Vector3 eye, List<Veh> vehicles)
    {
        float far = range + 10; foreach (var w in list) if (U.Hyp(w.x - eye.X, w.z - eye.Z) < far) crowd.Draw(w.who, w.clip, w.t * (w.mode == M.Dodge ? 0.75f : 1), w.x, w.y + (w.mode == M.Down ? 0.12f * MathF.Min(1, -w.tilt) : 0), w.z, w.yaw, w.tilt, w.size, w.tint, w.look);
        foreach (var v in vehicles)
        {
            if (v.fall != 0 || !v.traffic || !(v.k.two || v.k.name == "auto") || U.Hyp(v.x - eye.X, v.z - eye.Z) > far) continue; if (v.rider == null) { v.rider = new[] { U.Pick(Crowd.MEN), U.Rnd() < 0.33f ? U.Pick(Crowd.WOMEN) : 0 }; v.shirt = U.Pick(Crowd.TINTS); } float s = MathF.Sin(v.ryaw), k = MathF.Cos(v.ryaw); void Put(int who, string clip, float right, float up, float fwd, Color t) => crowd.Draw(who, clip, 0, v.rx - k * right + s * fwd, v.y + up, v.rz + s * right + k * fwd, v.ryaw, 0, 0.97f, t); bool moto = v.k.name == "moto";
            if (v.k.name == "auto") { Put(v.rider[0], "drive", 0, 0.2f, 0.3f, KHAKI); if (v.rider[1] > 0) Put(v.rider[1], "sit", 0.26f, 0.24f, -0.5f, v.shirt); } else { Put(v.rider[0], "ride", 0, moto ? 0.24f : 0.2f, moto ? -0.18f : -0.24f, v.shirt); if (v.rider[1] > 0) Put(v.rider[1], "pillion", 0, 0.28f, moto ? -0.5f : -0.56f, Colors.White); }
        }
    }
}

// The player on foot: walking, running, swimming and falling.
public sealed class Foot
{
    readonly Land land; readonly Crowd crowd; public bool active, swim; public float x, z, y, yaw, v, t, px, pz, py, kx, kz, hp = 100, calm = 9, down, tilt; string clip = "idle"; float fallV, lay; readonly Crowd.Look look = new(); public Action<float> onHit; public Vector3 At;
    public Foot(Land l, Crowd c) { land = l; crowd = c; } public void Start(float x, float z, float yaw) { this.x = px = x; this.z = pz = z; this.yaw = yaw; y = py = land.Foot(x, z); v = kx = kz = down = tilt = 0; active = true; clip = "idle"; } public void Stop() => active = false;
    public void Step(float mx, float my, bool run, float view, List<Veh> near, List<Walkers.Person> people, float dt)
    {
        px = x; pz = z; py = y; float push = MathF.Min(1, U.Hyp(mx, my)); calm += dt; if (calm > 8) hp = MathF.Min(100, hp + dt * 3); if (down > 0) { down -= dt; push = 0; v = 0; } tilt += ((down > 0.7f ? -1.45f : 0) - tilt) * U.Damp(down > 0.7f ? 9 : 5, dt);
        float heading = view + MathF.Atan2(-mx, -my), deep = land.Water(x, z); bool go = push >= 0.08f; swim = deep > (swim ? 1.15f : 1.35f); float wade = deep > 0.3f ? MathF.Max(0.35f, 1 - deep * 0.55f) : 1, want = !go ? 0 : swim ? 0.5f + push * (run ? 1.6f : 0.8f) : (run ? 5.8f : 0.5f + push * 1.4f) * wade; var c = crowd.models[0].clips;
        if (!swim && want > 0) { float s = MathF.Sin(heading), k = MathF.Cos(heading), up = land.Base(x + s * 0.5f, z + k * 0.5f) - land.Base(x - s * 0.5f, z - k * 0.5f); want *= up > 0.12f ? MathF.Max(0, 1 - (up - 0.12f) * 1.1f) : up < -0.4f ? 0.75f : 1; }
        v += (want - v) * U.Damp(want > v ? 5 : 9, dt); if (v < 0.05f) v = 0; if (go) yaw += U.Wrap(heading - yaw) * U.Damp(swim ? 4 : 10, dt); x += MathF.Sin(yaw) * v * dt; z += MathF.Cos(yaw) * v * dt; string now = swim ? (v > 0.3f ? "swim" : "tread") : v < 0.15f ? "idle" : v < 2.6f ? "walk" : "run"; if (now != clip) { clip = now; t = 0; } t += dt * (clip is "walk" or "run" ? v / c[clip].speed : clip == "swim" ? 0.45f + v * 0.35f : 1);
        x += kx * dt; z += kz * dt; float q = MathF.Exp(-(down > 0 ? 3 : 7) * dt); kx *= q; kz *= q; foreach (var w in people) { float dx = x - w.x, dz = z - w.z, d = U.Hyp(dx, dz); if (d < 0.52f && d > 1e-4f) { float m = (0.52f - d) / d * 0.5f; x += dx * m; z += dz * m; w.x -= dx * m; w.z -= dz * m; } }
        foreach (var b in near) { if (MathF.Abs(b.x - x) > 8 || MathF.Abs(b.z - z) > 8 || b.fall != 0) continue; float s = MathF.Sin(b.yaw), k = MathF.Cos(b.yaw); foreach (float o in b.k.offs) { float dx = x - b.x - s * o, dz = z - b.z - k * o, d = U.Hyp(dx, dz), r = b.k.hw + 0.28f; if (d >= r || d < 1e-4f) continue; float nx = dx / d, nz = dz / d, hit = b.vx * nx + b.vz * nz; x += nx * (r - d); z += nz * (r - d); if (hit > 2.6f && down <= 0) { hp -= hit * 4; calm = 0; down = 2.6f; kx = b.vx * 0.8f + nx * 2; kz = b.vz * 0.8f + nz * 2; onHit?.Invoke(hit); } } }
        (x, z) = land.walls.Walk(px, pz, x, z, 0.28f); if (!swim) { float gx = (land.Base(x + 0.6f, z) - land.Base(x - 0.6f, z)) / 1.2f, gz = (land.Base(x, z + 0.6f) - land.Base(x, z - 0.6f)) / 1.2f, g = U.Hyp(gx, gz); if (g > 0.95f) (x, z) = land.walls.Walk(x, z, x - gx / g * 3.5f * dt, z - gz / g * 3.5f * dt, 0.28f); }
        float floor = swim ? Land.SEA - 1.42f + MathF.Sin(t * 2.2f) * 0.04f : land.Foot(x, z), fall = y - floor; if (fall > 0.45f && !swim) { fallV += 9.81f * dt; y = MathF.Max(floor, y - fallV * dt); if (y == floor) { float s = fallV; fallV = 0; if (s > 6.5f) { hp -= (s - 6) * 7; calm = 0; down = 2.2f; onHit?.Invoke(s); } } } else { fallV = 0; y += (floor - y) * U.Damp(14, dt); if (!swim && fall > -0.6f) y = MathF.Max(y, floor - 0.05f); }
    }
    public void Render(float a, float dt) { At = new(px + (x - px) * a, py + (y - py) * a, pz + (z - pz) * a); lay += ((swim && clip == "swim" ? 1.32f : 0) - lay) * MathF.Min(1, dt * 5); float s = MathF.Sin(yaw), c = MathF.Cos(yaw); crowd.Draw(0, clip, t, At.X - s * lay * 0.75f, At.Y + lay * 0.92f + 0.12f * MathF.Min(1, -tilt), At.Z - c * lay * 0.75f, yaw, lay + tilt, 1, Colors.White, look); }
}
