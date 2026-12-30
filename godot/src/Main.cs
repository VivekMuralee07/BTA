using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Threading.Tasks;
namespace Namma;

public partial class Main : Node3D
{
    Weather weather; string[] args; Hud hud; Land land; Fleet fleet; Car car; Traffic traffic; Crowd crowd; Walkers walkers; Foot foot; Rig rig; Glow glow; Node3D town, stage; bool ready; float far = 450, near = 150, budget = 16.7f; readonly List<Veh> threats = new(); int frames; float statT, scale = 1, slow, fast; string gfx; double simMs; readonly List<Veh> close = new();
    string Arg(string k) { int i = Array.IndexOf(args, "--" + k); return i < 0 ? null : i + 1 < args.Length ? args[i + 1] : ""; }
    public override async void _Ready()
    {
        args = OS.GetCmdlineUserArgs(); if (Arg("bake") != null) { try { Bake.Town(); } catch (Exception e) { GD.PrintErr(e); } GetTree().Quit(); return; }
        GetTree().QuitOnGoBack = false; var layer = new CanvasLayer(); AddChild(layer); hud = new Hud(); layer.AddChild(hud); try { await Start(); } catch (Exception e) { GD.PrintErr(e); hud.loading = "Something went wrong: " + e.Message; if (args.Length > 0) GetTree().Quit(1); }
    }
    async Task Show(string what, float k) { hud.loading = what; hud.load = k; for (int i = 0; i < 2; i++) await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame); }
    async Task Start()
    {
        var t0 = Time.GetTicksMsec(); await Show("Reading the map", 0.05f); string place = Arg("bare") != null ? "res://main.tscn" : "res://gen/town.scn"; ResourceLoader.LoadThreadedRequest(place, "", true); land = await Task.Run(() => new Land()); stage = new Node3D(); weather = new Weather(this);
        var got = new Godot.Collections.Array(); while (ResourceLoader.LoadThreadedGetStatus(place, got) == ResourceLoader.ThreadLoadStatus.InProgress) { hud.load = 0.1f + 0.5f * (float)got[0]; hud.loading = "Building the streets"; await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame); }
        if (Arg("shot") != null) weather.Env.Sky.ProcessMode = Sky.ProcessModeEnum.Realtime; town = Arg("bare") != null ? new Node3D() : ((PackedScene)ResourceLoader.LoadThreadedGet(place)).Instantiate<Node3D>(); await Show("Planting the trees", 0.65f); AddChild(town); AddChild(stage); await Show("Starting the engines", 0.75f); fleet = new Fleet(stage); traffic = new Traffic(land, fleet, stage); await Show("People are coming out", 0.85f); crowd = new Crowd(stage); walkers = new Walkers(land, crowd, traffic.signals); foot = new Foot(land, crowd); rig = new Rig(land, stage); car = new Car(land, stage); glow = new Glow(land, stage);
        car.Use(new Veh { k = fleet.kinds["car"], paint = Fleet.Lin("#b01217"), x = land.spawn.X, z = land.spawn.Z, yaw = land.spawn.Y }); Roads(); Wire(); Options(); weather.Set(Arg("time") ?? null, Arg("sky") ?? null, true); if (Arg("at") is string at) { var a = at.Split(',').Select(float.Parse).ToArray(); car.v.x = a[0]; car.v.z = a[1]; car.v.yaw = a[2]; car.Use(car.v); }
        traffic.Populate(car.v.x, car.v.z, car.v.yaw); walkers.Populate(car.v.x, car.v.z, car.v.yaw); RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true); hud.playing = ready = true; live = 0; hud.device = $"{RenderingServer.GetVideoAdapterName()} · {RenderingServer.GetVideoAdapterApiVersion()} · {RenderingServer.GetCurrentRenderingMethod()} · version {ProjectSettings.GetSetting("application/config/version")}"; GD.Print("ready in ", Time.GetTicksMsec() - t0, " ms; ", traffic.moving.Count, " vehicles, ", walkers.list.Count, " people, lanes ", traffic.lanes.Count, ", signals ", traffic.signals.sites.Count); if (Arg("sim") is string sim) Simulate(float.Parse(sim)); if (Arg("walk") != null) { Door(); } if (!foot.active) hud.Say("Left stick steers. Right stick: up to go, down to brake", 6);
    }
    void Roads()
    {
        using var d = System.Text.Json.JsonDocument.Parse(Godot.FileAccess.GetFileAsBytes("res://data/names.json")); var names = d.RootElement.GetProperty("names"); var ids = Land.Nums(d.RootElement.GetProperty("roads")); int town = land.map.GetProperty("roads").GetArrayLength(), n = 0;
        void Add(System.Text.Json.JsonElement f, int cls, int id) { var a = Land.Nums(f); var p = new Vector2[a.Length / 2]; for (int i = 0; i < p.Length; i++) p[i] = new(a[i * 2] / 100, a[i * 2 + 1] / 100); var min = p.Aggregate((x, y) => x.Min(y)); var max = p.Aggregate((x, y) => x.Max(y)); hud.map.roads.Add((p, cls, id >= 0 && id < ids.Length && ids[id] > 0 ? names[(int)ids[id] - 1].GetString() : "", new Rect2(min, max - min))); }
        foreach (var r in land.net.GetProperty("roads").EnumerateArray()) { Add(r[5], r[2].GetInt32(), n < town ? n : -1); n++; } n = 0; foreach (var r in land.map.GetProperty("narrow").EnumerateArray()) Add(r[3], 0, town + n++);
    }
    void Wire()
    {
        hud.onDoor = Door; hud.onReset = () => { if (!foot.active) traffic.Leave(car.v); foot.Stop(); car.Use(new Veh { k = fleet.kinds["car"], paint = Fleet.Lin("#b01217"), x = land.spawn.X, z = land.spawn.Z, yaw = land.spawn.Y }); car.Show(true); rig.snap = true; hud.walking = false; traffic.Populate(land.spawn.X, land.spawn.Z, land.spawn.Y); walkers.Populate(land.spawn.X, land.spawn.Z, land.spawn.Y); }; hud.onChange = Options;
        car.onCrash = (x, z, dv) => { rig.shake = MathF.Min(0.6f, dv * 0.05f); if (dv > 2) Input.VibrateHandheld((int)MathF.Min(220, 30 + dv * 14)); }; car.onLand = v => rig.shake = MathF.Min(0.35f, v * 0.03f); traffic.onSpill = b => walkers.Drop(b, b.x + MathF.Cos(b.yaw) * b.fall, b.z - MathF.Sin(b.yaw) * b.fall, true); foot.onHit = v => { rig.shake = 0.4f; Input.VibrateHandheld(120); };
    }
    bool Free(float x, float z, float r) => !land.walls.Blocked(x, z, r) && !traffic.moving.Any(v => U.Hyp(v.x - x, v.z - z) < v.k.hw + 0.7f);
    void Door()
    {
        if (!foot.active)
        {
            if (MathF.Abs(car.speed) > 1.2f) { hud.Say("Stop first"); return; } var v = car.v; float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw), w = v.k.hw + 0.5f, l = v.k.hl + 0.6f; var spots = new[] { (-c * w, s * w), (c * w, -s * w), (-s * l, -c * l), (s * l, c * l) }; var at = spots[0]; foreach (var q in spots) if (Free(v.x + q.Item1, v.z + q.Item2, 0.3f)) { at = q; break; } // driver's side first: on the right in India
            traffic.Leave(v); foot.Start(v.x + at.Item1, v.z + at.Item2, v.yaw); rig.Glide(new(v.x, 0, v.z), new(foot.x, 0, foot.z)); hud.walking = true; hud.Release(); if (!toldWalk) { toldWalk = true; hud.Say("Left stick walks, push it fully to run. Right stick looks around", 5); }
        }
        else
        {
            var b = traffic.Nearest(foot.x, foot.z, 1.9f); if (b == null) return; if (U.Hyp(b.vx, b.vz) > 2.5f) { hud.Say("It is moving too fast"); return; } if (b.traffic) { float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw); walkers.Drop(b, b.x - c * (b.k.hw + 0.7f), b.z + s * (b.k.hw + 0.7f), false); } bool taken = b != car.v && !b.driven; traffic.Take(b); foot.Stop(); rig.Glide(new(foot.x, 0, foot.z), new(b.x, 0, b.z)); car.Use(b); car.Show(true); b.driven = true; if (taken) hud.Say(b.k.name switch { "suv" => "An SUV. Not yours", "auto" => "An auto. Not yours", "bus" => "A whole bus", "police" => "A police car. Brave", "bike" or "moto" => "A two-wheeler. Not yours", _ => "This car is not yours" }); hud.walking = false; hud.Release();
        }
    }
    static readonly string[] LEVEL = { "Low", "Medium", "High", "Ultra" };
    void Options()
    {
        gfx = Arg("gfx") ?? hud.opt["Graphics"]; int q = Array.IndexOf(LEVEL, gfx); var vp = GetViewport(); var e = weather.Env; far = new[] { 260f, 360, 450, 560 }[q]; near = new[] { 90f, 120, 150, 200 }[q]; Look.Ranges(town, far, near, new[] { 42f, 60, 75, 100 }[q]); scale = new[] { 0.55f, 0.7f, 0.85f, 1f }[q]; vp.Scaling3DMode = Viewport.Scaling3DModeEnum.Fsr; vp.Scaling3DScale = scale; vp.FsrSharpness = 0.35f; vp.Msaa3D = q >= 2 ? Viewport.Msaa.Msaa2X : Viewport.Msaa.Disabled; vp.ScreenSpaceAA = q == 1 ? Viewport.ScreenSpaceAAEnum.Fxaa : Viewport.ScreenSpaceAAEnum.Disabled;
        e.SsaoEnabled = q >= 2; e.SsilEnabled = q == 3; RenderingServer.EnvironmentSetSsaoQuality(q == 3 ? RenderingServer.EnvironmentSsaoQuality.Medium : RenderingServer.EnvironmentSsaoQuality.Low, true, 0.5f, 2, 50, 300); e.GlowEnabled = true; weather.Ssr = q >= 2; weather.Shafts = q == 3; weather.Sun.DirectionalShadowMode = q == 0 ? DirectionalLight3D.ShadowMode.Parallel2Splits : DirectionalLight3D.ShadowMode.Parallel4Splits; weather.Sun.DirectionalShadowMaxDistance = new[] { 60f, 110, 160, 220 }[q]; RenderingServer.DirectionalShadowAtlasSetSize(new[] { 2048, 2048, 4096, 4096 }[q], q == 3); RenderingServer.DirectionalSoftShadowFilterSetQuality(q == 0 ? RenderingServer.ShadowQuality.Hard : q == 3 ? RenderingServer.ShadowQuality.SoftMedium : RenderingServer.ShadowQuality.SoftLow); glow.most = new[] { 0, 5, 10, 16 }[q]; vp.MeshLodThreshold = new[] { 4f, 2.5f, 1.5f, 1 }[q];
        weather.Set(hud.opt["Time"].ToLower(), hud.opt["Weather"].ToLower()); int m = Array.IndexOf(new[] { "Few", "Normal", "Many" }, hud.opt["People and traffic"]); traffic.target = new[] { 40, 90, 140 }[m]; walkers.target = new[] { 25, 60, 110 }[m]; RenderingServer.ViewportSetMeasureRenderTime(vp.GetViewportRid(), true); slow = fast = 0; int fps = int.Parse(hud.opt["Frames a second"]); Engine.MaxFps = fps; budget = 1000f / fps; crowd.Shade = new[] { 0f, 18, 28, 45 }[q];
    }
    float Ex => Arg("idle") != null ? land.spawn.X : foot.active ? foot.x : car.v.x; float Ez => Arg("idle") != null ? land.spawn.Z : foot.active ? foot.z : car.v.z; float Eyaw => foot.active ? rig.yaw : car.v.yaw;
    void Sim(Wheel w, (float x, float y, bool run) go, float dt)
    {
        land.Slick = weather.Wet; if (!foot.active) car.Step(w, dt); threats.Clear(); foreach (var b in traffic.moving) threats.Add(b); if (!foot.active) threats.Add(car.v); (float, float)? me = foot.active ? (foot.x, foot.z) : null;
        if (foot.active) { close.Clear(); close.AddRange(traffic.moving); traffic.Around(foot.x, foot.z, b => close.Add(b)); foot.Step(go.x, go.y, go.run, rig.yaw, close, walkers.list, dt); }
        traffic.foot = me; traffic.walkers = walkers.onRoad; traffic.Step(car.v, !foot.active, Ex, Ez, Eyaw, dt); walkers.Step(dt, Ex, Ez, Eyaw, threats, me);
    }
    public override void _PhysicsProcess(double dt) { if (ready && !hud.menu) try { Rules(dt); } catch (Exception e) { Oops(e); } }
    void Rules(double dt)
    {
        var t = Time.GetTicksUsec(); var w = hud.Read((float)dt); var go = hud.walking ? hud.Go((float)dt) : default; if (Arg("drive") != null) w.gas = 0.6f; if (Arg("walk") != null) go = (0, -0.7f, false); Sim(w, go, (float)dt); simMs += (Time.GetTicksUsec() - t) / 1000.0;
    }
    float live; bool toldWalk, told; // seconds of play
    // On a phone nobody sees the log, so a mistake is written on the screen
    void Oops(Exception e) { GD.PrintErr(e); if (args.Length > 0) { ready = false; GetTree().Quit(1); } else if (!told) { told = true; hud.Say("Problem: " + e.Message + " " + (e.StackTrace ?? "").Split('\n')[0].Trim(), 20); } }
    public override void _Process(double d) { if (ready) try { Draw(d); } catch (Exception e) { Oops(e); } }
    void Draw(double d)
    {
        live += (float)d; float dt = MathF.Min(0.1f, (float)d), a = hud.menu ? 1 : (float)Engine.GetPhysicsInterpolationFraction(); if (!hud.menu) weather.Step(dt); weather.Apply(); car.Render(a, weather.Lamp, !foot.active); float look = hud.look; hud.look = 0;
        crowd.Begin(dt, rig.cam.GlobalPosition); if (foot.active) { foot.Render(a, dt); rig.Walk(foot.At, foot.yaw, foot.v, look, dt); } else rig.Drive(car.At, car.Yaw, car.speed, look, dt, car.v.k.name == "bus" ? 1 : 0); if (Arg("eye") is string ev) { var q = ev.Split(',').Select(float.Parse).ToArray(); rig.cam.Position = new(q[0], q[1], q[2]); rig.cam.Rotation = new(q[4], q[3], 0); rig.cam.Fov = 62; } var eye = rig.cam.GlobalPosition; car.Show(!foot.active); traffic.Render(eye, a, MathF.Max(250, far * 0.72f)); walkers.Render(eye, traffic.moving); crowd.End(); weather.Air(land.Open(eye.X, eye.Z), eye.Y, far); glow.Update(eye, -rig.cam.GlobalBasis.Z, weather, traffic.moving, car.v, !foot.active, dt);
        hud.speed = car.speed; hud.health = foot.active ? foot.hp : car.health; hud.map.at = new(Ex, Ez); hud.map.yaw = foot.active ? rig.yaw : car.v.yaw; frames++; statT += (float)d; if (statT > 0.5f) Stats(); Shot();
    }
    void Stats()
    {
        var vp = GetViewport().GetViewportRid(); double gpu = RenderingServer.ViewportGetMeasuredRenderTimeGpu(vp), cpu = RenderingServer.ViewportGetMeasuredRenderTimeCpu(vp); float fps = frames / statT; hud.stats = $"{fps:0} fps · {gfx} {GetViewport().Scaling3DScale * 100:0}%\ngraphics {gpu:0.0} ms · drawing {cpu:0.0} ms · game {simMs / frames:0.0} ms\n{Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame):0} draws · {Performance.GetMonitor(Performance.Monitor.RenderTotalPrimitivesInFrame) / 1e6:0.0} M triangles"; hud.street = hud.map.Street(); var b = foot.active ? traffic.Nearest(foot.x, foot.z, 1.9f) : null; hud.canDoor = !foot.active ? MathF.Abs(car.speed) < 3 : b != null; hud.doorText = !foot.active ? "Get out" : b != null && b.traffic ? "Take it" : "Get in";
        // Too slow for a while: draw fewer points. Comfortable for a while: draw more again.
        if (Arg("shot") == null && Arg("sim") == null && !hud.menu && live > 8) { var v = GetViewport(); double game = simMs / frames; if (gpu <= 0.01) gpu = fps < 900 / budget ? MathF.Max(0, 1000 / fps - (float)game) : budget * 0.7; /* no meter: go by the frame rate */ if (fps < 900 / budget && gpu > budget * 0.8) { slow += statT; fast = 0; if (slow > 2 && v.Scaling3DScale > scale * 0.62f) { v.Scaling3DScale = MathF.Max(scale * 0.62f, v.Scaling3DScale - scale * 0.08f); slow = 0; } else if (slow > 5) { int q = Array.IndexOf(LEVEL, gfx); if (q > 0) { hud.Set("Graphics", LEVEL[q - 1]); hud.Say($"Running slowly, so graphics are now {LEVEL[q - 1]}", 4); } } } else if (gpu < budget * 0.62 && v.Scaling3DScale < scale) { fast += statT; slow = 0; if (fast > 6) { v.Scaling3DScale = MathF.Min(scale, v.Scaling3DScale + scale * 0.08f); fast = 0; } } else slow = fast = 0; } frames = 0; statT = 0; simMs = 0;
    }
    int shotN; void Shot() { if (Arg("shot") is not string f) return; int want = Arg("frames") is string s ? int.Parse(s) : 4; if (Arg("menu") != null) hud.menu = true; if (++shotN < want) return; GetViewport().GetTexture().GetImage().SavePng(f); GD.Print("draws ", Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame), " tris ", Performance.GetMonitor(Performance.Monitor.RenderTotalPrimitivesInFrame), " vram ", Performance.GetMonitor(Performance.Monitor.RenderVideoMemUsed) / 1e6); OS.Kill(OS.GetProcessId()); }

    // Runs the game's rules without drawing, driving by itself along the lanes, and reports anything odd
    void Simulate(float seconds)
    {
        ready = false; const float dt = 1 / 60f; int n = (int)(seconds * 60), crashes = 0, hardest = 0, bad = 0, knocked = 0, spills = 0; float dist = 0, top = 0, worst = 0; car.onCrash = (_, _, dv) => { crashes++; hardest = Math.Max(hardest, (int)dv); GD.Print($"  bump {dv:0.0} at {car.v.x:0},{car.v.z:0} speed {car.speed:0.0}"); }; walkers.onKnock = (_, _) => knocked++; var sp = traffic.onSpill; traffic.onSpill = b => { spills++; sp(b); }; Lane lane = null; int at = 1; { float bd = 1e9f; var me = new Vector2(car.v.x, car.v.z); foreach (var l in traffic.lanes) for (int q = 1; q < l.line.Length; q++) { float d = Geometry2D.GetClosestPointToSegment(me, l.line[q - 1], l.line[q]).DistanceTo(me) + (MathF.Abs(U.Wrap(U.YawOf(l.line[q - 1], l.line[q]) - car.v.yaw)) > 1 ? 99 : 0); if (d < bd) { bd = d; lane = l; at = q; } } } var watch = System.Diagnostics.Stopwatch.StartNew(); var moved = new Dictionary<Veh, float>();
        for (int i = 0; i < n; i++)
        {
            var me = new Vector2(car.v.x, car.v.z); while (at < lane.line.Length && lane.line[at].DistanceTo(me) < 7) at++; if (at >= lane.line.Length) { var next = traffic.lanes.Where(l => l.start == lane.end).ToList(); if (next.Count > 0) { lane = U.Pick(next); at = 0; } else at = lane.line.Length - 1; } var to = lane.line[at]; float err = U.Wrap(MathF.Atan2(to.X - me.X, to.Y - me.Y) - car.v.yaw); var w = new Wheel { steer = U.Clamp(-err * 1.6f, -1, 1), gas = MathF.Abs(car.speed) < (MathF.Abs(err) > 0.4f ? 5 : 12) ? 0.8f : 0, brake = MathF.Abs(car.speed) > 14 ? 0.5f : 0 };
            float hs = MathF.Sin(car.v.yaw), hc = MathF.Cos(car.v.yaw); foreach (var b in traffic.moving) { float bx = b.x - car.v.x, bz = b.z - car.v.z, bf = bx * hs + bz * hc; if (bf > 0 && bf < 6 + car.speed * 1.4f && MathF.Abs(bx * hc - bz * hs) < 2) { w.gas = 0; w.brake = 1; if (car.speed < 0.6f) w.brake = 0; w.hand = 1; } } var t = watch.Elapsed.TotalMilliseconds; float ox = car.v.x, oz = car.v.z; if (Arg("idle") != null) { car.v.x = 1500; car.v.z = 1200; w = default; } Sim(w, default, dt); worst = MathF.Max(worst, (float)(watch.Elapsed.TotalMilliseconds - t)); dist += U.Hyp(car.v.x - ox, car.v.z - oz); top = MathF.Max(top, car.speed); if (!float.IsFinite(car.v.x + car.v.y + car.v.yaw + car.heave) || traffic.moving.Any(b => !float.IsFinite(b.x + b.z + b.yaw)) || walkers.list.Any(p => !float.IsFinite(p.x + p.z + p.y))) { bad++; break; } if (i % 3600 == 3599) { int N(float r) => traffic.moving.Count(b => U.Hyp(b.x - Ex, b.z - Ez) < r); GD.Print($"  minute {i / 3600 + 1} at {Ex:0},{Ez:0}: {traffic.moving.Count} moving, {N(60)} within 60 m, {N(120)} within 120 m, rolling {traffic.moving.Count(b => b.v > 1 && U.Hyp(b.x - Ex, b.z - Ez) < 120)}; lost in view {traffic.lostSeen}, stuck {traffic.lostStuck}, dead end {traffic.lostEnd}"); } foreach (var b in traffic.moving) moved[b] = moved.GetValueOrDefault(b) + U.Hyp(b.vx, b.vz) * dt;
        }
        GD.Print($"sim {seconds}s: {watch.Elapsed.TotalMilliseconds / n:0.00} ms a step (worst {worst:0.0}), drove {dist:0} m, top {top * 3.6f:0} km/h, crashes {crashes}, health {car.health:0}, spills {spills}, knocked {knocked}, vehicles {traffic.moving.Count} of which driving {traffic.moving.Count(b => b.mode == Mode.Drive)}, standing {traffic.moving.Count(b => b.v < 0.1f)}, mean trip {moved.Values.DefaultIfEmpty().Average():0} m, people {walkers.list.Count}, in walls {walkers.list.Count(p => land.walls.Blocked(p.x, p.z, 0.12f, 0.4f))}, NaN {bad}");
        foreach (var g in traffic.moving.GroupBy(b => b.v > 0.1f ? "moving" : b.held ? "at a signal" : b.wait > 10 ? "stuck" : "waiting")) GD.Print("  ", g.Key, " ", g.Count(), " ", string.Join(" ", g.Take(6).Select(b => $"{b.k.name}@{b.x:0},{b.z:0} w{b.wait:0}"))); foreach (var g in traffic.moving.GroupBy(b => b.why.Split(" wait")[0]).OrderByDescending(g => g.Count())) GD.Print($"  why {g.Key}: {g.Count()} mean lag {g.Average(b => b.lag):0} mean wait {g.Average(b => b.wait):0} e.g. {string.Join(" ", g.OrderByDescending(b => b.wait).Take(3).Select(b => $"{b.x:0},{b.z:0}"))}"); GD.Print($"  me {car.v.x:0},{car.v.z:0}"); Door(); float fx = foot.x, fz = foot.z; for (int i = 0; i < 300; i++) Sim(default, (MathF.Sin(i * 0.01f), -1, i > 120), dt); GD.Print($"walk: {U.Hyp(foot.x - fx, foot.z - fz):0.0} m, y {foot.y:0.00}, in wall {land.walls.Blocked(foot.x, foot.z, 0.2f, 0.4f)}"); GetTree().Quit();
    }
}

// How far each kind of thing is drawn
public static class Look
{
    public static void Ranges(Node3D town, float far, float near, float wood = 75)
    {
        void Set(string role, float from, float to) { var g = town.GetNodeOrNull(role); if (g == null) return; foreach (var c in g.GetChildren()) if (c is GeometryInstance3D q) { q.VisibilityRangeBegin = from; q.VisibilityRangeEnd = to; } }
        Set("cell", 0, far + 70); Set("detail", 0, near + 60); Set("tree", 0, wood); Set("side", wood, far * 1.4f + 60); Set("wild", 0, near + 80); Set("land", 0, 620); Set("landfar", 620, 0); Set("road", 0, far * 2.4f); Set("lane", 0, near + 110);
    }
}
