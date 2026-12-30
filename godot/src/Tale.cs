using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// A check made while building: every mission is played through by a hand that cheats. It finds places nobody can reach,
// steps that never end and mistakes in the rules. It does not say whether a mission is fun or fair.
public partial class Main
{
    void Tale(string only)
    {
        ready = false; const float dt = 1 / 60f; police.onBusted = () => police.Reset(); var all = new List<(string, Def)>(); var pics = new[] { "you" }; if (Arg("diff") is string df) save.diff = df;
        foreach (var m in tale) all.Add((m.id, m)); foreach (var j in jobs) foreach (var d in j) if (d.level is 1 or 3 or 5) all.Add(($"{d.id}{d.level}", d)); var heists = new List<string>(); foreach (var h in Book.GetProperty("heists").EnumerateArray()) heists.Add(Str(h, "id")); int good = 0, bad = 0; void Tick() { if (foot.active) rig.Walk(new(foot.x, foot.y, foot.z), foot.yaw, foot.v, 0, dt); Sim(default, default, dt); guns.Update(dt, 0); loot.Update(dt, Ex, Ez); nav.Update(dt, Ex, Ez, Eyaw, foot.active); foot.hp = MathF.Max(foot.hp, 60); if (!foot.active) car.health = MathF.Max(car.health, 80); StoryStep(dt); if (Still && !board.Busy) return; }
        void Play(string name, Def d, int which, bool stop)
        {
            Begin(d); int steps = -1, budget = 0, tries = 0; var watch = System.Diagnostics.Stopwatch.StartNew(); string trail = ""; while (run != null && !run.over)
            {
                if (run.i != steps) { steps = run.i; budget = 0; trail += (run.q?.act ?? "") + " "; if (stop && steps > 2 && steps % 4 == 1 && tries++ < 3) { Fail("test"); Retry(); steps = run.i; } } if (++budget > 60 * (run.q?.act is "tail" ? 260 : 40)) { GD.Print($"  STUCK {name} step {run.i} {run.q?.act} hint '{hintText}' at {Ex:0},{Ez:0} goal {goal} mode {(foot.active ? "foot" : car.v.k.name)} police {police.level} rag {foot.rag != null} busy {foot.busy != null} swim {foot.swim} hp {foot.hp:0} y {foot.y:0.0} lv {foot.lv} at '{loot.At()?.label}' things {string.Join(";", run.q?.things.Select(t => $"{t.x:0.0},{t.y:0.0},{t.z:0.0} lv{t.lv} {t.gone}") ?? new string[0])} q {run.q?.q.ToString()[..Math.Min(240, run.q.q.ToString().Length)]}"); Fail("stuck"); break; }
                Cheat(which, budget); Tick(); if (run != null && run.over && !board.Busy) break; if (!float.IsFinite(Ex + Ez)) { GD.Print("NaN"); break; }
            }
            bool won = run == null || save.stars.ContainsKey(d.id) && d.prep == null && d.job == null || board_title() != "Mission failed"; if (won) good++; else { bad++; GD.Print($"  FAILED {name} at step {steps}: {why()} | {trail}"); } string end = board_title(); if (won) After(); else Quit(); if (watch.ElapsedMilliseconds > 20000) GD.Print($"  {name} slow: {watch.ElapsedMilliseconds} ms"); GD.Print($"{(won ? "ok  " : "BAD ")} {name} \"{d.title}\" {steps} steps, {run?.clock:0} s, money {save.money}  {end}");
        }
        string board_title() => lastPage; string why() => lastWhy; board.onOpen = p => { lastPage = p.title; lastWhy = p.body; };
        foreach (var (name, d) in all) { if (only != "1" && !name.StartsWith(only)) continue; Play(name, d, 0, false); if (only != "1" || d.ch is 2 or 4) Play(name + " again, second choice, with retries", d, 1, true); }
        foreach (var id in heists) if (only == "1" || only == id) foreach (var way in new[] { "quiet", "loud" }) { save.plan[$"{id}.way"] = way; var h = HeistOf(id); Play($"{id} {way} kit", Read(h.GetProperty("prep").GetProperty(way)), 0, false); if (way == "loud") Play($"{id} extra", Read(h.GetProperty("prep").GetProperty("extra")), 0, false); save.plan[$"{id}.eyes"] = way == "loud" ? "zoya" : "none"; board.quick = true; Heist(id); var hd = run.d; run = null; Play($"{id} {way}", hd, 0, way == "loud"); }
        GD.Print($"tale: {good} finished, {bad} not"); GetTree().Quit();
    }
    string lastPage = "", lastWhy = "";
    // Does what the step asks, without the driving
    void Cheat(int which, int budget)
    {
        if (film != null) { film.t = 1; if (board.choice is var (_, of)) of[Math.Min(which, of.Count - 1)].a(); else Tap(); return; } var n = run.q; if (n == null || budget < 20) return; string mine = Str(n.q, "mine"); void Hop(float x, float z) { if (foot.active) { if (budget % 60 == 21) { foot.x = foot.px = x; foot.z = foot.pz = z; } } else if (budget % 60 == 21) { var r = nav.Road(x, z); if (Hd(r.x, r.z, x, z) > 8) r = (x, z, r.yaw); car.v.x = r.x; car.v.z = r.z; car.v.vx = car.v.vz = 0; car.Use(car.v); } }
        switch (n.act)
        {
            case "go": { string by = Str(n.q, "by"); if (mine != null) { if (foot.active || car.v.tag != mine) { Seat(Tagged(mine)); return; } } else if (by is "drive" && foot.active) { Seat(homeCar); return; } else if (by == "foot" && !foot.active || n.p.room != null && !foot.active && n.r < 9) { car.v.vx = car.v.vz = 0; car.Use(car.v); Door(); return; } var p = n.p; if (Outside(p) && budget < 200) Hop(p.door.x, p.door.z); else { Hop(p.x, p.z); if (foot.active && p.y is float y && budget % 60 == 21) { foot.y = foot.py = y; foot.lv = p.lv; } } break; }
            case "ride": if (Tagged(Str(n.q, "tag")) is Veh b) Seat(b); break;
            case "take": { string k = Each(n.q, "kinds").First().GetString(); if (budget % 200 == 30) { var v = traffic.moving.FirstOrDefault(q => q.k.name == k && q.plan == null && q.tag == null && q.mode != Mode.Hunt) ?? traffic.Stand(k, "#ffffff", Ex + 3, Ez, 0, null); Seat(v); } break; }
            case "board": if (mine != null && (foot.active || car.v.tag != mine)) { Seat(Tagged(mine)); return; } if (foot.active) { Seat(homeCar); return; } if (n.w != null) { if (budget % 60 == 21) { car.v.x = n.w.x + 3; car.v.z = n.w.z; car.v.vx = car.v.vz = 0; car.Use(car.v); } } break;
            case "fight": if (budget > 60 && budget % 20 == 0) foreach (var w in n.foes) if (w.hp > 0) { w.hp -= 45; n.on = true; if (w.hp <= 0) break; } if (budget == 40) { if (!foot.active) { car.v.vx = car.v.vz = 0; Door(); } var w = n.foes[0]; foot.x = foot.px = w.x + 1; foot.z = foot.pz = w.z; foot.y = foot.py = w.y; foot.lv = w.lv; } break;
            case "range": if (budget % 30 == 0) guns.Clear(); break;
            case "pick": if (!foot.active) { car.v.vx = car.v.vz = 0; car.Use(car.v); Door(); return; } if (foot.busy == null && budget % 30 == 0) { int i = n.things.FindIndex(t => !t.gone); if (i < 0) return; var p = n.spots[i]; if (Outside(p) && p.room is { ready: false }) { foot.x = foot.px = p.door.x; foot.z = foot.pz = p.door.z; return; } var t = n.things[i]; foot.x = foot.px = t.x; foot.z = foot.pz = t.z; foot.y = foot.py = t.y; foot.lv = t.lv; if (budget % 60 == 0) loot.Use(); } break;
            case "crack": { var p = n.p; if (!foot.active) { Door(); return; } if (loot.dial == null && budget % 60 == 0) { if (p.room is { ready: false }) { foot.x = p.door.x; foot.z = p.door.z; return; } foot.x = foot.px = p.x; foot.z = foot.pz = p.z; foot.y = foot.py = p.y ?? foot.y; foot.lv = p.lv; loot.Use(); } if (loot.dial is Dial l && l.goal >= 0 && l.pause <= 0 && MathF.Abs(U.Wrap(l.a - l.goal)) < 0.12f) loot.Use(); break; }
            case "lose": if (budget > 60) police.Reset(); break;
            case "race": if (counting <= 0 && !foot.active) { n.beat = 0; if (budget % 20 == 0 && n.k < n.gates.Length) { car.v.x = n.gates[n.k].x; car.v.z = n.gates[n.k].z; car.Use(car.v); } } break;
            case "tail": case "chase": if (foot.active) { Seat(mine != null ? Tagged(mine) ?? homeCar : homeCar); return; } if (n.v != null) { n.gone = 0; n.heat = 0; n.dm = 999; if (budget % 30 == 0) { car.v.x = n.v.x - MathF.Sin(n.v.yaw) * 40; car.v.z = n.v.z - MathF.Cos(n.v.yaw) * 40; car.v.vx = car.v.vz = 0; car.Use(car.v); } if (n.act == "chase" && budget > 900) n.v.dmg = 200; if (n.act == "tail" && budget % 1200 == 1199) GD.Print($"    {budget / 60} s: at {n.v.x:0},{n.v.z:0} for gate {n.k} {n.gates[n.k].x:0},{n.gates[n.k].z:0} v {n.v.v:0.0} {n.v.why} {n.v.mode}"); } break;
            case "wreck": if (budget % 60 == 0) { var c = n.cars.Find(q => q.dmg < n.need); if (c != null) c.dmg = 99; } break;
            case "bank":
            {
                var b2 = rooms.bank; foreach (var w in b2.folk) if (w.foe) w.over = true; if (!foot.active) { Door(); return; } if (!b2.ready) { foot.x = n.p.x; foot.z = n.p.z; return; } if (budget % 40 == 0 && foot.busy == null && loot.dial == null) { string k = loot.stage == "open" ? "cash" : loot.stage == "calm" ? loot.hush ? "vault" : "rob" : loot.key ? "vault" : "key"; var s = b2.spots.Find(q => q.kind == k && !loot.taken.Contains(q)); (float x, float z) a = k == "cash" && loot.cashLabel == null ? n.things.Count > 0 ? (n.things[0].x, n.things[0].z) : (Ex, Ez) : (s.x, s.z); foot.x = foot.px = a.x; foot.z = foot.pz = a.z; foot.y = foot.py = b2.y; foot.lv = 0; if (budget % 80 == 0) loot.Use(); } if (loot.dial is Dial l && l.goal >= 0 && l.pause <= 0 && MathF.Abs(U.Wrap(l.a - l.goal)) < 0.12f) loot.Use(); break;
            }
        }
    }
}

