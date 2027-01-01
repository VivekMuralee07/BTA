using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Guards as a team: they search in pairs, room by room, look into wardrobes, call each other over the radio and miss whoever does not answer.
// And what a player can come back for: points and challenges.
public partial class Main
{
    void Pair() { var l = inf.souls.Where(e => e.role == "guard").ToList(); for (int i = 0; i + 1 < l.Count; i += 2) { l[i].led = false; l[i + 1].led = true; l[i].pal = l[i + 1]; l[i + 1].pal = l[i]; } }
    // Where you could have gone from there: rooms near by, nearest first, and the cupboards on the way
    void Places_((float x, float z, int lv) at, bool chase)
    {
        var I = inf; var s = I.site; I.looked.Clear(); var l = new List<(float x, float z, int lv, int hide, float d)>();
        foreach (var k in s.pts.Keys) { if (k is "gate" or "car") continue; var p = s.Point(k); if (Hd(p.x, p.z, at.x, at.z) > 34 || l.Any(q => q.lv == p.lv && Hd(q.x, q.z, p.x, p.z) < 5)) continue; float d = s.roads.Far(at.x, at.z, at.lv, p.x, p.z, p.lv); if (d is >= 0 and < 42) l.Add((p.x, p.z, p.lv, -1, d)); }
        int cupboards = Dif.crowd > 0 ? 3 : Dif.crowd == 0 && chase ? 1 : 0; foreach (var (h, i) in s.hides.Select((h, i) => (h, i)).OrderBy(q => Hd(q.h.x, q.h.z, at.x, at.z) + (q.h.lv != at.lv ? 30 : 0)).Take(cupboards)) { float d = s.roads.Far(at.x, at.z, at.lv, h.x, h.z, h.lv); if (d is >= 0 and < 16) l.Add((h.x, h.z, h.lv, i, d + 4)); }
        I.places = l.OrderBy(q => q.d).Take(14).Select(q => (q.x, q.z, q.lv, q.hide)).ToList();
    }
    // The next place nobody has looked at. The second of a pair stays a few steps behind the first
    bool Next_(Soul e)
    {
        var I = inf; if (e.led && e.pal is { down: false, gone: false, st: St.Search, go: var (px, pz, pl, _) } f) { float a = MathF.Atan2(f.w.x - px, f.w.z - pz); float x = px + MathF.Sin(a) * 2.2f, z = pz + MathF.Cos(a) * 2.2f; if (!I.site.roads.Open(x, z, pl)) (x, z) = (px, pz); e.spot = -1; e.go = (x, z, pl, 3); return true; }
        int best = -1; float far = 1e9f; for (int i = 0; i < I.places.Count; i++) { if (I.looked.Contains(i)) continue; var p = I.places[i]; float d = i * 2.5f + Hd(p.x, p.z, e.w.x, e.w.z) + (p.lv != e.w.lv ? 16 : 0); if (d < far) { far = d; best = i; } } if (best < 0) return false; I.looked.Add(best); e.spot = best; var q = I.places[best]; e.go = (q.x, q.z, q.lv, 3); return true;
    }
    // Standing there: a look all round, and into the cupboard if there is one
    void Peer(Soul e, float dt)
    {
        var I = inf; float t0 = e.t; Glance(e, dt, 1.8f); if (e.spot >= 0 && e.spot < I.places.Count && I.places[e.spot].hide is >= 0 and var h) { e.w.clip = Clip(e.w, "look"); if (e.go is var (x, z, l, s)) { s -= dt; e.go = (x, z, l, s); if (s <= 1.2f && s + dt > 1.2f) { audio.At("door", x, e.w.y, z, 0.7f); if (I.hidden && Hd(I.hideAt.x, I.hideAt.z, x, z) < 1.6f && foot.lv == l) { I.hidden = false; foot.unseen = false; e.seen = true; hud.Say("They have opened it. Run", 3); Hunt(e, 2); return; } } if (s <= 0) e.go = null; } return; }
        if (e.go is var (gx, gz, gl, gs)) { gs -= dt; e.go = gs <= 0 ? null : (gx, gz, gl, gs); }
    }
    void Teams(float dt)
    {
        var I = inf; foreach (var e in I.souls) if (e.down) e.down_ += dt; I.tellT -= dt; if (I.blind) return;
        if (I.hidden && I.state == 1 && I.tellT <= 0) foreach (var e in I.souls) if (!e.down && e.st == St.Search && e.spot >= 0 && e.spot < I.places.Count && I.places[e.spot] is { hide: >= 0 } p && Hd(p.x, p.z, I.hideAt.x, I.hideAt.z) < 1.6f && Hd(e.w.x, e.w.z, p.x, p.z) < 9) { I.tellT = 12; hud.Say("They are looking into the cupboards. Get out while you can", 4); break; }
        // Every so often they call each other. Whoever does not answer is looked for
        if (Dif.crowd < 0 || I.state > 0 || (I.radio -= dt) > 0) return; I.radio = Dif.crowd > 0 ? 24 : 40; var m = I.souls.Find(e => e.role == "guard" && e.down && !e.found && !e.missed && e.down_ > (Dif.crowd > 0 ? 25 : 50)); if (m == null) return; m.missed = true; var at = m.stand is var (x, z, l, _) ? (x, z, l) : (m.w.sx, m.w.sz, m.w.lv); if (m.tour.Count > 0) { var p = I.site.Point(m.tour[m.at % m.tour.Count].at); at = (p.x, p.z, p.lv); }
        var g = I.souls.Where(e => e.role == "guard" && !e.down && !e.gone && e.st == St.Routine).OrderBy(e => Hd(e.w.x, e.w.z, at.Item1, at.Item2) + (e.w.lv != at.Item3 ? 20 : 0)).Take(2).ToList(); if (g.Count == 0) return; Bark(g[0], 7); int i = 0; foreach (var e in g) Send(e, at.Item1 + i++ * 1.2f, at.Item2, at.Item3, 9); hud.Say("A guard does not answer the radio. Two others are going to look", 5);
        Places_((at.Item1, at.Item2, at.Item3), false); I.state = 1; I.search = 45;
    }
    // --- The pen and the phone
    void Prick(Soul e) { var I = inf; if (e.down || !I.bag.Remove("pen")) return; foot.yaw = MathF.Atan2(e.w.x - foot.x, e.w.z - foot.z); foot.fistsDown(); foot.Start("gut"); audio.Play("latch", 0.4f, 1.5f); Buzz(25); e.poison = 30; hud.Say("They felt nothing. Walk away. Half a minute", 5); }
    void Message()
    {
        var I = inf; if (!I.bag.Remove("phone")) return; board.Shut(); var e = I.souls.Find(o => o.target && !o.down && !o.gone); if (e == null || e.st is not (St.Routine or St.Look)) { I.bag.Add("phone"); hud.Say("Not now. They are not reading messages", 3); return; } audio.Play("bell", 0.5f, 1.3f); int k = e.tour.FindIndex(t => t.alone);
        if (k >= 0) { e.st = St.Routine; e.go = null; e.at = k; e.wait = 75; hud.Say($"“We must talk. Alone.” {e.name} is on the way to a quiet place", 5); } else { var p = I.site.Point(Str(I.q, "safe", e.tour[0].at)); e.st = St.Look; e.alone = true; e.go = (p.x, p.z, p.lv, 60); hud.Say($"“We must talk. Alone.” {e.name} is on the way", 5); }
    }
    // --- Points and challenges
    static readonly string[] P2 = { "gear1", "gear2" }, P3 = { "gear1", "gear2", "gear3" }; string[] Pockets => Feats() >= 20 ? P3 : P2;
    int Feats() => save.flags.Keys.Count(k => k.Contains(".ch.")); int Points(string id) => int.TryParse(save.flags.GetValueOrDefault($"{id}.ch_score", "0"), out int n) ? n : 0;
    List<(string key, string name, string note)> Challenges(Def d, JsonElement q)
    {
        var l = new List<(string, string, string)> { ("ghost", "Never there", "Nobody sees you, and nobody is found"), ("hands", "Hands off", "Nobody but the target is touched"), ("suit", "My own clothes", "Your own suit, all the way"), ("luck", "Bad luck", "It looks like an accident"), ("fast", "Quick work", $"Out again within {Clock(d.par)}"), ("hard", "The hard way", "Finish it on Hard"), ("pen", "The last signature", "With the poison pen") };
        foreach (var w in Each(q, "ways")) l.Add(("w_" + Str(w, "id"), Known(w) ? Str(w, "name") : "Something you have not heard about yet", Known(w) ? "Finish with this opportunity" : Str(w, "tease", "Listen to people. They talk"))); return l;
    }
    bool Did(string key, Def d, Run r) => key switch { "ghost" => r.seen == 0 && r.found == 0, "hands" => r.felled == 0, "suit" => r.suit, "luck" => r.calm, "fast" => r.clock <= d.par, "hard" => r.diff == "Hard", "pen" => r.how == "a poison pen", _ => key.StartsWith("w_") && r.used.Contains(key[2..]) };
    int Score(Def d, Run r) { float n = 2000 * d.level + 1000 * r.rate.Count(q => q.ok) + 3000 * U.Clamp(1.6f - r.clock / d.par, 0, 1) - 400 * r.gone - 150 * r.felled + (r.calm ? 800 : 0); return Math.Max(500, (int)(n * (r.diff == "Hard" ? 1.5f : r.diff == "Easy" ? 0.7f : 1) / 10) * 10); }
    // What was new this time
    void Marks_(Def d, Run r, Page p)
    {
        int n = Score(d, r), was = Points(d.id); p.rows.Add(new Row { name = "Points", note = was == 0 ? "" : n > was ? $"Your best so far. It was {was:N0}" : $"Your best is {was:N0}", right = n.ToString("N0"), on = n > was }); if (n > was) save.flags[$"{d.id}.ch_score"] = n.ToString(); int before = Feats(), sum = 0;
        foreach (var (k, name, note) in Challenges(d, InfilOf(d))) { string f = $"{d.id}.ch.{k}"; if (save.flags.ContainsKey(f) || !Did(k, d, r)) continue; save.flags[f] = "1"; sum += 250 * d.level; p.rows.Add(new Row { name = "New: " + name, note = note, right = "+" + Save.Rs(250 * d.level), on = true }); }
        if (sum > 0) loot.Pay(sum); save.Write(); if (before < 20 && Feats() >= 20) p.rows.Add(new Row { name = "A third pocket", note = "Twenty challenges done. You can carry three things now", on = true });
    }
    void Feats_(Page p, Def d, JsonElement q)
    {
        var l = Challenges(d, q); int done = l.Count(c => save.flags.ContainsKey($"{d.id}.ch.{c.key}")); p.rows.Add(new Row { head = true, name = $"{done} of {l.Count} here, {Feats()} in all. Each pays once" + (Feats() < 20 ? ". Twenty open a third pocket" : "") }); if (Points(d.id) > 0) p.rows.Add(new Row { name = "Most points", right = Points(d.id).ToString("N0") }); foreach (var (k, name, note) in l) { bool ok = save.flags.ContainsKey($"{d.id}.ch.{k}"); p.rows.Add(new Row { name = name, note = note, right = ok ? "✓" : Save.Rs(250 * d.level), on = ok }); }
    }
}
