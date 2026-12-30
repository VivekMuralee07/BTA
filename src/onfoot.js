import { Ragdoll } from './ragdoll.js';
import { Body } from './body.js';
import { MOVES, strike, startMove, guarded } from './fight.js';

// The player on foot: walking, running, swimming, falling and fighting.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k, dt) => 1 - Math.exp(-k * dt);
const LIGHT = ['punchL', 'punchR', 'hook', 'gut', 'punchR', 'lowkick'], HEAVY = ['kick', 'upper'];

export class OnFoot {
  constructor(world, crowd) { Object.assign(this, { world, crowd, who: 0, punch: 1, pace: 1, tough: 1, active: false, x: 0, z: 0, y: 0, yaw: 0, v: 0, vx: 0, vz: 0, t: 0, clip: 'idle', px: 0, pz: 0, hp: 100, st: 100, act: null, rag: null, body: null, calm: 9, kx: 0, kz: 0, chain: 0, heavy: 0, since: 9, busy: null, guard: 0, stun: 0, evade: 0, swim: false, fallV: 0, doing: null, drunk: 0, poise: 0 }); }
  start(x, z, yaw) { this.#drop(); Object.assign(this, { active: true, x, z, px: x, pz: z, yaw, v: 0, vx: 0, vz: 0, clip: 'idle', act: null, busy: null, kx: 0, kz: 0, guard: 0, stun: 0, doing: null, fallV: 0, swim: false, shown: undefined, y: this.world.footAt(x, z) }); }
  stop() { this.#drop(); this.active = false; this.act = this.busy = this.doing = null; this.guard = 0; }
  #drop() { this.rag?.end(); this.body?.end(); this.rag = this.body = null; }
  get down() { return this.rag ? 1 : 0; }

  // Get up from a chair, or stop whatever it was
  rise() { const d = this.doing; this.doing = null; if (d?.out) { this.x = this.px = d.out[0]; this.z = this.pz = d.out[1]; } }

  // Swing at whoever is nearest in front, or where the stick points
  attack(people, aim, heavy = false, vehicles = []) {
    if (this.rag || this.busy || !this.active || this.stun > 0 || this.swim) return; if (this.doing) this.rise(); if (this.act) { if (this.act.t > this.act.hit * 0.6) this.again = heavy ? 2 : 1; return; } this.again = 0; if (this.st < 5) { this.onTired?.(); return; }
    const want = aim ?? this.yaw; let best = null, bs = 1e9;
    for (const w of people) { if (w.animal || w.rag || w.mode === 'down' || Math.abs((w.y || 0) - this.y) > 1.4) continue; const dx = w.x - this.x, dz = w.z - this.z, d = Math.hypot(dx, dz); if (d > 2.7 || this.world.collision.clearFraction(this.x, this.z, w.x, w.z, 0.5) < 1) continue; const s = d + Math.abs(wrap(Math.atan2(dx, dz) - want)) * 0.8 + (w.mode === 'fight' ? -0.6 : 0); if (s < bs && (d < 1.3 || Math.abs(wrap(Math.atan2(dx, dz) - want)) < 1.5)) { bs = s; best = w; } }
    this.chain = this.since < 0.8 ? (this.chain + 1) % LIGHT.length : 0; startMove(this, heavy ? HEAVY[this.heavy++ % 2] : LIGHT[this.chain]); this.guard = 0; this.foe = best; this.bang = null; if (!best) { let bd = 1.5; for (const b of vehicles) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = this.x - b.x, dz = this.z - b.z, f = Math.max(-b.spec.hl, Math.min(b.spec.hl, dx * s + dz * c)), l = Math.max(-b.spec.hw, Math.min(b.spec.hw, dx * c - dz * s)), x = b.x + f * s + l * c, z = b.z + f * c - l * s, d = Math.hypot(this.x - x, this.z - z); if (d < bd && d > 0.01) { bd = d; this.bang = { b, x, z, nx: (x - this.x) / d, nz: (z - this.z) / d }; } } if (this.bang) this.yaw = Math.atan2(this.bang.nx, this.bang.nz); } if (!best && !this.bang && aim !== undefined) this.yaw = aim; this.onSwing?.();
  }
  block(on) { if (on && !this.rag && !this.busy && this.active && !this.swim) { if (!(this.guard > 0)) this.raised = 0; this.guard = 1; if (this.doing) this.rise(); } else this.guard = 0; }
  dodge(heading) { if (this.rag || this.stun > 0 || this.st < 14 || this.evade > 0 || this.swim) return; this.st -= 14; this.evade = 0.3; this.act = null; this.kx = Math.sin(heading) * 7.5; this.kz = Math.cos(heading) * 7.5; this.onSwing?.(); }
  hurt(dmg, dx, dz, push, by, move) {
    if (this.rag || this.evade > 0) return; dmg *= this.tough; const m = MOVES[move] || MOVES.punchR, block = guarded(this, dx, dz) && move !== 'lowkick'; this.calm = 0; this.busy = null; if (this.doing) this.rise(); this.since = 0;
    if (block && this.raised < 0.24) { if (by) { by.stun = 1; by.act = null; by.body?.jolt(-0.7, 0.4, 1, 1.5); } this.st = Math.min(100, this.st + 12); this.onGuard?.(true); return; } // met at the last moment: they lose their balance
    if (block) { this.st -= dmg * 2.4; dmg *= 0.18; push *= 0.45; if (this.st <= 0) { this.st = 20; this.guard = 0; this.stun = 0.9; } this.onGuard?.(false); } else if (this.act && !this.act.done && dmg > 5) this.act = null;
    this.hp -= dmg; this.poise += block ? 0 : dmg; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.#live(); this.body?.jolt(dx * s + dz * c, dx * c - dz * s, (block ? 0.25 : 1) * Math.min(1.4, dmg / 9), m.high); if (!block) this.onHurt?.(dmg, by);
    if (this.hp <= 0 || this.poise > 34 || (m.heavy && this.poise > 24)) { this.poise = 0; this.hurl([dx * push * 1.1, 0.5, dz * push * 1.1], 1.6); } else { this.kx = dx * push; this.kz = dz * push; if (!block && m.heavy) this.stun = 0.45; }
  }
  hurl(v, spin = 1.4) { if (this.rag) return; const now = this.body?.last; this.body?.end(); this.body = null; this.rag = Ragdoll.start(this.crowd, this.world, this.who, this.act?.name || this.clip, this.t, this.x, this.y, this.z, this.yaw, v, spin, now); this.act = this.busy = this.doing = null; this.guard = 0; this.v = this.kx = this.kz = 0; }
  #live() { this.body ??= Body.start(this.crowd, this.who, this.act ? 'guard' : this.clip, this.t); }

  // mx, my: stick, -1 to 1. view: where the camera looks
  step(...a) { const C = this.world.collision; C.floor = this.lv || 0; this.#step(...a); C.floor = 0; this.lv = this.rooms ? this.rooms.level(this.x, this.z, this.y) : 0; }
  #step(mx, my, run, view, vehicles, dt, people = []) {
    if (people.length) people = people.filter((w) => Math.abs((w.y || 0) - this.y) < 1.4);
    this.px = this.x; this.pz = this.z; const push = Math.min(1, Math.hypot(mx, my)), W = this.world; this.calm += dt; this.since += dt; if (this.calm > 8 && this.hp > 0) this.hp = Math.min(100, this.hp + dt * 3);
    this.st = Math.min(100, this.st + (this.act || this.guard ? 5 : this.v > 4 ? 6 : 19) * dt); this.poise = Math.max(0, this.poise - 8 * dt); this.evade = Math.max(0, this.evade - dt); this.stun = Math.max(0, this.stun - dt); this.drunk = Math.max(0, this.drunk - dt / 40); if (this.guard > 0) this.raised = (this.raised || 0) + dt; this.vf = this.vl = 0;
    if (this.rag) {
      this.rag.step(dt, vehicles); this.x = this.rag.x; this.z = this.rag.z; if (this.rag.rise < 0) { if (this.rag.still > 0.35 && this.hp > 0) this.rag.getUp(); } else if (this.rag.standing) { this.yaw = this.rag.yaw; this.#drop(); this.clip = 'idle'; this.y = W.footAt(this.x, this.z); }
      return;
    }
    if (this.doing) { const d = this.doing; this.t += dt; if (this.clip !== d.clip) { this.clip = d.clip; this.t = 0; } this.v = this.vx = this.vz = 0; d.t = (d.t || 0) + dt; this.fighting = false; if (d.yaw !== undefined) this.yaw += wrap(d.yaw - this.yaw) * damp(8, dt); if (d.t > d.end) { this.rise(); d.after?.(); } else if (push > 0.5 && d.t > 0.6) this.rise(); return; }
    const wobble = this.drunk > 1.5 ? Math.sin(this.calm * 1.7) * Math.min(0.7, (this.drunk - 1.5) * 0.2) : 0, heading = push >= 0.08 ? view + Math.atan2(-mx, -my) + wobble : null; // stick up walks away from the camera
    let near = null, nd = 9; for (const w of people) if ((w.mode === 'fight' || w.angry > 0) && !w.rag) { const d = Math.hypot(w.x - this.x, w.z - this.z); if (d < 3.2 && d < nd) { nd = d; near = w; } } const tense = !!near; if (near && !this.act) this.foe = near;
    if (this.act) {
      const a = this.act, f = this.foe; a.t += dt * a.rate; this.v *= 1 - damp(12, dt); this.since = 0;
      if (f && !f.rag) { const dx = f.x - this.x, dz = f.z - this.z, d = Math.hypot(dx, dz); this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * damp(16, dt); if (!a.done && d > 1 && d < 2.8) { const v = Math.min(4.6, (d - 0.95) * 9); this.x += (dx / d) * v * dt; this.z += (dz / d) * v * dt; this.vf = v; } }
      if (!a.done && a.t > a.hit) { a.done = true; if (this.bang && !f) this.onBang?.(this.bang, a.name); if (f && !f.rag && W.collision.clearFraction(this.x, this.z, f.x, f.z, 0.5) === 1) strike(this, f, a.name, 13 * this.punch, (dmg, dx, dz, p) => this.onLand?.(f, dmg, dx, dz, p, a.name)); }
      if (a.t > a.end) { this.act = null; if (this.again) this.attack(people, heading ?? undefined, this.again === 2); }
    } else if (this.busy) { this.v = 0; this.t += dt; this.busy.t += dt; this.yaw += wrap(this.busy.yaw - this.yaw) * damp(9, dt); this.clip = 'force'; if (push > 0.5) this.busy = null; else if (this.busy.t > this.busy.end) { const b = this.busy; this.busy = null; b.then(); return; } }
    const deep = W.waterAt(this.x, this.z); this.swim = deep > (this.swim ? 1.15 : 1.35);
    if (!this.act && !this.busy) {
      const stance = (tense && !run) || this.guard > 0, wade = deep > 0.3 ? Math.max(0.35, 1 - deep * 0.55) : 1, c = this.crowd.models[this.who].clips;
      let want = push < 0.08 || this.stun > 0 ? 0 : this.swim ? 0.5 + push * (run ? 1.6 : 0.8) : stance ? push * (this.guard > 0 ? 0.9 : 1.7) : (run ? 5.8 * this.pace : 0.5 + push * 1.4) * wade * (1 - (this.load || 0));
      if (!this.swim && want && !this.rooms?.inside) { const s = Math.sin(heading), k = Math.cos(heading), up = (W.baseAt(this.x + s * 0.5, this.z + k * 0.5) - W.baseAt(this.x - s * 0.5, this.z - k * 0.5)); want *= up > 0.12 ? Math.max(0, 1 - (up - 0.12) * 1.1) : up < -0.4 ? 0.75 : 1; } // slower uphill
      this.v += (want - this.v) * damp(want > this.v ? 5 : 9, dt); if (this.v < 0.05) this.v = 0;
      if (stance && near && heading !== null) { const to = Math.atan2(near.x - this.x, near.z - this.z); this.yaw += wrap(to - this.yaw) * damp(9, dt); this.vf = this.v * Math.cos(heading - to); this.vl = this.v * Math.sin(heading - to); this.x += Math.sin(heading) * this.v * dt; this.z += Math.cos(heading) * this.v * dt; }
      else { if (heading !== null) this.yaw += wrap(heading - this.yaw) * damp(this.swim ? 4 : 10, dt); else if (near) this.yaw += wrap(Math.atan2(near.x - this.x, near.z - this.z) - this.yaw) * damp(7, dt); this.vf = this.v; this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; }
      const clip = this.swim ? (this.v > 0.3 ? 'swim' : 'tread') : this.stun > 0 ? 'dizzy' : this.guard > 0 ? 'block' : stance ? 'guard' : this.v < 0.15 ? (this.since < 1.6 ? 'guard' : 'idle') : this.v < 2.6 ? 'walk' : 'run'; if (clip !== this.clip) { this.clip = clip; this.t = 0; } this.t += dt * (clip === 'walk' || clip === 'run' ? this.v / c[clip].speed : clip === 'swim' ? 0.45 + this.v * 0.35 : 1);
    }
    this.vx = Math.sin(this.yaw) * this.v; this.vz = Math.cos(this.yaw) * this.v; this.x += this.kx * dt; this.z += this.kz * dt; const k = Math.exp(-7 * dt); this.kx *= k; this.kz *= k;
    for (const w of people) { if (w.rag || w.mode === 'down') continue; const dx = this.x - w.x, dz = this.z - w.z, d = Math.hypot(dx, dz), r = tense ? 0.72 : 0.52; if (d < r && d > 1e-4) { const m = (r - d) / d * (w.fixed ? 1 : 0.5); this.x += dx * m; this.z += dz * m; if (!w.fixed) { w.x -= dx * m; w.z -= dz * m; } } }
    for (const b of vehicles) { // vehicles are solid; a fast one throws you
      if (Math.abs(b.x - this.x) > 8 || Math.abs(b.z - this.z) > 8 || b.fall) continue; const s = Math.sin(b.yaw), c = Math.cos(b.yaw);
      for (const o of b.spec.offs) { const dx = this.x - b.x - s * o, dz = this.z - b.z - c * o, d = Math.hypot(dx, dz), r = b.spec.hw + 0.28; if (d >= r || d < 1e-4) continue; const nx = dx / d, nz = dz / d, hit = (b.vx || 0) * nx + (b.vz || 0) * nz; this.x += nx * (r - d); this.z += nz * (r - d); if (hit > 2.6) { this.hp -= hit * 4; this.calm = 0; [this.x, this.z] = W.collision.walk(this.px, this.pz, this.x, this.z, 0.27); this.hurl([b.vx * 0.8 + nx * 1.5, 0.8 + hit * 0.13, b.vz * 0.8 + nz * 1.5], 1.6); this.onHit?.(hit, b); return; } }
    }
    [this.x, this.z] = W.collision.walk(this.px, this.pz, this.x, this.z, 0.28);
    if (!this.swim && !this.rooms?.inside && W.baseAt(this.x, this.z)) { const e = 0.6, gx = (W.baseAt(this.x + e, this.z) - W.baseAt(this.x - e, this.z)) / (2 * e), gz = (W.baseAt(this.x, this.z + e) - W.baseAt(this.x, this.z - e)) / (2 * e), g = Math.hypot(gx, gz); if (g > 0.95) [this.x, this.z] = W.collision.walk(this.x, this.z, this.x - gx / g * 3.5 * dt, this.z - gz / g * 3.5 * dt, 0.28); } // too steep to stand on
    // Feet follow the ground down a kerb or slope, but fall under gravity from anything higher
    const ground = this.swim ? W.sea - 1.42 + Math.sin(this.t * 2.2) * 0.04 : W.footAt(this.x, this.z), drop = this.y - ground;
    if (drop > 0.45 && !this.swim) { this.fallV += 9.81 * dt; this.y = Math.max(ground, this.y - this.fallV * dt); if (this.y === ground) { const v = this.fallV; this.fallV = 0; if (v > 6.5) { this.hp -= (v - 6) * 7; this.calm = 0; this.hurl([this.vx * 0.6, 0, this.vz * 0.6]); this.onHit?.(v, null); return; } } } else { this.fallV = 0; this.y += (ground - this.y) * damp(14, dt); if (!this.swim && drop > -0.6) this.y = Math.max(this.y, ground - 0.05); }
    this.fighting = !!this.act || tense || this.guard > 0 || this.stun > 0;
  }
  render(a, dt = 0.016) {
    this.rx = this.px + (this.x - this.px) * a; this.rz = this.pz + (this.z - this.pz) * a; if (this.rag) { this.rag.draw(1, this.tint); return; }
    this.calmer = this.fighting && !this.doing ? 0.7 : Math.max(0, (this.calmer || 0) - dt); if (this.calmer > 0 && !this.swim && !this.doing) this.#live(); else if (this.body) { this.body.end(); this.body = null; }
    if (this.body) { this.body.update(dt, this, this.vf || 0, this.vl || 0, this.foe && !this.foe.rag ? this.foe : null); this.crowd.draw(this.who, this.body.slot, 0, this.rx, this.y, this.rz, this.yaw, 0, 1, this.tint, this); return; }
    this.lay = (this.lay || 0) + ((this.swim && this.clip === 'swim' ? 1.32 : this.doing?.lay || 0) - (this.lay || 0)) * Math.min(1, dt * 5); // swimming: along the surface
    this.crowd.draw(this.who, this.clip, this.t, this.rx - Math.sin(this.yaw) * this.lay * 0.75, this.y + Math.max(0, this.lay) * 0.92 + (this.doing?.up || 0), this.rz - Math.cos(this.yaw) * this.lay * 0.75, this.yaw, this.lay, 1, this.tint, this);
  }
}
