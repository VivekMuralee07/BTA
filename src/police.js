import * as THREE from 'three';
import { CAST } from './world/people.js';

// Crime reports, patrol cars that give chase, officers who make the arrest.
// Nothing happens until somebody sees it and rings in, or police see it themselves.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (k, dt) => 1 - Math.exp(-k * dt);
const UNITS = [0, 3, 4, 6], ESCAPE = [0, 30, 42, 56], SPEED = [0, 19, 22.5, 26];
const TEXT = { fight: 'a street fight', theft: 'a stolen vehicle', run: 'a hit and run', officer: 'an attack on an officer', chase: 'still on the run', shop: 'a shop robbery', bank: 'a bank robbery', vault: 'the vault has been opened', patrol: 'a stolen police car', bang: 'damage to a vehicle' };

export class Police {
  constructor(traffic, walkers, world, car, foot) {
    Object.assign(this, { traffic, walkers, world, car, foot, level: 0, hidden: 0, seen: false, last: { x: 0, z: 0 }, pending: null, owner: 0, units: [], arrest: 0, cool: 0, clock: 0, plan: 0, call: 0 });
    this.patience = 1; this.to = new Map(); for (const l of traffic.lanes) { if (!this.to.has(l.end)) this.to.set(l.end, []); this.to.get(l.end).push(l); }
    traffic.onHunt = (b, dt) => this.#steer(b, dt); walkers.onCop = (w, dt) => this.#officer(w, dt); walkers.onReport = () => this.#raise(this.pending || 'fight', 'A witness has called the police');
    this.beacon = this.#beacons();
  }
  get who() { return this.foot.active ? this.foot : this.car; }
  #clear(a, b) { return this.world.collision.clearFraction(a.x, a.z, b.x, b.z, 1.5) > 0.97; }