// Pictures of the story's screens and moments: --look name
public partial class Main
{
    void Pose(string what)
    {
        var f = what.Split(':'); string a = f.Length > 1 ? f[1] : ""; if (f[0] == "page") { save.stars["c1m1"] = 3; save.stars["c1m2"] = 2; save.money = 48250; offersFor = null; board.Open(() => a switch { "shop" => ShopPage(), "h1" => HeistPage("h1"), "detail" => Detail(NextMission), "job" => JobPage("race", 0), _ => Missions(a) }); return; }
        if (f[0] == "map") { hud.onMap(); nav.Set(850, -2224, "The hilltop"); for (int i = 0; i < 3; i++) nav.Update(1, Ex, Ez, 0, false); return; }
        if (f[0] == "gun") { if (!foot.active) Door(); guns.Give(a, 90); return; }
        // Stand somewhere in a named room; "dial" opens the safe game there
        if (f[0] is "room" or "dial") { if (!foot.active) Door(); var r = rooms.Find(a); rooms.Force(r); var q = r.World(float.Parse(f[2]), float.Parse(f[3])); foot.x = foot.px = q.X; foot.z = foot.pz = q.Y; foot.y = foot.py = r.y; rig.yaw = r.yaw + MathF.PI + (f.Length > 4 ? float.Parse(f[4]) : 0); for (int i = 0; i < 40; i++) { Sim(default, default, 1 / 60f); loot.Update(1 / 60f, Ex, Ez); } if (f[0] == "dial") loot.Crack(foot.x, foot.z, 3, () => { }); rig.snap = true; return; }
        // Everybody in a row, looking at the camera; "cars" puts one of each vehicle there
        if (f[0] == "cast") { if (!foot.active) Door(); foot.x = foot.px = 0; foot.z = foot.pz = 60; int from = a == "" ? 0 : int.Parse(a); walkers.list.Clear(); for (int i = 0; i < 9 && from + i < 27; i++) { var w = walkers.Add(from + i, (i - 4) * 0.85f, 30, 0, Colors.White, Walkers.M.Act); w.actor = true; w.clip = f.Length > 2 ? f[2] : "idle"; } Sim(default, default, 1 / 60f); return; }
        if (f[0] == "cars") { int n = 0; foreach (var k in new[] { "car", "sedan", "suv", "police", "auto" }) { var v = traffic.Stand(k, Fleet.PAINTS[k][(n * 5 + 1) % Fleet.PAINTS[k].Length], (n - 2) * 3.1f, 30, a == "" ? 0.5f : float.Parse(a), "look"); v.mode = n < 3 ? Mode.Hunt : Mode.Rest; n++; } for (int i = 0; i < 2; i++) fleet.Begin(); return; }
        // Two armed people a few metres off, seen from the side: how guns are held and fired
        if (f[0] == "duo") { if (!foot.active) Door(); guns.Give(a, 90); foot.x = foot.px = 3; foot.z = foot.pz = 30; for (int i = 0; i < 2; i++) { var w = walkers.Add(i == 0 ? 3 : 5, 1 + i * 2, 36 + i, MathF.PI, Colors.White, Walkers.M.Stand); w.foe = true; w.gun = i == 0 ? "pistol" : "rifle"; w.hp = 900; w.actor = true; walkers.Fight(w); } for (int i = 0; i < 90; i++) { rig.yaw = 0; guns.fire = i > 40; Sim(default, default, 1 / 60f); guns.Update(1 / 60f, 0); foot.hp = 100; } rig.snap = true; return; }
        // mission:step — jump into a mission just before a step and let it run
        if (f[0] == "tale") { var d = tale.FirstOrDefault(m => m.id == a) ?? jobs.FirstOrDefault(j => j[0].id == a)?[0]; board.quick = true; if (d == null) { Heist(a); d = run?.d; } else Begin(d); int to = int.Parse(f[2]), b = 0, last = -1; for (int i = 0; i < 60 * 400 && run != null && run.i < to; i++) { if (run.i != last) { last = run.i; b = 0; } Cheat(0, ++b); Sim(default, default, 1 / 60f); guns.Update(1 / 60f, 0); loot.Update(1 / 60f, Ex, Ez); foot.hp = 100; StoryStep(1 / 60f); } for (int i = 0; i < 20; i++) { Sim(default, default, 1 / 60f); StoryStep(1 / 60f); } if (f.Length > 3) for (int i = 20; i < int.Parse(f[3]); i++) { Cheat(0, i); Sim(default, default, 1 / 60f); guns.Update(1 / 60f, 0); loot.Update(1 / 60f, Ex, Ez); StoryStep(1 / 60f); foot.hp = 100; } rig.snap = true; board.quick = false; }
    }
}

