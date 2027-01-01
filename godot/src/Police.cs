using Godot; using System; using System.Collections.Generic; using System.Linq;
namespace Namma;

// What a patrol car on a call has in mind.
public sealed class Hunt { public float think, want, head, stuck, back, round, rested, gone; public bool ghost; public Lane lane, rail; public int i, ri; public float rt; public Walkers.Person officer; }

// Crime reports, patrol cars that give chase, officers who make the arrest. Nothing happens until somebody sees it
// and rings in, or the police see it themselves.
public sealed class Police
{
    static readonly int[] UNITS = { 0, 3, 4, 6 }; static readonly float[] ESCAPE = { 0, 30, 42, 56 }, SPEED = { 0, 19, 22.5f, 26 }; static readonly Dictionary<string, string> TEXT = new() { ["fight"] = "a street fight", ["fare"] = "riding without a ticket", ["theft"] = "a stolen vehicle", ["run"] = "a hit and run", ["officer"] = "an attack on an officer", ["chase"] = "still on the run", ["patrol"] = "a stolen police car", ["raid"] = "a robbery at the police station", ["bang"] = "damage to a vehicle", ["shots"] = "gunfire", ["killing"] = "a shooting", ["shop"] = "a robbery", ["house"] = "a house break-in", ["bank"] = "a bank robbery", ["vault"] = "the vault is open", ["jewels"] = "a robbery at the jeweller's" }; public bool idle, armed; public Func<bool> eyes; public bool Pending => pending != null; public int cap = 3; public float wait, hot, hide = 1;
    readonly Traffic T; readonly Walkers W; readonly Land land; readonly Car car; readonly Foot foot; public int level; public float hidden, arrest, clock, owner; public bool seen; string pending, reason; bool told, met; float cool, plan, call, longT, late, quiet, look, search; Vector2 last, lastV; public readonly List<Veh> units = new(); public Action<string, bool> say; public Action onBusted, onEscape; float view; public Action<Veh, float, float> onAlarm;
    readonly Dictionary<int, List<Lane>> to = new(); Dictionary<int, float> dist = new(); Dictionary<Lane, float> off = new(); HashSet<Lane> goals = new(); readonly List<Veh> solids = new();
    public Police(Traffic t, Walkers w, Land l, Car c, Foot f, Node3D into) { T = t; W = w; land = l; car = c; foot = f; foreach (var q in t.lanes) { if (!to.TryGetValue(q.end, out var o)) to[q.end] = o = new(); o.Add(q); } t.onHunt = Steer; w.onCop = Officer; w.onReport = () => Raise(pending ?? "fight", "A witness has called the police"); Beacons(into); }
    float px => foot.active ? foot.x : car.v.x; float pz => foot.active ? foot.z : car.v.z; float py => foot.active ? foot.y : car.v.y; float pvx => foot.active ? foot.vx : car.v.vx; float pvz => foot.active ? foot.vz : car.v.vz;
    bool Clear(float x, float z) => land.walls.Clear(x, z, px, pz, foot.active && foot.duck ? 0.8f : 1.5f) > 0.97f;

