using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Before the job and during it: the drawing of the place, what is known, how to go in and what to carry.
public partial class Main
{
    JsonElement InfilOf(Def m) { var l = m.steps; if (l == null && m.ways.ValueKind == JsonValueKind.Array) l = m.ways[0].GetProperty("steps").EnumerateArray().ToList(); return l == null ? default : l.FirstOrDefault(s => Str(s, "do") == "infil"); }
    static readonly Color[] ZONE = { new("#3d8f6a"), new("#3f77b5"), new("#c98a2b"), new("#b5443a") };
    // Both storeys side by side, seen from above with the gate at the bottom
    Row Chart(Site s, float tall, List<(string at, Color c, string t)> pins, bool live, int[] remap)
    {
        Color[] ZONE = Main.ZONE; if (remap != null) ZONE = remap.Select(k => Main.ZONE[k]).ToArray();
        return new Row { tall = tall, draw = (b, r, font) =>
        {
            for (int lv = 0; lv < 2; lv++)
            {
                var half = new Rect2(r.Position.X + lv * (r.Size.X / 2 + 3), r.Position.Y, r.Size.X / 2 - 3, r.Size.Y); b.DrawRect(half, new Color(0.1f, 0.14f, 0.17f)); float D = s.name == "port" ? s.D + 13 : s.D, k = MathF.Min((half.Size.X - 12) / (s.W * 2), (half.Size.Y - 28) / (D + 8)); var o = new Vector2(half.Position.X + half.Size.X / 2, half.End.Y - 8 - 6 * k); Vector2 P(float x, float z) => o + new Vector2(x * k, z * k); Rect2 R(float x0, float z0, float x1, float z1) { var a = P(x0, z0); return new(a, P(x1, z1) - a); }
                if (lv == 0) { b.DrawRect(R(-s.W, -s.D, s.W, 0), ZONE[0] with { A = 0.28f }); foreach (var y in s.yards) if (y.zone > 0) b.DrawRect(R(MathF.Max(-s.W, y.x0), MathF.Max(-s.D, y.z0), MathF.Min(s.W, y.x1), MathF.Min(0, y.z1)), ZONE[y.zone] with { A = 0.28f }); b.DrawRect(R(-s.W, -s.D, s.W, 0), new Color(1, 1, 1, 0.5f), false, 1.5f); }
                foreach (var h in s.halls) if (h.lv == lv) { var q = R(h.x0, h.z0, h.x1, h.z1); b.DrawRect(q, ZONE[h.zone] with { A = h.open ? 0.4f : 0.78f }); b.DrawRect(q, new Color(1, 1, 1, 0.55f), false, 1); if (q.Size.X > 34 && q.Size.Y > 11) { int size = q.Size.X > h.name.Length * 6.4f ? 11 : 9; b.DrawString(font, new(q.Position.X + 2, q.Position.Y + q.Size.Y / 2 + 4), h.name, HorizontalAlignment.Center, q.Size.X - 4, size, new Color(1, 1, 1, 0.92f)); } } foreach (var (x0, z0, x1, z1, _) in s.ramps) { var q = R(x0, z0, x1, z1); for (int i = 1; i < 6; i++) if (q.Size.X > q.Size.Y) b.DrawLine(q.Position + new Vector2(q.Size.X * i / 6, 0), q.Position + new Vector2(q.Size.X * i / 6, q.Size.Y), new Color(1, 1, 1, 0.6f), 1); else b.DrawLine(q.Position + new Vector2(0, q.Size.Y * i / 6), q.Position + new Vector2(q.Size.X, q.Size.Y * i / 6), new Color(1, 1, 1, 0.6f), 1); }
                b.DrawString(font, half.Position + new Vector2(8, 16), lv == 0 ? "Ground floor" : "Upper floor", HorizontalAlignment.Left, -1, 13, new Color("#ffd23f"));
                foreach (var (at, c, t) in pins) if (s.pts.TryGetValue(at, out var p) && p.lv == lv) { var q = P(p.x, p.z); b.DrawCircle(q, 6, new Color(0, 0, 0, 0.7f)); b.DrawCircle(q, 4.5f, c); b.DrawString(font, q + new Vector2(8, 4), t, HorizontalAlignment.Left, -1, 11, new Color(1, 1, 1, 0.95f)); }
                if (live && inf != null) { foreach (var e in inf.souls) if (e.target && !e.down && !e.gone && e.w.lv == lv && (Dif.crowd <= 0 || e.seen)) { var l = s.house.Local(e.w.x, e.w.z); b.DrawCircle(P(l.X, l.Y), 5.5f, new Color("#ff4a36")); } if (foot.lv == lv && s.Has(foot.x, foot.z)) { var l = s.house.Local(foot.x, foot.z); var q = P(l.X, l.Y); float a = foot.yaw - s.house.yaw; var d = new Vector2(MathF.Sin(a), MathF.Cos(a)); var n = new Vector2(-d.Y, d.X); b.DrawColoredPolygon(new[] { q + d * 9, q - d * 5 + n * 5, q - d * 5 - n * 5 }, new Color("#ffd23f")); } }
            }
        } };
    }
    static readonly string[] MEANS = { "Everybody", "Staff", "Guards", "Private" }; Row Legend() => new() { tall = 26, draw = (b, r, f) => { float x = r.Position.X + 4; for (int i = 0; i < 4; i++) { b.DrawRect(new(x, r.Position.Y + 4, 14, 12), ZONE[i]); b.DrawString(f, new(x + 20, r.Position.Y + 15), MEANS[i], HorizontalAlignment.Left, -1, 13, new Color(1, 1, 1, 0.85f)); x += 104; } } };
    List<(string, Color, string)> Pins(JsonElement q, string way, bool exits) { var l = new List<(string, Color, string)>(); foreach (var w in Each(q, "ways")) if (Str(w, "id") == way) { int i = 0; foreach (var s in Each(w, "steps")) { i++; if (Str(s, "at") is string a) l.Add((a, new Color("#ffd23f"), i.ToString())); } } if (exits) foreach (var x in Each(q, "exits")) l.Add((Str(x, "at"), new Color("#7fe0a0"), Str(x, "label", "Way out"))); return l; }
    // --- Before
    Page Plan(Def m, JsonElement q, string tab)
    {
        planFor = m.id; var s = sites.Find(Str(q, "site")); var g = Person(m.mark); void Set(string k, string v) { save.plan[$"{m.id}.{k}"] = v; save.Write(); } var p = new Page { title = m.title, sub = $"Mission {m.rank} of {tale.Count}   {s.title}   Level {Dots5(m.level)}   {save.diff}", wide = 940 }; foreach (var (k, t) in new[] { ("map", "The place"), ("target", "The target"), ("ways", "Ways in"), ("gear", "Carry") }) p.tabs.Add((t, () => board.Open(() => Plan(m, q, k)), tab == k)); string way = Plan_(m.id, "way", "");
        if (tab == "map") { p.rows.Add(Chart(s, 330, Pins(q, way, true), false, Remap(q))); p.rows.Add(Legend()); foreach (var t in Each(q, "intel")) p.rows.Add(new Row { text = true, name = "•  " + t.GetString() }); }
        else if (tab == "target") { p.body = m.brief; p.pic = g.pic; foreach (var f in Each(q, "folk")) if (Str(f, "role") == "target") { var t = Person(Str(f, "id")); p.rows.Add(new Row { name = t.name, note = t.role, pic = t.pic, tint = t.tint, right = "Target" }); } foreach (var a in Each(q, "also")) p.rows.Add(new Row { name = Str(a, "text"), right = "Also" }); p.rows.Add(new Row { name = "Pays", right = Save.Rs(Pays(m)) }); int seen = save.flags.Keys.Count(k => k.StartsWith(m.id + ".") && !k.Contains(".tip.")); p.rows.Add(new Row { name = "Different ways you have done it", right = seen.ToString() }); int st = save.stars.GetValueOrDefault(m.id); if (st > 0) p.rows.Add(new Row { name = "Best so far", right = new string('★', st) + new string('☆', 5 - Math.Min(5, st)) }); }
        else if (tab == "ways") { p.rows.Add(new Row { head = true, name = "Where you begin" }); string now = Str(StartOf(q, m.id), "id"); foreach (var o in Each(q, "starts")) { string id = Str(o, "id"); bool open = Open_(o); p.rows.Add(new Row { name = Str(o, "name"), note = open ? Str(o, "note", "") : "Finish this mission once to begin here", on = id == now, off = !open, act = () => Set("start", id) }); } p.rows.Add(new Row { head = true, name = "Opportunities. Choose one, and the game points the way. Or find your own" }); Ways(p, q, m.id, way, v => Set("way", v)); }
        else { p.rows.Add(new Row { head = true, name = "Two things fit in your pockets. Tap to take or leave" }); var have = GearOf(q, m.id); foreach (var (id, name, note) in GEAR) p.rows.Add(new Row { name = name, note = note, on = have.Contains(id), right = have.Contains(id) ? "Taken" : "", act = () => { var l = GearOf(q, m.id); if (!l.Remove(id)) { if (l.Count > 1) l.RemoveAt(0); l.Add(id); } Set("gear1", l.Count > 0 ? l[0] : ""); Set("gear2", l.Count > 1 ? l[1] : ""); } }); }
        p.buttons.Add(("Begin", () => Begin(m), true)); if (offers.Find(o => o.kind == "story" && o.title == m.title) is Offer o2 && Hd(o2.x, o2.z, Ex, Ez) > 15) p.buttons.Add(("Show the way", () => Lead(o2.x, o2.z, m.title), false)); p.back = () => board.Open(() => Missions("story")); return p;
    }
    void Ways(Page p, JsonElement q, string id, string now, Action<string> pick)
    {
        foreach (var w in Each(q, "ways")) { string v = Str(w, "id"); bool known = Known(w); if (known && inf != null && inf.flags.Contains("tip:" + v)) save.flags[$"{id}.tip.{v}"] = "1"; p.rows.Add(new Row { name = known ? Str(w, "name") : "Something you have not heard about yet", note = known ? Str(w, "note") : Str(w, "tease", "Listen to people. They talk"), on = known && v == now, off = !known, act = () => pick(v == now ? "" : v) }); if (known && v == now) { int i = 0; foreach (var s in Each(w, "steps")) { i++; bool done = inf != null && Str(s, "done") is string d && Has_(d); p.rows.Add(new Row { text = true, name = $"      {(done ? "✓" : i + ".")}  {Str(s, "text")}" }); } } }
    }
    // --- During
    Page Inside(string tab)
    {
        var I = inf; var q = I.q; var p = new Page { title = run.d.title, sub = $"{I.site.title}   dressed as {WEARS[I.wear].name}", wide = 940 }; foreach (var (k, t) in new[] { ("map", "The place"), ("ways", "Opportunities"), ("bag", "Pockets") }) p.tabs.Add((t, () => board.Open(() => Inside(k)), tab == k));
        if (tab == "map") { p.rows.Add(Chart(I.site, 330, Pins(q, I.track, I.souls.Where(e => e.target).All(e => e.down)), true, Remap(q))); p.rows.Add(Legend()); }
        else if (tab == "ways") Ways(p, q, run.d.id, I.track, v => I.track = v);
        else { p.rows.Add(new Row { name = "Coins", right = I.coins.ToString() }); foreach (var b in I.bag) p.rows.Add(new Row { name = GEAR.Where(g => g.id == b).Select(g => g.name).FirstOrDefault() ?? char.ToUpper(ItemName(b)[0]) + ItemName(b)[1..] }); foreach (var b in I.burnt) p.rows.Add(new Row { name = int.TryParse(b, out int wn) ? $"They are looking for: {WEARS.GetValueOrDefault(wn)?.name}" : b, off = true }); }
        p.buttons.Add(("Go on", () => board.Shut(), true)); int left = SavesLeft; if (left > 0) p.buttons.Add(($"Save here ({left} left)", () => { if (I.state == 2 || foot.rag != null || I.warner != null) { board.Shut(); hud.Say("Not while they are after you", 3); return; } board.Shut(); Snapshot(); }, false)); p.buttons.Add((run.snap != null ? "Last save" : "Start again", Retry, false)); p.buttons.Add(("Leave", Quit, false)); p.back = () => board.Shut(); return p;
    }
    // --- After
    void WinInfil(Def d, Run r)
    {
        int stars = 1 + r.rate.Count(q => q.ok), pay = (int)MathF.Round(d.pay * Dif.pay * (0.7f + 0.1f * (stars - 1)) / 50) * 50; bool first = !save.stars.ContainsKey(d.id); save.stars[d.id] = Math.Max(stars, save.stars.GetValueOrDefault(d.id)); foreach (var (k, v) in r.picked) save.flags[k] = v; int sum = first ? pay : pay / 3; loot.Pay(sum); string name = stars switch { 5 => "Like a draught of air", 4 => "Clean work", 3 => "Somebody noticed something", 2 => "Untidy", _ => "They heard you in Mysuru" };
        board.Open(() => { var p = new Page { title = "It is done", sub = d.title + "   " + new string('★', stars) + new string('☆', 5 - stars) + "   " + name, wide = 700 }; if (d.close != null && first) p.body = d.close; p.rows.Add(new Row { name = $"{Person(d.mark).name}: {(r.how == "" ? "quietly" : r.how)}", note = "Time " + Clock(r.clock) }); foreach (var (t, ok) in r.rate) p.rows.Add(new Row { name = t, right = ok ? "★" : "☆", off = !ok }); p.rows.Add(new Row { name = first ? "Pay" : "Pay for doing it again", right = Save.Rs(sum), on = true }); var n = NextMission; if (n != null) p.buttons.Add(("Next mission", () => { After(); board.Open(() => Detail(n)); }, true)); p.buttons.Add(("Do it differently", () => { After(); board.Open(() => Detail(d)); }, false)); p.buttons.Add(("Free roam", After, n == null)); return p; });
    }
}
