using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Text.Json;
namespace Namma;

public sealed class Drive { public float top, pull, grip, @base, track, wheel, @lock, stop = 1, take = 1; }
public sealed class Kind { public string name, mat; public bool two; public float hw, hl, m, reach, spin; public float[] offs; public Drive drive; public Many near, far; public ArrayMesh body, wheel, whole; public Vector3[] wheels; public int cap; }
public enum Mode { Parked, Drive, Free, Rest, Hunt, Mine }

// One vehicle, wherever it is and whoever drives it.
public sealed class Veh
{
    public Kind k; public Mode mode; public Color paint; public float x, z, y, yaw, vx, vz, w, dmg, tilt, fall, far, px, pz, pyaw, rx, rz, ryaw, roll, still, rested, lastHit = -9, lastDv; public bool traffic, brake, gone, open, driven, stolen; public (int, int) cell; public int[] rider; public Color shirt; public Action<float, float, float, float, float> onHit;
    // following a lane
    public Lane lane; public List<Vector2> path = new(); public List<float> cum = new(); public List<Gate> gates = new(); public List<float> leaves = new(); public List<int> holds = new(); public float s, v, wait, temper = 1, pull, grab, lag, side, aim, past = -1, idle, green = -99; public Veh block; public string why = ""; public bool ends, held;
    public void Snap() { px = x; pz = z; pyaw = yaw; }
}
public sealed class Lane { public Vector2[] line; public int cls, start, end, ej; public bool isShort; public float L, y0, y1, x0, x1, z0, z1; }
public readonly record struct Gate(float s, int j, float yaw, bool straight);

public sealed class Fleet
{
    public readonly Dictionary<string, Kind> kinds = new(); readonly List<Many> all = new();
    public static readonly Dictionary<string, string[]> PAINTS = new() { ["police"] = new[] { "#f4f4f2" }, ["car"] = new[] { "#f1f1ee", "#f1f1ee", "#d5d7d8", "#8f9599", "#2b2f34", "#a3191c", "#1d3f6e", "#eceae4" }, ["sedan"] = new[] { "#f1f1ee", "#eceae4", "#c9cccd", "#3a3f44", "#5a1a1f", "#f1f1ee", "#7c8a94", "#20344f" }, ["suv"] = new[] { "#c01d1f", "#f1f1ee", "#e9e7e1", "#33383c", "#4b5a4a", "#f1f1ee", "#8f9599", "#b5532a" }, ["auto"] = new[] { "#ffffff" }, ["bike"] = new[] { "#25282c", "#a01a1e", "#1f4a80", "#8c8f92", "#25282c", "#c9a227", "#3a3d40", "#e8e8e4" }, ["moto"] = new[] { "#17181b", "#17181b", "#7a1216", "#17181b", "#1b3f78", "#2c2f33", "#17181b", "#8f1a1c" }, ["bus"] = new[] { "#2465a8", "#2465a8", "#2f7f56", "#2465a8", "#b3352b" } };
    public Fleet(Node3D into)
    {
        var p = new Pack("vehicles"); var geos = p.Head.GetProperty("geos"); ArrayMesh G(JsonElement e, string q) => e.TryGetProperty(q, out var v) && v.GetInt32() >= 0 ? p.Shape(geos[v.GetInt32()]) : null;
        foreach (var e in p.Head.GetProperty("kinds").EnumerateObject())
        {
            var q = e.Value; var s = q.GetProperty("spec"); var d = q.GetProperty("drive"); float N(JsonElement a, string n) => a.GetProperty(n).GetSingle(); var k = new Kind { name = e.Name, mat = q.GetProperty("mat").GetString(), two = s.GetProperty("two").GetBoolean(), hw = N(s, "hw"), hl = N(s, "hl"), m = N(s, "m"), reach = N(s, "reach"), spin = N(s, "spin"), offs = Land.Nums(s.GetProperty("offs")), drive = new Drive { top = N(d, "top"), pull = N(d, "pull"), grip = N(d, "grip"), @base = N(d, "base"), track = N(d, "track"), wheel = N(d, "wheel"), @lock = N(d, "lock") }, body = G(q, "body"), wheel = G(q, "wheel"), whole = G(q, "near"), wheels = q.GetProperty("wheels").EnumerateArray().Select(w => new Vector3(w[0].GetSingle(), w[1].GetSingle(), w[2].GetSingle())).ToArray() };
            var mat = k.mat == "painted" ? Mats.Get("painted") : Mats.Body(k.name, true); k.near = new Many(into, k.whole, mat, 70, false); k.far = new Many(into, G(q, "far") ?? k.whole, mat, 420, false); all.Add(k.near); all.Add(k.far); kinds[k.name] = k;
        }
    }
    public static Color Lin(string hex) => new Color(hex).SrgbToLinear();
    public void Begin() { foreach (var m in all) m.Count = 0; }
    public void Draw(Veh b, in Transform3D t, float d) { var m = d > 42 || b.k.near.Count >= b.k.near.Cap ? b.k.far : b.k.near; float a = b.k.mat == "painted" ? 1 : b.roll % 1f * 0.999f + (b.brake ? 2 : 0); m.Add(t, new(b.paint.R, b.paint.G, b.paint.B, a)); }
    public void End() { foreach (var m in all) m.Send(); }
}
