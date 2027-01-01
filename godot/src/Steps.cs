using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// What a step can ask for: go there, fight, find, steal, race, follow, chase, open a safe, rob a bank, lose the police.
// A tick gives back null to go on, "" when done, or the reason why it went wrong.
public partial class Main
{
    static float Hd(float ax, float az, float bx, float bz) => U.Hyp(ax - bx, az - bz); float Speed => foot.active ? foot.v : MathF.Abs(car.speed); bool Outside(Place3 p) => p.room != null && !p.open && rooms.Within(Ex, Ez) != p.room;
    // Swap between Arjun and Kavya
    void Swap(JsonElement q, bool quick)
    {
        string to = Str(q, "who"), was = to == "you" ? "kavya" : "you"; bool stays = Get(q, "stay", out var st); if (quick) { if (actors.Remove(to, out var g)) g.over = true; if (stays && was != who) { Walkers.Person n = null; var a = Fix(st, new() { (Ex, Ez) }, b => Move(n, b)); n = Guest(WhoOf(was), a); n.tag = was; if (actors.Remove(was, out var o)) o.over = true; actors[was] = n; } return; }
        var N = run.q; if (who == to) { N.done = true; return; } was = who; var p = Person(to); board.Fade(p.name, Str(q, "note", ""), () =>
        {
            Place3 old = foot.active ? new Place3 { x = foot.x, z = foot.z, y = foot.y, lv = foot.lv, yaw = foot.yaw } : null; if (actors.Remove(to, out var g)) g.over = true; Walkers.Person n = null; var a = stays ? Fix(st, new(), b => Move(n, b)) : old; Place3 at = null; if (Get(q, "at", out var qa)) at = Where(qa); if (a != null) { n = Guest(WhoOf(was), a); n.tag = was; actors[was] = n; }
            Be(to); foot.hp = MathF.Max(foot.hp, 70); if (Str(q, "ride") is string r && Tagged(r) is Veh b) Seat(b); else if (at != null) Put(at.x, at.z, at.yaw, at.y); rig.snap = true; N.done = true;
        });
    }
    Walkers.Person Foe(Place3 p, JsonElement f)
    {
        var D = Dif; string id = Str(f, "id"); float hp = MathF.Round(Num(f, "hp", 80) * D.hp); var w = Guest(id != null ? WhoOf(id) : U.Pick(THUGS), p); w.yaw = p.yaw != 0 ? p.yaw : U.Rnd() * 6; if (id == null) w.tint = DARK; w.foe = true; w.hp = w.full = hp; w.power = Num(f, "power", 1) * Might; w.skill = 0.2f + D.power * 0.025f * Might; w.size = Num(f, "size", 0.97f); w.tag = id ?? "foe"; w.gun = Str(f, "gun"); w.brave = w.tough = true; return w;
    }
    bool InKind(string by) => !foot.active && (by == "drive" || car.v.k.name == by);
    void Back(Now n, string tag) { var b = Tagged(tag); if (b == null) return; Guide(b.x, b.z, "Your vehicle"); Goal(b.x, b.z, b.y, 1, 2.2f); hintText = $"Get back in the {Kindly(b.k.name)}"; }
    // Nobody drives off before the player is at the wheel
    bool Wheels(Now n) { if (n.v != null) return true; if (!foot.active) return true; var c = Str(n.q, "mine") is string m && Tagged(m) is Veh t ? t : car.v; Guide(c.x, c.z, "Your car"); Goal(c.x, c.z, c.y, 1, 2.2f); hintText = "Get in a vehicle"; return false; }
    Goal[] Ways(JsonElement to) => Arr(to[0]) ? to.EnumerateArray().Select(t => traffic.Reach(t[0].GetSingle(), t[1].GetSingle())).ToArray() : new[] { traffic.Reach(to[0].GetSingle(), to[1].GetSingle()) };
    void Leavings(Veh v, bool keep) { float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw); traffic.Abandon(v); v.plan = null; v.driven = true; if (!keep) guns.hostile.Remove(v); run.last2 = (v.x - c * 1.9f + s * 0.3f, v.z + s * 1.9f + c * 0.3f); }
    void Follow(Now n, Veh v, string title, float dt) { if (n.dist > 60 && (n.gt -= dt) < 0) { n.gt = 2.5f; goal = null; Guide(v.x, v.z, title); } else if (n.dist < 45 && nav.pin != null && nav.mission) { nav.Clear(); goal = null; } }
    static string Nth(int n) => n + (n == 1 ? "st" : n == 2 ? "nd" : n == 3 ? "rd" : "th");

    void StepStart(Now n)
    {
        var q = n.q; string by = Str(q, "by"), mine = Str(q, "mine"); if (AboveStart(n)) return;
        switch (n.act)
        {
            case "talk": Roll(Lines(q), Yes(q, "overhear"), Get(q, "choice", out var ch) ? ch : null); break;
            case "call": subs.AddRange(Lines(q)); break;
            case "wait": n.t = Num(q, "t", 1); break;
            case "as": Swap(q, false); break;
            case "gun": guns.Give(Str(q, "give"), (int)Num(q, "ammo", 30)); if (Str(q, "say") is string gs) hud.Say(gs, 5); break;
            // The train: go to the nearest station, get in, and get out where the story goes on
            case "metro": n.k = Array.FindIndex(land.metro.stops.ToArray(), s => s.name == Str(q, "to")); n.things.Add(new Thing { label = "Take the train", r = 2.6f }); loot.extra.Add(n.things[0]); break;
            case "go":
                if (Get(q, "hunt", out var hu)) { police.idle = false; police.cap = Math.Clamp(hu.GetInt32(), 1, 3); police.Call(police.cap, Str(q, "cry")); }
                var to = q.GetProperty("to"); n.p = Fix(to, null, a => n.p = a); n.r = Num(q, "r", by != null || mine != null ? 9 : Get(to, "in", out _) ? 1.8f : 3); break;
            case "take": police.idle = false; break;
            case "board": n.w = actors.GetValueOrDefault(Str(q, "who")); break;
            case "fight":
            {
                var foes = Each(q, "foes").ToList(); foot.hp = MathF.Min(100, foot.hp + Num(q, "heal", 30)); int all = Math.Max(1, foes.Sum(f => (int)Num(f, "n", 1)) + (Yes(q, "exact") ? 0 : Dif.crowd)); var list = new List<JsonElement>(); foreach (var f in foes) for (int i = 0; i < (int)Num(f, "n", 1); i++) if (list.Count < all) list.Add(f); while (list.Count < all) list.Add(foes.LastOrDefault(f => Str(f, "id") == null) is { ValueKind: JsonValueKind.Object } o ? o : foes[0]);
                if (Yes(q, "exact") == false && Dif.crowd < 0) foreach (var f in foes) if (Str(f, "id") != null && !list.Any(l => Str(l, "id") == Str(f, "id"))) list[^1] = f; var put = new List<(float x, float z)>();
                for (int i = 0; i < list.Count; i++) { var f = list[i]; bool own = Get(f, "at", out var at); if (!own) at = q.GetProperty("at"); float a = i * 2.4f, r = own && Num(f, "n", 1) == 1 ? 0 : Arr(at) || at.ValueKind == JsonValueKind.String ? 2.2f : 1.1f; Walkers.Person w = null; int k = i; var p = Fix(at, put, b => { Move(w, b); if (k < n.posts.Count) n.posts[k] = b; }, MathF.Cos(a) * r, MathF.Sin(a) * r); put.Add((p.x, p.z)); w = Foe(p, f); n.foes.Add(w); n.posts.Add(p); n.away.Add(0); }
                n.p = Where(q.GetProperty("at")); n.on = Yes(q, "rush"); break;
            }
            case "infil": InfilStart(n); break; case "hit": HitStart(n); break; case "away": n.p = new Place3 { x = run.last2?.x ?? Ex, z = run.last2?.z ?? Ez }; break;
            case "range": { var p = Where(q.GetProperty("at")); n.p = p; float far = Num(q, "far", 12), bs = -1e9f, best = 0, y = land.Foot(p.x, p.z); for (int i = 0; i < 24; i++) { float a = i * MathF.Tau / 24, x = p.x + MathF.Sin(a) * far, z = p.z + MathF.Cos(a) * far, s = land.walls.Clear(p.x, p.z, p.x + MathF.Sin(a) * (far + 3), p.z + MathF.Cos(a) * (far + 3), 0.5f) * 10 - MathF.Abs(land.Height(x, z) - y) * 1.5f - (land.OnRoad(x, z) ? 4 : 0); if (s > bs) { bs = s; best = a; } } p.yaw = best; guns.Line(p.x + MathF.Sin(best) * far, p.z + MathF.Cos(best) * far, best, n.all = (int)Num(q, "n", 6)); guns.quiet = true; break; }
            case "pick":
            {
                var busy = new List<(float x, float z)>(); foreach (var it in Each(q, "items"))
                {
                    var t = new Thing { label = Str(it, "label", "Take"), time = Num(it, "t", 1.8f), shape = Yes(it, "box") ? "crate" : null, r = 1.7f }; int k = n.spots.Count; void Lay(Place3 b) { t.x = b.x; t.z = b.z; t.y = b.y ?? land.Foot(b.x, b.z); t.lv = b.lv; t.yaw = b.yaw; if (k < n.spots.Count) n.spots[k] = b; } var p = Fix(it.GetProperty("at"), busy, Lay); Lay(p); n.spots.Add(p); busy.Add((p.x, p.z)); string say = Str(it, "say"); var loots = Each(it, "loot").Select(l => l.GetString()).ToList(); string snd = Str(it, "sound", "bell"); t.then = () => { audio.Play(snd, snd == "bell" ? 0.6f : 1); foreach (var l in loots) loot.Fill(l); if (say != null) hud.Say(say, 3.5f); }; n.things.Add(t); loot.extra.Add(t);
                } break;
            }
            case "lose": { int lv = (int)Num(q, "level", 1); if (Yes(q, "loud") && !run.loud && police.level == 0 || Yes(q, "if") && police.level == 0) break; police.idle = false; police.cap = Math.Clamp(lv + (Dif.name == "Hard" ? 1 : 0), 1, 3); if (police.level < lv) police.Call(lv, Str(q, "cry", "The police are after you")); break; }
            case "mount": { var p = Where(q.GetProperty("at")); var old = traffic.Tagged("race"); if (old != null && old != car.v) traffic.Drop(old); var s = traffic.Reach(p.x, p.z); traffic.Sweep(s.x, s.z, 9); Seat(traffic.Stand(Str(q, "kind"), Str(q, "color"), s.x, s.z, Num(q, "yaw"), "race")); rig.snap = true; break; }
            case "race":
            {
                n.gates = q.GetProperty("gates").EnumerateArray().Select(g => traffic.Reach(g[0].GetSingle(), g[1].GetSingle())).ToArray(); var f = q.GetProperty("from"); var line = nav.Route(f[0].GetSingle(), f[1].GetSingle(), null, n.gates[0].x, n.gates[0].z, false); Vector2 L(int i) => line[Math.Min(line.Length - 1, i)]; Vector2 a = L(3), b = L(6); float yaw = U.YawOf(a, b); foreach (var v in traffic.moving.ToList()) if (v.plan == null && Hd(v.x, v.z, a.X, a.Y) < 45) traffic.Drop(v);
                if (Get(q, "ride", out var rd)) { var old = traffic.Tagged("race"); if (old != null && old != car.v) traffic.Drop(old); Seat(traffic.Stand(Str(rd, "kind"), Str(rd, "color"), a.X, a.Y, yaw, "race")); } else { if (foot.active) Seat(car.v); traffic.Sweep(a.X, a.Y, 9); } car.v.x = a.X; car.v.z = a.Y; car.v.yaw = yaw; car.Use(car.v); rig.snap = true; int k = 0;
                foreach (var o in Each(q, "with")) { var s = L(9 + k++ * 5); n.rivals.Add(new Rider { v = traffic.Send(Str(o, "kind"), Str(o, "color"), s.X, s.Y, yaw, "rival", new Plan { way = n.gates[0], speed = 0.1f, bold = true }), name = Str(o, "name"), top = Num(o, "speed") * Dif.rival }); } counting = 3.4f; break;
            }
            case "wreck": { var busy = new List<(float x, float z)>(); if (homeCar != null) busy.Add((homeCar.x, homeCar.z)); string kind = Str(q, "kind", "suv"); foreach (var c in Each(q, "cars")) { var s = traffic.Slot(c[0].GetSingle(), c[1].GetSingle(), 90, busy, kind); busy.Add((s.x, s.z)); var b = traffic.Stand(kind, CROWN, s.x, s.z, s.yaw, "crown"); n.cars.Add(b); guns.hostile.Add(b); } n.need = 40 * Dif.need; break; }
            case "crack": { var t = new Thing { label = Str(q, "label", "Open safe"), r = 1.7f }; Place3 p = null; void Lay(Place3 b) { n.p = p = b; t.x = b.x; t.z = b.z; t.y = b.y ?? land.Foot(b.x, b.z); t.lv = b.lv; } Lay(Fix(q.GetProperty("at"), null, Lay)); t.then = () => loot.Crack(foot.x, foot.z, (int)Num(q, "pins", 3), () => { t.gone = true; n.done = true; run.gain += (int)Num(q, "money"); loot.pop = (int)Num(q, "money"); loot.popT = 2.5f; audio.Play("cash"); if (Str(q, "say") is string s) hud.Say(s, 4); }); loot.extra.Add(t); break; }
            case "bank": loot.ResetBank(); loot.heist = true; loot.hush = Yes(q, "hush"); loot.cashLabel = run.d.heist != null && run.d.prep == null ? Str(q, "label", "Grab cash") : null; police.idle = false; police.cap = 3; police.wait = Num(q, "delay") * Dif.time; if (loot.hush && Yes(q, "card")) loot.key = true; n.p = Where(J(new { room = new object[] { "bank", 13, -169 } })); break;
        }
    }
    string StepTick(Now n, float dt)
    {
        hintText = counted = ""; barV = -1; if (n.act is "land" or "drones" or "shake" or "air") return AboveTick(n, dt); var q = n.q; string mine = Str(q, "mine"); float mx = Ex, mz = Ez, my = foot.active ? foot.y : car.v.y;
        switch (n.act)
        {
            case "mount": return ""; case "talk": return null; case "wait": return (n.t -= dt) <= 0 ? "" : null; case "as": return n.done ? "" : null;
            case "go":
            {
                var p = n.p; string by = Str(q, "by"); if (by == "any") by = null; if (mine != null && (foot.active || car.v.tag != mine)) { Back(n, mine); return null; }
                if (by != null && by != "foot" && !InKind(by)) { hintText = by == "drive" ? "Find a vehicle" : $"You need: {Kindly(by)}"; if (goal != null) { goal = null; nav.Clear(); } if (homeCar != null && by == "drive" && homeCar.dmg < 90 && homeCar.mode == Mode.Rest) Goal(homeCar.x, homeCar.z, homeCar.y, 1, 2.2f); return null; }
                bool door = Outside(p); var t = door ? p.door : p; Guide(t.x, t.z, Str(q, "title", "Destination")); Goal(t.x, t.z, door ? null : p.y, 0, foot.active ? 1 : 2.4f); if (door) { if (!foot.active && Hd(t.x, t.z, mx, mz) < 16) hintText = "Get out and go in"; return null; } float d = Hd(p.x, p.z, mx, mz); if (d > (foot.active ? MathF.Min(n.r, 6) : n.r + 3) || foot.active && MathF.Abs((p.y ?? my) - my) > 1.5f) return null; if (!foot.active && by == "foot") { hintText = "Get out and go on foot"; return null; } if (!foot.active && MathF.Abs(car.speed) > 3) { hintText = "Stop here"; return null; }
                if (Yes(q, "off") && run.rider != null) { var v = car.v; float w = v.k.hw + 0.7f, x = v.x + MathF.Cos(v.yaw) * w, z = v.z - MathF.Sin(v.yaw) * w; if (land.walls.Blocked(x, z, 0.3f)) { x = v.x - MathF.Cos(v.yaw) * w; z = v.z + MathF.Sin(v.yaw) * w; } var o = Guest(run.riderWho, new Place3 { x = x, z = z, yaw = v.yaw }); walkers.Release(o); run.rider = null; audio.Play("door"); } return "";
            }
            case "metro":
            {
                if (trip != null) { n.on = true; n.t = 0; if (goal != null) { goal = null; nav.Clear(); } hintText = "Drag to look around"; return null; } var end = Gate(n.k); if (board.Fading) return null; if (n.on || Hd(end.x, end.z, mx, mz) < 12) { if (foot.active) HomeCar(end.x, end.z); return ""; }
                int near = Enumerable.Range(0, land.metro.stops.Count).Where(i => i != n.k).MinBy(i => Hd(Gate(i).x, Gate(i).z, mx, mz)); var g = Gate(near); var t = n.things[0]; t.x = g.x; t.z = g.z; t.y = land.Foot(g.x, g.z); t.then = () => { if (police.level > 0) { hud.Say("Not with the police behind you. Lose them first", 3); return; } Board(near, n.k); }; Guide(g.x, g.z, Str(q, "title", "Metro station")); Goal(g.x, g.z, t.y, 0, foot.active ? 1 : 2.4f); if (!foot.active && Hd(g.x, g.z, mx, mz) < 16) hintText = "Get out and go to the stairs"; return null;
            }
            case "ride": { var b = Tagged(Str(q, "tag")); if (b == null) return "The vehicle is gone"; if (b.dmg >= 95) return "The vehicle is wrecked"; if (!foot.active && car.v == b) return ""; Guide(b.x, b.z, "Vehicle"); Goal(b.x, b.z, b.y, 1, 2.2f); return null; }
            case "take": if (foot.active || car.v.tag != null || car.v == homeCar || !Each(q, "kinds").Any(k => k.GetString() == car.v.k.name)) { if (Each(q, "kinds").First().GetString() is string kn && (n.t -= dt) < 0) { n.t = 1; n.v = null; float bd = 400; foreach (var b in traffic.moving.Concat(traffic.Standing)) if (b.k.name == kn && b.tag == null && b.mode != Mode.Hunt && b != homeCar) { float d = Hd(b.x, b.z, mx, mz); if (d < bd) { bd = d; n.v = b; } } } if (n.v != null && n.v != car.v) Goal(n.v.x, n.v.z, n.v.y, 1, 2.4f); return null; } car.v.tag = Str(q, "tag"); if (!traffic.own.Contains(car.v)) traffic.own.Add(car.v); return "";
            case "board": { var w = n.w; if (w == null || !walkers.list.Contains(w)) return "They have gone"; if (w.beaten || w.hp <= 0) return "Your passenger was hurt"; Guide(w.x, w.z, Person(Str(q, "who")).name); Goal(w.x, w.z, w.y, 1, 2.1f); if (mine != null && (foot.active || car.v.tag != mine)) { Back(n, mine); return null; } if (foot.active) { hintText = $"Bring a vehicle for {Person(Str(q, "who")).name}"; return null; } if (Hd(w.x, w.z, mx, mz) > 9) return null; if (MathF.Abs(car.speed) > 1.5f) { hintText = "Stop here"; return null; } w.over = true; actors.Remove(Str(q, "who")); run.rider = Str(q, "who"); run.riderWho = w.who; audio.Play("door"); return ""; }
            case "fight": return Brawling(n, dt); case "infil": return InfilTick(n, dt); case "hit": return Hitting(n, dt); case "away": { float d = Hd(n.p.x, n.p.z, mx, mz), r = Num(q, "r", 80); counted = $"{MathF.Min(r, d):0} / {r:0} m"; return d > r ? "" : null; }
            case "range": { int left = guns.Tins; counted = $"{n.all - left}/{n.all}"; if (left == 0) return ""; var p = n.p; Guide(p.x, p.z, Str(q, "title", "Range")); if (Hd(p.x, p.z, mx, mz) > 2.5f) Goal(p.x, p.z, null, 0, 1); if (guns.Held == null) hintText = "Take out your gun: tap the round weapon button"; else if (guns.Clip == 0 && guns.Ammo == 0) guns.Give(guns.Held.name, guns.Held.mag * 2); return null; }
            case "pick": { var left = Enumerable.Range(0, n.things.Count).Where(i => !n.things[i].gone).ToList(); counted = n.things.Count > 1 ? $"{n.things.Count - left.Count}/{n.things.Count}" : ""; if (left.Count == 0) return foot.busy != null ? null : ""; foreach (int i in left) Goal(n.things[i].x, n.things[i].z, n.things[i].y, 1, 1.5f); int k = left.MinBy(i => Hd(n.things[i].x, n.things[i].z, mx, mz)); var p = n.spots[k]; var t = Outside(p) ? p.door : p; if (t != p) Goal(t.x, t.z, null, 0, 1); Guide(t.x, t.z, Str(q, "title", "Search here")); if (!foot.active && Hd(t.x, t.z, mx, mz) < 14) hintText = "Get out and look on foot"; return null; }
            case "lose": hintText = police.seen ? "Lose the police" : "Stay out of sight"; return police.level == 0 && (n.t += dt) > 0.3f ? "" : null;
            case "race": return Racing(n, dt);
            case "tail":
            {
                if (!Wheels(n)) return null; bool loud = Yes(q, "loud"); if (n.v == null) { n.gates = Ways(q.GetProperty("to")); bool fr = Get(q, "from", out var f); float fx = fr ? f[0].GetSingle() : mx + MathF.Sin(car.v.yaw) * 38, fz = fr ? f[1].GetSingle() : mz + MathF.Cos(car.v.yaw) * 38; goal = null; nav.Clear(); n.v = traffic.Send(Str(q, "kind", "sedan"), Str(q, "color", CROWN), fx, fz, fr ? null : car.v.yaw, "mark", new Plan { way = n.gates[0], speed = Num(q, "speed", 8.5f) * (loud ? Dif.rival : 1), bold = loud }); n.outT = 14; }
                var v = n.v; float d = n.dist = Hd(v.x, v.z, mx, mz); counted = $"{d:0} m"; Goal(v.x, v.z, v.y, 2, 2.4f); Follow(n, v, "The car", dt); if (!traffic.own.Contains(v)) return "You lost them"; if (n.k < n.gates.Length - 1 && Hd(v.x, v.z, n.gates[n.k].x, n.gates[n.k].z) < 24) traffic.Aim(v, n.gates[++n.k]);
                if (n.k == n.gates.Length - 1 && Hd(v.x, v.z, n.gates[^1].x, n.gates[^1].z) < 20) { v.plan.halt = true; if (U.Hyp(v.vx, v.vz) > 1.5f) return null; if (Yes(q, "last")) Leavings(v, true); return ""; } if (d > (loud ? 190 : 125)) { if ((n.gone += dt) > 7 / Dif.need) return "You lost them"; hintText = "Too far! Catch up"; } else n.gone = 0; if (loud) return null;
                if (v.dmg > n.dm) { n.dm = v.dmg; if (d < 7) return "You hit the car. Now they know you"; } bool behind = (mx - v.x) * MathF.Sin(v.yaw) + (mz - v.z) * MathF.Cos(v.yaw) < 0; if (behind) n.outT = d > 24 ? 0 : n.outT - dt; bool close = n.outT <= 0 && d < 12 && !foot.active && car.speed > 1.5f && behind; n.heat = U.Clamp(n.heat + (close ? dt * Dif.need / 5 : -dt / 9), 0, 1); barV = n.heat; if (n.heat > 0.45f) hintText = "Too close! Drop back"; return n.heat >= 1 ? "They noticed you" : null;
            }
            case "chase":
            {
                if (!Wheels(n)) return null; float top = Num(q, "speed", 11) * Dif.rival; if (n.v == null) { n.gates = Ways(q.GetProperty("to")); var f = q.GetProperty("from"); goal = null; nav.Clear(); n.v = traffic.Send(Str(q, "kind", "sedan"), Str(q, "color", CROWN), f[0].GetSingle(), f[1].GetSingle(), null, "mark", new Plan { way = n.gates[0], speed = top, bold = true }); n.need = Num(q, "dmg", 60) * Dif.need; guns.hostile.Add(n.v); n.cars.Add(n.v); }
                var v = n.v; if (!traffic.own.Contains(v)) return "They got away"; float d = n.dist = Hd(v.x, v.z, mx, mz); counted = $"{d:0} m"; barV = MathF.Max(0, 1 - v.dmg / n.need); Goal(v.x, v.z, v.y, 2, 2.4f); if (Hd(v.x, v.z, n.gates[n.k].x, n.gates[n.k].z) < 22) { n.k = (n.k + 1) % n.gates.Length; traffic.Aim(v, n.gates[n.k]); } v.plan.speed = top * (d > 110 ? 0.62f : d > 60 ? 0.85f : 1); Follow(n, v, "The runaway", dt);
                if (v.dmg >= n.need || v.fall != 0) { v.plan.halt = true; if (U.Hyp(v.vx, v.vz) < 1.5f) { bool keep = Yes(q, "keepIt"); if (keep) v.dmg = MathF.Min(v.dmg, 55); Leavings(v, keep); if (Str(q, "do") == "hit") hud.Say("The car is finished, and your target with it", 4); return ""; } } if (d > 230) { if ((n.gone += dt) > 9) return "They got away"; hintText = "They are getting away!"; } else n.gone = 0; return null;
            }
            case "wreck": { var left = n.cars.Where(b => b.dmg < n.need && b.fall == 0 && traffic.own.Contains(b)).ToList(); counted = n.cars.Count > 1 ? $"{n.cars.Count - left.Count}/{n.cars.Count}" : ""; foreach (var b in n.cars) if (b.dmg >= n.need) guns.hostile.Remove(b); if (left.Count == 0) return ""; foreach (var b in left) Goal(b.x, b.z, b.y, 2, b.k.name == "bus" ? 3.5f : 2.3f); var c = left.MinBy(b => Hd(b.x, b.z, mx, mz)); barV = MathF.Max(0, 1 - c.dmg / n.need); Guide(c.x, c.z, Str(q, "name", "Black SUV")); return null; }
            case "crack": { if (n.done) return ""; var p = n.p; var t = Outside(p) ? p.door : p; Guide(t.x, t.z, Str(q, "title", "The safe")); Goal(t.x, t.z, t.y, t == p ? 1 : 0, t == p ? 1.7f : 1); if (loot.dial != null) hintText = "Tap when the needle is in the green"; return null; }
            case "bank":
            {
                var b = rooms.bank; string st = loot.stage; if (Yes(q, "card") && st == "alarm") loot.key = true; if (rooms.Within(mx, mz) != b) { if (st == "calm" || !n.on) { Guide(n.p.x, n.p.z, "Namma Ooru Bank"); Goal(n.p.x, n.p.z, null, 0, 1); hintText = "Go into the bank"; return null; } } else n.on = true;
                if (st == "open") { if (loot.cashLabel != null) { var cash = b.spots.Where(s => s.kind == "cash" && !loot.taken.Contains(s)).ToList(); int all = b.spots.Count(s => s.kind == "cash"); counted = $"{all - cash.Count}/{all}"; if (cash.Count == 0) return ""; foreach (var s in cash) Goal(s.x, s.z, s.y, 1, 1.9f); return null; } if (n.things.Count == 0) { var o = b.World(5.5f, -11.4f); var t = new Thing { label = Str(q, "label", "Open locker"), x = o.X, z = o.Y, y = b.y, time = 2.4f, r = 2, then = () => audio.Play("bell") }; n.things.Add(t); loot.extra.Add(t); } Goal(n.things[0].x, n.things[0].z, b.y, 1, 1.7f); return n.things[0].gone ? "" : null; }
                string k = st == "calm" ? loot.hush ? "vault" : "rob" : loot.key ? "vault" : "key"; hintText = st == "calm" ? loot.hush ? "Walk to the vault. Do not miss a pin" : "Walk up to the free window" : loot.key ? "Open the vault" : "Get the key card: the manager’s cabin, or the vault guard"; if (loot.dial != null) hintText = "Tap when the needle is in the green"; foreach (var s in b.spots) if (s.kind == k) Goal(s.x, s.z, s.y, 1, 1.7f); return null;
            }
        }
        return "";
    }
    // Beat everybody. They stand about until you come close
    string Brawling(Now n, float dt)
    {
        var q = n.q; float mx = Ex, mz = Ez, my = foot.active ? foot.y : car.v.y, nd = 1e9f; Walkers.Person near = null, boss = null; int left = 0; float wake = Num(q, "wake", n.foes.Any(w => w.gun != null) ? 22 : 9);
        for (int i = 0; i < n.foes.Count; i++)
        {
            var w = n.foes[i]; if (w.hp <= 0 && !w.beaten) w.beaten = true; if (w.beaten || !walkers.list.Contains(w)) { if (n.paid.Add(w)) { foot.hp = MathF.Min(100, foot.hp + 14); w.actor = false; if (w.rag == null && w.mode == Walkers.M.Fight) walkers.Flee(w, 9); } continue; } left++; if (w.tag != "foe") boss = w; float d = Hd(w.x, w.z, mx, mz) + MathF.Abs(w.y - my) * 3; if (d < nd) { nd = d; near = w; } if (d < wake || w.hp < w.full) n.on = true;
            if (n.on && w.rag == null && w.mode != Walkers.M.Fight && d < (w.gun != null ? 70 : 26)) walkers.Fight(w); if (d > 45) { n.away[i] += dt; if (n.away[i] > 12) { n.away[i] = 0; if (w.rag == null) { Move(w, n.posts[i]); w.mode = Walkers.M.Act; } } } else n.away[i] = 0; Goal(w.x, w.z, w.y, 2, 2.05f);
        }
        if (n.on && !n.said) { n.said = true; subs.AddRange(Lines(q, "shout")); } counted = n.foes.Count > 1 ? $"{n.foes.Count - left}/{n.foes.Count}" : ""; if (boss != null && n.on) barV = MathF.Max(0, boss.hp / boss.full); if (left == 0) return ""; if (!foot.active && n.on && nd < 25 && guns.Held == null) hintText = "Get out and fight"; if (nd > 16) { var t = n.p.room != null && Outside(n.p) ? n.p.door : new Place3 { x = MathF.Round(near.x), z = MathF.Round(near.z) }; if (n.p.room == null || Hd(near.x, near.z, n.p.x, n.p.z) > 30) t = new Place3 { x = MathF.Round(near.x), z = MathF.Round(near.z) }; Guide(t.x, t.z, "Trouble"); } return null;
    }
    // First through every gate
    string Racing(Now n, float dt)
    {
        var G = n.gates; var c = car.v; float L(float x, float z, int k) => k >= G.Length ? 0 : Hd(G[k].x, G[k].z, x, z); if (foot.active) { hintText = "Get back in!"; if ((n.outT += dt) > 15) return "You left the race"; } else n.outT = 0; if (!foot.active && car.health <= 0) return "Your vehicle is wrecked"; float cx = Ex, cz = Ez;
        foreach (var o in n.rivals) { if (counting > 0) { o.v.plan.speed = 0.1f; continue; } if (o.k < G.Length && L(o.v.x, o.v.z, o.k) < 17) { o.k++; if (o.k < G.Length) traffic.Aim(o.v, G[o.k]); else { o.v.plan.speed = 5; if (n.k < G.Length) { n.beat++; n.beatBy ??= o.name; } } } if (o.k < G.Length) { float gap = (o.k - n.k) * 200 - (L(o.v.x, o.v.z, o.k) - L(cx, cz, n.k)); o.v.plan.speed = o.top * (gap > 120 ? 0.8f : gap > 60 ? 0.9f : gap < -90 ? 1.12f : 1); } }
        if (n.k < G.Length && L(cx, cz, n.k) < 16 && counting <= 0) { n.k++; audio.Play("bell"); Buzz(30); } if (n.beat > 0 && n.k < G.Length) return $"{n.beatBy} got there first"; if (n.k >= G.Length) { foreach (var o in n.rivals) o.v.plan.halt = true; return ""; } Guide(G[n.k].x, G[n.k].z, n.k == G.Length - 1 ? "Finish" : $"Gate {n.k + 1}"); Goal(G[n.k].x, G[n.k].z, null, 3, 6); foreach (var o in n.rivals) if (Hd(o.v.x, o.v.z, cx, cz) < 90) Goal(o.v.x, o.v.z, o.v.y, 2, 2.4f);
        n.pos = 1 + n.rivals.Count(o => o.k > n.k || o.k == n.k && L(o.v.x, o.v.z, o.k) < L(cx, cz, n.k)); counted = $"{Nth(n.pos)} · gate {Math.Min(n.k + 1, G.Length)}/{G.Length}"; return null;
    }
}
