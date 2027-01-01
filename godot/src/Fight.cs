using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// The bones of one kind of person: enough to work out a pose by hand.
public sealed partial class Skel
{
    public readonly int n; public readonly int[] up; public readonly Dictionary<string, int> id = new(); public readonly Transform3D[] bind, inv; public readonly Vector3[] at, off; public readonly Quaternion[] rot; readonly bool[] under; readonly Image rows; readonly Dictionary<int, Pose> cache = new(); public readonly int root;
    public Skel(JsonElement r, Image rows)
    {
        this.rows = rows; up = r.GetProperty("up").EnumerateArray().Select(q => q.GetInt32()).ToArray(); n = up.Length; foreach (var p in r.GetProperty("id").EnumerateObject()) id[p.Name] = p.Value.GetInt32(); root = id["Pelvis"];
        bind = r.GetProperty("bind").EnumerateArray().Select(m => { var e = Land.Nums(m); return new Transform3D(new Basis(new Vector3(e[0], e[1], e[2]), new(e[4], e[5], e[6]), new(e[8], e[9], e[10])).Orthonormalized(), new(e[12], e[13], e[14])); }).ToArray(); inv = bind.Select(b => b.AffineInverse()).ToArray(); at = bind.Select(b => b.Origin).ToArray(); rot = bind.Select(b => b.Basis.GetRotationQuaternion()).ToArray();
        off = up.Select((u, i) => u < 0 ? at[i] : rot[u].Inverse() * (at[i] - at[u])).ToArray(); under = new bool[n * n]; for (int i = 0; i < n; i++) for (int k = i; k >= 0; k = up[k]) under[k * n + i] = true;
    }
    // How each bone moves its share of the body in one row
    public Transform3D[] Bones(int f) { var o = new Transform3D[rows.GetWidth() / 3]; for (int i = 0; i < o.Length; i++) { Color a = rows.GetPixel(i * 3, f), b = rows.GetPixel(i * 3 + 1, f), c = rows.GetPixel(i * 3 + 2, f); o[i] = new(new Basis(new Vector3(a.R, b.R, c.R), new(a.G, b.G, c.G), new(a.B, b.B, c.B)), new(a.A, b.A, c.A)); } return o; }
    public bool Under(int i, int k) => under[i * n + k];
    // A ready-made pose, read back from the picture that holds them all
    public Pose Row(int f)
    {
        if (cache.TryGetValue(f, out var p)) return p; p = new Pose { rot = new Quaternion[n] }; for (int i = 0; i < n; i++) { Color a = rows.GetPixel(i * 3, f), b = rows.GetPixel(i * 3 + 1, f), c = rows.GetPixel(i * 3 + 2, f); var m = new Transform3D(new Basis(new Vector3(a.R, b.R, c.R), new(a.G, b.G, c.G), new(a.B, b.B, c.B)), new(a.A, b.A, c.A)) * bind[i]; p.rot[i] = m.Basis.Orthonormalized().GetRotationQuaternion(); if (i == root) p.hip = m.Origin; } return cache[f] = p;
    }
    public Vector3[] Joints(Pose p, Vector3[] o) { for (int i = 0; i < n; i++) o[i] = i == root ? p.hip : up[i] < 0 ? at[i] : p.rot[up[i]] * off[i] + o[up[i]]; return o; }
    public Vector3[] Joints(Pose p) { var o = new Vector3[n]; Joints(p, o); return o; }
    public void Turn(Quaternion[] q, int i, Quaternion t) { for (int k = 0; k < n; k++) if (under[i * n + k]) q[k] = (t * q[k]).Normalized(); }
    public void Aim(Quaternion[] q, string bone, string child, Vector3 dir, float w = 1) { if (dir.LengthSquared() < 1e-8f) return; int i = id[bone], c = id[child]; var t = new Quaternion((q[i] * off[c].Normalized()).Normalized(), dir.Normalized()); Turn(q, i, w >= 1 ? t : Quaternion.Identity.Slerp(t.Normalized(), w)); }
}
public sealed class Pose { public Vector3 hip; public Quaternion[] rot; public Pose Copy() => new() { hip = hip, rot = (Quaternion[])rot.Clone() }; }

public sealed class Act { public string name; public float t, hit, end, rate = 1; public bool done; }
// hit: when the fist or foot arrives, push: metres per second given to the other, high: where it lands, cost: breath used
public sealed record Move(float hit, float end, float dmg, float push, float reach, float high, float cost, string limb = null, string foot = null, bool heavy = false, bool side = false);

// Anyone who can fight: the player and everybody else.
public abstract class Fighter
{
    public int who; public float x, y, z, yaw, t, st = 100, hp = 100, poise, guard, stun, kx, kz, vf, vl; public string clip = "idle"; public bool speak; public Act act; public Body body; public Ragdoll rag; public int arm; public string gunName = ""; public bool aiming; public float aimYaw, aimUp, recoil, low; public bool duck, easy; public Vector3? hold; public float gaze, tip; public Vector3? ledge; // easy: a body that is not fighting, only walking, standing, talking. hold: what a hand reaches for, in the world. gaze, tip: where the head looks, left and up. arm: 0 no gun, 1 one hand, 2 both hands. low: 0 upright, 1 crouched
   
