using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// The heart of a contract: a leader among guards who do not know you are there. Creep up from behind, shoot from far
// away, or walk in shooting. Once they notice, the guards fight and the leader makes for the car, if there is one.
public partial class Main
{
    float Eyes(Now n) => Num(n.q, "eyes", 14) * (0.5f + Dif.need * 0.5f) * (!foot.active ? 0.55f : foot.duck ? foot.cover ? 0.3f : 0.5f : foot.v > 3.2f ? 1.25f : 1);
    void HitStart(Now n)
    {
        var q = n.q; var foes = Each(q, "foes").ToList(); var at = q.GetProperty("at"); var list = new List<JsonElement> { foes[0] }; foreach (var f in foes.Skip(1)) for (int i = 0; i < (int)Num(f, "n", 1); i++) list.Add(f); if (foes.Count > 1 && !Yes(q, "exact")) { if (Dif.crowd > 0) list.Add(foes[^1]); else if (Dif.crowd < 0 && list.Count > 1) list.RemoveAt(list.Count - 1); }
        bool inside = !Arr(at) && at.ValueKind != JsonValueKind.String; var put = new List<(float x, float z)>();
        for (int i = 0; i < list.Count; i++)
        {
            var f = list[i]; bool own = Get(f, "at", out var fa); int k = i; Walkers.Person w = null; float a = i * 2.4f, r = i == 0 || own && Num(f, "n", 1) == 1 ? 0 : inside ? 1.5f : 3.2f + i % 3 * 1.5f; var p = Fix(own ? fa : at, put, b => { Move(w, b); if (k < n.posts.Count) { n.posts[k] = b; Face_(w, n, k); } }, MathF.Cos(a) * r, MathF.Sin(a) * r); put.Add((p.x, p.z)); w = Foe(p, f); n.foes.Add(w); n.posts.Add(p); n.away.Add(0); Face_(w, n, k);
            var t = new Thing { r = 1.9f, x = p.x, z = p.z, y = w.y, lv = w.lv }; t.then = () => { if (w.hp <= 0 || n.on) return; foot.yaw = MathF.Atan2(w.x - foot.x, w.z - foot.z); foot.fistsDown(); foot.Start("hook"); n.gone = 1; float dx = MathF.Sin(foot.yaw), dz = MathF.Cos(foot.yaw); audio.Play("blow1", 0.7f); Buzz(40); walkers.Shot(w, 9999, dx, dz, 0.4f); }; n.things.Add(t); loot.extra.Add(t);
        }
        n.p = Where(at); n.all = guns.shotN; if (Get(q, "car", out var c)) { var old = traffic.Tagged("getaway"); if (old != null && old != car.v) traffic.Drop(old); var near = n.p.door ?? n.p; var s = traffic.Slot(near.x + 7, near.z + 7, 70, homeCar == null ? new() : new() { (homeCar.x, homeCar.z) }, Str(c, "kind", "sedan")); n.cars.Add(traffic.Stand(Str(c, "kind", "sedan"), Str(c, "color", CROWN), s.x, s.z, s.yaw, "getaway")); }
    }
    // The leader looks away from the door, the guards look outwards
    void Face_(Walkers.Person w, Now n, int i) { var p = n.posts[i]; var c = n.posts[0]; n.away[i] = i == 0 ? p.door != null ? MathF.Atan2(p.x - p.door.x, p.z - p.door.z) : p.yaw + 2.5f : MathF.Atan2(p.x - c.x, p.z - c.z); w.yaw = n.away[i]; }
    // What the guards can see just now, painted on the ground: shorter when you crouch, red when they are nearly sure
    Many fan;
    void Fans()
    {
        if (fan == null) { var st = new SurfaceTool(); st.Begin(Mesh.PrimitiveType.Triangles); const int N = 14; for (int i = 0; i < N; i++) for (int k = 0; k < 3; k++) { float a = -1.05f + 2.1f * (i + (k == 1 ? 1 : 0)) / N; st.AddVertex(k == 0 ? Vector3.Zero : new(MathF.Sin(a), 0, MathF.Cos(a))); } fan = new Many(ring.Node.GetParent<Node3D>(), st.Commit(), new ShaderMaterial { Shader = new Shader { Code = "shader_type spatial;render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;varying vec4 c;varying float r;void vertex(){c=INSTANCE_CUSTOM;r=length(VERTEX.xz);}void fragment(){ALBEDO=c.rgb;ALPHA=c.a*(.45+.9*smoothstep(.95,.99,r))*(1.-.35*r);}" } }, 12, false, false); }
        fan.Count = 0; if (run?.q is Now n && n.act == "hit" && !n.on && film == null && !Yes(n.q, "open")) { float e = Eyes(n); var tone = new Color("#ffe9a8").Lerp(new Color("#ff3b28"), MathF.Min(1, n.heat * 1.3f)); foreach (var w in n.foes) if (!w.beaten && w.rag == null && MathF.Abs(w.y - Ey) < 2.5f && Hd(w.x, w.z, Ex, Ez) < 48) fan.Add(new Transform3D(new Basis(Vector3.Up, w.yaw).Scaled(new(e, 1, e)), new(w.x, w.y + 0.09f, w.z)), new Color(tone.R, tone.G, tone.B, 0.42f)); } if (inf is { ready: true } I && Dif.crowd <= 0 && film == null) foreach (var e in I.souls) if (!e.down && !e.gone && e.role is "guard" or "body" && e.w.rag == null && MathF.Abs(e.w.y - Ey) < 2 && Hd(e.w.x, e.w.z, Ex, Ez) < 26) { bool mind = I.trespass || I.crime > 0 || I.burnt.Contains(I.wear.ToString()) || I.state == 2, wary = e.sharp && I.wear != 0; var c = mind ? new Color("#ff5a3c") : wary ? new Color("#ffb52e") : new Color("#cfe6ff"); float r = mind ? 9 : wary ? 8 : 5; if (fan.Count < 12) fan.Add(new Transform3D(new Basis(Vector3.Up, e.w.yaw).Scaled(new(r, 1, r)), new(e.w.x, e.w.y + 0.07f, e.w.z)), new Color(c.R, c.G, c.B, mind || wary ? 0.34f : 0.14f)); } fan.Send();
    }
    float Ey => foot.active ? foot.y : car.v.y;
    void Alarm(Now n, string why)
    {
        if (n.on) return; n.on = true; n.heat = 0; n.t = 0; foreach (var t in n.things) t.gone = true; if (!Yes(n.q, "open")) { run.loud = true; hud.Say(why, 3); audio.Play("tick", 1.2f); Buzz(90); } subs.AddRange(Lines(n.q, "shout")); foreach (var b in n.cars) if (traffic.own.Contains(b)) guns.hostile.Add(b);
    }
    void Stroll(Walkers.Person w, float x, float z, int lv, float v, float dt) { int was = land.walls.Floor; land.walls.Floor = w.lv; w.actor = true; walkers.Seek(w, x, z, lv, v, dt); w.y = land.Foot(w.x, w.z); land.walls.Floor = was; if (w.lv != 53) w.lv = sites.Level(w.x, w.z, w.y); if (w.clip == "guard") w.clip = "idle"; }
    string Hitting(Now n, float dt)
    {
        var q = n.q; var boss = n.foes[0]; float mx = Ex, mz = Ez, my = foot.active ? foot.y : car.v.y; if (n.posts.Any(p => p.room is { ready: false }) == false) n.said = true;
        if (boss.hp <= 0 || boss.beaten || !walkers.list.Contains(boss)) { boss.beaten = true; run.last2 = (boss.x, boss.z); foreach (var t in n.things) t.gone = true; audio.Play("bell", 0.6f); if (!n.on) hud.Say("Done, and nobody noticed", 4); return ""; }
        guns.sure = !n.on; int left = 0; float d0 = Hd(boss.x, boss.z, mx, mz) + MathF.Abs(boss.y - my) * 3, near = 1e9f; bool seen = false, live = Hd(boss.x, boss.z, mx, mz) < 160; for (int i = 0; i < n.foes.Count; i++) { var w = n.foes[i]; if (w.hp <= 0 && !w.beaten) w.beaten = true; if (w.beaten || !walkers.list.Contains(w)) { n.things[i].gone = true; if (n.paid.Add(w) && n.on) foot.hp = MathF.Min(100, foot.hp + 14); w.actor = false; continue; } if (i > 0) left++; float d = Hd(w.x, w.z, mx, mz) + MathF.Abs(w.y - my) * 3; near = MathF.Min(near, d); if (d < 45) Goal(w.x, w.z, w.y, i == 0 ? 2 : 1, 2.05f); }
        if (d0 >= 45) Goal(boss.x, boss.z, boss.y, 2, 2.05f); counted = left > 0 ? left == 1 ? "1 guard" : $"{left} guards" : ""; if (d0 > 14) { var o = n.p.room != null && Outside(n.p) && Hd(boss.x, boss.z, n.p.x, n.p.z) < 14 ? n.p.door : new Place3 { x = MathF.Round(boss.x / 6) * 6, z = MathF.Round(boss.z / 6) * 6 }; Guide(o.x, o.z, Str(q, "title", "Your target")); } else if (nav.pin != null && nav.mission) nav.Clear();
        if (!n.on)
        {
            if (!live) return null; if (!n.near && d0 < 62) { n.near = true; if (run.limit < 0) Mark(); } if (Yes(q, "open")) { if (near < Num(q, "wake", 30)) Alarm(n, ""); return null; } n.t += dt; float eyes = Eyes(n), look = 0;
            var way = Each(q, "walk").ToList(); for (int i = 0; i < n.foes.Count; i++)
            {
                var w = n.foes[i]; if (w.beaten || w.rag != null) continue; if (w.mode == Walkers.M.Fight || w.hp < w.full) { Alarm(n, "They know you are here"); return null; } var t = n.things[i]; bool still = true;
                if (way.Count > 0) { if (i == 0) { var g = way[n.k % way.Count]; if (Hd(w.x, w.z, g[0].GetSingle(), g[1].GetSingle()) < 1.4f || n.gt > 40) { n.count += dt; if (n.count > 8 || n.gt > 40) { n.count = 0; n.gt = 0; n.k++; } } else { n.gt += dt; Stroll(w, g[0].GetSingle(), g[1].GetSingle(), 0, 1.05f, dt); still = false; } } else { float s = MathF.Sin(boss.yaw), c = MathF.Cos(boss.yaw), l = (i % 2 * 2 - 1) * (1.5f + i / 2 * 0.5f), f = i < 3 ? 1.6f : -2.4f - i * 0.4f, x = boss.x + s * f + c * l, z = boss.z + c * f - s * l; if (Hd(w.x, w.z, x, z) > 1.1f) { Stroll(w, x, z, 0, 1.5f, dt); still = false; } } if (still) { w.clip = "idle"; w.vf = 0; } }
                if (still) w.yaw += U.Wrap(n.away[i] + (i == 0 ? 0.7f : 2.2f) * MathF.Tanh(2.2f * MathF.Sin(n.t * 0.3f + i * 1.9f)) - w.yaw) * U.Damp(2.5f, dt); else n.away[i] = w.yaw; w.face = null;
                float d = Hd(w.x, w.z, mx, mz), off = MathF.Abs(U.Wrap(MathF.Atan2(mx - w.x, mz - w.z) - w.yaw)); bool level = MathF.Abs(w.y - my) < 2.2f; t.x = w.x; t.z = w.z; t.y = w.y; t.lv = w.lv; t.label = level && off > 1.35f ? i == 0 ? "Take out" : "Knock out" : null;
                if (level && d < eyes && (off < 1.05f || d < 1.3f && !foot.duck) && guns.See(w.x, w.z, w.lv, mx, mz)) { seen = true; look = MathF.Max(look, 0.25f + 1.15f * (1 - d / eyes)) + (look > 0 ? 0.12f : 0); }
                foreach (var b in n.foes) if (b.beaten && b != w && walkers.list.Contains(b) && MathF.Abs(b.y - w.y) < 2 && Hd(b.x, b.z, w.x, w.z) < 9 && MathF.Abs(U.Wrap(MathF.Atan2(b.x - w.x, b.z - w.z) - w.yaw)) < 0.8f && guns.See(w.x, w.z, w.lv, b.x, b.z)) { seen = true; look = MathF.Max(look, 0.4f); }
            }
            // Nobody turns round during the take-down itself
            if ((n.gone -= dt) <= 0) n.heat += look * dt; if (guns.shotN != n.all) { n.all = guns.shotN; if (near < 48) { Alarm(n, "They heard the shot"); return null; } } if (!seen) n.heat = MathF.Max(0, n.heat - dt * 0.35f); if (n.heat > 0.02f) barV = MathF.Min(1, n.heat); if (n.heat >= 1) { Alarm(n, "They have seen you"); return null; }
            if (n.heat > 0.3f) hintText = "They are looking your way. Get out of sight"; else if (!foot.active && d0 < 32) hintText = "Get out here. Quietly"; else if (foot.active && d0 < 30 && !foot.duck) hintText = "Crouch, and come from behind"; return null;
        }
        barV = MathF.Max(0, boss.hp / boss.full); for (int i = 1; i < n.foes.Count; i++) { var w = n.foes[i]; if (!w.beaten && w.rag == null && w.mode != Walkers.M.Fight && Hd(w.x, w.z, mx, mz) < (w.gun != null ? 70 : 40)) walkers.Fight(w); }
        var ride = n.cars.Count > 0 ? n.cars[0] : null; bool runs = ride != null && ride.dmg < 60 && ride.fall == 0 && traffic.own.Contains(ride) && (foot.active || car.v != ride);
        if (runs)
        {
            n.t += dt; hintText = "Your target is running for the car"; if (d0 < 60) Goal(ride.x, ride.z, ride.y, 1, 2.2f); if (boss.rag == null && n.t > 0.8f) { boss.mode = Walkers.M.Act; Stroll(boss, ride.x, ride.z, 0, 3.7f, dt); }
            if (n.t > 3 && boss.rag == null && Hd(boss.x, boss.z, ride.x, ride.z) < ride.k.hl + 1.2f || n.t > 34) { var c = q.GetProperty("car"); boss.over = true; float x = ride.x, z = ride.z, yaw = ride.yaw, dmg = ride.dmg; traffic.Drop(ride); n.cars.Clear(); n.gates = Ways(c.GetProperty("to")); n.k = 0; goal = null; nav.Clear(); n.v = traffic.Send(Str(c, "kind", "sedan"), Str(c, "color", CROWN), x, z, yaw, "mark", new Plan { way = n.gates[0], speed = Num(q, "speed", 11) * Dif.rival, bold = true }); n.v.dmg = dmg; n.need = Num(q, "dmg", 60) * Dif.need; guns.hostile.Add(n.v); n.cars.Add(n.v); n.act = "chase"; n.gone = 0; audio.Play("door"); hud.Say("Your target is driving away. Go after the car", 4); }
        }
        else if (boss.rag == null && boss.mode != Walkers.M.Fight && d0 < 70) { boss.actor = true; walkers.Fight(boss); }
        if (d0 > 150) { if ((n.gone += dt) > 14) return "Your target got away"; hintText = "Your target is getting away"; } else n.gone = 0; return null;
    }
}
