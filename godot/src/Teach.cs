using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// The first minutes: a ring round the control to use next and one line of help. It moves on when the player has really done it. Also the help and the credits pages.
public partial class Main
{
    sealed record Lesson(string text, string spot, Vector2 pull, Func<bool> done, Func<bool> ready = null, Func<string> more = null);
    List<Lesson> lessons; int lesson = -1; float lessonT, restT; (float x, float z, float yaw) from; bool seen; public bool Teaching => lesson >= 0;
    bool Taught => save.flags.ContainsKey("taught") || save.earned > 0 || save.stars.Count > 0;
    void Teach()
    {
        bool Open() { if (atlas.Visible) seen = true; return seen && !atlas.Visible; } bool Read() { if (board.Busy) seen = true; return seen && !board.Busy; }
        lessons = new()
        {
            new("Push the right stick up to drive", "right", Vector2.Up, () => car.speed > 4, () => !foot.active),
            new("Turn with the left stick", "left", Vector2.Right, () => MathF.Abs(U.Wrap(car.v.yaw - from.yaw)) > 0.4f && MathF.Abs(car.speed) > 1, () => !foot.active),
            new("Pull the right stick down to stop. Keep holding it to go backwards", "right", Vector2.Down, () => MathF.Abs(car.speed) < 0.6f && lessonT > 0.6f, () => !foot.active),
            new("Tap here to get out", "door", default, () => foot.active, () => !foot.active),
            new("Walk with the left stick. Push it all the way to run", "left", Vector2.Up, () => foot.active && U.Hyp(foot.x - from.x, foot.z - from.z) > 6, () => foot.active),
            new("Look around with the right stick, or drag a finger across the picture", "right", Vector2.Right, () => foot.active && MathF.Abs(U.Wrap(rig.yaw - from.yaw)) > 0.8f && lessonT > 1, () => foot.active),
            new("Go up to your car and get in. It is the green dot on the small map", "door", default, () => !foot.active, () => foot.active, () => hud.canDoor && hud.doorText == "Get in" ? "Tap here to get in" : null),
            new("Tap the small map to see the whole town. Tap a place there and a blue line leads you to it", "map", default, Open),
            new("Missions, side jobs and heists are in this book. Have a look", "book", default, Read),
        };
        lesson = -1; Next();
    }
    void Next()
    {
        do lesson++; while (lesson < lessons.Count && lessons[lesson].ready is { } r && !r()); lessonT = 0; seen = false; from = (Ex, Ez, foot.active ? rig.yaw : car.v.yaw); if (lesson < lessons.Count) return; Finish("That is all you need. The town is yours");
    }
    void Finish(string say) { lesson = -1; hud.coach = null; save.flags["taught"] = "1"; save.Write(); if (say != null) { hud.Say(say, 5); audio.Play("bell", 0.6f); } }
    void Lessons(float dt)
    {
        if (!Teaching) return; if (run != null) { Finish(null); return; } var l = lessons[lesson]; lessonT += dt; bool done = l.done(); if ((restT -= dt) > 0) { hud.coach = null; return; }
        if (done) { audio.Play("bell", 0.35f, 1.5f); restT = 0.5f; Next(); hud.coach = null; return; } if (l.ready is { } r && !r() && lessonT > 1.5f) { Next(); return; } // got out early, or got in again: go on from there
        hud.coach = Still || film != null || police.level > 0 || over > 0 ? null : (l.more?.Invoke() ?? l.text, l.spot, l.pull, lesson, lessons.Count);
    }
    Page HelpPage(int tab)
    {
        var p = new Page { title = "Help", wide = 860, back = () => board.Shut() }; var names = new[] { "Driving", "On foot", "Police", "Money and work", "Missions", "This phone" }; for (int i = 0; i < names.Length; i++) { int k = i; p.tabs.Add((names[i], () => board.Open(() => HelpPage(k)), i == tab)); } void R(string a, string b) => p.rows.Add(new Row { name = a, note = b });
        if (tab == 0) { R("Right stick up", "Go. Push further to go faster"); R("Right stick down", "Brake, then backwards"); R("Left stick", "Steer"); R("P", "Hand brake. Hold it in a corner to slide"); R("VIEW", "Look out from the driver’s seat. Tap again to see the vehicle from behind"); R("Get out", "Shows when you are slow enough"); R("HORN", "People and vehicles ahead take notice, and a cow may think about moving"); R("Damage", "A battered car smokes and slows down. The garage repairs it"); }
        else if (tab == 1) { R("Left stick", "Walk. All the way to run, until you are out of breath"); R("Right stick, or drag", "Look around"); R("HIT and BLOCK", "Show when somebody is near. Tap for a quick punch, hold for a heavy one"); R("DUCK", "Behind a wall or a vehicle you are safe until you shoot"); R("AIM", "With a gun in hand: looks over the shoulder. Drag on the right, or on FIRE itself, to move the sights. They turn red on a person. Tap again to stop"); R("FIRE and LOAD", "Show when you hold a gun. Tap the gun name on the right for the list of weapons"); R("Shops and public places", "Open to everybody. Walk in"); R("The metro", "Walk up the purple stairs of a station. Buy a ticket at the counter, go through a gate, then up to the platform. Sit down inside, or stand. VIEW changes what you see on the ride"); R("The city of the future", "Pods fly in lanes over the roads, and police drones light you up during a chase. Settings, City: Today brings the old look back"); R("Flying a pod", "Pods stand at blue rings on the ground, F on the map, and on the landing decks of the towers: a lift at the foot takes you up. GO flies on, UP and DOWN change height, and it stands still when you let go. To get out, land first"); R("Police drones", "Two lamps or more bring them. Get under a roof, or bring them down with any gun. The stun gun does it with one shot"); R("Scanner and scout drone", "From the garage shop. SCAN shows people through walls for a few seconds. SCOUT sends out a small drone that marks guards, and BEEP draws them to it"); R("Helpers", "The robots in shops and homes do no harm"); R("Other people’s houses", "Locked. Kick the door in to get inside. Neighbours may call the police"); R("The round button on the right", "Opens doors, takes things, talks to people, gets into vehicles, climbs low walls and fences"); R("Health", "Tap the bar under the small map to use a medical kit"); }
        else if (tab == 2) { R("Three lamps", "More lamps, more police. Theft, fights, guns and running people over bring them"); R("Red and blue", "They can see you. Get out of sight and stay there"); R("Grey", "They are searching. Keep away and wait it out"); R("Being arrested", "Standing still beside an officer. Move away before the bar is full"); R("Money in the bag", "Stolen money is yours only when the police have lost you"); }
        else if (tab == 5)
        {
            p.rows.Add(new Row { text = true, name = $"How the game runs here, minute by minute. Play for 10 minutes, open this page, take a screenshot and send it. Graphics {gfx}, city {hud.opt["City"]}, limit {pace}, screen {screenHz:0} Hz" }); if (log.Count == 0) p.rows.Add(new Row { text = true, name = "Nothing yet. Play for a minute first" }); foreach (var g in log.Select((m, i) => (m, i)).TakeLast(15)) p.rows.Add(new Row { name = $"Minute {g.i + 1}:  {g.m.fps / g.m.n:0} frames a second", note = $"lowest {g.m.low:0}, graphics {g.m.gpu / g.m.n:0.0} ms, game {g.m.game / g.m.n:0.0} ms, sharpness {g.m.sharp * 100:0}%", right = g.m.cell > 0 ? $"{g.m.cell:0.0}°  step {g.m.warm}" : $"heat {g.m.heat * 100:0}%  step {g.m.warm}" });
        }
        else if (tab == 4)
        {
            R("Plan first", "The planning page has a map, the target’s day, several ways in, where you begin and what you carry"); R("Clothes are your key", "Knock somebody out, put on their clothes, and you may go where they may go. An orange cone on the ground means somebody who knows every face here: keep away"); R("The line at the top", "Where you are, what you wear, and whether you are allowed here. Red means that you are not"); R("A guard who warns you", "Walk away, or get out of sight. If you stay, they shoot");
            R("Bodies", "Drag them to a wardrobe or a crate. If somebody finds one, everybody looks for you"); R("Hiding", "Inside a wardrobe time runs faster. Wait there until your target comes"); R("Coins", "Throw one and the nearest guard goes to look"); R("Overhear", "People talk about things that you can use. Stand near and listen"); R("Five stars", "Nobody saw you, no body was found, nobody else died, and you never changed your suit");
        }
        else { R("The book", "Missions, side jobs, heists and the difficulty"); R("Gold rings", "Somebody has work for you. Walk up and talk"); R("The small map", "Tap it for the whole town. Tap a place to be led there"); R("Gun shops", "Marked W on the map. Tap a gun you do not own and the blue line leads to the nearest shop"); R("Garage", "Repairs, engines, paint, guns and medical kits"); R("In the city", "Sit, eat, dance, play darts, get a haircut or buy a shirt. Sellers stand along the roads, and one area has a festival each day"); R("Phone getting hot", "Options has Keep cool. Ray tracing and Ultra look best, but they make the most heat"); R("Homes", "Buy one on the map to sleep, change clothes, train and keep a car"); }
        p.buttons.Add(("Show me the controls", () => { board.Shut(); if (run != null) hud.Say("Finish your mission first", 3); else Teach(); }, true)); return p;
    }
    static IEnumerable<string> Wrapped(string text, int wide) { foreach (var line in text.Replace("\r", "").Split('\n')) { var now = ""; foreach (var w in line.Split(' ', StringSplitOptions.RemoveEmptyEntries)) { if (now.Length + w.Length + 1 > wide && now != "") { yield return now; now = ""; } now += now == "" ? w : " " + w; } yield return now; } }
    static List<string> licences; Page CreditsPage(int tab)
    {
        var p = new Page { title = "Credits", wide = 860, back = () => board.Shut() }; foreach (var (t, i) in new[] { ("Made with", 0), ("Privacy", 1), ("Licences", 2) }) { int k = i; p.tabs.Add((t, () => board.Open(() => CreditsPage(k)), i == tab)); } void R(string a, string b) => p.rows.Add(new Row { name = a, note = b }); void T(string t) { foreach (var l in Wrapped(t, 98)) p.rows.Add(new Row { name = l, text = true }); }
        if (tab == 0) { R("Map", "© OpenStreetMap contributors, Open Database License. openstreetmap.org/copyright"); R("Map extracts and building outlines", "Overture Maps Foundation; Google Open Buildings (CC BY 4.0); Microsoft ML Buildings (ODbL)"); R("Surfaces, skies, furniture and trees", "Poly Haven, CC0"); R("People and animals", "Microsoft Rocketbox, MIT licence"); R("Voices", "Made by a computer with Kokoro 82M and sherpa-onnx, Apache License 2.0. They belong to no real person"); R("Lettering on signs", "Baloo Tamma 2 and Poppins, SIL Open Font License 1.1"); R("Engine", "Godot Engine and .NET, MIT licence"); T("\nThe story, the people, the companies and the shops are made up. The town follows the real street map of Indiranagar, but buildings, rooms, the towers, the hills and the beach are invented. Nobody real is shown or meant."); }
        else if (tab == 1) T("This game collects nothing about you.\n\nIt has no adverts, no accounts, no purchases with real money and no trackers. It does not ask for the internet, your place, your camera, your contacts or your files, and it works without a connection.\n\nYour progress and your settings are kept in the game's own space on this phone. Removing the game removes them. If phone backup is on, Android may keep a copy in your own Google account; nobody else can see it.\n\nThe only permission it uses is vibration.");
        else { licences ??= Wrapped("GODOT ENGINE\n" + Engine.GetLicenseText() + "\n\n.NET RUNTIME\nCopyright (c) .NET Foundation and Contributors. MIT licence, same words as above.\n\nMICROSOFT ROCKETBOX\nCopyright (c) 2020 Microsoft. MIT licence, same words as above.\n\nINSIDE GODOT ENGINE\n" + string.Join("\n", Engine.GetCopyrightInfo().Select(q => { var parts = q["parts"].AsGodotArray().Select(v => v.AsGodotDictionary()).ToList(); return $"{q["name"]}: {string.Join("; ", parts.SelectMany(d => d["copyright"].AsStringArray()).Distinct().Select(c => "© " + c))}. {string.Join(", ", parts.Select(d => d["license"].AsString()).Distinct())}"; })) + "\n\n" + string.Join("\n\n", Engine.GetLicenseInfo().Select(q => $"{q.Key}\n{q.Value}")), 98).ToList(); foreach (var l in licences) p.rows.Add(new Row { name = l, text = true }); }
        return p;
    }

