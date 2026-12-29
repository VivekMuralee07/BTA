import * as THREE from 'three';
import { joints } from './world/people.js';
import { MOVES } from './fight.js';

// A body in a fight. Its pose is worked out live, in layers: the arms and trunk
// from the fighting moves, the legs from real steps matched to the ground
// covered, then the give of head and trunk when a blow lands (damped springs),
// and last the fist or foot is guided to where the other person really is.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), T = Q(), E = new THREE.Euler();
const LEGS = ['L_Thigh', 'L_Calf', 'L_Foot', 'L_Toe0', 'R_Thigh', 'R_Calf', 'R_Foot', 'R_Toe0'];

export class Body {
  static start(crowd, who, clip, t) { if (!crowd.models[who].rig) return null; const slot = crowd.take(who); return slot < 0 ? null : new Body(crowd, who, slot, clip, t); }
  constructor(crowd, who, slot, clip, t) {
    const m = crowd.models[who]; Object.assign(this, { crowd, who, slot, r: m.rig, phase: 0, idle: 0, breath: Math.random() * 6, head: [0, 0, 0, 0], trunk: [0, 0, 0, 0], twist: [0, 0] });
    this.under = m.under ??= m.rig.up.map((_, i) => m.rig.up.map((_, k) => { while (k >= 0) { if (k === i) return true; k = m.rig.up[k]; } return false; }));
    this.last = this.#copy(m.rows[this.#index(m, m.clips[clip] ? clip : 'idle', t)[0]]);
  }
  #copy(row) { return { root: row.root, hip: row.hip.clone(), rot: row.rot.map((q) => q.clone()) }; }
  #index(m, clip, t) { const c = m.clips[clip], f = Math.max(0, t * 30), a = Math.floor(f); return c.once ? [c.at + Math.min(c.n - 1, a), c.at + Math.min(c.n - 1, a + 1), f - a] : [c.at + a % c.n, c.at + (a + 1) % c.n, f - a]; }
  #turn(rot, bone, x, y, z) { const i = this.r.id[bone]; if (i === undefined) return; T.setFromEuler(E.set(x, y, z, 'YXZ')); rot.forEach((q, k) => { if (this.under[i][k]) q.premultiply(T); }); }
  #point(rot, bone, child, dir, w) { const i = this.r.id[bone], now = this.r.off[this.r.id[child]].clone().normalize().applyQuaternion(rot[i]), t = Q().setFromUnitVectors(now, dir.normalize()); t.slerp(Q(), 1 - w); rot.forEach((q, k) => { if (this.under[i][k]) q.premultiply(t); }); }

  // A blow: which way it pushes in the body's own directions, how hard, how high
  jolt(ahead, side, power, high) { const up = high > 1.3, p = power * (up ? 1 : 0.45); this.head[1] += ahead * p * 9; this.head[3] += side * p * 9; this.trunk[1] += ahead * power * (up ? 2.6 : -4.5); this.trunk[3] += side * power * 3; this.twist[1] += (side || (Math.random() - 0.5)) * power * 7; }

  // who: { act, clip, t, yaw, size }. vf, vl: speed ahead and to the left. foe: { x, z, y } or null
  update(dt, w, vf, vl, foe) {
    const m = this.crowd.models[this.who], { r } = this, act = w.act, [a, b, u] = this.#index(m, act ? act.name : w.clip, act ? act.t : w.t), A = m.rows[a], B = m.rows[b];
    const now = { root: A.root, hip: A.hip.clone().lerp(B.hip, u), rot: A.rot.map((q, i) => q.clone().slerp(B.rot[i], u)) }, rot = now.rot, speed = Math.hypot(vf, vl); this.breath += dt * (1.8 + (1 - (w.st ?? 100) / 100) * 5);
    // Legs that step as far as the body moves
    const kicking = act && MOVES[act.name]?.foot, step = kicking ? 0 : Math.min(1, speed / 0.7);
    if (step > 0.05 && w.clip !== 'run' && w.clip !== 'walk') {
      const c = m.clips.walk; this.phase = (this.phase + dt * 30 * (speed / c.speed) * (vf < -0.1 ? -1 : 1) * 1.35 + c.n * 9) % c.n; const k = Math.floor(this.phase), W = m.rows[c.at + k], X = m.rows[c.at + (k + 1) % c.n], f = this.phase - k, swing = Math.atan2(vl, Math.abs(vf) + 0.25) * 0.55 * (vf < -0.1 ? -1 : 1);
      T.setFromEuler(E.set(0, swing, 0)); const turn = T.clone(); for (const n of LEGS) { const i = r.id[n]; if (i !== undefined) rot[i].slerp(W.rot[i].clone().slerp(X.rot[i], f).premultiply(turn), step * 0.85); }
      const at = joints(r, now), low = Math.min(at[r.id.L_Foot].y, at[r.id.R_Foot].y); now.hip.y += r.at[r.id.L_Foot].y - low;
    }
    // Springs: the head snaps and comes back, the trunk gives
    const spring = (s, k, c) => { for (const i of [0, 2]) { s[i + 1] += (-k * s[i] - c * s[i + 1]) * dt; s[i] = Math.max(-0.9, Math.min(0.9, s[i] + s[i + 1] * dt)); } }; const n = Math.max(1, Math.ceil(dt / 0.012)); const full = dt; dt /= n; for (let i = 0; i < n; i++) { spring(this.head, 210, 15); spring(this.trunk, 120, 12); this.twist[1] += (-90 * this.twist[0] - 11 * this.twist[1]) * dt; this.twist[0] += this.twist[1] * dt; } dt = full;
    const puff = Math.sin(this.breath) * 0.02; this.#turn(rot, 'Spine', this.trunk[0] + puff, this.twist[0] * 0.5, -this.trunk[2]); this.#turn(rot, 'Spine2', this.trunk[0] * 0.5 + puff, this.twist[0] * 0.5, -this.trunk[2] * 0.4); this.#turn(rot, 'Neck', this.head[0] - puff, this.twist[0] * 0.5, -this.head[2]);
    // Bring the fist or foot to its mark
    const mv = act && MOVES[act.name]; if (mv && foe) {
      const off = act.t - act.hit, k = Math.max(0, 1 - Math.abs(off) / (off < 0 ? 0.11 : 0.1)); if (k > 0) { const s = Math.sin(w.yaw), c = Math.cos(w.yaw), dx = foe.x - w.x, dz = foe.z - w.z, mark = V(dx * c - dz * s, mv.high + (foe.y ?? 0) - (w.y ?? 0), dx * s + dz * c); if (mark.z > 0.3) { const at = joints(r, now), L = mv.limb, F = mv.foot, [p, q, e] = L ? [`${L}_UpperArm`, `${L}_Forearm`, `${L}_Hand`] : [`${F}_Thigh`, `${F}_Calf`, `${F}_Foot`]; const full2 = mark.clone().sub(at[r.id[p]]); if (mv.side) this.#point(rot, p, q, full2.clone().setX(full2.x + 0.35), k * 0.6); else this.#point(rot, p, q, full2.clone(), k * 0.8); this.#point(rot, q, e, mark.clone().sub(joints(r, now)[r.id[q]]), k * 0.85); } }
    }
    const k = 1 - Math.exp(-(act ? 34 : 18) * dt); this.last.hip.lerp(now.hip, k); this.last.rot.forEach((q, i) => q.slerp(rot[i], k)); this.crowd.write(this.who, this.slot, this.last);
  }
  end() { this.crowd.give(this.who, this.slot); }
}
