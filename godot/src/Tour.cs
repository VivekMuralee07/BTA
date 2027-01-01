using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Riding the metro: pick a station, sit in the train and watch the city go by, or skip to the end. And the birds over the town.
public partial class Main
{
    sealed class Journey { public int from, to; public float t, time, look; public Vector3 at; public bool ending, told; public Metro.Seat seat; } Journey trip; (float x, float z, float yaw)[] doors;
    (float x, float z, float yaw) Gate(int i) => (doors ??= land.metro.stns.Select(s => (s.Door.X, s.Door.Z, s.yaw + (s.dir > 0 ? 0 : MathF.PI))).ToArray())[i];
    Page Tickets(int from)
    {
        var M = land.metro; var p = new Page { title = M.stops[from].name + " metro", sub = "Be there at once. Or walk up the stairs and take the train yourself", wide = 660, back = () => board.Shut() }; for (int i = M.stops.Count - 1; i >= 0; i--) { int to = i; if (i == from) continue; int fare = 10 + 10 * Math.Abs(i - from); bool poor = save.money < fare; p.rows.Add(new Row { name = M.stops[i].name, note = $"{MathF.Abs(M.stops[i].d - M.stops[from].d) / 1000:0.0} km", right = Save.Rs(fare), off = poor, act = () => { board.Shut(); save.money -= fare; save.Write(); Board(from, to); } }); } return p;
    }
    void Board(int from, int to) { audio.Play("door", 0.7f); board.Fade("", "", () => { var M = land.metro; trip = new Journey { from = from, to = to, time = M.Time_(from, to), look = M.At(M.stops[from].d).yaw + (to < from ? MathF.PI : 0) + 0.35f }; Travel(0); M.Tick(0); M.Tick(0); Inside(); hud.Say("To " + M.stops[to].name + ". VIEW changes the seat, drag to look around", 4); }); }
    void Travel(float dt) { var M = land.metro; var r = trip; r.t += dt * 1.35f; var (d, v) = M.Along(r.from, r.to, r.t); bool back = r.to < r.from; M.Mine = (d, back, v); var (p, _) = M.At(d); r.at = new(p.X, Metro.TOP + 2, p.Y); if (!r.told && r.t > 4) { r.told = true; if (film == null && !voices.Talking) voices.Say("metro", $"Next station, {M.stops[r.to].name}. Doors will open on the left."); } if (r.t >= r.time && !r.ending) Alight(); }
    void Alight() { var r = trip; if (r == null || r.ending) return; r.ending = true; board.Fade("", "", () => { trip = null; land.metro.Mine = null; if (r.seat != null) r.seat.by = null; foot.unseen = false; var g = Gate(r.to); Put(g.x, g.z, g.yaw); hud.Say(land.metro.stops[r.to].name, 3); audio.Play("door", 0.6f); }); }
    // A seat by the window in the middle coach, among the others
    void Inside()
    {
        var M = land.metro; var r = trip; var t = M.trains[0]; if (!foot.active) { car.v.vx = car.v.vz = 0; traffic.Leave(car.v); hud.walking = true; hud.Release(); } foreach (var p in pax) if (p.t == t) p.w.over = true; full.Remove(t); foreach (var q in t.seats) q.by = null; r.seat = t.seats.Where(q => q.car == 1 && q.sit && q.at.X > 0).MinBy(q => MathF.Abs(q.at.Z - 1)); r.seat.by = this; var a = t.now[1] * r.seat.at; land.walls.Floor = 52; foot.Start(a.X, a.Z, Yaw(t.now[1]) + r.seat.yaw); land.walls.Floor = 0; foot.lv = 52; foot.y = foot.py = Metro.P; foot.Pose("sit2", a.X, a.Z, Yaw(t.now[1]) + r.seat.yaw, Metro.P); paxT = 0; coachView = 0; coachLook = 0;
    }
    // Looking out of a train you sit in. 0: you among the other passengers, 1: through your own eyes, 2: the train from outside
    int coachView; float coachLook, coachTilt, coachIdle; bool Seated => foot.active && foot.lv == 52 && foot.pose != null && foot.rag == null;
    void InCoach(float look, float up, float a, float dt)
    {
        if (land.metro.Aboard(foot.x, foot.z) is not var (t, k)) return; var T = Metro.Shown(t, k, a); var me = Metro.Into(t.now[k], foot.x, foot.z); int s = me.X > 0 ? 1 : -1; bool own = coachView == 1; if (look != 0 || up != 0) { coachLook = own ? U.Clamp(coachLook - look * 0.005f, -1.5f, 1.5f) : U.Wrap(coachLook - look * 0.005f); coachTilt = U.Clamp(coachTilt - up * 0.004f, -0.6f, 0.5f); coachIdle = 0; } else if ((coachIdle += dt) > 4) { coachLook *= 1 - U.Damp(0.8f, dt); coachTilt *= 1 - U.Damp(0.8f, dt); }
        float go = MathF.Min(1, t.v / 12), sway = (MathF.Sin(live * 2.1f) * 0.007f + MathF.Sin(live * 5.3f) * 0.003f) * go, hop = MathF.Sin(live * 11.7f) * 0.0025f * go; Vector3 eye = own ? new(s * 0.84f, Metro.FLOOR + 1.2f + hop, me.Z) : new(-s * 0.62f + sway, Metro.FLOOR + 1.6f + hop, me.Z + 2.05f), to = own ? new(-s, Metro.FLOOR + 1.3f, me.Z + 0.35f) : new(s * 1.0f, Metro.FLOOR + 1.12f, me.Z - 0.35f); var d = new Basis(Vector3.Up, coachLook) * (to - eye).Normalized(); d = (d + Vector3.Up * coachTilt).Normalized(); foot.unseen = own; rig.cam.LookAtFromPosition(T * eye, T * (eye + d), (T.Basis * new Vector3(sway * 1.5f, 1, 0)).Normalized()); rig.cam.Fov = own ? 72 : 68; rig.yaw = Yaw(T) + MathF.Atan2(d.X, d.Z); rig.snap = true; if (trip != null) trip.look = rig.yaw;
    }
    // From outside: the camera flies beside the train, and your finger turns it
    void Sit(float look, float dt) { var r = trip; float yaw = land.metro.At(land.metro.Mine.Value.d).yaw + (r.to < r.from ? MathF.PI : 0) + 0.35f; if (look != 0) { r.look = U.Wrap(r.look - look * 0.006f); rig.idle = 0; } else rig.idle += dt; if (rig.idle > 2.5f) r.look += U.Wrap(yaw - r.look) * U.Damp(0.7f, dt); var f = new Vector3(MathF.Sin(r.look), 0, MathF.Cos(r.look)); rig.cam.LookAtFromPosition(r.at - f * 34 + new Vector3(0, 11, 0), r.at + f * 14, Vector3.Up); rig.cam.Fov = 62; rig.snap = true; }

