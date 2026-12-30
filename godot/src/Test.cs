using Godot; using System; using System.Linq;
namespace Namma;

// Checks made while building: a fight that plays itself, and a chase.
public partial class Main
{
    float brawlT; int wins, falls; void Brawl(float dt)
    {
        if (!foot.active) { Door(); return; } brawlT += dt; if (brawlT < dt * 1.5f) { for (int i = 0; i < 2; i++) { var v = traffic.moving.FirstOrDefault() ?? car.v; var w = walkers.Eject(v, foot.x + MathF.Sin(foot.yaw) * (2 + i), foot.z + MathF.Cos(foot.yaw) * (2 + i), null, true, i == 0 ? 0 : Crowd.WOMEN[1], hp: 100); w.x = w.sx = foot.x + MathF.Sin(foot.yaw + i) * 2; w.z = w.sz = foot.z + MathF.Cos(foot.yaw + i) * 2; w.y = foot.y; w.tough = true; } }
        if (brawlT > 1.2f && foot.act == null && foot.rag == null) { Around(); foot.Attack(walkers.list, null, U.Rnd() < 0.3f, close); }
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
