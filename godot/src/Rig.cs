using Godot; using System;
namespace Namma;

// The camera that follows the car or the person.
public sealed class Rig
{
    public readonly Camera3D cam; readonly Land land; public float pitch, sight; /* how far the camera has come up to the shoulder to aim */ public float yaw, orbit, dist = 6, shake, y, idle, side, over = 1; public bool snap = true; public int lv; public float low; Vector3 shift;
    public Rig(Land land, Node3D into) { this.land = land; cam = new Camera3D { Fov = 62, Near = 0.12f, Far = 4200 }; into.AddChild(cam); }
    public void Glide(Vector3 from, Vector3 to) { shift = from - to; shift.Y = 0; yaw += orbit; orbit = idle = 0; }
    public void Walk(Vector3 t, float face, float speed, float look, float dt)
    {
        land.walls.Floor = lv; if (snap) { yaw = face; y = t.Y; dist = 3; snap = false; } if (look != 0) { yaw = U.Wrap(yaw - look * 0.006f); idle = 0; } else idle += dt; float d = U.Wrap(face - yaw); if (idle > 0.9f && speed > 0.4f && MathF.Abs(d) < 2.2f) yaw += d * U.Damp(speed > 3 ? 1.6f : 0.9f, dt);
        y += (t.Y - y) * U.Damp(9, dt); shift *= 1 - U.Damp(6, dt); float x = t.X + shift.X, z = t.Z + shift.Z, fast = MathF.Min(1, speed / 5.5f); side += (0.42f - side) * U.Damp(3, dt); float dx = -MathF.Sin(yaw), dz = -MathF.Cos(yaw), want = 2.9f + fast * 0.7f, room = MathF.Max(0.7f, land.walls.Clear(x, z, x + dx * (want + 0.5f), z + dz * (want + 0.5f), 1.7f) * (want + 0.5f) - 0.5f); dist = MathF.Min(room, dist + (want - dist) * U.Damp(4, dt));
        float k = MathF.Min(1, dist / 2.4f) * side, sx = dz * k, sz = -dx * k, ok = land.walls.Clear(x, z, x + dx * dist + sx * 1.5f, z + dz * dist + sz * 1.5f, 1.7f) > 0.98f ? 1 : 0; over += (ok - over) * U.Damp(6, dt); Aim(new(x + dx * dist + sx * over, y + 1.95f - 0.42f * low, z + dz * dist + sz * over), new(x - dx * 3 + sx * over, y + 1.2f - 0.22f * low, z - dz * 3 + sz * over), 0.35f, (58 + fast * 8) * zoom, dt); land.walls.Floor = 0;
    }
    // Aiming: close behind the right shoulder, looking where the gun points, up and down as well
    public void Over(Vector3 t, float look, float up, float close, bool on, float dt)
    {
        sight = Mathf.MoveToward(sight, on ? 1 : 0, dt * 6.5f); if (!on) { pitch *= 1 - U.Damp(5, dt); if (sight <= 0) return; } else pitch = U.Clamp(pitch - up * 0.0045f, -0.85f, 0.95f); float k = sight * sight * (3 - 2 * sight); land.walls.Floor = lv; float s = MathF.Sin(yaw), c = MathF.Cos(yaw), cp = MathF.Cos(pitch), sp = MathF.Sin(pitch); var dir = new Vector3(s * cp, sp, c * cp); float r = 0.46f * MathF.Max(0.25f, land.walls.Clear(t.X, t.Z, t.X - c * 0.75f, t.Z + s * 0.75f, 1.5f)); if (land.walls.Clear(t.X, t.Z, t.X - c * 0.75f, t.Z + s * 0.75f, 1.5f) < 1) r = MathF.Max(0.05f, r - 0.2f);
        var at = new Vector3(t.X - c * r, t.Y + 1.56f - 0.5f * low, t.Z + s * r); float want = 1.55f, back = MathF.Max(0.25f, land.walls.Clear(at.X, at.Z, at.X - dir.X * (want + 0.3f), at.Z - dir.Z * (want + 0.3f), 1.5f) * (want + 0.3f) - 0.3f); land.walls.Floor = 0; var p = at - dir * MathF.Min(want, back); p.Y = MathF.Max(p.Y, land.Base(p.X, p.Z) + 0.25f);
        var from = cam.Position; var ahead = -cam.Basis.Z; p = from.Lerp(p, k); var d = ahead.Lerp(dir, k).Normalized(); if (shake > 0.01f) p += new Vector3((U.Rnd() - 0.5f) * shake * 0.4f, (U.Rnd() - 0.5f) * shake * 0.4f, 0); cam.LookAtFromPosition(p, p + d * 10, Vector3.Up); cam.Fov += (Mathf.Lerp(58, close, k) - cam.Fov) * U.Damp(14, dt);
    }
    public void Drive(Vector3 at, float face, float speed, float look, float dt, float big, bool high = false)
    {
        shift *= 1 - U.Damp(6, dt); var t = at + shift; if (snap) { yaw = face; orbit = 0; y = t.Y; } yaw += U.Wrap(face - yaw) * U.Damp(5.5f, dt); if (look != 0) { orbit = U.Wrap(orbit - look * 0.006f); idle = 0; } else idle += dt; if (idle > 1.2f && MathF.Abs(speed) > 1.5f) orbit *= 1 - U.Damp(3, dt); y += (t.Y - y) * U.Damp(9, dt);
        float a = yaw + orbit, fast = MathF.Min(1, MathF.Abs(speed) / 30), want = 5.4f + fast * 1.5f + big * 6.5f, dx = -MathF.Sin(a), dz = -MathF.Cos(a), free = high ? 1 : land.walls.Clear(t.X, t.Z, t.X + dx * (want + 0.6f), t.Z + dz * (want + 0.6f), 2); want = MathF.Min(want, MathF.Max(1.2f, free * (want + 0.6f) - 0.6f)); dist = want < dist || snap ? want : dist + (want - dist) * U.Damp(3, dt); snap = false; Aim(new(t.X + dx * dist, y + 2.35f + big * 2.6f, t.Z + dz * dist), new(t.X - dx * 2.5f, y + 1.05f + big * 1.1f, t.Z - dz * 2.5f), 0.7f, 60 + fast * 12, dt);
    }
    public void Seat(Transform3D eye, float speed, float look, float dt)
    {
        if (look != 0) { orbit = U.Clamp(orbit - look * 0.006f, -2.6f, 2.6f); idle = 0; } else idle += dt; if (idle > 1 && MathF.Abs(speed) > 1.5f) orbit *= 1 - U.Damp(4, dt); var f = eye.Basis.Z; yaw = MathF.Atan2(f.X, f.Z); y = eye.Origin.Y; snap = true; var p = eye.Origin; if (shake > 0.01f) { p += eye.Basis * new Vector3((U.Rnd() - 0.5f) * shake * 0.15f, (U.Rnd() - 0.5f) * shake * 0.15f, 0); shake *= MathF.Exp(-7 * dt); }
        cam.Position = p; cam.Basis = eye.Basis * new Basis(Vector3.Up, MathF.PI + orbit) * new Basis(Vector3.Right, -0.09f); cam.Fov += (70 + MathF.Min(1, MathF.Abs(speed) / 30) * 6 - cam.Fov) * U.Damp(8, dt);
    }
    public float zoom = 1; // a scope brings things closer
    void Aim(Vector3 p, Vector3 to, float gap, float fov, float dt) { p.Y = MathF.Max(p.Y, MathF.Max(land.Base(p.X, p.Z), land.Water(p.X, p.Z) > 0 ? Land.SEA : -99) + gap); if (shake > 0.01f) { p.X += (U.Rnd() - 0.5f) * shake; p.Y += (U.Rnd() - 0.5f) * shake; shake *= MathF.Exp(-7 * dt); } cam.LookAtFromPosition(p, to, Vector3.Up); cam.Fov += (fov - cam.Fov) * U.Damp(6, dt); }
}
