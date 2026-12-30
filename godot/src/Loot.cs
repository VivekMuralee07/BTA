using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Something the player can do with their hands, where they stand.
public sealed class Thing { public string label, shape; public float x, y, z, yaw, r = 1.7f, time, turn; public int lv; public bool gone, glow; public object of; public Func<string> say; public Action then; }
public sealed class Dial { public float t, a, goal = -1, wide, pause; public int n, pins = 3, bad; public Spot at; public Action win, miss; public float x, z; }

// Money and what it is in: tills, crates, pockets, the bank and its vault. What is stolen is only yours once the police have lost you.
public sealed class Loot
{
    readonly Land land; readonly Walkers W; readonly Foot foot; readonly Police police; readonly Audio audio; readonly Rooms rooms; public readonly Save save; readonly Dictionary<string, Many> many = new(); readonly Dictionary<Room, double> tills = new(); readonly Dictionary<Room, double> crates = new(); readonly List<Thing> near = new(); public readonly List<Thing> extra = new(); public readonly List<Spot> taken = new(); double clock; float scan, quiet, bankT; public int hot; public string stage = "calm"; public bool key, hush, hold; Walkers.Person keeper; public Dial dial; public Action<string, float> say; public Action onShop, onBank; public Guns guns; public static readonly Vector2 SHOP = new(250, -72); public float popT; public int pop; public float PopT => popT; public Action onEmpty;
    public Loot(Land l, Walkers w, Foot f, Police p, Audio a, Rooms r, Save s, Node3D into) { land = l; W = w; foot = f; police = p; audio = a; rooms = r; save = s; foreach (var n in new[] { "crate", "cash", "medkit", "ammo_box", "bag" }) many[n] = new Many(into, Guns.SHAPES[n], null, n == "cash" ? 180 : 40, false); r.onEnter += In; r.onLeave += Out; foreach (var q in r.live) In(q); }
    public void Pay(int n) { save.money += n; if (n > 0) save.earned += n; pop = n; popT = 2.5f; save.Write(); } void Steal(int n) { hot += n; quiet = 0; pop = n; popT = 2.5f; audio.Play("cash", 0.7f); } public bool Spend(int n) { if (save.money < n) { say?.Invoke($"That costs {Save.Rs(n)}. You have {Save.Rs(save.money)}", 3); return false; } save.money -= n; save.Write(); return true; }
    public int Lose() { int n = hot; hot = 0; dial = null; return n; } void Keep() { int n = hot; hot = 0; Pay(n); say?.Invoke($"You got away with {Save.Rs(n)}", 4); }
    // --- The people who belong in a room
    public HashSet<Room> claims = new(); public void Clear(Room r) => Out(r);
    void In(Room r)
    {
        if (claims.Contains(r) || r.folk.Count > 0 || !r.head.TryGetProperty("folk", out var F)) return; int i = 0, n = F.GetArrayLength(); foreach (var q in F.EnumerateArray())
        {
            if (++i > 15 && r.name != "bank") break; float N(string k) => q.TryGetProperty(k, out var e) && e.ValueKind == System.Text.Json.JsonValueKind.Number ? e.GetSingle() : 0; var p = r.World(N("x"), N("z")); int h = (int)(r.ax * 7 + r.az * 3) + i * 5; h = Math.Abs(h); var set = q.GetProperty("who").GetString() == "men" ? Crowd.MEN : Crowd.WOMEN; bool guard = r.name == "bank" && i > n - 2; var w = W.Add(guard ? Crowd.GUARD : set[h % set.Length], p.X, p.Y, r.yaw + N("yaw"), guard || set[h % set.Length] is Crowd.BUILDER or Crowd.VEIL ? Crowd.TINTS[0] : Crowd.TINTS[h % Crowd.TINTS.Length], Walkers.M.Act); w.clip = q.GetProperty("clip").GetString(); if (!W.crowd.models[w.who].clips.ContainsKey(w.clip)) w.clip = "idle"; if (w.clip == "idle" && !guard && N("staff") == 0) w.clip = new[] { "listen", "talk", "text", "wait" }[h % 4]; w.actor = true; w.rise = N("up"); w.y = (r.open ? land.Height(p.X, p.Y) : r.y) + w.rise; w.tag = N("staff") > 0 ? "staff" : guard ? "guard" : "guest"; w.tint = w.tint; r.folk.Add(w); if (guard && i == n) keeper = w;
        }
    }
    void Out(Room r) { foreach (var w in r.folk) w.over = true; r.folk.Clear(); if (r == rooms.bank) keeper = null; }
    void Scare(Room r, bool guards, bool fight) { foreach (var w in r.folk) { if (w.rag != null || w.hp <= 0) continue; if (w.tag == "guard" && guards || fight && w.tag == "staff" && w.brave) { w.actor = false; w.foe = true; w.hp = 110; w.rise = 0; if (guns.Held != null) w.gun = "pistol"; W.Fight(w); } else if (w.tag != "guard") { w.clip = "hands"; w.rise = 0; w.face = (foot.x, foot.z); } } }
    // --- What a place in a room offers right now
    Thing Offer(Spot s)
    {
        Thing T(string l, float t, Action a) => new() { label = l, x = s.x, z = s.z, y = s.y, lv = s.lv, yaw = s.yaw, time = t, then = a, of = s, r = 1.3f }; var r = s.room;
        switch (s.kind)
        {
            case "till": if (hold || clock - tills.GetValueOrDefault(r, -1e9) < 300) return null; return T("Rob the till", 2.2f, () => { tills[r] = clock; Steal(U.R.Next(70, 260) * 10); foreach (var w in r.folk) if (w.tag == "staff") w.brave = U.Rnd() < 0.4f; Scare(r, false, guns.Held == null); police.Crime("shop", foot.x, foot.z); say?.Invoke($"{Save.Rs(pop)} from the till. Now run", 3); });
            case "rob": if (stage != "calm" || hush || (hold && !heist)) return null; return T("Rob the bank", 0, Hold);
            case "key": if (stage != "alarm" || key) return null; return T("Search the desk", 3, () => { key = true; audio.Play("bell"); say?.Invoke("You found the key card. The strong room is at the back", 4); });
            case "vault": if (stage == "open" || dial != null || !(stage == "alarm" || hush)) return null; return T(key ? "Open the vault" : "Needs a key card", 0, () => { if (!key) { audio.Play("latch"); say?.Invoke("Locked. A key card is in the manager’s cabin, and the vault guard carries one", 5); return; } Crack(s.x, s.z, 3, () => { stage = "open"; rooms.bank.vaultWall.open = true; if (hush) { hush = false; audio.Play("door"); say?.Invoke("The vault is open. Not a sound", 3); } else { audio.Play("crash1", 0.6f); say?.Invoke("The vault is open", 3); police.Crime("vault", foot.x, foot.z); } onBank?.Invoke(); }, () => { if (!hush) return; hush = false; Hold(); }); });
            case "cash": if (cashLabel == null || stage != "open" || taken.Contains(s)) return null; return T(cashLabel, 2, () => { taken.Add(s); Steal(U.R.Next(140, 220) * 100); int left = rooms.bank.spots.Count(q => q.kind == "cash" && !taken.Contains(q)); say?.Invoke(left > 0 ? $"{Save.Rs(pop)} more. {left} left" : "That is all of it. Get out!", 3); if (left == 0) onEmpty?.Invoke(); });
        }
        return null;
    }
    public bool heist; public string cashLabel = "Grab cash"; void Hold() { bool first = stage == "calm"; stage = "alarm"; bankT = 0; if (first) Steal(U.R.Next(30, 55) * 100); audio.Play("alarm", 0.9f); say?.Invoke(first ? $"This is a robbery! The teller hands over {Save.Rs(pop)}" : "The alarm is going!", 4); police.Crime("bank", foot.x, foot.z); Scare(rooms.bank, true, false); onBank?.Invoke(); }
    public void ResetBank() { stage = "calm"; key = hush = heist = false; cashLabel = "Grab cash"; taken.Clear(); if (rooms.bank?.vaultWall != null) rooms.bank.vaultWall.open = false; if (rooms.bank != null) foreach (var w in rooms.bank.folk) if (w.tag != "guard" && w.rag == null) { w.clip = "idle"; w.face = null; } }
    // A lock with pins: stop the needle in the green. Each is quicker than the last, and a miss sets one back
    public void Crack(float x, float z, int pins, Action win, Action miss = null) { dial = new Dial { pins = pins, t = U.Rnd() * 6, win = win, miss = miss, x = x, z = z }; say?.Invoke("Tap NOW when the needle is in the green", 4); }
    void Pin() { var l = dial; if (l.pause > 0) return; if (MathF.Abs(U.Wrap(l.a - l.goal)) < l.wide) { l.n++; l.pause = 0.45f; l.goal = -1; audio.Play("tick", 1.4f); if (l.n == l.pins) { dial = null; audio.Play("rack"); l.win?.Invoke(); } } else { l.bad++; l.n = Math.Max(0, l.n - 1); l.pause = 1; l.goal = -1; audio.Play("guard", 0.7f); say?.Invoke("Missed. The pin fell back", 2); l.miss?.Invoke(); } }
    void Fill(Thing c, string kind) { switch (kind) { case "money": Pay(U.R.Next(20, 95) * 10); audio.Play("cash", 0.7f); say?.Invoke($"{Save.Rs(pop)} in the crate", 3); break; case "ammo": Rounds(1); break; default: save.kits = Math.Min(5, save.kits + 1); audio.Play("bell", 0.4f, 1.4f); say?.Invoke("A medical kit. Tap the health bar to use it", 4); break; } save.Write(); } public void Fill(string kind) => Fill(null, kind);
    public void Rounds(int k) { var g = guns.Held ?? Guns.ALL.FirstOrDefault(q => guns.Has(q.name)); audio.Play("rack", 0.7f); if (g == null) { Pay(400); say?.Invoke("Ammunition, but you have no gun. You sell it for ₹400", 3); return; } int n = g.mag * 2 * k; guns.Give(g.name, n, false); say?.Invoke($"{n} rounds for the {g.title.ToLower()}", 3); }
    public bool Heal() { if (save.kits <= 0 || foot.hp > 92 || foot.hp <= 0) return false; save.kits--; foot.hp = MathF.Min(100, foot.hp + 60); audio.Play("bell", 0.5f, 1.4f); say?.Invoke("Bandaged", 2); save.Write(); return true; }
    static int Hash(Room r) => (int)(((uint)(r.ax * 73.1f) * 2654435761u ^ (uint)(int)(r.az * 91.7f) * 40503u) >> 7 & 0xffff);
    void Scan(float x, float z)
    {
        near.Clear(); foreach (var r in rooms.live) if (r.ready && r.name != "bank" | r.Has(x, z, 6)) foreach (var s in r.spots) if (U.Hyp(s.x - x, s.z - z) < 9 && Offer(s) is Thing t) near.Add(t);
        foreach (var r in rooms.all) { if (!r.site || MathF.Abs(r.ax - x) > 70 || MathF.Abs(r.az - z) > 70 || Hash(r) % 38 != 0) continue; bool open = clock - crates.GetValueOrDefault(r, -1e9) < 600; var p = r.World(r.dx + (Hash(r) % 2 == 0 ? 1 : -1) * (r.hw + 0.75f), 0.75f); if (land.walls.Blocked(p.X, p.Y, 0.45f, 0.2f)) continue; if (!open) near.Add(new Thing { label = "Open crate", shape = "crate", x = p.X, z = p.Y, y = land.Foot(p.X, p.Y), yaw = r.yaw, time = 1.7f, r = 1.6f, then = () => { crates[r] = clock; Fill(null, new[] { "money", "ammo", "money", "kit", "ammo" }[(Hash(r) / 38 + (int)(clock / 600)) % 5]); } }); }
        foreach (var w in W.list) if (w.beaten && !w.searched && w.rag != null && w.rag.rise < 0 && w.rag.still > 0.1f && !w.animal) { var v = w; near.Add(new Thing { label = "Search", x = w.x, z = w.z, y = w.y, lv = w.lv, time = 1.1f, r = 1.5f, then = () => { v.searched = true; int n = v.foe ? U.R.Next(30, 120) * 10 : v.cop ? 300 : U.R.Next(8, 90) * 10; if (v.foe) Pay(n); else Steal(n); string g = v.gun; if (g != null) { var k = Guns.Kind(g); bool fresh = !guns.Has(g); guns.Give(g, k.mag * 2, false); say?.Invoke(fresh ? $"{Save.Rs(n)} and a {k.title.ToLower()}" : $"{Save.Rs(n)} and {k.mag * 2} rounds", 3); } else if (v == keeper && !key && rooms.bank != null) { key = true; say?.Invoke("You took the key card from the guard", 4); } else say?.Invoke($"{Save.Rs(n)} in the pocket", 2.5f); if (!v.foe) police.Crime("theft", v.x, v.z); audio.Play("cash", 0.5f); } }); }
        if (U.Hyp(x - SHOP.X, z - SHOP.Y) < 30) near.Add(new Thing { label = "Shop", shape = "ammo_box", x = SHOP.X, z = SHOP.Y, y = land.Foot(SHOP.X, SHOP.Y), r = 2.4f, then = () => onShop?.Invoke() });
    }
    public Thing At() { if (!foot.active || foot.rag != null || foot.busy != null || foot.swim) return null; Thing best = null; float bd = 1e9f; foreach (var t in extra.Concat(near)) { if (t.gone || t.label == null || t.lv != foot.lv && MathF.Abs(t.y - foot.y) > 1.6f) continue; float d = U.Hyp(t.x - foot.x, t.z - foot.z) / t.r - (extra.Contains(t) ? 0.4f : 0); if (d < (extra.Contains(t) ? 0.6f : 1) && d < bd) { bd = d; best = t; } } return best; }
    public bool Use() { if (dial != null) { Pin(); return true; } var t = At(); if (t == null) return false; if (t.time <= 0) { t.then?.Invoke(); scan = 0; return true; } foot.fistsDown(); foot.busy = new Foot.Busy { end = t.time, yaw = MathF.Atan2(t.x - foot.x, t.z - foot.z), then = () => { t.gone = true; t.then?.Invoke(); scan = 0; } }; return true; }
    public void Update(float dt, float x, float z)
    {
        clock += dt; popT -= dt; if ((scan -= dt) <= 0) { scan = 0.35f; Scan(x, z); } if (dial != null) { var l = dial; if (!foot.active || foot.rag != null || U.Hyp(foot.x - l.x, foot.z - l.z) > 2) dial = null; else { l.pause = MathF.Max(0, l.pause - dt); if (l.goal < 0) l.goal = U.Rnd() * MathF.Tau; l.wide = 0.38f - l.n * 0.06f; if (l.pause <= 0) l.t += dt * (2.2f + l.n * 0.7f); l.a = l.t % MathF.Tau; } }
        var b = rooms.bank; if (hot > 0 && police.level == 0 && !police.Pending && foot.rag == null && !(stage != "calm" && b.Has(x, z, 25))) { quiet += dt; if (quiet > 12) Keep(); } else quiet = 0; if (stage != "calm" && !heist) { bankT += dt; if (bankT > 420 && U.Hyp(x - b.ax, z - b.az) > 160 && police.level == 0) ResetBank(); }
    }
    public void Render(float x, float z)
    {
        foreach (var m in many.Values) m.Count = 0; foreach (var t in extra.Concat(near)) if (t.shape != null && !t.gone && many.TryGetValue(t.shape, out var m)) m.Add(U.Place(t.x, t.y, t.z, 0, t.yaw, 0, t.shape is "crate" or "ammo_box" ? 1 : 1.25f), default);
        if (rooms.bank is { ready: true } b) foreach (var s in b.spots) if (s.kind == "cash" && !taken.Contains(s)) { int i = 0; foreach (var (u, v) in new[] { (0f, 0f), (0.22f, 0.02f), (-0.22f, -0.02f), (0.1f, 0.2f), (-0.12f, 0.19f) }) many["cash"].Add(U.Place(s.tx + u, s.y + s.ty + (i++ == 0 ? 0 : 0), s.tz + v, 0, s.yaw + u, 0, 1.25f), default); } foreach (var m in many.Values) m.Send();
    }
}
