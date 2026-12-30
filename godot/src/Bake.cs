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
            int n = cnt.GetInt32(); var f = p.Get<float>(e.GetProperty("f").GetInt32(), n * 12); var c = p.Get<byte>(e.GetProperty("c").GetInt32(), n * 4); float cell = role is "tree" or "side" or "wild" ? WOOD : 100;
            for (int i = 0; i < n; i++) { var k = (role, g, m, cast, Mathf.FloorToInt(f[i * 12 + 3] / cell), Mathf.FloorToInt(f[i * 12 + 11] / cell)); if (!pool.TryGetValue(k, out var l)) pool[k] = l = new(); for (int j = 0; j < 12; j++) l.Add(f[i * 12 + j]); for (int j = 0; j < 4; j++) l.Add(c[i * 4 + j] / 255f); }
        }
        foreach (var ((role, g, m, cast, _, _), l) in pool) { var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = Shape(g, m), InstanceCount = l.Count / 16 }; mm.Buffer = l.ToArray(); Add(role, new MultiMeshInstance3D { Multimesh = mm }, cast && role != "side"); }
        { var w = p.Head.GetProperty("wires"); int n = w[1].GetInt32(); var f = p.Get<float>(w[0].GetInt32(), n * 3); var cells = new Dictionary<(int, int), List<Vector3>>(); // wires become thin ribbons, so that they keep their width on a sharp screen
            for (int i = 0; i + 1 < n; i += 2) { Vector3 a = new(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]), b = new(f[i * 3 + 3], f[i * 3 + 4], f[i * 3 + 5]); var k = (Mathf.FloorToInt(a.X / 100), Mathf.FloorToInt(a.Z / 100)); if (!cells.TryGetValue(k, out var l)) cells[k] = l = new(); l.Add(a); l.Add(b); }
            var wire = new StandardMaterial3D { AlbedoColor = new Color(0.07f, 0.075f, 0.08f), Roughness = 0.7f, CullMode = BaseMaterial3D.CullModeEnum.Disabled }; ResourceSaver.Save(wire, "res://gen/wire.res"); wire.TakeOverPath("res://gen/wire.res");
            foreach (var l in cells.Values) { var v = new List<Vector3>(); var nr = new List<Vector3>(); for (int i = 0; i < l.Count; i += 2) { Vector3 a = l[i], b = l[i + 1], s = (b - a).Normalized(), side = s.Cross(Vector3.Up).Normalized() * 0.011f, up = side.Cross(s).Normalized() * 0.011f; foreach (var o in new[] { side, up }) { v.AddRange(new[] { a - o, b - o, b + o, a - o, b + o, a + o }); for (int k = 0; k < 6; k++) nr.Add(Vector3.Up); } } var a2 = new Godot.Collections.Array(); a2.Resize((int)Mesh.ArrayType.Max); a2[(int)Mesh.ArrayType.Vertex] = v.ToArray(); a2[(int)Mesh.ArrayType.Normal] = nr.ToArray(); var am = new ArrayMesh(); am.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a2); am.SurfaceSetMaterial(0, wire); Add("detail", new MeshInstance3D { Mesh = am }, false); } }
        var ps = new PackedScene(); ps.Pack(root); var err = ResourceSaver.Save(ps, "res://gen/town.scn", ResourceSaver.SaverFlags.Compress); GD.Print($"town: {plain} pieces, {pool.Count} groups, {meshes.Count} shapes, {err}"); root.Free();
    }
    // The plain block of every building hides what is behind it
    static void Hide(Pack p, JsonElement g, Node3D into, Node root)
    {
        int n = g.GetProperty("n").GetInt32(), ni = g.GetProperty("ni").GetInt32(); var v = p.V3(g.GetProperty("pos"), n); var cells = new Dictionary<(int, int), (List<Vector3> v, List<int> i, Dictionary<int, int> at)>(); bool wide = g.GetProperty("wide").GetBoolean(); int off = g.GetProperty("idx").GetInt32(); var big = wide ? p.Get<uint>(off, ni) : default; var small = wide ? default : p.Get<ushort>(off, ni);
        for (int t = 0; t < ni; t += 3) { int A = wide ? (int)big[t] : small[t], B = wide ? (int)big[t + 1] : small[t + 1], C = wide ? (int)big[t + 2] : small[t + 2]; var k = (Mathf.FloorToInt(v[A].X / 120), Mathf.FloorToInt(v[A].Z / 120)); if (!cells.TryGetValue(k, out var c)) cells[k] = c = (new(), new(), new()); foreach (int q in new[] { A, B, C }) { if (!c.at.TryGetValue(q, out int j)) { c.at[q] = j = c.v.Count; c.v.Add(new(v[q].X, Mathf.Max(0, v[q].Y - 0.6f), v[q].Z)); } c.i.Add(j); } }
        foreach (var c in cells.Values) { var o = new ArrayOccluder3D(); o.SetArrays(c.v.ToArray(), c.i.ToArray()); var q = new OccluderInstance3D { Occluder = o }; into.AddChild(q); q.Owner = root; }
    }
}
