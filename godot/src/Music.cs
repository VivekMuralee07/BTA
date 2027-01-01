using Godot; using System; using System.Collections.Generic; using System.Linq; using System.Threading.Tasks;
namespace Namma;

// The music: one tune of eight bars in three layers that always run side by side, so they can be faded into each other at any
// moment. "calm" is a drone and a plucked string, "tense" a low pulse, "hunt" drums and brass. Worked out here, like every other sound.
public sealed class Music
{
    const int HZ = 22050; const float BEAT = 60 / 96f; static readonly int N = (int)(BEAT * 32 * HZ); readonly Random r = new(5); float W => r.NextSingle() * 2 - 1;
    static readonly int[] SCALE = { 0, 2, 4, 7, 11 }; // five notes: Hamsadhwani, as old as the hills and nobody's
    static float Hz(int step, int oct = 0) { int o = (int)MathF.Floor(step / 5f); return 130.81f * MathF.Pow(2, oct + o + SCALE[step - o * 5] / 12f); }
    static void Add(float[] o, int at, float[] x, float k) { for (int i = 0; i < x.Length; i++) o[(at + i) % N] += x[i] * k; } // what rings past the end goes on at the beginning
    // A plucked string: a burst of noise going round and round, a little duller every time
    float[] Pluck(float f, float len, float dull, float glide = 0) { int n = (int)(len * HZ), p = (int)(HZ / f); var b = new float[p]; for (int i = 0; i < p; i++) b[i] = W; var o = new float[n]; float last = 0, pos = 0; for (int i = 0; i < n; i++) { int a = (int)pos % p; float v = b[a]; b[a] = (v * (1 - dull) + last * dull) * 0.9985f; last = v; o[i] = v * MathF.Min(1, i / 40f) * MathF.Min(1, (n - i) / 400f); pos += 1 + glide * MathF.Sin(i * 5.5f * MathF.Tau / HZ); if (pos >= p) pos -= p; } return o; }
    // A hand drum: a skin whose note drops as it is struck, and the slap of the hand
    float[] Skin(float f, float drop, float len, float slap) { int n = (int)(len * HZ); var o = new float[n]; float p = 0, lp = 0; for (int i = 0; i < n; i++) { float t = i / (float)HZ; p += f * (1 + drop * MathF.Exp(-t * 28)) / HZ; lp += (W - lp) * 0.5f; o[i] = (MathF.Sin(p * MathF.Tau) + 0.35f * MathF.Sin(p * 1.59f * MathF.Tau) * MathF.Exp(-t * 14)) * MathF.Exp(-t * 4.5f / len) + lp * slap * MathF.Exp(-t * 70); } return o; }
    float[] Shake(float len, float k) { int n = (int)(len * HZ); var o = new float[n]; float a = 0; for (int i = 0; i < n; i++) { float w = W; o[i] = (w - a) * MathF.Exp(-i / (float)HZ * k) * MathF.Min(1, i / 60f); a = w; } return o; }
    float[] Saw(float f, float len, float open) { int n = (int)(len * HZ); var o = new float[n]; float p = 0, q = 0.3f, a = 0, b = 0; for (int i = 0; i < n; i++) { float t = i / (float)n; p = (p + f / HZ) % 1; q = (q + f * 1.006f / HZ) % 1; float c = open * MathF.Exp(-t * 3) + 0.03f; a += ((p + q - 1) - a) * c; b += (a - b) * c; o[i] = b * MathF.Min(1, i / 200f) * MathF.Min(1, (1 - t) * 8); } return o; }
    static float[] Level(float[] o, float peak) { float m = o.Max(MathF.Abs); for (int i = 0; i < o.Length; i++) o[i] *= peak / m; return o; }
    int At(float beat) => (int)(beat * BEAT * HZ);
    float[] Calm()
    {
        var o = new float[N]; for (float b = 0; b < 32; b += 1) { int k = (int)b % 4; Add(o, At(b), Pluck(k == 0 ? Hz(3, -1) : k == 3 ? Hz(0, -1) : Hz(0), 3.2f, 0.32f), k == 3 ? 0.34f : 0.2f); } // the drone: fifth, high, high, low
        foreach (var (b, s, l) in new[] { (0f, 5, 1.5f), (1.5f, 6, 0.5f), (2, 7, 2f), (5, 6, 1), (6, 5, 2), (8, 4, 1.5f), (9.5f, 5, 0.5f), (10, 3, 3), (14, 2, 1), (15, 3, 1), (16, 5, 1), (17, 7, 1), (18, 8, 2.5f), (21, 7, 1), (22, 6, 2), (24, 7, 0.5f), (24.5f, 6, 0.5f), (25, 5, 1), (26, 4, 1), (27, 3, 1), (28, 5, 4) }) Add(o, At(b) + r.Next(200), Pluck(Hz(s), l * BEAT + 0.9f, 0.2f, 0.004f), 0.42f);
        for (int b = 0; b < 32; b += 2) { Add(o, At(b), Skin(88, 0.5f, 0.5f, 0.1f), b % 8 == 0 ? 0.3f : 0.14f); Add(o, At(b + 1.5f), Skin(290, 0.1f, 0.16f, 0.3f), 0.09f); } return Level(o, 0.6f);
    }
    float[] Tense()
    {
        var o = new float[N]; for (int b = 0; b < 64; b++) { int bar = b / 16; float f = Hz(bar == 2 ? -1 : 0, -2) * (bar == 3 ? 1.06f : 1); Add(o, At(b / 2f), Saw(f, 0.26f, b % 4 == 0 ? 0.3f : 0.14f), b % 4 == 0 ? 0.9f : 0.5f); Add(o, At(b / 2f + 0.25f), Shake(0.07f, 60), 0.05f); }
        for (int b = 0; b < 32; b += 4) { Add(o, At(b), Skin(54, 1.2f, 0.8f, 0.02f), 0.8f); Add(o, At(b + 0.45f), Skin(50, 0.9f, 0.7f, 0), 0.5f); } // a heart
        foreach (var (b, f) in new[] { (0f, 1f), (8, 1.06f), (16, 0.944f), (24, 1.06f) }) { int n = (int)(8 * BEAT * HZ); var x = new float[n]; for (int i = 0; i < n; i++) { float t = i / (float)n, h = HZ; x[i] = (MathF.Sin(i * 261.6f * f * MathF.Tau / h) + 0.7f * MathF.Sin(i * 263.3f * f * MathF.Tau / h) + 0.4f * MathF.Sin(i * 392 * f * MathF.Tau / h)) * MathF.Sin(t * MathF.PI) * (0.7f + 0.3f * MathF.Sin(i * 6.1f * MathF.Tau / h)); } Add(o, At(b), x, 0.1f); } return Level(o, 0.6f);
    }
    float[] Hunt()
    {
        var o = new float[N]; var low = Skin(72, 0.9f, 0.42f, 0.25f); var high = Skin(265, 0.25f, 0.14f, 0.9f); var mid = Skin(150, 0.4f, 0.22f, 0.6f);
        const string LOW = "x..x..x...x.x...", HIGH = "..x.x..xx.x..xxx", MID = "....x.......x..x"; for (int s = 0; s < 128; s++) { int q = s % 16; float b = s / 4f, push = 0.9f + r.NextSingle() * 0.2f; if (LOW[q] == 'x') Add(o, At(b), low, 1 * push); if (HIGH[q] == 'x' || s % 64 > 59) Add(o, At(b), high, 0.42f * push); if (MID[q] == 'x') Add(o, At(b), mid, 0.6f * push); Add(o, At(b), Shake(0.05f, 80), s % 2 == 0 ? 0.07f : 0.04f); }
        int[] bass = { 0, 0, 5, 0, 3, 0, 4, 3 }; for (int b = 0; b < 64; b++) Add(o, At(b / 2f), Saw(Hz(bass[b % 8] + (b / 16 == 2 ? -1 : 0), -2), 0.24f, 0.35f), 0.75f);
        foreach (var (b, s, l) in new[] { (0f, 5, 0.5f), (1.5f, 5, 0.3f), (3, 7, 0.6f), (8, 5, 0.5f), (9.5f, 6, 0.3f), (11, 4, 0.8f), (16, 7, 0.5f), (17.5f, 7, 0.3f), (19, 8, 0.8f), (24, 9, 0.5f), (25.5f, 8, 0.3f), (27, 7, 0.4f), (28, 5, 1.6f) }) foreach (int up in new[] { 0, 3 }) Add(o, At(b), Saw(Hz(s + up), l * BEAT + 0.15f, 0.5f), 0.3f); return Level(o, 0.62f);
    }
    static AudioStreamWav Wav(float[] d) { var b = new byte[d.Length * 2]; for (int i = 0; i < d.Length; i++) BitConverter.TryWriteBytes(b.AsSpan(i * 2), (short)(Math.Clamp(d[i], -1, 1) * 32000)); return new AudioStreamWav { Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = HZ, Data = b, LoopMode = AudioStreamWav.LoopModeEnum.Forward, LoopEnd = d.Length }; }

