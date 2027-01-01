using Godot; using System;
namespace Namma;

public struct Wheel { public float steer, gas, brake, hand; }

// The vehicle under the player's hands.
public sealed class Car
{
    const float G = 9.81f, REVERSE = 7, GRIP_HAND = 4.2f; readonly Land land; readonly Node3D root, body; readonly Node3D[] wheels = new Node3D[4]; readonly Node3D into; readonly System.Collections.Generic.List<MeshInstance3D> skin = new(); Many whole; readonly SpotLight3D lampL, lampR;
    // How each kind answers: how quickly the wheel turns, how far the body leans, how long a change of gear takes, how the strength is spread over the gears
    record Feel(float wheel, float sway, float shift, float low, float high, float push); static readonly System.Collections.Generic.Dictionary<string, Feel> FEEL = new() { ["bus"] = new(3.6f, 1.9f, 0.5f, 1.25f, 0.8f, 0.5f), ["suv"] = new(6.5f, 1.6f, 0.26f, 1.25f, 0.85f, 1), ["auto"] = new(8, 2.6f, 0.3f, 1.3f, 0.75f, 0.9f), ["bike"] = new(13, 1, 0.05f, 1.05f, 0.95f, 1.2f), ["moto"] = new(12, 1, 0.14f, 1.3f, 0.95f, 1.7f), ["police"] = new(10, 1.1f, 0.14f, 1.2f, 0.95f, 1.1f), ["car"] = new(9.5f, 1, 0.18f, 1.25f, 0.9f, 1) };
    Feel F => FEEL.TryGetValue(v.k.name, out var q) ? q : FEEL["car"]; public int gear; public float shift, rpm, gasNow; float tip, down; public Action onShift, onSlide; public int shifts;
    public Veh v; Drive D => v.k.drive; public float speed, steer, health = 100, spin, tilt, bank, tiltV, bankV, air, vy, heave, heaveV, pitch, pitchV, roll, rollV, accel, lateral, bump, slip, depth, wet, time; public int ground; public bool braking; readonly float[] wy = new float[4]; float lastHit, lastDv, py, ptilt, pbank;
    public Skies sky; public float lift; public bool Pod => v.k.name == "pod"; public float Over => Pod ? v.y - sky.Floor(v.x, v.z, v.y) : 0; /* how far above what is below */ public bool Flying => Pod && v.y - land.Height(v.x, v.z) > 2.2f; public bool landed = true; public Action<float, float, float> onCrash; public Action<float> onLand; public Action<float, float> onSplash; public Action<int, float, float> onDust; readonly System.Collections.Generic.Dictionary<string, (Node3D body, Node3D[] w, System.Collections.Generic.List<MeshInstance3D> skin, Many whole)> moulds = new();
    public Car(Land land, Node3D into)
    {
        this.land = land; this.into = into; root = new Node3D { RotationOrder = EulerOrder.Yxz }; body = new Node3D { RotationOrder = EulerOrder.Yxz }; root.AddChild(body); for (int i = 0; i < 4; i++) { wheels[i] = new Node3D { RotationOrder = EulerOrder.Yxz }; root.AddChild(wheels[i]); } into.AddChild(root);
        SpotLight3D Lamp(float x) { var l = new SpotLight3D { Position = new(x, 0.72f, 1.95f), RotationDegrees = new(-4, 180, 0), SpotRange = 42, SpotAngle = 30, SpotAngleAttenuation = 0.8f, SpotAttenuation = 1.1f, LightColor = new(1, 0.93f, 0.8f), LightEnergy = 0, ShadowEnabled = x < 0, Visible = false }; body.AddChild(l); return l; } lampL = Lamp(0.55f); lampR = Lamp(-0.55f);
    }
    public void Use(Veh n)
    {
        v = n; n.mode = Mode.Mine; n.fall = 0; n.tilt = 0; n.vx = n.vz = n.w = 0; speed = steer = heave = heaveV = pitch = pitchV = roll = rollV = accel = lateral = bump = vy = 0; gear = 0; shift = tip = down = 0; health = MathF.Max(20, 100 - n.dmg * 0.7f); n.onHit = Hit; Dress();
        if (Pod) { landed = true; lift = tilt = bank = air = 0; v.y = sky.Floor(v.x, v.z, v.y + 0.3f); Array.Clear(wy); n.Snap(); Save(); return; } float h = land.Height(n.x, n.z) - land.Base(n.x, n.z); Array.Fill(wy, h); heave = h; Settle(); n.Snap(); Save();
    }
    // The shape of it, put on anew when the city changes its time
    public void Dress()
    {
        var n = v; if (n == null) return; foreach (var m in skin) m.QueueFree(); skin.Clear(); void Drop(ref Many m) { if (m == null) return; m.Count = 0; m.Send(); m.Node.QueueFree(); m = null; } Drop(ref whole); Drop(ref room); Drop(ref line); clear = null; var k = n.k;
        if (k.wheel != null) { var mat = own = Mats.Body(k.name == "car" ? "mine" : k.name, false); Fleet.Dents(own, v); void Put(Node3D to, Mesh g, bool flip) { var m = new MeshInstance3D { Mesh = g, MaterialOverride = mat }; if (flip) m.RotationDegrees = new(0, 180, 0); to.AddChild(m); m.SetInstanceShaderParameter("paint", n.paint.LinearToSrgb()); m.SetInstanceShaderParameter("trim", Fleet.Trim(n)); skin.Add(m); } Put(body, Fine?.Invoke(k.name, k.body) ?? k.body, false); clear = Mats.Glass(k.name); Fleet.Dents(clear, v); var pane = new MeshInstance3D { Mesh = Fine?.Invoke(k.name + "=", k.ownPane) ?? k.ownPane, MaterialOverride = clear, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off }; body.AddChild(pane); skin.Add(pane); room = new Many(into, k.room, Mats.Cabin, 1, false, false); line = new Many(into, k.line, Mats.Lining(k.name), 1, false, false); for (int i = 0; i < 4; i++) { wheels[i].Position = k.wheels[i]; Put(wheels[i], k.wheel, k.wheels[i].X < 0); } }
        else { own = null; whole = new Many(into, k.whole, k.close.Node.MaterialOverride, 1, false); }
    }
    void Settle() { var l = Lie(); v.y = l.y; tilt = l.pitch; bank = v.k.two ? 0 : l.roll; vy = air = 0; }
    Land.Rest Lie() => land.Lie(v.x, v.z, v.yaw, D.@base / 2, D.track / 2); void Save() { v.Snap(); py = v.y; ptilt = tilt; pbank = bank; }
    // Springs hold the car to the land, and it flies when the land drops away faster than it can fall
    void Vertical(in Land.Rest l, float dt)
    {
        float rise = l.gx * v.vx + l.gz * v.vz; vy -= G * dt; float y = v.y + vy * dt, gap = y - l.y;
        if (gap > 0.1f || (gap > 0.005f && vy - rise > 1.4f)) { v.y = y; air += dt; tiltV += (-MathF.Atan2(vy, MathF.Max(6, MathF.Abs(speed))) * 0.5f - tilt) * 1.4f * dt; tilt += tiltV * dt; bank += bankV * dt; return; }
        float hit = rise - vy, flew = air; v.y = l.y; vy = rise; air = 0; if (flew > 0.12f) { heaveV -= MathF.Min(3.2f, hit * 0.4f); pitchV += (tilt - l.pitch) * 3; onLand?.Invoke(hit); if (hit > 6.5f) { float dv = (hit - 6) * 0.8f; health = MathF.Max(0, health - dv * 5); onCrash?.Invoke(v.x, v.z, dv); } }
        float k = 1 - MathF.Exp(-22 * dt), a = tilt, b = bank; tilt += (l.pitch - a) * k; bank += ((v.k.two ? 0 : l.roll) - b) * k; tiltV = U.Clamp((tilt - a) / dt, -1.5f, 1.5f); bankV = U.Clamp((bank - b) / dt, -1, 1);
    }
    public void Hit(float x, float z, float nx, float nz, float dv) { if (dv < 0.9f || (lastHit > time - 0.12f && dv < lastDv * 1.3f)) return; lastHit = time; lastDv = dv; health = MathF.Max(0, health - (dv - 0.9f) * 3.6f * D.take * (v.own?.Take ?? 1)); v.dmg = 100 - health; v.Dent(x, z, nx, nz, dv); if (own != null) { Fleet.Dents(own, v); Fleet.Dents(clear, v); } onCrash?.Invoke(x, z, dv); }
    // Four turbines: it goes where it is told, leans into it, and stands still in the air when it is told nothing
    (int n, float x, float z) Press(float x, float z, float y) { float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw), px = 0, pz = 0; int n = 0; foreach (var (f, r) in RIM) { float ox = s * f + c * r, oz = c * f - s * r; if (!sky.Solid(x + ox, z + oz, y + 0.75f, y + 1.8f)) continue; n += f == 0 && r == 0 ? 9 : 1; px -= ox; pz -= oz; } return (n, px, pz); } static readonly (float f, float r)[] RIM = { (2.1f, 0), (-2.1f, 0), (1.4f, 1.9f), (1.4f, -1.9f), (-1.4f, 1.9f), (-1.4f, -1.9f), (0, 1.5f), (0, -1.5f), (0, 0) };
    bool Bump(float x, float z, float y) => Press(x, z, y).n > 0;
    float Under_(float x, float z, float y) { float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw), h = -1e9f; foreach (var (f, r) in new[] { (1.1f, 0.7f), (1.1f, -0.7f), (-1.1f, 0.7f), (-1.1f, -0.7f), (0f, 0f) }) h = MathF.Max(h, sky.Floor(x + s * f + c * r, z + c * f - s * r, y)); return h; }
    void Fly(Wheel inp, float dt)
    {
        float sin = MathF.Sin(v.yaw), cos = MathF.Cos(v.yaw), f = v.vx * sin + v.vz * cos, r = v.vx * cos - v.vz * sin, f0 = f, top = D.top * (health < 45 ? 0.6f : 1); bool dead = health <= 0; float floor = Under_(v.x, v.z, v.y), up = dead ? 0 : lift; landed = v.y <= floor + 0.03f && vy <= 0.01f; gasNow = inp.gas; if (landed && !dead && MathF.Max(inp.gas, inp.brake) > 0.3f && up == 0) up = 0.7f; // to go is to rise first
        float turn = -inp.steer * (landed ? 0 : 1.35f); v.w += (turn - v.w) * U.Damp(4.5f, dt); float want = dead ? f * 0.99f : landed ? 0 : inp.hand > 0 ? 0 : inp.gas > 0.05f ? inp.gas * top : inp.brake > 0.05f ? (f > 1 ? 0 : -inp.brake * 9) : 0, rate = inp.gas > 0.05f && f >= 0 ? 11 : inp.hand > 0 || inp.brake > 0.05f ? 19 : 8; f += U.Clamp(want - f, -rate * dt, rate * dt); r *= MathF.Exp(-2.2f * dt); steer += (inp.steer * 0.3f - steer) * U.Damp(6, dt);
        float climb = dead ? -18 : up > 0 ? up * 13 : up * (v.y - floor < 6 ? 2 + (v.y - floor) * 1.35f : 11); vy += U.Clamp(climb - vy, -(dead ? 9.8f : 16) * dt, 16 * dt); v.yaw += v.w * dt; v.vx = f * sin + r * cos; v.vz = f * cos - r * sin;
        float ox = v.x, oz = v.z, y = v.y + vy * dt; if (!landed && sky.pods != null) foreach (var b in sky.pods) { float ax = v.x - b.x, az = v.z - b.z, al = U.Hyp(ax, az); if (b != v && al < 4 && MathF.Abs(y - b.y) < 2.2f) { if (al < 0.1f) { ax = 1; al = 1; } float push = (4 - al) * 9 * dt / al; v.vx += ax * push * 4; v.vz += az * push * 4; if (y - b.y < 1.9f && al < 3.2f && vy < 0 && y > b.y) { y = v.y; vy = 0; } } } if (y > 300) { y = 300; vy = 0; } float nx = v.x + v.vx * dt, nz = v.z + v.vz * dt; bool edge = nx < Land.X0 + 75 || nx > 1825 || nz < -3125 || nz > 1695;
        var (was, outX, outZ) = Press(ox, oz, y); if (was > 0) { float l = U.Hyp(outX, outZ); if (l > 0.1f) { float q = 5 * dt / l; nx += outX * q; nz += outZ * q; } else if (was < 9) y = v.y; } if (edge || Press(nx, nz, y).n > was) { bool x = !edge && Press(nx, oz, y).n <= was, z = !edge && Press(ox, nz, y).n <= was; float hit = U.Hyp(v.vx, v.vz); if (x && !z) { nz = oz; hit = MathF.Abs(v.vz); v.vz *= -0.25f; } else if (z && !x) { nx = ox; hit = MathF.Abs(v.vx); v.vx *= -0.25f; } else { nx = ox; nz = oz; v.vx *= -0.3f; v.vz *= -0.3f; } float l = MathF.Max(0.01f, U.Hyp(v.vx, v.vz)); if (!edge) Hit(ox - v.vx / l * 1.8f, oz - v.vz / l * 1.8f, v.vx / l, v.vz / l, MathF.Max(0, hit - 5) * 0.2f); bump = MathF.Max(bump, hit); }
        v.x = nx; v.z = nz; if (v.y - land.Height(v.x, v.z) < 3 && !landed) Collide(ox, oz); floor = Under_(v.x, v.z, MathF.Max(y, v.y)); if (y <= floor) { float hit = -vy; if (hit > 1.2f && !landed) { onLand?.Invoke(hit * 0.6f); if (hit > 7) { health = MathF.Max(0, health - (hit - 6) * 7); v.dmg = 100 - health; onCrash?.Invoke(v.x, v.z, hit - 5); } } y = floor; vy = MathF.Max(0, vy); if (dead || up <= 0) { v.vx *= MathF.Exp(-6 * dt); v.vz *= MathF.Exp(-6 * dt); } } v.y = y; if (up > 0 && was == 0 && Bump(v.x, v.z, v.y) && vy > 0) { v.y -= vy * dt; vy = -0.5f; } // something overhead
        bump *= 0.9f; speed = v.vx * sin + v.vz * cos; ground = 0; slip = 0; gear = 0; braking = inp.brake > 0.05f || inp.hand > 0; v.brake = braking; air = landed ? 0 : air + dt; accel += ((f - f0) / dt - accel) * U.Damp(5, dt); lateral += (-v.w * f - lateral) * U.Damp(5, dt); pitch += (U.Clamp(speed * 0.006f + accel * 0.012f, -0.3f, 0.35f) - pitch) * U.Damp(4, dt); roll += (U.Clamp(v.w * (0.1f + MathF.Abs(speed) * 0.011f), -0.55f, 0.55f) * -1 - roll) * U.Damp(4, dt); if (landed) { pitch *= 0.8f; roll *= 0.8f; } heave = landed ? 0 : MathF.Sin(time * 1.7f) * 0.05f; if (v.y - land.Height(v.x, v.z) < 4 && !landed && MathF.Abs(up) > 0) onDust?.Invoke(1, 6, dt);
    }
    public void Step(Wheel inp, float dt)
    {
        Save(); time += dt; if (Pod) { Fly(inp, dt); return; } float power = health <= 0 ? 0 : health > 45 ? 1 : 0.45f + health / 82, sin = MathF.Sin(v.yaw), cos = MathF.Cos(v.yaw), f = v.vx * sin + v.vz * cos, r = -v.vx * cos + v.vz * sin, f0 = f, abs = MathF.Abs(f);
        // What is under the wheels: tar, sand, grass or water
        var l = Lie(); int sf = ground = land.Surface(v.x, v.z); bool wetSand = sf == 1 && v.y < Land.SEA + 0.75f, fly = air > 0.04f; float mu = sf == 0 ? 1 - 0.16f * land.Slick : sf == 1 ? (wetSand ? 0.8f : 0.58f) : 0.7f, deep = depth = land.Water(v.x, v.z); wet = deep > 0.85f ? wet + dt : MathF.Max(0, wet - dt);
        float top = D.top * (v.own?.Top ?? 1), hold = D.grip * (v.own?.Grip ?? 1), lk = D.@lock / (1 + MathF.Pow(abs / 11, 1.5f)) + 0.035f; steer += (inp.steer * lk - steer) * U.Damp(F.wheel, dt); gasNow = inp.gas;
        { float band = top / 5.2f; int g = gear; if (f > band * (gear + 1) * (0.86f + 0.16f * inp.gas)) g = Math.Min(4, gear + 1); else if (f < band * gear * 0.66f) g = Math.Max(0, gear - 1); if (g != gear) { if (g > gear && inp.gas > 0.3f) { shift = F.shift; shifts++; onShift?.Invoke(); } gear = g; } shift = MathF.Max(0, shift - dt); }
        braking = false; float pw = wet > 0.4f ? 0 : power, tug = MathF.Min(D.pull * (v.own?.Pull ?? 1), 8.6f * mu * (v.own?.Grip ?? 1)), bite = 9.5f * mu * D.stop * (v.own?.Stop ?? 1); if (fly) inp.gas = inp.brake = inp.hand = 0; void Slow(float a) { if (!fly) f -= MathF.Sign(f) * MathF.Min(MathF.Abs(f), a * dt); }
        if (inp.brake > 0 && f > 0.4f) { Slow(bite * inp.brake); braking = true; } else if (inp.brake > 0 && pw > 0) f = MathF.Max(-REVERSE * (v.k.two ? 0.3f : 1), f - 3.2f * inp.brake * dt); else if (inp.gas > 0 && f < -0.4f) { Slow(bite); braking = true; } else if (inp.gas > 0 && pw > 0) f += MathF.Min(8.6f * mu, tug * Mathf.Lerp(F.low, F.high, gear / 4f) * (shift > 0 ? 0.15f : 1)) * inp.gas * pw * MathF.Max(0, 1 - MathF.Pow(MathF.Max(0, f) / top, 1.6f) * 0.97f) * dt; else Slow(1.1f);
        if (inp.hand > 0) { Slow(5); braking = true; } Slow(0.0012f * f * f); if (sf == 1) Slow((wetSand ? 0.4f : 1.5f) + abs * 0.045f); else if (sf == 2) Slow(0.5f + abs * 0.03f);
        if (deep > 0.05f) { Slow(MathF.Min(1.5f, deep) * (0.5f + abs * 0.32f)); r *= MathF.Exp(-deep * 1.2f * dt); if (abs > 3) onSplash?.Invoke(deep, dt); }
        if (!fly) { float e = l.gx * sin + l.gz * cos, q = -l.gx * cos + l.gz * sin; bool stay = MathF.Abs(f) < 0.25f && inp.gas == 0 && MathF.Abs(e) * G < (inp.hand > 0 || inp.brake > 0 ? 7 * mu : 1.1f); if (!stay) f -= G * e / MathF.Sqrt(1 + e * e) * dt; r -= G * q / MathF.Sqrt(1 + q * q) * dt; }
        // Sideways grip kills the slide, up to what the tyres can hold; turning is capped by grip so the car runs wide instead of spinning
        float grip = fly ? 0 : (inp.hand > 0 ? GRIP_HAND : hold) * mu; if (v.k.two && !fly && abs > 7 && (inp.hand > 0 && MathF.Abs(steer) > 0.12f || MathF.Abs(r) > 3.4f)) { if ((down += dt) > 0.45f) { down = 0; onSlide?.Invoke(); } } else down = MathF.Max(0, down - dt); slip = MathF.Abs(r); r -= U.Clamp(r * 12 * dt, -grip * dt, grip * dt); float cap = (inp.hand > 0 ? 14 : hold) * mu / MathF.Max(MathF.Abs(f), 2), want = U.Clamp(f * MathF.Tan(steer) / D.@base, -cap, cap);
        if (!fly) v.w += (-want - v.w) * U.Damp((inp.hand > 0 ? 5 : 10) * mu, dt); lateral += (want * f - lateral) * U.Damp(8, dt); accel += ((f - f0) / dt - accel) * U.Damp(8, dt);
        v.vx = f * sin - r * cos; v.vz = f * cos + r * sin; Move(dt); Vertical(Lie(), dt);
        sin = MathF.Sin(v.yaw); cos = MathF.Cos(v.yaw); speed = v.vx * sin + v.vz * cos; if (sf > 0 && !fly && MathF.Abs(speed) + (inp.gas > 0 ? 3 : 0) > 4) onDust?.Invoke(sf, MathF.Abs(speed), dt); spin = (spin + speed / D.wheel * dt * (inp.hand > 0 ? 0.1f : 1)) % MathF.Tau; Springs(sin, cos, dt); v.brake = braking;
    }
    // The whole outline of the body meets the walls, not a few circles: no corner sticks through a divider
    void Collide(float ox, float oz)
    {
        float s = MathF.Sin(v.yaw), c = MathF.Cos(v.yaw); for (int turn = 0; turn < 4; turn++)
        {
            Walls.Touch best = default; foreach (var q in land.walls.Box(v.x, v.z, v.yaw, v.k.hw, v.k.hl, ox, oz)) if (q.depth > best.depth) best = q; if (best.depth <= 0.001f) return; var (nx, nz, depth, o) = best; v.x += nx * depth; v.z += nz * depth; float vn = v.vx * nx + v.vz * nz; if (vn >= 0) continue;
            v.vx -= 1.2f * vn * nx; v.vz -= 1.2f * vn * nz; float tx = -nz, tz = nx, vt = v.vx * tx + v.vz * tz, loss = U.Clamp(vt, vn * 0.25f, -vn * 0.25f); v.vx -= loss * tx; v.vz -= loss * tz; float arm = o * (c * nx - s * nz); v.w = U.Clamp(v.w - vn * arm * 0.22f, -2.5f, 2.5f); bump = MathF.Max(bump, -vn); Hit(v.x + s * o - nx * v.k.hw, v.z + c * o - nz * v.k.hw, nx, nz, -1.2f * vn);
        }
    }
    // In short steps, so that nothing is jumped over, and never to the other side of a wall
    void Move(float dt)
    {
        bump *= 0.9f; int n = Math.Clamp((int)MathF.Ceiling(U.Hyp(v.vx, v.vz) * dt / 0.22f), 1, 6); float h = dt / n; for (int i = 0; i < n; i++) { float ox = v.x, oz = v.z, yaw = v.yaw; v.yaw += v.w * h; v.x += v.vx * h; v.z += v.vz * h; Collide(ox, oz); if (land.walls.Clear(ox, oz, v.x, v.z, 0) < 1) { v.x = ox; v.z = oz; v.yaw = yaw; v.vx *= -0.1f; v.vz *= -0.1f; v.w = 0; } }
    }
    void Springs(float sin, float cos, float dt)
    {
        { float hard = v.k.name == "auto" ? MathF.Max(0, MathF.Abs(lateral) - 4.6f) * 0.085f : v.k.name == "bus" ? MathF.Max(0, MathF.Abs(lateral) - 4.8f) * 0.03f : 0; tip += (MathF.Sign(lateral) * MathF.Min(0.3f, hard) - tip) * U.Damp(hard > MathF.Abs(tip) ? 3.5f : 6, dt); } /* an auto lifts a wheel when it is hurried round a corner */ float B = D.@base, T = D.track, k = U.Damp(28, dt); for (int i = 0; i < 4; i++) { float fo = i < 2 ? B / 2 : -B / 2, ro = i % 2 == 1 ? T / 2 : -T / 2, x = v.x + sin * fo - cos * ro, z = v.z + cos * fo + sin * ro, rough = ground > 0 ? MathF.Sin(x * 1.9f + z * 0.7f) * MathF.Sin(z * 1.7f - x * 0.6f) * (ground == 2 ? 0.035f : 0.018f) * MathF.Min(1, MathF.Abs(speed) / 5) : 0, h = air > 0.04f ? -0.11f : land.Flat(x, z) ? land.Height(x, z) : rough; wy[i] += (h - wy[i]) * k; }
        void S(ref float p, ref float q, float to) { q += ((to - p) * 170 - q * 15) * dt; p += q * dt; } S(ref heave, ref heaveV, (wy[0] + wy[1] + wy[2] + wy[3]) / 4); S(ref pitch, ref pitchV, (wy[2] + wy[3] - wy[0] - wy[1]) / 2 / B - accel * 0.0045f * (v.k.two ? 1.5f : F.sway) - (v.k.name == "moto" && gear == 0 && gasNow > 0.9f && speed is > 1.5f and < 9 ? 0.16f : 0)); S(ref roll, ref rollV, v.k.two ? U.Clamp(lateral * 0.07f, -0.7f, 0.7f) : (wy[0] + wy[2] - wy[1] - wy[3]) / 2 / T - lateral * 0.0055f * F.sway - tip);
    }
    ShaderMaterial own, clear; Many room, line; public bool seat; public bool CanSit => room != null; /* looking out of the driver's own eyes */ public Transform3D Eye => root.Transform * body.Transform * new Transform3D(Basis.Identity, Cabin.Eye(v.k)); public Func<string, Mesh, Mesh> Fine; public Vector3 At; public float Yaw;
    public void Render(float a, float night, bool inside)
    {
        At = new(v.px + (v.x - v.px) * a, py + (v.y - py) * a, v.pz + (v.z - v.pz) * a); Yaw = v.pyaw + (v.yaw - v.pyaw) * a; v.rx = At.X; v.rz = At.Z; v.ryaw = Yaw; root.Position = At; root.Rotation = new(ptilt + (tilt - ptilt) * a, Yaw, pbank + (bank - pbank) * a); body.Position = new(0, heave, 0); body.Rotation = new(pitch, 0, roll);
        if (room != null) { var t = root.Transform * body.Transform; var who = new Color(0.7f, inside ? seat ? 2 : 1 : 0, v.k.name == "bus" ? 1 : 0, steer * 2.6f); foreach (var m in new[] { room, line }) { m.Count = 0; if (root.Visible && (m != line || v.dents == null || seat && inside)) m.Add(t, who); m.Send(); } }
        if (whole != null) { whole.Count = 0; whole.Add(root.Transform * body.Transform, new(v.paint.R, v.paint.G, v.paint.B, Fleet.future || Pod ? (inside ? 4 : 0) + (braking ? 2 : 0) : 1)); whole.Send(); } else for (int i = 0; i < 4; i++) { var p = v.k.wheels[i]; wheels[i].Position = new(p.X, D.wheel + wy[i], p.Z); wheels[i].Rotation = new(0, i < 2 ? -steer : 0, 0); if (wheels[i].GetChildCount() > 0) { var c = (Node3D)wheels[i].GetChild(0); bool flip = p.X < 0; c.Basis = Basis.FromEuler(new(spin, 0, 0)) * (flip ? Basis.FromEuler(new(0, MathF.PI, 0)) : Basis.Identity); } }
        foreach (var m in skin) m.SetInstanceShaderParameter("lamps", new Vector4(inside ? MathF.Max(0.35f, night * 6) : 0.2f, braking && inside ? 1 : 0, 0, inside ? 1 : 0)); bool on = inside && night > 0.15f && health > 0; lampL.Visible = lampR.Visible = on; if (on) { lampL.LightEnergy = lampR.LightEnergy = 9 * night; float h = v.k.two ? 0.02f : v.k.hw * 0.62f; if (Pod) h = 0.5f; lampL.Position = new(h, 0.75f, v.k.hl); lampR.Position = new(-h, 0.75f, v.k.hl); }
    }
    public void Show(bool on) { root.Visible = on; if (!on) foreach (var m in new[] { whole, room, line }) if (m != null) m.Node.Visible = false; }
}