    // The player did something. It counts once it has been reported.
    public void Crime(string kind, float x, float z)
    {
        if (idle) return; if (kind is "shots" or "killing") hot = 14; if (kind is "bank" or "vault" or "jewels") { last = new(x, z); Raise(kind, "The alarm has gone off"); return; }
        if (kind == "officer") { if (cool <= 0) { cool = 7; Raise(kind, "You hit an officer. More units are coming"); } return; } if (kind is "patrol" or "raid") { last = new(x, z); level = Math.Max(1, level); Raise(kind, "All units"); return; } last = new(x, z);
        bool near = T.moving.Any(v => v.k.name == "police" && U.Hyp(v.x - x, v.z - z) < 48 && land.walls.Clear(v.x, v.z, x, z, 1.5f) > 0.97f) || W.list.Any(w => w.cop && w.rag == null && U.Hyp(w.x - x, w.z - z) < 40); if (near) { if (level == 0 || cool <= 0) { cool = 9; Raise(kind, "The police saw you"); } return; }
        int Rank(string k) => k switch { "bang" or "fare" => 0, "fight" => 1, "run" => 2, _ => 3 }; if (pending == null || Rank(kind) > Rank(pending)) pending = kind; if (W.Alarm(x, z) && !told) { told = true; if (W.list.Any(w => w.caller)) say?.Invoke("Someone is calling the police", false); } if (kind == "theft" && owner == 0) owner = 9; // the owner notices before long
    }
    public void Call(int lv, string text) { if (level >= lv) { hidden = 0; return; } level = lv; pending = null; hidden = late = 0; met = false; call = 0.5f; reason = "chase"; last = new(px, pz); plan = 0; if (text != null) say?.Invoke(text, true); }
    void Raise(string kind, string text) { int next = kind == "officer" || level > 0 ? level + 1 : 1; level = Math.Clamp(next, 1, Math.Max(level, cap)); pending = null; told = false; hidden = 0; if (next == 1) { met = false; late = 0; } call = 1.2f; owner = 0; reason = kind; say?.Invoke($"{text}: {TEXT[kind]}", true); last = new(px, pz); plan = 0; }
    bool Away(Lane l) => seen || hidden < 3 || l.line.All(q => U.Hyp(q.X - px, q.Y - pz) > 70); // never out of thin air beside somebody who is hiding
    public void Reset() { level = 0; armed = false; hot = 0; longT = 0; pending = null; told = false; owner = arrest = hidden = 0; W.Calm(); foreach (var b in units.ToList()) { if (b.hunt != null) b.hunt.officer = null; if (T.moving.Contains(b)) T.StandDown(b); } units.Clear(); }

