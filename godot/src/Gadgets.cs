using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Three things from the gadget shelf: a stun gun, a scanner that sees people through walls, and a small drone to send ahead.
public partial class Main
{
    public static readonly (string id, string name, string note, int price)[] TECH = { ("scanner", "Scanner", "Shows people through walls for a few seconds. Red is a guard, gold is your target", 12000), ("scout", "Scout drone", "Fly it ahead, mark the guards, and make them look the other way", 20000) };
    bool Owns(string k) => inf != null ? inf.bag.Contains(k) : save.flags.ContainsKey("tech." + k); sealed class Look_ { public Walkers.Person w; public float t; } readonly List<Look_> tagged = new();
    float scanT, scanWait; Scout_ scout; sealed class Scout_ { public Vector3 p, v; public float yaw, pitch, left = 75, spotted, beepT, t; public int lv; public Vector3 home; } bool toldScout;
    void Scan() { if (scanWait > 0 || !Owns("scanner")) return; scanT = 7; scanWait = 14; audio.Play("bell", 0.5f, 2.2f); Buzz(30); hud.pulse = 0; }
    bool Mid => over > 0 || trip != null || film != null || board.Busy || board.Fading || foot.rag != null || foot.swim || foot.busy != null;
    void ScoutGo()
    {
        if (scout != null) { ScoutBack("The drone is back in your pocket"); return; } if (!Owns("scout") || !foot.active || Mid || foot.lv is 50 or 51 or 52) return; float s = MathF.Sin(rig.yaw), c = MathF.Cos(rig.yaw); scout = new Scout_ { p = new(foot.x + s * 0.5f, foot.y + 1.6f, foot.z + c * 0.5f), yaw = rig.yaw, lv = foot.lv, home = foot.At }; foot.v = 0; hud.Release(); hud.look = hud.lookY = 0; audio.Play("rack", 0.4f, 1.8f); if (!toldScout) { toldScout = true; hud.Say("The stick flies it, UP and DOWN change height. It marks every guard it sees. BEEP draws them to it", 6); }
    }
    void ScoutBack(string why) { if (scout == null) return; scout = null; hud.Release(); rig.snap = true; if (why != null) hud.Say(why, 3); }
    // The drone itself: small enough for any door, blind to nothing it can see
    void ScoutStep((float x, float y, bool run) go, float dt)
    {
        var D = scout; if (D == null) return; if (foot.hp <= 0 || Mid || !foot.active || inf?.state == 2 && inf.lost < 1 && inf.souls.Any(e => e.st == St.Hunt && Hd(e.w.x, e.w.z, foot.x, foot.z) < 7)) { ScoutBack(foot.active ? "They have found you. The drone is gone" : null); return; }
        D.t += dt; D.left -= dt; D.beepT -= dt; if (D.left < 0) { ScoutBack("The drone’s battery is empty"); return; } float s = MathF.Sin(D.yaw), c = MathF.Cos(D.yaw), f = -go.y * 7, r = -go.x * 5.5f; var want = new Vector3(s * f + c * r, hud.Lift * 3, c * f - s * r); D.v += (want - D.v) * U.Damp(5, dt); float ox = D.p.X, oz = D.p.Z, x = ox + D.v.X * dt, z = oz + D.v.Z * dt, y = D.p.Y + D.v.Y * dt;
        int at = sites.here != null ? sites.Level(x, z, y - 0.6f) : 0; var hall = sites.here?.In(x, z, at); bool roof = hall is { open: false } || rooms.inside != null, high = !roof && y > sky.Ground(x, z) + 4.5f; D.lv = at; if (high) { if (sky.Solid(x, z, y - 0.15f, y + 0.15f)) { if (!sky.Solid(x, oz, y - 0.15f, y + 0.15f)) z = oz; else if (!sky.Solid(ox, z, y - 0.15f, y + 0.15f)) x = ox; else { x = ox; z = oz; } } } else { int was = land.walls.Floor; land.walls.Floor = at; (x, z) = land.walls.Walk(ox, oz, x, z, 0.18f); land.walls.Floor = was; }
        float low; if (high) low = sky.Floor(x, z, y); else { int was = land.walls.Floor; land.walls.Floor = at; low = land.Foot(x, z); land.walls.Floor = was; } y = MathF.Max(y, low + 0.35f); if (roof) y = MathF.Min(y, low + 2.5f); if (D.p.DistanceTo(D.home) is > 90 and var far && new Vector3(x, y, z).DistanceTo(D.home) > far) { x = ox; z = oz; if (D.beepT < 0) { D.beepT = 1; hud.Say("The signal does not reach any further", 1.5f); } } D.p = new(x, y, z);
        if (tick_++ % 8 != 0) return; bool near = false; foreach (var w in walkers.list) { if (w.animal || w.hp <= 0) continue; float d = Hd(w.x, w.z, x, z); if (d > 26 || MathF.Abs(w.y + 1 - y) > 6 + d * 0.5f) continue; if (w.lv != at && d > 4 || !guns.See(x, z, at, w.x, w.z)) continue; if (w.foe || w.cop) { var l = tagged.Find(q => q.w == w); if (l == null) { tagged.Add(new Look_ { w = w, t = 60 }); audio.Play("tick", 0.5f, 1.8f); } else l.t = 60; if (w.foe && !w.cop && w.tag is "guard" or "body" && d < 6.5f && MathF.Abs(U.Wrap(MathF.Atan2(x - w.x, z - w.z) - w.yaw)) < 1.1f) near = true; } }
        D.spotted = MathF.Max(0, D.spotted + (near ? 8 : -5) * dt); if (D.spotted > 2.4f) { if (inf != null) { Noise(x, z, at, 16); } fx.Crash(x, y, z, 2); audio.At("crash1", x, y, z, 0.7f, 2); ScoutBack("A guard has knocked the drone down"); }
    }
    int tick_; void Beep() { if (scout == null || scout.beepT > 0) return; scout.beepT = 3; audio.At("ping", scout.p.X, scout.p.Y, scout.p.Z, 1.4f, 2); if (inf != null) Noise(scout.p.X, scout.p.Z, scout.lv, 15); }
    void TechStep(float dt, (float x, float y, bool run) go) { scanT = MathF.Max(0, scanT - dt); scanWait = MathF.Max(0, scanWait - dt); hud.pulse += dt * 1.6f; for (int i = tagged.Count - 1; i >= 0; i--) if ((tagged[i].t -= dt) < 0 || tagged[i].w.over || tagged[i].w.hp <= 0) tagged.RemoveAt(i); ScoutStep(go, dt); hud.scouting = scout != null; hud.flying = !foot.active && car.Pod; hud.scan = scout == null && foot.active && Owns("scanner") ? scanWait : -1; hud.canScout = scout == null && foot.active && Owns("scout") && !(foot.lv is 50 or 51 or 52); hud.battery = scout != null ? scout.left / 75 : 0; }
    // The picture through the drone's eye
    void ScoutLook(float look, float lookY, float dt) { var D = scout; if (D == null) return; D.yaw = U.Wrap(D.yaw - look * 0.006f); D.pitch = U.Clamp(D.pitch - lookY * 0.0045f, -1.2f, 0.6f); rig.cam.Position = D.p + new Vector3(0, MathF.Sin(D.t * 2.3f) * 0.015f, 0); rig.cam.Rotation = new(D.pitch - 0.1f, D.yaw + MathF.PI, D.v.Dot(new(MathF.Cos(D.yaw), 0, -MathF.Sin(D.yaw))) * 0.02f); rig.cam.Fov = 74; }
    // Who shows on the screen, whatever stands between
    void TechDraw()
    {
        hud.ghosts.Clear(); var cam = rig.cam; bool scan = scanT > 0; if (!scan && tagged.Count == 0) { hud.cams.Clear(); return; } float fade = scan ? MathF.Min(1, scanT) : 1; void Add(Walkers.Person w, float a) { if (w.animal || w.over) return; var p = new Vector3(w.x, w.y, w.z); if (cam.IsPositionBehind(p + Vector3.Up)) return; float d = cam.Position.DistanceTo(p); if (d > 60) return; var foot_ = cam.UnprojectPosition(p); var head = cam.UnprojectPosition(p + Vector3.Up * (w.rag != null ? 0.5f : w.size * (1.78f - 0.6f * w.low))); var soul = inf?.souls.Find(e => e.w == w); var c = soul?.target == true || boss_(w) ? new Color(1, 0.8f, 0.2f) : w.foe || w.cop ? new Color(1, 0.22f, 0.16f) : new Color(0.3f, 0.75f, 1); hud.ghosts.Add((foot_, head, c with { A = a * U.Clamp(1.3f - d / 60, 0.25f, 1) }, w.gun != null || soul?.gun != null)); }
        foreach (var w in walkers.list) { var l = tagged.Find(q => q.w == w); if (scan && U.Hyp(w.x - foot.x, w.z - foot.z) < MathF.Min(48, hud.pulse * 40)) Add(w, fade); else if (l != null) Add(w, 0.75f); }
        hud.cams.Clear(); if (scan && sites.here != null) foreach (var c in sites.here.cams) { var p = new Vector3(c.x, c.y, c.z); if (!c.off && !cam.IsPositionBehind(p) && cam.Position.DistanceTo(p) < 48) hud.cams.Add(cam.UnprojectPosition(p)); }
    }
    bool boss_(Walkers.Person w) => run?.q?.foes.Count > 0 && run.q.act == "hit" && run.q.foes[0] == w;
    // --- The stun gun
    void Stunned(Walkers.Person w, float dx, float dz)
    {
        audio.At("ping", w.x, w.y, w.z, 1, 0.6f); fx.Chip(new(w.x, w.y + 1.2f, w.z), true); if (w.animal) { walkers.Flee(w, 9); return; } var e = inf?.souls.Find(o => o.w == w); if (e != null) { if (e.down) return; if (!e.target) { Crime(1.2f, "attack"); Fell(e, false, dx * 0.3f, dz * 0.3f, ""); if (e.key != null) { inf.bag.Add(e.key); hud.Say($"You have the {e.key.ToLower()}", 4); e.key = null; } return; } Spook(e, 1); }
        bool cop = w.cop; walkers.Hurl(w, new(dx * 0.8f, 0.3f, dz * 0.8f), 0.4f, 11); w.wait = 11; if (w.foe && run?.q is Now n_ && n_.act is "hit" or "fight" && n_.foes.Contains(w)) { w.hp = 0; w.wait = 90; n_.on = true; } /* asleep is as good as beaten */ police.Crime(cop ? "officer" : w.foe ? "shots" : "fight", Ex, Ez);
    }
    void Jolt(Veh b) { audio.At("ping", b.x, b.y, b.z, 1, 0.5f); fx.Chip(new(b.x, b.y + 0.9f, b.z), true); traffic.Stall(b, b.mode == Mode.Hunt ? 14 : 9); police.Crime(b.mode == Mode.Hunt ? "officer" : "bang", Ex, Ez); }
    bool Zap(Vector3 a, Vector3 dir, float range) { var s = sites.here; if (s == null) return false; foreach (var c in s.cams) { var q = new Vector3(c.x, c.y, c.z) - a; float f = q.Dot(dir); if (c.off || f < 0.3f || f > range || (q - dir * f).Length() > 0.5f + f * 0.03f) continue; c.off = true; fx.Chip(new(c.x, c.y, c.z), true); audio.At("ping", c.x, c.y, c.z, 1, 0.7f); hud.Say("The camera is blind", 2); return true; } return false; }
}
