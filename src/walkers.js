import * as THREE from 'three';
import { CAST } from './world/people.js';
import { Ragdoll } from './ragdoll.js';
import { strike, startMove } from './fight.js';

// People on the footpaths, street dogs and cows, and anyone riding a vehicle.
// A walker follows a footpath line, steps round things in the way, and at the
// end crosses to another footpath nearby or turns back.
const R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k, dt) => 1 - Math.exp(-k * dt), pick = (a) => a[Math.floor(R() * a.length)];
const TINTS = ['#ffffff', '#ffffff', '#f2dccb', '#cfe0f2', '#f3ddb0', '#d9efd6', '#e7d3ee', '#f0c4bd'].map((c) => new THREE.Color(c));

const FACE = (w, x, z) => Math.atan2(x - w.x, z - w.z), GONE = (w, x, z) => Math.hypot(x - w.x, z - w.z);

export class Walkers {
  constructor(world, crowd, signals) {
    Object.assign(this, { world, crowd, signals, list: [], target: 46, range: 120, tick: 0, onRoad: [], foot: null, inCar: true, solids: [] });
    this.paths = world.walks.map(([n, ...f]) => { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i] / 100, f[i + 1] / 100]); let L = 0; const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, cum, L, busy: n }; });
    this.cells = new Map(); this.paths.forEach((w, i) => { for (const e of [0, 1]) { const q = e ? w.p.at(-1) : w.p[0], k = cell(...q); if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push([i, e, q]); } });
    this.total = 0; this.weights = this.paths.map((w) => (this.total += w.L * w.busy));
  }

  #spawn(eye, first) {
    let x = R() * this.total, i = this.weights.findIndex((w) => w > x); const w = this.paths[Math.max(0, i)], s = R() * w.L, [px, pz] = along(w, s), dx = px - eye.x, dz = pz - eye.z, d = Math.hypot(dx, dz);
    if (d > this.range || (!first && d < 45) || (!first && d < this.range * 0.75 && (dx * Math.sin(eye.yaw) + dz * Math.cos(eye.yaw)) / d > 0.35)) return;
    const roll = R(), cow = roll > 0.985 && w.busy === 1, dog = !cow && roll > 0.93, who = cow ? CAST.cow : dog ? CAST.dog : R() < 0.58 ? pick(CAST.men) : pick(CAST.women);
    const clips = this.crowd.models[who].clips, base = { who, path: w, s, dir: R() < 0.5 ? 1 : -1, x: px, z: pz, y: 0.13, off: (R() - 0.5) * (w.busy > 1 ? 1.5 : 0.5), t: R() * 9, size: cow ? 1 : dog ? 0.8 : 0.93 + R() * 0.1, tint: TINTS[Math.floor(R() * (cow || dog ? 2 : 8))], mode: 'walk', clip: 'walk', wait: 0, animal: cow || dog, natural: clips.walk.speed, hp: 100 };
    base.brave = !base.animal && R() < (CAST.women.includes(who) ? 0.35 : 0.7);
    base.pace = base.natural * (0.82 + R() * 0.36); base.yaw = heading(base); const still = !first && R() < 0.05 ? 0 : R(); if (still < (cow ? 0.8 : dog ? 0.45 : 0.16)) { base.mode = 'stand'; base.clip = !base.animal && R() < 0.5 ? 'phone' : 'idle'; base.wait = 20 + R() * 60; base.yaw = R() * 6.28; for (let i = 0; i < 3; i++) this.#solid(base); }
    this.list.push(base);
    if (!base.animal && base.mode === 'walk' && R() < 0.28) { const who2 = R() < 0.5 ? pick(CAST.men) : pick(CAST.women); if (who2 !== who) this.list.push({ ...base, who: who2, off: base.off + 0.62, t: R() * 9, natural: this.crowd.models[who2].clips.walk.speed, tint: pick(TINTS), brave: R() < 0.55 }); if (this.list.length > 1) { const [a, b] = this.list.slice(-2); if (b.path === a.path && b.s === a.s) { a.pal = b; b.pal = a; } } } // friends side by side
  }
  populate(eye) { for (let i = 0; i < 6000 && this.list.length < this.target; i++) this.#spawn(eye, true); }

  // Someone thrown off a two-wheeler: they get up and walk away
  spill(who, b, tint = TINTS[0]) {
    let path = null, bd = 1e9; for (const p of this.paths) { const d = Math.min(Math.hypot(p.p[0][0] - b.x, p.p[0][1] - b.z), Math.hypot(p.p.at(-1)[0] - b.x, p.p.at(-1)[1] - b.z)); if (d < bd) { bd = d; path = p; } }
    this.list.push({ who, path, s: 0, dir: 1, x: b.x + Math.cos(b.yaw) * b.fall, z: b.z - Math.sin(b.yaw) * b.fall, y: 0.1, off: 0, t: 0, size: 0.97, tint, mode: 'down', clip: 'idle', wait: 3, tilt: -0.6, vx: b.vx * 0.5 + Math.cos(b.yaw) * b.fall * 1.5, vz: b.vz * 0.5 - Math.sin(b.yaw) * b.fall * 1.5, yaw: b.yaw, natural: 1.41, pace: 1.3, hp: 60, brave: R() < 0.5 });
    const w = this.list.at(-1); w.clip = 'ride'; this.hurl(w, [b.vx * 0.8 + Math.cos(b.yaw) * b.fall * 1.5, 1.4, b.vz * 0.8 - Math.sin(b.yaw) * b.fall * 1.5], 0.6, 2.5); w.clip = 'idle';
  }

  step(dt, eye, threats) {
    this.tick++; this.onRoad.length = 0;
    if (this.tick % 20 === 0) { this.list = this.list.filter((w) => { const keep = !w.over && (w.cop || Math.hypot(w.x - eye.x, w.z - eye.z) < this.range + 15); if (!keep && w.rag) { w.rag.end(); w.rag = null; } return keep; }); this.quiet = 0; for (let i = 0; i < 10 && this.list.length < this.target; i++) this.#spawn(eye, false); }
    for (const w of this.list) {
      w.t += dt * (w.mode === 'walk' || w.mode === 'cross' ? w.pace / w.natural : 1);
      if (w.act) { w.act.t += dt; if (w.act.t > w.act.end) w.act = null; }
      if (w.kx || w.kz) { w.x += w.kx * dt; w.z += w.kz * dt; const k = Math.exp(-7 * dt); w.kx *= k; w.kz *= k; if (Math.abs(w.kx) + Math.abs(w.kz) < 0.05) w.kx = w.kz = 0; this.#solid(w); }
      if (w.rag) {
        w.rag.step(dt, threats); w.x = w.rag.x; w.z = w.rag.z; if (w.rag.rise < 0) { if (w.rag.still > 0.5) w.wait -= dt; if (w.wait < 0) w.rag.getUp(); }
        else if (w.rag.standing) { w.yaw = w.rag.yaw; w.rag.end(); w.rag = null; w.y = this.world.footAt(w.x, w.z); w.hp = Math.max(w.hp, 35); this.#after(w); }
        if (this.world.footAt(w.x, w.z) < 0.1) this.onRoad.push(w); continue;
      }
      if (w.mode === 'down') { w.wait -= dt; const up = w.wait < 0.7; w.tilt += ((up ? 0 : -1.45) - w.tilt) * damp(up ? 5 : 9, dt); w.x += w.vx * dt; w.z += w.vz * dt; w.vx *= 1 - damp(4, dt); w.vz *= 1 - damp(4, dt); this.#solid(w); if (w.wait < 0) { w.tilt = 0; this.#home(w); } continue; }
      if (!w.cop || w.mode !== 'cop') this.#watch(w, threats, dt); if (w.rag) continue;
      if (this.#moods(w, dt)) { const h = this.world.footAt(w.x, w.z); w.y += (h - w.y) * damp(14, dt); if (h < 0.1) this.onRoad.push(w); continue; }
      if (w.mode === 'dodge') { w.wait -= dt; w.x += Math.sin(w.yaw) * 3.4 * dt; w.z += Math.cos(w.yaw) * 3.4 * dt; this.#solid(w); if (w.wait < 0) this.#home(w); }
      else if (w.mode === 'stand') { w.wait -= dt; if (w.wait < 0) { w.mode = 'walk'; w.clip = 'walk'; } }
      else if (w.mode === 'kerb') { // waiting to cross
        w.wait -= dt; const go = this.signals.walk(w.x, w.z); const clear = !threats.some((v) => { const s = Math.hypot(v.vx, v.vz); if (s < 1.5) return false; const mx = (w.x + w.to[0]) / 2 - v.x, mz = (w.z + w.to[1]) / 2 - v.z, f = (mx * v.vx + mz * v.vz) / s; return f > -3 && f < s * 3.2 && Math.abs(mx * v.vz - mz * v.vx) / s < 5; });
        if ((clear && go !== false) || w.wait < -25) { w.mode = 'cross'; w.clip = 'walk'; }
      } else this.#stride(w, dt);
      const h = this.world.footAt(w.x, w.z); w.y += (h - w.y) * damp(14, dt); if (h < 0.1) this.onRoad.push(w);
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
  #solid(w) { this.world.collision.circle(w.x, w.z, w.animal ? 0.3 : 0.24, (nx, nz, d) => { w.x += nx * d - nz * d * 0.7; w.z += nz * d + nx * d * 0.7; }, 0.4); }
  solid(w) { this.#solid(w); }
  block(w, vehicles) { for (const b of vehicles) { if (Math.hypot(b.x - w.x, b.z - w.z) > 5) continue; const s = Math.sin(b.yaw), c = Math.cos(b.yaw); for (const o of b.spec.offs) { const dx = w.x - b.x - s * o, dz = w.z - b.z - c * o, d = Math.hypot(dx, dz) || 1e-4, r = b.spec.hw + 0.27; if (d < r) { w.x += dx / d * (r - d); w.z += dz / d * (r - d); } } } }
  #choose(w) {
    const end = w.s <= 0 ? 0 : 1, [x, z] = end ? w.path.p.at(-1) : w.path.p[0], ci = Math.floor(x / 20), cj = Math.floor(z / 20), near = [];
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [k, e, q] of this.cells.get((ci + i) * 5003 + cj + j) || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (this.paths[k] !== w.path && d < 17) near.push([k, e, q, d]); }
    w.s = Math.min(w.path.L, Math.max(0, w.s)); if (!near.length || R() < 0.12) { w.dir *= -1; return; }
    near.sort((a, b) => a[3] - b[3]); const [k, e, q, d] = near[Math.min(near.length - 1, Math.floor(R() * R() * near.length))]; w.next = [this.paths[k], e]; w.to = q;
    let road = false; for (let t = 0.2; t < 1; t += 0.2) if (this.world.footAt(x + (q[0] - x) * t, z + (q[1] - z) * t) < 0.1) road = true; if (d > 1 && road) { w.mode = 'kerb'; w.clip = 'idle'; w.wait = 0; w.yaw = Math.atan2(q[0] - w.x, q[1] - w.z); } else w.mode = 'cross';
  }
  #home(w) { // carry on from the closest point of the path
    let best = 1e9; for (let s = 0; s <= w.path.L; s += 1) { const [x, z] = along(w.path, s), d = Math.hypot(x - w.x, z - w.z); if (d < best) { best = d; w.s = s; } } w.mode = 'walk'; w.clip = 'walk'; }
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
    if (w.rag) { w.rag.push(...v); return; }
    w.rag = Ragdoll.start(this.crowd, this.world, w.who, w.clip, w.t, w.x, w.y, w.z, w.yaw, v, spin); w.wait = wait; w.act = null; w.kx = w.kz = 0;
    if (!w.rag) { w.mode = 'down'; w.clip = 'idle'; w.tilt = 0; w.vx = v[0]; w.vz = v[2]; }
  }
  // A blow lands. dir: which way it pushes
  hurt(w, dmg, dx, dz, push, move, by) {
    if (w.rag || w.animal) return; w.hp -= dmg; w.caller = false; if (w.cop) w.angry = 7; const out = w.hp <= 0;
    if (out || (move === 'kick' && R() < 0.6) || (move !== 'punchL' && R() < 0.12)) this.hurl(w, [dx * push * 1.25, 0.9, dz * push * 1.25], out ? 1.9 : 1.4, out ? 9 + R() * 5 : 1.1);
    else { w.act = { name: R() < 0.5 ? 'hurt' : 'hurt2', t: 0, end: 0.5 }; w.kx = dx * push; w.kz = dz * push; w.yaw = Math.atan2(-dx, -dz); }
    w.victim = true; if (!w.cop && w.mode !== 'fight' && w.mode !== 'flee') this.#react(w, by);
    else if (!w.cop && w.hp < 30 && R() < 0.35) this.#flee(w, 10);
  }
  #react(w, by) { if (w.brave && w.hp > 0) this.#fight(w); else this.#flee(w, 8 + R() * 5); if (w.pal && !w.pal.rag && this.list.includes(w.pal) && w.pal.mode !== 'fight') { if (w.pal.brave) this.#fight(w.pal); else this.#flee(w.pal, 7); } }
  #fight(w) { w.mode = 'fight'; w.temper = 26; w.cool = 0.35 + R() * 0.6; }
  #flee(w, s) { w.mode = 'flee'; w.wait = s; w.bend = 0; }
  #after(w) { if (w.cop) { w.mode = 'cop'; return; } if (w.angry !== false && w.brave && w.hp > 40 && this.foot?.active && GONE(w, this.foot.x, this.foot.z) < 9) this.#fight(w); else if (this.foot?.active && GONE(w, this.foot.x, this.foot.z) < 14) this.#flee(w, 9); else this.#home(w); }

  // Trouble at (x, z): some run, some stare, and somebody rings the police
  alarm(x, z, wide = 26) {
    let caller = this.list.some((w) => w.caller), seen = 0;
    const near = this.list.filter((w) => !w.animal && !w.cop && !w.rag && w.mode !== 'fight' && w.mode !== 'flee').map((w) => [w, GONE(w, x, z)]).filter(([, d]) => d < wide).sort((a, b) => a[1] - b[1]);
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
      w.wait -= dt; const away = f?.active ? FACE(w, f.x, f.z) + Math.PI : w.yaw; const ox = w.x, oz = w.z, can = this.crowd.models[w.who].clips.run.speed, v = Math.max(3.1, can * 0.8); w.yaw += wrap(away + w.bend - w.yaw) * damp(7, dt); w.clip = 'run'; w.t += dt * (v / can - 1);
      w.x += Math.sin(w.yaw) * v * dt; w.z += Math.cos(w.yaw) * v * dt; this.#solid(w); if (Math.hypot(w.x - ox, w.z - oz) < v * dt * 0.4) w.bend = w.bend ? -w.bend * 1.25 : (R() < 0.5 ? 1.1 : -1.1); else w.bend *= 1 - damp(0.25, dt);
      if (w.wait < 0) { if (w.victim) { w.victim = false; w.mode = 'call'; w.wait = 4; w.caller = true; } else this.#home(w); } return true;
    }
    if (w.mode === 'fight') return this.#brawl(w, dt, f);
    if (w.mode === 'cop') return this.onCop?.(w, dt) ?? true;
    return false;
  }
  // Closing in on the player, circling, and hitting back
  #brawl(w, dt, f) {
    w.temper -= dt; const d = f ? GONE(w, f.x, f.z) : 99; if (!f?.active || d > 20 || w.temper < 0) { w.act = null; this.#home(w); return true; }
    this.square(w, dt, f, w.cop ? 13 : 9); return true;
  }
  square(w, dt, f, power) {
    const d = GONE(w, f.x, f.z), want = f.rag ? 1.9 : 1.02; w.yaw += wrap(FACE(w, f.x, f.z) - w.yaw) * damp(9, dt); w.cool -= dt;
    if (w.act) { if (!w.act.done && w.act.hit && w.act.t > w.act.hit) { w.act.done = true; if (!f.rag && this.world.collision.clearFraction(w.x, w.z, f.x, f.z, 0.5) === 1) strike(w, f, w.act.name, power, (dmg, dx, dz, push) => f.hurt(dmg, dx, dz, push, w)); } }
    else if (d < 1.35 && !f.rag && w.cool < 0) { startMove(w, R() < 0.45 ? 'punchL' : R() < 0.75 ? 'punchR' : 'kick'); w.cool = 0.75 + R() * 1.1; }
    const clips = this.crowd.models[w.who].clips, far = d > 2.6, v = w.act ? 0 : d > want + 0.08 ? (far ? Math.min(4.6, Math.max(2.9, clips.run.speed)) : 1.5) : d < want - 0.25 ? -1.1 : 0;
    w.clip = far ? 'run' : 'guard'; if (far) w.t += dt * (v / clips.run.speed - 1); const side = far || w.act ? 0 : Math.sin(w.t * 0.9 + w.size * 90) * 0.35;
    w.x += (Math.sin(w.yaw) * v + Math.cos(w.yaw) * side) * dt; w.z += (Math.cos(w.yaw) * v - Math.sin(w.yaw) * side) * dt; this.#solid(w); return d;
  }

  // Everyone on foot, then riders sitting on the vehicles near the camera
  render(eye, vehicles, one) {
    const c = this.crowd, far = this.range + 10;
    for (const w of this.list) if (Math.hypot(w.x - eye.x, w.z - eye.z) < far) {
      if (w.rag) { w.rag.draw(1, w.tint); continue; }
      const act = w.act; c.draw(w.who, act ? act.name : w.clip, act ? act.t : w.t * (w.clip === 'run' && w.mode === 'dodge' ? 0.75 : 1), w.x, w.y + (w.mode === 'down' ? 0.12 * Math.min(1, -w.tilt) : 0), w.z, w.yaw, w.tilt || 0, w.size, w.tint, w);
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

// The player on foot
export class OnFoot {
  constructor(world, crowd) { Object.assign(this, { world, crowd, active: false, x: 0, z: 0, y: 0, yaw: 0, v: 0, vx: 0, vz: 0, t: 0, clip: 'idle', px: 0, pz: 0, hp: 100, act: null, rag: null, calm: 9, kx: 0, kz: 0, chain: 0, since: 9, busy: null }); }
  start(x, z, yaw) { this.#drop(); Object.assign(this, { active: true, x, z, px: x, pz: z, yaw, v: 0, vx: 0, vz: 0, clip: 'idle', act: null, busy: null, kx: 0, kz: 0, shown: undefined, y: this.world.footAt(x, z) }); }
  stop() { this.#drop(); this.active = false; this.act = null; this.busy = null; }
  #drop() { this.rag?.end(); this.rag = null; }
  get down() { return this.rag ? 1 : 0; }

  // Swing at whoever is nearest in front, or where the stick points
  attack(people, aim) {
    if (this.rag || this.busy || !this.active) return; if (this.act && this.act.t < this.act.end * 0.72) { this.again = true; return; } this.again = false;
    const want = aim ?? this.yaw; let best = null, bs = 1e9;
    for (const w of people) { if (w.animal || w.rag || w.mode === 'down') continue; const dx = w.x - this.x, dz = w.z - this.z, d = Math.hypot(dx, dz); if (d > 2.7 || this.world.collision.clearFraction(this.x, this.z, w.x, w.z, 0.5) < 1) continue; const s = d + Math.abs(wrap(Math.atan2(dx, dz) - want)) * 0.8 + (w.mode === 'fight' ? -0.6 : 0); if (s < bs && (d < 1.3 || Math.abs(wrap(Math.atan2(dx, dz) - want)) < 1.5)) { bs = s; best = w; } }
    this.chain = this.since < 0.9 ? (this.chain + 1) % 4 : 0; startMove(this, ['punchL', 'punchR', 'punchL', 'kick'][this.chain]); this.foe = best; if (!best && aim !== undefined) this.yaw = aim; this.onSwing?.();
  }
  hurt(dmg, dx, dz, push, by) {
    if (this.rag) return; this.hp -= dmg; this.calm = 0; this.busy = null; this.onHurt?.(dmg, by);
    if (this.hp <= 0 || dmg > 16 || (dmg > 10 && R() < 0.14)) this.hurl([dx * push * 1.2, 0.9, dz * push * 1.2], 1.6); else { this.act = { name: R() < 0.5 ? 'hurt' : 'hurt2', t: 0, end: 0.42 }; this.kx = dx * push; this.kz = dz * push; }
  }
  hurl(v, spin = 1.4) { if (this.rag) return; this.rag = Ragdoll.start(this.crowd, this.world, CAST.player, this.act?.name || this.clip, this.t, this.x, this.y, this.z, this.yaw, v, spin); this.act = this.busy = null; this.v = this.kx = this.kz = 0; }

  // mx, my: stick, -1 to 1. view: where the camera looks
  step(mx, my, run, view, vehicles, dt, people = []) {
    this.px = this.x; this.pz = this.z; const push = Math.min(1, Math.hypot(mx, my)); this.calm += dt; this.since += dt; if (this.calm > 5 && this.hp > 0) this.hp = Math.min(100, this.hp + dt * 5);
    if (this.rag) {
      this.rag.step(dt, vehicles); this.x = this.rag.x; this.z = this.rag.z; if (this.rag.rise < 0) { if (this.rag.still > 0.35 && this.hp > 0) this.rag.getUp(); } else if (this.rag.standing) { this.yaw = this.rag.yaw; this.#drop(); this.clip = 'idle'; this.y = this.world.footAt(this.x, this.z); }
      return;
    }
    const heading = push >= 0.08 ? view + Math.atan2(-mx, -my) : null; // stick up walks away from the camera
    if (this.act) {
      const a = this.act, f = this.foe; a.t += dt; this.v *= 1 - damp(12, dt); this.since = 0;
      if (f && a.hit && !f.rag) { const dx = f.x - this.x, dz = f.z - this.z, d = Math.hypot(dx, dz); this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * damp(18, dt); if (!a.done && d > 0.98 && d < 2.8) { const v = Math.min(5.5, (d - 0.95) * 11); this.x += (dx / d) * v * dt; this.z += (dz / d) * v * dt; } }
      if (a.hit && !a.done && a.t > a.hit) { a.done = true; if (f && !f.rag) strike(this, f, a.name, 17, (dmg, dx, dz, p) => this.onLand?.(f, dmg, dx, dz, p, a.name)); }
      if (a.t > a.end) { this.act = null; if (this.again) this.attack(people, heading ?? undefined); }
    } else if (this.busy) { this.v = 0; this.t += dt; this.busy.t += dt; this.yaw += wrap(this.busy.yaw - this.yaw) * damp(9, dt); this.clip = 'force'; if (push > 0.5) { this.busy = null; } else if (this.busy.t > this.busy.end) { const b = this.busy; this.busy = null; b.then(); return; } }
    if (!this.act && !this.busy) {
      const want = push < 0.08 ? 0 : run ? 5.8 : 0.5 + push * 1.4; this.v += (want - this.v) * damp(want > this.v ? 5 : 9, dt); if (this.v < 0.05) this.v = 0; if (heading !== null) this.yaw += wrap(heading - this.yaw) * damp(10, dt);
      const c = this.crowd.models[CAST.player].clips, tense = people.some((w) => w.mode === 'fight' && Math.hypot(w.x - this.x, w.z - this.z) < 4), clip = this.v < 0.15 ? (tense || this.since < 1.6 ? 'guard' : 'idle') : this.v < 2.6 ? 'walk' : 'run'; if (clip !== this.clip) { this.clip = clip; this.t = 0; } this.t += dt * (this.v < 0.15 ? 1 : this.v / c[clip].speed);
    }
    this.vx = Math.sin(this.yaw) * this.v; this.vz = Math.cos(this.yaw) * this.v; this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt; const k = Math.exp(-7 * dt); this.kx *= k; this.kz *= k;
    for (const w of people) { if (w.rag || w.mode === 'down') continue; const dx = this.x - w.x, dz = this.z - w.z, d = Math.hypot(dx, dz), r = 0.52; if (d < r && d > 1e-4) { const m = (r - d) / d * 0.5; this.x += dx * m; this.z += dz * m; w.x -= dx * m; w.z -= dz * m; } }
    this.world.collision.circle(this.x, this.z, 0.28, (nx, nz, d) => { this.x += nx * d; this.z += nz * d; }, 0.4);
    for (const b of vehicles) { // vehicles are solid; a fast one throws you
      if (Math.abs(b.x - this.x) > 8 || Math.abs(b.z - this.z) > 8 || b.fall) continue; const s = Math.sin(b.yaw), c = Math.cos(b.yaw);
      for (const o of b.spec.offs) { const dx = this.x - b.x - s * o, dz = this.z - b.z - c * o, d = Math.hypot(dx, dz), r = b.spec.hw + 0.28; if (d >= r || d < 1e-4) continue; const nx = dx / d, nz = dz / d, hit = (b.vx || 0) * nx + (b.vz || 0) * nz; this.x += nx * (r - d); this.z += nz * (r - d); if (hit > 2.6) { this.hp -= hit * 4; this.calm = 0; this.hurl([b.vx * 0.8 + nx * 1.5, 0.8 + hit * 0.13, b.vz * 0.8 + nz * 1.5], 1.6); this.onHit?.(hit, b); return; } }
    }
    this.y += (this.world.footAt(this.x, this.z) - this.y) * damp(14, dt);
  }
  render(a) {
    this.rx = this.px + (this.x - this.px) * a; this.rz = this.pz + (this.z - this.pz) * a; if (this.rag) { this.rag.draw(1); return; }
    const act = this.act; this.crowd.draw(CAST.player, act ? act.name : this.clip, act ? act.t : this.t, this.rx, this.y, this.rz, this.yaw, 0, 1, undefined, this);
  }
}