    public void Step(float dt, float view)
    {
        clock += dt; cool -= dt; hot -= dt; this.view = view; if (owner > 0 && (owner -= dt) <= 0) { owner = 0; if (pending != null) Raise("theft", "The owner has reported it"); } if (pending != null && owner == 0 && !W.list.Any(w => w.caller)) { quiet += dt; if (quiet > 6) { pending = null; told = false; quiet = 0; } } else quiet = 0; if (level == 0) return; if (wait > 0) { wait -= dt; call = MathF.Max(call, 0.6f); }
        units.RemoveAll(b => b.hunt == null); // one that the player has just taken
        foreach (var b in units.ToList()) { if (b.mode == Mode.Hunt && T.moving.Contains(b) && b.dmg < 95) { b.hunt.gone = 0; continue; } if (b.mode == Mode.Hunt) { T.StandDown(b); units.Remove(b); } else if ((b.hunt.gone += dt) > 1) units.Remove(b); } foreach (var v in T.moving.ToList()) if (v.mode == Mode.Hunt && !units.Contains(v)) T.StandDown(v); // wrecked or spun out: out of the chase
        if (seen && level < Math.Min(3, cap)) { longT += dt; if (longT > (level == 1 ? 40 : 60)) { longT = 0; Raise("chase", "More units are joining"); } } // a long chase brings more of them
        if ((plan -= dt) <= 0) { plan = 1.4f; float s = met && hidden > 7 ? 30 + hidden : 0, on = MathF.Min(6, hidden); if (s == 0 || clock > search) { if (s > 0) search = clock + 7; Field(last.X + lastV.X * on + (U.Rnd() - 0.5f) * s * 2, last.Y + lastV.Y * on + (U.Rnd() - 0.5f) * s * 2); } }
        float cx = seen || hidden < 3 ? px : last.X, cz = seen || hidden < 3 ? pz : last.Y; // out of sight, help is sent to where the player was last seen
        if ((call -= dt) <= 0 && units.Count < UNITS[level] && hidden < 15) { call = 2.6f; var b = T.moving.Find(v => v.k.name == "police" && v.mode == Mode.Drive && U.Hyp(v.x - cx, v.z - cz) < 220); if (b != null) T.Engage(b); else b = T.CallPolice(cx, cz, view, l => dist.ContainsKey(l.end) && Away(l)); if (b != null) { b.hunt = new Hunt { head = b.yaw }; units.Add(b); } } // any passing by first, then others from round the corner
        late = met ? 0 : late + dt; if (late > 14) { late = 6; var b = T.CallPolice(cx, cz, view, l => off.GetValueOrDefault(l, 1e9f) < 60 && (met || seen || hidden < 3 || Away(l)), true); if (b != null) { var far = units.OrderByDescending(u => U.Hyp(u.x - px, u.z - pz)).FirstOrDefault(); if (far != null && far.hunt.officer == null) { units.Remove(far); T.Drop(far); } b.hunt = new Hunt { head = b.yaw }; units.Add(b); } }
        if ((look -= dt) <= 0) { look = 0.25f; bool Sees(float x, float z) { float d = U.Hyp(x - px, z - pz); return d < (foot.active && foot.duck ? 5 : 10) || (d < 80 && Clear(x, z)); } bool high = foot.active ? foot.lv >= 50 : car.Flying; /* up in a station only those who are up there too can see you */ seen = !high && units.Any(u => Sees(u.x, u.z)) || W.list.Any(w => { if (!w.cop || w.rag != null || (high || w.lv >= 50) && MathF.Abs(w.y - py) > 3) return false; land.walls.Floor = w.lv; bool r = Sees(w.x, w.z); land.walls.Floor = 0; return r; }) || eyes?.Invoke() == true; if (seen) { last = new(px, pz); lastV = new(pvx, pvz); } }
        hidden = seen ? 0 : hidden + dt * (met ? 1 : 0.3f); if (seen && units.Any(b => U.Hyp(b.x - px, b.z - pz) < 40)) met = true; if (hidden > ESCAPE[level] * hide) { Reset(); say?.Invoke("You lost the police", false); onEscape?.Invoke(); return; }
        foreach (var b in units.ToList()) // too far behind: let another car take over
        {
            var h = b.hunt; if (b.mode != Mode.Hunt || h.officer != null) continue; float d = U.Hyp(b.x - px, b.z - pz), v = U.Hyp(b.vx, b.vz); if (d > 240 || (h.stuck > 7 && d > 45)) { units.Remove(b); if (d > 90) T.Drop(b); else T.StandDown(b); continue; }
            bool slow = foot.active || MathF.Abs(car.speed) < 1.6f; bool up = foot.active && foot.lv is 50 or 51; if (slow && !(foot.active ? foot.lv == 53 : car.Flying) && d < (h.stuck > 2 || up ? 38 : 15) && v < 3.5f && h.rested < clock && (up || Clear(b.x, b.z))) StepOut(b);
        }
        // Being held: fills while an officer has a hand on the player
        bool held = W.list.Any(w => w.cop && w.rag == null && w.mode == Walkers.M.Cop && w.act == null && MathF.Abs(w.y - py) < 1.4f && U.Hyp(w.x - px, w.z - pz) < (foot.active ? 1.45f : 3.1f)) && (foot.active ? foot.act == null : MathF.Abs(car.speed) < 1.2f); arrest = U.Clamp(arrest + (held ? dt / (foot.active && foot.v > 1 ? 3 : 1.7f) : -dt * 0.8f), 0, 1); if (arrest >= 1) { arrest = 0; onBusted?.Invoke(); }
    }
    void StepOut(Veh b) { float s = MathF.Sin(b.yaw), c = MathF.Cos(b.yaw); foreach (float r in new[] { 1.35f, -1.35f }) { float x = b.x - c * r + s * 0.3f, z = b.z + s * r + c * 0.3f; if (land.walls.Blocked(x, z, 0.3f)) continue; b.hunt.officer = W.Officer(b, x, z); return; } b.hunt.rested = clock + 3; }

