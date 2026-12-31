using Godot; using System; using System.Collections.Generic; using System.Text.Json;
namespace Namma;

// What the player has and has done, kept on the phone.
public sealed class Save
{
    public int money { get; set; } = 500; public string diff { get; set; } = "Normal"; public string held { get; set; } = ""; public float armour { get; set; } public int kits { get; set; } public int earned { get; set; } public int fails { get; set; }
    public Dictionary<string, int> clip { get; set; } = new(); public Dictionary<string, int> ammo { get; set; } = new(); public Dictionary<string, int> stars { get; set; } = new(); public Dictionary<string, string> flags { get; set; } = new(); public Dictionary<string, string> plan { get; set; } = new(); public Dictionary<string, int> jobs { get; set; } = new(); public List<Ride> rides { get; set; } = new(); public int ride { get; set; } public List<string> homes { get; set; } = new(); public string home { get; set; } = ""; public int fit { get; set; } public int shirt { get; set; }
    static string file = "user://save.json"; public static Save Load(bool test) { if (test) { file = "user://test.json"; return new(); } try { if (FileAccess.FileExists(file)) return JsonSerializer.Deserialize<Save>(FileAccess.GetFileAsString(file)) ?? new(); } catch (Exception e) { GD.PrintErr(e); } return new(); }
    public void Write() { try { using (var f = FileAccess.Open(file + ".new", FileAccess.ModeFlags.Write)) f.StoreString(JsonSerializer.Serialize(this)); DirAccess.RenameAbsolute(file + ".new", file); } catch (Exception e) { GD.PrintErr(e); } }
    public static string Rs(int n) { var s = Math.Abs(n).ToString(); if (s.Length > 3) { var a = s[..^3]; var o = ""; while (a.Length > 2) { o = "," + a[^2..] + o; a = a[..^2]; } s = a + o + "," + s[^3..]; } return (n < 0 ? "−₹" : "₹") + s; }
}
