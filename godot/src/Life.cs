using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// What makes the streets a place to be: sellers at their carts, name boards at the corners, dogs and cows with a will of their own, a street festival,
// things to do in shops and homes, and how all of it sounds.
public partial class Main
{
    readonly Music music = new(); float hallSize, danger;
    // --- Sellers. Each cart sells one thing, always the same, and its owner stands behind it
    static readonly (string thing, int price, int hp, string call, string thanks)[] WARES = { ("coconut water", 40, 15, "Tender coconut! Sweet and cold!", "Cold, sweet, and the soft part after"), ("masala corn", 30, 12, "Hot corn! Masala corn!", "Lime, chilli, a little smoke"), ("jasmine", 20, 0, "Jasmine! Fresh jasmine!", "You smell like a wedding"), ("bhel puri", 50, 20, "", "Crunchy. Then sweet. Then your eyes water"), ("filter coffee", 20, 8, "", "Strong enough to hold the spoon up"), ("guava with chilli", 25, 10, "", "Four pieces, salt, chilli"), ("a balloon", 15, 0, "", "It gets away from you at once") };
    readonly Dictionary<(int, int), Walkers.Person> sellers = new(); float lifeT, callT = 6;
    void Sellers(List<Thing> into)
    {
        if (inf != null || trip != null) return; var (ci, cj) = Wide.At(Ex, Ez); for (int i = ci - 1; i <= ci + 1; i++) for (int j = cj - 1; j <= cj + 1; j++) if (land.wide.squares.TryGetValue((i, j), out var q)) foreach (var p in q.prop) if (p[3] is 0 or 1)
        {
            float d = Hd(p[0], p[1], Ex, Ez); var key = ((int)(p[0] * 10), (int)(p[1] * 10)); if (d > 55) continue; var w = sellers.GetValueOrDefault(key); int k = (int)((uint)(key.Item1 * 7919 ^ key.Item2 * 104729) % WARES.Length); var g = WARES[k];
            if (w == null && !sellers.ContainsKey(key) && sellers.Count(s => s.Value != null) < 6) { float yaw = p[2] + MathF.PI / 2; (float x, float z)? at = null; foreach (float a in p[3] == 1 ? new[] { 2.2f, -2.2f, MathF.PI } : new[] { 0, MathF.PI, MathF.PI / 2, -MathF.PI / 2 }) { float far = p[3] == 1 ? 1.45f : 1.2f, x = p[0] + MathF.Sin(yaw + a) * far, z = p[1] + MathF.Cos(yaw + a) * far; if (!land.walls.Blocked(x, z, 0.28f) && !land.OnRoad(x, z)) { at = (x, z); break; } } sellers[key] = null; if (at is var (ax, az)) { w = walkers.Add(k % 3 == 2 ? Crowd.WOMEN[(k + key.Item1 & 255) % 7] : Crowd.MEN[(k * 3 + (key.Item2 & 255)) % 9], ax, az, MathF.Atan2(p[0] - ax, p[1] - az), Crowd.TINTS[4 + (key.Item1 & 255) % 9], Walkers.M.Stand); w.tag = "seller"; w.clip = "wait"; sellers[key] = w; } }
            if (w == null || w.rag != null || w.hp <= 0 || w.mode != Walkers.M.Stand) continue; if (d < 9 && foot.active) w.yaw += U.Wrap(MathF.Atan2(Ex - w.x, Ez - w.z) - w.yaw) * 0.5f; w.clip = d < 7 ? "talk" : "wait"; if (d < 16 && callT < 0 && g.call != "" && run == null && subs.Count == 0 && !voices.Talking) { callT = 14 + U.Rnd() * 14; voices.Say(k == 2 ? "guardB" : k == 1 ? "guardC" : "guardA", g.call, U.Clamp(1.2f - d / 16, 0.15f, 0.8f)); }
            into.Add(new Thing { label = $"Buy {g.thing}, ₹{g.price}", x = p[0], z = p[1], y = land.Foot(p[0], p[1]), r = 2.1f, time = 0.7f, then = () => { if (!loot.Spend(g.price)) { hud.Say("Not enough money", 2); return; } foot.hp = MathF.Min(100, foot.hp + g.hp); if (g.hp > 0) foot.st = 100; audio.Play("bell", 0.35f, 1.4f); hud.Say(g.thanks, 3); } });
        }
        foreach (var (key, w) in sellers.ToList()) if (Hd(key.Item1 / 10f, key.Item2 / 10f, Ex, Ez) > 75) { if (w != null) w.over = true; sellers.Remove(key); }
    }
    // --- Name boards where two named roads of the wider city meet: one plate for each, lying the way its road runs
    sealed class Corner { public Vector2 p; public List<(string name, Vector2 dir, int cls)> ways = new(); } Dictionary<(int, int), List<Corner>> corners; readonly Dictionary<Corner, Node3D> plates = new(); int wideRoads; StandardMaterial3D plate, post; BoxMesh plateM, postM;
    void Corners()
    {
        corners = new(); var at = new Dictionary<(int, int), Corner>(); for (int i = wideRoads; i < hud.map.roads.Count; i++) { var r = hud.map.roads[i]; if (r.name == "" || r.p.Length < 2) continue; foreach (bool end in new[] { false, true }) { var p = end ? r.p[^1] : r.p[0]; var d = (end ? r.p[^2] - p : r.p[1] - p).Normalized(); var key = ((int)MathF.Round(p.X / 2), (int)MathF.Round(p.Y / 2)); if (!at.TryGetValue(key, out var c)) at[key] = c = new Corner { p = p }; if (c.ways.All(w => w.name != r.name)) c.ways.Add((r.name, d, r.cls)); } }
        foreach (var c in at.Values) if (c.ways.Count > 1) { var k = ((int)MathF.Floor(c.p.X / 100), (int)MathF.Floor(c.p.Y / 100)); if (!corners.TryGetValue(k, out var l)) corners[k] = l = new(); l.Add(c); }
        plate = new StandardMaterial3D { AlbedoColor = new("#0d5a35"), Roughness = 0.45f }; post = new StandardMaterial3D { AlbedoColor = new("#9aa0a4"), Metallic = 0.6f, Roughness = 0.4f }; plateM = new BoxMesh { Size = new(1, 0.3f, 0.08f), Material = plate }; postM = new BoxMesh { Size = new(0.06f, 2.9f, 0.06f), Material = post }; GD.Print($"name boards for {at.Values.Count(c => c.ways.Count > 1)} corners");
    }
    bool Leafy(Vector2 p) { var (i, j) = Wide.At(p.X, p.Y); for (int a = i - 1; a <= i + 1; a++) for (int b = j - 1; b <= j + 1; b++) if (land.wide.squares.TryGetValue((a, b), out var q)) foreach (var t in q.tree) if (MathF.Abs(t[0] - p.X) < 2.2f && MathF.Abs(t[1] - p.Y) < 2.2f) return true; return false; }
    void Boards()
    {
        if (corners == null) Corners(); int ci = (int)MathF.Floor(Ex / 100), cj = (int)MathF.Floor(Ez / 100); foreach (var (c, n) in plates.ToList()) if (c.p.DistanceTo(new(Ex, Ez)) > 130) { n?.QueueFree(); plates.Remove(c); } int made = 0;
        for (int i = ci - 1; i <= ci + 1; i++) for (int j = cj - 1; j <= cj + 1; j++) if (corners.TryGetValue((i, j), out var l)) foreach (var c in l)
        {
            if (made > 1 || plates.ContainsKey(c) || c.p.DistanceTo(new(Ex, Ez)) > 110) continue; made++; plates[c] = null; var a = c.ways[0]; var b = c.ways.Skip(1).MinBy(w => MathF.Abs(w.dir.Dot(a.dir))); Vector2? spot = null; // the first free corner off the road
            foreach (float far in new[] { 5f, 7, 9, 11.5f, 14 }) { foreach (var (s, t) in new[] { (1, 1), (1, -1), (-1, 1), (-1, -1) }) { var p = c.p + a.dir * s * far + b.dir * t * far; if (!Leafy(p) && !land.OnRoad(p.X, p.Y) && !land.walls.Blocked(p.X, p.Y, 0.55f) && !rooms.all.Any(r => MathF.Abs(r.ax - p.X) < 2.5f && MathF.Abs(r.az - p.Y) < 2.5f)) { spot = p; break; } } if (spot != null) break; } if (spot is not Vector2 q) continue; if (Arg("shot") != null) GD.Print($"board {a.name} at {q.X:0.0},{q.Y:0.0}");
            var n = new Node3D { Position = new(q.X, land.Foot(q.X, q.Y), q.Y) }; AddChild(n); plates[c] = n; n.AddChild(new MeshInstance3D { Mesh = postM, Position = new(0, 1.45f, 0), VisibilityRangeEnd = 110 }); int k = 0;
            foreach (var w in new[] { a, b }) { string t = w.name.Length > 30 ? w.name[..29] + "…" : w.name; float wide = MathF.Max(1.1f, ThemeDB.FallbackFont.GetStringSize(t, HorizontalAlignment.Left, -1, 64).X * 0.0026f + 0.16f); var h = new Node3D { Position = new(0, 2.72f - k++ * 0.36f, 0), Rotation = new(0, -MathF.Atan2(w.dir.Y, w.dir.X), 0) }; n.AddChild(h); h.AddChild(new MeshInstance3D { Mesh = plateM, Scale = new(wide, 1, 1), VisibilityRangeEnd = 110 }); foreach (int side in new[] { 1, -1 }) h.AddChild(new Label3D { Text = t, FontSize = 64, PixelSize = 0.0026f, Position = new(0, 0, 0.043f * side), Rotation = new(0, side > 0 ? 0 : MathF.PI, 0), OutlineSize = 0, DoubleSided = false, VisibilityRangeEnd = 55 }); }
        }
    }
    // --- Dogs chase what runs and two-wheelers, bark, and follow whoever is kind to them. Cows wander into the road, and take their time when hooted at
    bool Beast(Walkers.Person w, float dt)
    {
        if (!w.animal || w.mode is Walkers.M.Down or Walkers.M.Flee || w.rag != null) return false; float d = Hd(w.x, w.z, Ex, Ez), fast = foot.active ? foot.v : MathF.Abs(car.speed); w.wildT -= dt; w.barkT -= dt; bool dog = w.who == Crowd.DOG;
        void Go(float x, float z, float v, float stop) { float q = Hd(x, z, w.x, w.z); w.yaw += U.Wrap(MathF.Atan2(x - w.x, z - w.z) - w.yaw) * U.Damp(7, dt); if (q > stop) { w.x += MathF.Sin(w.yaw) * v * dt; w.z += MathF.Cos(w.yaw) * v * dt; walkers.Push(w); w.clip = "walk"; w.t += dt * MathF.Max(0, v / w.natural - 1); } else w.clip = "idle"; w.y += (land.Foot(w.x, w.z) - w.y) * U.Damp(14, dt); }
        if (dog)
        {
            if (w.wild == 0 && w.wildT < 0 && d < 11 && inf == null && (foot.active ? foot.v > 4.4f : car.v.k.two && fast > 4)) { w.wild = 1; w.wildT = 5 + U.Rnd() * 3; }
            if (w.wild == 1) { Go(Ex, Ez, 5.4f, foot.active ? 1.7f : 2.4f); if (w.barkT < 0) { w.barkT = 0.35f + U.Rnd() * 0.6f; audio.At("bark", w.x, w.y, w.z, 0.9f, 0.9f + w.off * 0.2f); } if (w.wildT < 0 || d > 24) { w.wild = 0; w.wildT = 14 + U.Rnd() * 20; walkers.Back(w); } return true; }
            if (w.wild == 2) { if (w.wildT < 0 || d > 45 || !foot.active) { w.wild = 0; w.wildT = 20; walkers.Back(w); } else Go(Ex - MathF.Sin(foot.yaw) * 1.4f, Ez - MathF.Cos(foot.yaw) * 1.4f, d > 5 ? 5 : MathF.Max(1.3f, foot.v), 0.8f); return true; }
            if (w.barkT < 0 && d < 30) { w.barkT = 12 + U.Rnd() * 30; if (U.Rnd() < 0.35f) audio.At("bark", w.x, w.y, w.z, 0.5f); } return false;
        }
        if (w.barkT < 0 && d < 30) { w.barkT = 15 + U.Rnd() * 30; audio.At("moo", w.x, w.y, w.z, 0.7f); }
        if (w.wild == 0 && w.wildT < 0) { w.wildT = 40 + U.Rnd() * 60; if (w.path != null && d is > 12 and < 120 && w.mode is Walkers.M.Walk or Walkers.M.Stand) for (int k = 0; k < 8; k++) { float a = k * 0.785f, x = w.x + MathF.Sin(a) * 4, z = w.z + MathF.Cos(a) * 4; if (land.OnRoad(x, z) && land.walls.Clear(w.x, w.z, x, z, 0.4f) >= 1) { w.wild = 3; w.wildT = 22 + U.Rnd() * 12; w.to = new(x, z); break; } } }
        if (w.wild == 3) { Go(w.to.X, w.to.Y, 0.8f, 0.5f); if (w.wildT < 0) { w.wild = 0; w.wildT = 60 + U.Rnd() * 60; walkers.Back(w); } if (land.OnRoad(w.x, w.z)) walkers.onRoad.Add((w.x, w.z)); return true; } return false;
    }
    void Pet(List<Thing> into) { if (!foot.active || inf != null) return; foreach (var w in walkers.list) if (w.who == Crowd.DOG && w.wild != 2 && w.rag == null && w.mode != Walkers.M.Down && Hd(w.x, w.z, Ex, Ez) < 6) { var v = w; into.Add(new Thing { label = "Pet the dog", x = w.x, z = w.z, y = w.y, r = 1.7f, time = 0.8f, then = () => { v.wild = 2; v.wildT = 75; v.mode = Walkers.M.Walk; audio.At("bark", v.x, v.y, v.z, 0.5f, 1.25f); hud.Say("You have a friend now", 2.5f); } }); } }
    float hornT; void Horn()
    {
        if (foot.active || hornT > 0) return; hornT = 0.55f; audio.Hoot(car.v, 1.5f); Buzz(15); float s = MathF.Sin(car.v.yaw), c = MathF.Cos(car.v.yaw); foreach (var w in walkers.list)
        {
            float dx = w.x - car.v.x, dz = w.z - car.v.z, d = U.Hyp(dx, dz); if (d > 18 || w.rag != null) continue; bool ahead = (dx * s + dz * c) / MathF.Max(d, 0.1f) > 0.6f; if (w.animal && d < 14) { if (w.who == Crowd.COW) { audio.At("moo", w.x, w.y, w.z, 1); if (w.wild == 3 && U.Rnd() < 0.5f) { w.wildT = 0; } } else if (w.wild != 2) { w.wild = 0; w.wildT = 8; walkers.Flee(w, 3); } } else if (ahead && d < 11 && w.mode is Walkers.M.Cross or Walkers.M.Walk && land.OnRoad(w.x, w.z)) { float side = dx * c - dz * s >= 0 ? 1 : -1; w.mode = Walkers.M.Dodge; w.clip = crowd.models[w.who].clips.ContainsKey("run") ? "run" : "walk"; w.wait = 0.8f; w.yaw = MathF.Atan2(c * side, -s * side); }
        }
        foreach (var v in traffic.moving) { float dx = v.x - car.v.x, dz = v.z - car.v.z, f = dx * s + dz * c, l = MathF.Abs(dx * c - dz * s); if (f is > 2 and < 16 && l < 2.2f && v.mode == Mode.Drive && v.wait <= 0.1f) v.temper = MathF.Min(1.35f, v.temper + 0.12f); }
    }
    // --life x,z: what the street offers there, how dogs and cows behave, and everything that can be done in a shop or a home
    void LifeTest(string at)
    {
        ready = false; const float dt = 1 / 60f; if (!foot.active) Door(); var v = at.Split(',').Select(float.Parse).ToArray(); foot.Start(v[0], v[1], 0); void Run(float s, float y = 0, bool run = false) { for (int i = 0; i < s * 60; i++) { rig.yaw = foot.yaw; Sim(default, (0, y, run), dt); if (i % 15 == 0) { lifeT = -1; Life(0.25f); var l = new List<Thing>(); loot.extra.Clear(); Sellers(loot.extra); Pet(loot.extra); FairThings(loot.extra); } loot.Update(dt, Ex, Ez); } }
        Run(2); foreach (var (c, n) in plates) GD.Print($"board {string.Join(" / ", c.ways.Select(w => w.name))} at {c.p.X:0},{c.p.Y:0} {(n == null ? "no room" : $"{n.Position.X:0.0},{n.Position.Y:0.0},{n.Position.Z:0.0}")}"); foreach (var (k, w) in sellers) GD.Print($"seller at {k.Item1 / 10f},{k.Item2 / 10f}: {(w == null ? "no room" : $"{w.x:0.0},{w.z:0.0} {w.clip}")}"); foreach (var t in loot.extra) GD.Print($"offer {t.label} {Hd(t.x, t.z, Ex, Ez):0} m");
        foreach (int who in new[] { Crowd.DOG, Crowd.COW }) { var w = walkers.Add(who, foot.x + 5, foot.z + 2, 0, Colors.White, Walkers.M.Stand); w.animal = true; w.wildT = -1; float far = 0, x0 = w.x, z0 = w.z; int chased = 0; for (int i = 0; i < 24; i++) { Run(0.25f, -1, true); if (w.wild == 1) chased++; far = MathF.Max(far, Hd(w.x, w.z, x0, z0)); } GD.Print($"{(who == Crowd.DOG ? "dog" : "cow")}: chased for {chased / 4f} s, went {far:0.0} m, now wild {w.wild} mode {w.mode}"); if (who == Crowd.DOG) { w.wild = 2; w.wildT = 75; Run(4, -0.7f); GD.Print($"  petted: {Hd(w.x, w.z, foot.x, foot.z):0.0} m behind after walking"); } w.over = true; Run(0.1f); }
        {
            var cow = walkers.list.Find(w => w.who == Crowd.COW && !w.over) ?? walkers.Add(Crowd.COW, v[0], v[1], 0, Colors.White, Walkers.M.Walk); for (float a = 0; a < 6.3f; a += 0.1f) foreach (float r in new[] { 10f, 20, 30 }) { float x = v[0] + MathF.Sin(a) * r, z = v[1] + MathF.Cos(a) * r; if (!land.OnRoad(x, z) && !land.walls.Blocked(x, z, 0.5f) && Enumerable.Range(0, 8).Any(k => land.OnRoad(x + MathF.Sin(k * 0.785f) * 4, z + MathF.Cos(k * 0.785f) * 4))) { cow.x = cow.sx = x; cow.z = cow.sz = z; } }
            cow.animal = true; cow.mode = Walkers.M.Walk; cow.wildT = -1; cow.wild = 0; foot.Start(cow.x + 22, cow.z, 0); float on = 0; for (int i = 0; i < 40; i++) { Run(0.25f); foot.x = cow.x + 22; foot.z = cow.z; if (land.OnRoad(cow.x, cow.z)) on += 0.25f; } int tries = 0; SitIn(car.v); while (cow.wild == 3 && tries++ < 12) { car.v.x = cow.x + 6; car.v.z = cow.z; car.v.yaw = -MathF.PI / 2; hornT = 0; Horn(); for (int i = 0; i < 30; i++) walkers.Step(dt, Ex, Ez, Eyaw, threats, foot); } GD.Print($"cow: {on} s on the road, left after {tries} hoots, mode {cow.mode}"); cow.over = true; car.v.vx = car.v.vz = 0; car.Use(car.v); Door(); foot.busy = null;
        }
        int money = save.money; foreach (string kind in new[] { "pub", "salon", "boutique", "gadgets", "home1", "duplex1", "office", "cafe", "gym", "armoury" })
        {
            var r = rooms.Find(kind, Ex, Ez); if (r == null) continue; var f = r.World(r.dx, -1.6f); foot.Start(f.X, f.Y, r.yaw); rooms.sync = true; for (int i = 0; i < 400 && !r.ready; i++) { Run(0.05f); } var said = new List<string>(); foreach (var g in r.spots.GroupBy(s => s.kind)) { var s = g.First(); foot.pose = null; foot.Start(s.x, s.z, s.yaw); foot.y = s.y; foot.lv = s.lv; foot.busy = null; for (int i = 0; i < 40; i++) { foot.x = foot.px = s.x; foot.z = foot.pz = s.z; Run(0.02f); } foot.x = foot.px = s.x; foot.z = foot.pz = s.z; var t = loot.At(); save.money = 5000; if (t == null) { said.Add($"{g.Key}: nothing"); continue; } if (g.Key is "till" or "case" or "safe" or "arms" or "play" or "darts") { said.Add($"{g.Key}: {t.label}"); continue; } loot.Use(); Run(1); said.Add($"{g.Key}: {t.label} -> {foot.clip}{(foot.pose != null ? " held" : "")}"); if (foot.pose != null) { Run(0.3f, -1); if (foot.pose != null) said.Add("CANNOT GET UP"); } } GD.Print($"{kind}: {string.Join("; ", said)}  hall {hallSize:0.00}");
        }
        save.money = money; GetTree().Quit();
    }
    // --lock "x,z": another person's house stays shut until it is broken open, lets one out again, and a shop opens by itself
    void LockTest(string at)
    {
        ready = false; const float dt = 1 / 60f; if (!foot.active) Door(); var v = at.Split(',').Select(float.Parse).ToArray(); rooms.sync = true; rooms.welcome = Welcome; int bad = 0; void Run(float s, float y = 0) { for (int i = 0; i < s * 60; i++) { rig.yaw = foot.yaw; Sim(default, (0, y, false), dt); rooms.Update(dt, foot.x, foot.z, foot, walkers.list); if (i % 20 == 0) { loot.extra.Clear(); Burgle(loot.extra); } loot.Update(dt, Ex, Ez); } }
        foreach (string kind in new[] { "home1", "home2", "duplex1", "duplex2", "kirana", "cafe" })
        {
            foreach (var r in rooms.all.Where(r => r.name == kind).OrderBy(r => U.Hyp(r.ax - v[0], r.az - v[1])).Take(5))
            {
                police.Reset(); var f = r.Front(1.1f); foot.Start(f.X, f.Y, r.yaw + MathF.PI); foot.busy = null; for (int i = 0; i < 60 && !r.ready; i++) { foot.x = foot.px = f.X; foot.z = foot.pz = f.Y; Run(0.1f); } foot.x = foot.px = f.X; foot.z = foot.pz = f.Y; foot.yaw = r.yaw + MathF.PI; Run(1.2f, -1); bool shut = rooms.inside != r; int money = loot.hot, n = 0; string said = "";
                if (r.home) { foot.x = foot.px = f.X; foot.z = foot.pz = f.Y; for (; n < 6 && !r.broken; n++) { foot.yaw = r.yaw + MathF.PI; Run(0.4f); var t = loot.At(); said += (t?.label ?? "nothing") + ", "; loot.Use(); Run(1.2f); } foot.x = foot.px = f.X; foot.z = foot.pz = f.Y; foot.yaw = r.yaw + MathF.PI; Run(1.3f, -1); }
                bool got = rooms.inside == r; if (r.home && got) { Run(0.4f); var t = loot.extra.Find(t => t.label == "Take the valuables"); if (t != null) { foot.x = foot.px = t.x; foot.z = foot.pz = t.z; foot.y = t.y; foot.lv = t.lv; Run(0.4f); said += loot.At()?.label; loot.Use(); Run(3); } var b = r.World(r.dx, -1.2f); foot.Start(b.X, b.Y, r.yaw); Run(1.5f, -1); }
                bool sale = HOUSES.Any(h => rooms.Find(h.kind, h.x, h.z) == r); bool left = !r.home || rooms.inside != r, ok = sale ? shut && !got : r.home ? shut && got && left && loot.hot > money : got || !shut; if (!ok) bad++; GD.Print($"lock {kind} {r.ax:0},{r.az:0}: ready {r.ready}, stays shut {shut}, {n} kicks [{said}], got in {got}, took {loot.hot - money}, out again {left}, police {police.level}{(police.Pending ? " called" : "")} {(ok ? "ok" : "BAD")}");
            }
        }
        GD.Print($"locks: {bad} bad"); GetTree().Quit();
    }
    // --- A street festival: a cloth roof, strings of lamps and marigolds, drummers and people dancing. Every day at another place
    static readonly (string where, float x, float z)[] FAIRS = { ("Indiranagar", -60, 20), ("MG Road", -3726, -592), ("the park", -5130, -520), ("the lake", -2512, -1560), ("Halasuru", -1700, -620), ("Commercial Street", -3600, -1270) };
    Node3D fair; Place3 fairAt; string fairName = ""; readonly List<Walkers.Person> fairFolk = new(); bool fairTold; StandardMaterial3D bulbs;
    void Fair()
    {
        if (fairAt == null)
        {
            int day = Arg("fair") is string fs ? int.Parse(fs) : DateTime.Now.DayOfYear; var (w, x0, z0) = FAIRS[day % FAIRS.Length]; fairName = w; foreach (float rad in new[] { 5.5f, 4.2f }) for (int r = 0; r < 26 && fairAt == null; r++) for (int a = 0; a < 18; a++) { float x = x0 + MathF.Sin(a * 0.349f) * r * 5, z = z0 + MathF.Cos(a * 0.349f) * r * 5; bool ok = !land.walls.Blocked(x, z, rad) && land.Water(x, z) <= 0; for (int k = 0; k < 8 && ok; k++) ok = !land.OnRoad(x + MathF.Sin(k * 0.785f) * rad, z + MathF.Cos(k * 0.785f) * rad); if (ok && !land.OnRoad(x, z) && !rooms.all.Any(q => MathF.Abs(q.ax - x) < 9 && MathF.Abs(q.az - z) < 9)) { fairAt = new Place3 { x = x, z = z, yaw = rad }; break; } }
            if (fairAt == null) { fairAt = new Place3 { x = 1e7f }; GD.Print("no room for the festival at " + w); return; } GD.Print($"festival: {w}, {fairAt.x:0.0},{fairAt.z:0.0}, {fairAt.yaw} m");
        }
        float d = Hd(fairAt.x, fairAt.z, Ex, Ez); if (d > 190 || inf != null) { if (fair != null) { fair.QueueFree(); fair = null; foreach (var w in fairFolk) w.over = true; fairFolk.Clear(); } return; }
        if (fair == null) FairUp(); if (bulbs != null) bulbs.EmissionEnergyMultiplier = 0.5f + 4.5f * weather.Lamp; if (d < 60 && !fairTold) { fairTold = true; hud.Say("A street festival! Dance, or take a sweet", 4); }
        if (d < 100) { bool any = false; for (int i = 0; i < fairFolk.Count; i++) any |= fairFolk[i].mode == Walkers.M.Act && fairFolk[i].rag == null; audio.Band(any ? new Vector3(fairAt.x, 2, fairAt.z) : null); } else audio.Band(null);
    }
    void FairUp()
    {
        float R = fairAt.yaw, X = fairAt.x, Z = fairAt.z, Y = land.Foot(X, Z); fair = new Node3D { Position = new(X, Y, Z) }; AddChild(fair); var m = new Maker(false, true); float q = R * 0.72f, h = 3.4f; Color red = Fleet.Lin("#b3202c"), yel = Fleet.Lin("#e9a51d"), wood = Fleet.Lin("#8a6a3c"), brass = Fleet.Lin("#b08a3a");
        foreach (var (x, z) in new[] { (-q, -q), (q, -q), (q, q), (-q, q) }) { m.Box(x - 0.05f, 0, z - 0.05f, x + 0.05f, h, z + 0.05f, wood); land.walls.Add(X + x, Z + z, X + x, Z + z, 0.08f); }
        const int S = 12; for (int i = 0; i < S; i++) { float x0 = -q + 2 * q * i / S, x1 = -q + 2 * q * (i + 1) / S; float Hh(float x) => h + 0.9f * (1 - MathF.Abs(x) / q); var nn = new Vector3(x0 < 0 ? -0.35f : 0.35f, 0.93f, 0).Normalized(); m.Quad(new(x0, Hh(x0), q), new(x1, Hh(x1), q), new(x1, Hh(x1), -q), new(x0, Hh(x0), -q), nn, col: i % 2 == 0 ? red : yel); m.Quad(new(x1, Hh(x1), q), new(x0, Hh(x0), q), new(x0, Hh(x0), -q), new(x1, Hh(x1), -q), -nn, col: i % 2 == 0 ? red : yel); } // striped cloth, seen from above and below
        m.Box(-0.2f, 0, -q - 0.2f, 0.2f, 0.25f, -q + 0.2f, brass); m.Box(-0.05f, 0.25f, -q - 0.05f, 0.05f, 1.7f, -q + 0.05f, brass); foreach (float y in new[] { 0.7f, 1.15f, 1.6f }) m.Box(-0.26f + y * 0.08f, y, -q - 0.26f + y * 0.08f, 0.26f - y * 0.08f, y + 0.05f, -q + 0.26f - y * 0.08f, brass); // a lamp stand with three trays
        m.Box(q - 0.9f, 0, -0.8f, q - 0.2f, 0.85f, 0.8f, Fleet.Lin("#d8d2c4")); for (int i = 0; i < 9; i++) { float a = -0.6f + i % 3 * 0.5f, b = q - 0.78f + i / 3 * 0.2f; m.Box(b, 0.85f, a, b + 0.13f, 0.93f, a + 0.3f, i % 2 == 0 ? yel : Fleet.Lin("#c46a2a")); } fair.AddChild(new MeshInstance3D { Mesh = m.Mesh_(City.Skin("wall")), VisibilityRangeEnd = 220 }); land.walls.Add(X + q - 0.55f, Z - 0.5f, X + q - 0.55f, Z + 0.5f, 0.35f, 0.9f);
        bulbs = new StandardMaterial3D { AlbedoColor = new("#fff0c8"), EmissionEnabled = true, Emission = new(1, 0.72f, 0.34f) }; var gold = new StandardMaterial3D { AlbedoColor = Fleet.Lin("#ef8a14").LinearToSrgb(), Roughness = 0.9f }; var lamp = new SphereMesh { Radius = 0.045f, Height = 0.09f, RadialSegments = 8, Rings = 4, Material = bulbs }; var flower = new SphereMesh { Radius = 0.075f, Height = 0.13f, RadialSegments = 7, Rings = 4, Material = gold }; var L = new Spots(); var F = new Spots(); var P = new[] { new Vector2(-q, -q), new(q, -q), new(q, q), new(-q, q) };
        for (int s = 0; s < 4; s++) { Vector2 a = P[s], b = P[(s + 1) % 4]; for (int i = 0; i <= 34; i++) { float t = i / 34f, sag = MathF.Abs(MathF.Sin(t * MathF.PI * 3)) * 0.38f; var p = a.Lerp(b, t); F.Put(p.X, h - 0.05f - sag, p.Y, i, 1, Colors.White); if (i % 2 == 0) L.Put(p.X * 1.02f, h + 0.06f - MathF.Sin(t * MathF.PI) * 0.12f, p.Y * 1.02f, 0, 1, Colors.White); } for (int i = 0; i < 20; i++) F.Put(a.X, 0.4f + i * 0.15f, a.Y, i, 1, Colors.White); for (int i = 0; i < 22; i++) { float t = i / 22f; var p = a * (1 + t * 0.45f); L.Put(p.X, h + 0.2f - t * 1.1f, p.Y, 0, 1, Colors.White); } }
        foreach (var (s, mm) in new[] { (L, (Mesh)lamp), (F, flower) }) if (s.Node(mm) is { } node) { node.VisibilityRangeEnd = 160; node.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off; fair.AddChild(node); } fair.AddChild(new OmniLight3D { Position = new(0, 2.9f, 0), LightColor = new(1, 0.75f, 0.42f), OmniRange = R * 2.2f, LightEnergy = weather.Lamp > 0.2f ? 2.4f : 0, ShadowEnabled = false });
        var drum = new CylinderMesh { TopRadius = 0.16f, BottomRadius = 0.16f, Height = 0.55f, RadialSegments = 12, Rings = 1, Material = new StandardMaterial3D { AlbedoColor = new("#7c3a22"), Roughness = 0.5f } }; bool Has(int who, string c) => crowd.models[who].clips.ContainsKey(c);
        for (int i = 0; i < 12; i++) { bool plays = i < 3; float a = plays ? MathF.PI + (i - 1) * 0.45f : i * 0.698f, r = plays ? q * 0.86f : q * (i % 2 == 0 ? 0.42f : 0.66f); float x = X + MathF.Sin(a) * r, z = Z + MathF.Cos(a) * r; int who = plays ? Crowd.MEN[i * 2] : i % 2 == 0 ? Crowd.WOMEN[i % 7] : Crowd.MEN[i % 9]; if (land.walls.Blocked(x, z, 0.2f)) continue; var w = walkers.Add(who, x, z, plays ? a + MathF.PI : U.Rnd() * 6, Crowd.TINTS[4 + i % 9], Walkers.M.Act); w.tag = "fair"; w.clip = plays ? Has(who, "text") ? "text" : "idle" : Has(who, i % 2 == 0 ? "dance" : "dance2") ? i % 2 == 0 ? "dance" : "dance2" : "talk"; w.t = plays ? 0 : U.Rnd() * 3; fairFolk.Add(w); if (plays) { float y = w.yaw; fair.AddChild(new MeshInstance3D { Mesh = drum, Position = new(x - X + MathF.Sin(y) * 0.34f, 1.02f, z - Z + MathF.Cos(y) * 0.34f), Rotation = new(0, y, MathF.PI / 2), VisibilityRangeEnd = 70 }); } }
    }
    void FairThings(List<Thing> into)
    {
        if (fair == null || run != null && inf != null) return; float q = fairAt.yaw * 0.72f, Y = land.Foot(fairAt.x, fairAt.z); into.Add(new Thing { label = "Join the dance", x = fairAt.x, z = fairAt.z, y = Y, r = 2.2f, then = () => { foot.Pose(U.Rnd() < 0.5f ? "dance" : "dance2"); hud.Say("Move the stick to stop dancing", 3); } }); into.Add(new Thing { label = "Take a sweet", x = fairAt.x + q - 1.2f, z = fairAt.z, y = Y, r = 1.3f, then = () => { foot.hp = foot.st = 100; audio.Play("bell", 0.4f, 1.3f); hud.Say("A laddu as big as your fist", 2.5f); } });
    }
    // --- How big the space round the ears is: 0 in the open, 1 in a great hall
    void Halls()
    {
        float to = 0; if (rooms.Within(Ex, Ez) is Room r) to = U.Clamp(r.w * 2 * r.d / 420, 0.1f, 0.75f); else if (sites.here is { } s && s.Inside(Ex, Ez)) { if (s.In(Ex, Ez, foot.lv) is { open: false } h) { to = U.Clamp((h.x1 - h.x0) * (h.z1 - h.z0) / 260 + (h.tall ? 0.35f : 0.06f), 0.15f, 1); } } if (foot.active && foot.lv >= 50) to = foot.lv == 50 ? 0.4f : foot.lv == 51 ? 0.25f : 0.08f; hallSize += (to - hallSize) * 0.5f; audio.Hall(hallSize);
    }
    float Danger()
    {
        float d = 0; if (inf != null) d = inf.state == 2 ? 2 : inf.state == 1 ? 1.15f : inf.trespass ? 0.85f : 0.45f; else if (run?.q?.act is "race" or "chase") d = 1.9f; if (police.level > 0) d = MathF.Max(d, police.seen ? 2 : 1.1f); foreach (var w in walkers.list) if (w.foe && !w.beaten && w.hp > 0 && Hd(w.x, w.z, Ex, Ez) < 45) d = MathF.Max(d, w.gun != null && w.sees ? 2 : 1); if (foot.active && foot.fighting) d = MathF.Max(d, 1.5f); return d;
    }
    void Life(float dt)
    {
        loot.onSong ??= music.Song; rooms.welcome ??= Welcome; hornT -= dt; callT -= dt; if ((lifeT -= dt) < 0) { lifeT = 0.25f; Halls(); Boards(); Fair(); danger = Danger(); int near = 0; foreach (var w in walkers.list) if (!w.animal && Hd(w.x, w.z, Ex, Ez) < 18) near++; audio.Folk = MathF.Min(1, near / 14f) * (hallSize > 0.05f && inf == null ? 1.3f : 1); }
        var M = land.metro; audio.Train(M.Here, M.Speed, M.Near, trip != null || foot.active && foot.lv == 52); music.Update(dt, film != null ? 0.45f : danger, hud.opt["Music"] != "Off" && hud.opt["Sound"] == "On", voices.Talking);
    }
}
