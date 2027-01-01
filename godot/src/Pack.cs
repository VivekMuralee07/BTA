using Godot; using System; using System.IO; using System.IO.Compression; using System.Runtime.InteropServices; using System.Text.Json;
namespace Namma;

// Reads the files written by tools/godot/export.mjs: a header in JSON, then raw numbers.
public sealed class Pack
{
    public readonly JsonElement Head; readonly byte[] d; readonly int at;
    public Pack(string name)
    {
        if (Godot.FileAccess.FileExists($"res://data/{name}.bin.br")) { var tight = Godot.FileAccess.GetFileAsBytes($"res://data/{name}.bin.br"); d = new byte[BitConverter.ToInt32(tight, 0)]; using var b = new BrotliStream(new MemoryStream(tight, 4, tight.Length - 4), CompressionMode.Decompress); b.ReadExactly(d); }
        else
        {
            var raw = Godot.FileAccess.GetFileAsBytes($"res://data/{name}.bin.gz"); if (raw.Length == 0) throw new Exception($"{name} is missing");
            int size = BitConverter.ToInt32(raw, raw.Length - 4); d = new byte[size]; using (var z = new GZipStream(new MemoryStream(raw), CompressionMode.Decompress)) z.ReadExactly(d);
        }
        int n = BitConverter.ToInt32(d, 0); at = 4 + n; Head = JsonDocument.Parse(new ReadOnlyMemory<byte>(d, 4, n)).RootElement;
    }
    public ReadOnlySpan<T> Get<T>(int off, int count) where T : unmanaged => MemoryMarshal.Cast<byte, T>(d.AsSpan(at + off, count * Marshal.SizeOf<T>()));
    // Numbers stored as 16 bits between a low end and a step
    static float[] F(JsonElement e) { var o = new float[e.GetArrayLength()]; for (int i = 0; i < o.Length; i++) o[i] = e[i].GetSingle(); return o; }
    public Vector3[] V3(JsonElement q, int n) { var s = Get<ushort>(q[0].GetInt32(), n * 3); float[] a = F(q[1]), b = F(q[2]); var o = new Vector3[n]; for (int i = 0; i < n; i++) { o[i] = new(a[0] + s[i * 3] * b[0], a[1] + s[i * 3 + 1] * b[1], a[2] + s[i * 3 + 2] * b[2]); if (Move != null) o[i] = Move(o[i]); } return o; } public Func<Vector3, Vector3> Move;
    public Vector2[] V2(JsonElement q, int n) { var s = Get<ushort>(q[0].GetInt32(), n * 2); float[] a = F(q[1]), b = F(q[2]); var o = new Vector2[n]; for (int i = 0; i < n; i++) o[i] = new(a[0] + s[i * 2] * b[0], a[1] + s[i * 2 + 1] * b[1]); return o; }

    // One shape, ready for Godot. Triangles turn the other way round there.
    public Godot.Collections.Array Arrays(JsonElement g)
    {
        int n = g.GetProperty("n").GetInt32(), ni = g.GetProperty("ni").GetInt32(); var a = new Godot.Collections.Array(); a.Resize((int)Mesh.ArrayType.Max);
        a[(int)Mesh.ArrayType.Vertex] = V3(g.GetProperty("pos"), n); var ns = Get<sbyte>(g.GetProperty("nor").GetInt32(), n * 3); var nr = new Vector3[n]; var tg = new float[n * 4];
        for (int i = 0; i < n; i++) { nr[i] = new Vector3(ns[i * 3], ns[i * 3 + 1], ns[i * 3 + 2]).Normalized(); if (nr[i] == Vector3.Zero) nr[i] = Vector3.Up; var t = Mathf.Abs(nr[i].Y) > 0.9f ? Vector3.Right : Vector3.Up.Cross(nr[i]).Normalized(); t = (t - nr[i] * t.Dot(nr[i])).Normalized(); tg[i * 4] = t.X; tg[i * 4 + 1] = t.Y; tg[i * 4 + 2] = t.Z; tg[i * 4 + 3] = 1; }
        a[(int)Mesh.ArrayType.Normal] = nr; a[(int)Mesh.ArrayType.Tangent] = tg;
        if (g.TryGetProperty("uv", out var uv)) a[(int)Mesh.ArrayType.TexUV] = V2(uv, n); if (g.TryGetProperty("uv2", out var u2)) a[(int)Mesh.ArrayType.TexUV2] = V2(u2, n);
        if (g.TryGetProperty("col", out var c)) { var s = Get<byte>(c.GetInt32(), n * 4); var q = new Color[n]; for (int i = 0; i < n; i++) q[i] = new(s[i * 4] / 255f, s[i * 4 + 1] / 255f, s[i * 4 + 2] / 255f, s[i * 4 + 3] / 255f); a[(int)Mesh.ArrayType.Color] = q; }
        if (g.TryGetProperty("hub", out var h)) a[(int)Mesh.ArrayType.Custom0] = Get<float>(h.GetInt32(), n * 3).ToArray();
        var idx = new int[ni]; if (g.GetProperty("wide").GetBoolean()) { var s = Get<uint>(g.GetProperty("idx").GetInt32(), ni); for (int i = 0; i < ni; i += 3) { idx[i] = (int)s[i]; idx[i + 1] = (int)s[i + 2]; idx[i + 2] = (int)s[i + 1]; } } else { var s = Get<ushort>(g.GetProperty("idx").GetInt32(), ni); for (int i = 0; i < ni; i += 3) { idx[i] = s[i]; idx[i + 1] = s[i + 2]; idx[i + 2] = s[i + 1]; } }
        a[(int)Mesh.ArrayType.Index] = idx; return a;
    }
    public ArrayMesh Shape(JsonElement g, bool lods = false)
    {
        var a = Arrays(g); ulong f = (ulong)Mesh.ArrayFormat.FlagCompressAttributes; if (g.TryGetProperty("hub", out _)) f = (ulong)Mesh.ArrayCustomFormat.RgbFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift;
        if (lods && g.GetProperty("ni").GetInt32() > 900) { var im = new ImporterMesh(); im.AddSurface(Mesh.PrimitiveType.Triangles, a, null, new Godot.Collections.Dictionary(), null, "", f); im.GenerateLods(25, 60, new Godot.Collections.Array()); return im.GetMesh(); }
        var m = new ArrayMesh(); m.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a, null, null, (Mesh.ArrayFormat)f); return m;
    }
}
