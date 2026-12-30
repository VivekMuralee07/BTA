using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// The player on foot: walking, running, swimming, falling and fighting.
public sealed class Foot : Fighter
{
    static readonly string[] LIGHT = { "punchL", "punchR", "hook", "gut", "punchR", "lowkick" }, HEAVY = { "kick", "upper" }; public sealed class Busy { public float t, end, yaw; public Veh hold; public Action then; } public sealed record Bang(Veh b, float x, float z, float nx, float nz);
    readonly Land land; readonly Crowd crowd; public bool active, swim, fighting; public float v, px, pz, py, calm = 9; float fallV, lay, since = 9, evade, raised, calmer; int chain, heavy, again; public Fighter foe; public int lv; public Func<float, float, float, int> level = (_, _, _) => 0; Bang bang; public Busy busy; public bool fists; public void fistsDown() { act = null; guard = 0; } public float tough = 1, pace = 1, punch = 1; readonly Crowd.Look look = new(); public Vector3 At; public float vx, vz;
    public Action onSwing, onTired; public Action<bool> onGuard; public Action<float, Veh> onHit; public Action<float> onHurt; public Action<Walkers.Person, float, float, float, float, string> onLand; public Action<Bang, string> onBang;
    public Foot(Land l, Crowd c) { land = l; crowd = c; }
    float rest; public void Start(float x, float z, float yaw) { Drop(); this.x = px = x; this.z = pz = z; this.yaw = yaw; y = py = land.Foot(x, z); v = kx = kz = guard = stun = fallV = vx = vz = 0; act = null; busy = null; foe = null; swim = false; active = true; clip = "idle"; } public void Stop() { Drop(); active = false; act = null; busy = null; guard = 0; } void Drop() { rag?.End(); rag = null; DropBody(); }
    // Swing at whoever is nearest in front, or where the stick points
    public void Attack(List<Walkers.Person> people, float? where, bool big, List<Veh> vehicles)
    {
        if (rag != null || busy != null || !active || stun > 0 || swim) return; if (act != null) { if (act.t > act.hit * 0.6f) again = big ? 2 : 1; return; } again = 0; if (st < 5) { onTired?.Invoke(); return; } float want = where ?? yaw, bs = 1e9f; Walkers.Person best = null;
        foreach (var w in people) { if (w.animal || w.rag != null || w.mode == Walkers.M.Down || w.ally || MathF.Abs(w.y - y) > 1.4f) continue; float dx = w.x - x, dz = w.z - z, d = U.Hyp(dx, dz), off = MathF.Abs(U.Wrap(MathF.Atan2(dx, dz) - want)); if (d > 2.7f || land.walls.Clear(x, z, w.x, w.z, 0.5f) < 1) continue; float s = d + off * 0.8f + (w.Fighting ? -0.6f : 0); if (s < bs && (d < 1.3f || off < 1.5f)) { bs = s; best = w; } }
        chain = since < 0.8f ? (chain + 1) % LIGHT.Length : 0; Start(big ? HEAVY[heavy++ % 2] : LIGHT[chain]); guard = 0; foe = best; bang = null;
        if (best == null) { float bd = 1.5f; foreach (var b in vehicles) { float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw), dx = x - b.x, dz = z - b.z, f = U.Clamp(dx * s + dz * c, -b.k.hl, b.k.hl), l = U.Clamp(dx * c - dz * s, -b.k.hw, b.k.hw), qx = b.x + f * s + l * c, qz = b.z + f * c - l * s, d = U.Hyp(x - qx, z - qz); if (d < bd && d > 0.01f) { bd = d; bang = new(b, qx, qz, (qx - x) / d, (qz - z) / d); } } if (bang != null) yaw = MathF.Atan2(bang.nx, bang.nz); else if (where != null) yaw = where.Value; } onSwing?.Invoke();
    }
    public void Block(bool on) { if (on && rag == null && busy == null && active && !swim) { if (guard <= 0) raised = 0; guard = 1; } else guard = 0; }
    public void Dodge(float heading) { if (rag != null || stun > 0 || st < 14 || evade > 0 || swim) return; st -= 14; evade = 0.3f; act = null; kx = MathF.Sin(heading) * 7.5f; kz = MathF.Cos(heading) * 7.5f; onSwing?.Invoke(); }
    public void Hurt(float dmg, float dx, float dz, float push, Fighter by, string move)
    {
        if (rag != null || evade > 0) return; var m = MOVES[move]; bool block = Guarded(dx, dz) && move != "lowkick"; calm = 0; busy = null; since = 0; if (block && raised < 0.24f) { by.stun = 1; by.act = null; by.body?.Jolt(-0.7f, 0.4f, 1, 1.5f); st = MathF.Min(100, st + 12); onGuard?.Invoke(true); return; } // met at the last moment: they lose their balance
        if (block) { st -= dmg * 2.4f; dmg *= 0.18f; push *= 0.45f; if (st <= 0) { st = 20; guard = 0; stun = 0.9f; } onGuard?.Invoke(false); } else if (act != null && !act.done && dmg > 5) act = null; hp -= dmg; poise += block ? 0 : dmg; body ??= Body.Start(crowd, this); Jolt(dx, dz, (block ? 0.25f : 1) * MathF.Min(1.4f, dmg / 9), m.high); if (!block) onHurt?.Invoke(dmg);
        if (hp <= 0 || poise > 34 || (m.heavy && poise > 24)) { poise = 0; Hurl(new(dx * push * 1.1f, 0.5f, dz * push * 1.1f), 1.6f); } else { kx = dx * push; kz = dz * push; if (!block && m.heavy) stun = 0.45f; }
    }
    // Hit by a bullet
    public void Shot(float dmg, float dx, float dz) { if (rag != null) { hp -= dmg * 0.4f; return; } hp -= dmg; calm = 0; busy = null; body ??= Body.Start(crowd, this); Jolt(dx, dz, MathF.Min(0.8f, dmg / 14), 1.4f); kx += dx * 0.5f; kz += dz * 0.5f; onHurt?.Invoke(dmg); if (hp <= 0) Hurl(new(dx * 1.6f, 0.4f, dz * 1.6f), 1.6f); }
    public void Hurl(Vector3 u, float spin = 1.4f) { if (rag != null) return; rag = Ragdoll.Start(crowd, land, this, u, spin); act = null; busy = null; guard = v = 0; kx = kz = 0; }
    public void Step(float mx, float my, bool run, float view, List<Veh> near, List<Walkers.Person> people, float dt)
    {
        lv = level(x, z, y); land.walls.Floor = lv; px = x; pz = z; py = y; float push = MathF.Min(1, U.Hyp(mx, my)); calm += dt; since += dt; if (calm > 8 && hp > 0) hp = MathF.Min(100, hp + dt * 3); st = MathF.Min(100, st + (act != null || guard > 0 ? 5 : v > 4 ? 6 : 19) * dt); poise = MathF.Max(0, poise - 8 * dt); evade = MathF.Max(0, evade - dt); stun = MathF.Max(0, stun - dt); if (guard > 0) raised += dt; vf = vl = 0;
        if (rag != null) { rag.Step(dt, near); x = rag.X; z = rag.Z; y = MathF.Max(land.Base(x, z), rag.Y - 0.12f); fighting = false; if (rag.rise < 0) { if (rag.still > 0.35f && hp > 0) rag.GetUp(); } else if (rag.Standing) { yaw = rag.yaw; Drop(); clip = "idle"; y = py = land.Foot(x, z); px = x; pz = z; } return; }
        float heading = view + MathF.Atan2(-mx, -my), deep = land.Water(x, z); bool go = push >= 0.08f; Walkers.Person threat = null; float nd = 3.2f; foreach (var w in people) if (w.Fighting && w.rag == null && w.gun == null) { float d = U.Hyp(w.x - x, w.z - z); if (d < nd) { nd = d; threat = w; } } bool tense = threat != null; if (tense && act == null) foe = threat; swim = deep > (swim ? 1.15f : 1.35f);
        if (act != null)
        {
            var a = act; var f = foe; a.t += dt * a.rate; v *= 1 - U.Damp(12, dt); since = 0; if (f != null && f.rag == null) { float dx = f.x - x, dz = f.z - z, d = MathF.Max(1e-4f, U.Hyp(dx, dz)); yaw += U.Wrap(MathF.Atan2(dx, dz) - yaw) * U.Damp(16, dt); if (!a.done && d > 1 && d < 2.8f) { float k = MathF.Min(4.6f, (d - 0.95f) * 9); x += dx / d * k * dt; z += dz / d * k * dt; vf = k; } }
            if (!a.done && a.t > a.hit) { a.done = true; if (bang != null && f == null) onBang?.Invoke(bang, a.name); if (f is Walkers.Person w && f.rag == null && land.walls.Clear(x, z, f.x, f.z, 0.5f) == 1) Strike(f, a.name, 13 * punch, (g, dx, dz, p) => onLand?.Invoke(w, g, dx, dz, p, a.name)); } if (a.t > a.end) { act = null; if (again > 0) Attack(people, go ? heading : null, again == 2, near); }
        }
        else if (busy != null) { v = 0; t += dt; busy.t += dt; yaw += U.Wrap(busy.yaw - yaw) * U.Damp(9, dt); clip = "force"; if (push > 0.5f) busy = null; else if (busy.t > busy.end) { var b = busy; busy = null; b.then(); if (!active) return; } }
        else
        {
            bool stance = (tense && !run) || guard > 0 || aiming; float wade = deep > 0.3f ? MathF.Max(0.35f, 1 - deep * 0.55f) : 1, want = !go || stun > 0 ? 0 : swim ? 0.5f + push * (run ? 1.6f : 0.8f) : aiming ? push * (run ? 3.3f : 1.9f) * wade : stance ? push * (guard > 0 ? 0.9f : 1.7f) : (run ? 5.8f * pace : 0.5f + push * 1.4f) * wade; var c = crowd.models[who].clips; if (!swim && want > 0) { float s = MathF.Sin(heading), k = MathF.Cos(heading), up = land.Base(x + s * 0.5f, z + k * 0.5f) - land.Base(x - s * 0.5f, z - k * 0.5f); want *= up > 0.12f ? MathF.Max(0, 1 - (up - 0.12f) * 1.1f) : up < -0.4f ? 0.75f : 1; }
            v += (want - v) * U.Damp(want > v ? 5 : 9, dt); if (v < 0.05f) v = 0;
            if (aiming) { yaw += U.Wrap(aimYaw - yaw) * U.Damp(15, dt); vf = v * MathF.Cos(heading - yaw); vl = v * MathF.Sin(heading - yaw); x += MathF.Sin(heading) * v * dt; z += MathF.Cos(heading) * v * dt; }
            else if (stance && tense && go) { float to = MathF.Atan2(threat.x - x, threat.z - z); yaw += U.Wrap(to - yaw) * U.Damp(9, dt); vf = v * MathF.Cos(heading - to); vl = v * MathF.Sin(heading - to); x += MathF.Sin(heading) * v * dt; z += MathF.Cos(heading) * v * dt; }
            else { if (go) yaw += U.Wrap(heading - yaw) * U.Damp(swim ? 4 : 10, dt); else if (tense) yaw += U.Wrap(MathF.Atan2(threat.x - x, threat.z - z) - yaw) * U.Damp(7, dt); vf = v; x += MathF.Sin(yaw) * v * dt; z += MathF.Cos(yaw) * v * dt; }
            rest = v < 0.15f && !tense ? rest + dt : 0; if (rest > 24) rest = 0; string now = swim ? (v > 0.3f ? "swim" : "tread") : stun > 0 ? "dizzy" : guard > 0 ? "block" : stance ? "guard" : v < 0.15f ? (since < 1.6f ? "guard" : speak ? "talk" : rest is > 9 and < 13.5f ? "look" : "idle") : v < 2.6f ? "walk" : "run"; if (now != clip) { clip = now; t = 0; } t += dt * (clip is "walk" or "run" ? v / c[clip].speed : clip == "swim" ? 0.45f + v * 0.35f : 1);
        }
        vx = MathF.Sin(yaw) * v; vz = MathF.Cos(yaw) * v; x += kx * dt; z += kz * dt; float q = MathF.Exp(-7 * dt); kx *= q; kz *= q; foreach (var w in people) { if (w.rag != null) continue; float dx = x - w.x, dz = z - w.z, d = U.Hyp(dx, dz), r = tense ? 0.72f : 0.52f; if (d < r && d > 1e-4f) { float m = (r - d) / d * 0.5f; x += dx * m; z += dz * m; w.x -= dx * m; w.z -= dz * m; } }
        foreach (var b in near) { if (MathF.Abs(b.x - x) > 8 || MathF.Abs(b.z - z) > 8 || b.fall != 0) continue; float s = MathF.Sin(b.yaw), k = MathF.Cos(b.yaw); foreach (float o in b.k.offs) { float dx = x - b.x - s * o, dz = z - b.z - k * o, d = U.Hyp(dx, dz), r = b.k.hw + 0.28f; if (d >= r || d < 1e-4f) continue; float nx = dx / d, nz = dz / d, hit = b.vx * nx + b.vz * nz; x += nx * (r - d); z += nz * (r - d); if (hit > 2.6f) { hp -= hit * 4; calm = 0; (x, z) = land.walls.Walk(px, pz, x, z, 0.27f); Hurl(new(b.vx * 0.8f + nx * 1.5f, 0.8f + hit * 0.13f, b.vz * 0.8f + nz * 1.5f), 1.6f); onHit?.Invoke(hit, b); return; } } }
        (x, z) = land.walls.Walk(px, pz, x, z, 0.28f); if (!swim) { float gx = (land.Base(x + 0.6f, z) - land.Base(x - 0.6f, z)) / 1.2f, gz = (land.Base(x, z + 0.6f) - land.Base(x, z - 0.6f)) / 1.2f, g = U.Hyp(gx, gz); if (g > 0.95f) (x, z) = land.walls.Walk(x, z, x - gx / g * 3.5f * dt, z - gz / g * 3.5f * dt, 0.28f); }
        float floor = swim ? Land.SEA - 1.42f + MathF.Sin(t * 2.2f) * 0.04f : land.Foot(x, z), fall = y - floor; if (fall > 0.45f && !swim) { fallV += 9.81f * dt; y = MathF.Max(floor, y - fallV * dt); if (y == floor) { float s = fallV; fallV = 0; if (s > 6.5f) { hp -= (s - 6) * 7; calm = 0; Hurl(new(vx * 0.6f, 0, vz * 0.6f)); onHit?.Invoke(s, null); return; } } } else { fallV = 0; y += (floor - y) * U.Damp(14, dt); if (!swim && fall > -0.6f) y = MathF.Max(y, floor - 0.05f); }
        fighting = act != null || tense || guard > 0 || stun > 0; calmer = fighting ? 0.7f : MathF.Max(0, calmer - dt); if ((calmer > 0 || arm > 0) && !swim && busy == null) body ??= Body.Start(crowd, this); else DropBody(); body?.Update(dt, this, 1, foe != null && foe.rag == null ? foe : null);
    }
    public void Render(float a, float dt)
    {
        At = new(px + (x - px) * a, py + (y - py) * a, pz + (z - pz) * a); if (rag != null) { crowd.Live(who, rag.slot, rag.ox, 0, rag.oz, 0, 1, Colors.White); return; } if (body != null) { crowd.Live(who, body.slot, At.X, At.Y, At.Z, yaw, 1, Colors.White); return; }
        lay += ((swim && clip == "swim" ? 1.32f : 0) - lay) * MathF.Min(1, dt * 5); float s = MathF.Sin(yaw), c = MathF.Cos(yaw); crowd.Draw(who, clip, t, At.X - s * lay * 0.75f, At.Y + lay * 0.92f, At.Z - c * lay * 0.75f, yaw, lay, 1, Colors.White, look, speak ? 1 : 0);
    }
}
