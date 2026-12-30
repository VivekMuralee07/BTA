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
