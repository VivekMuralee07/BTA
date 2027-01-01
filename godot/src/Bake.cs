using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

// Run once on the build machine (-- --bake): turns the exported town into one Godot scene, gen/town.scn.
public static class Bake
{
    const float WOOD = 34; // trees are kept in squares this wide, so that near and far pictures change over cleanly
    const int COUNTRY = 4669; // from here on the shapes belong to the country round the town
    // The shapes that the wider city uses again: which of the exported ones, its surface, and how many corners it has as a check
    static readonly Dictionary<string, (int g, string m, int n)> SHAPES = new() { ["leaf0"] = (6, "leaves", 1800), ["bark0"] = (7, "bark", 810), ["side0"] = (8, "leaves_far", 4), ["leaf1"] = (9, "leaves", 1800), ["bark1"] = (10, "bark", 799), ["side1"] = (11, "leaves_far", 4), ["leaf2"] = (12, "leaves", 1800), ["bark2"] = (13, "bark", 810), ["side2"] = (14, "leaves_far", 4), ["litter0"] = (19, "litter", 4), ["litter1"] = (34, "litter", 4), ["tank"] = (20, "wall_plain", 76), ["dish"] = (21, "painted", 648), ["pole"] = (22, "painted", 528), ["bush0"] = (35, "leaves", 68), ["bush1"] = (36, "leaves", 68), ["box"] = (226, "painted", 216), ["bin"] = (227, "painted", 312), ["pot"] = (228, "painted", 1020), ["rubbish"] = (229, "painted", 1728), ["cart"] = (246, "painted", 4920), ["board"] = (247, "painted", 216), ["stall"] = (263, "painted", 1416), ["bollard"] = (290, "painted", 432), ["scar0"] = (230, "scar", 4), ["scar1"] = (248, "scar", 4), ["scar2"] = (249, "scar", 4), ["gate"] = (3812, "gate", 24), ["door"] = (3811, "facade", 24), ["stone0"] = (4679, "stone", 252), ["stone1"] = (4680, "stone", 252), ["palm0"] = (4681, "palmleaf", 462), ["trunk0"] = (4682, "palmbark", 104), ["palm1"] = (4683, "palmleaf", 462), ["trunk1"] = (4684, "palmbark", 104) };
    static int gone; static readonly List<Site> plots = Site.All();
    public static void Town()
    {
        var p = new Pack("town"); var geos = p.Head.GetProperty("geos"); DirAccess.MakeDirRecursiveAbsolute("res://gen"); var root = new Node3D { Name = "Town" }; var groups = new Dictionary<string, Node3D>(); var meshes = new Dictionary<(int, string), ArrayMesh>(); var mats = new Dictionary<string, Material>();
        Material Mat(string m) { if (!mats.TryGetValue(m, out var r)) { r = Mats.Get(m); ResourceSaver.Save(r, $"res://gen/{m}.res"); r.TakeOverPath($"res://gen/{m}.res"); mats[m] = r; } return r; }
        ArrayMesh Shape(int g, string m) { if (!meshes.TryGetValue((g, m), out var r)) { r = p.Shape(geos[g], m is "painted" or "stone" or "palmbark" or "bark" or "wall_plain"); r.SurfaceSetMaterial(0, Mat(m)); meshes[(g, m)] = r; } return r; }
        Node3D Group(string r) { if (!groups.TryGetValue(r, out var n)) { n = groups[r] = new Node3D { Name = r }; root.AddChild(n); n.Owner = root; } return n; }
        void Add(string role, GeometryInstance3D q, bool cast) { q.CastShadow = cast ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off; Group(role).AddChild(q); q.Owner = root; }
        var pool = new Dictionary<(string, int, string, bool, int, int), List<float>>(); int plain = 0; var land = new Land(); var old = new Land(false);
        foreach (var e in p.Head.GetProperty("nodes").EnumerateArray())
        {
            string role = e.GetProperty("r").GetString(), m = e.GetProperty("m").GetString(); int g = e.GetProperty("g").GetInt32(); bool cast = e.GetProperty("cast").GetInt32() == 1; if (role == "detail" && m is "leaves" or "blossom") cast = false; if (role is "land" or "landfar") continue; // the land is made from its heights when the game starts (City.Far)
            if (role == "detail" && m == "wall") { Blocks(p, geos[g], Mat("wall"), (q, big) => Add(role, q, cast && big)); plain++; continue; }
            if (!e.TryGetProperty("n", out var cnt)) { if (role == "skyline") foreach (var part in Cut(Shape(g, m), 400)) Add(role, new MeshInstance3D { Mesh = part }, false); else Add(role, new MeshInstance3D { Mesh = Shape(g, m) }, cast); plain++; if (role == "skyline") Hide(p, geos[g], Group("occluders"), root); continue; }
            int n = cnt.GetInt32(); var f = p.Get<float>(e.GetProperty("f").GetInt32(), n * 12).ToArray(); var c = p.Get<byte>(e.GetProperty("c").GetInt32(), n * 4); float cell = role is "tree" or "wild" ? WOOD : role == "side" ? WOOD * 3 : 100;
            bool country = g >= COUNTRY; for (int i = 0; i < n; i++) { if (plots.Any(s => s.Inside(f[i * 12 + 3], f[i * 12 + 11]))) { gone++; continue; } if (g == 231 && f[i * 12 + 3] < -540) { gone++; continue; } if ((role is "tree" or "side") && !country && f[i * 12 + 11] < -860 && land.metro.Dist(f[i * 12 + 3], f[i * 12 + 11]) < 7) { gone++; continue; } if (country && f[i * 12 + 3] < -290) { float x = f[i * 12 + 3], z = f[i * 12 + 11]; if (land.Town(x, z) < 48) { gone++; continue; } f[i * 12 + 7] += land.Raw(x, z) - old.Raw(x, z); } var k = (role, g, m, cast, Mathf.FloorToInt(f[i * 12 + 3] / cell), Mathf.FloorToInt(f[i * 12 + 11] / cell)); if (!pool.TryGetValue(k, out var l)) pool[k] = l = new(); for (int j = 0; j < 12; j++) l.Add(f[i * 12 + j]); for (int j = 0; j < 4; j++) l.Add(c[i * 4 + j] / 255f); }
        }
        foreach (var (name, (g, m, n)) in SHAPES) { if (geos[g].GetProperty("n").GetInt32() != n) throw new Exception($"{name} is no longer shape {g}: the town was exported anew"); ResourceSaver.Save(Shape(g, m), $"res://gen/shape_{name}.res", ResourceSaver.SaverFlags.Compress); Shape(g, m).TakeOverPath($"res://gen/shape_{name}.res"); } Mat("land");
        // Far trees are pictures in wide squares, few to draw. Each knows the middle of its small square, so that it steps aside exactly when the near trees there appear
        var high = new Dictionary<(int, int), (float lo, float hi, float big)>(); foreach (var ((role, _, _, _, a, b), l) in pool) if (role == "tree") for (int i = 0; i < l.Count; i += 16) { float y = l[i + 7], s = new Vector3(l[i], l[i + 4], l[i + 8]).Length(); var o = high.GetValueOrDefault((a, b), (y, y, 1f)); high[(a, b)] = (MathF.Min(o.Item1, y), MathF.Max(o.Item2, y), MathF.Max(o.Item3, s)); }
        Vector3 Mid(int a, int b) { var (lo, hi, _) = high[(a, b)]; return new((a + 0.5f) * WOOD, (lo + hi) / 2 + 4, (b + 0.5f) * WOOD); }
        Aabb Box(int a, int b) { var (lo, hi, big) = high[(a, b)]; var h = new Vector3(WOOD / 2 + 6 * big, (hi - lo) / 2 + 6 * big, WOOD / 2 + 6 * big); return new(Mid(a, b) - h, h * 2); }
        // A tree's shadow comes from a hidden shape of solid leaf clusters and thick branches. Drawing the shadow of every see-through leaf card took most of the time of the whole picture
        var dark = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled }; ResourceSaver.Save(dark, "res://gen/shade.res"); dark.TakeOverPath("res://gen/shade.res"); var shades = new Dictionary<int, ArrayMesh>();
        ArrayMesh Shade(int g) { if (shades.TryGetValue(g, out var r)) return r; r = new ArrayMesh(); var a = new Godot.Collections.Array(); a.Resize((int)Mesh.ArrayType.Max); a[(int)Mesh.ArrayType.Vertex] = Clusters(p, geos[g]).Concat(Limbs(p, geos[g + 1])).ToArray(); /* a tree's bark follows its leaves */ r.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a); r.SurfaceSetMaterial(0, dark); return shades[g] = r; }
        for (int k = 0; k < 3; k++) { var q = Shade(6 + k * 3); ResourceSaver.Save(q, $"res://gen/shape_shade{k}.res", ResourceSaver.SaverFlags.Compress); q.TakeOverPath($"res://gen/shape_shade{k}.res"); }
        foreach (var ((role, g, m, cast, cx, cz), l) in pool) { if (role == "tree" && cast && m != "bark") { var sm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = Shade(g), InstanceCount = l.Count / 16 }; sm.Buffer = l.Where((_, i) => i % 16 < 12).ToArray(); var q = new MultiMeshInstance3D { Multimesh = sm, CustomAabb = Box(cx, cz) }; Add("shade", q, true); q.CastShadow = GeometryInstance3D.ShadowCastingSetting.ShadowsOnly; }
            var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = role == "side", Mesh = Shape(g, m), InstanceCount = l.Count / 16 }; if (role == "side") { var w = new List<float>(); for (int i = 0; i < l.Count; i += 16) { w.AddRange(l.GetRange(i, 16)); var c = Mid(Mathf.FloorToInt(l[i + 3] / WOOD), Mathf.FloorToInt(l[i + 11] / WOOD)); w.AddRange(new[] { c.X, c.Y, c.Z, 0 }); } mm.Buffer = w.ToArray(); } else mm.Buffer = l.ToArray(); var one = new MultiMeshInstance3D { Multimesh = mm }; if (role == "tree") one.CustomAabb = Box(cx, cz); Add(role, one, cast && role is not ("side" or "tree")); }
        { var w = p.Head.GetProperty("wires"); int n = w[1].GetInt32(); var f = p.Get<float>(w[0].GetInt32(), n * 3); var cells = new Dictionary<(int, int), List<Vector3>>(); // wires become thin ribbons, so that they keep their width on a sharp screen
            for (int i = 0; i + 1 < n; i += 2) { Vector3 a = new(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]), b = new(f[i * 3 + 3], f[i * 3 + 4], f[i * 3 + 5]); var k = (Mathf.FloorToInt(a.X / 100), Mathf.FloorToInt(a.Z / 100)); if (!cells.TryGetValue(k, out var l)) cells[k] = l = new(); l.Add(a); l.Add(b); }
            var wire = new ShaderMaterial { Shader = GD.Load<Shader>("res://shaders/wire.gdshader") }; ResourceSaver.Save(wire, "res://gen/wire.res"); wire.TakeOverPath("res://gen/wire.res");
            foreach (var l in cells.Values) { var v = new List<Vector3>(); var uv = new List<Vector2>(); var nr = new List<Vector3>(); for (int i = 0; i < l.Count; i += 2) { Vector3 a = l[i], b = l[i + 1], s = (b - a).Normalized(); v.AddRange(new[] { a, b, b, a, b, a }); uv.AddRange(new Vector2[] { new(-1, 0), new(-1, 0), new(1, 0), new(-1, 0), new(1, 0), new(1, 0) }); for (int k = 0; k < 6; k++) nr.Add(s); } var a2 = new Godot.Collections.Array(); a2.Resize((int)Mesh.ArrayType.Max); a2[(int)Mesh.ArrayType.Vertex] = v.ToArray(); a2[(int)Mesh.ArrayType.Normal] = nr.ToArray(); a2[(int)Mesh.ArrayType.TexUV] = uv.ToArray(); var am = new ArrayMesh(); am.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a2); am.SurfaceSetMaterial(0, wire); Add("detail", new MeshInstance3D { Mesh = am }, false); } }
        var ps = new PackedScene(); ps.Pack(root); var err = ResourceSaver.Save(ps, "res://gen/town.scn", ResourceSaver.SaverFlags.Compress); GD.Print($"town: {plain} pieces, {pool.Count} groups, {meshes.Count} shapes, {boxes} boxes and {odds} odd faces, {gone} things cleared, {err}"); root.Free();
    }
    // One box without a back, a metre each way, standing out from the wall behind it. Sunshades, sills, ledges, pillars and pipes are all this shape
    public static ArrayMesh Block()
    {
        var v = new List<Vector3>(); var n = new List<Vector3>(); var ix = new List<int>(); void Q(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 m) { int k = v.Count; v.AddRange(new[] { a, b, c, d }); ix.AddRange(new[] { k, k + 2, k + 1, k, k + 3, k + 2 }); for (int i = 0; i < 4; i++) n.Add(m); }
        Vector3 A = new(0, 0, 0), D = new(1, 0, 0), E = new(0, 0, 1), F = new(1, 0, 1), U = Vector3.Up; Q(E, F, F + U, E + U, Vector3.Back); Q(A, E, E + U, A + U, Vector3.Left); Q(F, D, D + U, F + U, Vector3.Right); Q(E + U, F + U, D + U, A + U, U); Q(A, D, F, E, -U);
        var a = new Godot.Collections.Array(); a.Resize((int)Mesh.ArrayType.Max); a[(int)Mesh.ArrayType.Vertex] = v.ToArray(); a[(int)Mesh.ArrayType.Normal] = n.ToArray(); a[(int)Mesh.ArrayType.Color] = Enumerable.Repeat(Colors.White, v.Count).ToArray(); a[(int)Mesh.ArrayType.Index] = ix.ToArray(); var o = new ArrayMesh(); o.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a); return o;
    }
    // A wide thing in squares, so that only the squares in view are drawn
    static IEnumerable<ArrayMesh> Cut(ArrayMesh m, float wide)
    {
        var a = m.SurfaceGetArrays(0); var v = a[(int)Mesh.ArrayType.Vertex].AsVector3Array(); var ix = a[(int)Mesh.ArrayType.Index].AsInt32Array();
        foreach (var g in Enumerable.Range(0, ix.Length / 3).GroupBy(t => { var c = (v[ix[t * 3]] + v[ix[t * 3 + 1]] + v[ix[t * 3 + 2]]) / 3; return (MathF.Floor(c.X / wide), MathF.Floor(c.Z / wide)); }))
        {
            var all = g.SelectMany(t => new[] { ix[t * 3], ix[t * 3 + 1], ix[t * 3 + 2] }).ToArray(); var keep = all.Distinct().ToArray(); var to = new Dictionary<int, int>(); for (int i = 0; i < keep.Length; i++) to[keep[i]] = i; var o = new Godot.Collections.Array(); o.Resize((int)Mesh.ArrayType.Max); T[] Pick<T>(T[] s, int n) => keep.SelectMany(k => s.AsSpan(k * n, n).ToArray()).ToArray();
            for (int i = 0; i < a.Count; i++) switch (a[i].VariantType) { case Variant.Type.PackedVector3Array: o[i] = Pick(a[i].AsVector3Array(), 1); break; case Variant.Type.PackedVector2Array: o[i] = Pick(a[i].AsVector2Array(), 1); break; case Variant.Type.PackedColorArray: o[i] = Pick(a[i].AsColorArray(), 1); break; case Variant.Type.PackedFloat32Array: { var s = a[i].AsFloat32Array(); o[i] = Pick(s, s.Length / v.Length); break; } case Variant.Type.PackedInt32Array: o[i] = all.Select(k => to[k]).ToArray(); break; }
            var r = new ArrayMesh(); r.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, o); r.SurfaceSetMaterial(0, m.SurfaceGetMaterial(0)); yield return r;
        }
    }
    static ArrayMesh block; static int boxes, odds;
    // The thousands of little boxes on the walls of a square: found again among the triangles, and kept as one shape with a list of places
    static void Blocks(Pack p, JsonElement g, Material wall, Action<GeometryInstance3D, bool> add)
    {
        if (block == null) { block = Block(); block.SurfaceSetMaterial(0, wall); ResourceSaver.Save(block, "res://gen/block.res"); block.TakeOverPath("res://gen/block.res"); }
        int n = g.GetProperty("n").GetInt32(); var v = p.V3(g.GetProperty("pos"), n); var c = p.Get<byte>(g.GetProperty("col").GetInt32(), n * 4); var buf = new List<float>(); var rest = new List<int>(); bool Same(Vector3 a, Vector3 b) => a.DistanceSquaredTo(b) < 0.0004f;
        for (int q = 0; q + 3 < n;)
        {
            if (q + 19 < n) { Vector3 E = v[q], F = v[q + 1], F1 = v[q + 2], E1 = v[q + 3], A = v[q + 4], A1 = v[q + 7], D = v[q + 9], D1 = v[q + 10]; if (Same(v[q + 5], E) && Same(v[q + 6], E1) && Same(v[q + 8], F) && Same(v[q + 11], F1) && Same(v[q + 12], E1) && Same(v[q + 13], F1) && Same(v[q + 14], D1) && Same(v[q + 15], A1) && Same(v[q + 16], A) && Same(v[q + 17], D) && Same(v[q + 18], F) && Same(v[q + 19], E)) { Vector3 x = D - A, y = A1 - A, z = E - A; if (z.LengthSquared() > 1e-6f && x.LengthSquared() > 1e-6f) { buf.AddRange(new[] { x.X, y.X, z.X, A.X, x.Y, y.Y, z.Y, A.Y, x.Z, y.Z, z.Z, A.Z, c[q * 4] / 255f, c[q * 4 + 1] / 255f, c[q * 4 + 2] / 255f, 1 }); q += 20; boxes++; continue; } } }
            // The same without a top and an underside: pillars and pipes
            if (q + 11 < n) { Vector3 E = v[q], F = v[q + 1], F1 = v[q + 2], E1 = v[q + 3], A = v[q + 4], A1 = v[q + 7], D = v[q + 9]; if (Same(v[q + 5], E) && Same(v[q + 6], E1) && Same(v[q + 8], F) && Same(v[q + 11], F1)) { Vector3 x = D - A, y = A1 - A, z = E - A; if (z.LengthSquared() > 1e-6f && x.LengthSquared() > 1e-6f && y.Y > 0.02f && MathF.Abs(x.Y) < 0.02f) { buf.AddRange(new[] { x.X, y.X, z.X, A.X, x.Y, y.Y, z.Y, A.Y, x.Z, y.Z, z.Z, A.Z, c[q * 4] / 255f, c[q * 4 + 1] / 255f, c[q * 4 + 2] / 255f, 1 }); q += 12; boxes++; continue; } } }
            rest.Add(q); q += 4; odds++;
        }
        // Only what stands out far enough to be seen as a shadow throws one: sunshades, balconies, pillars. Sills, ledges and pipes were half the work of all shadows
        bool Big(int i) { float L(int k) => new Vector3(buf[i + k], buf[i + k + 4], buf[i + k + 8]).Length(); return L(2) > 0.28f && L(0) > 0.3f; }
        foreach (var l in Enumerable.Range(0, buf.Count / 16).GroupBy(i => Big(i * 16))) { var b = l.SelectMany(i => buf.GetRange(i * 16, 16)).ToArray(); add(new MultiMeshInstance3D { Multimesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = block, InstanceCount = b.Length / 16, Buffer = b } }, l.Key); }
        if (rest.Count > 0) { var a = p.Arrays(g); var V = (Vector3[])a[(int)Mesh.ArrayType.Vertex]; var N = (Vector3[])a[(int)Mesh.ArrayType.Normal]; var C = (Color[])a[(int)Mesh.ArrayType.Color]; var o = new Godot.Collections.Array(); o.Resize((int)Mesh.ArrayType.Max); var I = new List<int>(); T[] Pick<T>(T[] s) => rest.SelectMany(q => new[] { s[q], s[q + 1], s[q + 2], s[q + 3] }).ToArray(); o[(int)Mesh.ArrayType.Vertex] = Pick(V); o[(int)Mesh.ArrayType.Normal] = Pick(N); o[(int)Mesh.ArrayType.Color] = Pick(C); for (int k = 0; k < rest.Count; k++) { int b = k * 4; I.AddRange(new[] { b, b + 2, b + 1, b, b + 3, b + 2 }); } o[(int)Mesh.ArrayType.Index] = I.ToArray(); var m = new ArrayMesh(); m.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, o, null, null, Mesh.ArrayFormat.FlagCompressAttributes); m.SurfaceSetMaterial(0, wall); add(new MeshInstance3D { Mesh = m }, true); }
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
