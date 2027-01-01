using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// Fuller trees. The crowns came as a few hundred large cards of leaves. Here each card shrinks a little and small twigs grow round the outside,
// so that the outline is ragged like a real crown, the inside is darker than the rim, and every clump is lit as something round. About as much leaf is drawn as before.
public static class Leafage
{
    public static void Grow()
    {
        for (int k = 0; k < 3; k++)
        {
            if (City.Shape("leaf" + k) is not ArrayMesh m || m.GetSurfaceCount() != 1 || m.HasMeta("full")) continue; var A = m.SurfaceGetArrays(0); var mat = m.SurfaceGetMaterial(0); var v = A[(int)Mesh.ArrayType.Vertex].AsVector3Array(); var uv = A[(int)Mesh.ArrayType.TexUV].AsVector2Array(); var ix = A[(int)Mesh.ArrayType.Index].AsInt32Array(); var old = A[(int)Mesh.ArrayType.Color].AsColorArray(); int cards = ix.Length / 6; if (v.Length != cards * 4) continue;
            var d = new Dice(811 + k * 97); float R() => d.Next() * 2 - 1; var mid = new Vector3[cards]; var quad = new int[cards][]; for (int i = 0; i < cards; i++) { var q = ix.Skip(i * 6).Take(6).Distinct().ToArray(); quad[i] = q; mid[i] = q.Aggregate(Vector3.Zero, (s, a) => s + v[a]) / q.Length; }
            var heart = mid.Aggregate(Vector3.Zero, (s, a) => s + a) / cards; float lo = mid.Min(p => p.Y), hi = mid.Max(p => p.Y); var P = new List<Vector3>(); var N = new List<Vector3>(); var U2 = new List<Vector2>(); var C = new List<Color>(); var I = new List<int>();
            // the middle of the clump a place belongs to, and how crowded it is there
            (Vector3 c, int n) Clump(Vector3 p) { var c = Vector3.Zero; int n = 0; foreach (var o in mid) if (o.DistanceSquaredTo(p) < 2f) { c += o; n++; } return n == 0 ? (p, 0) : (c / n, n); }
            void Card(Vector3[] p, Vector2[] t, int[] order, Vector3 at, Vector3 nest, float fresh)
            {
                int b = P.Count; var away = (at - nest) * 0.9f + (at - heart) * 0.22f + Vector3.Up * 0.35f; float rim = U.Clamp((at - nest).Length() / 0.95f, 0, 1), top = (at.Y - lo) / MathF.Max(0.1f, hi - lo), outer = U.Clamp(new Vector3((at - heart).X, (at - heart).Y * 1.5f, (at - heart).Z).Length() / 4.6f, 0, 1), ao = 0.62f + 0.16f * rim + 0.14f * top + 0.2f * outer + fresh; foreach (var q in p) { P.Add(q); var n = away + (q - at) * 0.9f; N.Add(n.LengthSquared() > 1e-4f ? n.Normalized() : Vector3.Up); C.Add(new Color(ao * (1 + fresh * 0.5f), ao, ao * (1 - fresh), 1)); } U2.AddRange(t); foreach (int o in order) I.Add(b + o);
            }
            for (int i = 0; i < cards; i++)
            {
                var q = quad[i]; var order = ix.Skip(i * 6).Take(6).Select(a => Array.IndexOf(q, a)).ToArray(); var (c, n) = Clump(mid[i]); Card(q.Select(a => mid[i] + (v[a] - mid[i]) * 0.86f).ToArray(), q.Select(a => uv[a]).ToArray(), order, mid[i], c, 0);
                // twigs: smaller, further out than the card, turned any way, hanging a little
                int twigs = i % 3 == 0 ? 2 : 1; for (int w = 0; w < twigs; w++) { var dir = ((mid[i] - c) * 0.9f + (mid[i] - heart) * 0.12f + new Vector3(R(), R() * 0.7f + 0.1f, R()) * 0.55f).Normalized(); var at = mid[i] + dir * (0.42f + d.Next() * 0.4f); if (at.Y < lo - 0.1f) at.Y = lo - 0.1f; var turn = new Basis(new Vector3(R(), R(), R()).Normalized(), R() * 1.5f); float s = 0.44f + d.Next() * 0.2f; Card(q.Select(a => at + turn * (v[a] - mid[i]) * s).ToArray(), q.Select(a => uv[a]).ToArray(), order, at, c, 0.04f + 0.05f * d.Next()); }
            }
            var o2 = new Godot.Collections.Array(); o2.Resize((int)Mesh.ArrayType.Max); o2[(int)Mesh.ArrayType.Vertex] = P.ToArray(); o2[(int)Mesh.ArrayType.Normal] = N.ToArray(); o2[(int)Mesh.ArrayType.TexUV] = U2.ToArray(); o2[(int)Mesh.ArrayType.Color] = C.ToArray(); o2[(int)Mesh.ArrayType.Index] = I.ToArray(); m.ClearSurfaces(); m.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, o2); m.SurfaceSetMaterial(0, mat); m.SetMeta("full", true);
        }
    }
}
