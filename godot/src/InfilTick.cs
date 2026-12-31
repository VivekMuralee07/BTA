using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// The same, minute by minute: where everybody walks, what they notice, what they do about it.
public partial class Main
{
    static readonly string[][] BARK = {
        new[] { "Sir, this area is closed. Please go back.", "You are lost, I think. The exit is behind you.", "No guests past this point." }, // 0 a warning
        new[] { "What was that?", "Did you hear something?", "Hm. I will take a look." }, // 1 a noise
        new[] { "Stop! Stop right there!", "Intruder! Over here!", "That is not one of ours!" }, // 2 found
        new[] { "Where did they go?", "Check the corners. All of them.", "Spread out and search." }, // 3 lost
        new[] { "Must have been a cat.", "Nothing. It is always nothing.", "Back to work, then." }, // 4 nothing there
        new[] { "Man down! Somebody get here!", "There is a body. There is a body!", "They are hurt! Sound the alarm!" }, // 5 a body
        new[] { "Wait. I do not know your face.", "Which shift are you on?", "Come here a moment. You." } }; // 6 a sharp eye
    void Bark(Soul e, int kind) { if (inf.bark > 0 || e.w.lv != foot.lv && MathF.Abs(e.w.y - foot.y) > 5 || Hd(e.w.x, e.w.z, foot.x, foot.z) > 32) return; inf.bark = 3.2f; if (subs.Count > 1) return; string v = e.voice is "guardA" or "guardB" or "guardC" ? e.voice : SHOUT[e.k % 3]; subs.Add((v, BARK[kind][Array.IndexOf(SHOUT, v)])); }
    // A sound: whoever is near enough, and has nothing better to do, comes to look
    void Noise(float x, float z, int lv, float r) { var I = inf; int n = 0; foreach (var e in I.souls.Where(e => !e.down && !e.gone && e.role is "guard" or "staff" && e.st is St.Routine or St.Search).OrderBy(e => Hd(e.w.x, e.w.z, x, z))) { if (Hd(e.w.x, e.w.z, x, z) + (e.w.lv != lv ? 5 : 0) > r) break; if (e.down || e.gone || e.role != "guard" && r < 12) continue; if (n++ >= 2) break; Send(e, x, z, lv, 7); Bark(e, 1); } }
    void Send(Soul e, float x, float z, int lv, float s) { e.st = St.Look; e.go = (x, z, lv, s); e.t = 0; }
    void Toss() { var I = inf; if (I == null || !I.ready || I.coins <= 0 || I.coolT > 0 || foot.busy != null || I.hidden) return; I.coins--; I.coolT = 0.8f; float s = MathF.Sin(rig.yaw), c = MathF.Cos(rig.yaw), d = 9; int was = land.walls.Floor; land.walls.Floor = foot.lv; float k = land.walls.Clear(foot.x, foot.z, foot.x + s * d, foot.z + c * d, 1.4f); land.walls.Floor = was; float x = foot.x + s * MathF.Max(0.3f, d * k - 0.5f), z = foot.z + c * MathF.Max(0.3f, d * k - 0.5f); audio.Play("swing", 0.5f); int lv = foot.lv; I.ping = (x, z, lv, 1.2f); Later(0.55f, () => { audio.At("ping", x, foot.y, z, 1.1f, 1.5f); Noise(x, z, lv, 13); }); }
    string InfilTick(Now n, float dt)
    {
        var I = inf; if (I == null) return "It fell apart"; var s = I.site; if (!I.ready) { if (rooms.sync) sites.Force(s); if (sites.here == s && s.Ready && s.roads != null) Populate(n); else { hud.fade = 1; hud.over = s.title; foot.v = 0; } return null; }
        foreach (var l in soon.ToList()) { soon.Remove(l); if (l.t - dt <= 0) l.go(); else soon.Add((l.t - dt, l.go)); } if (falling != null) { fallV += 9.81f * dt; var p = falling.Position; p.Y = MathF.Max(fallY, p.Y - fallV * dt); falling.Position = p; if (p.Y > fallY) falling.RotateZ(dt * 0.12f); }
        I.tick++; I.crime = MathF.Max(0, I.crime - dt); I.bark -= dt; I.coolT -= dt; I.accident -= dt; if (I.ping is var (gx, gz, gl, gt)) I.ping = gt - dt > 0 ? (gx, gz, gl, gt - dt) : null;
        if (I.hidden && (Hd(foot.x, foot.z, I.hideAt.x, I.hideAt.z) > 0.25f || foot.v > 0.4f)) { I.hidden = false; foot.unseen = false; } foot.load = I.drag != null ? 0.45f : 1; if (I.drag != null) { if (I.drag.w.rag == null || foot.rag != null) I.drag = null; else { I.drag.w.lv = foot.lv; float b = foot.yaw; I.drag.w.rag.Drag(foot.x - MathF.Sin(b) * 0.45f, foot.y + 0.62f, foot.z - MathF.Cos(b) * 0.45f); I.drag.w.x = I.drag.w.rag.X; I.drag.w.z = I.drag.w.rag.Z; I.drag.w.y = foot.y; Crime(0.3f, "body"); } }
        var (zone, zname) = foot.active ? s.ZoneAt(foot.x, foot.z, foot.lv) : (0, "Outside"); int pass = Pass; bool burnt = I.burnt.Contains(I.wear.ToString()), trespass = (pass & 1 << zone) == 0; I.trespass = trespass; I.zone = zname; I.zoneN = zone; if (guns.Held != null && !((pass & GUARD) != 0 && I.wear is 27 or 28 or 13 or 14)) Crime(0.4f, "gun");
        if (guns.shotN != I.shots) { I.shots = guns.shotN; bool soft = save.held == "pistol" && guns.hush; Crime(1.2f, "gun"); Noise(foot.x, foot.z, foot.lv, soft ? 7 : 42); if (!soft) foreach (var e in I.souls) if (e.target && !e.down) Spook(e, 1); }
        if (I.tick % 3 == 0) Labels(); Perceive(dt, zone, trespass, burnt); if (I.tick % 12 == 0) Bodies(); Alertness(dt); foreach (var e in I.souls) if (!e.down && !e.gone) Live(e, dt); else if (e.down && !e.stowed && e.w.rag != null) { e.w.wait = 99; if (e != I.drag) e.w.lv = sites.Level(e.w.x, e.w.z, e.w.y + 0.2f); }
        Overhear(dt); return Verdict(n, dt);
    }
    // --- What they notice
    float Notice(Soul e, int zone, bool trespass, bool burnt, out bool sees)
    {
        var I = inf; var w = e.w; sees = false; if (I.hidden || I.blind || !foot.active) return 0; float dx = foot.x - w.x, dz = foot.z - w.z, d = U.Hyp(dx, dz), eyes = 19 * (0.6f + Dif.need * 0.4f) * (foot.duck ? foot.cover ? 0.4f : 0.62f : 1); if (d > eyes + 4 || MathF.Abs(foot.y - w.y) > 3.1f || foot.lv != w.lv && d > 9) return 0; float off = MathF.Abs(U.Wrap(MathF.Atan2(dx, dz) - w.yaw)); if (off > 1.12f && !(d < 1.5f && foot.v > 3) && !(e.st == St.Hunt && d < 4)) return 0; if (!guns.See(w.x, w.z, w.lv, foot.x, foot.z)) return 0; sees = true; if (d > eyes) return 0;
        float near = 1 - d / eyes, r = 0; bool guard = e.role is "guard" or "body"; if (I.crime > 0) r = I.why == "gun" || I.why == "attack" || I.why == "body" ? 2.6f : 1.3f; if (I.state == 2 && I.lost < 6 && guard) r = MathF.Max(r, 3); if (burnt && guard) r = MathF.Max(r, 0.4f + 1.5f * near); if (trespass && (guard || e.target || e.role == "staff")) r = MathF.Max(r, (0.28f + 1.25f * near * near) * (zone == 3 ? 1.5f : 1) * (guard ? 1 : 0.55f)); if (e.sharp && I.wear != 0 && d < 8.5f) r = MathF.Max(r, 0.16f + 0.62f * (1 - d / 8.5f)); if (foot.v > 3.6f && I.wear != 0 && guard && d < 9) r = MathF.Max(r, 0.25f); return r * (0.7f + Dif.need * 0.35f);
    }
    void Perceive(float dt, int zone, bool trespass, bool burnt)
    {
        var I = inf; const int EVERY = 4; float most = 0; Soul top = null; for (int i = 0; i < I.souls.Count; i++)
        {
            var e = I.souls[i]; if (e.down || e.gone) continue; if ((I.tick + i) % EVERY == 0 && foot.rag == null) { float t = dt * EVERY, r = Notice(e, zone, trespass, burnt, out bool sees); e.seen = sees; if (sees) { e.seenT = 0; if (e.target) e.told = true; } else e.seenT += t; if (r > 0) e.sus += r * t; else e.sus = MathF.Max(0, e.sus - t * 0.28f); if (e.sus >= 1) { e.sus = 0.6f; Caught(e, zone, trespass, burnt); } } if (e.sus > most) { most = e.sus; top = e; }
        }
        if (I.tick % 6 == 0 && !I.hidden && !I.blind && I.state < 2 && (trespass || burnt || I.crime > 0)) { bool on = false; foreach (var c in I.site.cams) { if (c.off || c.lv != foot.lv) continue; float d = Hd(c.x, c.z, foot.x, foot.z); if (d > 13 || MathF.Abs(U.Wrap(MathF.Atan2(foot.x - c.x, foot.z - c.z) - Site.Look(c))) > 0.55f || !guns.See(c.x + MathF.Sin(c.yaw) * 0.5f, c.z + MathF.Cos(c.yaw) * 0.5f, c.lv, foot.x, foot.z)) continue; on = true; } I.lens = on ? I.lens + dt * 6 * 0.55f * Dif.need : MathF.Max(0, I.lens - dt * 2); if (I.lens > 1) { I.lens = 0; hud.Say("A camera has seen you. Somebody is coming to look", 4); var g = I.souls.Where(o => o.role == "guard" && !o.down && o.st == St.Routine).OrderBy(o => Hd(o.w.x, o.w.z, foot.x, foot.z)).Take(2).ToList(); foreach (var o in g) Send(o, foot.x, foot.z, foot.lv, 9); } }
        I.sus = MathF.Max(most, I.lens); I.eye = top;
    }
    void Caught(Soul e, int zone, bool trespass, bool burnt)
    {
        var I = inf; bool guard = e.role is "guard" or "body"; if (!guard) { if (I.crime > 0 && I.why is "attack" or "gun" or "body") { e.st = St.Fear; e.t = 0; e.go = null; if (e.target) Spook(e, 2); } else e.w.face = (foot.x, foot.z); var g = I.souls.Where(o => o.role == "guard" && !o.down && o.st is St.Routine or St.Search).OrderBy(o => Hd(o.w.x, o.w.z, e.w.x, e.w.z) + (o.w.lv != e.w.lv ? 12 : 0)).FirstOrDefault(o => !o.down); if (g != null && I.state == 0 && (I.crime > 0 || trespass)) { Send(g, foot.x, foot.z, foot.lv, 8); e.sus = 0; } return; }
        if (I.state == 2 || I.crime > 0 && I.why != "undress" || burnt || I.wear != 0 && !trespass) { if (I.state != 2 && I.crime <= 0 && !burnt && I.bag.Remove("pass")) { Bark(e, 6); hud.Say("Your forged pass was good enough, once", 4); foreach (var o in I.souls) o.sus = 0; return; } Hunt(e, I.wear != 0 && I.crime <= 0 && !burnt ? 6 : 2); return; }
        if (trespass && zone < 3 && e.warned < (Dif.need > 1.1f ? 1 : 2) && I.warner == null) { if (I.bag.Remove("pass")) { hud.Say("Your forged pass was good enough, once", 4); foreach (var o in I.souls) o.sus = 0; return; } e.st = St.Warn; e.grace = 6.5f * Dif.time; e.warned++; e.t = 0; I.warner = e; e.sus = 0.3f; Bark(e, 0); hud.Say("You are not supposed to be here. Go back", 4); return; }
        if (I.warner != null && I.warner != e) { e.sus = 0.5f; return; } Hunt(e, 2);
    }
    void Hunt(Soul e, int bark)
    {
        var I = inf; bool first = I.state != 2; I.state = 2; I.lost = 0; I.last = (foot.x, foot.z, foot.lv); if (first) { I.alarms++; run.loud = true; I.seenN++; Bark(e, bark); audio.Play("tick", 1.3f); Buzz(90); hud.Say(I.wear != 0 ? "They know these clothes now. Get away, and find others" : "They have seen you. Break their line of sight", 5); } if (I.wear != 0 || I.crime > 0) I.burnt.Add(I.wear.ToString()); I.warner = null;
        foreach (var o in I.souls) { if (o.down || o.gone || o.role is not ("guard" or "body")) continue; float d = Hd(o.w.x, o.w.z, foot.x, foot.z) + (o.w.lv != foot.lv ? 14 : 0); if (o == e || d < (o.role == "body" ? 16 : 34)) { o.st = St.Hunt; o.go = null; } } foreach (var o in I.souls) if (o.target && !o.down && Hd(o.w.x, o.w.z, foot.x, foot.z) < 60) Spook(o, first ? 1 : 0);
    }
    // The target is frightened: first to a safe room, the next time to the car
    void Spook(Soul e, int much) { var I = inf; if (much == 0 || e.st == St.Leave || e.w.rag != null) return; if (I.spook > 0 && e.st == St.Safe) return; I.spook += much; if (I.spook >= (Dif.crowd > 0 ? 2 : Dif.crowd < 0 ? 4 : 3) && I.car != null) { e.st = St.Leave; e.go = null; hud.Say($"{e.name} is leaving. Stop the car, or be there first", 5); audio.Play("alarm", 0.5f); } else { e.st = St.Safe; e.t = 0; string at = Str(I.q, "safe", e.tour[0].at); var p = I.site.Point(at); e.go = (p.x, p.z, p.lv, 55); } }
    void Bodies()
    {
        var I = inf; foreach (var b in I.souls) { if (!b.down || b.stowed || b.found || b == I.drag && false) continue; foreach (var e in I.souls) { if (e.down || e.gone || e.role == "guest" && I.tick % 24 != 0) continue; float d = Hd(b.w.x, b.w.z, e.w.x, e.w.z); if (d > 13 || MathF.Abs(b.w.y - e.w.y) > 2.2f || MathF.Abs(U.Wrap(MathF.Atan2(b.w.x - e.w.x, b.w.z - e.w.z) - e.w.yaw)) > 1.05f || !guns.See(e.w.x, e.w.z, e.w.lv, b.w.x, b.w.z)) continue; b.found = true; Found(e, b); return; } }
    }
    void Found(Soul e, Soul b)
    {
        var I = inf; bool luck = I.accident > -40 && b.dead && I.how != "" ; I.foundN += luck ? 0 : 1; Bark(e, 5); if (e.role is "guest" or "staff" or "target") { e.st = St.Fear; e.t = 0; } if (I.state < 1) { I.state = 1; I.search = 34; } if (!luck) I.last = (b.w.x, b.w.z, b.w.lv); int n = 0; foreach (var o in I.souls.Where(o => o.role == "guard" && !o.down && o.st is St.Routine or St.Look).OrderBy(o => Hd(o.w.x, o.w.z, b.w.x, b.w.z)).ToList()) { if (o.role != "guard" || n++ >= 3) break; Send(o, b.w.x, b.w.z, b.w.lv, 10); } foreach (var o in I.souls) if (o.target && !o.down && !luck) Spook(o, 1); hud.Say(luck ? "They think it was an accident" : "Somebody has found a body", 4);
    }
    void Alertness(float dt)
    {
        var I = inf; if (I.warner is Soul g) { g.grace -= dt; if (g.down || g.st != St.Warn) I.warner = null; else if (!I.trespass) { if ((g.t += dt) > 1.2f) { g.st = St.Routine; g.sus = 0; I.warner = null; hud.Say("They let you go", 2); } } else if (g.grace <= 0 && g.seen) Hunt(g, 2); else if (g.grace < -6) { g.st = St.Routine; I.warner = null; } }
        if (I.state == 2) { bool eyes = I.souls.Any(e => e.st == St.Hunt && !e.down && e.seen); if (eyes) { I.lost = 0; I.last = (foot.x, foot.z, foot.lv); } else if ((I.lost += dt) > 9 * Dif.hide || I.hidden && I.lost > 4) { I.state = 1; I.search = 26 * Dif.hide; int i = 0; foreach (var e in I.souls) if (e.st == St.Hunt) { e.st = St.Search; e.t = 0; e.go = null; if (i++ == 0) Bark(e, 3); } hud.Say("They have lost you", 3); } }
        else if (I.state == 1) { if ((I.search -= dt) <= 0) { I.state = 0; foreach (var e in I.souls) if (e.st == St.Search) e.st = St.Routine; } }
    }
    // --- How each of them spends the time
    void Live(Soul e, float dt)
    {
        var I = inf; var w = e.w; var s = I.site; if (w.rag != null) { if (w.hp <= 0) { Killed(e); } return; } if (w.hp <= 0 || w.beaten) { Killed(e); return; } if (w.hp < w.full && e.st is not (St.Hunt or St.Leave)) { w.full = w.hp; if (e.role is "guard" or "body") { Crime(1, "attack"); Hunt(e, 2); } else { e.st = St.Fear; e.t = 0; if (e.target) Spook(e, 2); } }
        w.actor = true; bool fighting = false; w.speak = false; switch (e.st)
        {
            case St.Routine: Day(e, dt); break;
            case St.Look:
                if (e.go is var (gx, gz, gl, gs)) { if (Walk(e, gx, gz, gl, e.alone || e.target ? 1.35f : 1.9f, dt, 1.3f)) { Glance(e, dt, 1.4f); if ((gs -= dt) <= 0) { e.go = null; e.st = St.Routine; e.alone = false; if (!e.target) Bark(e, 4); } else e.go = (gx, gz, gl, gs); } } else e.st = St.Routine; break;
            case St.Warn: if (Walk(e, foot.x, foot.z, foot.lv, 2.4f, dt, 2.3f)) { w.face = null; w.yaw += U.Wrap(MathF.Atan2(foot.x - w.x, foot.z - w.z) - w.yaw) * U.Damp(8, dt); w.clip = "talk"; w.speak = I.bark > 1; } break;
            case St.Hunt:
                if (e.seen) { if (w.mode != Walkers.M.Fight) { w.gun = e.gun; w.actor = true; walkers.Fight(w); } w.temper = 26; fighting = true; } else if (e.seenT > 1.6f || w.mode != Walkers.M.Fight) { Calm(e); if (Walk(e, I.last.x, I.last.z, I.last.lv, 4.4f, dt, 1.6f)) Glance(e, dt, 2.2f); } else fighting = true; break;
            case St.Search: if (e.go is not var (sx, sz, sl, _) || e.t > 9) { e.t = 0; var p = s.house.World(0, 0); float a = U.Rnd() * 6.3f, r = 3 + U.Rnd() * 13, x = I.last.x + MathF.Sin(a) * r, z = I.last.z + MathF.Cos(a) * r; if (s.roads.Open(x, z, I.last.lv)) e.go = (x, z, I.last.lv, 3); else e.t = 9; } else { e.t += dt; if (Walk(e, sx, sz, sl, 2.6f, dt, 1.2f)) { Glance(e, dt, 1.8f); } } break;
            case St.Safe: if (e.go is var (fx, fz, fl, fs)) { if (Walk(e, fx, fz, fl, 3.4f, dt, 1)) { w.clip = Clip(w, "look"); if (I.state == 0 && (fs -= dt * 2) <= 0 || (fs -= dt) <= 0) { e.st = St.Routine; e.go = null; } else e.go = (fx, fz, fl, fs); } } else e.st = St.Routine; break;
            case St.Leave: Escape(e, dt); break;
            case St.Fear: { e.t += dt; if (e.t < 1.2f) { w.clip = "idle"; break; } var g = s.house.World(0, 9); if (e.role == "staff" || e.t > 26) { w.clip = Clip(w, "hands"); if (e.t > 26) { e.st = St.Routine; } } else if (Walk(e, g.X, g.Y, 0, 3.6f, dt, 2)) { w.clip = "idle"; } break; }
        }
        if (!fighting && w.mode != Walkers.M.Act) Calm(e); if (e.st is St.Routine or St.Look && e.sus > 0.35f && e.seen && e.role is "guard" or "body" && !e.w.clip.StartsWith("walk")) w.yaw += U.Wrap(MathF.Atan2(foot.x - w.x, foot.z - w.z) - w.yaw) * U.Damp(4, dt);
    }
    void Killed(Soul e) { if (e.down) return; var I = inf; bool shot = e.w.hp <= 0; e.down = true; e.dead = true; e.w.dead = true; e.w.searched = true; e.w.beaten = true; if (e.key != null) { I.bag.Add(e.key); e.key = null; } if (e.target) { I.how = I.how == "" ? "with a shot" : I.how; run.methods.Add("shot"); hud.Say($"{e.name} is dead", 4); audio.Play("bell", 0.6f); } else I.dead++; if (e.w.rag == null) { e.w.hp = 1; walkers.Shot(e.w, 99, 0, 0, 0.3f); } e.w.foe = false; }
    void Calm(Soul e) { var w = e.w; w.mode = Walkers.M.Act; w.guard = 0; w.act = null; w.gun = e.st == St.Hunt ? e.gun : null; w.aiming = false; w.den = false; w.low = 0; }
    bool Walk(Soul e, float x, float z, int lv, float v, float dt, float near) { var w = e.w; if (w.lv == lv && Hd(w.x, w.z, x, z) < near) { w.vf = 0; if (w.clip is "walk" or "run" or "guard") { w.clip = "idle"; w.t = 0; } return true; } w.face = null; Stroll(w, x, z, lv, v, dt); return false; }
    void Glance(Soul e, float dt, float wide) { e.turn += dt; e.w.yaw += (MathF.Sin(e.turn * 1.1f) * wide - MathF.Sin((e.turn - dt) * 1.1f) * wide); e.w.clip = "idle"; }
    void Day(Soul e, float dt)
    {
        var I = inf; var w = e.w; var s = I.site; if (e.boss is Soul b && !b.gone)
        {
            bool shut = b.alone || b.now is { alone: true }; float a = b.w.yaw + MathF.PI + (e.k % 2 == 0 ? 0.7f : -0.7f), r = shut ? 6 : 1.9f; if (shut) { if (e.stand is var (qx, qz, ql, qy) && Hd(qx, qz, b.w.x, b.w.z) is > 4.5f and < 14 && ql == b.w.lv) { if (Walk(e, qx, qz, ql, 1.4f, dt, 0.6f)) { w.yaw += U.Wrap(qy + 1.2f * MathF.Sin(e.turn += dt * 0.4f) - w.yaw) * U.Damp(2, dt); } return; } for (int i = 0; i < 10; i++) { float u = U.Rnd() * 6.3f, x = b.w.x + MathF.Sin(u) * 7, z = b.w.z + MathF.Cos(u) * 7; if (s.roads.Open(x, z, b.w.lv) && s.In(x, z, b.w.lv)?.id != s.In(b.w.x, b.w.z, b.w.lv)?.id && s.roads.Far(x, z, b.w.lv, b.w.x, b.w.z, b.w.lv) is > 0 and < 16) { e.stand = (x, z, b.w.lv, MathF.Atan2(x - b.w.x, z - b.w.z)); break; } } if (e.stand == null || Hd(e.stand.Value.x, e.stand.Value.z, b.w.x, b.w.z) > 14) { w.clip = "idle"; w.vf = 0; } return; }
            float tx = b.w.x + MathF.Sin(a) * r, tz = b.w.z + MathF.Cos(a) * r; bool there = w.lv == b.w.lv && Hd(w.x, w.z, b.w.x, b.w.z) < 3.4f && b.w.vf < 0.1f; if (!there && !(w.lv == b.w.lv && Hd(w.x, w.z, tx, tz) < 0.8f)) { if (w.lv == b.w.lv && !s.roads.Open(tx, tz, b.w.lv)) (tx, tz) = (b.w.x, b.w.z); Walk(e, tx, tz, b.w.lv, Hd(w.x, w.z, b.w.x, b.w.z) > 6 ? 3 : 1.6f, dt, 0.5f); } else { if (w.clip is "walk" or "run" or "guard") w.clip = "idle"; w.vf = 0; float to = MathF.Atan2(w.x - b.w.x, w.z - b.w.z); w.yaw += U.Wrap(to + 0.9f * MathF.Sin(e.turn += dt * 0.5f) - w.yaw) * U.Damp(3, dt); } return;
        }
        if (e.tour.Count == 0) { if (e.stand is var (ax, az, al, ay)) { if (Walk(e, ax, az, al, 1.3f, dt, 0.5f)) w.yaw += U.Wrap(ay + (e.role == "guard" ? 0.8f : 0.2f) * MathF.Tanh(2 * MathF.Sin(e.turn += dt * 0.35f)) - w.yaw) * U.Damp(3, dt); } return; }
        var t = e.tour[e.at % e.tour.Count]; var p = s.Point(t.at); e.now = null; if (Walk(e, p.x, p.z, p.lv, 1.25f, dt, e.tour.Count > 1 ? 0.55f : 0.9f))
        {
            e.now = t; w.clip = Clip(w, t.clip); w.yaw += U.Wrap(p.yaw + (e.role is "guard" ? 0.9f * MathF.Tanh(2 * MathF.Sin(e.turn += dt * 0.35f)) : 0) - w.yaw) * U.Damp(4, dt); if (e.wait <= 0) { e.wait = t.s; }
            bool on = t.if_ == null || I.flags.Contains(t.if_) || I.bag.Contains(t.if_); if (on && t.if_ != null && e.busy >= 0 && (e.busy += dt) > 3.2f) { e.busy = -1; if (t.text != null) hud.Say(t.text, 5); if (t.set != null) I.flags.Add(t.set); if (t.die != null) { Crash(t.die, e); return; } if (t.go != null) { var g = s.Point(t.go); e.st = St.Look; e.alone = true; e.go = (g.x, g.z, g.lv, 45); e.wait = 0; e.at = (e.at + 1) % e.tour.Count; I.flags.Remove(t.if_); e.busy = 0; return; } }
            else if (t.if_ == null && t.set != null) I.flags.Add(t.set); e.wait -= dt; if (e.wait <= 0 && e.tour.Count > 1) { e.at = (e.at + 1) % e.tour.Count; e.wait = 0; e.busy = 0; }
        }
    }
    void Crash(string kind, Soul e) { inf.accident = 6; Fell(e, true, MathF.Sin(e.w.yaw) * 0.2f, MathF.Cos(e.w.yaw) * 0.2f, kind); if (kind == "electric shock") { audio.At("ping", e.w.x, e.w.y, e.w.z, 1.6f); fx.Chip(new Vector3(e.w.x, e.w.y + 1, e.w.z), true); } }
    void Escape(Soul e, float dt)
    {
        var I = inf; var c = I.car; if (c == null || !traffic.own.Contains(c)) { e.st = St.Safe; return; } if (e.gone) return; float d = Hd(e.w.x, e.w.z, c.x, c.z); if (d > c.k.hl + 1.4f) { float q = c.k.hl + 0.9f, dx = (e.w.x - c.x) / MathF.Max(0.1f, d), dz = (e.w.z - c.z) / MathF.Max(0.1f, d); Walk(e, c.x + dx * q * 0.8f, c.z + dz * q * 0.8f, 0, 3.5f, dt, 0.4f); I.leave = 0; return; }
        if ((I.leave += dt) < 1.5f) { e.w.clip = "idle"; return; } if (I.flags.Contains("charge")) { I.flags.Remove("charge"); Strike_(J(new Dictionary<string, object> { ["under"] = Str(I.q, "car"), ["r"] = 5.5f, ["kind"] = "blast", ["how"] = "a car that blew up" })); c.dmg = 100; if (!e.down) Fell(e, true, 1, 0, "a car that blew up"); return; } if (I.flags.Contains("nofuel")) { hud.Say("The car will not start", 4); e.st = St.Safe; I.spook = 0; var p = I.site.Point(Str(I.q, "safe", e.tour[0].at)); e.go = (p.x, p.z, p.lv, 70); I.leave = -1; return; } e.gone = true; e.w.over = true; I.out_ = true; audio.Play("door"); traffic.Drop(c);
    }
    // People talk. Stand near enough, and you hear what is useful
    void Overhear(float dt)
    {
        var I = inf; if (I.tick % 20 != 0 || I.state > 0 || subs.Count > 0) return; foreach (var t in Each(I.q, "talks")) { string id = Str(t, "id"); if (I.heard.Contains(id) || Get(t, "need", out _) && !All(t, "need")) continue; var p = I.site.Point(Str(t, "at")); if (p.lv != foot.lv || Hd(p.x, p.z, foot.x, foot.z) > Num(t, "r", 7.5f)) continue; if (Get(t, "near", out var nr) && nr.EnumerateArray().Any(o => Near(o.GetString(), Str(t, "at"), 5) == null)) continue; I.heard.Add(id); subs.AddRange(Lines(t)); if (Str(t, "tip") is string k) { I.flags.Add("tip:" + k); string v = Str(Each(I.q, "ways").First(w => Str(w, "id") == k), "name"); Later(3, () => hud.Say($"A new opportunity: {v}. See the plan", 5)); } break; }
    }
    // --- Is it over?
    string Verdict(Now n, float dt)
    {
        var I = inf; var q = I.q; bool all = I.souls.Where(e => e.target).All(e => e.down); if (I.out_ && !all) return "Your target got away"; hud.site = (WEARS.TryGetValue(I.wear, out var wr) ? wr.name : "", I.zone, I.state == 2 ? 3 : I.hidden ? 4 : I.trespass ? 2 : I.state == 1 ? 1 : 0, I.sus, I.coins); hud.sneak = true; barV = -1; hintText = counted = "";
        bool also = Each(q, "also").All(a => I.flags.Contains(Str(a, "flag")) || I.bag.Contains(Str(a, "flag"))); foreach (var e in I.souls) if (e.target && !e.down && !e.gone && (Dif.crowd <= 0 || e.seenT < 6 || e.told && e.seen)) Goal(e.w.x, e.w.z, e.w.y, 2, 2.05f);
        if (!all || !also) { var w = Way_(); var st = w.ValueKind == JsonValueKind.Object ? StepOf(w) : default; if (all) hintText = Str(Each(q, "also").First(a => !Has_(Str(a, "flag"))), "text"); if (st.ValueKind == JsonValueKind.Object) { if (!all) hintText = Str(st, "text"); if (Dif.crowd <= 0 && Str(st, "at") is string at) { var p = I.site.Point(at); Goal(p.x, p.z, p.y, 1, 1.9f); if (Hd(p.x, p.z, foot.x, foot.z) > 45 && false) Guide(p.x, p.z, "Next"); } } if (I.state == 2) hintText = "Break their line of sight, or hide"; else if (I.hidden) hintText = "Hidden. Watch, and wait"; return null; }
        hintText = I.state == 2 ? "Lose them, and get out" : "It is done. Walk out, slowly"; bool near = false; foreach (var x in Each(q, "exits")) { if (Get(x, "need", out _) && !All(x, "need")) continue; var p = I.site.Point(Str(x, "at")); float d = Hd(p.x, p.z, foot.x, foot.z); Goal(p.x, p.z, p.y, 0, 1.4f); if (d < 2.6f && p.lv == foot.lv) { near = true; if (I.state == 2) { hintText = "Not with them behind you. Lose them"; continue; } Rate(I, Str(x, "say")); return ""; } } var o = I.site.house.Local(foot.x, foot.z); if (!near && I.state != 2 && !I.site.Has(foot.x, foot.z, 8)) { Rate(I, null); return ""; } return null;
    }
    void Rate(Infil I, string say) { run.rate = new() { ("Nobody saw you do anything wrong", I.seenN == 0), ("No body was found", I.foundN == 0), ("Nobody else died", I.dead == 0), ("In your own suit all the way", I.wear == 0 && I.burnt.Count == 0) }; run.how = I.how; foreach (var m in run.methods) save.flags[$"{run.d.id}.{m}"] = "1"; foreach (var e in I.souls) if (!e.down) { e.w.foe = false; e.w.gun = null; } Leave_(); if (say != null) hud.Say(say, 4); }
    void Leave_() { if (inf == null) return; var I = inf; inf = null; hud.site = null; hud.sneak = false; foot.unseen = false; foot.load = 1; guns.allow = null; guns.hush = false; locks.Clear(); hides.Clear(); soon.Clear(); falling?.QueueFree(); falling = null; foreach (var b in I.site.parked) if (b != car.v && traffic.own.Contains(b)) traffic.Drop(b); I.site.parked.Clear(); if (I.car != null && traffic.own.Contains(I.car) && I.car != car.v) traffic.Drop(I.car); foreach (var e in I.souls) if (!e.down) { e.w.foe = false; if (I.ready) e.w.actor = true; e.w.tag = "site"; } leftovers = I; leftT = 12; I.site.Reset(); }
    Infil leftovers; float leftT; void Tidy(float dt) { if (leftovers == null || (leftT -= dt) > 0 && Hd(leftovers.site.Mid.X, leftovers.site.Mid.Y, Ex, Ez) < 260) return; foreach (var e in leftovers.souls) { e.w.over = true; e.w.actor = e.w.foe = false; } leftovers = null; }
    // --- Opportunities
    JsonElement Way_() { foreach (var w in Each(inf.q, "ways")) if (Str(w, "id") == inf.track) return w; return default; } JsonElement StepOf(JsonElement w) { foreach (var s in Each(w, "steps")) if (!(Str(s, "done") is string d && Has_(d))) return s; return default; }
    bool Known(JsonElement w) => !Yes(w, "hidden") || inf != null && inf.flags.Contains("tip:" + Str(w, "id")) || save.flags.ContainsKey($"{(run?.d.id ?? planFor)}.tip.{Str(w, "id")}");
    // --- Saves
    void Snapshot()
    {
        var I = inf; var K = new Snap { x = foot.x, z = foot.z, y = foot.y, yaw = foot.yaw, clock = run.clock, low = run.low, wear = I.wear, coins = I.coins, alarms = I.alarms, seenN = I.seenN, foundN = I.foundN, dead = I.dead, spook = I.spook, track = I.track, bag = I.bag.ToList(), flags = I.flags.Concat(I.heard.Select(h => "heard:" + h)).ToList(), burnt = I.burnt.ToList(), done = I.acts.Where(a => a.done).Select(a => a.id).ToList(), open = I.site.locks.Where(l => l.open).Select(l => l.id).ToList(), cams = I.site.cams.Any(c => c.off), clips = new(save.clip), ammo = new(save.ammo) };
        foreach (var e in I.souls) K.souls.Add((e.w.x, e.w.z, e.w.y, e.w.lv, e.w.yaw, e.down, e.dead, e.found, e.stowed, e.gone, e.at, e.wait, e.sick, e.key, e.item)); run.snap = K; run.saves++; I.saves = run.saves; audio.Play("bell", 0.5f, 1.4f); hud.Say($"Saved. {SavesLeft} left", 3);
    }
    int SavesLeft => Math.Max(0, (Dif.crowd < 0 ? 5 : Dif.crowd == 0 ? 2 : 0) - (run?.saves ?? 0));
    void Recall(Snap K)
    {
        var I = inf; Put(K.x, K.z, K.yaw, K.y); I.wear = foot.who = K.wear; I.coins = K.coins; I.alarms = K.alarms; I.seenN = K.seenN; I.foundN = K.foundN; I.dead = K.dead; I.spook = Math.Min(K.spook, 1); I.track = K.track; run.clock = K.clock; run.low = K.low; run.loud = K.seenN > 0; foreach (var b in K.bag) I.bag.Add(b); foreach (var f in K.flags) if (f.StartsWith("heard:")) I.heard.Add(f[6..]); else I.flags.Add(f); foreach (var b in K.burnt) I.burnt.Add(b); foreach (var a in I.acts) a.done = K.done.Contains(a.id); foreach (var l in I.site.locks) l.open = K.open.Contains(l.id); if (K.cams) foreach (var c in I.site.cams) c.off = true; foreach (var (g, c) in K.clips) save.clip[g] = c; foreach (var (g, c) in K.ammo) save.ammo[g] = c;
        for (int i = 0; i < Math.Min(I.souls.Count, K.souls.Count); i++) { var e = I.souls[i]; var o = K.souls[i]; var w = e.w; w.x = w.sx = o.x; w.z = w.sz = o.z; w.y = o.y; w.lv = o.lv; w.yaw = o.yaw; e.at = o.at; e.wait = o.wait; e.key = o.key; e.item = o.item; e.found = o.found; if (o.gone) { e.gone = true; w.over = true; } if (o.stowed) { e.down = e.dead = o.dead; e.down = true; e.stowed = true; w.over = true; w.actor = w.foe = false; } else if (o.down) { int d = I.dead; e.target = false; Fell(e, o.dead, 0, 0, ""); I.dead = d; e.found = o.found; e.target = Str(Each(I.q, "folk").FirstOrDefault(f => Str(f, "id") == e.id && e.id != null), "role") == "target"; } }
    }
}
