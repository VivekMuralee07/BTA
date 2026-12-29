import * as THREE from 'three';
import { aim, joints } from './world/people.js';

// A falling body: fourteen joints tied together with rods, pulled by gravity,
// stopped by the ground, walls and vehicles (Verlet integration). When it has
// come to rest the person can get up again through a crouch.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), UP = V(0, 1, 0);
const NAMES = ['Head', 'Neck', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot'];
const SIZE = [0.12, 0.08, 0.1, 0.06, 0.05, 0.1, 0.06, 0.05, 0.12, 0.08, 0.06, 0.12, 0.08, 0.06];
const RODS = [[0, 1], [1, 2], [1, 5], [2, 5], [2, 8], [5, 11], [2, 11], [5, 8], [1, 8], [1, 11], [8, 11], [2, 3], [3, 4], [5, 6], [6, 7], [8, 9], [9, 10], [11, 12], [12, 13]];
const APART = [[0, 2, 0.9], [0, 5, 0.9], [2, 4, 0.45], [5, 7, 0.45], [8, 10, 0.5], [11, 13, 0.5], [9, 12, 0.5], [4, 8, 0.2], [7, 11, 0.2]]; // joints that may not fold up completely
const STEP = 1 / 120, ORDER = [[8, -1], [11, -1], [2, -1], [5, -1], [1, -1], [0, 1], [3, 2], [4, 3], [6, 5], [7, 6], [9, 8], [10, 9], [12, 11], [13, 12]];

function frame(p) { // which way the trunk is turned
  const y = p[2].clone().add(p[5]).sub(p[8]).sub(p[11]).normalize(), x = p[2].clone().sub(p[5]).add(p[8]).sub(p[11]); x.addScaledVector(y, -x.dot(y)).normalize();
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)));
}

export class Ragdoll {
  static start(crowd, world, who, clip, t, x, y, z, yaw, v, spin = 1, now = null) { const slot = crowd.models[who].rig ? crowd.take(who) : -1; return slot < 0 ? null : new Ragdoll(crowd, world, who, slot, clip, t, x, y, z, yaw, v, spin, now); }
  constructor(crowd, world, who, slot, clip, t, x, y, z, yaw, [vx, vy, vz], spin, now) {
    const r = crowd.models[who].rig; Object.assign(this, { crowd, world, who, slot, r, ox: x, oz: z, ground: y, age: 0, acc: 0, still: 0, rise: -1, ids: NAMES.map((n) => r.id[n]) });
    const at = joints(r, now || crowd.row(who, typeof clip === 'string' ? clip : 'idle', t)), turn = Q().setFromAxisAngle(UP, yaw), bind = this.ids.map((i) => r.at[i]);
    this.p = this.ids.map((i) => at[i].clone().applyQuaternion(turn).add(V(0, y, 0))); this.rods = RODS.map(([a, b]) => [a, b, bind[a].distanceTo(bind[b])]); this.apart = APART.map(([a, b, k]) => [a, b, bind[a].distanceTo(bind[b]) * k]);
    this.bindFrame = frame(bind).invert(); this.bindHip = bind[8].clone().add(bind[11]).multiplyScalar(0.5).sub(r.at[r.id.Pelvis]);
    // Hits land high, so the head and shoulders move first and the feet lag behind
    this.q = this.p.map((p) => { const h = (p.y - y) / 1.6, k = 1 + (h - 0.55) * spin; return p.clone().sub(V(vx * k + (Math.random() - 0.5) * 0.8, vy, vz * k + (Math.random() - 0.5) * 0.8).multiplyScalar(STEP)); });
    this.p0x = 0; this.p0z = 0; this.pose();
  }
  get x() { return this.ox + (this.p[8].x + this.p[11].x) / 2; }
  get z() { return this.oz + (this.p[8].z + this.p[11].z) / 2; }
  push(vx, vy, vz) { for (const q of this.q) q.sub(V(vx, vy, vz).multiplyScalar(STEP)); this.still = 0; }

