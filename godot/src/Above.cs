using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Steps of a mission that happen above the street: landing on a tower, clearing the sky of drones, shaking them off, and a chase through the air.
public partial class Main
{
    Veh prey; Watch.Eye preyEye; float preyHp; int dronesFrom;
    // The deck or the roof a mission means: the one nearest to a point of the map
    Skies.Deck DeckAt(JsonElement p) => sky.decks.MinBy(d => U.Hyp(d.t.x - p[0].GetSingle(), d.t.z - p[1].GetSingle())); Tower RoofAt(JsonElement p) => land.wide.towers.MinBy(t => U.Hyp(t.x - p[0].GetSingle(), t.z - p[1].GetSingle()));
    Place3 High(JsonElement p, float dx, float dz)
    {
        if (Get(p, "deck", out var d)) { var k = DeckAt(d); float r = U.Hyp(dx, dz), q = r > 4.6f ? 4.6f / r : 1; return new Place3 { x = k.at.X + dx * q, z = k.at.Z + dz * q, y = k.at.Y, lv = 53, yaw = k.t.yaw - MathF.PI / 2 }; }
        var t = RoofAt(p.GetProperty("roof")); float s = MathF.Sin(t.yaw), c = MathF.Cos(t.yaw), u = t.w * 0.75f + U.Clamp(dx * 0.4f, -t.w * 0.14f, t.w * 0.14f), v = U.Clamp(dz * 1.6f, -t.d * 0.7f, t.d * 0.7f), x = t.x + u * c + v * s, z = t.z - u * s + v * c; return new Place3 { x = x, z = z, y = sky.Floor(x, z, t.Top + 0.5f), lv = 53, yaw = t.yaw + MathF.PI / 2 };
    }
    static bool IsHigh(JsonElement p) => p.ValueKind == JsonValueKind.Object && (p.TryGetProperty("deck", out _) || p.TryGetProperty("roof", out _));
    Stand_ NearStand(float x, float z, bool ground = false) => stands.Where(s => !ground || s.deck == null).MinBy(s => s.deck != null && LiftAt(s) is var (a, b) ? U.Hyp(a - x, b - z) : U.Hyp(s.x - x, s.z - z));
    // Where to find a pod, when there is none under you
    void ToPod() { var s = NearStand(Ex, Ez); float x = s.x, z = s.z; if (s.deck != null && LiftAt(s) is var (a, b)) (x, z) = (a, b); if (foot.lv == 53 && traffic.Pod(foot.x, foot.y, foot.z, 30) is Veh p) { Goal(p.x, p.z, p.y, 1, 2); hintText = "Get into the pod"; return; } Guide(x, z, "Pods"); Goal(x, z, sky.Ground(x, z), 1, 1.6f); hintText = s.deck != null ? "Take the lift up to the pods" : "Find a pod"; }
    bool AboveStart(Now n)
    {
        var q = n.q; switch (n.act)
        {
            case "land": n.p = High(q.GetProperty("to"), 0, 0); return true;
            case "drones": dronesFrom = watch.shot; n.all = (int)Num(q, "n", 3) + (Dif.crowd > 0 ? 1 : 0); eyesMin = Math.Min(3, n.all); watch.Clear(); return true;
            case "shake": eyesMin = 3; n.t = 0; dronesFrom = watch.shot; n.all = (int)Num(q, "n", 4); return true;
            case "air": n.p = null; preyHp = Num(q, "hp", 420) * Dif.hp; prey = null; return true;
        }
        return false;
    }
    void AboveEnd() { eyesMin = 0; if (preyEye != null) watch.all.Remove(preyEye); preyEye = null; if (prey != null) traffic.high.Remove(prey); prey = null; }
    string AboveTick(Now n, float dt)
    {
        var q = n.q; float mx = Ex, mz = Ez, my = foot.active ? foot.y : car.v.y; switch (n.act)
        {
            case "land":
            {
                var p = n.p; float h = p.y ?? 0, d = Hd(p.x, p.z, mx, mz); if (MathF.Abs(my - h) < 3 && d < Num(q, "r", 13) && (foot.active || car.landed)) return ""; Goal(p.x, p.z, h, 0, 3); bool flying = !foot.active && car.Pod; var s = Get(q.GetProperty("to"), "deck", out var dk) ? stands.Find(o => o.deck == DeckAt(dk)) : null;
                if (flying) { Guide(p.x, p.z, Str(q, "title", "The tower")); hintText = d < 60 ? my < h - 1 ? $"Go up: {h - my:0} m more" : "Hold DOWN to land" : Str(q, "text", "Fly to the tower"); counted = $"{d:0} m"; } else if (s != null && LiftAt(s) is var (a, b) && foot.lv != 53) { Guide(a, b, "The lift"); Goal(a, b, sky.Ground(a, b), 1, 1.6f); hintText = "Take the lift at the foot of the tower, or come by pod"; } else ToPod(); return null;
            }
            case "drones": { int down = watch.shot - dronesFrom, left = n.all - down; eyesMin = Math.Min(3, Math.Max(1, left)); counted = $"{Math.Min(down, n.all)}/{n.all}"; watch.next = MathF.Min(watch.next, 4); if (left <= 0) { eyesMin = 0; return ""; } foreach (var e in watch.all) if (e.dead < 0) Goal(e.p.X, e.p.Z, e.p.Y - 1, 2, 2); if (guns.Held == null) hintText = "Take out a gun: the round button on the right"; else if (guns.Clip == 0 && guns.Ammo == 0) guns.Give(guns.Held.name, guns.Held.mag * 2); return null; }
            case "shake": { int down = watch.shot - dronesFrom; n.gt += dt; if (n.gt > 6 && !watch.seen) n.t += dt; else if (watch.seen) n.t = MathF.Max(0, n.t - dt * 2); barV = MathF.Min(1, n.t / 9); counted = $"{Math.Min(down, n.all)}/{n.all} shot"; hintText = watch.seen ? "Drones behind you. Get low, get under a roof, or shoot them" : "Stay out of their sight"; if (n.t > 9 || down >= n.all) { eyesMin = 0; return ""; } return null; }
            case "air":
            {
                var way = q.GetProperty("way"); Vector2 W(int i) { var g = way[i % way.GetArrayLength()]; return new(g[0].GetSingle(), g[1].GetSingle()); } float top = Num(q, "speed", 24) * Dif.rival;
                if (prey == null) { var f = High(q.GetProperty("from"), 0, 0); prey = new Veh { k = fleet.kinds["pod"], paint = Fleet.Lin(Str(q, "color", "#101418")), x = f.x, y = (f.y ?? 0) + 3, z = f.z, yaw = f.yaw, mode = Mode.Rest, tag = "prey", driven = true }; prey.Snap(); traffic.high.Add(prey); preyEye = new Watch.Eye { boss = true, hp = preyHp, i = 9, p = new(f.x, prey.y + 1, f.z) }; watch.all.Add(preyEye); n.k = 0; n.gone = 0; audio.Play("whiz", 0.6f); }
                var v = prey; var e = preyEye; float d = n.dist = MathF.Sqrt((v.x - mx) * (v.x - mx) + (v.z - mz) * (v.z - mz) + (v.y - my) * (v.y - my)); if (!watch.all.Contains(e) && e.dead < 0) watch.all.Add(e);
                if (e.hp <= 0) { if (e.dead < 0) e.dead = 0; n.t += dt; v.vy_ -= 9.8f * dt; v.y += v.vy_ * dt; v.x += v.vx * dt * 0.7f; v.z += v.vz * dt * 0.7f; v.yaw += dt * 2.2f; v.tilt = MathF.Min(0.7f, n.t); if (U.Rnd() < dt * 20) fx.Smoke(v.x, v.y + 1, v.z, true); float g = sky.Floor(v.x, v.z, v.y); if (v.y > g + 0.1f && n.t < 14) { hintText = Str(q, "fall", "They are going down"); return null; } v.y = g; fx.Crash(v.x, g + 0.5f, v.z, 14); audio.Crash(v.x, g, v.z, 12, false); rig.shake = 0.4f; Buzz(160); run.last2 = (v.x, v.z); watch.all.Remove(e); return ""; }
                var to = W(n.k); float dx = to.X - v.x, dz = to.Y - v.z, far = U.Hyp(dx, dz); if (far < 45) n.k++; float want = MathF.Atan2(dx, dz); v.w += (U.Clamp(U.Wrap(want - v.yaw) * 1.6f, -0.9f, 0.9f) - v.w) * U.Damp(3, dt); v.yaw += v.w * dt; float sp = top * (d > 130 ? 0.55f : d > 75 ? 0.8f : d < 25 ? 1.12f : 1), s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw); n.heat += (sp - n.heat) * U.Damp(1.2f, dt); v.vx = s * n.heat; v.vz = c * n.heat; float clear = 0; for (float a = 0; a < 70; a += 9) clear = MathF.Max(clear, sky.Top(v.x + s * a, v.z + c * a)); float alt = MathF.Max(clear + 9, Num(q, "high", 48) + 10 * MathF.Sin(n.t += dt * 0.4f)); v.vy_ += (U.Clamp((alt - v.y) * 0.9f, -7, 15) - v.vy_) * U.Damp(2.5f, dt); float x = v.x + v.vx * dt, z = v.z + v.vz * dt; if (sky.Solid(x, z, v.y, v.y + 1.6f)) { v.vy_ = 15; n.heat *= 0.9f; } else { v.px = v.x; v.pz = v.z; v.x = x; v.z = z; } v.y += v.vy_ * dt; v.tilt = -v.w * 0.35f; e.p = new(v.x, v.y + 1, v.z); e.yaw = v.yaw;
                barV = MathF.Max(0, e.hp / preyHp); counted = $"{d:0} m"; Goal(v.x, v.z, v.y, 2, 3); if (foot.active || !car.Pod) { ToPod(); hintText = "Get into a pod, quickly"; n.outT += dt; return n.outT > 50 ? "They got away" : null; } n.outT = 0; Guide(v.x, v.z, "The black pod"); hintText = d > 60 ? "Catch up" : guns.Held == null || !Guns.Short(guns.Held) ? "Take out a small gun" : "Shoot it down"; if (guns.Held != null && guns.Clip == 0 && guns.Ammo == 0) guns.Give(guns.Held.name, guns.Held.mag * 2); if (d > 420) { if ((n.gone += dt) > 12) return "They got away"; } else n.gone = 0; return null;
            }
        }
        return null;
    }
    // Whoever stands on a roof stays on it
    void HoldOn() { foreach (var w in walkers.list) { if (w.lv != 53 || w.rag != null) { w.roofY = float.NaN; continue; } float f = sky.Floor(w.x, w.z, w.y); if ((f < w.y - 1.2f || sky.Solid(w.x, w.z, w.y + 0.4f, w.y + 1.2f)) && !float.IsNaN(w.roofY)) { w.x = w.roofX; w.z = w.roofZ; w.y = w.roofY; w.yaw += 2.2f; } else { w.roofX = w.x; w.roofZ = w.z; w.roofY = w.y = f; } } }
}
