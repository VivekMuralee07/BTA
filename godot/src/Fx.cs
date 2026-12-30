using Godot; using System; using System.Collections.Generic;
namespace Namma;

// Glass, sparks, dust, smoke, spray and the marks tyres leave.
public sealed class Fx
{
    struct Bit { public Vector3 p, v; public float life, max, size, grow, fall, drag, floor; public Color c; } readonly Bit[] bits = new Bit[420]; int at; readonly Many many, marks; readonly Transform3D[] mark = new Transform3D[360]; readonly float[] dark = new float[360]; int markN, markAt; bool fresh; readonly Land land; readonly Vector3[] prev = new Vector3[2]; bool on;
    public Fx(Land land, Node3D into)
    {
        this.land = land; many = new Many(into, new QuadMesh { Size = Vector2.One }, new ShaderMaterial { Shader = new Shader { Code = "shader_type spatial;render_mode unshaded,blend_mix,depth_draw_never,cull_disabled,shadows_disabled;global uniform float g_night;varying vec4 c;void vertex(){c=INSTANCE_CUSTOM;float s=length(MODEL_MATRIX[0].xyz);float h=fract(sin(float(INSTANCE_ID)*12.9898)*43758.5)*6.28;vec2 q=mat2(vec2(cos(h),sin(h)),vec2(-sin(h),cos(h)))*VERTEX.xy;MODELVIEW_MATRIX=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0]*s,INV_VIEW_MATRIX[1]*s,INV_VIEW_MATRIX[2]*s,MODEL_MATRIX[3]);VERTEX.xy=q;}float h2(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}void fragment(){float r=length(UV-.5)*2.;float w=n2(UV*4.+c.rg*20.)*.6+n2(UV*9.)*.4;ALBEDO=c.rgb*mix(1.,.1,g_night*step(c.r,.95));ALPHA=c.a*smoothstep(1.,.2,r+(w-.5)*.7);}" } }, 420, false, false);
        marks = new Many(into, new PlaneMesh { Size = Vector2.One }, new ShaderMaterial { RenderPriority = 6, Shader = new Shader { Code = "shader_type spatial;render_mode unshaded,blend_mix,depth_draw_never,shadows_disabled;varying float a;void vertex(){a=INSTANCE_CUSTOM.r;}void fragment(){ALBEDO=vec3(.008);ALPHA=a*smoothstep(0.,.25,min(UV.x,1.-UV.x))*smoothstep(90.,40.,-VERTEX.z);}" } }, 360, false, false);
    }
    void Add(Vector3 p, Vector3 v, float life, float size, Color c, float grow = 0, float fall = 9.8f, float drag = 0, float floor = -99) => bits[at = (at + 1) % bits.Length] = new Bit { p = p, v = v, life = life, max = life, size = size, c = c, grow = grow, fall = fall, drag = drag, floor = floor }; static float R => U.Rnd() - 0.5f;
    public void Crash(float x, float y, float z, float dv) { var p = new Vector3(x, y + 0.6f, z); int n = (int)MathF.Min(40, 4 + dv * 3.4f); for (int i = 0; i < n; i++) { bool glass = i % 3 != 0; Add(p + new Vector3(0, R * 0.4f, 0), new(R * dv, 1 + U.Rnd() * dv * 0.45f, R * dv), 0.5f + U.Rnd() * 0.7f, glass ? 0.045f : 0.03f, glass ? new(0.75f, 0.88f, 0.92f, 0.9f) : new(1, 0.62f, 0.2f, 1), floor: y); } for (int i = 0; i < MathF.Min(9, dv); i++) Add(p + new Vector3(R, -0.2f, R), new(R * 2.4f, 0.6f, R * 2.4f), 1.2f, 0.5f, new(0.5f, 0.46f, 0.4f, 0.28f), 1.7f, 0, 2); }
    public void Chip(Vector3 p, bool spark) { for (int i = 0; i < 4; i++) Add(p, new(R * 2.4f, 0.6f + U.Rnd() * 1.6f, R * 2.4f), 0.35f + U.Rnd() * 0.3f, spark ? 0.022f : 0.03f, spark ? new(1, 0.75f, 0.35f, 1) : new(0.5f, 0.46f, 0.4f, 0.9f), floor: p.Y - 1.5f); Add(p, new(R * 0.5f, 0.35f, R * 0.5f), 0.7f, 0.14f, new(0.62f, 0.58f, 0.52f, 0.34f), 0.9f, 0, 1.5f); }
    public void Thud(float x, float y, float z) { for (int i = 0; i < 3; i++) Add(new(x + R * 0.2f, y + R * 0.2f, z + R * 0.2f), new(R, 0.4f, R), 0.4f, 0.12f, new(0.42f, 0.33f, 0.3f, 0.35f), 0.8f, 0.5f, 2); }
    public void Dust(float x, float y, float z, float v, bool sand) => Add(new(x, y + 0.15f, z), new(R * 1.4f, 0.5f + v * 0.05f, R * 1.4f), 0.9f + U.Rnd() * 0.8f, 0.4f + v * 0.02f, sand ? new(0.76f, 0.66f, 0.5f, 0.24f) : new(0.5f, 0.42f, 0.3f, 0.22f), 1.5f, 0.3f, 1.4f);
    public void Splash(float x, float y, float z, float v, int n = 6) { for (int i = 0; i < n; i++) Add(new(x + R * 1.6f, y, z + R * 1.6f), new(R * v * 0.7f, 1 + U.Rnd() * v * 0.5f, R * v * 0.7f), 0.5f + U.Rnd() * 0.5f, 0.1f + U.Rnd() * 0.22f, new(0.86f, 0.93f, 0.95f, 0.5f), 0.5f, 9.8f, 0, y - 0.3f); }
    public void Spray(float x, float y, float z, float v) => Add(new(x + R * 0.5f, y + 0.15f, z + R * 0.5f), new(R * 1.2f, 0.7f + v * 0.05f, R * 1.2f), 0.45f, 0.35f, new(0.75f, 0.8f, 0.84f, 0.13f), 1.7f, 2, 1);
    public void Smoke(float x, float y, float z, bool black) => Add(new(x + R * 0.5f, y, z + R * 0.5f), new(0.3f, 1.5f, 0.1f), 1.9f, 0.35f, black ? new(0.06f, 0.06f, 0.06f, 0.5f) : new(0.72f, 0.72f, 0.72f, 0.26f), 1.2f, -0.4f, 0.5f);
    public void Puff(float x, float y, float z) => Add(new(x, y, z), new(R * 0.4f, 0.35f, R * 0.4f), 1.1f, 0.14f, new(0.45f, 0.45f, 0.47f, 0.13f), 0.7f, -0.1f, 0.8f); public void Rubber(float x, float y, float z) => Add(new(x, y + 0.1f, z), new(R, 0.5f, R), 1.1f, 0.4f, new(0.7f, 0.7f, 0.72f, 0.16f), 1.4f, 0, 1.2f);
    // Two dark lines behind sliding wheels
    public void Skid(Car c, float hard)
    {
        if (hard <= 0) { on = false; return; } var v = c.v; float s = MathF.Sin(v.yaw), q = MathF.Cos(v.yaw), b = v.k.drive.@base / 2, t = v.k.drive.track / 2; for (int i = 0; i < 2; i++)
        {
            float k = i == 0 ? t : -t; if (v.k.two) { if (i == 1) break; k = 0; } float x = v.x - s * b + q * k, z = v.z - q * b - s * k; var p = new Vector3(x, land.Height(x, z) + 0.03f, z); if (!on) { prev[i] = p; continue; } var d = p - prev[i]; float l = d.Length(); if (l < 0.35f) continue; if (l < 3) { float yaw = MathF.Atan2(d.X, d.Z), up = -MathF.Asin(U.Clamp(d.Y / l, -1, 1)); mark[markAt] = new(Basis.FromEuler(new(up, yaw, 0), EulerOrder.Yxz) * Basis.Identity.Scaled(new(v.k.two ? 0.1f : 0.19f, 1, l + 0.04f)), (p + prev[i]) / 2); dark[markAt] = U.Clamp(hard, 0.15f, 0.62f); markAt = (markAt + 1) % mark.Length; markN = Math.Min(mark.Length, markN + 1); fresh = true; } prev[i] = p;
        } on = true;
    }
    public void Update(float dt)
    {
        many.Count = 0; for (int i = 0; i < bits.Length; i++) { ref var b = ref bits[i]; if (b.life <= 0) continue; b.life -= dt; float d = MathF.Exp(-b.drag * dt); b.v.X *= d; b.v.Z *= d; b.v.Y -= b.fall * dt; b.p += b.v * dt; b.size += b.grow * dt; if (b.fall > 0 && b.p.Y < b.floor + 0.03f) { b.p.Y = b.floor + 0.03f; b.v = new(b.v.X * 0.6f, b.v.Y * -0.3f, b.v.Z * 0.6f); } many.Add(new(Basis.Identity.Scaled(Vector3.One * MathF.Max(0.01f, b.size)), b.p), b.c with { A = b.c.A * MathF.Min(1, MathF.Max(0, b.life) / b.max * 1.8f) }); } many.Send();
        if (fresh) { fresh = false; marks.Count = 0; for (int i = 0; i < markN; i++) marks.Add(mark[i], new(dark[i], 0, 0, 0)); marks.Send(); }
    }
}