    readonly AudioStreamPlayer[] p = new AudioStreamPlayer[3]; readonly float[] v = new float[3]; bool ready; float calm = 20, heat; public float Heat => heat; public float loud = 1;
    public async Task Load(Node into)
    {
        float[][] d = null; await Task.Run(() => d = new[] { Calm(), Tense(), Hunt() }); int bus = AudioServer.BusCount; AudioServer.AddBus(); AudioServer.SetBusName(bus, "Music"); AudioServer.SetBusSend(bus, "Master"); AudioServer.AddBusEffect(bus, new AudioEffectReverb { RoomSize = 0.6f, Damping = 0.5f, Wet = 0.14f, Dry = 1, Hipass = 0.3f });
        for (int i = 0; i < 3; i++) { p[i] = new AudioStreamPlayer { Stream = Wav(d[i]), VolumeDb = -80, Bus = "Music" }; into.AddChild(p[i]); } foreach (var q in p) q.Play(); ready = true;
    }
    // danger: 0 nothing, 1 somebody is wondering, 2 they are after you. Quiet music comes and goes; talk pushes it down
    public void Update(float dt, float danger, bool on, bool talk)
    {
        if (!ready) return; heat += (danger - heat) * MathF.Min(1, dt * (danger > heat ? 2.2f : 0.35f)); calm = danger > 0.2f ? 12 : (calm - dt < -42 ? 75 : calm - dt); float k = !on ? 0 : loud * (talk ? 0.4f : 1), hunt = Mathf.SmoothStep(1.1f, 1.8f, heat), tense = Mathf.SmoothStep(0.15f, 0.8f, heat) * (1 - hunt * 0.6f), quiet = calm < 0 ? 1 - Mathf.SmoothStep(0.05f, 0.4f, heat) : 0; float[] want = { quiet * 0.16f * k, tense * 0.3f * k, hunt * 0.34f * k };
        for (int i = 0; i < 3; i++) { v[i] += (want[i] - v[i]) * MathF.Min(1, dt * (want[i] > v[i] ? 1.5f : 0.9f)); p[i].VolumeDb = v[i] < 0.001f ? -80 : Mathf.LinearToDb(v[i]); }
    }
    public void Song() { calm = -1; }
    public void Save(string dir) { foreach (var (n, d) in new[] { ("m_calm", Calm()), ("m_tense", Tense()), ("m_hunt", Hunt()) }) Wav(d).SaveToWav(dir + "/" + n + ".wav"); }
}