    public static readonly Dictionary<string, Move> MOVES = new()
    {
        ["punchL"] = new(0.15f, 0.36f, 0.6f, 1.1f, 1.3f, 1.5f, 7, "L"), ["punchR"] = new(0.24f, 0.5f, 0.95f, 1.9f, 1.32f, 1.52f, 11, "R"), ["hook"] = new(0.27f, 0.58f, 1.15f, 1.8f, 1.2f, 1.52f, 13, "L", side: true), ["gut"] = new(0.24f, 0.54f, 0.9f, 1.4f, 1.2f, 1.08f, 11, "R"),
        ["upper"] = new(0.37f, 0.78f, 1.7f, 2.7f, 1.15f, 1.55f, 21, "R", heavy: true), ["lowkick"] = new(0.27f, 0.62f, 0.8f, 1.2f, 1.45f, 0.5f, 12, foot: "R"), ["kick"] = new(0.37f, 0.82f, 1.5f, 4.2f, 1.55f, 1.1f, 22, foot: "R", heavy: true)
    };
    public void Start(string name) { var m = MOVES[name]; float slow = st < 25 ? 1.25f : 1; st = MathF.Max(0, st - m.cost); act = new Act { name = name, hit = m.hit, end = m.end, rate = 1 / slow }; }
    // The blow counts only if the other is really within reach and in front
    public bool Strike(Fighter b, string name, float power, Action<float, float, float, float> land) { var m = MOVES[name]; float dx = b.x - x, dz = b.z - z, d = MathF.Max(1e-4f, U.Hyp(dx, dz)), face = (dx * MathF.Sin(yaw) + dz * MathF.Cos(yaw)) / d; if (MathF.Abs(b.y - y) > 1.3f || d > m.reach || face < 0.55f) return false; float tired = 0.55f + 0.45f * MathF.Min(1, st / 35); land(power * m.dmg * tired * (0.85f + U.Rnd() * 0.3f), dx / d, dz / d, m.push * tired); return true; }
    public bool Guarded(float dx, float dz) => guard > 0 && -(dx * MathF.Sin(yaw) + dz * MathF.Cos(yaw)) > 0.35f;
    public void Jolt(float dx, float dz, float power, float high) { float s = MathF.Sin(yaw), c = MathF.Cos(yaw); body?.Jolt(dx * s + dz * c, dx * c - dz * s, power, high); }
    // Down or up again. Above cover it takes half a rise to shoot over it
    public void Sink(float to, float dt) => low = MathF.Abs(to - low) < 0.004f ? to : low + (to - low) * U.Damp(9, dt);
    public float Eye => 1.35f - 0.5f * low;
    public void DropBody() { body?.End(); body = null; }
}