    // One officer on foot. Runs up, takes hold; hits back only if attacked.
    void Officer(Walkers.Person w, float dt)
    {
        if (level == 0) { w.over = true; return; } var b = w.unit; float d = U.Hyp(px - w.x, pz - w.z), run = W.crowd.models[w.who].clips["run"].speed, tx = px, tz = pz, stop = foot.active ? 0.95f : 2.6f; bool chase = d < 38 && !(!foot.active && MathF.Abs(car.speed) > 4 && d > 7);
        if (armed && w.gun == null && hot > 0) { w.gun = level > 2 && U.Rnd() < 0.4f ? "smg" : "pistol"; } if (w.gun != null && hot > 0 && d < 45 && MathF.Abs(w.y - py) < 2.5f) { W.onArmed?.Invoke(w, dt); return; } w.aiming = false;
        if (w.angry > 0 && foot.active && d < 6) { w.angry -= dt; W.Square(w, dt, foot, 12); return; } w.angry = MathF.Max(0, w.angry - dt); // it has turned into a fight
        if (!chase) { tx = b.x; tz = b.z; stop = 1.5f; if (U.Hyp(tx - w.x, tz - w.z) < b.k.hw + 1 || d > 90 || !units.Contains(b)) { w.over = true; if (b.hunt != null) { b.hunt.officer = null; b.hunt.rested = clock + 2; } return; } }
        if (chase && (w.lv >= 50 || foot.active && foot.lv >= 50) && land.metro.Way(w.x, w.z, w.y, w.lv, px, pz, foot.active ? foot.lv : 0) is Vector2 by) { (tx, tz) = (by.X, by.Y); stop = 0; } float e = U.Hyp(tx - w.x, tz - w.z), v = e > stop ? MathF.Min(4.9f, 1.2f + e * 1.6f) : 0, ox = w.x, oz = w.z; solids.Clear(); if (w.lv < 50) { if (!foot.active) solids.Add(car.v); solids.AddRange(units); T.Around(w.x, w.z, solids.Add); } if ((w.think -= dt) <= 0) { w.think = 0.12f; w.head = Way(w, tx, tz); } w.yaw += U.Wrap(w.head - w.yaw) * U.Damp(12, dt);
        w.clip = v > 2.4f ? "run" : v > 0 ? "walk" : "guard"; if (v > 2.4f) w.t += dt * (v / run - 1); w.x += MathF.Sin(w.yaw) * v * dt; w.z += MathF.Cos(w.yaw) * v * dt; if (land.Water(w.x, w.z) > 0.8f) { w.x = ox; w.z = oz; w.clip = "guard"; } W.Firm(w); W.Block(w, solids); if (v > 0 && U.Hyp(w.x - ox, w.z - oz) < v * dt * 0.3f && (w.jam += dt) > 0.8f) { w.jam = 0; w.turn = -w.turn; }
    }
    // The straightest clear way for someone on foot, going round vehicles and walls; keeps to the side it chose
    float Way(Walkers.Person w, float tx, float tz)
    {
        float t = MathF.Atan2(tx - w.x, tz - w.z), D = U.Hyp(tx - w.x, tz - w.z); int turn = w.turn; bool Ok(float a) { float dx = MathF.Sin(a), dz = MathF.Cos(a), L = MathF.Min(2.4f, D); if (land.walls.Clear(w.x, w.z, w.x + dx * L, w.z + dz * L, 0.4f) < 0.98f) return false; foreach (var b in solids) { if (U.Hyp(b.x - w.x, b.z - w.z) > 7) continue; foreach (float o in b.k.offs) { float ex = b.x + MathF.Sin(b.yaw) * o - w.x, ez = b.z + MathF.Cos(b.yaw) * o - w.z, f = ex * dx + ez * dz; if (f > 0 && f < L && MathF.Abs(ex * dz - ez * dx) < b.k.hw + 0.24f) return false; } } return true; }
        if (Ok(t)) return t; for (float o = 0.35f; o < 2.8f; o += 0.35f) { if (Ok(t + o * turn)) return t + o * turn; if (o < 1.1f && Ok(t - o * turn)) { w.turn = -turn; return t - o * turn; } } return t + 1.5f * turn;
    }

