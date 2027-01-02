using Godot; using System.Collections.Generic;
namespace Namma;

// Every surface of the game by name.
public static class Mats
{
    static readonly Dictionary<string, Material> all = new();
    static Texture2D Tex(string n) => GD.Load<Texture2D>(ResourceLoader.Exists($"res://tex/{n}.webp") ? $"res://tex/{n}.webp" : $"res://tex/{n}.png");
    static ShaderMaterial S(string shader, params (string, Variant)[] p) { var m = new ShaderMaterial { Shader = GD.Load<Shader>($"res://shaders/{shader}.gdshader") }; foreach (var (k, v) in p) m.SetShaderParameter(k, v); return m; }
    static ShaderMaterial Ground(string t, string n, float bump, float rough, float mid, float blend, Vector3 tint, float grey, float calm) => S("ground", ("map", Tex(t)), ("nor", Tex(n)), ("bump", bump), ("rough", rough), ("mid", mid), ("blend", blend), ("tint", tint), ("grey", grey), ("calm", calm));
    static ShaderMaterial Kind(ShaderMaterial m, string n, float v) { m.SetShaderParameter(n, v); return m; }
    static ShaderMaterial Decal(string t, float rough, int order) { var m = S("decal", ("map", Tex(t)), ("rough", rough)); m.RenderPriority = order; return m; }
    // Where the windows of each body are: sill, top, front, back
    static readonly Dictionary<string, Vector4> CAB = new() { ["car"] = new(0.86f, 1.515f, 1.12f, -1.95f), ["mine"] = new(0.86f, 1.515f, 1.12f, -1.95f), ["sedan"] = new(0.85f, 1.455f, 1.1f, -1.62f), ["suv"] = new(0.99f, 1.76f, 1.06f, -2.02f), ["police"] = new(0.99f, 1.76f, 1.06f, -2.02f), ["bus"] = new(1.12f, 2.47f, 5.2f, -5.2f) };
    // Lettering on the sides that one of them would show backwards: from, to, how far down, how high (below 0: on the other side)
    static readonly Dictionary<string, Vector4> WORDS = new() { ["police"] = new(0.39f, 0.6f, 0.2f, 0.05f), ["bus"] = new(0.19f, 0.672f, 0.058f, 0.028f) };
    public static ShaderMaterial Body(string skin, bool many, bool see = true) => Fleet.future ? Craft(skin, many, see) : S("body", ("map", Tex($"skin_{skin}")), ("guide", Tex($"guide_{skin}")), ("many", many ? 1f : 0f), ("street", Tex("street")), ("cab", CAB[skin]), ("see", see ? 1f : 0f), ("words", WORDS.GetValueOrDefault(skin)));
    public static ShaderMaterial Glass(string skin) { var m = S("glass", ("craft", Fleet.future ? 1f : 0f), ("guide", Tex($"guide_{skin}")), ("street", Tex("street")), ("cab", CAB[skin])); m.RenderPriority = 1; return m; }
    public static ShaderMaterial Lining(string skin) => S("lining", ("craft", Fleet.future ? 1f : 0f), ("guide", Tex($"guide_{skin}")), ("street", Tex("street")), ("cab", CAB[skin])); static ShaderMaterial cabin; public static ShaderMaterial Cabin => cabin ??= S("cabin");
    // The vehicles of the future have no pictures: shape and colour are in the mesh
    public static ShaderMaterial Craft(string skin, bool many, bool see = true) => S("craft", ("many", many ? 1f : 0f), ("street", Tex("street")), ("cab", CAB.GetValueOrDefault(skin, new(0.9f, 1.5f, 1, -1))), ("see", see && CAB.ContainsKey(skin) ? 1f : 0f));
    static readonly Dictionary<string, ArrayMesh> desks = new(); public static ArrayMesh Desk(string skin) => desks.TryGetValue(skin + Fleet.future, out var m) ? m : desks[skin + Fleet.future] = Room(skin, true, Fleet.future, true); public static ShaderMaterial MyCabin() => S("cabin", ("mine", 1f));
    public static ArrayMesh Room(string skin, bool fine, bool modern = false, bool grip = false) { if (skin == "bus") return Namma.Cabin.Bus(fine); var c = skin switch { "sedan" => new Vector4(0.91f, 1.455f, 1.02f, -1.5f), "suv" or "police" => new(1.06f, 1.69f, 1, -1.85f), _ => new(0.92f, 1.515f, 1.05f, -1.75f) }; return Namma.Cabin.Car(c, fine, modern, grip); }
    public static Material Get(string n) { if (!all.TryGetValue(n, out var m)) all[n] = m = Make(n); return m; }
    static Material Make(string n) => n switch
    {
        "asphalt" => Kind(Ground("asphalt", "asphalt_n", 0.55f, 0.86f, 0.1f, 0.6f, new(0.8f, 0.79f, 0.8f), 0.6f, 0.34f), "kind_", 1),
        "foot" => Kind(Ground("tiles", "tiles_n", 1f, 0.9f, 0.2f, 0f, new(0.86f, 0.87f, 0.88f), 0.25f, 0f), "kind_", 2),
        "plot" => Kind(Ground("yard", "yard_n", 0.9f, 0.95f, 0.23f, 0.6f, new(0.78f, 0.74f, 0.68f), 0.3f, 0f), "kind_", 2),
        "green" => Ground("grass", "dirt_n", 0.4f, 1f, 0.13f, 0.6f, new(0.75f, 1f, 0.7f), 0f, 0f),
        "kerb" => S("plain", ("map", Tex("kerb")), ("kerb_", 1f)), "median" => S("plain", ("map", Tex("median")), ("rough", 0.85f), ("kerb_", 2f)),
        "fence" => S("plain2", ("map", Tex("fence")), ("cut", 0.4f), ("rough", 0.5f), ("metal", 0.4f)), "gate" => S("plain2", ("map", Tex("gate")), ("cut", 0.4f), ("rough", 0.5f), ("metal", 0.5f)),
        "signs" => S("plain", ("map", Tex("signs")), ("rough", 0.45f), ("lit", 1.15f)), "mural" => S("plain", ("map", Tex("mural")), ("rough", 0.8f)), "nameboards" => S("plain", ("map", Tex("nameboards")), ("rough", 0.5f)),
        "wall_plain" => S("plain", ("tint", new Vector3(0.011f, 0.0116f, 0.013f)), ("rough", 0.55f)), "boards" => S("plain", ("map", Tex("boards")), ("rough", 0.85f)), "rail" => S("plain2", ("tint", new Vector3(0.4f, 0.42f, 0.43f)), ("rough", 0.42f), ("metal", 0.75f)),
        "wear" => Kind(Decal("wear", 0.6f, 1), "old", 1), "dust" => Kind(Decal("dust", 1f, 2), "old", 1), "scar" => Kind(Decal("scar", 0.95f, 3), "old", 1), "marks" => Kind(Decal("marks", 0.7f, 4), "line_", 1), "litter" => Kind(Decal("litter", 0.9f, 5), "old", 1),
        "facade" => S("facade", ("map", Tex("facade")), ("nor", Tex("facade_n")), ("orm", Tex("facade_o")), ("plaster", Tex("plaster")), ("walls", Tex("walls")), ("walls_n", Tex("walls_n"))), "wall" => S("wall", ("plaster", Tex("plaster")), ("walls", Tex("walls")), ("walls_n", Tex("walls_n"))), "painted" => S("painted"), "post" => S("painted", ("post", 1f)), "deck" => S("wall", ("plaster", Tex("plaster")), ("walls", Tex("walls")), ("walls_n", Tex("walls_n")), ("roofs", 0f)), // the metro line: no gardens on the track
        "bark" => S("bark", ("map", Tex("trunk")), ("nor", Tex("trunk_n"))), "leaves" => S("leaves", ("map", Tex("trees")), ("nor", Tex("trees_n")), ("full", 1f)), "blossom" => S("leaves", ("map", Tex("trees")), ("nor", Tex("trees_n")), ("full", 1f), ("pink", 1f)), "palmleaf" => S("leaves", ("map", Tex("palmleaf")), ("grassy", 0f)),
        "leaves_far" => S("leafside", ("map", Tex("trees")), ("lift", new Vector3(1.35f, 1.5f, 1.2f))), "blossom_far" => S("leafside", ("map", Tex("trees")), ("pink", 1f), ("lift", new Vector3(1.35f, 1.5f, 1.2f))), "blades" => S("leaves", ("map", Tex("blades")), ("grassy", 1f)),
        "palmbark" => S("palmbark", ("rock", Tex("rock"))), "stone" => S("stone", ("rock", Tex("rock")), ("grass", Tex("hill"))), "skyline" => S("skyline"), "sea" => S("sea", ("waves", Tex("waves"))),
        "land" => S("land", ("sand", Tex("sand")), ("grass", Tex("hill")), ("rock", Tex("rock")), ("rockn", Tex("rock_n")), ("dirt", Tex("dirt"))),
        _ when n.StartsWith("body_") => Body(n[5..], true), _ => throw new System.Exception($"no surface called {n}"),
    };
}
