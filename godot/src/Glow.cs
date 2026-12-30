using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Street lamps and headlights near the camera as true lights, soft halos round every lamp, and falling rain.
public sealed class Glow
{
    readonly Many halo; readonly List<OmniLight3D> lamps = new(); readonly List<SpotLight3D> beams = new(); readonly Land land; readonly Node3D rain; readonly ShaderMaterial drops; public int most = 10; readonly List<(float d, Vector3 p)> near = new(); float next;
    public Glow(Land land, Node3D into)
    {
        this.land = land; var sh = new Shader { Code = "shader_type spatial;render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled;varying vec3 c;void vertex(){c=INSTANCE_CUSTOM.rgb;float s=length(MODEL_MATRIX[0].xyz);MODELVIEW_MATRIX=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0]*s,INV_VIEW_MATRIX[1]*s,INV_VIEW_MATRIX[2]*s,MODEL_MATRIX[3]);}void fragment(){float r=length(UV-.5)*2.;float k=pow(max(0.,1.-r),2.6)*.55+smoothstep(.22,.08,r);ALBEDO=c*k;ALPHA=1.;}" };
        halo = new Many(into, new QuadMesh { Size = Vector2.One }, new ShaderMaterial { Shader = sh }, 400, false, false);
        for (int i = 0; i < 16; i++) { var l = new OmniLight3D { OmniRange = 15, OmniAttenuation = 1.2f, LightColor = new(1, 0.83f, 0.6f), LightEnergy = 0, Visible = false, LightSpecular = 1.4f }; into.AddChild(l); lamps.Add(l); } for (int i = 0; i < 5; i++) { var l = new SpotLight3D { SpotRange = 24, SpotAngle = 28, SpotAttenuation = 1.2f, LightColor = new(1, 0.94f, 0.84f), Visible = false }; into.AddChild(l); beams.Add(l); }
        var rs = new Shader { Code = "shader_type spatial;render_mode unshaded,blend_mix,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled,skip_vertex_transform;global uniform float g_clock;global uniform float g_rain;global uniform vec3 g_haze;varying float a;void vertex(){vec3 b=vec3(UV2,CUSTOM0.x);vec3 box=vec3(26.,14.,26.);vec3 p=b*box;p.y-=g_clock*(11.+b.x*4.);p.x+=g_clock*.6;vec3 cam=INV_VIEW_MATRIX[3].xyz;p=cam+mod(p-cam,box)-box*.5;vec4 v=VIEW_MATRIX*vec4(p,1.);vec4 e=VIEW_MATRIX*vec4(p+vec3(-.02,.5,0.),1.);vec3 m=mix(v.xyz,e.xyz,UV.y);m.x+=(UV.x-.5)*.0085*max(1.,-v.z*.16);VERTEX=m;a=smoothstep(.6,2.,-v.z)*smoothstep(14.,7.,-v.z)*step(b.y*.98+.01,g_rain);}void fragment(){ALBEDO=g_haze*1.3+.12;ALPHA=a*.34*(1.-abs(UV.x-.5)*1.4);}" };
        int n = 1400; var v = new Vector3[n * 4]; var uv = new Vector2[n * 4]; var u2 = new Vector2[n * 4]; var c0 = new float[n * 4]; var ix = new int[n * 6]; for (int i = 0; i < n; i++) { float a = U.Rnd(), b = U.Rnd(), c = U.Rnd(); for (int k = 0; k < 4; k++) { uv[i * 4 + k] = new(k is 1 or 2 ? 1 : 0, k >= 2 ? 1 : 0); u2[i * 4 + k] = new(a, b); c0[i * 4 + k] = c; } int o = i * 4; new[] { o, o + 1, o + 2, o, o + 2, o + 3 }.CopyTo(ix, i * 6); }
        var arr = new Godot.Collections.Array(); arr.Resize((int)Mesh.ArrayType.Max); arr[(int)Mesh.ArrayType.Vertex] = v; arr[(int)Mesh.ArrayType.TexUV] = uv; arr[(int)Mesh.ArrayType.TexUV2] = u2; arr[(int)Mesh.ArrayType.Custom0] = c0; arr[(int)Mesh.ArrayType.Index] = ix; var mesh = new ArrayMesh(); mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arr, null, null, (Mesh.ArrayFormat)((ulong)Mesh.ArrayCustomFormat.RFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift)); drops = new ShaderMaterial { Shader = rs }; rain = new MeshInstance3D { Mesh = mesh, MaterialOverride = drops, CustomAabb = new(new(-9000, -900, -9000), new(18000, 1800, 18000)), Visible = false, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off }; into.AddChild(rain);
    }
    public void Update(Vector3 eye, Vector3 ahead, Weather w, List<Veh> moving, Veh mine, bool inside, float dt)
    {
        this.eye = eye; rain.Visible = w.Rain > 0.02f; halo.Count = 0; float on = w.Lamp; if (on < 0.03f) { foreach (var l in lamps) l.Visible = false; foreach (var b in beams) b.Visible = false; halo.Send(); return; }
        if ((next -= dt) < 0) { next = 0.25f; near.Clear(); var c = eye + ahead * 14; foreach (var p in land.lamps) { float d = U.Hyp(p.X - c.X, p.Z - c.Z); if (d < 240) near.Add((d, p)); } near.Sort((a, b) => a.d.CompareTo(b.d)); for (int i = 0; i < lamps.Count; i++) { bool ok = i < most && i < near.Count && near[i].d < 70; lamps[i].Visible = ok; if (!ok) continue; lamps[i].Position = near[i].p - new Vector3(0, 0.35f, 0); } }
        for (int i = 0; i < lamps.Count; i++) if (lamps[i].Visible) lamps[i].LightEnergy = 1.7f * on * Mathf.Clamp((70 - near[i].d) / 20, 0, 1);
        foreach (var (d, p) in near) { float k = on * 2.2f; halo.Add(new(Basis.Identity.Scaled(Vector3.One * (1.7f + d * 0.008f)), p), new(1 * k, 0.8f * k, 0.52f * k, 0)); }
        int n = 0; foreach (var v in moving.Where(q => q.far < 200 && q.mode is Mode.Drive or Mode.Hunt).OrderBy(q => q.far).Take(60)) { Lights(v, on); if (n < beams.Count && v.far < 60) { var b = beams[n++]; b.Visible = true; b.LightEnergy = 5 * on; b.LookAtFromPosition(new(v.rx + MathF.Sin(v.ryaw) * v.k.hl, v.y + 0.75f, v.rz + MathF.Cos(v.ryaw) * v.k.hl), new(v.rx + MathF.Sin(v.ryaw) * 16, v.y, v.rz + MathF.Cos(v.ryaw) * 16), Vector3.Up); } } for (; n < beams.Count; n++) beams[n].Visible = false; if (inside) Lights(mine, on); halo.Send();
    }
    Vector3 eye;
    void Lights(Veh v, float on)
    {
        float s = MathF.Sin(v.ryaw), c = MathF.Cos(v.ryaw); void Put(float side, float fwd, float up, float size, float r, float g, float b) => halo.Add(new(Basis.Identity.Scaled(Vector3.One * size), new(v.rx + c * side + s * fwd, v.y + up, v.rz - s * side + c * fwd)), new(r, g, b, 0)); float w = v.k.two ? 0 : v.k.hw * 0.68f, f = v.k.hl + 0.08f, k = on * 2.4f, t = on * (v.brake ? 2.2f : 0.7f), up = v.k.name == "bus" ? 0.85f : 0.68f; float ex = eye.X - v.rx, ez = eye.Z - v.rz, el = U.Hyp(ex, ez) + 0.01f, face = (ex * s + ez * c) / el; k *= U.Clamp(face * 1.6f + 0.1f, 0, 1) * U.Clamp(el / 7, 0.35f, 1); t *= U.Clamp(-face * 1.6f + 0.2f, 0, 1); /* a lamp dazzles only from in front */
        Put(w, f, up, 1.05f, k, k * 0.95f, k * 0.86f); if (w > 0) Put(-w, f, up, 1.05f, k, k * 0.95f, k * 0.86f); Put(w, -f, up + 0.08f, 0.75f, t, t * 0.07f, t * 0.03f); if (w > 0) Put(-w, -f, up + 0.08f, 0.75f, t, t * 0.07f, t * 0.03f);
    }
}
