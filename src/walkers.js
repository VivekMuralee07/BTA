import * as THREE from 'three';
import { CAST } from './world/people.js';
import { Ragdoll } from './ragdoll.js';
import { Body } from './body.js';
import { MOVES, strike, startMove, guarded } from './fight.js';

// People on the footpaths, street dogs and cows, and anyone riding a vehicle.
// A walker follows a footpath line, steps round things in the way, and at the
// end crosses to another footpath nearby or turns back.
const R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k, dt) => 1 - Math.exp(-k * dt), pick = (a) => a[Math.floor(R() * a.length)];
const TINTS = ['#ffffff', '#ffffff', '#f2dccb', '#cfe0f2', '#f3ddb0', '#d9efd6', '#e7d3ee', '#f0c4bd'].map((c) => new THREE.Color(c));

const JABS = [['punchL'], ['punchR'], ['punchL', 'punchR'], ['lowkick']], COMBOS = [['punchL', 'punchL', 'punchR'], ['punchL', 'punchR', 'hook'], ['lowkick', 'punchR'], ['punchL', 'gut', 'upper'], ['gut', 'hook'], ['kick'], ['punchL', 'hook']];
const FACE = (w, x, z) => Math.atan2(x - w.x, z - w.z), GONE = (w, x, z) => Math.hypot(x - w.x, z - w.z);