// How hard are the gunfights? A plain player: walks at them, shoots what it is offered, never takes cover.
public partial class Main
{
    void Duel(string only)
    {
        ready = false; const float dt = 1 / 60f; police.onBusted = () => police.Reset(); foreach (var diff in DIFFS) foreach (var m in tale.Concat(jobs.Where(j => j[0].id is "bounty" or "crates").SelectMany(j => new[] { j[0], j[4] }))) if ((only == "1" || m.id.StartsWith(only)) && Steps(m).Any(s => Str(s, "do") == "fight" && Each(s, "foes").Any(f => Str(f, "gun") != null)))
        {
            save = guns_reset(diff.name); Begin(m); int last = -1, b = 0; float took = 0, lowest = 100, t = 0, lost = 0; int deaths = 0, shots = guns.shotN, hits = guns.hitN; string log = ""; float side = 1, turn = 0; var double_ = new Walkers.Person(); var was = Vector2.Zero;
            while (run != null && !run.over)
            {
                if (run.i != last) { last = run.i; b = 0; t = 0; } b++; bool armed = run.q?.act == "fight" && Each(run.q.q, "foes").Any(f => Str(f, "gun") != null); if (!armed) { Cheat(0, b); Sim(default, default, dt); foot.hp = MathF.Max(foot.hp, 100); } else
                {
                    if (b == 1) { foot.hp = 100; lost = 0; if (!foot.active) { car.v.vx = car.v.vz = 0; car.Use(car.v); Door(); } if (guns.Held == null) guns.Hold(save.clip.Keys.LastOrDefault() ?? ""); if (guns.Held == null) guns.Give("pistol", 60); } if (guns.Ammo < 5) save.ammo[save.held] = 60; t += dt; float hp = foot.hp; var foe = run.q.foes.Where(w => !w.beaten).OrderBy(w => (w.sees ? 0 : 50) + Hd(w.x, w.z, foot.x, foot.z) + MathF.Abs(w.y - foot.y) * 5).FirstOrDefault(); (float x, float y, bool run) go = default;
                    if (foe != null) { float tx = foe.x, tz = foe.z; if (run.q.p.room != null && Outside(run.q.p)) { tx = run.q.p.door.x; tz = run.q.p.door.z; if (Hd(tx, tz, foot.x, foot.z) < 1.2f || b % 900 < 20) { foot.x = foot.px = run.q.p.x; foot.z = foot.pz = run.q.p.z; foot.y = foot.py = run.q.p.y ?? foot.y; foot.lv = run.q.p.lv; } } float d = Hd(tx, tz, foot.x, foot.z); double_.x = foot.x; double_.z = foot.z; double_.lv = foot.lv; if (b % 8 == 0) double_.step = rooms.Way(double_, tx, tz, foe.lv); if (guns.target == null && !foe.sees && double_.step is Vector2 wp) { tx = wp.X; tz = wp.Y; } rig.yaw = MathF.Atan2(tx - foot.x, tz - foot.z); if (guns.target == null || d > 22) go = (turn > 0 ? side : 0, -1, d > 25); if (b % 60 == 0) { if (was.DistanceTo(new(foot.x, foot.z)) < 0.6f && go.y != 0) { turn = 1.2f; side = -side; } was = new(foot.x, foot.z); } turn -= dt; if (t > 100) { foot.x = foot.px = foe.x + 2; foot.z = foot.pz = foe.z; foot.y = foot.py = foe.y; foot.lv = foe.lv; t = 60; } }
                    Sim(default, go, dt); if (foot.hp < hp) lost += hp - foot.hp; if (foot.hp <= 0) { deaths++; foot.hp = 100; if (deaths > 12) break; }
                }
                if (armed && Arg("say") != null && b % 240 == 1) GD.Print($"   {t:0}s me {foot.x:0.0},{foot.z:0.0},{foot.y:0.0} lv{foot.lv} hp {foot.hp:0} rag {foot.rag != null} target {guns.target != null} clip {guns.Clip} | " + string.Join("; ", run.q.foes.Select(w => $"{w.x:0.0},{w.z:0.0},{w.y:0.0} lv{w.lv} {w.mode} hp{w.hp:0} {w.gun} sees {w.sees} rag {w.rag != null} {w.clip}"))); guns.fire = armed && guns.target != null && b % 20 < 14; guns.Update(dt, 0); loot.Update(dt, Ex, Ez); int i0 = run.i; if (armed) { took = t; lowest = MathF.Min(lowest, foot.hp); } StoryStep(dt); if (armed && (run == null || run.i != i0)) { log += $" step {i0}: {took:0} s, lost {lost:0} hp;"; } if (b > 60 * 240) { log += " STUCK"; break; }
            }
            GD.Print($"{diff.name} {m.id}{(m.job != null ? m.level : "")}:{log} deaths {deaths}, hit {(guns.hitN - hits) * 100f / MathF.Max(1, guns.shotN - shots):0}% of {guns.shotN - shots}"); if (run != null) { if (run.over) After(); else Quit(); }
        }
        GetTree().Quit(); Save guns_reset(string d) { save.clip.Clear(); save.ammo.Clear(); save.held = ""; save.armour = 0; save.diff = d; return save; }
    }
}
public partial class Main { void MazeMap(string a) { var q = a.Split(','); var r = rooms.Find(q[0], q.Length > 1 ? float.Parse(q[1]) : 0, q.Length > 2 ? float.Parse(q[2]) : 0); rooms.Force(r); foreach (int lv in r.up > 0 ? new[] { 0, 1 } : new[] { 0 }) GD.Print($"{r.name} lv {lv}\n" + new Maze(land, r).Show(lv)); GetTree().Quit(); } }
public partial class Main { void Where_(string a) { var q = a.Split(',').Select(float.Parse).ToArray(); var w = new Walkers.Person { x = q[0], z = q[1], who = 3 }; var r = rooms.Find("office", -28, -214); rooms.Force(r); for (int i = 0; i < 12; i++) { var m = rooms.Way(w, q[2], q[3], 0); var l = r.Local(w.x, w.z); GD.Print($"at {w.x:0.00},{w.z:0.00} local {l.X:0.0},{l.Y:0.0} in {r.Has(w.x, w.z, 0)} gate {w.gate:0.0} step {m} door {r.dx} goal in {r.Has(q[2], q[3], 0)} trail {w.trail?.Count}"); if (m is Vector2 g) { w.x = g.X; w.z = g.Y; } w.gate -= 0.5f; } GetTree().Quit(); } }
// Walk somebody from the door to every usable spot of every kind of room, and say where they stick
public partial class Main { void ReachAll() { var seen = new HashSet<string>(); int ok = 0, bad = 0; walkers.list.Clear(); foreach (var r in rooms.all.ToList()) { if (r.open || !seen.Add(r.name)) continue; rooms.Force(r); var spots = r.spots.ToList(); foreach (var s in spots) { var a = r.World(r.dx, 1.8f); var w = walkers.Add(3, a.X, a.Y, 0, Colors.White, Walkers.M.Act); w.y = r.y; float t = 0, best = 99, bx = 0, bz = 0; int bl = 0; for (; t < 45; t += 1 / 30f) { land.walls.Floor = w.lv; w.gate -= 1 / 30f; w.actor = true; rooms.Update(1 / 30f, w.x, w.z, foot, walkers.list); walkers.Seek(w, s.x, s.z, s.lv, 3.4f, 1 / 30f); w.y = land.Foot(w.x, w.z); w.lv = rooms.Level(w.x, w.z, w.y); float d = Hd(w.x, w.z, s.x, s.z) + (w.lv != s.lv ? 50 : 0); if (d < best) { best = d; } bx = w.x; bz = w.z; bl = w.lv; if (Arg("say") != null && r.name == "mall" && t > 40 && t < 40.4f) GD.Print($"reach . {r.Local(w.x, w.z)} step {(w.step is Vector2 z ? r.Local(z.X, z.Y).ToString() : "")} yaw {w.yaw:0.00} head {w.head:0.00} want {MathF.Atan2((w.step?.X ?? 0) - w.x, (w.step?.Y ?? 0) - w.z):0.00} v {w.vf:0.00} hits {string.Join(";", land.walls.Circle(w.x, w.z, 0.25f, 0.4f))}"); if (d < 0.9f) break; } if (best < 1.3f) ok++; else { bad++; var l = r.Local(bx, bz); var g = r.Local(s.x, s.z); GD.Print($"reach {r.name} {s.kind} at {g.X:0.0},{g.Y:0.0} lv{s.lv}: stuck {best:0.0} m off at {l.X:0.0},{l.Y:0.0} lv{bl} jam {w.jam:0.0} step turn {land.walls.Clear(w.x, w.z, w.step?.X ?? w.x, w.step?.Y ?? w.z, 0.4f):0.00} hits {string.Join(";", land.walls.Circle(w.step?.X ?? w.x, w.step?.Y ?? w.z, 0.26f, 0.4f).Select(h => h.depth))} {(w.step is Vector2 q ? r.Local(q.X, q.Y).ToString() : "")}"); } walkers.list.Remove(w); } } GD.Print($"reach: {ok} spots reached, {bad} not, {seen.Count} kinds of room"); GetTree().Quit(); } }