    // Kites circle high over the roofs, egrets cross the lake: one draw for all of them
    MultiMeshInstance3D birds; readonly Vector4[] flock = new Vector4[26]; float flap;
    void Birds(float dt, Vector3 eye)
    {
        if (birds == null) { var m = new SurfaceTool(); m.Begin(Mesh.PrimitiveType.Triangles); void T(params Vector3[] v) { foreach (var q in v) m.AddVertex(q); } foreach (int s in new[] { -1, 1 }) { T(new(0, 0, 0.16f), new(s * 0.34f, 0.07f, 0.12f), new(0, 0, -0.14f)); T(new(s * 0.34f, 0.07f, 0.12f), new(s * 0.3f, 0.05f, -0.12f), new(0, 0, -0.14f)); T(new(s * 0.34f, 0.07f, 0.12f), new(s * 0.8f, 0.02f, -0.12f), new(s * 0.3f, 0.05f, -0.12f)); } T(new(-0.05f, 0, 0.1f), new(0.05f, 0, 0.1f), new(0, -0.02f, 0.36f)); T(new(-0.04f, 0, -0.1f), new(0.04f, 0, -0.1f), new(-0.13f, 0, -0.42f)); T(new(0.04f, 0, -0.1f), new(0.13f, 0, -0.42f), new(-0.13f, 0, -0.42f)); var mesh = m.Commit(); mesh.SurfaceSetMaterial(0, new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled, VertexColorUseAsAlbedo = true }); birds = new() { Multimesh = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = mesh, InstanceCount = flock.Length }, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, CustomAabb = new Aabb(new(-9000, -10, -5000), new(12000, 300, 9000)) }; AddChild(birds); for (int i = 0; i < flock.Length; i++) flock[i] = new(eye.X + (U.Rnd() - 0.5f) * 500, 28 + U.Rnd() * 55, eye.Z + (U.Rnd() - 0.5f) * 500, U.Rnd() * MathF.Tau); }
        birds.Visible = weather.Lamp < 0.5f && weather.Wet < 0.6f && rooms.inside == null; if (!birds.Visible) return; flap += dt; for (int i = 0; i < flock.Length; i++)
        {
            var b = flock[i]; bool white = i % 13 > 8; float v = white ? 9 : 7, turn = white ? MathF.Sin(flap * 0.2f + i) * 0.12f : 0.22f + 0.1f * MathF.Sin(i * 2.4f); b.W += turn * dt; b.X += MathF.Sin(b.W) * v * dt; b.Z += MathF.Cos(b.W) * v * dt; if (U.Hyp(b.X - eye.X, b.Z - eye.Z) > 330) { float a = U.Rnd() * MathF.Tau; b.X = eye.X + MathF.Sin(a) * 300; b.Z = eye.Z + MathF.Cos(a) * 300; b.W = a + MathF.PI + U.Rnd() - 0.5f; }
            flock[i] = b; float beat = white ? MathF.Sin(flap * 9 + i * 2) * 0.55f : MathF.Sin(flap * 0.6f + i) > 0.6f ? MathF.Sin(flap * 12 + i) * 0.4f : 0.12f, s = white ? 0.9f : 1.15f; var basis = new Basis(Vector3.Up, b.W) * new Basis(Vector3.Back, white ? 0 : 0.28f); birds.Multimesh.SetInstanceTransform(i, new(new Basis(basis.X * s, basis.Y * s * (1 + beat * 5), basis.Z * s), new(b.X, land.Base(b.X, b.Z) + b.Y * (white ? 0.55f : 1), b.Z))); birds.Multimesh.SetInstanceColor(i, white ? new(0.85f, 0.86f, 0.84f) : new(0.12f, 0.085f, 0.06f));
        }
    }
}