// A body in a fight. Its pose is worked out live, in layers: arms and trunk from the fighting moves, legs from real
// steps matched to the ground covered, the give of head and trunk when a blow lands, and last the fist or foot is
// guided to where the other person really is.
public sealed class Body
{
    static readonly string[] LEGS = { "L_Thigh", "L_Calf", "L_Foot", "L_Toe0", "R_Thigh", "R_Calf", "R_Foot", "R_Toe0" }; readonly Crowd crowd; readonly int who; public readonly int slot; readonly Skel r; float phase, breath = U.Rnd() * 6, tw, twv; readonly float[] head = new float[4], trunk = new float[4]; public Pose last; public Vector3 grip; public Vector3? muzzle; public float gunPitch = 0.8f, gunYaw, raise;
    float gaitP, gaitV, turnV, lean, wasYaw, wasV, holdW, look, nod; bool fresh = true; public Func<float, float, float> ground; public float vault = -1, top; // vault: 0 to 1 over a wall
    public static Body Start(Crowd c, Fighter f) { if (c.models[f.who].skel == null) return null; int s = c.Take(); return s < 0 ? null : new Body(c, f, s); }
    Body(Crowd c, Fighter f, int s) { crowd = c; who = f.who; slot = s; r = c.models[who].skel; last = r.Row(c.models[who].clips.ContainsKey(f.clip) ? c.Index(who, f.clip, f.t).a : c.Index(who, "idle", f.t).a).Copy(); c.Write(slot, r, last); }
    // A blow: which way it pushes in the body's own directions, how hard, how high
    public void Jolt(float ahead, float side, float power, float high) { bool up = high > 1.3f; float p = power * (up ? 1 : 0.45f); head[1] += ahead * p * 9; head[3] += side * p * 9; trunk[1] += ahead * power * (up ? 2.6f : -4.5f); trunk[3] += side * power * 3; twv += (side != 0 ? side : U.Rnd() - 0.5f) * power * 7; }
    static void Spring(float[] s, float k, float c, float dt) { for (int i = 0; i < 3; i += 2) { s[i + 1] += (-k * s[i] - c * s[i + 1]) * dt; s[i] = U.Clamp(s[i] + s[i + 1] * dt, -0.9f, 0.9f); } }
    void Turn(Quaternion[] q, string bone, float x, float y, float z) => r.Turn(q, r.id[bone], Basis.FromEuler(new(x, y, z), EulerOrder.Yxz).GetRotationQuaternion());
    public void Update(float dt, Fighter w, float size, Fighter foe)
    {
        var m = crowd.models[who]; var act = w.act; var (a, b, u) = crowd.Index(who, act != null ? act.name : w.clip, act != null ? act.t : w.t); Pose A = r.Row(a), B = r.Row(b); var now = new Pose { hip = A.hip.Lerp(B.hip, u), rot = A.rot.Select((q, i) => q.Slerp(B.rot[i], u)).ToArray() }; var rot = now.rot; float speed = U.Hyp(w.vf, w.vl); breath += dt * (1.8f + (1 - w.st / 100) * 5);
        var mv = act != null && Fighter.MOVES.TryGetValue(act.name, out var g) ? g : null; float step = mv?.foot != null ? 0 : MathF.Min(1, speed / 0.7f); // legs that step as far as the body moves
        if (w.easy && act == null) { Easy(now, w, dt, size); rot = now.rot; }
        else if (step > 0.05f && w.clip != "run" && w.clip != "walk")
        {
            var c = m.clips["walk"]; phase = (phase + dt * 30 * (speed / c.speed) * (w.vf < -0.1f ? -1 : 1) * 1.35f + c.n * 9) % c.n; int k = (int)phase; Pose W = r.Row(c.at + k), X = r.Row(c.at + (k + 1) % c.n); float f = phase - k; var turn = new Quaternion(Vector3.Up, MathF.Atan2(w.vl, MathF.Abs(w.vf) + 0.25f) * 0.55f * (w.vf < -0.1f ? -1 : 1));
            foreach (var n in LEGS) { int i = r.id[n]; rot[i] = rot[i].Slerp((turn * W.rot[i].Slerp(X.rot[i], f)).Normalized(), step * 0.85f); } var at = r.Joints(now); now.hip.Y += r.at[r.id["L_Foot"]].Y - MathF.Min(at[r.id["L_Foot"]].Y, at[r.id["R_Foot"]].Y);
        }
        int steps = Math.Max(1, (int)MathF.Ceiling(dt / 0.012f)); float h = dt / steps; for (int i = 0; i < steps; i++) { Spring(head, 210, 15, h); Spring(trunk, 120, 12, h); twv += (-90 * tw - 11 * twv) * h; tw += twv * h; } float puff = MathF.Sin(breath) * 0.02f;
        Turn(rot, "Spine", trunk[0] + puff, tw * 0.5f, -trunk[2]); Turn(rot, "Spine2", trunk[0] * 0.5f + puff, tw * 0.5f, -trunk[2] * 0.4f); Turn(rot, "Neck", head[0] - puff, tw * 0.5f, -head[2]);
        if (mv != null && foe != null) // bring the fist or foot to its mark
        {
            float off = act.t - act.hit, k = MathF.Max(0, 1 - MathF.Abs(off) / (off < 0 ? 0.11f : 0.1f)); if (k > 0) { float s = MathF.Sin(w.yaw), c = MathF.Cos(w.yaw), dx = foe.x - w.x, dz = foe.z - w.z; var mark = new Vector3(dx * c - dz * s, mv.high + foe.y - w.y, dx * s + dz * c); if (mark.Z > 0.3f) { string p = mv.limb != null ? mv.limb + "_UpperArm" : mv.foot + "_Thigh", q = mv.limb != null ? mv.limb + "_Forearm" : mv.foot + "_Calf", e = mv.limb != null ? mv.limb + "_Hand" : mv.foot + "_Foot"; var d = mark - r.Joints(now)[r.id[p]]; r.Aim(rot, p, q, mv.side ? d + new Vector3(0.35f, 0, 0) : d, k * (mv.side ? 0.6f : 0.8f)); r.Aim(rot, q, e, mark - r.Joints(now)[r.id[q]], k * 0.85f); } }
        }
        if (w.low > 0.01f) Crouch(now, w.low, step); if (w.arm > 0) Hold(now, w, dt); else raise = 0;
        if (w.hold is Vector3 hv || holdW > 0.02f) Touch(now, w, dt, size); if (vault >= 0) Over(now); float w2 = fresh && w.easy ? 1 - MathF.Exp(-12 * dt) : 1 - MathF.Exp(-(act != null || vault >= 0 ? 34 : w.arm > 0 ? 26 : w.easy ? speed > 2.6f ? 60 : speed > 0.3f ? 40 : 11 : 18) * dt); last.hip = last.hip.Lerp(now.hip, w2); for (int i = 0; i < rot.Length; i++) last.rot[i] = last.rot[i].Slerp(rot[i], w2).Normalized(); if (w.arm > 0) grip = r.Joints(last)[r.id["R_Hand"]]; crowd.Write(slot, r, last);
    }
    // Walking and running are one movement here: how far the legs swing follows the speed, the body leans into turns and starts, the head goes first
    void Easy(Pose p, Fighter w, float dt, float size)
    {
        var m = crowd.models[who]; var c = m.clips; var rot = p.rot; float v = MathF.Abs(w.vf); gaitV += (v - gaitV) * U.Damp(10, dt); float rate = fresh || dt < 1e-4f ? 0 : U.Wrap(w.yaw - wasYaw) / dt, acc = fresh || dt < 1e-4f ? 0 : (v - wasV) / dt; wasYaw = w.yaw; wasV = v; turnV += (U.Clamp(rate, -6, 6) - turnV) * U.Damp(7, dt); lean += (U.Clamp(acc * 0.022f, -0.14f, 0.16f) - lean) * U.Damp(5, dt); fresh = false;
        if (w.clip is "walk" or "run" or "idle" && gaitV > 0.12f)
        {
            Crowd.Clip W = c["walk"], R = c["run"], I = c["idle"]; float k = U.Clamp((gaitV - W.speed * 1.25f) / MathF.Max(0.5f, R.speed * 0.85f - W.speed * 1.25f), 0, 1); k = k * k * (3 - 2 * k); float stride = Mathf.Lerp(W.n / 30f * W.speed, R.n / 30f * R.speed, k) * (0.72f + 0.28f * MathF.Min(1, gaitV / W.speed)); gaitP = (gaitP + gaitV * dt / stride) % 1;
            Pose At(Crowd.Clip q, float off, out Pose z, out float f) { float t = (gaitP + off) % 1 * q.n; int i = (int)t % q.n; f = t - (int)t; z = r.Row(q.at + (i + 1) % q.n); return r.Row(q.at + i); } Pose a = At(W, crowd.Foot0(who, "walk"), out var a2, out float fa), b = At(R, crowd.Foot0(who, "run"), out var b2, out float fb); float go = MathF.Min(1, gaitV / (W.speed * 0.8f));
            var ip = r.Row(I.at + (int)(w.t * 30) % I.n); var hip = a.hip.Lerp(a2.hip, fa).Lerp(b.hip.Lerp(b2.hip, fb), k); p.hip = ip.hip.Lerp(hip, go); for (int i = 0; i < rot.Length; i++) rot[i] = ip.rot[i].Slerp(a.rot[i].Slerp(a2.rot[i], fa).Slerp(b.rot[i].Slerp(b2.rot[i], fb), k), go).Normalized();
        }
        float roll = U.Clamp(turnV * gaitV * 0.016f, -0.2f, 0.2f); look += (U.Clamp(w.gaze + turnV * 0.11f, -1.1f, 1.1f) - look) * U.Damp(6, dt); nod += (w.tip - nod) * U.Damp(5, dt); bool body = w.clip is "walk" or "run" or "idle" or "talk" or "wait" or "look"; if (!body) return;
        Turn(rot, "Spine", lean + gaitV * gaitV * 0.0016f, turnV * 0.03f, roll * 0.6f); p.hip.X -= roll * 0.16f; Turn(rot, "Spine2", 0, look * 0.16f, roll * 0.4f); Turn(rot, "Neck", nod, look * 0.62f, -roll * 0.7f);
        if (ground != null && w.vf < 7) // on steps and slopes each foot stands at its own height
        {
            var j = r.Joints(p); float s = MathF.Sin(w.yaw), q = MathF.Cos(w.yaw), low = 0; Span<float> d = stackalloc float[2]; for (int i = 0; i < 2; i++) { var f = j[r.id[i == 0 ? "L_Foot" : "R_Foot"]] * size; d[i] = U.Clamp(ground(w.x + f.X * q + f.Z * s, w.z - f.X * s + f.Z * q) - w.y, -0.32f, 0.32f); low = MathF.Min(low, d[i]); } if (MathF.Abs(d[0]) < 0.012f && MathF.Abs(d[1]) < 0.012f) { down += (0 - down) * U.Damp(10, dt); } else down += (low - down) * U.Damp(12, dt);
            p.hip.Y += down; for (int i = 0; i < 2; i++) { string l = i == 0 ? "L" : "R"; var to = j[r.id[l + "_Foot"]] + new Vector3(0, d[i], 0); if (MathF.Abs(d[i] - down) < 0.01f) continue; Quaternion f = rot[r.id[l + "_Foot"]], toe = rot[r.id[l + "_Toe0"]]; Limb(p, l + "_Thigh", l + "_Calf", l + "_Foot", to, new(0, 0, 1)); rot[r.id[l + "_Foot"]] = f; rot[r.id[l + "_Toe0"]] = toe; }
        }
    }
    float down;
    // One hand on a door, a handle, a shelf: the nearer one
    Vector3 held; void Touch(Pose p, Fighter w, float dt, float size)
    {
        holdW += ((w.hold != null ? 1 : 0) - holdW) * U.Damp(w.hold != null ? 8 : 6, dt); if (w.hold is Vector3 h) { float s = MathF.Sin(w.yaw), c = MathF.Cos(w.yaw), dx = h.X - w.x, dz = h.Z - w.z; held = new Vector3(dx * c - dz * s, h.Y - w.y, dx * s + dz * c) / size; } string side = held.X > 0 ? "L" : "R"; var hand = r.Joints(p)[r.id[side + "_Hand"]]; var to = hand.Lerp(held - held.Normalized() * 0.08f, holdW); if (held.Z < -0.1f) return; Reach(p, side, to, new(side == "L" ? 0.5f : -0.5f, -1, -0.2f)); Turn(p.rot, "Spine2", U.Clamp((1.1f - held.Y) * 0.35f, -0.1f, 0.35f) * holdW, 0, 0);
    }
    // Over a wall: both hands on top, one knee up, across, and down into the knees
    void Over(Pose p)
    {
        float t = vault; float S(float a, float b) { float k = U.Clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); } float up = S(0, 0.25f) * (1 - S(0.62f, 0.8f)), knee = S(0.16f, 0.42f) * (1 - S(0.6f, 0.9f)), land = S(0.78f, 0.9f) * (1 - S(0.9f, 1)); Turn(p.rot, "Spine", 0.5f * up + 0.35f * land, 0, 0); Turn(p.rot, "Neck", -0.35f * up, 0, 0); float z = 0.42f - 0.5f * S(0.3f, 0.7f);
        if (up > 0.05f) foreach (var s in new[] { "L", "R" }) { var h = r.Joints(p)[r.id[s + "_Hand"]]; Reach(p, s, h.Lerp(new Vector3(s == "L" ? 0.24f : -0.24f, top, z), up), new(s == "L" ? 0.7f : -0.7f, -0.3f, -0.6f)); }
        var j = r.Joints(p); void Leg(string s, float f, float h, float k) { var foot = j[r.id[s + "_Foot"]]; Limb(p, s + "_Thigh", s + "_Calf", s + "_Foot", foot.Lerp(new Vector3(foot.X * 1.3f, h, f), k), new(s == "L" ? 0.25f : -0.25f, 0.2f, 1)); } Leg("R", 0.42f, 0.8f, knee); Leg("L", -0.1f, 0.76f, S(0.3f, 0.5f) * (1 - S(0.72f, 0.95f))); if (land > 0.02f) { p.hip.Y -= 0.22f * land; Leg("L", 0.1f, r.at[r.id["L_Foot"]].Y, land); Leg("R", -0.1f, r.at[r.id["R_Foot"]].Y, land); }
    }
    // Knees bent: the hips come down, the feet stay where they were
    void Crouch(Pose p, float k, float step)
    {
        var j = r.Joints(p); float still = 1 - step; var to = new Dictionary<string, Vector3>(); foreach (string s in new[] { "L", "R" }) to[s] = j[r.id[s + "_Foot"]] + new Vector3(s == "L" ? 0.03f : -0.05f, s == "R" ? 0.07f : 0, s == "L" ? 0.17f : -0.2f) * (k * still); p.hip.Y -= 0.43f * k; p.hip.Z -= 0.03f * k;
        Turn(p.rot, "Spine", 0.42f * k, 0, 0); Turn(p.rot, "Neck", -0.3f * k, 0, 0); foreach (string s in new[] { "L", "R" }) { Quaternion f = p.rot[r.id[s + "_Foot"]], toe = p.rot[r.id[s + "_Toe0"]]; Limb(p, s + "_Thigh", s + "_Calf", s + "_Foot", to[s], new(s == "L" ? 0.18f : -0.18f, 0, 1)); if (s == "R") { var tip = new Quaternion(Vector3.Right, 0.5f * k * still); f = tip * f; } p.rot[r.id[s + "_Foot"]] = f; p.rot[r.id[s + "_Toe0"]] = toe; }
    }
    // Both hands on the gun: raised to the eye when aiming, held low across the body otherwise
    void Hold(Pose p, Fighter w, float dt)
    {
        raise += ((w.aiming ? 1 : 0) - raise) * U.Damp(12, dt); float k = raise * raise * (3 - 2 * raise), up = w.aimUp * k; bool two = w.arm == 2; Vector3 M(Vector3 a, Vector3 b) => a.Lerp(b, k); gunPitch = (1 - k) * (two ? 0.62f : 0.95f) - up - w.recoil * 0.16f; gunYaw = (1 - k) * (two ? 0.62f : 0.18f); float hipY = p.hip.Y - r.at[r.root].Y;
        r.Turn(p.rot, r.id["Spine2"], new Quaternion(Vector3.Up, two ? -0.32f * k : 0)); r.Turn(p.rot, r.id["Neck"], new Quaternion(Vector3.Up, two ? 0.3f * k : 0)); var lift = new Vector3(0, hipY * 1.08f + up * 0.45f, w.low * 0.2f - w.recoil * 0.05f); var R = two ? M(new(-0.17f, 1.06f, 0.2f), new(-0.11f, 1.39f, 0.2f)) : M(new(-0.2f, 0.98f, 0.24f), new(-0.02f, 1.43f, 0.5f)); var L = two ? M(new(0.1f, 1.02f, 0.4f), new(-0.06f, 1.42f, 0.55f)) : M(new(0.12f, 1, 0.27f), new(0.035f, 1.4f, 0.47f)); Reach(p, "R", R + lift, new(-0.5f, -1, -0.1f)); Reach(p, "L", L + lift, new(0.35f, -1, 0));
    }
    void Reach(Pose p, string s, Vector3 to, Vector3 bend) => Limb(p, s + "_UpperArm", s + "_Forearm", s + "_Hand", to, bend);
    void Limb(Pose p, string A, string B, string C, Vector3 to, Vector3 bend)
    {
        var j = r.Joints(p); Vector3 a = j[r.id[A]], b = j[r.id[B]], c = j[r.id[C]]; float u = a.DistanceTo(b), v = b.DistanceTo(c); var d = to - a; float L = U.Clamp(d.Length(), MathF.Abs(u - v) + 0.02f, u + v - 0.005f); d = d.Normalized(); float x = (u * u - v * v + L * L) / (2 * L), h = MathF.Sqrt(MathF.Max(0, u * u - x * x)); var n = (bend - d * bend.Dot(d)).Normalized(); var e = a + d * x + n * h; r.Aim(p.rot, A, B, e - a); r.Aim(p.rot, B, C, a + d * L - e);
    }
    public void End() => crowd.Give(slot);
}

