using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

public sealed partial class Skel
{
    // The skin itself: the outermost points of every bone. A falling body rests on these, so that nothing sinks into the ground
    public Vector3[] skin; public int[] of; Vector3[] sv; float[] sb, sw;
    public void Feel(Godot.Collections.Array a)
    {
        sv = a[(int)Mesh.ArrayType.Vertex].AsVector3Array(); sb = a[(int)Mesh.ArrayType.Custom0].AsFloat32Array(); sw = a[(int)Mesh.ArrayType.Custom1].AsFloat32Array(); var on = new List<int>[n]; for (int i = 0; i < sv.Length; i++) { int b = 0; for (int k = 1; k < 4; k++) if (sw[i * 4 + k] > sw[i * 4 + b]) b = k; int o = (int)sb[i * 4 + b]; if (o < n && sw[i * 4 + b] > 0.55f) (on[o] ??= new()).Add(i); }
        var p = new List<Vector3>(); var q = new List<int>(); for (int b = 0; b < n; b++) { if (on[b] == null) continue; var got = new HashSet<int>(); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { if (x == 0 && y == 0 && z == 0) continue; var d = new Vector3(x, y, z); int best = on[b][0]; float far = -1e9f; foreach (int i in on[b]) { float e = sv[i].Dot(d); if (e > far) { far = e; best = i; } } if (got.Add(best)) { p.Add(sv[best]); q.Add(b); } } }
        skin = p.ToArray(); of = q.ToArray();
    }
    public Vector3[] Every(Pose p) { var j = Joints(p); var M = new Transform3D[n]; for (int i = 0; i < n; i++) M[i] = new Transform3D(new Basis(p.rot[i]), j[i]) * inv[i]; var o = new Vector3[sv.Length]; for (int i = 0; i < o.Length; i++) for (int k = 0; k < 4; k++) if (sw[i * 4 + k] > 0 && (int)sb[i * 4 + k] < n) o[i] += M[(int)sb[i * 4 + k]] * sv[i] * sw[i * 4 + k]; return o; }
}

public partial class Main
{
    // --falls n: throw n people down in many ways and measure, over every point of their skin, how far any of it goes into the ground
    void FallTest(int n)
    {
        var v = car.v; traffic.target = 0; foreach (var b in traffic.moving.ToList()) traffic.Drop(b); float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw), worstL = 0, worstR = 0, air = 0, jump = 0; var all = Crowd.MEN.Concat(Crowd.WOMEN).ToArray(); int deep = 0, frames = 0, edge = 0; float flat = 0;
        for (int k = 0; k < n; k++)
        {
            int who = k % 4 == 0 ? 0 : all[k * 7 % all.Length]; float off = k % 3 * 2.2f - 1, x = v.x + s * (8 + k % 5) + c * off, z = v.z + c * (8 + k % 5) - s * off; var w = new Walkers.Person { who = who, x = x, z = z, y = land.Foot(x, z), yaw = k * 1.3f, clip = "idle", size = 1 }; float a = k * 2.4f, p = 1.5f + k % 6 * 1.6f; var rag = w.rag = Ragdoll.Start(crowd, land, w, new(MathF.Sin(a) * p, k % 3 * 1.3f, MathF.Cos(a) * p), 1.4f + k % 2); if (rag == null) { GD.Print("no body"); continue; } var sk = crowd.models[who].skel; float lo = 0, hi = 0, worst = 0, gap = 0, leap = 0, at = 0; Vector3 was = rag.shown.hip; string when = "", lat = "";
            for (int i = 0; i < 60 * 9 && !rag.Standing; i++)
            {
                rag.Step(1 / 60f, new()); if (rag.rise < 0 && i > 60 * 4) rag.GetUp(); var e = sk.Every(rag.shown); float under = 1e9f; Vector3 lowest = default; foreach (var q in e) { float d = q.Y - land.Foot(rag.ox + q.X, rag.oz + q.Z); if (d < under) { under = d; lowest = q; } } frames++; if (-under > 0.03f) { float X = rag.ox + lowest.X, Z = rag.oz + lowest.Z, h = land.Foot(X, Z); if (Enumerable.Range(0, 8).Any(t => h - land.Foot(X + MathF.Sin(t * 0.785f) * 0.3f, Z + MathF.Cos(t * 0.785f) * 0.3f) > 0.05f)) edge++; else flat = MathF.Max(flat, -under); } if (-under > worst) { worst = -under; at = i / 60f; when = rag.rise < 0 ? "lying" : $"rising {rag.rise:0.0}"; } if (-under > 0.03f) deep++; if (rag.rise < 0) lo = MathF.Max(lo, -under); else hi = MathF.Max(hi, -under); if (rag.rise >= 0 || rag.still > 0.3f) gap = MathF.Max(gap, under); { float l = MathF.Abs(rag.shown.hip.Y - was.Y); if (l > leap) { leap = l; lat = $"{i / 60f:0.00} s {(rag.rise < 0 ? "lying" : "rising")}"; } } was = rag.shown.hip;
            }
            rag.End(); worstL = MathF.Max(worstL, lo); worstR = MathF.Max(worstR, hi); air = MathF.Max(air, gap); jump = MathF.Max(jump, leap); GD.Print($"fall {k} who {who}: under the ground {lo * 100:0.0} cm falling and lying, {hi * 100:0.0} cm getting up (worst {when} at {at:0.0} s), above it {gap * 100:0.0} cm, hips move {leap * 100:0.0} cm a frame ({lat})");
        }
        GD.Print($"falls: {n}, worst {worstL * 100:0.0} cm lying, {worstR * 100:0.0} cm getting up, {air * 100:0.0} cm in the air, {jump * 100:0.0} cm a frame; {deep * 100f / frames:0.0}% of the time more than 3 cm under, {edge * 100f / MathF.Max(1, deep):0}% of that at the edge of a kerb; worst on even ground {flat * 100:0.0} cm"); Leave();
    }
}