export class Walkers {
  constructor(world, crowd, signals) {
    Object.assign(this, { world, crowd, signals, list: [], target: 46, range: 120, tick: 0, onRoad: [], foot: null, inCar: true, solids: [] });
    this.paths = world.walks.map(([n, ...f]) => { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i] / 100, f[i + 1] / 100]); return [n, p]; }).flatMap(([n, p]) => { // a footpath that runs into a wall ends there
      const out = []; let run = [p[0]]; for (let i = 1; i < p.length; i++) { if (world.collision.clearFraction(...p[i - 1], ...p[i], 0.4) < 1) { if (run.length > 1) out.push([n, run]); run = [p[i]]; } else run.push(p[i]); } if (run.length > 1) out.push([n, run]); return out;
    }).map(([n, p]) => { let L = 0; const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const X = p.map((q) => q[0]), Z = p.map((q) => q[1]); return { p, cum, L, busy: n, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; });
    this.cells = new Map(); this.paths.forEach((w, i) => { for (const e of [0, 1]) { const q = e ? w.p.at(-1) : w.p[0], k = cell(...q); if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push([i, e, q]); } });
  }

  // One of the footpaths near here, busy and long ones more often
  #path(eye) {
    if (!this.close || Math.hypot(this.close.x - eye.x, this.close.z - eye.z) > 25 || this.close.r !== this.range) { const list = [], r = this.range; let sum = 0, len = 0; for (const p of this.paths) if (eye.x > p.x0 - r && eye.x < p.x1 + r && eye.z > p.z0 - r && eye.z < p.z1 + r) { list.push([p, sum += p.L * p.busy]); len += Math.min(p.L, 2 * r); } this.close = { x: eye.x, z: eye.z, r, list, sum, room: len / 9 }; } // a lone path never gets crowded
    const c = this.close, x = R() * c.sum; return c.list.find((p) => p[1] > x)?.[0];
  }
  get most() { return Math.min(this.target, this.close ? this.close.room : this.target); }
  get count() { let n = 0; for (const w of this.list) if (w.actor) continue; else if (!w.post) n++; else n += 0.8; return n; }
  #spawn(eye, first) {
    const w = this.#path(eye); if (!w) return; const s = R() * w.L, [px, pz] = along(w, s), dx = px - eye.x, dz = pz - eye.z, d = Math.hypot(dx, dz);
    if (d > this.range || (!first && d < 45) || (!first && d < this.range * 0.75 && (dx * Math.sin(eye.yaw) + dz * Math.cos(eye.yaw)) / d > 0.35)) return;
    const roll = R(), cow = roll > 0.985 && w.busy === 1, dog = !cow && roll > 0.93, who = cow ? CAST.cow : dog ? CAST.dog : R() < 0.58 ? pick(CAST.men) : pick(CAST.women);
    const clips = this.crowd.models[who].clips, base = { who, path: w, s, dir: R() < 0.5 ? 1 : -1, x: px, z: pz, y: 0.13, off: (R() - 0.5) * (w.busy > 1 ? 1.5 : 0.5), t: R() * 9, size: cow ? 1 : dog ? 0.8 : 0.93 + R() * 0.1, tint: TINTS[Math.floor(R() * (cow || dog ? 2 : 8))], mode: 'walk', clip: 'walk', wait: 0, animal: cow || dog, natural: clips.walk.speed, hp: 100 };
    base.brave = !base.animal && R() < (CAST.women.includes(who) ? 0.35 : 0.7);
    base.pace = base.natural * (0.82 + R() * 0.36); base.yaw = heading(base); const still = !first && R() < 0.05 ? 0 : R(); if (still < (cow ? 0.8 : dog ? 0.45 : 0.16)) { base.mode = 'stand'; base.clip = !base.animal && R() < 0.5 ? 'phone' : 'idle'; base.wait = 20 + R() * 60; base.yaw = R() * 6.28; for (let i = 0; i < 3; i++) this.#solid(base); }
    [base.x, base.z] = this.world.collision.walk(base.x, base.z, base.x + 0.01, base.z, 0.25); base.y = this.world.footAt(base.x, base.z); base.tough = R() < 0.3; this.list.push(base);
    if (!base.animal && base.mode === 'walk' && R() < 0.28) { const who2 = R() < 0.5 ? pick(CAST.men) : pick(CAST.women); if (who2 !== who) this.list.push({ ...base, who: who2, off: base.off + 0.62, t: R() * 9, natural: this.crowd.models[who2].clips.walk.speed, tint: pick(TINTS), brave: R() < 0.55 }); if (this.list.length > 1) { const [a, b] = this.list.slice(-2); if (b.path === a.path && b.s === a.s) { a.pal = b; b.pal = a; } } } // friends side by side
  }
  populate(eye) { for (let i = 0; i < 6000 && this.count < this.most; i++) this.#spawn(eye, true); }

  // Someone thrown off a two-wheeler: they get up and walk away
  tint() { return pick(TINTS); }
  spill(who, b, tint = TINTS[0]) {
    let path = null, bd = 1e9; for (const p of this.paths) { const d = Math.min(Math.hypot(p.p[0][0] - b.x, p.p[0][1] - b.z), Math.hypot(p.p.at(-1)[0] - b.x, p.p.at(-1)[1] - b.z)); if (d < bd) { bd = d; path = p; } }
    this.list.push({ who, path, s: 0, dir: 1, x: b.x + Math.cos(b.yaw) * b.fall, z: b.z - Math.sin(b.yaw) * b.fall, y: 0.1, off: 0, t: 0, size: 0.97, tint, mode: 'down', clip: 'idle', wait: 3, tilt: -0.6, vx: b.vx * 0.5 + Math.cos(b.yaw) * b.fall * 1.5, vz: b.vz * 0.5 - Math.sin(b.yaw) * b.fall * 1.5, yaw: b.yaw, natural: 1.41, pace: 1.3, hp: 60, brave: R() < 0.5 });
    const w = this.list.at(-1); w.clip = 'ride'; this.hurl(w, [b.vx * 0.8 + Math.cos(b.yaw) * b.fall * 1.5, 1.4, b.vz * 0.8 - Math.sin(b.yaw) * b.fall * 1.5], 0.6, 2.5); w.clip = 'idle';
  }

  // Someone pulled out of a vehicle at (x, z), or getting out by themselves to have it out with the player
  eject(b, x, z, shove, brave = R() < 0.5, who = R() < 0.72 ? pick(CAST.men) : pick(CAST.women), tint = pick(TINTS)) {
    let path = this.paths[0], bd = 1e9; for (const p of this.paths) { const d = Math.min(Math.hypot(p.p[0][0] - x, p.p[0][1] - z), Math.hypot(p.p.at(-1)[0] - x, p.p.at(-1)[1] - z)); if (d < bd) { bd = d; path = p; } } [x, z] = this.world.collision.walk(b.x, b.z, x, z, 0.25); const speed = this.crowd.models[who].clips.walk.speed;
    const w = { who, path, s: 0, dir: 1, x, z, y: this.world.footAt(x, z), off: 0, t: 0, size: 0.97, tint, mode: 'walk', clip: 'idle', wait: 0, yaw: b.yaw, natural: speed, pace: speed, hp: 85, brave, victim: true, tough: R() < 0.3 }; this.list.push(w); if (shove) this.hurl(w, shove, 1, 0.5 + R()); else if (brave) this.#fight(w); else this.#flee(w, 8); return w;
  }

  // Somebody who belongs to a story: stands at (x, z) until told otherwise
  guest({ who, x, z, y, yaw = 0, clip = 'idle', lv = 0, mode = 'post', ...more }) {
    const clips = this.crowd.models[who].clips, w = { who, path: this.paths[0], s: 0, dir: 1, off: 0, x, z, y: y ?? this.world.footAt(x, z), yaw, t: R() * 4, size: 0.97, tint: TINTS[0], mode, clip, wait: 0, natural: clips.walk.speed, pace: clips.walk.speed, hp: 100, brave: true, tough: true, lv, up: 0, actor: true, ...more };
    if (mode === 'post') { w.fixed = true; w.post = { x, z, y: w.y, yaw, clip, up: 0 }; } this.list.push(w); return w;
  }
  release(w) { w.actor = false; w.post = null; w.foe = false; w.fixed = false; if (!w.rag) { w.lv ? (w.over = true) : this.#home(w); } } // goes about their day

  step(dt, eye, threats) { this.#step(dt, eye, threats); this.world.collision.floor = 0; }
  #step(dt, eye, threats) {
    this.tick++; this.onRoad.length = 0;
    if (this.tick % 20 === 0) { this.list = this.list.filter((w) => { const keep = !w.over && (w.cop || w.actor || Math.hypot(w.x - eye.x, w.z - eye.z) < this.range + 15); if (!keep) { w.rag?.end(); w.body?.end(); w.rag = w.body = null; } return keep; }); this.#path(eye); for (let i = 0; i < 10 && this.count < this.most; i++) this.#spawn(eye, false); }
    for (const w of this.list) {
      this.world.collision.floor = w.lv = this.rooms ? this.rooms.level(w.x, w.z, w.y) : 0; if (w.gate > 0) w.gate = Math.max(0, w.gate - dt);
      w.t += dt * (w.mode === 'walk' || w.mode === 'cross' ? w.pace / w.natural : 1);
      if (w.sx === undefined) { w.sx = w.x; w.sz = w.z; } if (w.act) { w.act.t += dt * (w.act.rate || 1); if (w.act.t > w.act.end) w.act = null; } if (w.st < 100) w.st = Math.min(100, w.st + (w.act ? 2 : 15) * dt); w.poise = Math.max(0, (w.poise || 0) - 9 * dt);
      if (w.kx || w.kz) { w.x += w.kx * dt; w.z += w.kz * dt; const k = Math.exp(-7 * dt); w.kx *= k; w.kz *= k; if (Math.abs(w.kx) + Math.abs(w.kz) < 0.05) w.kx = w.kz = 0; this.#solid(w); }
      if (w.rag) {
        w.rag.step(dt, threats); w.x = w.sx = w.rag.x; w.z = w.sz = w.rag.z; if (w.rag.rise < 0) { if (w.rag.still > 0.5) w.wait -= dt; if (w.wait < 0) w.rag.getUp(); }
        else if (w.rag.standing) { w.yaw = w.rag.yaw; w.rag.end(); w.rag = null; w.y = this.world.footAt(w.x, w.z); w.hp = Math.max(w.hp, 35); this.#after(w); }
        if (this.world.onRoad(w.x, w.z)) this.onRoad.push(w); continue;
      }
      if (w.mode === 'post' || w.mode === 'back') { if (w.post) { this.#post(w, dt); continue; } if (w.lv) { w.over = true; continue; } this.#home(w); }
      if (w.mode === 'down') { w.wait -= dt; const up = w.wait < 0.7; w.tilt += ((up ? 0 : -1.45) - w.tilt) * damp(up ? 5 : 9, dt); w.x += w.vx * dt; w.z += w.vz * dt; w.vx *= 1 - damp(4, dt); w.vz *= 1 - damp(4, dt); this.#solid(w); this.#keep(w); if (w.wait < 0) { w.tilt = 0; this.#home(w); } continue; }
      if (!w.cop || w.mode !== 'cop') this.#watch(w, threats, dt); if (w.rag) continue;
      if (this.#moods(w, dt)) { this.#keep(w); this.#body(w, dt); const h = this.world.footAt(w.x, w.z); w.y += (h - w.y) * damp(14, dt); if (this.world.onRoad(w.x, w.z)) this.onRoad.push(w); continue; }
      if (w.mode === 'dodge') { w.wait -= dt; w.x += Math.sin(w.yaw) * 3.4 * dt; w.z += Math.cos(w.yaw) * 3.4 * dt; this.#solid(w); if (w.wait < 0) this.#home(w); }
      else if (w.mode === 'stand') { w.wait -= dt; if (w.wait < 0) { w.mode = 'walk'; w.clip = 'walk'; } }
      else if (w.mode === 'kerb') { // waiting to cross
        w.wait -= dt; const go = this.signals.walk(w.x, w.z); const clear = !threats.some((v) => { const s = Math.hypot(v.vx, v.vz); if (s < 1.5) return false; const mx = (w.x + w.to[0]) / 2 - v.x, mz = (w.z + w.to[1]) / 2 - v.z, f = (mx * v.vx + mz * v.vz) / s; return f > -3 && f < s * 3.2 && Math.abs(mx * v.vz - mz * v.vx) / s < 5; });
        if ((clear && go !== false) || w.wait < -25) { w.mode = 'cross'; w.clip = 'walk'; }
      } else this.#stride(w, dt);
      this.#keep(w); this.#body(w, dt);
      const h = this.world.footAt(w.x, w.z); w.y += (h - w.y) * damp(14, dt); if (this.world.onRoad(w.x, w.z)) this.onRoad.push(w);
    }
  }

  // Someone who belongs to a place: guests, dancers, staff. After trouble they go back to where they were
  #post(w, dt) {
    const p = w.post, f = this.foot; if (w.mode === 'post') { w.fixed = true; w.y = p.y; if (f?.active && w.clip === 'idle' && !f.rag && GONE(w, f.x, f.z) < 3) w.yaw += wrap(FACE(w, f.x, f.z) - w.yaw) * damp(3, dt); else w.yaw += wrap(p.yaw - w.yaw) * damp(4, dt); return; }
    const d = Math.hypot(p.x - w.x, p.z - w.z); if (d < 0.5) { w.x = w.sx = p.x; w.z = w.sz = p.z; w.mode = 'post'; w.clip = p.clip; w.up = p.up; return; }
    const ox = w.x, oz = w.z, v = w.pace; w.fixed = false; w.up = 0; w.late = (w.late || 0) + dt; if (w.late > 6) { [w.x, w.z] = this.world.collision.walk(ox, oz, ox + (p.x - ox) / d * v * dt, oz + (p.z - oz) / d * v * dt, 0.2, 1.5); w.sx = w.x; w.sz = w.z; w.yaw += wrap(Math.atan2(p.x - ox, p.z - oz) - w.yaw) * damp(6, dt); w.clip = 'walk'; w.y += (this.world.footAt(w.x, w.z) - w.y) * damp(14, dt); return; } // squeezes past the chairs
    w.bend = (w.bend || 0) * (1 - damp(0.6, dt)); w.yaw += wrap(Math.atan2(p.x - w.x, p.z - w.z) + w.bend - w.yaw) * damp(6, dt); w.clip = 'walk'; w.x += Math.sin(w.yaw) * v * dt; w.z += Math.cos(w.yaw) * v * dt; this.#solid(w); this.#keep(w); if (Math.hypot(w.x - ox, w.z - oz) < v * dt * 0.4) w.bend = w.bend > 0 ? -1.3 : 1.3; const h = this.world.footAt(w.x, w.z); w.y += (h - w.y) * damp(14, dt);
  }

  #stride(w, dt) {
    let tx, tz; const pace = w.pace * (w.mode === 'cross' ? 1.15 : 1);
    if (w.mode === 'cross') { [tx, tz] = w.to; if (Math.hypot(tx - w.x, tz - w.z) < 0.8) { w.path = w.next[0]; w.dir = w.next[1] ? -1 : 1; w.s = w.next[1] ? w.path.L : 0; w.mode = 'walk'; } }
    else {
      w.s += pace * w.dir * dt; if (w.s < 0 || w.s > w.path.L) { this.#choose(w); return; }
      const [ax, az] = along(w.path, Math.min(w.path.L, Math.max(0, w.s + w.dir * 1.6))), h = heading(w); tx = ax + Math.cos(h) * w.off * w.dir; tz = az - Math.sin(h) * w.off * w.dir;
    }
    const want = Math.atan2(tx - w.x, tz - w.z); w.yaw += wrap(want - w.yaw) * damp(6, dt); const ox = w.x, oz = w.z, d = Math.hypot(tx - w.x, tz - w.z), v = pace * Math.min(1.4, Math.max(0.2, d / 1.6));
    w.x += Math.sin(w.yaw) * v * dt; w.z += Math.cos(w.yaw) * v * dt; this.#solid(w);
    const moved = Math.hypot(w.x - ox, w.z - oz); w.stuck = moved < v * dt * 0.35 ? (w.stuck || 0) + dt : 0; if (w.stuck > 2.5) { w.stuck = 0; w.dir *= -1; w.off *= -0.7; if (w.mode === 'cross') { w.mode = 'walk'; } this.#home(w); }
  }
  #solid(w) { this.world.collision.circle(w.x, w.z, w.animal ? 0.3 : 0.24, (nx, nz, d) => { w.x += nx * d - nz * d * 0.7; w.z += nz * d + nx * d * 0.7; }, 0.4); }
  // The last word on where somebody may stand: never on the far side of a wall
  #keep(w) { if (w.x === w.sx && w.z === w.sz) return; [w.x, w.z] = this.world.collision.walk(w.sx, w.sz, w.x, w.z, w.animal ? 0.3 : 0.25); w.sx = w.x; w.sz = w.z; }
  solid(w) { this.#solid(w); }
  block(w, vehicles) { for (const b of vehicles) { if (Math.hypot(b.x - w.x, b.z - w.z) > 5) continue; const s = Math.sin(b.yaw), c = Math.cos(b.yaw); for (const o of b.spec.offs) { const dx = w.x - b.x - s * o, dz = w.z - b.z - c * o, d = Math.hypot(dx, dz) || 1e-4, r = b.spec.hw + 0.27; if (d < r) { w.x += dx / d * (r - d); w.z += dz / d * (r - d); } } } }
  #choose(w) {
    const end = w.s <= 0 ? 0 : 1, [x, z] = end ? w.path.p.at(-1) : w.path.p[0], ci = Math.floor(x / 20), cj = Math.floor(z / 20), near = [];
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [k, e, q] of this.cells.get((ci + i) * 5003 + cj + j) || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (this.paths[k] !== w.path && d < 17 && this.world.collision.clearFraction(w.x, w.z, q[0], q[1], 0.4) === 1) near.push([k, e, q, d]); }
    w.s = Math.min(w.path.L, Math.max(0, w.s)); if (!near.length || R() < 0.12) { w.dir *= -1; return; }
    near.sort((a, b) => a[3] - b[3]); const [k, e, q, d] = near[Math.min(near.length - 1, Math.floor(R() * R() * near.length))]; w.next = [this.paths[k], e]; w.to = q;
    let road = false; for (let t = 0.2; t < 1; t += 0.2) if (this.world.onRoad(x + (q[0] - x) * t, z + (q[1] - z) * t)) road = true; if (d > 1 && road) { w.mode = 'kerb'; w.clip = 'idle'; w.wait = 0; w.yaw = Math.atan2(q[0] - w.x, q[1] - w.z); } else w.mode = 'cross';
  }
  #home(w) { // carry on from the closest point of the path
    if (w.post) { w.guard = 0; w.combo = null; w.mode = 'back'; w.bend = 0; w.late = 0; return; }
    let best = 1e9; const see = (x, z) => (this.world.collision.clearFraction(w.x, w.z, x, z, 0.4) < 1 ? 40 : 0), scan = (path) => { for (let s = 0; s <= path.L; s += 1.5) { const [x, z] = along(path, s), d = Math.hypot(x - w.x, z - w.z); if (d < best) { const e = d + see(x, z); if (e < best) { best = e; w.s = s; w.path = path; } } } };
    scan(w.path); if (best > 12) for (const p of this.paths) if (Math.abs(p.p[0][0] - w.x) + Math.abs(p.p[0][1] - w.z) < 70) scan(p); w.guard = 0; w.combo = null; w.mode = 'walk'; w.clip = 'walk'; }
  // Jump clear of a vehicle bearing down; get knocked over if too late
  #watch(w, threats) {
    if (w.mode === 'dodge') w.near = true;
    for (const v of threats) {
      const dx = w.x - v.x, dz = w.z - v.z; if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue; const s = Math.hypot(v.vx, v.vz); if (s < 1.2) continue;
      const fx = v.vx / s, fz = v.vz / s, f = dx * fx + dz * fz, l = dx * fz - dz * fx, wide = v.spec.hw + 0.3;
      if (f > -v.spec.hl && f < v.spec.hl + 0.25 && Math.abs(l) < wide) { if (s > 2.2) { const q = Math.sign(l) || 1; if (!w.animal) { this.hurl(w, [v.vx * 0.75 + fz * q * 1.4, 0.8 + s * 0.13, v.vz * 0.75 - fx * q * 1.4], 1.6, 3 + s * 0.25); w.hp -= s * 6; this.onKnock?.(w, v, s); return; } w.mode = 'down'; w.clip = 'idle'; w.wait = 2.6 + R(); w.tilt = 0; const k = Math.min(5, s * 0.6); w.vx = fx * k * 0.6 + fz * q * k; w.vz = fz * k * 0.6 - fx * q * k; w.yaw = Math.atan2(fx, fz); this.onKnock?.(w, v, s); } else { const q = Math.sign(l) || 1; w.x += fz * q * 0.05; w.z -= fx * q * 0.05; } return; }
      if (w.mode !== 'dodge' && f > 0 && f < s * 1.05 + v.spec.hl && Math.abs(l) < wide + 0.25 && (v.player || w.mode !== 'cross')) { const q = Math.sign(l) || (R() < 0.5 ? 1 : -1); w.mode = 'dodge'; w.clip = this.crowd.models[w.who].clips.run ? 'run' : 'walk'; w.wait = 0.75; w.yaw = Math.atan2(fz * q, -fx * q); return; }
    }
  }

  // Off the feet: from here the body moves by physics alone
  hurl(w, v, spin, wait) {
    if (w.rag) { w.rag.push(...v); return; } if (w.sx !== undefined) this.#keep(w); const now = w.body?.last; w.body?.end(); w.body = null; w.combo = null; w.guard = 0;
    w.rag = Ragdoll.start(this.crowd, this.world, w.who, w.clip, w.t, w.x, w.y, w.z, w.yaw, v, spin, now); w.wait = wait; w.act = null; w.kx = w.kz = 0;
    if (!w.rag) { w.mode = 'down'; w.clip = 'idle'; w.tilt = 0; w.vx = v[0]; w.vz = v[2]; }
  }
  // A blow lands. (dx, dz): which way it pushes. Returns 'block' if the guard took it
  hurt(w, dmg, dx, dz, push, move, by) {
    if (w.rag || w.animal) return; const m = MOVES[move] || MOVES.punchR, block = guarded(w, dx, dz) && move !== 'lowkick'; w.caller = false; if (w.cop) w.angry = 9;
    if (block) { w.st = (w.st ?? 100) - dmg * 2.2; dmg *= 0.2; push *= 0.5; if (w.st <= 0) { w.st = 25; w.guard = 0; w.stun = 0.9; } } else if (w.stun > 0) dmg *= 1.35;
    w.hp -= dmg; w.poise = (w.poise || 0) + (block ? 0 : dmg * (m.high > 1.3 ? 1.35 : 1)); const out = w.hp <= 0, fall = out || (!block && (w.poise > 46 || (m.heavy && w.poise > 30)));
    if (w.act && !block && (dmg > 8 || R() < 0.6)) { w.act = null; w.combo = null; } // knocked out of whatever it was
    if (!w.body && !fall) { w.body = Body.start(this.crowd, w.who, w.clip, w.t); w.reel = 0.7; }
    const s = Math.sin(w.yaw), c = Math.cos(w.yaw); w.body?.jolt(dx * s + dz * c, dx * c - dz * s, (block ? 0.25 : 1) * Math.min(1.5, dmg / 11), m.high);
    if (fall) { w.poise = 0; w.beaten ||= out; this.hurl(w, [dx * push * 1.1, 0.35 + (m.heavy ? 0.45 : 0), dz * push * 1.1], m.high > 1.3 ? 2.2 : m.high < 0.8 ? -0.6 : 1, out ? 12 + R() * 8 : 1.6 + R()); }
    else { w.kx = dx * push; w.kz = dz * push; if (!block && m.heavy) w.stun = 0.7; }
    w.victim = true; w.fixed = false; if (!w.cop && w.mode !== 'fight' && w.mode !== 'flee' && w.mode !== 'yield') this.#react(w, by);
    else if (!w.cop && !w.tough && w.hp < 30 && R() < 0.3) this.#flee(w, 10); return block ? 'block' : fall ? 'fall' : 'hit';
  }
  #react(w, by) { if (w.brave && w.hp > 0) this.#fight(w); else this.#flee(w, 8 + R() * 5); if (w.pal && !w.pal.rag && this.list.includes(w.pal) && w.pal.mode !== 'fight') { if (w.pal.brave) this.#fight(w.pal); else this.#flee(w.pal, 7); } }
  provoke(w) { w.fixed = false; w.up = 0; this.#fight(w); w.temper = 60; }
  scatter(w, s) { w.fixed = false; w.up = 0; this.#flee(w, s); }
  #fight(w) { w.mode = 'fight'; w.temper = 26; w.cool = 0.35 + R() * 0.6; }
  #flee(w, s) { w.mode = 'flee'; w.wait = s; w.bend = 0; }
  #after(w) { if (w.cop) { w.mode = 'cop'; return; } if (w.beaten) { w.brave = false; w.pace = w.natural * 0.62; this.#home(w); return; } if (w.angry !== false && w.brave && w.hp > 40 && this.foot?.active && GONE(w, this.foot.x, this.foot.z) < 9) this.#fight(w); else if (this.foot?.active && GONE(w, this.foot.x, this.foot.z) < 14) this.#flee(w, 9); else this.#home(w); }

  // Trouble at (x, z): some run, some stare, and somebody rings the police
  alarm(x, z, wide = 26) {
    let caller = this.list.some((w) => w.caller), seen = 0;
    const near = this.list.filter((w) => !w.animal && !w.cop && !w.actor && !w.rag && w.mode !== 'fight' && w.mode !== 'flee').map((w) => [w, GONE(w, x, z)]).filter(([, d]) => d < wide).sort((a, b) => a[1] - b[1]);
    for (const [w, d] of near) {
      seen++; if (!caller && d > 4 && this.world.collision.clearFraction(w.x, w.z, x, z, 1.5) > 0.97) { caller = true; w.caller = true; w.mode = 'call'; w.wait = 5.5; w.clip = 'phone'; w.yaw = FACE(w, x, z); continue; }
      if (w.mode === 'call' || w.mode === 'cross') continue; if (d < 11 && R() < 0.5) this.#flee(w, 5 + R() * 4); else if (d < 17 && w.mode !== 'stare') { w.mode = 'stare'; w.wait = 6 + R() * 8; w.clip = 'idle'; w.at = [x, z]; }
    }
    return caller || seen > 0;
  }
  // Moods other than walking about. Returns true when it has moved the person itself.
  #moods(w, dt) {
    const f = this.foot;
    if (w.mode === 'stare') { w.wait -= dt; if (f?.active) w.at = [f.x, f.z]; w.yaw += wrap(FACE(w, ...w.at) - w.yaw) * damp(5, dt); if (w.wait < 0) this.#home(w); return true; }
    if (w.mode === 'call') { w.wait -= dt; w.clip = 'phone'; if (w.wait < 0) { w.caller = false; this.onReport?.(w); w.mode = 'stare'; w.at = [f?.x ?? w.x, f?.z ?? w.z]; w.wait = 5; w.clip = 'idle'; } return true; }
    if (w.mode === 'flee') {
      w.wait -= dt; const out = this.rooms && w.post?.v && this.rooms.venues.within(w.x, w.z) ? this.rooms.way(w, ...w.post.v.toWorld(w.post.v.door ?? 0.6, 6), 0) : null, away = out ? Math.atan2(out[0] - w.x, out[1] - w.z) : f?.active ? FACE(w, f.x, f.z) + Math.PI : w.yaw; const ox = w.x, oz = w.z, can = this.crowd.models[w.who].clips.run.speed, v = Math.max(3.1, can * 0.8); w.yaw += wrap(away + w.bend - w.yaw) * damp(7, dt); w.clip = 'run'; w.t += dt * (v / can - 1);
      w.x += Math.sin(w.yaw) * v * dt; w.z += Math.cos(w.yaw) * v * dt; this.#solid(w); if (Math.hypot(w.x - ox, w.z - oz) < v * dt * 0.4) w.bend = w.bend ? -w.bend * 1.25 : (R() < 0.5 ? 1.1 : -1.1); else w.bend *= 1 - damp(0.25, dt);
      if (w.wait < 0) { if (w.victim) { w.victim = false; w.mode = 'call'; w.wait = 4; w.caller = true; } else this.#home(w); } return true;
    }
    if (w.mode === 'yield') { w.wait -= dt; w.clip = 'hands'; if (f) w.yaw += wrap(FACE(w, f.x, f.z) - w.yaw) * damp(7, dt); w.x -= Math.sin(w.yaw) * 0.7 * dt; w.z -= Math.cos(w.yaw) * 0.7 * dt; this.#solid(w); if (w.wait < 0) this.#flee(w, 9); return true; }
    if (w.mode === 'fight') return this.#brawl(w, dt, f);
    if (w.mode === 'cop') return this.onCop?.(w, dt) ?? true;
    return false;
  }
  // A street fight. Each picks a moment, keeps a distance, covers up, tires, and may give in
  #brawl(w, dt, f) {
    w.temper -= dt; const d = f ? GONE(w, f.x, f.z) : 99; if (!f?.active || d > 20 || w.temper < 0) { w.act = null; w.guard = 0; this.#home(w); return true; }
    if (!w.tough && w.hp < 26 && !w.act) { w.mode = 'yield'; w.wait = 2.6; w.guard = 0; return true; }
    this.square(w, dt, f, w.power ?? 9); return true;
  }
  square(w, dt, f, power) {
    const d = GONE(w, f.x, f.z), clips = this.crowd.models[w.who].clips, skill = w.skill ?? (w.cop ? 0.75 : w.tough ? 0.6 : 0.35); w.yaw += wrap(FACE(w, f.x, f.z) - w.yaw) * damp(w.act ? 5 : 9, dt); w.cool -= dt; w.guard = Math.max(0, (w.guard || 0) - dt);
    let vf = 0, vl = 0; w.clip = w.guard > 0 ? 'block' : 'guard';
    if (w.stun > 0) { w.stun -= dt; w.act = null; w.guard = 0; w.clip = 'dizzy'; vf = -0.35; vl = Math.sin(w.t * 5) * 0.4; }
    else if (w.act) {
      const m = MOVES[w.act.name]; if (m) { vf = w.act.t < m.hit && d > 1 ? Math.min(3.2, (d - 0.95) * 7) : 0; if (!w.act.done && w.act.t > m.hit) { w.act.done = true; const n = w.act.name; if (!f.rag && this.world.collision.clearFraction(w.x, w.z, f.x, f.z, 0.5) === 1) strike(w, f, n, power, (dmg, dx, dz, push) => f.hurt(dmg, dx, dz, push, w, n)); } }
    } else {
      const foes = this.list.some((o) => o !== w && o.act && MOVES[o.act.name] && (o.mode === 'fight' || o.cop)), tired = (w.st ?? 100) < 28;
      if ((w.think = (w.think || 0) - dt) < 0) {
        w.think = 0.22 + R() * 0.4; if (R() < 0.35) w.side = R() < 0.5 ? 1 : -1; w.gap = f.rag ? 2.1 : tired ? 2.3 : foes ? 1.9 : R() < 0.55 ? 1.12 : 1.6;
        if (f.act && !f.act.done && d < 1.9 && R() < skill) w.guard = 0.35 + R() * 0.35; // sees it coming
      }
      const want = w.gap || 1.5, far = d > 4; vf = far ? Math.min(4.6, Math.max(2.9, clips.run.speed)) : d > want + 0.1 ? Math.min(1.9, (d - want) * 3) : d < want - 0.15 ? -1.05 : 0; vl = d < 3.5 ? (w.side || 1) * (w.guard > 0 ? 0.25 : 0.55) : 0; if (far) w.clip = 'run';
      if (w.combo?.length && d < 1.6 && !f.rag) startMove(w, w.combo.shift());
      else if (d < 1.55 && !f.rag && w.cool < 0 && !foes && !tired && !(w.guard > 0)) { const c = pick(R() < skill ? COMBOS : JABS); startMove(w, c[0]); w.combo = c.slice(1); w.cool = 0.9 + R() * 1.3 + (1 - skill) * 0.6; }
    }
    if (w.clip === 'run') w.t += dt * (vf / clips.run.speed - 1); w.vf = vf; w.vl = vl;
    w.x += (Math.sin(w.yaw) * vf + Math.cos(w.yaw) * vl) * dt; w.z += (Math.cos(w.yaw) * vf - Math.sin(w.yaw) * vl) * dt; this.#solid(w); return d;
  }
  // Live pose for anyone in a fight nearby; everybody else uses the ready-made ones
  #body(w, dt) {
    const f = this.foot; w.reel = Math.max(0, (w.reel || 0) - dt); const on = !w.rag && !w.animal && f && (w.mode === 'fight' || (w.cop && w.angry > 0) || w.reel > 0) && GONE(w, f.x, f.z) < 22;
    if (on && !w.body) w.body = Body.start(this.crowd, w.who, w.clip, w.t); if (!on) { if (w.body) { w.body.end(); w.body = null; } return; }
    w.body?.update(dt, w, w.vf || 0, w.vl || 0, f.active && !f.rag ? f : null); w.vf = w.vl = 0;
  }

  // Everyone on foot, then riders sitting on the vehicles near the camera
  render(eye, vehicles, one) {
    const c = this.crowd, far = this.range + 10;
    for (const w of this.list) if (Math.hypot(w.x - eye.x, w.z - eye.z) < far) {
      if (w.rag) { w.rag.draw(1, w.tint); continue; } if (w.body) { c.draw(w.who, w.body.slot, 0, w.x, w.y, w.z, w.yaw, 0, w.size, w.tint, w); continue; }
      const act = w.act; c.draw(w.who, act ? act.name : w.clip, act ? act.t : w.t * (w.clip === 'run' && w.mode === 'dodge' ? 0.75 : 1), w.x, w.y + (w.mode === 'down' ? 0.12 * Math.min(1, -w.tilt) : w.mode === 'post' ? w.up : 0), w.z, w.yaw, w.mode === 'post' && w.clip === 'lie' ? -1.32 : w.tilt || 0, w.size, w.tint, w);
    }
    for (const v of vehicles) {
      if (v.fall || !(v.spec.two || v.kind === 'auto') || Math.hypot(v.x - eye.x, v.z - eye.z) > far) continue;
      const x = v.rx ?? v.x, z = v.rz ?? v.z, yaw = v.ryaw ?? v.yaw, id = v.rider ??= [pick(CAST.men), R() < 0.33 ? pick(CAST.women) : 0, pick(TINTS)], s = Math.sin(yaw), k = Math.cos(yaw), put = (who, clip, right, up, fwd, tint) => c.draw(who, clip, 0, x - k * right + s * fwd, up, z + s * right + k * fwd, yaw, 0, 0.97, tint);
      if (v.mode === 'hunt') continue;
      if (v.kind === 'auto') { put(id[0], 'drive', 0, 0.2, 0.3, KHAKI); if (id[1]) put(id[1], 'sit', 0.26, 0.24, -0.5, id[2]); } else { put(id[0], 'ride', 0, v.kind === 'moto' ? 0.24 : 0.2, v.kind === 'moto' ? -0.18 : -0.24, id[2]); if (id[1]) put(id[1], 'pillion', 0, 0.28, v.kind === 'moto' ? -0.5 : -0.56, WHITE); }
    }
  }
}
const KHAKI = new THREE.Color('#d8c08a'), WHITE = new THREE.Color('#ffffff'), cell = (x, z) => Math.floor(x / 20) * 5003 + Math.floor(z / 20);
function along(w, s) { let i = 1; while (i < w.cum.length - 1 && w.cum[i] < s) i++; const t = Math.min(1, Math.max(0, (s - w.cum[i - 1]) / (w.cum[i] - w.cum[i - 1] || 1))), a = w.p[i - 1], b = w.p[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
function heading(w) { const a = along(w.path, Math.max(0, w.s - 0.5)), b = along(w.path, Math.min(w.path.L, w.s + 0.5)); return Math.atan2(b[0] - a[0], b[1] - a[1]) + (w.dir < 0 ? Math.PI : 0); }

