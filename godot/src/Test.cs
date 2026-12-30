using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Checks made while building: a fight that plays itself, and a chase.
public partial class Main
{
    float brawlT; int wins, falls; void Brawl(float dt)
    {
        if (!foot.active) { Door(); return; } brawlT += dt; if (brawlT < dt * 1.5f) { for (int i = 0; i < 2; i++) { var v = traffic.moving.FirstOrDefault() ?? car.v; var w = walkers.Eject(v, foot.x + MathF.Sin(foot.yaw) * (2 + i), foot.z + MathF.Cos(foot.yaw) * (2 + i), null, true, i == 0 ? 0 : Crowd.WOMEN[1], hp: 100); w.x = w.sx = foot.x + MathF.Sin(foot.yaw + i) * 2; w.z = w.sz = foot.z + MathF.Cos(foot.yaw + i) * 2; w.y = foot.y; w.tough = true; } }
        if (brawlT > 1.2f && foot.act == null && foot.rag == null) { Around(); foot.Attack(walkers.list, null, U.Rnd() < 0.3f, close); }
    }
    // Every kind of vehicle, parked and with somebody in it: walk up, take it, drive off, get out again
    void Steal()
    {
        ready = false; const float dt = 1 / 60f; var parked = new List<Veh>(); for (int q = -12; q <= 12; q++) for (int p = -12; p <= 12; p++) traffic.Around(car.v.x + q * 34, car.v.z + p * 34, b => { if (!parked.Contains(b)) parked.Add(b); }); police.say = (_, _) => { }; police.onBusted = () => police.Reset(); Door(); for (int i = 0; i < 60; i++) Sim(default, default, dt);
        foreach (bool driven in new[] { false, true }) foreach (var g in traffic.moving.Select(v => v.k.name).Concat(parked.Select(v => v.k.name)).Distinct().ToList())
        {
            int took = 0, tries = 0; string last = ""; foreach (var b in (driven ? traffic.moving.Where(v => v.mode == Mode.Drive && v.traffic) : parked.Where(v => v.mode == Mode.Parked)).Where(v => v.k.name == g).Take(5).ToList())
            {
                if (!foot.active) { car.v.vx = car.v.vz = 0; car.Use(car.v); Door(); } police.Reset(); foot.hp = 100; foot.rag = null; foot.act = null; foot.busy = null; tries++; b.vx = b.vz = 0; float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw), w = b.k.hw + 0.6f; foot.x = b.x - c * w; foot.z = b.z + s * w; foot.y = land.Height(foot.x, foot.z); if (land.walls.Blocked(foot.x, foot.z, 0.2f)) { foot.x = b.x + c * w; foot.z = b.z - s * w; }
                if (driven) { b.grab = 1; for (int i = 0; i < 6; i++) { b.vx = b.vz = 0; Sim(default, default, dt); } } if (traffic.Nearest(foot.x, foot.z, 1.9f) != b) { last = "another vehicle nearer"; tries--; continue; } int n0 = walkers.list.Count; hud.said = ""; Door(); for (int i = 0; i < 150 && foot.active; i++) Sim(default, default, dt); if (car.v == b && !foot.active) { took++; last = $"{walkers.list.Count - n0:+0;-0;0} people, wanted {police.level}"; float x0 = b.x, z0 = b.z; for (int i = 0; i < 120; i++) Sim(new Wheel { gas = 1 }, default, dt); if (U.Hyp(b.x - x0, b.z - z0) < 1) last += ", did not move"; car.v.vx = car.v.vz = 0; car.Use(car.v); if (foot.active) last += " fell off"; } else last = hud.said + $" busy {foot.busy != null} rag {foot.rag != null}";
            }
            if (tries > 0) GD.Print($"steal {(driven ? "driven" : "parked")} {g}: {took} of {tries} ({last})");
        }
        GetTree().Quit();
    }
    // Is getting away possible? Break the line of sight, then stay hidden
    void Escape() { ready = false; const float dt = 1 / 60f; bool free = false; police.onEscape = () => free = true; int busts = 0; police.onBusted = () => { busts++; police.Reset(); }; foreach (string kind in new[] { "fight", "theft", "patrol" }) { police.Reset(); free = false; police.Crime(kind, car.v.x, car.v.z); police.level = Math.Max(1, police.level); for (int i = 0; i < 300; i++) Sim(default, default, dt); int lv = police.level; var l = traffic.lanes.Where(q => q.line[0].DistanceTo(new(car.v.x, car.v.z)) is > 260 and < 420).OrderBy(q => q.line[0].DistanceTo(new(car.v.x, car.v.z)) + U.Rnd() * 90).First(); car.v.x = l.line[0].X; car.v.z = l.line[0].Y; car.Use(car.v); int t = 0, seen = 0; for (; t < 120 * 60 && !free && police.level > 0; t++) { Sim(default, default, dt); if (police.seen) seen++; } GD.Print($"escape from {kind}, level {lv}: {(free ? $"free after {t / 60} s" : "not free")}, busted {busts}, seen {seen / 60} s, now level {police.level}"); } GetTree().Quit(); }
    static void Wavs(string dir) { var y = new Synth(); y.Make(); foreach (var (k, (d, loop)) in y.made) { var b = new byte[d.Length * 4]; Buffer.BlockCopy(d, 0, b, 0, b.Length); System.IO.File.WriteAllBytes($"{dir}/{k}{(loop ? ".loop" : "")}.f32", b); } }
    int sceneN; void Scene(string what, float dt)
    {
        if (sceneN++ > 0) { if (what == "chase" && police.level == 0) police.Crime("patrol", car.v.x, car.v.z); return; } var v = car.v; float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw); void Bash(Veh b, float l, float f, float nx, float nz, float dv) { float bs = MathF.Sin(b.yaw), bc = MathF.Cos(b.yaw); b.Dent(b.x + bc * l + bs * f, b.z - bs * l + bc * f, nx * bc + nz * bs, -nx * bs + nz * bc, dv); }
        if (what == "faces") { for (int i = 0; i < 10; i++) { var w = walkers.Eject(v, v.x, v.z, null, false, i, Crowd.TINTS[(i * 5 + 2) % Crowd.TINTS.Length]); w.x = w.sx = v.x + s * (3 + i % 2 * 0.5f) - c * (i * 0.62f - 5.6f); w.z = w.sz = v.z + c * (3 + i % 2 * 0.5f) + s * (i * 0.62f - 5.6f); w.mode = Walkers.M.Stand; w.clip = "idle"; w.yaw = v.yaw + MathF.PI; w.y = land.Height(w.x, w.z); GD.Print($"face {i} at {w.x:0.0} {w.z:0.0}"); } traffic.target = 0; } if (what == "dents") { int i = 0; foreach (var k in new[] { "sedan", "suv", "police" }) { var b = new Veh { k = fleet.kinds[k], paint = Fleet.Lin(Fleet.PAINTS[k][0]), mode = Mode.Rest, rested = 1e9f, x = v.x + s * (6 + i * 5) - c * (i % 2 * 3 - 1), z = v.z + c * (6 + i * 5) + s * (i % 2 * 3 - 1), yaw = v.yaw + 2.4f + i }; Bash(b, 0.4f, b.k.hl, 0, -1, 4 + i * 4); Bash(b, b.k.hw, 0.3f, -1, 0, 7); b.dmg = 60 + i * 18; traffic.Store(b); i++; } Bash(v, -0.5f, -v.k.hl, 0, 1, 9); Bash(v, v.k.hw, -1.2f, -1, 0, 5); v.dentN++; car.Use(v); }
    }
    // Rules only: fight, get a wanted level, run away by car
    void Trouble(float seconds)
    {
        ready = false; const float dt = 1 / 60f; police.say = (t, _) => GD.Print($"  [{police.clock:0}s] {t}"); int busted = 0, escaped = 0; police.onBusted = () => { busted++; police.Reset(); }; police.onEscape = () => escaped++; Door(); int hitN = 0, hurtN = 0, near = 0, seen = 0, wall = 0, stuck = 0, frames = 0; float close0 = 1e9f; var land0 = foot.onLand; foot.onLand = (a, b, c, d, e, f) => { hitN++; land0(a, b, c, d, e, f); }; var h0 = foot.onHurt; foot.onHurt = g => { hurtN++; h0(g); }; var watch = System.Diagnostics.Stopwatch.StartNew(); double worst = 0; Lane lane = null; int at = 1;
        for (int i = 0; i < seconds * 60; i++)
        {
            double t0 = watch.Elapsed.TotalMilliseconds; if (i < 40 * 60) { Brawl(dt); Sim(default, default, dt); if (foot.hp <= 0) foot.hp = 60; if (i % 600 == 599) GD.Print($"  fight {i / 60}s: landed {hitN}, taken {hurtN}, hp {foot.hp:0}, fighting {walkers.list.Count(w => w.mode == Walkers.M.Fight)}, down {walkers.list.Count(w => w.rag != null)}, fleeing {walkers.list.Count(w => w.mode == Walkers.M.Flee)}, level {police.level}"); }
            else
            {
                if (foot.active) { if (foot.rag != null) { Sim(default, default, dt); continue; } foot.x = car.v.x; foot.z = car.v.z; foot.Stop(); traffic.Take(car.v); car.Use(car.v); if (police.level == 0) police.Crime("patrol", car.v.x, car.v.z); }
                var me = new Vector2(car.v.x, car.v.z); if (lane == null || lane.line[Math.Min(at, lane.line.Length - 1)].DistanceTo(me) > 40) { float bd = 1e9f; foreach (var l in traffic.lanes) for (int q = 1; q < l.line.Length; q++) { float d = Geometry2D.GetClosestPointToSegment(me, l.line[q - 1], l.line[q]).DistanceTo(me) + (MathF.Abs(U.Wrap(U.YawOf(l.line[q - 1], l.line[q]) - car.v.yaw)) > 1 ? 30 : 0); if (d < bd) { bd = d; lane = l; at = q; } } }
                while (at < lane.line.Length && lane.line[at].DistanceTo(me) < 8) at++; if (at >= lane.line.Length) { if (traffic.from.TryGetValue(lane.end, out var nx)) { lane = U.Pick(nx); at = 0; } else { lane = null; continue; } } var to = lane.line[at]; traffic.target = 25; foreach (var o in traffic.moving.Where(o => o.mode != Mode.Hunt && U.Hyp(o.x - me.X, o.z - me.Y) < 30).ToList()) traffic.Drop(o); float err = U.Wrap(MathF.Atan2(to.X - me.X, to.Y - me.Y) - car.v.yaw); car.health = 100; stuck = MathF.Abs(car.speed) < 0.5f ? stuck + 1 : 0; bool back = stuck > 60 && stuck < 160; if (stuck > 200) stuck = 0; Sim(new Wheel { steer = U.Clamp(-err * 1.6f * (back ? -1 : 1), -1, 1), gas = back ? 0 : car.speed < (MathF.Abs(err) > 0.4f ? 6 : 19) ? 1 : 0, brake = back ? 1 : 0 }, default, dt); frames++; float n = police.units.Select(b => U.Hyp(b.x - car.v.x, b.z - car.v.z)).DefaultIfEmpty(1e9f).Min(); if (n < 25) near++; close0 = MathF.Min(close0, n); if (police.seen) seen++; wall += police.units.Count(b => b.hunt != null && !b.hunt.ghost && land.walls.Blocked(b.x, b.z, 0.3f)); if (i % 900 == 899) GD.Print($"  chase {i / 60}s: level {police.level}, units {string.Join(" ", police.units.Select(b => $"{U.Hyp(b.x - car.v.x, b.z - car.v.z):0}m/{U.Hyp(b.vx, b.vz):0}{(b.hunt.ghost ? "g" : "")}{(b.hunt.officer != null ? "o" : "")}"))}, speed {car.speed:0} at {car.v.x:0},{car.v.z:0} stuck {stuck} err {err:0.0} surface {car.ground} air {car.air:0.0}, busted {busted}, escaped {escaped}"); if (police.level == 0 && i % 1200 == 0) police.Crime("patrol", car.v.x, car.v.z);
            }
            if (i > 600) worst = Math.Max(worst, watch.Elapsed.TotalMilliseconds - t0); if (walkers.list.Any(p => !float.IsFinite(p.x + p.y + p.z)) || traffic.moving.Any(b => !float.IsFinite(b.x + b.z)) || !float.IsFinite(car.v.x)) { GD.Print("  NaN!"); break; }
        }
        GD.Print($"trouble: hits landed {hitN}, taken {hurtN}, police near {100f * near / Math.Max(1, frames):0}% seen {100f * seen / Math.Max(1, frames):0}% closest {close0:0.0} m, units in walls {wall}, busted {busted}, escaped {escaped}, people in walls {walkers.list.Count(p => land.walls.Blocked(p.x, p.z, 0.12f, 0.4f))}, {watch.Elapsed.TotalMilliseconds / (seconds * 60):0.00} ms a step, worst {worst:0.0}"); GetTree().Quit();
    }
}