  // The player did something. It counts once it has been reported.
  crime(kind, x, z) {
    if (this.deaf && kind !== 'officer' && kind !== 'patrol') return; // a story keeps them out of it
    if (kind === 'officer') { if (this.cool <= 0) { this.cool = 7; this.#raise(kind, 'You hit an officer. More units are coming'); } return; }
    if (kind === 'patrol') { this.last = { x, z }; this.level = Math.max(1, this.level); this.#raise(kind, 'All units'); return; }
    if (kind === 'bank' || kind === 'vault') { this.last = { x, z }; this.level = kind === 'vault' ? 2 : Math.max(1, this.level); this.met = false; this.#raise(kind, kind === 'vault' ? 'Every unit is on its way' : 'The alarm went off'); this.call = (kind === 'vault' ? 7 : 20) + (this.wait || 0); return; } // time enough for someone quick
    this.last = { x, z }; const near = this.traffic.moving.find((v) => v.kind === 'police' && Math.hypot(v.x - x, v.z - z) < 48 && this.#clear(v, { x, z })) || this.walkers.list.find((w) => w.cop && !w.rag && Math.hypot(w.x - x, w.z - z) < 40);
    if (near) { if (this.level === 0 || this.cool <= 0) { this.cool = 9; this.#raise(kind, 'The police saw you'); } return; }
    const rank = { bang: 0, fight: 1, run: 2, shop: 3, theft: 3 }; if (!this.pending || rank[kind] > rank[this.pending]) this.pending = kind;
    if (this.walkers.alarm(x, z)) { if (!this.told) { this.told = true; if (this.walkers.list.some((w) => w.caller)) this.say?.('Someone is calling the police'); } }
    if (kind === 'theft') this.owner = this.owner || 9; // the owner notices before long
  }
  // They are after the player from the start
  hunt(level, text = 'The police are after you') { const p = this.who; this.level = level; this.last = { x: p.x, z: p.z, vx: 0, vz: 0 }; this.met = false; this.hidden = 0; this.long = 0; this.late = 5; this.call = 0.6; this.plan = 0; this.pending = null; this.say?.(text, true); }
  #raise(kind, text) {
    const next = kind === 'officer' || this.level > 0 ? this.level + 1 : 1; this.level = Math.min(3, Math.max(next, 1)); this.pending = null; this.told = false; this.hidden = 0; if (next === 1) { this.met = false; this.late = 0; } this.call = 1.2; this.owner = 0; this.reason = kind; this.say?.(`${text}: ${TEXT[kind]}`, true);
    const p = this.who; this.last = { x: p.x, z: p.z }; this.plan = 0;
  }
  clear() {
    this.level = 0; this.long = 0; this.pending = null; this.told = false; this.owner = 0; this.arrest = 0; this.hidden = 0;
    for (const w of this.walkers.list) { w.caller = false; if (w.cop) w.over = true; } for (const b of [...this.units]) { b.officer = null; if (this.traffic.moving.includes(b)) this.traffic.standDown(b); } this.units = [];
  }

  step(dt, view) {
    this.clock += dt; this.cool -= dt; const p = this.who, t = this.traffic; this.view = view;
    if (this.owner > 0 && (this.owner -= dt) <= 0) { this.owner = 0; if (this.pending) this.#raise('theft', 'The owner has reported it'); }
    if (this.pending && !this.owner && !this.walkers.list.some((w) => w.caller)) { this.quiet = (this.quiet || 0) + dt; if (this.quiet > 6) { this.pending = null; this.told = false; this.quiet = 0; } } else this.quiet = 0;
    if (!this.level) return; if (this.cap && this.level > this.cap) this.level = this.cap;
    this.units = this.units.filter((b) => t.moving.includes(b) && !(b.dmg >= 95) || b.mode === 'rest'); for (const v of [...t.moving]) if (v.mode === 'hunt' && !this.units.includes(v)) t.standDown(v); // wrecked: out of the chase
    for (const b of this.units) if (b.mode === 'rest') { /* spun out: not coming back */ b.out = (b.out || 0) + dt; } this.units = this.units.filter((b) => b.mode !== 'rest' || b.out < 1);
    // A long chase brings more of them
    if (this.seen && this.level < (this.cap ?? 3)) { this.long = (this.long || 0) + dt; if (this.long > (this.level === 1 ? 40 : 60)) { this.long = 0; this.#raise('chase', 'More units are joining'); } }
    if ((this.plan -= dt) <= 0) { this.plan = 1.4; const s = this.met && this.hidden > 7 ? 30 + this.hidden : 0, on = Math.min(6, this.hidden); if (!s || this.clock > (this.search || 0)) { if (s) this.search = this.clock + 7; this.#field(this.last.x + (this.last.vx || 0) * on + (Math.random() - 0.5) * s * 2, this.last.z + (this.last.vz || 0) * on + (Math.random() - 0.5) * s * 2); } }
    // Send patrols: any passing by first, then others from around the corner
    if ((this.call -= dt) <= 0 && this.units.length < UNITS[this.level]) {
      this.call = 2.6; let b = t.moving.find((v) => v.kind === 'police' && v.mode === 'drive' && Math.hypot(v.x - p.x, v.z - p.z) < 220); if (b) t.engage(b); else b = t.callPolice(p, view, (l) => this.dist?.has(l.end));
      if (b) { b.guide = null; b.stuck = 0; b.back = 0; b.officer = null; this.units.push(b); }
    }
    // Nobody has got through: a car that was round the corner takes the call
    this.late = this.met ? 0 : (this.late || 0) + dt; if (this.late > 14) { this.late = 6; const b = t.callPolice(p, view, (l) => this.off?.get(l) < 60, true); if (b) { const far = this.units.sort((u, v) => Math.hypot(v.x - p.x, v.z - p.z) - Math.hypot(u.x - p.x, u.z - p.z))[0]; if (far && !far.officer) { this.units.shift(); t.drop(far); } b.stuck = b.back = 0; this.units.push(b); } }
    // Can anyone see the player?
    if ((this.look = (this.look || 0) - dt) <= 0) {
      this.look = 0.25; const eyes = [...this.units, ...this.walkers.list.filter((w) => w.cop && !w.rag)]; this.seen = eyes.some((e) => { const d = Math.hypot(e.x - p.x, e.z - p.z); return d < 10 || (d < 80 && this.#clear(e, p)); });
      if (this.seen) this.last = { x: p.x, z: p.z, vx: p.vx || 0, vz: p.vz || 0 };
    }
    this.hidden = this.seen ? 0 : this.hidden + dt * (this.met ? 1 : 0.3); if (this.seen && this.units.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 40)) this.met = true; if (this.hidden > ESCAPE[this.level] * this.patience) { this.clear(); this.say?.('You lost the police'); this.onEscape?.(); return; }
    for (const b of [...this.units]) { // too far behind: let another car take over
      const d = Math.hypot(b.x - p.x, b.z - p.z); if (b.mode === 'hunt' && !b.officer && (d > 240 || (b.stuck > 7 && d > 45))) { this.units.splice(this.units.indexOf(b), 1); if (d > 90) t.drop(b); else t.standDown(b); continue; }
      const den = this.foot.active ? this.rooms?.within(p.x, p.z) : null; if (den && b.mode === 'hunt' && !b.officer && this.hidden < 18 && (b.rested2 ?? 0) < this.clock) { const door = den.toWorld(den.door ?? 0.6, 2.4), e = Math.hypot(b.x - door[0], b.z - door[1]); if (e < (b.stuck > 1.5 || Math.hypot(b.vx, b.vz) < 1.5 ? 85 : 22) && Math.hypot(b.vx, b.vz) < 3.5) this.#stepOut(b); } // follow the player indoors
      const slow = this.foot.active || Math.abs(this.car.speed) < 1.6; if (b.mode === 'hunt' && !b.officer && slow && d < (b.stuck > 2 ? 38 : 15) && Math.hypot(b.vx, b.vz) < 3.5 && (b.rested2 ?? 0) < this.clock && this.#clear(b, p)) this.#stepOut(b);
    }
    // Being held: fills while an officer has a hand on the player
    const held = this.walkers.list.some((w) => w.cop && !w.rag && w.mode === 'cop' && !w.act && Math.abs((w.y || 0) - (p.y || 0)) < 1.4 && Math.hypot(w.x - p.x, w.z - p.z) < (this.foot.active ? 1.45 : 3.1)) && (this.foot.active ? !this.foot.act : Math.abs(this.car.speed) < 1.2);
    this.arrest = clamp(this.arrest + (held ? dt / (this.foot.active && this.foot.v > 1 ? 3 : 1.7) : -dt * 0.8), 0, 1); if (this.arrest >= 1) { this.arrest = 0; this.onBusted?.(); }
  }

  #stepOut(b) {
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), models = this.walkers.crowd.models, who = CAST.cop;
    for (const [r, f] of [[1.35, 0.3], [-1.35, 0.3]]) { const x = b.x - c * r + s * f, z = b.z + s * r + c * f; let ok = true; this.world.collision.circle(x, z, 0.3, () => { ok = false; }); if (!ok) continue;
      const w = { who, cop: true, unit: b, x, z, y: this.world.heightAt(x, z), yaw: b.yaw, off: 0, t: Math.random() * 3, size: 1, mode: 'cop', clip: 'run', wait: 0, natural: models[who].clips.walk.speed, pace: 1.5, hp: 130, brave: true, cool: 0.5, dir: 1, s: 0, path: this.walkers.paths[0] }; b.officer = w; this.walkers.list.push(w); return; }
    b.rested2 = this.clock + 3;
  }

  // One officer on foot. Runs up, takes hold; hits back only if attacked.
  #officer(w, dt) {
    const p = this.who, b = w.unit, d = Math.hypot(p.x - w.x, p.z - w.z), W = this.walkers, run = W.crowd.models[w.who].clips.run.speed; let tx = p.x, tz = p.z, stop = this.foot.active ? 0.95 : 2.6;
    if (!this.level) { w.over = true; return true; }
    const den = this.foot.active ? this.rooms?.within(p.x, p.z) : null, mine = this.rooms?.within(w.x, w.z); const chase = d < (den ? 95 : 38) && !(!this.foot.active && Math.abs(this.car.speed) > 4 && d > 7);
    if (w.angry > 0 && this.foot.active && d < 6 && (w.lv || 0) === (this.foot.lv || 0)) { w.angry -= dt; W.square(w, dt, this.foot, 12); return true; } // it has turned into a fight
    if (!chase) { tx = b.x; tz = b.z; stop = 1.5; const e = Math.hypot(tx - w.x, tz - w.z); if (e < 1.9 || d > 90 || !this.units.includes(b)) { w.over = true; b.officer = null; b.rested2 = this.clock + 2; return true; } }
    const on = this.foot.active ? this.foot.lv || 0 : 0, leg = mine || (chase && den) ? W.rooms.way(w, tx, tz, chase ? on : 0) : null; if (leg) { [tx, tz] = leg; stop = 0; } // in and out by the door
    const e = Math.hypot(tx - w.x, tz - w.z), v = e > stop ? Math.min(4.9, 1.2 + e * 1.6) : 0, ox = w.x, oz = w.z, solids = [this.car, ...this.units, ...this.traffic.parkedNear(w.x, w.z)]; if ((w.think = (w.think || 0) - dt) <= 0) { w.think = 0.12; w.head = this.#way(w, tx, tz, solids); } w.yaw += wrap(w.head - w.yaw) * damp(12, dt);
    w.clip = v > 2.4 ? 'run' : v > 0 ? 'walk' : 'guard'; if (v > 2.4) w.t += dt * (v / run - 1); w.x += Math.sin(w.yaw) * v * dt; w.z += Math.cos(w.yaw) * v * dt; if (this.world.waterAt(w.x, w.z) > 0.8) { w.x = ox; w.z = oz; w.clip = 'guard'; } W.solid(w); W.block(w, solids);
    if (v && Math.hypot(w.x - ox, w.z - oz) < v * dt * 0.3 && (w.jam = (w.jam || 0) + dt) > 0.8) { w.jam = 0; w.turn = -(w.turn || 1); } return true;
  }
  // The straightest clear way for someone on foot, going round vehicles and walls; keeps to the side it chose
  #way(w, tx, tz, solids) {
    const to = Math.atan2(tx - w.x, tz - w.z), D = Math.hypot(tx - w.x, tz - w.z), turn = w.turn || 1, near = solids.filter((b) => Math.hypot(b.x - w.x, b.z - w.z) < 7);
    const clear = (a) => { const dx = Math.sin(a), dz = Math.cos(a), L = Math.min(2.4, D); if (this.world.collision.clearFraction(w.x, w.z, w.x + dx * L, w.z + dz * L, 0.4) < 0.98) return false;
      for (const b of near) for (const o of b.spec.offs) { const ex = b.x + Math.sin(b.yaw) * o - w.x, ez = b.z + Math.cos(b.yaw) * o - w.z, f = ex * dx + ez * dz; if (f > 0 && f < L && Math.abs(ex * dz - ez * dx) < b.spec.hw + 0.24) return false; } return true; };
    if (clear(to)) return to; for (let o = 0.35; o < 2.8; o += 0.35) { if (clear(to + o * turn)) return to + o * turn; if (o < 1.1 && clear(to - o * turn)) { w.turn = -turn; return to - o * turn; } } return to + 1.5 * turn;
  }

  // --- Finding the way: distance along the lanes to the place aimed for
  #along(l, x, z) { // closest place on a lane: [distance, piece, metres into it]
    let bd = 1e9, bi = 0, bt = 0; for (let i = 1; i < l.line.length; i++) { const p = l.line[i - 1], q = l.line[i], ux = q[0] - p[0], uz = q[1] - p[1], L = Math.hypot(ux, uz) || 1e-6, t = clamp(((x - p[0]) * ux + (z - p[1]) * uz) / L, 0, L), d = Math.hypot(x - p[0] - ux / L * t, z - p[1] - uz / L * t); if (d < bd) { bd = d; bi = i - 1; bt = t; } } return [bd, bi, bt];
  }
  #nearest(x, z, yaw) { // lanes that go our way, and from which the player can be reached, count as closer
    let best = null, bs = 1e9; for (const l of this.traffic.lanes) { const [d, i, t] = this.#along(l, x, z); if (d > bs) continue; const p = l.line[i], q = l.line[i + 1], s = d + (yaw === undefined ? 0 : (1 - Math.cos(Math.atan2(q[0] - p[0], q[1] - p[1]) - yaw)) * 9 + (this.dist?.has(l.end) || this.goals?.has(l) ? 0 : 60)); if (s < bs) { bs = s; best = [l, i, t]; } } return best;
  }
  #field(x, z) {
    const lanes = this.traffic.lanes, off = new Map(lanes.map((l) => [l, this.#along(l, x, z)[0]])), low = Math.min(...off.values()); this.aim = { x, z };
    for (let lim = low + 9; ; lim += 35) { // either side of the street will do; near a dead end, the next street over
      this.goals = new Set(lanes.filter((l) => off.get(l) < lim)); const D = this.dist = new Map(); for (const l of this.goals) D.set(l.start, Math.min(D.get(l.start) ?? 1e9, off.get(l) * 4)); const open = [...D.keys()]; this.off = off;
      while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (D.get(open[i]) < D.get(open[k])) k = i; const n = open.splice(k, 1)[0], d = D.get(n); for (const l of this.to.get(n) || []) if ((D.get(l.start) ?? 1e9) > d + l.L + 2) { D.set(l.start, d + l.L + 2); if (!open.includes(l.start)) open.push(l.start); } }
      if (lim > low + 110 || lanes.filter((l) => D.has(l.start)).length > lanes.length * 0.6) return;
    }
  }
  #cost(l) { const on = l.L + (this.dist?.get(l.end) ?? 9e3); return this.goals?.has(l) ? Math.min(on, this.off.get(l) * 4) : on; }
  #ahead(b) { // the point on the road to make for next
    let g = b.guide; if (!g || Math.hypot(g.lane.line[g.i][0] - b.x, g.lane.line[g.i][1] - b.z) > 60) { const [lane, i] = this.#nearest(b.x, b.z, b.yaw); g = b.guide = { lane, i: i + 1 }; }
    for (let n = 0; n < 12; n++) { const q = g.lane.line[g.i]; if (Math.hypot(q[0] - b.x, q[1] - b.z) > 9) return q; if (++g.i < g.lane.line.length) continue; const all = this.traffic.from.get(g.lane.end) || []; let best = null, bs = 1e9; for (const l of all) { const s = this.#cost(l); if (s < bs) { bs = s; best = l; } } if (!best) { b.guide = null; return [b.x + Math.sin(b.yaw) * 10, b.z + Math.cos(b.yaw) * 10]; } g.lane = best; g.i = 0; }
    return g.lane.line[g.i];
  }

  // Still far away: run along the route, lane by lane
  #rail(b, dt) {
    let g = b.rail; if (!g) { const [lane, i, t] = this.#nearest(b.x, b.z, b.yaw); g = b.rail = { lane, i, t }; }
    const top = SPEED[this.level] || 15; b.v += clamp((b.want ?? top) - b.v, -9 * dt, 5 * dt); g.t += Math.max(0, b.v) * dt;
    for (let n = 0; n < 9; n++) { const p = g.lane.line[g.i], q = g.lane.line[g.i + 1], L = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0; if (q && g.t < L) break; g.t -= L; if (++g.i < g.lane.line.length - 1) continue; let best = null, bs = 1e9; for (const l of this.traffic.from.get(g.lane.end) || []) { const s = this.#cost(l); if (s < bs) { bs = s; best = l; } } if (!best) { b.rail = null; return; } g.lane = best; g.i = 0; }
    const p = g.lane.line[g.i], q = g.lane.line[g.i + 1]; if (!q) return; const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, x = p[0] + ux * g.t, z = p[1] + uz * g.t, turn = wrap(Math.atan2(ux, uz) - b.yaw);
    b.want = top / (1 + turn * turn * 5); b.vx = ux * b.v + clamp((x - b.x) * 3, -6, 6); b.vz = uz * b.v + clamp((z - b.z) * 3, -6, 6); b.w = clamp(turn * 6, -2.4, 2.4); b.brake = false; b.stuck = b.back = 0; b.guide = { lane: g.lane, i: Math.min(g.i + 1, g.lane.line.length - 1) };
  }

  // Driving a patrol car: pick a clear heading a few times a second, then roll
  #steer(b, dt) {
    if (b.ghost && b.think > 0) { b.think -= dt; return this.#rail(b, dt); }
    const p = this.who, sin = Math.sin(b.yaw), cos = Math.cos(b.yaw); let f = b.vx * sin + b.vz * cos, r = b.vx * cos - b.vz * sin; b.think = (b.think || 0) - dt;
    if (b.think <= 0) {
      b.think = 0.1; const d = Math.hypot(p.x - b.x, p.z - b.z), near = d < 55 && this.seen && this.#clear(b, p), pv = this.foot.active ? 0 : this.car.speed; let T;
      // Far off it only follows the road; close by it is solid and has to find its way round things
      if (d > 48) { if (!b.ghost) { b.rail = null; b.v = Math.max(0, f); } b.ghost = true; } else if (b.ghost && d < 42 && ![...this.traffic.moving, ...this.traffic.parkedNear(b.x, b.z)].some((v) => v !== b && Math.hypot(v.x - b.x, v.z - b.z) < v.spec.hl + 2.3) && !b.spec.offs.some((o) => { let hit = false; this.world.collision.circle(b.x + Math.sin(b.yaw) * o, b.z + Math.cos(b.yaw) * o, b.spec.hw, () => { hit = true; }); return hit; })) b.ghost = false; if (b.ghost) return this.#rail(b, dt);
      if (near) { const lead = this.level > 1 && this.units.indexOf(b) % 2 ? Math.min(1.7, d / 12) : Math.min(0.9, d / 22); T = [p.x + (p.vx || 0) * lead, p.z + (p.vz || 0) * lead]; } // every second car aims to cut the player off
      else T = this.#ahead(b);
      const to = Math.atan2(T[0] - b.x, T[1] - b.z); let best = to, bs = 1e9, room = 99, flow = 0; const off = wrap(to - b.yaw); if (Math.abs(off) < 1.8) b.round = 0; else b.round ||= Math.sign(off); // a U-turn, once begun, keeps to one side
      for (const o of b.ghost ? [0] : [0, 0.28, -0.28, 0.6, -0.6, 1, -1]) {
        const a = to + o, dx = Math.sin(a), dz = Math.cos(a), L = Math.min(13, Math.max(6, near ? d : 13)); let s = Math.abs(o) * 1.2 + Math.abs(wrap(a - b.yaw)) * 0.25, gap = 99, vf = 0; const free = this.world.collision.clearFraction(b.x, b.z, b.x + dx * L, b.z + dz * L, 0.6); s += (1 - free) * 7; if (free < 0.99) gap = free * L;
        if (!b.ghost) for (const v of this.traffic.moving) { if (v === b) continue; const ex = v.x - b.x, ez = v.z - b.z, fw = ex * dx + ez * dz; if (fw < 0 || fw > L + 3) continue; if (Math.abs(ex * dz - ez * dx) < b.spec.hw + v.spec.hw + 0.35) { const along = v.vx * dx + v.vz * dz; s += 4.5 * (1 - fw / (L + 5)) * (along > f + 1 ? 0.3 : 1); const g = fw - 4.4; if (g < gap) { gap = g; vf = Math.max(0, along); } } }
        if (s < bs) { bs = s; best = a; room = gap; flow = vf; }
      }
      b.head = best; const err = Math.abs(wrap(best - b.yaw)), top = SPEED[this.level] || 15;
      b.want = b.officer ? 0 : near && (this.foot.active || Math.abs(pv) < 1.5) ? clamp((d - 7.5) * 0.9, 0, 11) : near && d < 11 ? Math.abs(pv) + 2.5 : top; if (!b.officer) b.want = Math.min(b.want, 4 + top / (1 + err * err * 5)) * (bs > 4 ? 0.55 : 1); if (!b.officer) b.want = Math.min(b.want, flow + Math.sqrt(12 * Math.max(0.35, room))); // able to stop in time
    }
    b.stuck = Math.abs(f) < 0.7 && b.want > 2.5 ? (b.stuck || 0) + dt : Math.max(0, (b.stuck || 0) - dt * 0.4); if (b.stuck > 1.4 && !(b.back > 0) && b.stuck % 2.4 > 1.4) b.back = 1.1; if (b.back > 0) b.back -= dt;
    const back = b.back > 0, want = back ? -4 : b.want || 0; f += clamp(want - f, -9 * dt, (b.dmg > 60 ? 2.5 : 5.4) * dt); r -= clamp(r * 12 * dt, -9.5 * dt, 9.5 * dt);
    const err = b.round ? b.round * 2 : wrap((b.head ?? b.yaw) - b.yaw), cap = Math.min(1.9, 9.5 / Math.max(2, Math.abs(f)), Math.abs(f) * 0.3), turn = clamp(err * 3.4, -cap, cap) * (back ? -1 : 1); b.w += (turn - b.w) * damp(9, dt);
    if (this.world.surfaceAt(b.x, b.z)) f -= f * 0.35 * dt; if (this.world.waterAt(b.x + sin * 5, b.z + cos * 5) > 0.35 && f > 0) { f -= Math.min(f, 11 * dt); b.back = 0.8; } // off the road it is slower, and it stops at the sea
    b.vx = f * sin + r * cos; b.vz = f * cos - r * sin; b.v = f; b.brake = want < f - 0.4 || (b.officer && f < 0.5);
  }

  // Red and blue lamps on every patrol car, flashing on a call
  #beacons() {
    const g = new THREE.BoxGeometry(0.44, 0.13, 0.24), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ toneMapped: false }), 40), glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 q; varying vec3 c; void main(){ q=uv*2.-1.; c=instanceColor; vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); p.xy+=position.xy*s; p.z+=.5; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ float d=max(0.,1.-length(q)); gl_FragColor=vec4(c*d*d,1.); }' }), 40);
    for (const x of [m, glow]) { x.frustumCulled = false; x.count = 0; x.setColorAt(0, new THREE.Color()); this.traffic.scene.add(x); } return { m, glow };
  }
  render() {
    const { m, glow } = this.beacon; let n = 0; const t = performance.now() / 1000;
    for (const b of [...this.traffic.moving, ...this.traffic.own, this.car]) {
      if (b.kind !== 'police' || n > 38 || (b.mode === 'rest' && this.traffic.moving.includes(b))) continue; const on = b.mode === 'hunt', x = b.rx ?? b.x, z = b.rz ?? b.z, a = b.mode === 'rest' ? b.yaw : b.ryaw ?? b.yaw, s = Math.sin(a), c = Math.cos(a);
      for (const q of [-1, 1]) { const lit = on && Math.sin(t * 22 + (b.x0 ??= Math.random() * 6)) * q > 0 && Math.sin(t * 44) > -0.7; O.position.set(x + c * q * 0.36, 1.83 + (b.y || 0), z - s * q * 0.36); O.rotation.set(0, a, 0); O.scale.setScalar(1); O.updateMatrix(); m.setMatrixAt(n, O.matrix); C.set(q > 0 ? '#ff1d12' : '#1a50ff').multiplyScalar(lit ? 1.6 : 0.22); m.setColorAt(n, C); O.position.y = 1.9 + (b.y || 0); O.rotation.set(0, 0, 0); O.scale.setScalar(lit ? 3 : 0.001); O.updateMatrix(); glow.setMatrixAt(n, O.matrix); C.set(q > 0 ? '#ff2a18' : '#2b62ff').multiplyScalar(0.8); glow.setColorAt(n, C); n++; }
    }
    for (const x of [m, glow]) { x.count = n; x.visible = n > 0; x.instanceMatrix.needsUpdate = x.instanceColor.needsUpdate = true; }
  }
}
const O = new THREE.Object3D(), C = new THREE.Color();