// A falling body: fourteen joints tied together with rods, pulled by gravity, stopped by the ground, walls and
// vehicles (Verlet integration). When it has come to rest the person can get up again through a crouch.
public sealed class Ragdoll
{
    static readonly string[] NAMES = { "Head", "Neck", "L_UpperArm", "L_Forearm", "L_Hand", "R_UpperArm", "R_Forearm", "R_Hand", "L_Thigh", "L_Calf", "L_Foot", "R_Thigh", "R_Calf", "R_Foot" }; static readonly float[] SIZE = { 0.12f, 0.08f, 0.1f, 0.06f, 0.05f, 0.1f, 0.06f, 0.05f, 0.12f, 0.08f, 0.06f, 0.12f, 0.08f, 0.06f };
    static readonly (int, int)[] RODS = { (0, 1), (1, 2), (1, 5), (2, 5), (2, 8), (5, 11), (2, 11), (5, 8), (1, 8), (1, 11), (8, 11), (2, 3), (3, 4), (5, 6), (6, 7), (8, 9), (9, 10), (11, 12), (12, 13) }; static readonly (int, int, float)[] APART = { (0, 2, 0.9f), (0, 5, 0.9f), (2, 4, 0.45f), (5, 7, 0.45f), (8, 10, 0.5f), (11, 13, 0.5f), (9, 12, 0.5f), (4, 8, 0.2f), (7, 11, 0.2f) }; static readonly (int, int)[] ORDER = { (8, -1), (11, -1), (2, -1), (5, -1), (1, -1), (0, 1), (3, 2), (4, 3), (6, 5), (7, 6), (9, 8), (10, 9), (12, 11), (13, 12) };
    const float STEP = 1 / 120f, RISE = 1.25f; readonly Crowd crowd; readonly Land land; readonly int who; public readonly int slot; readonly Skel r; public readonly float ox, oz; float acc, ground, hx, hz, ride, side; public float still, rise = -1, yaw; readonly Vector3[] p, q; readonly float[] rod, apart, floor = new float[14]; readonly Quaternion bindFrame; readonly Vector3 bindHip; Pose now = new(), a, b, c; public Pose shown = new(); Pose A => now;
    static Quaternion Frame(Vector3[] p) { var y = (p[2] + p[5] - p[8] - p[11]).Normalized(); var x = p[2] - p[5] + p[8] - p[11]; x = (x - y * x.Dot(y)).Normalized(); return new Basis(x, y, x.Cross(y)).Orthonormalized().GetRotationQuaternion(); }
    public static Ragdoll Start(Crowd c, Land l, Fighter f, Vector3 v, float spin) { if (c.models[f.who].skel == null) return null; var was = f.body?.last.Copy(); f.DropBody(); int s = c.Take(); return s < 0 ? null : new Ragdoll(c, l, f, s, v, spin, was ?? c.models[f.who].skel.Row(c.Index(f.who, f.act?.name ?? f.clip, f.act?.t ?? f.t).a)); }
    Ragdoll(Crowd cr, Land l, Fighter f, int s, Vector3 v, float spin, Pose pose)
    {
        crowd = cr; land = l; who = f.who; slot = s; r = cr.models[who].skel; ox = f.x; oz = f.z; ground = f.y; var j = r.Joints(pose); var turn = new Quaternion(Vector3.Up, f.yaw); var bind = NAMES.Select(n => r.at[r.id[n]]).ToArray(); p = NAMES.Select(n => turn * j[r.id[n]] + new Vector3(0, f.y, 0)).ToArray(); rod = RODS.Select(e => bind[e.Item1].DistanceTo(bind[e.Item2])).ToArray(); apart = APART.Select(e => bind[e.Item1].DistanceTo(bind[e.Item2]) * e.Item3).ToArray(); bindFrame = Frame(bind).Inverse(); bindHip = (bind[8] + bind[11]) * 0.5f - r.at[r.root]; M = new Transform3D[r.n]; J = new Vector3[r.n]; at = NAMES.Select(n => r.id[n]).ToArray(); part = new int[r.n]; for (int i = 0; i < r.n; i++) { part[i] = 14; for (int k = i; k >= 0; k = r.up[k]) { int g = Array.FindIndex(NAMES, o => r.id[o] == k); if (g >= 0) { part[i] = g == 1 ? 14 : g; break; } } }
        q = p.Select(o => { float h = (o.Y - f.y) / 1.6f, k = 1 + (h - 0.55f) * spin; return o - new Vector3(v.X * k + (U.Rnd() - 0.5f) * 0.8f, v.Y, v.Z * k + (U.Rnd() - 0.5f) * 0.8f) * STEP; }).ToArray(); Floors(); Show(); // hits land high, so head and shoulders move first and the feet lag behind
    }
    public void Carry(Func<Vector2, Vector3> to) { float cx = X, cz = Z; var c = to(new(cx, cz)); for (int i = 0; i < 14; i++) { var d = q[i] - p[i]; var o = to(new(ox + p[i].X, oz + p[i].Z)); p[i] = new(o.X - ox, p[i].Y, o.Z - oz); q[i] = p[i] + d; } hx += c.X - cx; hz += c.Z - cz; }
    public void Drag(float x, float y, float z) { var to = new Vector3(x - ox, y, z - oz); var d = to - p[1]; if (d.Length() > 2.5f) { for (int i = 0; i < 14; i++) { p[i] += d; q[i] += d; } hx += d.X; hz += d.Z; } else { p[1] += d * 0.4f; q[1] = p[1]; } still = 0; } public float X => ox + (p[8].X + p[11].X) / 2; public float Z => oz + (p[8].Z + p[11].Z) / 2; public float Y => MathF.Min(p[8].Y, p[11].Y); public Vector2 Chest => new(ox + p[1].X, oz + p[1].Z); public void Push(Vector3 v) { for (int i = 0; i < q.Length; i++) q[i] -= v * STEP; still = 0; } public bool Standing => rise >= RISE;
    public void Step(float dt, List<Veh> vehicles)
    {
        if (rise >= 0) { rise += dt; Stand(); return; } acc = MathF.Min(0.1f, acc + dt); if (acc < STEP) return; float X0 = X, Z0 = Z; var near = vehicles.Where(b => U.Hyp(b.x - X0, b.z - Z0) < b.k.hl + 2.6f).ToList(); if (still > 1.2f && !near.Any(b => U.Hyp(b.vx, b.vz) > 1)) { still += dt; acc = 0; return; } // asleep
        Floors(); ground = land.Water(X, Z) > 0.7f ? Land.SEA - 0.42f : land.Foot(X, Z); float moved = 0;
        for (; acc >= STEP; acc -= STEP)
        {
            for (int i = 0; i < 14; i++) { var v = (p[i] - q[i]) * 0.9985f; q[i] = p[i]; p[i] += v - new Vector3(0, 9.81f * STEP * STEP, 0); moved = MathF.Max(moved, MathF.Abs(v.X) + MathF.Abs(v.Y) + MathF.Abs(v.Z)); }
            for (int n = 0; n < 7; n++) { for (int i = 0; i < RODS.Length; i++) Tie(RODS[i].Item1, RODS[i].Item2, rod[i], 0.5f); for (int i = 0; i < APART.Length; i++) if (p[APART[i].Item1].DistanceTo(p[APART[i].Item2]) < apart[i]) Tie(APART[i].Item1, APART[i].Item2, apart[i], 0.25f); for (int i = 0; i < 14; i++) { float low = floor[i] + size[i]; if (p[i].Y >= low) continue; p[i].Y = low; if (n > 0) continue; q[i].X += (p[i].X - q[i].X) * 0.16f; q[i].Z += (p[i].Z - q[i].Z) * 0.16f; q[i].Y = p[i].Y; } }
            Walls(); foreach (var b in near) Vehicle(b);
        }
        still = moved < 0.006f ? still + dt : 0; Floors(); /* a hand may have slid onto a kerb meanwhile */ Show();
    }
    // Every joint stays on its own side of a wall: the middle of the body first, then outwards along the limbs
    void Walls()
    {
        var W = land.walls; float x = (p[8].X + p[11].X) / 2, z = (p[8].Z + p[11].Z) / 2; if (!W.Blocked(x + ox, z + oz, 1.3f, 0.4f) && U.Hyp(x - hx, z - hz) < 0.5f) { hx = x; hz = z; return; } var (nx, nz) = W.Walk(hx + ox, hz + oz, x + ox, z + oz, 0.13f); float mx = nx - ox - x, mz = nz - oz - z; if (mx != 0 || mz != 0) for (int i = 0; i < 14; i++) { p[i].X += mx; p[i].Z += mz; } hx = nx - ox; hz = nz - oz;
        foreach (var (i, from) in ORDER) { float ax = from < 0 ? hx : p[from].X, az = from < 0 ? hz : p[from].Z; var (jx, jz) = W.Walk(ax + ox, az + oz, p[i].X + ox, p[i].Z + oz, 0.05f); p[i].X = jx - ox; p[i].Z = jz - oz; }
    }
    void Tie(int i, int j, float l, float k) { var d = p[j] - p[i]; float n = MathF.Max(1e-4f, d.Length()); d *= (n - l) / n * k; p[i] += d; p[j] -= d; }
    void Vehicle(Veh b) // roll over the bonnet or get shoved aside, never through the bodywork
    {
        float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw), hw = b.k.hw, hl = b.k.hl; for (int i = 0; i < 14; i++)
        {
            float dx = p[i].X + ox - b.x, dz = p[i].Z + oz - b.z, f = dx * s + dz * c, l = dx * c - dz * s, z = SIZE[i], top = (b.k.two ? 0.9f : hl > 3 ? 3 : MathF.Abs(f) > hl * 0.52f ? 0.95f : 1.5f) + z + b.y; if (MathF.Abs(f) > hl + z || MathF.Abs(l) > hw + z || p[i].Y > top) continue;
            float up = top - p[i].Y, sd = hw + z - MathF.Abs(l), end = hl + z - MathF.Abs(f), vy = 0; if (up < sd && up < end) { p[i].Y += up; vy = MathF.Min(2.5f, up * 14); } else if (sd < end) { float k = MathF.Sign(l) * sd; p[i].X += c * k; p[i].Z -= s * k; } else { float k = MathF.Sign(f) * end; p[i].X += s * k; p[i].Z += c * k; }
            bool lng = (ride += STEP / 14) > 0.25f; float hold = lng ? 0.06f : 0.3f; if (lng) { if (side == 0) side = (X - b.x) * c - (Z - b.z) * s >= 0 ? 1 : -1; p[i].X += c * side * 0.022f; p[i].Z -= s * side * 0.022f; } // nobody stays on a bonnet for long
            q[i].X += (p[i].X - b.vx * STEP - q[i].X) * hold; q[i].Z += (p[i].Z - b.vz * STEP - q[i].Z) * hold; if (vy != 0) q[i].Y = p[i].Y - vy * STEP; still = 0;
        }
    }
    // How deep the skin of each part lies in the ground. Parts are the joints above; 14 is the trunk
    readonly float[] size = (float[])SIZE.Clone(), deep = new float[15]; readonly int[] part; readonly Transform3D[] M; readonly Vector3[] J; readonly Vector3[] s = new Vector3[14]; static readonly int[] END = { 0, 0, 3, 4, 4, 6, 7, 7, 9, 10, 10, 12, 13, 13 };
    float Deep(Pose o) { r.Joints(o, J); for (int i = 0; i < M.Length; i++) M[i] = new Transform3D(new Basis(o.rot[i]), J[i]) * r.inv[i]; Array.Fill(deep, -9f); float w = -9; for (int i = 0; i < r.skin.Length; i++) { int g = part[r.of[i]]; float d = low[g] - (M[r.of[i]] * r.skin[i]).Y; if (d > deep[g]) deep[g] = d; if (d > w) w = d; } return w; }
    Pose Posed(Vector3[] p)
    {
        var t = (Frame(p) * bindFrame).Normalized(); var rot = r.rot.Select(o => (t * o).Normalized()).ToArray(); void To(string bone, string child, int i, int j) => r.Aim(rot, bone, child, p[j] - p[i]);
        To("Neck", "Head", 1, 0); To("L_UpperArm", "L_Forearm", 2, 3); To("L_Forearm", "L_Hand", 3, 4); To("R_UpperArm", "R_Forearm", 5, 6); To("R_Forearm", "R_Hand", 6, 7); To("L_Thigh", "L_Calf", 8, 9); To("L_Calf", "L_Foot", 9, 10); To("R_Thigh", "R_Calf", 11, 12); To("R_Calf", "R_Foot", 12, 13); return new Pose { rot = rot, hip = (p[8] + p[11]) * 0.5f - t * bindHip };
    }
    void Show()
    {
        p.CopyTo(s, 0); for (int n = 0; ; n++)
        {
            now = Posed(s); float w = Deep(now); if (n == 3 || w < 0.004f) { if (w > 0) now.hip.Y += w; break; } // what is still too low after the limbs have given way lifts the whole body
            if (deep[14] > 0) for (int i = 0; i < 14; i++) s[i].Y += deep[14]; float trunk = MathF.Max(0, deep[14]); for (int i = 0; i < 14; i++) { float d = deep[i] - trunk; if (d <= 0) continue; int e = END[i]; s[e].Y += d; if (e != i && i is 3 or 6 or 9 or 12) s[i].Y += d * 0.5f; }
        }
        crowd.Write(slot, r, shown = now);
    }
    void Settle(Pose o) { r.Joints(o, J); for (int i = 0; i < 14; i++) { var q = J[at[i]]; floor[i] = land.Foot(q.X + ox, q.Z + oz); } Ends(); float d = Deep(o); lift += U.Clamp(d - lift, -0.035f, 0.1f); o.hip.Y += lift; } float lift; // the lowest point of the skin touches the ground, no lower and no higher
    void Ends() { for (int i = 2; i < 14; i++) low[i] = MathF.Max(floor[i], floor[END[i]]); low[0] = MathF.Max(floor[0], floor[1]); low[1] = low[0]; low[14] = MathF.Max(floor[1], MathF.Max(floor[8], floor[11])); } readonly float[] low = new float[15]; readonly int[] at; // a limb across a kerb lies on the kerb
    void Floors() { for (int i = 0; i < 14; i++) { float x = p[i].X + ox, z = p[i].Z + oz; floor[i] = land.Water(x, z) > 0.7f ? Land.SEA - 0.42f : land.Foot(x, z); } Ends(); }
    public void GetUp()
    {
        if (rise >= 0) return; var t = Frame(p); Vector3 face = t * Vector3.Back, up = t * Vector3.Up; float s = face.Y > 0 ? -1 : 1; yaw = MathF.Atan2(up.X * s, up.Z * s); rise = 0; var turn = new Quaternion(Vector3.Up, yaw); var at = new Vector3(X - ox, ground, Z - oz); // off the back towards the feet, off the front towards the head
        Pose Put(Pose o, float low) { var n = new Pose { hip = turn * o.hip + at, rot = o.rot.Select(k => (turn * k).Normalized()).ToArray() }; n.hip.Y -= low; return n; } var idle = r.Row(crowd.models[who].clips["idle"].at); a = now; c = Put(idle, 0); var crouch = idle.Copy(); foreach (var (l, bend) in new[] { ("L", -1.75f), ("R", -1.35f) }) { r.Turn(crouch.rot, r.id[l + "_Thigh"], new Quaternion(Vector3.Right, bend)); r.Turn(crouch.rot, r.id[l + "_Calf"], new Quaternion(Vector3.Right, 2.1f)); } r.Turn(crouch.rot, r.id["Spine"], new Quaternion(Vector3.Right, 0.75f)); var j = r.Joints(crouch); b = Put(crouch, MathF.Min(j[r.id["L_Foot"]].Y, j[r.id["R_Foot"]].Y) - r.at[r.id["L_Foot"]].Y);
    }
    void Stand() { float t = MathF.Min(1, rise / RISE); bool half = t < 0.6f; float u = half ? t / 0.6f : (t - 0.6f) / 0.4f, k = u * u * (3 - 2 * u); Pose f = half ? a : b, g = half ? b : c; shown = new Pose { hip = f.hip.Lerp(g.hip, k), rot = f.rot.Select((o, i) => o.Slerp(g.rot[i], k).Normalized()).ToArray() }; Settle(shown); crowd.Write(slot, r, shown); }
    public void End() => crowd.Give(slot);
}
