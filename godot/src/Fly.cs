using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// The eyes of the police: drones that come when you are wanted, follow you, and tell the cars where you are. A roof over your head hides you from them, and a shot or a stun gun brings them down.
public sealed class Watch
{
    public sealed class Eye { public Vector3 p, v; public bool boss; public int way; public float yaw, hp = 40, think, t = U.Rnd() * 9, dead = -1, spin; public bool sees; public int i; }
    public readonly List<Eye> all = new(); readonly Skies sky; readonly Land land; public float off, lost = 9, next; public int shot; public bool seen => off <= 0 && all.Any(e => e.sees && e.dead < 0); public Action<Eye> onDown; Vector3 last;
    public Watch(Land l, Skies s) { land = l; sky = s; }
    public void Clear() { all.RemoveAll(e => !e.boss); next = 0; }
    public void Step(float dt, int want, Vector3 me, Vector3 mv, bool hidden)
    {
        off = MathF.Max(0, off - dt); next -= dt; bool any = seen; if (any) { last = me; lost = 0; } else lost += dt; int up = all.Count(e => e.dead < 0 && !e.boss); if (up > want) { var e = all.Last(q => q.dead < 0 && !q.boss); e.hp = -99; e.dead = 9; /* called back */ }
        if (up < want && next <= 0) { next = 7; float a = U.Rnd() * MathF.Tau; var p = me; float least = 1e9f; for (int k = 0; k < 8; k++) { var o = me + new Vector3(MathF.Sin(a + k * 0.785f) * 85, 34, MathF.Cos(a + k * 0.785f) * 85); float h = sky.Top(o.X, o.Z); if (h < least) { least = h; p = o; } if (h < 26) break; } /* not over a tower */ p.Y = MathF.Max(p.Y, sky.Top(p.X, p.Z) + 8); all.Add(new Eye { p = p, i = all.Count }); if (lost > 20 || up == 0) { last = me; lost = MathF.Min(lost, 3); } }
        for (int n = all.Count - 1; n >= 0; n--)
        {
            var e = all[n]; if (e.boss) continue; e.t += dt; if (e.dead >= 0) { e.dead += dt; if (e.hp > -90) { e.v.Y -= 9.8f * dt; e.p += e.v * dt; e.spin += dt * 9; float g = sky.Floor(e.p.X, e.p.Z, e.p.Y); if (e.p.Y < g + 0.2f) { e.p.Y = g + 0.2f; e.v = Vector3.Zero; e.spin = 1; } } if (e.dead > 12 || e.hp < -90) all.RemoveAt(n); continue; }
            var at = lost < 3 || e.sees ? me + mv * 0.4f : last + new Vector3(MathF.Sin(lost * 0.35f + e.i * 2.1f), 0, MathF.Cos(lost * 0.35f + e.i * 2.1f)) * MathF.Min(70, 8 + lost * 3); float o = e.t * 0.5f + e.i * 2.1f; float ring = 9 + e.i * 1.5f; var to = at; foreach (float k in new[] { 1, 0.55f, 0.2f }) { to = at + new Vector3(MathF.Sin(o) * ring * k, 7 + e.i * 1.6f, MathF.Cos(o) * ring * k); if (!sky.Solid(to.X, to.Z, to.Y - 1, to.Y + 1)) break; } var d = to - e.p; float L = d.Length(), top = 20 + want * 5; var wish = d / MathF.Max(0.01f, L) * MathF.Min(top, L * 1.6f); if (MathF.Min(U.Hyp(d.X, d.Z), U.Hyp(e.p.X - me.X, e.p.Z - me.Z)) > 25) wish.Y = MathF.Max(wish.Y, 0); foreach (var q in all) if (q != e && q.dead < 0) { var s = e.p - q.p; float r = s.Length(); if (r is < 4 and > 0.01f) wish += s / r * (4 - r) * 3; }
            e.v += (wish - e.v).LimitLength(22 * dt); var p = e.p + e.v * dt; float low = sky.Floor(p.X, p.Z, p.Y) + 2.5f; if (sky.Solid(p.X, p.Z, p.Y - 1, p.Y + 1)) { // round the corner if there is a way at this height, over the top if there is none
                float go = MathF.Atan2(wish.X, wish.Z), v = MathF.Min(14, top); if (e.way == 0) e.way = U.Rnd() < 0.5f ? 1 : -1; bool way = false; for (int k = 1; k <= 5 && !way; k++) foreach (int s in new[] { e.way, -e.way }) { float b = go + s * k * 0.5f, bx = MathF.Sin(b), bz = MathF.Cos(b); if (sky.Solid(e.p.X + bx * 2.5f, e.p.Z + bz * 2.5f, e.p.Y - 1, e.p.Y + 1)) continue; e.way = s; e.v = new(bx * v, 0, bz * v); p = e.p + e.v * dt; way = true; break; }
                if (!way || sky.Solid(p.X, p.Z, p.Y - 1, p.Y + 1)) { p = new(e.p.X, e.p.Y + 9 * dt, e.p.Z); e.v *= 0.9f; } } else if (p.Y < low) p.Y = MathF.Min(low, e.p.Y + 7 * dt); e.p = p; e.yaw += U.Wrap(MathF.Atan2(me.X - p.X, me.Z - p.Z) - e.yaw) * U.Damp(4, dt);
            if ((e.think -= dt) <= 0) { e.think = 0.25f; e.sees = off <= 0 && !hidden && e.p.DistanceTo(me) < 52 && !sky.Under(me.X, me.Z, me.Y) && sky.Sees(e.p, me + Vector3.Up); }
        }
    }
    // What a shot along this line meets, and how far away
    public (float d, Eye e) Ray(Vector3 o, Vector3 dir, float range, float ease = 0.5f) { Eye best = null; foreach (var e in all) { if (e.dead >= 0) continue; var q = e.p - o; float f = q.Dot(dir); if (f < 0.5f || f > range || (q - dir * f).Length() > (e.boss ? 1.6f : ease) + f * 0.012f || !sky.Sees(o, e.p)) continue; range = f; best = e; } return (range, best); }
    public void Hit(Eye e, float dmg) { if (e.dead >= 0) return; if (e.boss && dmg == 99) dmg = 45; e.hp -= dmg; if (e.boss) { if (e.hp <= 0) e.dead = 0; return; } if (e.hp > 0) return; e.dead = 0; e.sees = false; next = 14; shot++; onDown?.Invoke(e); }
}

