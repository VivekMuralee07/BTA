import * as THREE from 'three';
import { CAST } from './world/people.js';

// People on the footpaths, street dogs and cows, and anyone riding a vehicle.
// A walker follows a footpath line, steps round things in the way, and at the
// end crosses to another footpath nearby or turns back.
const R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k, dt) => 1 - Math.exp(-k * dt), pick = (a) => a[Math.floor(R() * a.length)];
const TINTS = ['#ffffff', '#ffffff', '#f2dccb', '#cfe0f2', '#f3ddb0', '#d9efd6', '#e7d3ee', '#f0c4bd'].map((c) => new THREE.Color(c));

export class Walkers {
  constructor(world, crowd, signals) {
    Object.assign(this, { world, crowd, signals, list: [], target: 46, range: 120, tick: 0, onRoad: [] });
    this.paths = world.walks.map(([n, ...f]) => { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i] / 100, f[i + 1] / 100]); let L = 0; const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, cum, L, busy: n }; });
    this.cells = new Map(); this.paths.forEach((w, i) => { for (const e of [0, 1]) { const q = e ? w.p.at(-1) : w.p[0], k = cell(...q); if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push([i, e, q]); } });
    this.total = 0; this.weights = this.paths.map((w) => (this.total += w.L * w.busy));
  }

  #spawn(eye, first) {
    let x = R() * this.total, i = this.weights.findIndex((w) => w > x); const w = this.paths[Math.max(0, i)], s = R() * w.L, [px, pz] = along(w, s), dx = px - eye.x, dz = pz - eye.z, d = Math.hypot(dx, dz);
    if (d > this.range || (!first && d < 45) || (!first && d < this.range * 0.75 && (dx * Math.sin(eye.yaw) + dz * Math.cos(eye.yaw)) / d > 0.35)) return;
    const roll = R(), cow = roll > 0.985 && w.busy === 1, dog = !cow && roll > 0.93, who = cow ? CAST.cow : dog ? CAST.dog : R() < 0.58 ? pick(CAST.men) : pick(CAST.women);
    const clips = this.crowd.models[who].clips, base = { who, path: w, s, dir: R() < 0.5 ? 1 : -1, x: px, z: pz, y: 0.13, off: (R() - 0.5) * (w.busy > 1 ? 1.5 : 0.5), t: R() * 9, size: cow ? 1 : dog ? 0.8 : 0.93 + R() * 0.1, tint: TINTS[Math.floor(R() * (cow || dog ? 2 : 8))], mode: 'walk', clip: 'walk', wait: 0, animal: cow || dog, natural: clips.walk.speed };
    base.pace = base.natural * (0.82 + R() * 0.36); base.yaw = heading(base); const still = !first && R() < 0.05 ? 0 : R(); if (still < (cow ? 0.8 : dog ? 0.45 : 0.16)) { base.mode = 'stand'; base.clip = !base.animal && R() < 0.5 ? 'phone' : 'idle'; base.wait = 20 + R() * 60; base.yaw = R() * 6.28; for (let i = 0; i < 3; i++) this.#solid(base); }
    this.list.push(base);
    if (!base.animal && base.mode === 'walk' && R() < 0.28) { const who2 = R() < 0.5 ? pick(CAST.men) : pick(CAST.women); if (who2 !== who) this.list.push({ ...base, who: who2, off: base.off + 0.62, t: R() * 9, natural: this.crowd.models[who2].clips.walk.speed, tint: pick(TINTS) }); } // friends side by side
  }
  populate(eye) { for (let i = 0; i < 6000 && this.list.length < this.target; i++) this.#spawn(eye, true); }

  // Someone thrown off a two-wheeler: they get up and walk away
  spill(who, b, tint = TINTS[0]) {
    let path = null, bd = 1e9; for (const p of this.paths) { const d = Math.min(Math.hypot(p.p[0][0] - b.x, p.p[0][1] - b.z), Math.hypot(p.p.at(-1)[0] - b.x, p.p.at(-1)[1] - b.z)); if (d < bd) { bd = d; path = p; } }
    this.list.push({ who, path, s: 0, dir: 1, x: b.x + Math.cos(b.yaw) * b.fall, z: b.z - Math.sin(b.yaw) * b.fall, y: 0.1, off: 0, t: 0, size: 0.97, tint, mode: 'down', clip: 'idle', wait: 3, tilt: -0.6, vx: b.vx * 0.5 + Math.cos(b.yaw) * b.fall * 1.5, vz: b.vz * 0.5 - Math.sin(b.yaw) * b.fall * 1.5, yaw: b.yaw, natural: 1.41, pace: 1.3 });
  }

  step(dt, eye, threats) {
    this.tick++; this.onRoad.length = 0;
    if (this.tick % 20 === 0) { this.list = this.list.filter((w) => Math.hypot(w.x - eye.x, w.z - eye.z) < this.range + 15); for (let i = 0; i < 10 && this.list.length < this.target; i++) this.#spawn(eye, false); }
    for (const w of this.list) {
      w.t += dt * (w.mode === 'walk' || w.mode === 'cross' ? w.pace / w.natural : 1);
      if (w.mode === 'down') { w.wait -= dt; const up = w.wait < 0.7; w.tilt += ((up ? 0 : -1.45) - w.tilt) * damp(up ? 5 : 9, dt); w.x += w.vx * dt; w.z += w.vz * dt; w.vx *= 1 - damp(4, dt); w.vz *= 1 - damp(4, dt); this.#solid(w); if (w.wait < 0) { w.tilt = 0; this.#home(w); } continue; }
      this.#watch(w, threats, dt);
      if (w.mode === 'dodge') { w.wait -= dt; w.x += Math.sin(w.yaw) * 3.4 * dt; w.z += Math.cos(w.yaw) * 3.4 * dt; this.#solid(w); if (w.wait < 0) this.#home(w); }
      else if (w.mode === 'stand') { w.wait -= dt; if (w.wait < 0) { w.mode = 'walk'; w.clip = 'walk'; } }
      else if (w.mode === 'kerb') { // waiting to cross
        w.wait -= dt; const go = this.signals.walk(w.x, w.z); const clear = !threats.some((v) => { const s = Math.hypot(v.vx, v.vz); if (s < 1.5) return false; const mx = (w.x + w.to[0]) / 2 - v.x, mz = (w.z + w.to[1]) / 2 - v.z, f = (mx * v.vx + mz * v.vz) / s; return f > -3 && f < s * 3.2 && Math.abs(mx * v.vz - mz * v.vx) / s < 5; });
        if ((clear && go !== false) || w.wait < -25) { w.mode = 'cross'; w.clip = 'walk'; }
      } else this.#stride(w, dt);
      const h = this.world.heightAt(w.x, w.z); w.y += (h - w.y) * damp(14, dt); if (h < 0.1) this.onRoad.push(w);
    }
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
  #solid(w) { this.world.collision.circle(w.x, w.z, w.animal ? 0.3 : 0.24, (nx, nz, d) => { w.x += nx * d - nz * d * 0.7; w.z += nz * d + nx * d * 0.7; }); }
  #choose(w) {
    const end = w.s <= 0 ? 0 : 1, [x, z] = end ? w.path.p.at(-1) : w.path.p[0], ci = Math.floor(x / 20), cj = Math.floor(z / 20), near = [];
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [k, e, q] of this.cells.get((ci + i) * 5003 + cj + j) || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (this.paths[k] !== w.path && d < 17) near.push([k, e, q, d]); }
    w.s = Math.min(w.path.L, Math.max(0, w.s)); if (!near.length || R() < 0.12) { w.dir *= -1; return; }
    near.sort((a, b) => a[3] - b[3]); const [k, e, q, d] = near[Math.min(near.length - 1, Math.floor(R() * R() * near.length))]; w.next = [this.paths[k], e]; w.to = q;
    let road = false; for (let t = 0.2; t < 1; t += 0.2) if (this.world.heightAt(x + (q[0] - x) * t, z + (q[1] - z) * t) < 0.1) road = true; if (d > 1 && road) { w.mode = 'kerb'; w.clip = 'idle'; w.wait = 0; w.yaw = Math.atan2(q[0] - w.x, q[1] - w.z); } else w.mode = 'cross';
  }
  #home(w) { // carry on from the closest point of the path
    let best = 1e9; for (let s = 0; s <= w.path.L; s += 1) { const [x, z] = along(w.path, s), d = Math.hypot(x - w.x, z - w.z); if (d < best) { best = d; w.s = s; } } w.mode = 'walk'; w.clip = 'walk'; }
  // Jump clear of a vehicle bearing down; get knocked over if too late
  #watch(w, threats) {
    if (w.mode === 'dodge') w.near = true;
    for (const v of threats) {
      const dx = w.x - v.x, dz = w.z - v.z; if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue; const s = Math.hypot(v.vx, v.vz); if (s < 1.2) continue;
      const fx = v.vx / s, fz = v.vz / s, f = dx * fx + dz * fz, l = dx * fz - dz * fx, wide = v.spec.hw + 0.3;
      if (f > -v.spec.hl && f < v.spec.hl + 0.25 && Math.abs(l) < wide) { if (s > 2.2) { w.mode = 'down'; w.clip = 'idle'; w.wait = 2.6 + R(); w.tilt = 0; const k = Math.min(5, s * 0.6), q = Math.sign(l) || 1; w.vx = fx * k * 0.6 + fz * q * k; w.vz = fz * k * 0.6 - fx * q * k; w.yaw = Math.atan2(fx, fz); this.onKnock?.(w, v, s); } else { const q = Math.sign(l) || 1; w.x += fz * q * 0.05; w.z -= fx * q * 0.05; } return; }
      if (w.mode !== 'dodge' && f > 0 && f < s * 1.05 + v.spec.hl && Math.abs(l) < wide + 0.25 && (v.player || w.mode !== 'cross')) { const q = Math.sign(l) || (R() < 0.5 ? 1 : -1); w.mode = 'dodge'; w.clip = this.crowd.models[w.who].clips.run ? 'run' : 'walk'; w.wait = 0.75; w.yaw = Math.atan2(fz * q, -fx * q); return; }
    }
  }

  // Everyone on foot, then riders sitting on the vehicles near the camera
  render(eye, vehicles, one) {
    const c = this.crowd, far = this.range + 10;
    for (const w of this.list) if (Math.hypot(w.x - eye.x, w.z - eye.z) < far) c.draw(w.who, w.clip, w.t * (w.clip === 'run' ? 0.75 : 1), w.x, w.y + (w.mode === 'down' ? 0.12 * Math.min(1, -w.tilt) : 0), w.z, w.yaw, w.tilt || 0, w.size, w.tint);
    for (const v of vehicles) {
      if (v.fall || !(v.spec.two || v.kind === 'auto') || Math.hypot(v.x - eye.x, v.z - eye.z) > far) continue;
      const x = v.rx ?? v.x, z = v.rz ?? v.z, yaw = v.ryaw ?? v.yaw, id = v.rider ??= [pick(CAST.men), R() < 0.33 ? pick(CAST.women) : 0, pick(TINTS)], s = Math.sin(yaw), k = Math.cos(yaw), put = (who, clip, right, up, fwd, tint) => c.draw(who, clip, 0, x - k * right + s * fwd, up, z + s * right + k * fwd, yaw, 0, 0.97, tint);
      if (v.kind === 'auto') { put(id[0], 'drive', 0, 0.2, 0.3, KHAKI); if (id[1]) put(id[1], 'sit', 0.26, 0.24, -0.5, id[2]); } else { put(id[0], 'ride', 0, v.kind === 'moto' ? 0.24 : 0.2, v.kind === 'moto' ? -0.18 : -0.24, id[2]); if (id[1]) put(id[1], 'pillion', 0, 0.28, v.kind === 'moto' ? -0.5 : -0.56, WHITE); }
    }
  }
}
const KHAKI = new THREE.Color('#d8c08a'), WHITE = new THREE.Color('#ffffff'), cell = (x, z) => Math.floor(x / 20) * 5003 + Math.floor(z / 20);
function along(w, s) { let i = 1; while (i < w.cum.length - 1 && w.cum[i] < s) i++; const t = Math.min(1, Math.max(0, (s - w.cum[i - 1]) / (w.cum[i] - w.cum[i - 1] || 1))), a = w.p[i - 1], b = w.p[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
function heading(w) { const a = along(w.path, Math.max(0, w.s - 0.5)), b = along(w.path, Math.min(w.path.L, w.s + 0.5)); return Math.atan2(b[0] - a[0], b[1] - a[1]) + (w.dir < 0 ? Math.PI : 0); }

// The player on foot
export class OnFoot {
  constructor(world, crowd) { Object.assign(this, { world, crowd, active: false, x: 0, z: 0, y: 0, yaw: 0, v: 0, vx: 0, vz: 0, t: 0, tilt: 0, down: 0, clip: 'idle', px: 0, pz: 0 }); }
  start(x, z, yaw) { Object.assign(this, { active: true, x, z, px: x, pz: z, yaw, v: 0, vx: 0, vz: 0, down: 0, tilt: 0, clip: 'idle', y: this.world.heightAt(x, z) }); }
  // mx, my: stick, -1 to 1. view: where the camera looks
  step(mx, my, run, view, vehicles, dt) {
    this.px = this.x; this.pz = this.z; const push = Math.min(1, Math.hypot(mx, my));
    if (this.down > 0) { this.down -= dt; const up = this.down < 0.7; this.tilt += ((up ? 0 : -1.45) - this.tilt) * damp(up ? 5 : 9, dt); this.x += this.vx * dt; this.z += this.vz * dt; this.vx *= 1 - damp(4, dt); this.vz *= 1 - damp(4, dt); this.clip = 'idle'; this.v = 0; }
    else {
      this.tilt = 0; const want = push < 0.08 ? 0 : run ? 5.6 : 0.6 + push * 1.25; this.v += (want - this.v) * damp(want > this.v ? 5 : 9, dt); if (this.v < 0.05) this.v = 0;
      if (push >= 0.08) this.yaw += wrap(view + Math.atan2(-mx, -my) - this.yaw) * damp(10, dt); // stick up walks away from the camera
      this.vx = Math.sin(this.yaw) * this.v; this.vz = Math.cos(this.yaw) * this.v; this.x += this.vx * dt; this.z += this.vz * dt;
      const c = this.crowd.models[CAST.player].clips, clip = this.v < 0.15 ? 'idle' : this.v < 2.6 ? 'walk' : 'run'; if (clip !== this.clip) { this.clip = clip; this.t = 0; } this.t += dt * (clip === 'idle' ? 1 : this.v / c[clip].speed);
    }
    this.world.collision.circle(this.x, this.z, 0.28, (nx, nz, d) => { this.x += nx * d; this.z += nz * d; });
    if (this.down <= 0) for (const b of vehicles) { // vehicles are solid; a fast one knocks you over
      if (Math.abs(b.x - this.x) > 8 || Math.abs(b.z - this.z) > 8 || b.fall) continue; const s = Math.sin(b.yaw), k = Math.cos(b.yaw);
      for (const o of b.spec.offs) { const dx = this.x - b.x - s * o, dz = this.z - b.z - k * o, d = Math.hypot(dx, dz), r = b.spec.hw + 0.28; if (d >= r || d < 1e-4) continue; const nx = dx / d, nz = dz / d, hit = (b.vx || 0) * nx + (b.vz || 0) * nz; this.x += nx * (r - d); this.z += nz * (r - d); if (hit > 2.6) { const q = dx * k - dz * s < 0 ? -1 : 1, w = Math.min(9, 4 + hit * 0.35); this.down = 2.2; this.vx = k * q * w + b.vx * 0.35; this.vz = -s * q * w + b.vz * 0.35; this.onHit?.(hit); return; } /* thrown to the side, clear of the wheels */ }
    }
    this.y += (this.world.heightAt(this.x, this.z) - this.y) * damp(14, dt);
  }
  render(a) { this.rx = this.px + (this.x - this.px) * a; this.rz = this.pz + (this.z - this.pz) * a; this.crowd.draw(CAST.player, this.clip, this.t, this.rx, this.y + (this.down > 0 ? 0.12 * -this.tilt : 0), this.rz, this.yaw, this.tilt); }
}
