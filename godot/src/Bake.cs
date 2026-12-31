using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Run once on the build machine (-- --bake): turns the exported town into one Godot scene, gen/town.scn.
public static class Bake
{
    const float WOOD = 34; // trees are kept in squares this wide, so that near and far pictures change over cleanly
    public static void Town()
    {
        var p = new Pack("town"); var geos = p.Head.GetProperty("geos"); DirAccess.MakeDirRecursiveAbsolute("res://gen"); var root = new Node3D { Name = "Town" }; var groups = new Dictionary<string, Node3D>(); var meshes = new Dictionary<(int, string), ArrayMesh>(); var mats = new Dictionary<string, Material>();
        Material Mat(string m) { if (!mats.TryGetValue(m, out var r)) { r = Mats.Get(m); ResourceSaver.Save(r, $"res://gen/{m}.res"); r.TakeOverPath($"res://gen/{m}.res"); mats[m] = r; } return r; }
        ArrayMesh Shape(int g, string m) { if (!meshes.TryGetValue((g, m), out var r)) { r = p.Shape(geos[g], m is "painted" or "stone" or "palmbark" or "bark" or "wall_plain"); r.SurfaceSetMaterial(0, Mat(m)); meshes[(g, m)] = r; } return r; }
        Node3D Group(string r) { if (!groups.TryGetValue(r, out var n)) { n = groups[r] = new Node3D { Name = r }; root.AddChild(n); n.Owner = root; } return n; }
        void Add(string role, GeometryInstance3D q, bool cast) { q.CastShadow = cast ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off; Group(role).AddChild(q); q.Owner = root; }
        var pool = new Dictionary<(string, int, string, bool, int, int), List<float>>(); int plain = 0;
        foreach (var e in p.Head.GetProperty("nodes").EnumerateArray())
        {
            string role = e.GetProperty("r").GetString(), m = e.GetProperty("m").GetString(); int g = e.GetProperty("g").GetInt32(); bool cast = e.GetProperty("cast").GetInt32() == 1;
            if (!e.TryGetProperty("n", out var cnt)) { Add(role, new MeshInstance3D { Mesh = Shape(g, m) }, cast && role != "skyline"); plain++; if (role == "skyline") Hide(p, geos[g], Group("occluders"), root); continue; }
            int n = cnt.GetInt32(); var f = p.Get<float>(e.GetProperty("f").GetInt32(), n * 12); var c = p.Get<byte>(e.GetProperty("c").GetInt32(), n * 4); float cell = role is "tree" or "wild" ? WOOD : role == "side" ? WOOD * 3 : 100;
            for (int i = 0; i < n; i++) { var k = (role, g, m, cast, Mathf.FloorToInt(f[i * 12 + 3] / cell), Mathf.FloorToInt(f[i * 12 + 11] / cell)); if (!pool.TryGetValue(k, out var l)) pool[k] = l = new(); for (int j = 0; j < 12; j++) l.Add(f[i * 12 + j]); for (int j = 0; j < 4; j++) l.Add(c[i * 4 + j] / 255f); }
        }
        // Far trees are pictures in wide squares, few to draw. Each knows the middle of its small square, so that it steps aside exactly when the near trees there appear
        var high = new Dictionary<(int, int), (float lo, float hi, float big)>(); foreach (var ((role, _, _, _, a, b), l) in pool) if (role == "tree") for (int i = 0; i < l.Count; i += 16) { float y = l[i + 7], s = new Vector3(l[i], l[i + 4], l[i + 8]).Length(); var o = high.GetValueOrDefault((a, b), (y, y, 1f)); high[(a, b)] = (MathF.Min(o.Item1, y), MathF.Max(o.Item2, y), MathF.Max(o.Item3, s)); }
        Vector3 Mid(int a, int b) { var (lo, hi, _) = high[(a, b)]; return new((a + 0.5f) * WOOD, (lo + hi) / 2 + 4, (b + 0.5f) * WOOD); }
        Aabb Box(int a, int b) { var (lo, hi, big) = high[(a, b)]; var h = new Vector3(WOOD / 2 + 6 * big, (hi - lo) / 2 + 6 * big, WOOD / 2 + 6 * big); return new(Mid(a, b) - h, h * 2); }
        // A tree's shadow comes from a hidden shape of solid leaf clusters and thick branches. Drawing the shadow of every see-through leaf card took most of the time of the whole picture
        var dark = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled }; ResourceSaver.Save(dark, "res://gen/shade.res"); dark.TakeOverPath("res://gen/shade.res"); var shades = new Dictionary<int, ArrayMesh>();
        ArrayMesh Shade(int g) { if (shades.TryGetValue(g, out var r)) return r; r = new ArrayMesh(); var a = new Godot.Collections.Array(); a.Resize((int)Mesh.ArrayType.Max); a[(int)Mesh.ArrayType.Vertex] = Clusters(p, geos[g]).Concat(Limbs(p, geos[g + 1])).ToArray(); /* a tree's bark follows its leaves */ r.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a); r.SurfaceSetMaterial(0, dark); return shades[g] = r; }
        foreach (var ((role, g, m, cast, cx, cz), l) in pool) { if (role == "tree" && cast && m != "bark") { var sm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = Shade(g), InstanceCount = l.Count / 16 }; sm.Buffer = l.Where((_, i) => i % 16 < 12).ToArray(); var q = new MultiMeshInstance3D { Multimesh = sm, CustomAabb = Box(cx, cz) }; Add("shade", q, true); q.CastShadow = GeometryInstance3D.ShadowCastingSetting.ShadowsOnly; }
            var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = role == "side", Mesh = Shape(g, m), InstanceCount = l.Count / 16 }; if (role == "side") { var w = new List<float>(); for (int i = 0; i < l.Count; i += 16) { w.AddRange(l.GetRange(i, 16)); var c = Mid(Mathf.FloorToInt(l[i + 3] / WOOD), Mathf.FloorToInt(l[i + 11] / WOOD)); w.AddRange(new[] { c.X, c.Y, c.Z, 0 }); } mm.Buffer = w.ToArray(); } else mm.Buffer = l.ToArray(); var one = new MultiMeshInstance3D { Multimesh = mm }; if (role == "tree") one.CustomAabb = Box(cx, cz); Add(role, one, cast && role is not ("side" or "tree")); }
        { var w = p.Head.GetProperty("wires"); int n = w[1].GetInt32(); var f = p.Get<float>(w[0].GetInt32(), n * 3); var cells = new Dictionary<(int, int), List<Vector3>>(); // wires become thin ribbons, so that they keep their width on a sharp screen
            for (int i = 0; i + 1 < n; i += 2) { Vector3 a = new(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]), b = new(f[i * 3 + 3], f[i * 3 + 4], f[i * 3 + 5]); var k = (Mathf.FloorToInt(a.X / 100), Mathf.FloorToInt(a.Z / 100)); if (!cells.TryGetValue(k, out var l)) cells[k] = l = new(); l.Add(a); l.Add(b); }
            var wire = new ShaderMaterial { Shader = GD.Load<Shader>("res://shaders/wire.gdshader") }; ResourceSaver.Save(wire, "res://gen/wire.res"); wire.TakeOverPath("res://gen/wire.res");
            foreach (var l in cells.Values) { var v = new List<Vector3>(); var uv = new List<Vector2>(); var nr = new List<Vector3>(); for (int i = 0; i < l.Count; i += 2) { Vector3 a = l[i], b = l[i + 1], s = (b - a).Normalized(); v.AddRange(new[] { a, b, b, a, b, a }); uv.AddRange(new Vector2[] { new(-1, 0), new(-1, 0), new(1, 0), new(-1, 0), new(1, 0), new(1, 0) }); for (int k = 0; k < 6; k++) nr.Add(s); } var a2 = new Godot.Collections.Array(); a2.Resize((int)Mesh.ArrayType.Max); a2[(int)Mesh.ArrayType.Vertex] = v.ToArray(); a2[(int)Mesh.ArrayType.Normal] = nr.ToArray(); a2[(int)Mesh.ArrayType.TexUV] = uv.ToArray(); var am = new ArrayMesh(); am.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a2); am.SurfaceSetMaterial(0, wire); Add("detail", new MeshInstance3D { Mesh = am }, false); } }
        var ps = new PackedScene(); ps.Pack(root); var err = ResourceSaver.Save(ps, "res://gen/town.scn", ResourceSaver.SaverFlags.Compress); GD.Print($"town: {plain} pieces, {pool.Count} groups, {meshes.Count} shapes, {err}"); root.Free();
    }
    // Every third leaf card, as five solid scraps with together about as much leaf as the cards they stand for
    static Vector3[] Clusters(Pack p, JsonElement g)
    {
        var v = p.V3(g.GetProperty("pos"), g.GetProperty("n").GetInt32()); var r = new Random(7); var o = new List<Vector3>(); float R() => r.NextSingle();
        for (int c = 0; c + 3 < v.Length; c += 12) { Vector3 a = v[c], x = v[c + 1] - a, y = v[c + 3] - a; float size = 0.46f / MathF.Max(0.3f, (x.Length() + y.Length()) / 2); for (int k = 0; k < 5; k++) { float u = 0.22f + 0.56f * R(), w = 0.22f + 0.56f * R(), t = R() * 6.28f; for (int j = 0; j < 3; j++) { float an = t + j * 2.094f + R() * 0.5f; o.Add(a + x * (u + MathF.Cos(an) * size) + y * (w + MathF.Sin(an) * size)); } } } return o.ToArray();
    }
    // The trunk and the thicker branches
    static Vector3[] Limbs(Pack p, JsonElement g)
    {
        int n = g.GetProperty("n").GetInt32(), ni = g.GetProperty("ni").GetInt32(), off = g.GetProperty("idx").GetInt32(); var v = p.V3(g.GetProperty("pos"), n); var ix = p.Get<ushort>(off, ni); var t = new List<(float a, Vector3 x, Vector3 y, Vector3 z)>(); for (int i = 0; i < ni; i += 3) { Vector3 x = v[ix[i]], y = v[ix[i + 1]], z = v[ix[i + 2]]; t.Add(((y - x).Cross(z - x).Length(), x, y, z)); }
        float top = v.Max(q => q.Y); return t.Where(q => q.x.Y < top * 0.45f || q.a > 0.03f).SelectMany(q => new[] { q.x, q.y, q.z }).ToArray();
    }
    // The plain block of every building hides what is behind it
    static void Hide(Pack p, JsonElement g, Node3D into, Node root)
    {
        int n = g.GetProperty("n").GetInt32(), ni = g.GetProperty("ni").GetInt32(); var v = p.V3(g.GetProperty("pos"), n); var cells = new Dictionary<(int, int), (List<Vector3> v, List<int> i, Dictionary<int, int> at)>(); bool wide = g.GetProperty("wide").GetBoolean(); int off = g.GetProperty("idx").GetInt32(); var big = wide ? p.Get<uint>(off, ni) : default; var small = wide ? default : p.Get<ushort>(off, ni);
        for (int t = 0; t < ni; t += 3) { int A = wide ? (int)big[t] : small[t], B = wide ? (int)big[t + 1] : small[t + 1], C = wide ? (int)big[t + 2] : small[t + 2]; var k = (Mathf.FloorToInt(v[A].X / 120), Mathf.FloorToInt(v[A].Z / 120)); if (!cells.TryGetValue(k, out var c)) cells[k] = c = (new(), new(), new()); foreach (int q in new[] { A, B, C }) { if (!c.at.TryGetValue(q, out int j)) { c.at[q] = j = c.v.Count; c.v.Add(new(v[q].X, Mathf.Max(0, v[q].Y - 0.6f), v[q].Z)); } c.i.Add(j); } }
        foreach (var c in cells.Values) { var o = new ArrayOccluder3D(); o.SetArrays(c.v.ToArray(), c.i.ToArray()); var q = new OccluderInstance3D { Occluder = o }; into.AddChild(q); q.Owner = root; }
    }
}
