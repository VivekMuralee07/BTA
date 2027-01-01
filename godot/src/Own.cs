using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// A vehicle that belongs to the player, and what has been done to it
public sealed class Ride
{
    public string kind { get; set; } = "car"; public string color { get; set; } = "#b01217"; public string stripe { get; set; } = ""; public int engine { get; set; } public int brakes { get; set; } public int tyres { get; set; } public int armour { get; set; } public float dmg { get; set; }
    public float Pull => 1 + engine * 0.13f; public float Top => 1 + engine * 0.055f; public float Stop => 1 + brakes * 0.14f; public float Grip => 1 + tyres * 0.09f; public float Take => 1 - armour * 0.22f;
}

// What the player owns: homes to sleep in, garages with vehicles in them, and the work done on those vehicles
public partial class Main
{
    sealed record House(string id, string name, string kind, float x, float z, int price, int slots, string note);
    static readonly House[] HOUSES = { new("flat", "One-room flat", "home1", 79.6f, -207.7f, 18000, 1, "One room and a parking space"), new("family", "Family flat", "home2", 87.3f, 517.7f, 40000, 1, "Two rooms, close to the mall. One parking space"), new("new", "New duplex", "duplex1", 455.5f, -1339.6f, 110000, 2, "Two floors by the Freedom Wall. Room for two vehicles"), new("old", "Old family house", "duplex2", 44.2f, -198.1f, 210000, 3, "Teak, brass and a swing upstairs. Room for three vehicles") };
    static readonly Dictionary<string, (string name, int price, string color)> CARS = new() { ["car"] = ("Small car", 5000, "#f1f1ee"), ["sedan"] = ("Saloon", 9000, "#1d3a5f"), ["suv"] = ("SUV", 14000, "#2b2f33"), ["moto"] = ("Motorbike", 4500, "#20242a"), ["bike"] = ("Scooter", 2500, "#c9a227"), ["auto"] = ("Auto", 4000, "#ffffff") };
    static readonly (string n, string c)[] PAINT = { ("Red", "#b01217"), ("Orange", "#d2571a"), ("Yellow", "#e2b012"), ("Green", "#1f6b42"), ("Sea blue", "#1c7f95"), ("Blue", "#1d3f8e"), ("Purple", "#56297a"), ("Pink", "#c8406f"), ("White", "#f1f1ee"), ("Silver", "#a9b0b6"), ("Grey", "#4a4f55"), ("Black", "#101215") }, STRIPE = { ("No stripes", ""), ("White stripes", "#f4f4f0"), ("Black stripes", "#0d0e10"), ("Gold stripes", "#c99a2e"), ("Red stripes", "#a8161b"), ("Blue stripes", "#1b57b8") };
    static readonly (string k, string name, string note)[] PARTS = { ("engine", "Engine", "Pulls harder, goes faster"), ("brakes", "Brakes", "Stops in a shorter distance"), ("tyres", "Tyres", "Holds the road in corners"), ("armour", "Armour", "Takes less damage from crashes and bullets") }; static readonly int[] COST = { 3000, 7000, 15000 };
    Ride Mine => save.rides[Math.Clamp(save.ride, 0, save.rides.Count - 1)]; int Slots => 2 + HOUSES.Where(h => save.homes.Contains(h.id)).Sum(h => h.slots); static int Worth(Ride r) => (int)(CARS.GetValueOrDefault(r.kind).price * 0.5f + (r.engine > 0 ? 1 : 0) * 1000 + (r.engine + r.brakes + r.tyres + r.armour) * 1000) / 100 * 100;
    static int Part(Ride r, string k) => k switch { "engine" => r.engine, "brakes" => r.brakes, "tyres" => r.tyres, _ => r.armour }; static void Fit(Ride r, string k, int n) { switch (k) { case "engine": r.engine = n; break; case "brakes": r.brakes = n; break; case "tyres": r.tyres = n; break; default: r.armour = n; break; } }
    void Owned() { save.rides.RemoveAll(r => r == null || !CARS.ContainsKey(r.kind)); if (save.rides.Count == 0) save.rides.Add(new Ride()); save.homes.RemoveAll(h => !HOUSES.Any(q => q.id == h)); if (!save.homes.Contains(save.home)) save.home = ""; save.ride = Math.Clamp(save.ride, 0, save.rides.Count - 1); foot.fit = save.fit; foot.shirt = save.shirt > 0 && save.shirt < Crowd.TINTS.Length ? Crowd.TINTS[save.shirt] : Colors.White; }
    Veh NewMine() { var r = Mine; return new Veh { k = fleet.kinds[r.kind], paint = Fleet.Lin(r.color), own = r, dmg = 0 }; }
    // The player's own vehicle, brought round to somewhere near (x, z). They must be on foot
    void Fetch(int i, float x, float z)
    {
        save.ride = i; var r = Mine; var old = homeCar; var busy = new List<(float, float)> { (Ex, Ez) }; if (old != null) traffic.Drop(old); bool same = old != null && U.Hyp(old.x - x, old.z - z) < 32 && (fleet.kinds[r.kind].two || !old.k.two); var s = same ? (x: old.x, z: old.z, yaw: old.yaw) : traffic.Slot(x, z, 60, busy, r.kind);
        homeCar = traffic.Stand(r.kind, r.color, s.x, s.z, s.yaw, null, r.dmg); homeCar.own = r; if (foot.active) { traffic.Take(homeCar); car.Use(homeCar); traffic.Leave(homeCar); car.Show(false); } save.Write();
    }
    void Fresh(Ride r) { if (homeCar == null || homeCar.own != r) return; homeCar.paint = Fleet.Lin(r.color); homeCar.dentN++; if (car.v == homeCar && foot.active) { bool stood = homeCar.mode != Mode.Mine; if (stood) traffic.Take(homeCar); car.Use(homeCar); traffic.Leave(homeCar); car.Show(false); } }
    // --- The garage: at Kavya's, where work is done, and at every home of your own
    void Garage(float x, float z, bool work) { if (police.level > 0) { hud.Say("Not with the police behind you. Lose them first", 3); return; } hud.Release(); board.Open(() => GaragePage(x, z, work)); }
    Veh Found(float x, float z) { var v = car.v; return foot.active && v != homeCar && v.own == null && v.tag == null && v.driven && CARS.ContainsKey(v.k.name) && v.dmg < 90 && U.Hyp(v.x - x, v.z - z) < 45 ? v : null; }
    Page GaragePage(float x, float z, bool work)
    {
        if (homeCar?.own != null) homeCar.own.dmg = homeCar == car.v && !foot.active ? 100 - car.health : homeCar.dmg; var p = new Page { title = work ? "Your vehicles" : "Your garage", sub = $"{save.rides.Count} of {Slots} spaces used     You have {Save.Rs(save.money)}", wide = 780 };
        if (Found(x, z) is Veh f) p.rows.Add(new Row { name = $"Keep the {Kindly(f.k.name)} outside", note = save.rides.Count >= Slots ? "No space left. Sell a vehicle or buy a home" : "New number plates and papers", right = Save.Rs(1500), off = save.rides.Count >= Slots, tint = f.paint.LinearToSrgb(), act = () => { if (!loot.Spend(1500)) return; save.rides.Add(new Ride { kind = f.k.name, color = "#" + f.paint.LinearToSrgb().ToHtml(false), dmg = f.dmg }); traffic.Drop(f); Fetch(save.rides.Count - 1, x, z); audio.Play("bell", 0.5f); hud.Say("It is yours now", 3); } });
        for (int i = 0; i < save.rides.Count; i++) { var r = save.rides[i]; int k = i; bool now = i == save.ride; p.rows.Add(new Row { name = CARS[r.kind].name + (now ? ", in use" : ""), note = Told(r), right = now ? "Work on it" : "Choose", on = now, act = () => board.Open(() => RidePage(k, x, z, work)) }); }
        p.back = () => { if (work) board.Open(ShopPage); else board.Shut(); }; p.buttons.Add(("Close", () => board.Shut(), true)); return p;
    }
    static string Told(Ride r) { var l = new List<string> { PAINT.FirstOrDefault(q => q.c == r.color).n ?? "Its old paint" }; foreach (var (k, n, _) in PARTS) if (Part(r, k) > 0) l.Add($"{n.ToLower()} {Part(r, k)}"); if (r.dmg > 8) l.Add($"{r.dmg:0}% damaged"); return string.Join(", ", l); }
    Page RidePage(int i, float x, float z, bool work)
    {
        if (i >= save.rides.Count) return GaragePage(x, z, work); var r = save.rides[i]; bool four = fleet.kinds[r.kind].wheel != null; var p = new Page { title = CARS[r.kind].name, sub = $"{Told(r)}     You have {Save.Rs(save.money)}", wide = 780 };
        if (r.dmg > 1) { int c = 200 + (int)r.dmg * 12; p.rows.Add(new Row { name = "Repair", note = $"{r.dmg:0}% damaged", right = Save.Rs(c), act = () => { if (!loot.Spend(c)) return; r.dmg = 0; if (homeCar?.own == r) { homeCar.dmg = 0; homeCar.dents = null; homeCar.fall = 0; } Fresh(r); save.Write(); audio.Play("rack", 0.6f); } }); }
        if (work)
        {
            p.rows.Add(new Row { head = true, name = "Parts" }); foreach (var (k, n, note) in PARTS) { int lv = Part(r, k); p.rows.Add(new Row { name = $"{n}  {new string('●', lv)}{new string('○', 3 - lv)}", note = note, right = lv > 2 ? "The best" : Save.Rs(COST[lv]), off = lv > 2, act = () => { if (!loot.Spend(COST[lv])) return; Fit(r, k, lv + 1); save.Write(); audio.Play("rack", 0.7f); } }); }
            if (r.kind != "auto") { p.rows.Add(new Row { head = true, name = "Paint, " + Save.Rs(1200) }); foreach (var (n, c) in PAINT) p.rows.Add(new Row { name = n, dot = new Color(c), right = r.color == c ? "✓" : "", on = r.color == c, act = () => { if (r.color == c || !loot.Spend(1200)) return; r.color = c; Fresh(r); save.Write(); audio.Play("spray", 0.6f); } }); }
            if (four) { p.rows.Add(new Row { head = true, name = "Stripes, " + Save.Rs(800) }); foreach (var (n, c) in STRIPE) p.rows.Add(new Row { name = n, dot = c == "" ? null : new Color(c), right = r.stripe == c ? "✓" : "", on = r.stripe == c, act = () => { if (r.stripe == c || c != "" && !loot.Spend(800)) return; r.stripe = c; Fresh(r); save.Write(); audio.Play("spray", 0.6f); } }); }
        }
        else p.body = "Kavya paints and tunes at her garage near 12th Main Road.";
        if (save.rides.Count > 1) { p.rows.Add(new Row { head = true, name = "Let it go" }); p.rows.Add(new Row { name = "Sell it", right = Save.Rs(Worth(r)), act = () => { bool mine = i == save.ride; save.rides.RemoveAt(i); if (save.ride > i || save.ride >= save.rides.Count) save.ride = Math.Max(0, save.ride - 1); loot.Pay(Worth(r)); audio.Play("cash", 0.7f); if (mine) Fetch(save.ride, x, z); board.Open(() => GaragePage(x, z, work)); } }); }
        p.buttons.Add(("Bring it outside", () => { Fetch(i, x, z); board.Shut(); hud.Say("It is standing outside. The green dot on the map", 4); }, true)); p.back = () => board.Open(() => GaragePage(x, z, work)); return p;
    }
    // --- Homes: a sign at the door, a bed and a wardrobe inside, a garage outside
    void Homes(List<Thing> into)
    {
        foreach (var h in HOUSES)
        {
            if (Hd(h.x, h.z, Ex, Ez) > 40) continue; var r = rooms.Find(h.kind, h.x, h.z); bool mine = save.homes.Contains(h.id); var f = r.Front(1.7f); var q = h; if (!mine) { into.Add(new Thing { label = "For sale", x = f.X, z = f.Y, y = land.Foot(f.X, f.Y), r = 1.8f, then = () => { hud.Release(); board.Open(() => HousePage(q)); } }); continue; }
            var g = Clear(f.X, f.Y, new() { (f.X, f.Y) }, 5); into.Add(new Thing { label = "Garage", x = g.x, z = g.z, y = land.Foot(g.x, g.z), r = 1.6f, then = () => Garage(g.x, g.z, false) }); if (!r.ready) continue;
            foreach (var s in r.spots) { if (s.kind == "lie") into.Add(new Thing { label = "Sleep", x = s.x, z = s.z, y = s.y, lv = s.lv, r = 1.7f, of = s, then = () => Sleep(q) }); } if (r.spots.Find(s => s.kind == "sit") is Spot w) into.Add(new Thing { label = "Change clothes", x = w.x, z = w.z, y = w.y, lv = w.lv, r = 1.3f, time = 1.2f, then = () => { save.shirt = (save.shirt + 1) % Crowd.TINTS.Length; foot.shirt = save.shirt > 0 ? Crowd.TINTS[save.shirt] : Colors.White; save.Write(); } }); if (r.spots.Find(s => s.kind == "eat") is Spot e) into.Add(new Thing { label = "Eat", x = e.x, z = e.z, y = e.y, lv = e.lv, r = 1.3f, time = 2, then = () => { foot.hp = MathF.Min(100, foot.hp + 40); foot.st = 100; hud.Say("Home food", 2); } });
        }
    }
    // Other people's houses are locked. A door gives way to three good kicks, and that is heard
    Room kicked; int kicks; bool toldLock;
    bool Welcome(Room r) => HOUSES.Any(h => save.homes.Contains(h.id) && rooms.Find(h.kind, h.x, h.z) == r) || run != null && (loot.claims.Contains(r) || goal is var (gx, gz) && Hd(gx, gz, r.ax, r.az) < 16);
    void Burgle(List<Thing> into)
    {
        if (!foot.active) return; foreach (var v in rooms.live)
        {
            var r = v; if (!r.home || !r.ready || Hd(r.ax, r.az, foot.x, foot.z) > 14) continue;
            if (r == rooms.inside) { if (r.broken && !r.looted && r.spots.Find(s => s.kind is "lie" or "sit") is Spot s) { var side = r.World(r.Local(s.x, s.z).X * 0.5f, r.Local(s.x, s.z).Y * 0.8f); into.Add(new Thing { label = "Take the valuables", x = side.X, z = side.Y, y = s.y, lv = s.lv, r = 2, time = 2.4f, then = () => { r.looted = true; loot.Swag(300 + U.R.Next(12) * 100 + (r.up > 0 ? 900 : 0)); hud.Say("It is yours when nobody is looking for you any more", 3); } }); } continue; }
            if (r.broken || Welcome(r) || HOUSES.Any(h => rooms.Find(h.kind, h.x, h.z) == r)) continue; var f = r.Front(0.55f); if (Hd(f.X, f.Y, foot.x, foot.z) > 2.2f) continue; if (!toldLock) { toldLock = true; hud.Say("Locked. You can break in, but somebody may hear it and call the police", 4); }
            into.Add(new Thing { label = kicked == r && kicks > 0 ? $"Kick the door, {3 - kicks} more" : "Break in", x = f.X, z = f.Y, y = land.Foot(f.X, f.Y), r = 1.5f, then = () => Kick(r, f) });
        }
    }
    void Kick(Room r, Vector2 f)
    {
        if (foot.busy != null || foot.act != null || r.broken) return; if (kicked != r) { kicked = r; kicks = 0; } var d = r.World(r.dx, 0); foot.yaw = MathF.Atan2(d.X - foot.x, d.Y - foot.z); foot.Attack(new(), foot.yaw, true, new()); kicks++; offerT = 0.5f; audio.Play("bump", 0.9f); rig.shake = MathF.Max(rig.shake, 0.05f); Buzz(35);
        if (kicks < 3) return; kicks = 0; r.broken = true; r.looted = false; audio.Play("crash", 0.5f); rig.shake = MathF.Max(rig.shake, 0.1f); hud.Say("The door is open", 2); police.Crime("house", foot.x, foot.z);
    }
    void Sleep(House h)
    {
        if (police.level > 0) { hud.Say("You cannot sleep with the police outside", 3); return; } save.home = h.id; save.Write(); string next = hud.opt["Time"] != "Auto" ? "You slept" : weather.At is > 0.45f and < 0.94f ? "Morning" : "Night"; board.Fade(next, "The game is saved", () => { foot.hp = foot.st = 100; weather.Skip(next == "Morning" ? "day" : "night"); });
    }
    Page HousePage(House h) { var p = new Page { title = h.name, sub = $"{Save.Rs(h.price)}     You have {Save.Rs(save.money)}", body = $"{h.note}. Sleep here to get your health back and to change day into night. If you are beaten or arrested, you wake up here and not at the start.", wide = 640 }; p.rows.Add(new Row { name = "Vehicles you can keep", right = $"{Slots} now, {Slots + h.slots} with this home" }); p.buttons.Add(("Buy it", () => { if (!loot.Spend(h.price)) return; save.homes.Add(h.id); save.home = h.id; save.Write(); audio.Play("bell"); offersFor = null; board.Shut(); hud.Say("The door is open. Welcome home", 4); }, true)); p.buttons.Add(("Not now", () => board.Shut(), false)); p.back = () => board.Shut(); return p; }
    // Where the player starts again after a bad day
    (float x, float z, float yaw) Wake() { if (HOUSES.FirstOrDefault(h => h.id == save.home) is House h) { var f = rooms.Find(h.kind, h.x, h.z).Front(); return traffic.Slot(f.X, f.Y, 60, new(), Mine.kind); } return (land.spawn.X, land.spawn.Z, land.spawn.Y); }
}