// Flying a pod yourself: stands on the ground, lifts up to the landing decks, roofs to set down on
public partial class Main
{
    Skies sky; Watch watch; readonly List<Stand_> stands = new(); sealed class Stand_ { public float x, y, z, yaw, rest; public string name; public Skies.Deck deck; public float px, pz; public (float x, float z)? foot; public bool tried; } float standT; bool toldFly, toldRoof, toldEye;
    static readonly (string n, float x, float z)[] NEAR = { ("Freedom Wall", -2.7f, 73), ("Palace road", -424, 690), ("Dock road", -2100, 1236), ("Hotel road", -1686, 1033), ("Labs road", -4822, 984), ("Fort road", -3740, 961), ("Camp road", -3540, -2130), ("Mall", 125, 550) };
    void SkyStart()
    {
        sky = new Skies(land); ghost.k = fleet.kinds["car"]; ghost.Snap(); car.sky = traffic.sky = sky; watch = new Watch(land, sky); police.eyes = () => watch.seen; sky.pods = traffic.high; watch.onDown = e => { audio.At("crash1", e.p.X, e.p.Y, e.p.Z, 1.2f, 1.4f); fx.Crash(e.p.X, e.p.Y, e.p.Z, 6); rig.shake = 0.06f; police.Crime("bang", Ex, Ez); }; guns.air = watch; guns.onStun = Stunned; guns.onJolt = Jolt; guns.onZap = Zap; hud.onScan = Scan; hud.onScout = ScoutGo; hud.onBeep = Beep;
        var was = land.inside; land.inside = (x, z) => land.walls.Floor == 53 ? sky.Floor(x, z, foot.lv == 53 ? foot.y + 0.1f : roofAt) : was(x, z); var lv = foot.level; foot.level = (x, z, y) => foot.lv == 53 ? sky.Floor(x, z, y + 0.3f) > sky.Ground(x, z) + 1.5f || y > sky.Ground(x, z) + 1.5f ? 53 : 0 : lv(x, z, y);
        foot.edge = (ax, az, x, z, y) => { bool Ok(float a, float b) { float h = sky.Floor(a, b, y); return h > y - 3.4f && h < y + 0.7f && !sky.Solid(a, b, y + 0.95f, y + 1.7f); } return Ok(x, z) ? (x, z) : Ok(x, az) ? (x, az) : Ok(ax, z) ? (ax, z) : (ax, az); };
        void Add(string n, float x, float z) { if (sky.Room(x, z, 2.9f, 6, 120) is var (a, b, yaw)) stands.Add(new Stand_ { x = a, z = b, y = sky.Ground(a, b), yaw = yaw, name = n + " pod stand" }); } foreach (var (n, x, z) in NEAR) Add(n, x, z); foreach (var s in land.metro.stns) { var d = s.Door; Add(s.name, d.X, d.Z); }
        foreach (var d in sky.decks) stands.Add(new Stand_ { x = d.at.X, y = d.at.Y, z = d.at.Z, yaw = d.yaw, name = d.t.Name, deck = d, px = d.at.X - 3.3f * MathF.Cos(d.t.yaw), pz = d.at.Z + 3.3f * MathF.Sin(d.t.yaw) }); if (Arg("sky") == "list") { foreach (var d in sky.decks) GD.Print($"deck {d.t.Name} {d.t.x:0},{d.t.z:0} y {d.at.Y:0} top {d.t.Top:0} style {d.t.style}"); foreach (var t in land.wide.towers.OrderByDescending(t => t.Top).Take(12)) GD.Print($"high {t.Name} {t.x:0},{t.z:0} top {t.Top:0} {t.w:0}x{t.d:0} style {t.style}"); } GD.Print($"sky: {sky.count} solids, {sky.decks.Count} decks, {stands.Count - sky.decks.Count} stands on the ground");
    }
    (float x, float z)? LiftAt(Stand_ s) { if (!s.tried) { s.tried = true; var t = s.deck.t; float r = MathF.Max(t.w, t.d); s.foot = sky.Room(t.x, t.z, 0.7f, r, r + 70) is var (a, b, _) ? (a, b) : null; } return s.foot; }
    // Where the floor under the feet is a roof
    void OnTop(float x, float y, float z, float yaw) { foot.Start(x, z, yaw); foot.y = foot.py = y; foot.lv = y > sky.Ground(x, z) + 1.5f ? 53 : 0; rig.snap = true; hud.walking = true; hud.Release(); }
    void SkyStep(float dt)
    {
        if ((standT -= dt) < 0) { standT = 0.8f; if (Fleet.future) foreach (var s in stands) { float d = U.Hyp(s.x - Ex, s.z - Ez); if (d > 620 || clockT < s.rest) continue; if (s.deck != null && d < 320) LiftAt(s); bool there = false; void Look(Veh b) { if (b.k.name == "pod" && U.Hyp(b.x - s.x, b.z - s.z) < 7 && MathF.Abs(b.y - s.y) < 3) there = true; } foreach (var b in traffic.high) Look(b); if (s.deck == null) traffic.Around(s.x, s.z, Look); if (!foot.active && car.Pod) Look(car.v); if (there) continue; if (d < 45 && s.rest > 0) continue; s.rest = (float)clockT + 40; if (s.deck == null) traffic.StandPod(s.x, s.y, s.z, s.yaw); else if (prey == null && !walkers.list.Any(w => w.lv == 53 && U.Hyp(w.x - s.x, w.z - s.z) < 9)) traffic.StandPod(s.px, s.y, s.pz, s.deck.t.yaw); } foreach (var b in traffic.high.ToList()) if (U.Hyp(b.x - Ex, b.z - Ez) > 900 && b.tag == null) traffic.high.Remove(b); }
        clockT += dt; HoldOn(); car.lift = foot.active ? 0 : hud.Lift; bool air = !foot.active && car.Flying, under = rooms.inside != null || foot.active && foot.lv is 50 or 51 or 52 || sites.here is Site q && q.In(Ex, Ez, foot.lv) is { open: false }; var me = foot.active ? new Vector3(foot.x, foot.y, foot.z) : new(car.v.x, car.v.y, car.v.z);
        int want = Arg("wanted") is string wa ? int.Parse(wa) : eyesMin > 0 ? eyesMin : police.level; watch.Step(dt, over > 0 || !Fleet.future || foot.active && foot.lv is 50 or 51 or 52 ? 0 : Math.Min(3, want), me, foot.active ? new(foot.vx, 0, foot.vz) : new(car.v.vx, 0, car.v.vz), under); if (watch.seen && !toldEye) { toldEye = true; hud.Say("A police drone has found you. Get under a roof, or bring it down", 5); }
        if (air && !toldFly) { toldFly = true; hud.Say("GO flies on, UP and DOWN change height. Let go of everything and it stands still", 6); }
    }
    double clockT; float roofAt; /* the roof a mission plays on */ int eyesMin; // some missions bring drones of their own
    // What the door button does up here, and at the foot of a tower
    (string label, Action go)? SkyOffer()
    {
        if (!foot.active) return car.Pod && !car.landed ? ("Land\nfirst", () => hud.Say(car.Over > 12 ? "Hold DOWN to land. Any flat roof will do" : "Hold DOWN to land", 3)) : null; if (foot.rag != null || foot.busy != null) return null;
        if (foot.lv == 53)
        {
            if (traffic.Pod(foot.x, foot.y, foot.z, 3.4f) is Veh p) return ("Fly", () => SitIn(p)); foreach (var s in stands) if (s.deck != null && MathF.Abs(s.y - foot.y) < 1.5f && U.Hyp(s.x - foot.x, s.z - foot.z) < 9 && LiftAt(s) is var (a, b)) { float c = MathF.Cos(s.deck.t.yaw), n = MathF.Sin(s.deck.t.yaw), lx = s.deck.t.x + (s.deck.t.w + 1.3f) * c, lz = s.deck.t.z - (s.deck.t.w + 1.3f) * n; if (U.Hyp(foot.x - lx, foot.z - lz) < 2.6f) return ("Lift\ndown", () => board.Fade(s.deck.t.Name, "Going down", () => OnTop(a, sky.Ground(a, b), b, s.yaw))); return null; }
            if (run?.kept == null || true) return sky.Room(foot.x, foot.z, 0.5f, 2, 120) is var (x, z, yaw) ? ("Climb\ndown", () => board.Fade("Down to the street", "", () => OnTop(x, sky.Ground(x, z), z, yaw))) : null;
        }
        if (foot.lv == 0 && Fleet.future && sites.here == null) foreach (var s in stands) if (s.deck != null && s.tried && s.foot is var (a, b) && U.Hyp(a - foot.x, b - foot.z) < 1.8f) return ("Lift to\nthe deck", () => board.Fade(s.deck.t.Name, "Landing deck", () => { float c = MathF.Cos(s.deck.t.yaw), n = MathF.Sin(s.deck.t.yaw); OnTop(s.deck.t.x + (s.deck.t.w + 1.3f) * c, s.y, s.deck.t.z - (s.deck.t.w + 1.3f) * n, s.yaw); if (!toldRoof) { toldRoof = true; hud.Say("Walk to the pod and tap Fly", 4); } })); return null;
    }
    bool LeavePod()
    {
        var v = car.v; if (!car.Pod) return false; if (!car.landed) { SkyOffer()?.go(); return true; } float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw); foreach (var (w, l) in new[] { (-1.65f, 0f), (1.65f, 0f), (0f, 2.7f), (0f, -2.7f), (-2.4f, -1f), (2.4f, 1f), (-2.6f, 1.6f), (2.6f, -1.6f), (-1.2f, 3.4f), (1.2f, -3.4f), (0f, 0f) }) { float x = v.x + c * w + s * l, z = v.z - s * w + c * l, h = sky.Floor(x, z, v.y); bool firm = true; for (int q = 0; q < 8 && firm; q++) firm = MathF.Abs(sky.Floor(x + MathF.Sin(q * 0.785f) * 0.4f, z + MathF.Cos(q * 0.785f) * 0.4f, v.y) - h) < 0.5f; /* room for both feet, not the rim of a wall */ if (!firm || h > v.y + 1 || h < v.y - 1.7f || h < sky.Ground(x, z) + 1 && !Free(x, z, 0.3f)) continue; traffic.Leave(v); OnTop(x, h, z, v.yaw); rig.snap = false; rig.Glide(new(v.x, 0, v.z), new(x, 0, z)); audio.Play("door", 0.8f); return true; }
        hud.Say("No room to get out here", 3); return true;
    }
    void SkyDraw()
    {
        future.spots.Clear(); future.eyes.Clear(); foreach (var e in watch.all) if (!e.boss) future.eyes.Add((e.p, e.yaw, e.dead < 0, e.i, e.spin, e.sees)); future.target = foot.active ? foot.At : car.At; if (!Fleet.future) return; foreach (var s in stands) { float d = U.Hyp(s.x - Ex, s.z - Ez); if (d > 260) continue; if (s.deck == null) future.spots.Add((new(s.x, s.y, s.z), new(0.16f, 0.72f, 1), 2.6f, "PODS")); else if (s.foot is var (a, b)) future.spots.Add((new(a, sky.Ground(a, b), b), new(1, 0.62f, 0.2f), 1.1f, "LIFT TO THE PODS")); }
    }
}