    // --- Finding the way: distance along the lanes to the place aimed for
    static (float d, int i, float t) Along(Lane l, float x, float z, float reach = 1e9f) { if (x < l.x0 - reach || x > l.x1 + reach || z < l.z0 - reach || z > l.z1 + reach) return (1e9f, 0, 0); float bd = 1e9f, bt = 0; int bi = 0; for (int i = 1; i < l.line.Length; i++) { Vector2 p = l.line[i - 1], q = l.line[i], u = q - p; float L = MathF.Max(1e-6f, u.Length()); u /= L; float t = U.Clamp((x - p.X) * u.X + (z - p.Y) * u.Y, 0, L), d = U.Hyp(x - p.X - u.X * t, z - p.Y - u.Y * t); if (d < bd) { bd = d; bi = i - 1; bt = t; } } return (bd, bi, bt); }
    (Lane l, int i, float t) Nearest(float x, float z, float yaw) { (Lane, int, float) best = default; float bs = 1e9f; foreach (var l in T.lanes) { var (d, i, t) = Along(l, x, z, 90); if (d > bs) continue; float s = d + (1 - MathF.Cos(U.YawOf(l.line[i], l.line[i + 1]) - yaw)) * 9 + (dist.ContainsKey(l.end) || goals.Contains(l) ? 0 : 60); if (s < bs) { bs = s; best = (l, i, t); } } return best; } // lanes that go our way, and from which the player can be reached, count as closer
    void Field(float x, float z)
    {
        off = new(); float low = 1e9f; foreach (var l in T.lanes) { float d = Along(l, x, z, 260).d; if (d > 1e8f) continue; off[l] = d; low = MathF.Min(low, d); } if (off.Count == 0) return;
        for (float lim = low + 9; ; lim += 35) // either side of the street will do; near a dead end, the next street over
        {
            goals = new(off.Where(q => q.Value < lim).Select(q => q.Key)); dist = new(); var open = new PriorityQueue<int, float>(); foreach (var l in goals) { float d = off[l] * 4; if (d < dist.GetValueOrDefault(l.start, 1e9f)) { dist[l.start] = d; open.Enqueue(l.start, d); } }
            while (open.TryDequeue(out int n, out float d)) { if (d > dist[n] + 0.01f || d > 2500) continue; if (to.TryGetValue(n, out var all)) foreach (var l in all) { float e = d + l.L + 2; if (e < dist.GetValueOrDefault(l.start, 1e9f)) { dist[l.start] = e; open.Enqueue(l.start, e); } } } if (lim > low + 110 || dist.Count > 60) return;
        }
    }
    float Cost(Lane l) { float on = l.L + dist.GetValueOrDefault(l.end, 9e3f); return goals.Contains(l) ? MathF.Min(on, off[l] * 4) : on; } Lane Best(Lane l) { Lane best = null; float bs = 1e9f; if (T.from.TryGetValue(l.end, out var all)) foreach (var q in all) { float s = Cost(q); if (s < bs) { bs = s; best = q; } } return best; }
    Vector2 Ahead(Veh b) // the point on the road to make for next
    {
        var h = b.hunt; if (h.lane == null || h.lane.line[h.i].DistanceTo(new(b.x, b.z)) > 60) { var (l, i, _) = Nearest(b.x, b.z, b.yaw); if (l == null) return new(px, pz); h.lane = l; h.i = i + 1; }
        for (int n = 0; n < 12; n++) { var q = h.lane.line[h.i]; if (q.DistanceTo(new(b.x, b.z)) > 9) return q; if (++h.i < h.lane.line.Length) continue; var best = Best(h.lane); h.i = 0; if (best == null) { h.lane = null; return new(b.x + MathF.Sin(b.yaw) * 10, b.z + MathF.Cos(b.yaw) * 10); } h.lane = best; } return h.lane.line[h.i];
    }
    void Rail(Veh b, float dt) // still far away: run along the route, lane by lane
    {
        var h = b.hunt; if (h.rail == null) { var (l, i, t) = Nearest(b.x, b.z, b.yaw); if (l == null) return; h.rail = l; h.ri = i; h.rt = t; } float top = SPEED[level]; b.v += U.Clamp((h.want > 0 ? h.want : top) - b.v, -9 * dt, 5 * dt); h.rt += MathF.Max(0, b.v) * dt;
        for (int n = 0; n < 9; n++) { var l = h.rail.line; float len = h.ri + 1 < l.Length ? l[h.ri].DistanceTo(l[h.ri + 1]) : 0; if (h.ri + 1 < l.Length && h.rt < len) break; h.rt -= len; if (++h.ri < l.Length - 1) continue; var best = Best(h.rail); if (best == null) { h.rail = null; return; } h.rail = best; h.ri = 0; }
        if (h.ri + 1 >= h.rail.line.Length) return; Vector2 p = h.rail.line[h.ri], u = (h.rail.line[h.ri + 1] - p).Normalized(), at = p + u * h.rt; float turn = U.Wrap(MathF.Atan2(u.X, u.Y) - b.yaw); h.want = top / (1 + turn * turn * 5); b.vx = u.X * b.v + U.Clamp((at.X - b.x) * 3, -6, 6); b.vz = u.Y * b.v + U.Clamp((at.Y - b.z) * 3, -6, 6); b.w = U.Clamp(turn * 6, -2.4f, 2.4f); b.brake = false; h.stuck = h.back = 0; h.lane = h.rail; h.i = Math.Min(h.ri + 1, h.rail.line.Length - 1);
    }
    static readonly float[] TRY = { 0, 0.28f, -0.28f, 0.6f, -0.6f, 1, -1 };
    bool Room(Veh b) { foreach (var v in T.moving) if (v != b && U.Hyp(v.x - b.x, v.z - b.z) < v.k.hl + 2.3f) return false; bool ok = true; T.Around(b.x, b.z, v => { if (U.Hyp(v.x - b.x, v.z - b.z) < v.k.hl + 2.3f) ok = false; }); return ok && !b.k.offs.Any(o => land.walls.Blocked(b.x + MathF.Sin(b.yaw) * o, b.z + MathF.Cos(b.yaw) * o, b.k.hw)); }
    // Driving a patrol car: pick a clear heading a few times a second, then roll
    void Steer(Veh b, float dt)
    {
        var h = b.hunt; if (h == null) return; if (h.ghost && h.think > 0) { h.think -= dt; Rail(b, dt); return; } float sin = MathF.Sin(b.yaw), cos = MathF.Cos(b.yaw), f = b.vx * sin + b.vz * cos, r = b.vx * cos - b.vz * sin; h.think -= dt;
        if (h.think <= 0)
        {
            h.think = 0.1f; float d = U.Hyp(px - b.x, pz - b.z), pv = foot.active ? 0 : car.speed; bool near = d < 55 && seen && Clear(b.x, b.z); if (d > 48) { if (!h.ghost) { h.rail = null; b.v = MathF.Max(0, f); } h.ghost = true; } else if (h.ghost && d < 42 && Room(b)) h.ghost = false; if (h.ghost) { Rail(b, dt); return; } // far off it only follows the road; close by it is solid and has to find its way round things
            Vector2 at; if (near) { float lead = level > 1 && units.IndexOf(b) % 2 == 1 ? MathF.Min(1.7f, d / 12) : MathF.Min(0.9f, d / 22); at = new(px + pvx * lead, pz + pvz * lead); } else at = Ahead(b); // every second car aims to cut the player off
            float t = MathF.Atan2(at.X - b.x, at.Y - b.z), best = t, bs = 1e9f, room = 99, flow = 0, o0 = U.Wrap(t - b.yaw); if (MathF.Abs(o0) < 1.8f) h.round = 0; else if (h.round == 0) h.round = MathF.Sign(o0); // a U-turn, once begun, keeps to one side
            foreach (float o in TRY)
            {
                float a = t + o, dx = MathF.Sin(a), dz = MathF.Cos(a), L = MathF.Min(13, MathF.Max(6, near ? d : 13)), s = MathF.Abs(o) * 1.2f + MathF.Abs(U.Wrap(a - b.yaw)) * 0.25f, gap = 99, vf = 0, free = land.walls.Clear(b.x, b.z, b.x + dx * L, b.z + dz * L, 0.6f); s += (1 - free) * 7; if (free < 0.99f) gap = free * L;
                foreach (var v in T.moving) { if (v == b) continue; float ex = v.x - b.x, ez = v.z - b.z, fw = ex * dx + ez * dz; if (fw < 0 || fw > L + 3) continue; if (MathF.Abs(ex * dz - ez * dx) < b.k.hw + v.k.hw + 0.35f) { float al = v.vx * dx + v.vz * dz, g = fw - 4.4f; s += 4.5f * (1 - fw / (L + 5)) * (al > f + 1 ? 0.3f : 1); if (g < gap) { gap = g; vf = MathF.Max(0, al); } } } if (s < bs) { bs = s; best = a; room = gap; flow = vf; }
            }
            h.head = best; float er = MathF.Abs(U.Wrap(best - b.yaw)), top = SPEED[level]; if (h.officer != null) h.want = 0; else { h.want = near && (foot.active || MathF.Abs(pv) < 1.5f) ? U.Clamp((d - 7.5f) * 0.9f, 0, 11) : near && d < 11 ? MathF.Abs(pv) + 2.5f : top; h.want = MathF.Min(h.want, 4 + top / (1 + er * er * 5)) * (bs > 4 ? 0.55f : 1); h.want = MathF.Min(h.want, flow + MathF.Sqrt(12 * MathF.Max(0.35f, room))); } // able to stop in time
        }
        h.stuck = MathF.Abs(f) < 0.7f && h.want > 2.5f ? h.stuck + dt : MathF.Max(0, h.stuck - dt * 0.4f); if (h.stuck > 1.4f && h.back <= 0 && h.stuck % 2.4f > 1.4f) h.back = 1.1f; if (h.back > 0) h.back -= dt; bool rev = h.back > 0; float want = rev ? -4 : h.want; f += U.Clamp(want - f, -9 * dt, (b.dmg > 60 ? 2.5f : 5.4f) * dt); r -= U.Clamp(r * 12 * dt, -9.5f * dt, 9.5f * dt);
        float err = h.round != 0 ? h.round * 2 : U.Wrap(h.head - b.yaw), cap = MathF.Min(MathF.Min(1.9f, 9.5f / MathF.Max(2, MathF.Abs(f))), MathF.Abs(f) * 0.3f), tn = U.Clamp(err * 3.4f, -cap, cap) * (rev ? -1 : 1); b.w += (tn - b.w) * U.Damp(9, dt); if (land.Surface(b.x, b.z) > 0) f -= f * 0.35f * dt; if (land.Water(b.x + sin * 5, b.z + cos * 5) > 0.35f && f > 0) { f -= MathF.Min(f, 11 * dt); h.back = 0.8f; }
        b.vx = f * sin + r * cos; b.vz = f * cos - r * sin; b.v = f; b.brake = want < f - 0.4f || (h.officer != null && f < 0.5f);
    }