  step(dt, vehicles = []) {
    this.age += dt; if (this.rise >= 0) { this.rise += dt; this.#stand(); return; }
    this.acc = Math.min(0.1, this.acc + dt); if (this.acc < STEP) return;
    if (this.still > 1.2 && !vehicles.some((b) => Math.hypot(b.vx, b.vz) > 1)) { this.still += dt; this.acc = 0; return; } // asleep
    const W = this.world, under = (x, z) => (W.waterAt(x, z) > 0.7 ? W.sea - 0.42 : W.heightAt(x, z)); this.ground = under(this.x, this.z); this.floor = W.flat(this.x, this.z) ? this.p.map(() => this.ground) : this.p.map((p) => under(p.x + this.ox, p.z + this.oz)); // people float
    let moved = 0;
    for (; this.acc >= STEP; this.acc -= STEP) {
      this.p.forEach((p, i) => { const q = this.q[i], k = 0.9985, vx = (p.x - q.x) * k, vy = (p.y - q.y) * k, vz = (p.z - q.z) * k; q.copy(p); p.x += vx; p.y += vy - 9.81 * STEP * STEP; p.z += vz; moved = Math.max(moved, Math.abs(vx) + Math.abs(vy) + Math.abs(vz)); });
      for (let n = 0; n < 7; n++) {
        for (const [a, b, l] of this.rods) this.#tie(a, b, l, 0.5); for (const [a, b, l] of this.apart) if (this.p[a].distanceTo(this.p[b]) < l) this.#tie(a, b, l, 0.25);
        this.p.forEach((p, i) => { const low = this.floor[i] + SIZE[i]; if (p.y < low) { p.y = low; if (n) return; const q = this.q[i]; q.x += (p.x - q.x) * 0.16; q.z += (p.z - q.z) * 0.16; q.y = p.y; } });
      }
      this.#walls();
      for (const b of vehicles) this.#vehicle(b);
    }
    this.still = moved < 0.006 ? this.still + dt : 0; this.pose();
  }
  // Every joint stays on its own side of a wall: the middle of the body first, then outwards along the limbs
  #walls() {
    const c = this.world.collision, { ox, oz, p } = this; let hx = (p[8].x + p[11].x) / 2, hz = (p[8].z + p[11].z) / 2; this.hx ??= this.p0x; this.hz ??= this.p0z;
    let near = false; c.circle(hx + ox, hz + oz, 1.3, () => { near = true; }, 0.4); if (!near && Math.hypot(hx - this.hx, hz - this.hz) < 0.5) { this.hx = hx; this.hz = hz; return; }
    const [x, z] = c.walk(this.hx + ox, this.hz + oz, hx + ox, hz + oz, 0.13), mx = x - ox - hx, mz = z - oz - hz; if (mx || mz) for (const q of p) { q.x += mx; q.z += mz; } this.hx = hx = x - ox; this.hz = hz = z - oz;
    for (const [i, from] of ORDER) { const q = p[i], ax = from < 0 ? hx : p[from].x, az = from < 0 ? hz : p[from].z, [jx, jz] = c.walk(ax + ox, az + oz, q.x + ox, q.z + oz, 0.05); q.x = jx - ox; q.z = jz - oz; }
  }
  #tie(a, b, l, k) { const p = this.p[a], q = this.p[b], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dy, dz) || 1e-4, m = ((d - l) / d) * k; p.x += dx * m; p.y += dy * m; p.z += dz * m; q.x -= dx * m; q.y -= dy * m; q.z -= dz * m; }
  #vehicle(b) { // roll over the bonnet or get shoved aside, never through the bodywork
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), { hw, hl } = b.spec; if (Math.hypot(b.x - this.x, b.z - this.z) > hl + 2.2) return;
    this.p.forEach((p, i) => {
      const dx = p.x + this.ox - b.x, dz = p.z + this.oz - b.z, f = dx * s + dz * c, l = dx * c - dz * s, r = SIZE[i], top = (b.spec.two ? 0.9 : hl > 3 ? 3 : Math.abs(f) > hl * 0.52 ? 0.95 : 1.5) + r + (b.y || 0); if (Math.abs(f) > hl + r || Math.abs(l) > hw + r || p.y > top) return;
      const up = top - p.y, side = hw + r - Math.abs(l), end = hl + r - Math.abs(f), q = this.q[i]; let vy = 0;
      if (up < side && up < end) { p.y += up; vy = Math.min(2.5, up * 14); } else if (side < end) { const k = Math.sign(l) * side; p.x += c * k; p.z -= s * k; } else { const k = Math.sign(f) * end; p.x += s * k; p.z += c * k; }
      const long = (this.ride = (this.ride || 0) + STEP / 14) > 0.25, hold = long ? 0.06 : 0.3; if (long) { const o = (this.off ||= Math.sign((this.x - b.x) * c - (this.z - b.z) * s) || 1) * 0.022; p.x += c * o; p.z -= s * o; } // nobody stays on a bonnet for long: slides off to one side
      q.x += (p.x - b.vx * STEP - q.x) * hold; q.z += (p.z - b.vz * STEP - q.z) * hold; if (vy) q.y = p.y - vy * STEP; this.still = 0;
    });
  }
  pose() {
    const { p, r } = this, t = frame(p).multiply(this.bindFrame), rot = r.rot.map((q) => t.clone().multiply(q)), to = (bone, child, a, b) => aim(r, rot, bone, child, p[b].clone().sub(p[a]));
    to('Neck', 'Head', 1, 0); to('L_UpperArm', 'L_Forearm', 2, 3); to('L_Forearm', 'L_Hand', 3, 4); to('R_UpperArm', 'R_Forearm', 5, 6); to('R_Forearm', 'R_Hand', 6, 7); to('L_Thigh', 'L_Calf', 8, 9); to('L_Calf', 'L_Foot', 9, 10); to('R_Thigh', 'R_Calf', 11, 12); to('R_Calf', 'R_Foot', 12, 13);
    const hip = p[8].clone().add(p[11]).multiplyScalar(0.5).sub(this.bindHip.clone().applyQuaternion(t)); this.now = { root: r.id.Pelvis, rot, hip }; this.crowd.write(this.who, this.slot, this.now);
  }
  getUp() {
    if (this.rise >= 0) return; const t = frame(this.p), face = V(0, 0, 1).applyQuaternion(t), up = V(0, 1, 0).applyQuaternion(t), s = face.y > 0 ? -1 : 1; // off the back towards the feet, off the front towards the head
    this.yaw = Math.atan2(up.x * s, up.z * s); this.rise = 0; const k = this.crowd.models[this.who].clips.key, turn = Q().setFromAxisAngle(UP, this.yaw), at = V(this.x - this.ox, this.ground, this.z - this.oz);
    const put = (row) => ({ hip: row.hip.clone().applyQuaternion(turn).add(at), rot: row.rot.map((q) => turn.clone().multiply(q)) }); this.a = this.now; this.b = put(k.crouch); this.c = put(k.idle);
  }
  get standing() { return this.rise >= RISE; }
  #stand() {
    const t = Math.min(1, this.rise / RISE), half = t < 0.6, u = half ? t / 0.6 : (t - 0.6) / 0.4, k = u * u * (3 - 2 * u), [a, b] = half ? [this.a, this.b] : [this.b, this.c];
    this.crowd.write(this.who, this.slot, { root: this.r.id.Pelvis, hip: a.hip.clone().lerp(b.hip, k), rot: a.rot.map((q, i) => q.clone().slerp(b.rot[i], k)) });
  }
  draw(size, tint) { this.crowd.draw(this.who, this.slot, 0, this.ox, 0, this.oz, 0, 0, 1, tint, this); }
  end() { this.crowd.give(this.who, this.slot); }
}
const RISE = 1.25;
