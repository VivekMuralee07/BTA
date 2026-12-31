using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Getting into a great place, to somebody who is well looked after, and out again. Everybody there has a day of their own; clothes decide where you may
// be; what the guards see, they remember. There are many ways to do it, and none of them is told to you twice.
public partial class Main
{
    public sealed record Wear(string name, int pass); const int PUB = 1, STAFF = 2, GUARD = 4, PRIV = 8;
    static readonly Dictionary<int, Wear> WEARS = new() { [0] = new("your suit", PUB), [13] = new("police officer", PUB | STAFF | GUARD), [14] = new("police officer", PUB | STAFF | GUARD), [21] = new("builder", PUB | STAFF), [22] = new("watchman", PUB | STAFF | GUARD), [27] = new("soldier", PUB | STAFF | GUARD), [28] = new("officer", 15), [29] = new("bodyguard", 15), [30] = new("waiter", PUB | STAFF), [31] = new("scientist", PUB | STAFF), [33] = new("cook", PUB | STAFF), [34] = new("ship’s captain", 15), [35] = new("gardener", PUB | STAFF), [12] = new("", 0) };
    public sealed class Stop { public string at, clip = "idle", if_, die, go, set, need, text; public float s = 20; public bool alone; public JsonElement? line; }
    public sealed class Soul
    {
        public Walkers.Person w; public string id, name, key, gun, role, voice, item; public int k, n, wear; public bool sharp, down, dead, target, found, stowed, told, seen, gone; public List<Stop> tour = new(); public int at; public float wait, sus, t, turn, mind; public Soul boss; public (float x, float z, int lv, float s)? go; public (float x, float z, int lv, float yaw)? stand;
        public St st; public Thing over, wearIt, move; public float home; public bool alone; public Stop now; public float grace; public int warned; public float busy, sight; public bool sick; public float seenT;
    }
    public enum St { Routine, Look, Warn, Hunt, Search, Safe, Leave, Fear }
    sealed class Act { public JsonElement q; public string id; public Thing t; public bool done; }
    // What a save remembers
    sealed class Snap { public float x, z, y, yaw, clock, low; public int wear, coins, alarms, seenN, foundN, dead; public List<string> bag, flags, open, burnt, done; public List<(float x, float z, float y, int lv, float yaw, bool down, bool dead, bool found, bool stowed, bool gone, int at, float wait, bool sick, string key, string item)> souls = new(); public bool cams, over; public string track; public int spook; public Dictionary<string, int> clips, ammo; public string held; }
    sealed class Infil
    {
        public JsonElement q; public Site site; public bool ready, blind; public readonly List<Soul> souls = new(); public readonly List<Act> acts = new(); public readonly HashSet<string> bag = new(), flags = new(), burnt = new(), heard = new(); public int coins, tick, alarms, seenN, foundN, dead, spook, saves; public int wear; public float crime, lost, search, noise, sus, coolT, bark; public string why = ""; public (float x, float z, int lv) last; public int state; /* 0 calm 1 search 2 hunt */ public Soul drag; public bool hidden; public (float x, float z) hideAt; public Thing hide, coin; public string track = ""; public Veh car; public bool out_; public Soul warner; public float fade = 1; public int shots; public (float x, float z, int lv, float t)? ping; public float leave = -1; public string how = ""; public readonly List<(string who, float t)> quiet = new(); public Soul eye; public bool trespass; public string zone = ""; public int zoneN; public float accident, lens; public bool fast;
    }
    Infil inf; static readonly string[] SHOUT = { "guardA", "guardB", "guardC" };
    // --- Beginning
    void InfilStart(Now n)
    {
        var q = n.q; var s = sites.Find(Str(q, "site")); inf = new Infil { q = q, site = s, coins = 0, saves = run.saves }; n.said = false; string id = run.d.id; var st = StartOf(q, id); var g = s.Point("gate"); Put(g.x - s.house.s * -6, g.z - s.house.c * -6, s.house.yaw + MathF.PI, s.y); hud.fade = 1; hud.over = s.title; inf.track = Plan_(id, "way", ""); foreach (var k in GearOf(q, id)) switch (k) { case "coins": inf.coins = 6; break; default: inf.bag.Add(k); break; }
        inf.coins += 2; sites.Close(s.Mid.X, s.Mid.Y); s.remap = Remap(q); if (I0(inf.wear = foot.who = (int)Num(st, "as", 0))) inf.flags.Add("as:" + inf.wear); if (inf.bag.Contains("pistol")) { guns.allow = new() { "pistol" }; if (!guns.Has("pistol")) guns.Give("pistol", 24); else save.ammo["pistol"] = Math.Max(save.ammo.GetValueOrDefault("pistol"), 24); } else guns.allow = new(); guns.Hold(""); guns.hush = inf.bag.Contains("pistol"); inf.wear = foot.who = (int)Num(st, "as", 0); police.idle = true;
    }
    static bool I0(int k) => k > 0; static int[] Remap(JsonElement q) { if (!Get(q, "zones", out var z)) return null; var o = new[] { 0, 1, 2, 3 }; foreach (var p in z.EnumerateObject()) o[Array.IndexOf(Site.ZONES, p.Name)] = Array.IndexOf(Site.ZONES, p.Value.GetString()); return o; }
    JsonElement StartOf(JsonElement q, string id) { string v = Plan_(id, "start", ""); var l = Each(q, "starts").ToList(); foreach (var s in l) if (Str(s, "id") == v && Open_(s)) return s; return l[0]; }
    bool Open_(JsonElement s) => !Get(s, "after", out var a) || save.stars.ContainsKey(run?.d.id ?? planFor) ; string planFor = "";
    static readonly (string id, string name, string note)[] GEAR = { ("coins", "A handful of coins", "Throw one, and somebody goes to look"), ("pick", "Lock picks", "Opens any lock. It takes a while, and it looks bad"), ("drops", "Sleeping drops", "For a glass or a pot that nobody is watching"), ("pistol", "Silenced pistol", "Quiet, not silent. They will find it at a gate"), ("cutter", "Wire cutter", "For cameras and cables"), ("pass", "A forged pass", "The first guard who stops you lets you go") };
    List<string> GearOf(JsonElement q, string id) { var o = new List<string>(); foreach (var k in new[] { "gear1", "gear2" }) { string v = Plan_(id, k, k == "gear1" ? "coins" : "pick"); if (v != "" && !o.Contains(v)) o.Add(v); } return o; }
    // The people, the doors and the things, once the place is really there
    void Populate(Now n)
    {
        var I = inf; var q = I.q; var s = I.site; s.Reset(); walkers.list.RemoveAll(w => { bool go = !w.actor && !w.foe && s.Has(w.x, w.z); if (go) { w.rag?.End(); w.rag = null; w.DropBody(); } return go; }); var st = StartOf(q, run.d.id); var p = s.Point(Str(st, "at")); Put(p.x, p.z, p.yaw, p.y); if (p.lv == 0 && s.ZoneAt(p.x, p.z, 0).Item1 >= 0 && !s.halls.Any(h => h.lv == 0 && InHall(h, s.house.Local(p.x, p.z)))) { var mid = s.Mid; foot.yaw = rig.yaw = MathF.Atan2(mid.X - p.x, mid.Y - p.z); } foot.lv = p.lv; foot.who = I.wear; HomeCarAt(s);
        int hard = Dif.crowd; foreach (var f in Each(q, "folk")) { int many = (int)Num(f, "n", 1) + (hard > 0 ? (int)Num(f, "more") : 0); if (Num(f, "hard") > 0 && hard <= 0) continue; if (Num(f, "easy") > 0 && hard < 0) continue; for (int i = 0; i < many; i++) Born(f, i, many); }
        foreach (var b in I.souls) if (b.boss == null && b.role == "body") b.boss = I.souls.Find(o => o.target);
        foreach (var a in Each(q, "acts")) { var act = new Act { q = a, id = Str(a, "id") }; var at = s.Point(Str(a, "at")); act.t = new Thing { x = at.x, z = at.z, y = at.y, lv = at.lv, r = Num(a, "r", 1.9f), time = Num(a, "time", 1.6f) }; act.t.then = () => Do(act); I.acts.Add(act); loot.extra.Add(act.t); }
        foreach (var l in s.locks) { var k = l; var t = new Thing { x = (l.a.X + l.b.X) / 2, z = (l.a.Y + l.b.Y) / 2, lv = l.lv, y = s.y + l.lv * s.L, r = 1.7f }; t.then = () => Unlock(k, t); t.of = k; loot.extra.Add(t); locks.Add((k, t)); }
        foreach (var h in s.hides) { var v = h; var t = new Thing { x = h.x, z = h.z, lv = h.lv, y = s.y + h.lv * s.L, r = 1.9f, time = 0 }; t.then = () => Hide(v.x, v.z, v.lv, v.yaw); loot.extra.Add(t); hides.Add((h.x, h.z, h.lv, t)); }
        if (Get(q, "car", out var c)) { var a = s.Point(c.GetString()); var row = s.head.GetProperty("cars").EnumerateArray().First(); I.car = traffic.Stand(row[0].GetString(), row[4].GetString(), a.x, a.z, s.house.yaw + row[3].GetSingle() + MathF.PI, "getaway"); }
        foreach (var row in s.head.GetProperty("cars").EnumerateArray()) if (row[5].GetString() != "target") { var w = s.house.World(row[1].GetSingle(), row[2].GetSingle()); I.site.parked.Add(traffic.Stand(row[0].GetString(), row[4].GetString(), w.X, w.Y, s.house.yaw + row[3].GetSingle(), "site")); }
        I.ready = true; I.shots = guns.shotN; I.last = (foot.x, foot.z, foot.lv); if (run.snap != null) Recall(run.snap); else { subs.AddRange(Lines(q, "open")); foreach (var l in Each(q, "intro")) { } } rig.snap = true; hud.fade = 0; hud.over = "";
    }
    readonly List<(Site.Lock l, Thing t)> locks = new(); readonly List<(float x, float z, int lv, Thing t)> hides = new();
    void HomeCarAt(Site s) { var g = s.house.World(-18, 13); HomeCar(g.X, g.Y); }
    void Born(JsonElement f, int i, int many)
    {
        var I = inf; var s = I.site; int who = (int)Num(f, "who", 29); if (Get(f, "mix", out var mix)) { who = mix[(i + I.souls.Count) % mix.GetArrayLength()].GetInt32(); } var e = new Soul { role = Str(f, "role", "guest"), id = Str(f, "id"), k = I.souls.Count, wear = who, sharp = Yes(f, "sharp"), key = Str(f, "key"), item = Str(f, "item"), name = Str(f, "name") }; e.target = e.role == "target"; if (e.target) { var pp = Person(e.id); who = pp.who; e.name = pp.name; e.wear = who; } if (e.target || e.role is "guard" or "body") e.gun = Str(f, "gun", e.role == "target" ? null : "pistol"); if (e.role == "guard" && Dif.crowd > 0 && e.k % 3 == 0) e.sharp = true;
        foreach (var t in Each(f, "tour")) { var p = new Stop { at = t[0].GetString(), s = t.GetArrayLength() > 1 ? t[1].GetSingle() : 20, clip = t.GetArrayLength() > 2 ? t[2].GetString() : "idle" }; if (t.GetArrayLength() > 3) { var o = t[3]; p.alone = Yes(o, "alone"); p.if_ = Str(o, "if"); p.die = Str(o, "die"); p.go = Str(o, "go"); p.set = Str(o, "set"); p.need = Str(o, "need"); p.text = Str(o, "text"); if (Get(o, "line", out var ln)) p.line = ln; } if (!s.pts.ContainsKey(p.at)) throw new Exception($"{s.name} has no point named {p.at}"); e.tour.Add(p); }
        e.at = many > 1 && e.tour.Count > 1 ? i * Math.Max(1, e.tour.Count / many) % e.tour.Count : (int)Num(f, "from"); if (e.tour.Count > 1) { float Far_(int j) { var p = s.Point(e.tour[j].at); return Hd(p.x, p.z, foot.x, foot.z) + (p.lv != foot.lv ? 30 : 0); } if (Far_(e.at) < 30) { int j = Enumerable.Range(1, e.tour.Count - 1).Select(o => (e.at + o) % e.tour.Count).Where(o => e.tour[o].if_ == null).OrderByDescending(o => MathF.Min(30, Far_(o))).FirstOrDefault(e.at); if (Far_(j) > Far_(e.at)) e.at = j; } } if (Str(f, "with") is string wb) e.boss = I.souls.Find(o => o.id == wb); else if (e.role == "body") e.boss = I.souls.Find(o => o.target); var q = e.tour.Count > 0 ? s.Point(e.tour[e.at].at) : e.boss != null ? (e.boss.w.x, e.boss.w.z, e.boss.w.y, e.boss.w.lv, e.boss.w.yaw) : s.Point(Str(f, "at")); float a = i * 2.4f, r = e.tour.Count > 1 && many > 1 ? 0.3f : i == 0 && e.boss == null ? 0 : 1.1f + i * 0.35f; var (px, pz) = Spare(q.Item1 + MathF.Cos(a) * r, q.Item2 + MathF.Sin(a) * r, q.Item1, q.Item2, q.Item4);
        var w = walkers.Add(who, px, pz, q.Item5, who is 27 or 28 or 29 or 30 or 31 or 32 or 33 or 34 or 35 or 22 or 13 or 14 || e.target ? Colors.White : Crowd.TINTS[(e.k * 5) % Crowd.TINTS.Length], Walkers.M.Act); w.actor = true; w.y = q.Item3; w.lv = q.Item4; e.stand = (px, pz, w.lv, q.Item5); w.tag = e.target ? e.id : e.role; bool g = e.role is "guard" or "body"; w.foe = g || e.target; float hp = e.target ? 60 : g ? 70 * Dif.hp : 40; w.hp = w.full = hp; w.power = Might; w.skill = 0.35f; w.brave = w.tough = g; e.w = w; e.home = q.Item5; e.voice = e.target ? e.id : g ? SHOUT[e.k % 3] : who is 6 or 7 or 8 or 9 or 10 or 23 or 24 or 25 or 26 or 32 or 33 ? "lady" : "gent"; if (e.gun != null && who is 27 or 28) w.gun = null; e.wait = e.tour.Count > 0 ? e.tour[e.at].s * (0.3f + U.Rnd() * 0.7f) : 0; e.turn = U.Rnd() * 6; I.souls.Add(e); w.clip = e.tour.Count > 0 ? Clip(w, e.tour[e.at].clip) : "idle";
        e.over = new Thing { pull = 0.6f, r = 1.75f, time = 0.8f, lv = w.lv }; e.over.then = () => Down(e, e.target); e.wearIt = new Thing { r = 1.6f, time = 1.8f }; e.wearIt.then = () => Dress(e); e.move = new Thing { pull = -0.5f, r = 1.6f, time = 0 }; e.move.then = () => { I.drag = e; e.found = false; hud.Say("Drag them to a wardrobe or a crate, or out of sight", 3); }; loot.extra.Add(e.over); loot.extra.Add(e.wearIt); loot.extra.Add(e.move);
    }
    static bool InHall(Site.Hall h, Vector2 q) => q.X > h.x0 && q.X < h.x1 && q.Y > h.z0 && q.Y < h.z1;
    string Clip(Walkers.Person w, string c) => crowd.models[w.who].clips.ContainsKey(c) ? c : "idle";
    (float, float) Spare(float x, float z, float bx, float bz, int lv) { int was = land.walls.Floor; land.walls.Floor = lv; bool ok = !land.walls.Blocked(x, z, 0.3f, 0.3f) && land.walls.Clear(bx, bz, x, z, 0.4f) >= 1; land.walls.Floor = was; return ok ? (x, z) : (bx, bz); }
    // --- What you can do
    bool Has_(string k) => inf.bag.Contains(k) || inf.flags.Contains(k); bool All(JsonElement q, string k) { if (!Get(q, k, out var v)) return true; if (v.ValueKind == JsonValueKind.String) return Has_(v.GetString()); foreach (var e in v.EnumerateArray()) if (!Has_(e.GetString())) return false; return true; }
    bool InWear(JsonElement q, string k) { if (!Get(q, k, out var v)) return false; foreach (var e in v.EnumerateArray()) if (e.GetInt32() == inf.wear) return true; return false; }
    Soul Near(string id, string at, float r) { var p = inf.site.Point(at); foreach (var e in inf.souls) if ((id == "target" ? e.target : e.id == id) && !e.down && !e.gone && e.w.lv == p.lv && Hd(e.w.x, e.w.z, p.x, p.z) < r) return e; return null; }
    void Labels()
    {
        var I = inf; foreach (var a in I.acts) { var q = a.q; bool can = !(a.done && !Yes(q, "again")) && All(q, "need") && !(Get(q, "not", out var no) && Has_(no.GetString())) && !(Get(q, "as", out _) && !InWear(q, "as")) && I.drag == null; if (can && Get(q, "near", out var nr)) can = Near(nr[0].GetString(), nr[1].GetString(), nr[2].GetSingle()) != null; if (can && Str(q, "gear") is string gr && !I.bag.Contains(gr)) can = false; a.t.label = can ? Str(q, "label") : null; a.t.gone = !can; }
        foreach (var (l, t) in locks) { t.gone = l.open || I.drag != null; t.label = I.bag.Contains(l.key) ? "Unlock" : I.bag.Contains("pick") ? "Pick the lock" : "Locked"; t.time = I.bag.Contains(l.key) ? 0.4f : I.bag.Contains("pick") ? 5 : 0; }
        foreach (var (x, z, lv, t) in hides) { t.label = I.drag != null ? "Hide the body" : I.hidden ? null : I.state == 2 && I.lost < 2 ? null : "Hide inside"; t.gone = t.label == null || I.drag == null && Stowed(x, z) >= 2; }
        foreach (var e in I.souls)
        {
            var w = e.w; if (e.gone || e.stowed) { e.over.gone = e.wearIt.gone = e.move.gone = true; continue; } foreach (var t in new[] { e.over, e.wearIt, e.move }) { t.x = w.x; t.z = w.z; t.y = w.y; t.lv = w.lv; } if (!e.down) { float off = MathF.Abs(U.Wrap(MathF.Atan2(foot.x - w.x, foot.z - w.z) - w.yaw)); bool can = off > 1.25f && w.mode != Walkers.M.Fight && w.rag == null && I.drag == null; e.over.gone = !can; e.over.label = e.target ? "Take out" : "Knock out"; e.wearIt.gone = e.move.gone = true; }
            else { e.over.gone = true; bool lie = w.rag != null && w.rag.still > 0.05f && I.drag == null; e.wearIt.gone = !lie || e.told || e.wear == I.wear || !WEARS.ContainsKey(e.wear) || e.target; e.wearIt.label = e.wearIt.gone ? null : $"Dress as {WEARS[e.wear].name}"; e.move.gone = I.drag != null ? I.drag != e : !lie || !e.wearIt.gone && Hd(foot.x, foot.z, w.x, w.z) < 0.8f && false; e.move.label = I.drag == e ? "Let go" : "Drag"; e.move.r = 1.6f; if (I.drag == e) { e.move.x = foot.x; e.move.z = foot.z; e.move.lv = foot.lv; e.move.y = foot.y; e.move.then = () => { I.drag = null; e.move.then = () => { I.drag = e; }; }; } }
        }
    }
    int Stowed(float x, float z) => inf.souls.Count(e => e.stowed && Hd(e.w.x, e.w.z, x, z) < 1.5f);
    void Crime(float s, string why) { if (s > inf.crime) { inf.crime = s; inf.why = why; } }
    // Somebody goes down without a sound, if you were behind them long enough
    void Down(Soul e, bool dead)
    {
        var w = e.w; if (e.down || Hd(w.x, w.z, foot.x, foot.z) > 2.3f) { hud.Say("They moved", 1.5f); return; } foot.yaw = MathF.Atan2(w.x - foot.x, w.z - foot.z); foot.fistsDown(); foot.Start("hook"); audio.Play("blow1", 0.45f); Buzz(40); Crime(2.4f, "attack"); Fell(e, dead, MathF.Sin(foot.yaw) * 0.25f, MathF.Cos(foot.yaw) * 0.25f, e.target ? "from behind" : ""); if (e.key != null) { inf.bag.Add(e.key); hud.Say($"You have the {e.key.ToLower()}", 4); e.key = null; } if (e.item != null) { inf.bag.Add(e.item); hud.Say($"You have {ItemName(e.item)}", 4); e.item = null; }
    }
    void Fell(Soul e, bool dead, float dx, float dz, string how)
    {
        if (e.down) return; e.down = true; e.dead = dead; e.st = St.Routine; e.go = null; var w = e.w; w.mode = Walkers.M.Act; w.gun = null; w.foe = true; float hp = w.hp; walkers.Shot(w, 9999, dx, dz, 0.5f); w.foe = false; w.dead = true; w.beaten = true; w.searched = true; w.speak = false; w.over = false; if (dead && !e.target) inf.dead++; if (e.target) { inf.flags.Add("dead"); inf.how = how; hud.Say($"{e.name} is dead", 4); audio.Play("bell", 0.6f); run.methods.Add(how); foreach (var b in inf.souls) if (b.boss == e) { b.boss = null; } }
    }
    static readonly Dictionary<string, string> ITEMS = new() { ["poison"] = "the poison", ["fuse"] = "a fuse", ["spanner"] = "a spanner", ["rat"] = "rat poison", ["invite"] = "an invitation", ["oil"] = "a can of oil", ["knife"] = "a kitchen knife", ["rope"] = "a rope", ["sword"] = "a sword", ["charge"] = "a powder charge", ["rifle"] = "a rifle", ["wrench"] = "a wrench", ["tape"] = "the tape", ["letter"] = "the letter", ["wire"] = "a length of wire" }; string ItemName(string k) => ITEMS.TryGetValue(k, out var v) ? v : "the " + k.ToLower();
    void Dress(Soul e)
    {
        var I = inf; e.told = true; I.wear = foot.who = e.wear; I.flags.Add("as:" + e.wear); Crime(1.2f, "undress"); I.sus = 0; audio.Play("latch", 0.8f); bool burnt = I.burnt.Contains(e.wear.ToString()); I.burnt.Remove(e.wear.ToString()); var z = WEARS[e.wear]; int p = Pass; hud.Say($"You are dressed as {A(z.name)}. " + ((p & PRIV) != 0 ? "Few doors are closed to you" : (p & GUARD) != 0 ? "Guarded places are open to you" : "Service areas are open to you"), 5);
    }
    static string A(string n) => ("aeiou".Contains(n[0]) ? "an " : "a ") + n;
    int Pass { get { int p = WEARS.TryGetValue(inf.wear, out var w) ? w.pass : PUB; if (Get(inf.q, "pass", out var o) && Get(o, inf.wear.ToString(), out var v)) p = v.GetInt32(); return p; } }
    void Unlock(Site.Lock l, Thing t) { var I = inf; if (!I.bag.Contains(l.key) && !I.bag.Contains("pick")) { audio.Play("latch"); hud.Say($"Locked. Somebody here carries the {l.key.ToLower()}", 3); return; } l.open = true; t.gone = true; audio.At("door", t.x, t.y, t.z, 0.7f); if (!I.bag.Contains(l.key)) Crime(1.5f, "lock"); }
    void Hide(float x, float z, int lv, float yaw)
    {
        var I = inf; if (I.drag != null) { var e = I.drag; I.drag = null; if (Stowed(x, z) >= 2) { hud.Say("There is no room in here", 2); return; } e.stowed = true; e.w.x = x; e.w.z = z; e.w.rag?.End(); e.w.rag = null; e.w.DropBody(); e.w.over = true; audio.Play("door", 0.6f); hud.Say("Nobody will look in there", 2.5f); return; }
        I.hidden = true; I.hideAt = (foot.x, foot.z); foot.v = 0; foot.unseen = true; audio.Play("door", 0.5f); hud.Say("You are hidden. Move to come out", 3);
    }
    void Do(Act a)
    {
        var I = inf; var q = a.q; a.t.gone = false; if (!Yes(q, "again")) a.done = true; if (Yes(q, "bad") && !InWear(q, "ok")) Crime(1.8f, "tamper"); audio.Play(Str(q, "sound", "latch"), 0.8f); if (Get(q, "give", out var g)) foreach (var k in g.ValueKind == JsonValueKind.String ? new[] { g } : g.EnumerateArray().ToArray()) { string v = k.GetString(); I.bag.Add(v); if (v == "rifle") { guns.allow ??= new(); guns.allow.Add("rifle"); guns.Give("rifle", 10); } } if (Str(q, "use") is string us) { I.bag.Remove(us); I.flags.Add(us); } if (Str(q, "set") is string f) I.flags.Add(f); if (Str(q, "say") is string t) hud.Say(t, 5); subs.AddRange(Lines(q)); if (Num(q, "noise") > 0) Noise(a.t.x, a.t.z, a.t.lv, Num(q, "noise")); if (Str(q, "off") == "cams") foreach (var c in I.site.cams) c.off = true;
        if (Get(q, "wear", out var wr)) { I.wear = foot.who = wr.GetInt32(); I.flags.Add("as:" + I.wear); I.sus = 0; I.burnt.Remove(I.wear.ToString()); hud.Say($"You are dressed as {A(WEARS[I.wear].name)}", 4); }
        if (Get(q, "lure", out var l)) { var e = I.souls.Find(o => o.target ? Str(l, "who", "target") == "target" || o.id == Str(l, "who") : o.id == Str(l, "who")); if (e != null && !e.down) { var p = I.site.Point(Str(l, "to")); e.go = (p.x, p.z, p.lv, Num(l, "s", 40)); e.st = St.Look; e.alone = Yes(l, "alone"); e.sus = 0; } }
        if (Get(q, "kill", out var kl)) Strike_(kl);
    }
    // Something heavy, hot or high takes care of it
    void Strike_(JsonElement k)
    {
        var I = inf; var p = I.site.Point(Str(k, "under")); float r = Num(k, "r", 2.2f); string kind = Str(k, "kind", "crush"), how = Str(k, "how", kind); if (kind == "push") { var e = Near("target", Str(k, "under"), 3); if (e == null) { hud.Say("Too late", 2); return; } Fell(e, true, 0, 0, how); float yaw = MathF.Atan2(p.x - foot.x, p.z - foot.z) ; if (Get(k, "way", out var wy)) yaw = I.site.house.yaw + wy.GetSingle(); e.w.lv = 0; e.w.rag?.Push(new Vector3(MathF.Sin(yaw) * 3.4f, 2.6f, MathF.Cos(yaw) * 3.4f)); audio.Play("whiz", 0.4f); Later(1.1f, () => { audio.At("fall", e.w.x, e.w.y, e.w.z, 1.2f); Noise(e.w.x, e.w.z, 0, 9); }); return; }
        float wait = kind == "crush" ? 0.55f : 0; if (kind == "crush") Drop(p.x, p.y, p.z, Str(k, "shape", "crate")); Later(wait, () =>
        {
            foreach (var e in I.souls) if (!e.down && !e.gone && MathF.Abs(e.w.y - p.y) < 2 && Hd(e.w.x, e.w.z, p.x, p.z) < (e.target || kind == "blast" ? r : r * 0.45f)) { float d = MathF.Max(0.1f, Hd(e.w.x, e.w.z, p.x, p.z)); Fell(e, true, (e.w.x - p.x) / d * 0.8f, (e.w.z - p.z) / d * 0.8f, how); if (kind == "blast") e.w.rag?.Push(new Vector3((e.w.x - p.x) / d * 5, 4, (e.w.z - p.z) / d * 5)); } if (Hd(foot.x, foot.z, p.x, p.z) < (kind == "blast" ? r : 1.2f) && MathF.Abs(foot.y - p.y) < 2) { foot.hp = 0; foot.Shot(999, 0, 1); }
            audio.At(kind == "shock" ? "ping" : "crash1", p.x, p.y, p.z, 1.6f); if (kind != "shock") { rig.shake = MathF.Max(rig.shake, 0.2f); for (int i = 0; i < 9; i++) fx.Smoke(p.x + U.Rnd() * 2 - 1, p.y + 0.4f, p.z + U.Rnd() * 2 - 1, kind == "blast"); } else fx.Chip(new Vector3(p.x, p.y + 1, p.z), true); Noise(p.x, p.z, p.lv, kind == "shock" ? 8 : 24); I.accident = 6;
        });
    }
    readonly List<(float t, Action go)> soon = new(); void Later(float s, Action a) { if (s <= 0) a(); else soon.Add((s, a)); }
    Node3D falling; float fallY, fallV; void Drop(float x, float y, float z, string shape)
    {
        falling?.QueueFree(); falling = new Node3D { Position = new(x, y + 6.2f, z) }; var gold = new StandardMaterial3D { AlbedoColor = shape == "lamp" ? new("#d8a64a") : new("#7a5a34"), Metallic = shape == "lamp" ? 0.8f : 0, Roughness = 0.4f }; if (shape == "lamp") { falling = null; var lamp = inf.site.lamp; if (lamp != null) { lamp.GetParent().RemoveChild(lamp); inf.site.lamp = null; } else lamp = Site.Chandelier(); lamp.Position = new(x, y + 6.2f, z); falling = lamp; } else falling.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = shape == "box" ? new(2.4f, 2.4f, 5.8f) : new(1.5f, 1.3f, 1.5f) }, Position = new(0, shape == "box" ? 1.2f : 0.65f, 0), MaterialOverride = gold }); stage.AddChild(falling); fallY = y + (shape == "lamp" ? 0.02f : 0.02f); fallV = 0;
    }
}
