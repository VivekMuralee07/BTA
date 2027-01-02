using Godot; using System;
namespace Namma;

// The hour and the weather: where the sun is, what the sky looks like, street lamps, wet ground and rain.
public sealed class Weather
{
    sealed class Hour { public string Sky; public Vector3 Dir, Sun, Haze; public float Power, Env, Bounce, Lamp, View, Expo; public Vector4 Glow; public Hour But(Action<Hour> f) { var h = (Hour)MemberwiseClone(); f(h); return h; } }
    static Vector3 Aim(float x, float z, float up) { var v = new Vector3(x, 0, z).Normalized() * Mathf.Cos(up); v.Y = Mathf.Sin(up); return v; }
    static readonly Vector3 SUN = new Vector3(0.556f, 0.745f, 0.368f).Normalized();
    static readonly Hour DAY = new() { Sky = "", Dir = SUN, Sun = new(1, 0.80f, 0.56f), Power = 4.9f, Env = 0.98f, Haze = new(0.36f, 0.455f, 0.57f), Glow = new(0.95f, 0.84f, 0.66f, 0.6f), Bounce = 0.38f, Lamp = 0, View = 1, Expo = 1.05f };
    static readonly Hour EVE = new() { Sky = "_evening", Dir = Aim(-0.45f, 0.89f, 0.23f), Sun = new(1, 0.47f, 0.17f), Power = 3.6f, Env = 1, Haze = new(0.3f, 0.255f, 0.315f), Glow = new(1, 0.47f, 0.16f, 0.9f), Bounce = 0.35f, Lamp = 0.55f, View = 0.95f, Expo = 1.12f };
    static readonly Hour NIGHT = new() { Sky = "_night", Dir = Aim(0.62f, -0.78f, 0.6f), Sun = new(0.55f, 0.7f, 1), Power = 0.5f, Env = 0.34f, Haze = new(0.035f, 0.05f, 0.085f), Glow = new(0.2f, 0.28f, 0.42f, 0.35f), Bounce = 0, Lamp = 1, View = 0.9f, Expo = 1.2f };
    static readonly Hour MORN = EVE.But(h => { h.Dir = Aim(0.95f, 0.25f, 0.3f); h.Sun = new(1, 0.62f, 0.36f); h.Power = 3.2f; h.Lamp = 0.25f; });
    static readonly (float t, Hour h)[] WAY = { (0, DAY), (0.42f, DAY), (0.5f, EVE), (0.6f, EVE), (0.675f, NIGHT), (0.9f, NIGHT), (0.95f, MORN), (1, DAY) }; // one turn of the clock
    public static bool Neon; // lamps of the future shine cool and white
    const float LONG = 24 * 60; // seconds for a whole day
    public static float Goal(string t) => t switch { "day" => 0.2f, "evening" => 0.55f, "night" => 0.78f, _ => -1 };
    static float Mix(float a, float b, float k) => a + (b - a) * k; static float Ease(float a, float b, float x) { float t = Mathf.Clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

    public string Time = "auto", Sky = "auto"; public float At = 0.3f, Rain, Wet, Lamp, Night, Flash, View = 1, Clock; public Vector3 Dir = SUN; public Action<float> OnThunder; float next = 260, bolt = 9, open = -1, high; bool pour; readonly Random r = new();
    public readonly DirectionalLight3D Sun; public readonly Godot.Environment Env; readonly ShaderMaterial sky; string key = "";
    static Texture2D Tex(string n) => GD.Load<Texture2D>($"res://tex/{n}.webp");
    public Weather(Node3D into)
    {
        Sun = new DirectionalLight3D { ShadowEnabled = true, DirectionalShadowMode = DirectionalLight3D.ShadowMode.Parallel4Splits, DirectionalShadowMaxDistance = 170, DirectionalShadowSplit1 = 0.07f, DirectionalShadowSplit2 = 0.2f, DirectionalShadowSplit3 = 0.48f, DirectionalShadowBlendSplits = true, DirectionalShadowFadeStart = 0.85f, ShadowBias = 0.04f, ShadowNormalBias = 1.2f, LightAngularDistance = 0.5f, ShadowBlur = 1, SkyMode = DirectionalLight3D.SkyModeEnum.LightOnly };
        sky = new ShaderMaterial { Shader = GD.Load<Shader>("res://shaders/sky.gdshader") }; sky.SetShaderParameter("c", Tex("sky_rain")); sky.SetShaderParameter("ec", Tex("env_rain"));
        Env = new Godot.Environment { BackgroundMode = Godot.Environment.BGMode.Sky, Sky = new Sky { SkyMaterial = sky, RadianceSize = Godot.Sky.RadianceSizeEnum.Size256, ProcessMode = Godot.Sky.ProcessModeEnum.Incremental }, AmbientLightSource = Godot.Environment.AmbientSource.Sky, ReflectedLightSource = Godot.Environment.ReflectionSource.Sky, TonemapMode = Godot.Environment.ToneMapper.Agx, GlowEnabled = true, GlowIntensity = 0.5f, GlowStrength = 1, GlowBloom = 0.02f, GlowHdrThreshold = 1.1f, GlowBlendMode = Godot.Environment.GlowBlendModeEnum.Softlight, AdjustmentEnabled = true, AdjustmentSaturation = 1.12f, AdjustmentContrast = 1.11f, AdjustmentBrightness = 1.0f,
            SsaoRadius = 1.4f, SsaoIntensity = 2.2f, SsaoPower = 1.5f, SsrMaxSteps = 48, SsrFadeIn = 0.1f, SsrFadeOut = 3, SsrDepthTolerance = 0.4f, FogEnabled = false, VolumetricFogDensity = 0.004f, VolumetricFogAmbientInject = 0, VolumetricFogSkyAffect = 0, VolumetricFogLength = 90, VolumetricFogAnisotropy = 0.7f };
        Env.SetGlowLevel(0, 0); Env.SetGlowLevel(1, 0.6f); Env.SetGlowLevel(2, 1); Env.SetGlowLevel(3, 0.6f); Env.SetGlowLevel(4, 0.4f);
        into.AddChild(Sun); into.AddChild(new WorldEnvironment { Environment = Env });
    }
    public void Set(string time, string weather, bool sharp = false) { if (time != null) { Time = time; if (sharp && Goal(time) >= 0) At = Goal(time); } if (weather != null) { Sky = weather; if (sharp) Rain = Wet = weather == "rain" ? 1 : 0; } key = ""; }
    public void Skip(string to) { if (Goal(Time) < 0) At = Goal(to); }
    public void Step(float dt)
    {
        Clock += dt; float to = Goal(Time); if (to < 0) At = (At + dt / LONG) % 1; else { float d = (to - At + 1.5f) % 1 - 0.5f; At = Mathf.Abs(d) < 0.002f ? to : (At + Mathf.Sign(d) * Mathf.Min(Mathf.Abs(d), dt * 0.09f) + 1) % 1; }
        if (Sky == "auto" && (next -= dt) < 0) { pour = !pour; next = pour ? 130 + r.NextSingle() * 100 : 380 + r.NextSingle() * 360; } bool want = Sky == "rain" || (Sky == "auto" && pour);
        Rain = Mathf.Clamp(Rain + (want ? dt / 14 : -dt / 14), 0, 1); Wet = Mathf.Clamp(Wet + (Rain > 0.3f ? dt / 16 : -dt / 70), 0, 1);
        if (Rain > 0.9f && (bolt -= dt) < 0) { bolt = 14 + r.NextSingle() * 26; Flash = 1; OnThunder?.Invoke(0.6f + r.NextSingle() * 1.6f); } Flash = Mathf.Max(0, Flash - dt * 2.6f);
    }
    // Out of town the air is clearer and the view goes further, more so from a height
    public void Air(float out_, float y, float far) { high = Mathf.Max(0, y); open = Mathf.Max(out_, Mathf.SmoothStep(14, 70, high)); /* over the roofs the town lies open to the hills */ float near = far * 0.3f, f = far * 0.95f, a = (near + (110 + high - near) * open) * View * View, b = (f + (1500 + high * 11 - f) * open) * (0.6f + 0.4f * View); Global("g_fog", new Vector2(a, b)); }
    static void Global(string n, Variant v) => RenderingServer.GlobalShaderParameterSet(n, v);
    public void Apply()
    {
        int i = 0; while (i < WAY.Length - 2 && At >= WAY[i + 1].t) i++; var (t0, A) = WAY[i]; var (t1, B) = WAY[i + 1]; float k = A == B ? 0 : Ease(t0, t1, At), w = Rain; Night = Mix(A.Lamp, B.Lamp, k);
        bool far = A.Dir.AngleTo(B.Dir) > 1.2f; float power = Mix(A.Power, B.Power, k); // between two different suns the light goes out before it moves
        if (far) { var o = k < 0.5f ? A : B; Dir = o.Dir; power = o.Power * Mathf.Pow(Mathf.Abs(k * 2 - 1), 1.2f); } else Dir = A.Dir.Lerp(B.Dir, Mathf.Round(k * 160) / 160).Normalized();
        float dark = Mix(1, 0.1f, w), lum = Mix(1, 0.62f, Night), tint = Mix(1, 0.62f, Ease(0.1f, 0.55f, Night)) * Mix(1, 0.34f, Ease(0.6f, 1, Night)); var haze = A.Haze.Lerp(B.Haze, k); float gray = (haze.X + haze.Y + haze.Z) / 3; haze = haze.Lerp(new(gray * 0.86f, gray * 0.95f, gray * 1.04f), w) + Vector3.One * Flash * 0.12f;
        var c = A.Sun.Lerp(B.Sun, k); float pale = (c.X + c.Y + c.Z) / 3; var s = c.Lerp(new(pale, pale, pale * 1.05f), w * 0.8f); power *= dark; View = Mix(A.View, B.View, k) * Mix(1, 0.62f, w); float env = Mix(A.Env, B.Env, k) * Mix(1, 0.92f, w) + Flash * 0.8f;
        Sun.LightColor = new Color(s.X, s.Y, s.Z).LinearToSrgb(); Sun.LightEnergy = power / Mathf.Pi; Sun.Visible = power > 0.02f; Sun.LookAtFromPosition(Dir * 100, Vector3.Zero, Vector3.Up); Env.AmbientLightEnergy = env; Env.BackgroundEnergyMultiplier = 1; Env.TonemapExposure = 1.32f * Mix(A.Expo, B.Expo, k) * Mix(1, 0.5f, Ease(0.55f, 1, Night));
        var g = A.Glow.Lerp(B.Glow, k); g.W = Mix(A.Glow.W, B.Glow.W, k) * (far ? Mathf.Abs(k * 2 - 1) : 1) * (1 - w * 0.9f); Lamp = Mathf.Max(Ease(0.2f, 0.6f, Night) * Mix(0.75f, 1, Night), Ease(0.5f, 1, w) * 0.3f); float b = Mix(A.Bounce, B.Bounce, k) * dark;
        Global("g_sun", Dir); Global("g_sunamt", power / 4.2f); Global("g_haze", haze); Global("g_hazesun", g); Global("g_night", Mathf.Max(Night, w * 0.3f)); Global("g_wet", Wet); Global("g_rain", w); Global("g_clock", Clock); Global("g_lamp", (Neon ? new Vector3(4.3f, 5.5f, 6.6f) : new Vector3(7.4f, 5.1f, 2.9f)) * Lamp); Global("g_shop", new Vector3(3.4f, 2.9f, 2.2f) * Lamp); Global("g_bounce", new Vector3(1.05f, 0.92f, 0.74f) * b);
        static float Az(Vector3 q) => Mathf.Atan2(q.Z, q.X) / Mathf.Tau; static Vector3 Home(Hour h) => h.Sky == "" ? SUN : h.Sky == "_evening" ? EVE.Dir : NIGHT.Dir; var dir = Dir; float Turn(Hour h) => Az(Home(h)) - Az(far ? h.Dir : dir);
        string now = $"{A.Sky},{B.Sky}"; if (now != key) { key = now; sky.SetShaderParameter("a", Tex("sky" + A.Sky)); sky.SetShaderParameter("b", Tex("sky" + B.Sky)); sky.SetShaderParameter("ea", Tex("env" + A.Sky)); sky.SetShaderParameter("eb", Tex("env" + B.Sky)); }
        // Every change to the sky makes the phone work out all its light again, over many frames. So it changes in small steps: a few seconds apart, sooner only when something moves fast
        float turnA = Turn(A), turnB = Turn(B), dt2 = Ease(0.55f, 1, Night); var said = new[] { k, w, turnA * 6, turnB * 6, haze.X, haze.Y, haze.Z, Dir.X, Dir.Y, Dir.Z, g.X, g.Y, g.Z, g.W, tint + Flash, dt2, power / 4, lum }; float most = 0; for (int q = 0; q < said.Length; q++) most = Mathf.Max(most, told == null ? 9 : Mathf.Abs(said[q] - told[q])); if (now != skyKey || most > 0.02f || (most > 0 && Clock - toldAt > 12)) { told = said; toldAt = Clock; skyKey = now; Paints++;
        sky.SetShaderParameter("k", k); sky.SetShaderParameter("w", w); sky.SetShaderParameter("ta", turnA); sky.SetShaderParameter("tb", turnB); sky.SetShaderParameter("haze", haze); sky.SetShaderParameter("sun", Dir); sky.SetShaderParameter("hazesun", g); sky.SetShaderParameter("dim", Mix(1, 0.42f, dt2) * Mix(1, 1.6f, w * dt2)); sky.SetShaderParameter("tint", new Vector3(tint, tint * 1.01f, tint * 1.04f) + Vector3.One * Flash * 0.5f); float q2 = Mathf.Max(tint, 0.36f); sky.SetShaderParameter("etint", new Vector3(q2, q2, q2 * 1.02f)); sky.SetShaderParameter("lit", new Vector3(0.3f * c.X, 0.22f * c.Y / 0.84f, 0.1f * c.Z / 0.63f) * Mathf.Min(1, power / 4) * lum); }
        Around = new Vector4(haze.X, haze.Y, haze.Z, 0) * env * 1.6f * lum; Env.SsrEnabled = Ssr && Wet > 0.05f; Env.VolumetricFogEnabled = Shafts && (Night > 0.1f || w > 0.3f);
    }
    public Vector4 Around; public bool Ssr, Shafts; float[] told; float toldAt; string skyKey = ""; public int Paints;
}
