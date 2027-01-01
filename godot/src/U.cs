using Godot; using System; using System.Collections.Generic;
namespace Namma;

public static class U
{
    public static readonly Random R = new(); public static float Rnd() => R.NextSingle(); public static T Pick<T>(IReadOnlyList<T> a) => a[R.Next(a.Count)];
    public static float Wrap(float a) => MathF.Atan2(MathF.Sin(a), MathF.Cos(a)); public static float Damp(float k, float dt) => 1 - MathF.Exp(-k * dt); public static float Clamp(float v, float a, float b) => MathF.Min(b, MathF.Max(a, v));
    public static float Hyp(float x, float z) => MathF.Sqrt(x * x + z * z); public static float YawOf(Vector2 a, Vector2 b) => MathF.Atan2(b.X - a.X, b.Y - a.Y);
    public static Transform3D Place(float x, float y, float z, float tilt, float yaw, float roll, float size = 1) { var b = Basis.FromEuler(new Vector3(tilt, yaw, roll), EulerOrder.Yxz); return new(size == 1 ? b : b.Scaled(Vector3.One * size), new(x, y, z)); }
}

// What the camera can see. Bodies outside it are not drawn, only their shadows close by.
public static class View
{
    static readonly Plane[] side = new Plane[6]; static int n; public static float Shadow = 60, Full = 14;
    public static void Look(Camera3D c) { n = 0; foreach (var p in c.GetFrustum()) if (n < 6) side[n++] = p; }
    public static bool Sees(float x, float y, float z, float r) { var p = new Vector3(x, y, z); for (int i = 0; i < n; i++) if (side[i].DistanceTo(p) > r) return false; return true; }
}

// Many copies of one shape, set afresh every frame.
public sealed class Many
{
    readonly MultiMesh mm; readonly float[] buf; readonly int stride; public readonly MultiMeshInstance3D Node; public int Count; public readonly int Cap; readonly bool tint;
    public Many(Node3D into, Mesh mesh, Material mat, int cap, bool tint, bool shadow = true) { Cap = cap; this.tint = tint; stride = tint ? 20 : 16; mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = tint, UseCustomData = true, Mesh = mesh, InstanceCount = cap, VisibleInstanceCount = 0, CustomAabb = new Aabb(new(-6000, -200, -6000), new(12000, 900, 12000)) }; buf = new float[cap * stride]; Node = new MultiMeshInstance3D { Multimesh = mm, MaterialOverride = mat, Visible = false, CastShadow = shadow ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off }; into.AddChild(Node); }
    public void Add(in Transform3D t, Color custom, Color tone = default)
    {
        if (Count >= Cap) return; int o = Count++ * stride; var b = buf; Vector3 x = t.Basis.X, y = t.Basis.Y, z = t.Basis.Z, p = t.Origin; b[o] = x.X; b[o + 1] = y.X; b[o + 2] = z.X; b[o + 3] = p.X; b[o + 4] = x.Y; b[o + 5] = y.Y; b[o + 6] = z.Y; b[o + 7] = p.Y; b[o + 8] = x.Z; b[o + 9] = y.Z; b[o + 10] = z.Z; b[o + 11] = p.Z; o += 12;
        if (tint) { b[o] = tone.R; b[o + 1] = tone.G; b[o + 2] = tone.B; b[o + 3] = tone.A; o += 4; } b[o] = custom.R; b[o + 1] = custom.G; b[o + 2] = custom.B; b[o + 3] = custom.A;
    }
    public void Use(Mesh m, Material mat) { mm.Mesh = m; Node.MaterialOverride = mat; } // another shape for the same copies
    public void ShadowOnly() => Node.CastShadow = GeometryInstance3D.ShadowCastingSetting.ShadowsOnly;
    public void Send() { Node.Visible = Count > 0; mm.VisibleInstanceCount = Count; if (Count > 0) RenderingServer.MultimeshSetBuffer(mm.GetRid(), buf); }
}
