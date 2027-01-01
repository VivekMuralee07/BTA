using Godot; using System; using System.Collections.Generic; using System.Text; using System.Text.Json;
namespace Namma;

// Every line of the story was spoken beforehand (tools/godot/voices.py). One file, a list of where each clip begins, one player.
public sealed class Voices
{
    readonly Dictionary<ulong, (long at, int n)> clips = new(); readonly FileAccess file; readonly AudioStreamPlayer player; long start; readonly int bus; public float Loud => MathF.Min(1, Mathf.DbToLinear(AudioServer.GetBusPeakVolumeLeftDb(bus, 0)) * 2.4f); /* lips follow this */ public bool on = true; public bool Talking => player.Playing; public int Count => clips.Count;
    public Voices(Node into)
    {
        bus = AudioServer.BusCount; AudioServer.AddBus(); AudioServer.SetBusName(bus, "Voice"); AudioServer.SetBusSend(bus, "Master"); player = new AudioStreamPlayer { VolumeDb = 1.5f, Bus = "Voice" }; into.AddChild(player); file = FileAccess.Open("res://data/voices.bin", FileAccess.ModeFlags.Read); if (file == null) return;
        int n = (int)file.Get32(); var d = JsonDocument.Parse(file.GetBuffer(n)).RootElement; start = 4 + n; foreach (var p in d.EnumerateObject()) clips[Convert.ToUInt64(p.Name, 16)] = (p.Value[0].GetInt64(), p.Value[1].GetInt32());
    }
    static ulong Key(string who, string text) { ulong h = 0xcbf29ce484222325; foreach (byte b in Encoding.UTF8.GetBytes(who + "|" + text)) h = (h ^ b) * 0x100000001b3; return h; }
    public bool Has(string who, string text) => clips.ContainsKey(Key(who, text));
    // Says it, and tells how many seconds that takes; 0 if there is no such clip
    public float Say(string who, string text, float vol = 1) { player.Stop(); if (!on || file == null || !clips.TryGetValue(Key(who, text), out var c)) return 0; file.Seek((ulong)(start + c.at)); var s = AudioStreamOggVorbis.LoadFromBuffer(file.GetBuffer(c.n)); if (s == null) return 0; player.Stream = s; player.VolumeDb = 1.5f + Mathf.LinearToDb(vol); player.Play(); return (float)s.GetLength(); }
    public void Hush() { if (player.Playing) player.Stop(); }
}