    // --teach 1: does what every lesson asks and says whether the lesson noticed
    void Lesson1()
    {
        ready = false; const float dt = 1 / 60f; police.idle = true; traffic.target = 0; Teach(); int bad = 0; var said = new List<string>();
        for (int k = 0; k < 9 && Teaching; k++)
        {
            int at = lesson; string text = lessons[at].text; int i = 0; bool Act(int n) { var w = default(Wheel); (float, float, bool) go = default; switch (at) { case 0: w.gas = 1; break; case 1: w.gas = 0.4f; w.steer = 0.6f; break; case 2: w.brake = 1; break; case 3: if (n == 40) Use(); break; case 4: go = (0, -1, true); break; case 5: rig.yaw += dt; break; case 6: if (n == 1) { foot.x = foot.px = car.v.x - MathF.Cos(car.v.yaw) * 1.5f; foot.z = foot.pz = car.v.z + MathF.Sin(car.v.yaw) * 1.5f; } if (n == 40) Use(); break; case 7: if (n == 30) hud.onMap(); if (n == 60) atlas.Shut(); break; case 8: if (n == 30) hud.onStory(); if (n == 60) board.Shut(); break; } Sim(w, go, dt); if (foot.active) rig.Walk(foot.At, foot.yaw, foot.v, 0, dt); Lessons(dt); return lesson != at; }
            while (i < 60 * 20 && !Act(++i)) { } bool ok = lesson != at; if (!ok) { bad++; Next(); } GD.Print($"{(ok ? "ok  " : "BAD ")} lesson {at + 1} after {i * dt:0.0} s: {text}");
        }
        GD.Print($"teach: {bad} bad, taught {save.flags.ContainsKey("taught")}, still on {Teaching}, last words '{hud.said}'"); foreach (int t in Enumerable.Range(0, 4)) GD.Print($"help {t}: {HelpPage(t).rows.Count} rows"); foreach (int t in Enumerable.Range(0, 3)) GD.Print($"credits {t}: {CreditsPage(t).rows.Count} rows"); Leave();
    }
}