    // Red and blue lamps on every patrol car, flashing on a call and lighting the street around
    Many bars, halo; readonly OmniLight3D[] glow = new OmniLight3D[2]; float time;
    void Beacons(Node3D into)
    {
        bars = new Many(into, new BoxMesh { Size = new(0.44f, 0.13f, 0.24f) }, new ShaderMaterial { Shader = new Shader { Code = "shader_type spatial;varying vec3 c;void vertex(){c=INSTANCE_CUSTOM.rgb;}void fragment(){ALBEDO=min(c,vec3(1.))*.35;ROUGHNESS=.15;EMISSION=c;}" } }, 40, false, false);
        halo = new Many(into, new QuadMesh { Size = Vector2.One }, new ShaderMaterial { Shader = new Shader { Code = "shader_type spatial;render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled;varying vec3 c;void vertex(){c=INSTANCE_CUSTOM.rgb;float s=length(MODEL_MATRIX[0].xyz);MODELVIEW_MATRIX=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0]*s,INV_VIEW_MATRIX[1]*s,INV_VIEW_MATRIX[2]*s,MODEL_MATRIX[3]);MODELVIEW_MATRIX[3].z+=.4;}void fragment(){float r=length(UV-.5)*2.;ALBEDO=c*pow(max(0.,1.-r),2.4);ALPHA=1.;}" } }, 40, false, false);
        for (int i = 0; i < 2; i++) into.AddChild(glow[i] = new OmniLight3D { OmniRange = 16, OmniAttenuation = 1.1f, Visible = false, LightSpecular = 1.5f });
    }
    public void Render(Vector3 eye, float dt)
    {
        time += dt; bars.Count = halo.Count = 0; int lit = 0; void Car(Veh b) { if (b.k.name != "police" || b.far > 260 || bars.Count > 37) return; bool on = b.mode == Mode.Hunt; float s = MathF.Sin(b.ryaw), c = MathF.Cos(b.ryaw); foreach (int q in new[] { -1, 1 }) { bool up = on && MathF.Sin(time * 22 + b.paint.R * 9 + b.rest) * q > 0 && MathF.Sin(time * 44) > -0.7f; var at = new Vector3(b.rx + c * q * 0.36f, b.y + 1.83f, b.rz - s * q * 0.36f); float k = up ? 5 : 0.06f; bars.Add(new(Basis.FromEuler(new(0, b.ryaw, 0)), at), q > 0 ? new(k, k * 0.07f, k * 0.04f, 0) : new(k * 0.06f, k * 0.2f, k, 0)); if (up) { halo.Add(new(Basis.Identity.Scaled(Vector3.One * 3.2f), at), q > 0 ? new(1.3f, 0.12f, 0.06f, 0) : new(0.1f, 0.3f, 1.5f, 0)); if (lit < 2) { var l = glow[lit++]; l.Visible = true; l.Position = at + Vector3.Up * 0.6f; l.LightColor = q > 0 ? new(1, 0.12f, 0.06f) : new(0.12f, 0.3f, 1); l.LightEnergy = 3.5f; } } } }
        foreach (var b in units.OrderBy(q => q.far)) Car(b); foreach (var b in T.moving) if (b.mode != Mode.Hunt) Car(b); T.Around(eye.X, eye.Z, Car); if (!foot.active) { car.v.far = 0; Car(car.v); } for (; lit < 2; lit++) glow[lit].Visible = false; bars.Send(); halo.Send();
    }
}
