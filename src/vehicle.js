import * as THREE from 'three';
import { CAR, SPEC, VEHICLES } from './world/models.js';
import { STYLES, bodyGeometry, wheelGeometry } from './world/bodywork.js';
import { Dents, dentable } from './damage.js';
import { dent } from './traffic.js';
import { lie, G } from './ground.js';

// Yaw 0 faces +z. Forward = (sin yaw, cos yaw), right = (-cos yaw, sin yaw).
const TOP_REVERSE = 7, GRIP_HAND = 4.2;
// How each kind drives: top speed m/s, pull m/s², sideways grip m/s², wheelbase, track, wheel, steering lock
const DRIVE = {
  car: { top: 31, pull: 5.6, grip: 9.5, base: CAR.base, track: CAR.track, wheel: CAR.wheel, lock: 0.6 }, sedan: { top: 36, pull: 6.1, grip: 9.9, base: 2.6, track: 1.5, wheel: 0.305, lock: 0.56 },
  suv: { top: 33, pull: 5.7, grip: 8.6, base: 2.53, track: 1.56, wheel: 0.345, lock: 0.56 }, auto: { top: 16, pull: 3.1, grip: 7, base: 1.9, track: 1.12, wheel: 0.2, lock: 0.75 },
  bike: { top: 23, pull: 4.8, grip: 8.8, base: 1.25, track: 0.4, wheel: 0.23, lock: 0.62 }, moto: { top: 33, pull: 7.4, grip: 9.4, base: 1.3, track: 0.4, wheel: 0.3, lock: 0.58 },
  police: { top: 36, pull: 6.6, grip: 9.6, base: 2.53, track: 1.56, wheel: 0.345, lock: 0.56 }, bus: { top: 22, pull: 2.6, grip: 6.4, base: 5.3, track: 2.06, wheel: 0.48, lock: 0.62 },
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export class Car {
  constructor(world, mats) {
    this.world = world; this.mats = mats; this.scene = null; this.kind = 'car';
    this.first = this.mesh = buildVehicle(mats, 'car', '#b01217', true); this.color = '#b01217'; this.drive = DRIVE.car; this.up = {}; this.own = 0; this.skill = { top: 1, grip: 1, crash: 1 }; this.base = { color: '#b01217', up: {}, own: 0 };
    this.prev = { x: 0, z: 0, yaw: 0, y: 0, tilt: 0, bank: 0 }; Object.assign(this, { y: 0, vy: 0, tilt: 0, bank: 0, tiltV: 0, bankV: 0, air: 0, depth: 0, ground: 0, wet: 0 });
    this.wheelY = [0, 0, 0, 0]; // FL FR RL RR
    this.spec = SPEC.car; this.dents = this.mesh.dents;
    this.reset();
  }

  get w() { return this.yawRate; }
  set w(v) { this.yawRate = v; }

  reset() {
    this.use({ kind: 'car', mesh: this.first, ...this.base }); this.health = 100; this.lastHit = 0; this.lastDv = 0; this.time = 0; this.dents.repair(); coat(this.mesh, this.color); this.mesh.lamps.lampHead.value = 0.35; this.stolen = false;
    const s = this.world.spawn;
    Object.assign(this, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, yawRate: 0, steer: 0, speed: 0, spin: 0,
      heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, accel: 0, lateral: 0, braking: false, bump: 0 });
    this.wheelY.fill(0); this.settle();
    this.savePrev();
  }

  // Take the wheel of another vehicle. `mesh` when the player has driven it before.
  use({ kind, color, mesh, dents, tag, up, own }) {
    this.tag = tag; this.up = up || {}; this.own = own;
    if (mesh === this.mesh) { this.color = color; this.retune(); return; } if (!mesh) { mesh = buildVehicle(this.mats, kind, color, false); for (const h of dents?.log || []) mesh.dents.hit(...h); }
    mesh.dents ??= this.dents; this.scene?.add(mesh.root); Object.assign(this, { kind, color, mesh, spec: SPEC[kind], drive: DRIVE[kind], dents: mesh.dents }); this.retune();
  }
  // How it drives with these parts, and with this person at the wheel
  retune() {
    const d = DRIVE[this.kind], u = this.up || {}, k = this.skill, e = u.engine || 0, t = u.tyres || 0; this.drive = { ...d, top: d.top * (1 + e * 0.07) * k.top, pull: d.pull * (1 + e * 0.13), grip: d.grip * (1 + t * 0.07) * k.grip, stop: 1 + (u.brakes || 0) * 0.17, take: (1 - (u.armour || 0) * 0.18) * k.crash };
  }
  mend() { this.health = 100; this.lastHit = 0; this.dents.repair(); coat(this.mesh, this.color); this.mesh.lamps.lampHead.value = 0.35; }
  paint(color) { this.color = color; coat(this.mesh, color); }
  takeOver(b) {
    const h = this.world.heightAt(b.x, b.z) - this.world.baseAt(b.x, b.z); this.use({ kind: b.kind, color: b.color, mesh: b.mine, dents: b.dents, tag: b.tag, up: b.up, own: b.own });
    Object.assign(this, { x: b.x, z: b.z, yaw: b.yaw, vx: 0, vz: 0, yawRate: 0, steer: 0, speed: 0, heave: h, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, accel: 0, lateral: 0, bump: 0, lastHit: 0, health: b.health !== undefined ? Math.min(b.health, 100 - b.dmg * 0.9) : Math.max(20, 100 - b.dmg * 0.7), stolen: b.stolen ?? true }); this.wheelY.fill(h); this.settle(); this.savePrev(); this.mesh.lamps.lampHead.value = 0.35;
  }
  // What stays behind on the road when the player takes something else
  leave() {
    const m = this.mesh; m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.lamps.lampBrake.value = 0; for (const w of m.wheels) { w.position.y = this.drive.wheel; w.rotation.y = 0; }
    return { kind: this.kind, color: this.color, tag: this.tag, up: this.up, own: this.own, x: this.x, z: this.z, yaw: this.yaw, mine: this.mesh, dents: this.dents, health: this.health, stolen: this.stolen, mode: 'rest', dmg: 100 - this.health, driven: true };
  }

  savePrev() { const p = this.prev; p.x = this.x; p.z = this.z; p.yaw = this.yaw; p.y = this.y; p.tilt = this.tilt; p.bank = this.bank; }
  settle() { const l = this.#lie(); this.y = l.y; this.tilt = l.pitch; this.bank = this.spec.two ? 0 : l.roll; this.vy = this.tiltV = this.bankV = this.air = this.wet = 0; }
  #lie() { return lie(this.world, this.x, this.z, this.yaw, this.drive.base / 2, this.drive.track / 2); }

  // Up and down: springs hold the car to the land, and it flies when the land drops away faster than it can fall
  #vertical(l, dt) {
    const rise = l.gx * this.vx + l.gz * this.vz; this.vy -= G * dt; const y = this.y + this.vy * dt, gap = y - l.y;
    if (gap > 0.1 || (gap > 0.005 && this.vy - rise > 1.4)) {
      this.y = y; this.air += dt; this.tiltV += (-Math.atan2(this.vy, Math.max(6, Math.abs(this.speed))) * 0.5 - this.tilt) * 1.4 * dt; this.tilt += this.tiltV * dt; this.bank += this.bankV * dt; return;
    }
    const hit = rise - this.vy, flew = this.air; this.y = l.y; this.vy = rise; this.air = 0;
    if (flew > 0.12) { this.heaveV -= Math.min(3.2, hit * 0.4); this.pitchV += (this.tilt - l.pitch) * 3; this.onLand?.(hit); if (hit > 6.5) { const dv = (hit - 6) * 0.8; this.health = Math.max(0, this.health - dv * 5); this.onCrash?.(this.x, this.z, dv); } }
    const k = 1 - Math.exp(-22 * dt), a = this.tilt, b = this.bank; this.tilt += (l.pitch - a) * k; this.bank += ((this.spec.two ? 0 : l.roll) - b) * k; this.tiltV = clamp((this.tilt - a) / dt, -1.5, 1.5); this.bankV = clamp((this.bank - b) / dt, -1, 1);
  }

  // A crash changed the car's speed by dv metres per second, pushing along (nx, nz)
  onHit(x, z, nx, nz, dv) {
    if (dv < 0.9 || (this.lastHit > this.time - 0.12 && dv < this.lastDv * 1.3)) return;
    this.lastHit = this.time; this.lastDv = dv;
    this.health = Math.max(0, this.health - (dv - 0.9) * 3.6 * (this.drive.take ?? 1));
    dent(this, this.dents, x, z, nx, nz, dv);
    const ahead = (x - this.x) * Math.sin(this.yaw) + (z - this.z) * Math.cos(this.yaw);
    if (ahead > 1.3 && dv > 4) this.mesh.lamps.lampHead.value = 0; // headlights smashed
    this.onCrash?.(x, z, dv);
  }

  step(input, dt) {
    this.savePrev(); this.time += dt;
    // A battered engine loses power; a wrecked one stops.
    const power = this.health <= 0 ? 0 : this.health > 45 ? 1 : 0.45 + this.health / 82;
    let sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let f = this.vx * sin + this.vz * cos;   // forward speed
    let r = -this.vx * cos + this.vz * sin;  // sideways speed, right positive
    const f0 = f, abs = Math.abs(f);

    // What is under the wheels: tar, sand, grass or water
    const W = this.world, l = this.#lie(), sf = this.ground = W.surfaceAt(this.x, this.z), wetSand = sf === 1 && this.y < W.sea + 0.75, mu = sf === 0 ? 1 - 0.16 * (W.slick || 0) : sf === 1 ? (wetSand ? 0.8 : 0.58) : 0.7, fly = this.air > 0.04, deep = this.depth = Math.max(0, W.waterAt(this.x, this.z)); this.wet = deep > 0.85 ? this.wet + dt : Math.max(0, this.wet - dt);
    // Steering: less lock at speed, and the wheels take time to turn.
    const { top, pull, grip: hold, base } = this.drive, lock = this.drive.lock / (1 + (abs / 11) ** 1.5) + 0.035;
    this.steer += (input.steer * lock - this.steer) * damp(9, dt);

    // Engine and brakes
    this.braking = false; const drown = this.wet > 0.4, pw = drown ? 0 : power, tug = Math.min(pull, 8.6 * mu), bite = 9.5 * mu * (this.drive.stop ?? 1); if (fly) input = { ...input, gas: 0, brake: 0, hand: 0 };
    const slow = (a) => { if (fly) return; f -= Math.sign(f) * Math.min(Math.abs(f), a * dt); };
    if (input.brake && f > 0.4) { slow(bite * input.brake); this.braking = true; }
    else if (input.brake && pw) f = Math.max(-TOP_REVERSE * (this.spec.two ? 0.3 : 1), f - 3.2 * input.brake * dt);
    else if (input.gas && f < -0.4) { slow(bite); this.braking = true; }
    else if (input.gas && pw) f += tug * input.gas * pw * Math.max(0, 1 - (Math.max(0, f) / top) ** 1.6 * 0.97) * dt;
    else slow(1.1);
    if (input.hand) { slow(5); this.braking = true; }
    slow(0.0012 * f * f); if (sf === 1) slow((wetSand ? 0.4 : 1.5) + abs * 0.045); else if (sf === 2) slow(0.5 + abs * 0.03);
    if (deep > 0.05) { const d = Math.min(1.5, deep) * (0.5 + abs * 0.32); slow(d); r *= Math.exp(-deep * 1.2 * dt); if (abs > 3) this.onSplash?.(deep, dt); }
    // The slope pulls downhill, along the car and across it
    if (!fly) { const e = (l.gx * sin + l.gz * cos), q = -l.gx * cos + l.gz * sin, hold = Math.abs(f) < 0.25 && !input.gas && (Math.abs(e) * G < (input.hand || input.brake ? 7 * mu : 1.1)); if (!hold) f -= G * e / Math.sqrt(1 + e * e) * dt; r -= G * q / Math.sqrt(1 + q * q) * dt; }

    // Sideways grip kills the slide, up to what the tyres can hold.
    const grip = fly ? 0 : (input.hand ? GRIP_HAND : hold) * mu; this.slip = Math.abs(r);
    r -= clamp(r * 12 * dt, -grip * dt, grip * dt);

    // Turning, capped by grip so the car runs wide instead of spinning.
    const cap = (input.hand ? 14 : hold) * mu / Math.max(Math.abs(f), 2);
    const want = clamp(f * Math.tan(this.steer) / base, -cap, cap);
    if (!fly) this.yawRate += (-want - this.yawRate) * damp((input.hand ? 5 : 10) * mu, dt);
    this.lateral += (want * f - this.lateral) * damp(8, dt);
    this.accel += ((f - f0) / dt - this.accel) * damp(8, dt);

    this.vx = f * sin - r * cos; this.vz = f * cos + r * sin;
    this.yaw += this.yawRate * dt;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.#collide(); this.#vertical(this.#lie(), dt);

    sin = Math.sin(this.yaw); cos = Math.cos(this.yaw);
    this.speed = this.vx * sin + this.vz * cos;
    if (sf && !fly && Math.abs(this.speed) + (input.gas ? 3 : 0) > 4) this.onDust?.(sf, Math.abs(this.speed), dt);
    this.spin += (this.speed / this.drive.wheel) * dt * (input.hand ? 0.1 : 1);
    this.#suspension(sin, cos, dt);
  }

  #collide() {
    this.bump *= 0.9; const HIT_R = this.spec.hw * 0.977;
    for (const o of this.spec.offs) {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      this.world.collision.circle(this.x + sin * o, this.z + cos * o, HIT_R, (nx, nz, depth) => {
        this.x += nx * depth; this.z += nz * depth;
        const vn = this.vx * nx + this.vz * nz;
        if (vn >= 0) return;
        this.vx -= 1.2 * vn * nx; this.vz -= 1.2 * vn * nz;       // small bounce
        const tx = -nz, tz = nx, vt = this.vx * tx + this.vz * tz; // scrape
        const loss = clamp(vt, vn * 0.25, -vn * 0.25);
        this.vx -= loss * tx; this.vz -= loss * tz;
        // A hit ahead of or behind the middle turns the car along the wall.
        const arm = o * (cos * nx - sin * nz);
        this.yawRate = clamp(this.yawRate - vn * arm * 0.22, -2.5, 2.5);
        this.bump = Math.max(this.bump, -vn);
        this.onHit(this.x + Math.sin(this.yaw) * o - nx * HIT_R, this.z + Math.cos(this.yaw) * o - nz * HIT_R, nx, nz, -1.2 * vn);
      });
    }
  }

  #suspension(sin, cos, dt) {
    const w = this.wheelY, k = damp(28, dt), { base: WHEELBASE, track: TRACK } = this.drive;
    for (let i = 0; i < 4; i++) {
      const fo = i < 2 ? WHEELBASE / 2 : -WHEELBASE / 2, ro = i % 2 ? TRACK / 2 : -TRACK / 2;
      const x = this.x + sin * fo - cos * ro, z = this.z + cos * fo + sin * ro, rough = this.ground ? Math.sin(x * 1.9 + z * 0.7) * Math.sin(z * 1.7 - x * 0.6) * (this.ground === 2 ? 0.035 : 0.018) * Math.min(1, Math.abs(this.speed) / 5) : 0, h = this.air > 0.04 ? -0.11 : this.world.flat(x, z) ? this.world.heightAt(x, z) : rough;
      w[i] += (h - w[i]) * k;
    }
    const spring = (p, v, target) => {
      this[v] += ((target - this[p]) * 170 - this[v] * 15) * dt;
      this[p] += this[v] * dt;
    };
    spring('heave', 'heaveV', (w[0] + w[1] + w[2] + w[3]) / 4);
    spring('pitch', 'pitchV', (w[2] + w[3] - w[0] - w[1]) / 2 / WHEELBASE - this.accel * 0.0045);
    spring('roll', 'rollV', this.spec.two ? clamp(this.lateral * 0.07, -0.7, 0.7) : (w[0] + w[2] - w[1] - w[3]) / 2 / TRACK - this.lateral * 0.0055); // two-wheelers lean into the bend
  }

  render(alpha) {
    const m = this.mesh, p = this.prev;
    m.root.position.set(p.x + (this.x - p.x) * alpha, p.y + (this.y - p.y) * alpha, p.z + (this.z - p.z) * alpha);
    m.root.rotation.set(p.tilt + (this.tilt - p.tilt) * alpha, p.yaw + (this.yaw - p.yaw) * alpha, p.bank + (this.bank - p.bank) * alpha);
    m.body.position.y = this.heave;
    m.body.rotation.set(this.pitch, 0, this.fallen ? 1.32 : this.roll); if (this.fallen) m.body.position.y += 0.2;
    m.wheels.forEach((w, i) => {
      w.position.y = this.drive.wheel + this.wheelY[i];
      w.rotation.y = i < 2 ? -this.steer : 0;
      w.children[0].rotation.x = this.spin;
    });
    m.lamps.lampBrake.value = this.braking ? 1 : 0;
  }
}

const moulds = {}; // body shapes are cut fine once and copied after that
function buildVehicle(mats, kind, color, own) {
  const root = new THREE.Group(), body = new THREE.Group(), mat = mats.drivable(kind, own), d = DRIVE[kind], skinned = !!STYLES[kind]; root.add(body); root.rotation.order = 'YXZ';
  const add = (parent, g) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const mould = moulds[kind] ??= skinned ? dentable(bodyGeometry(kind, 2), 0.2) : dentable(VEHICLES[kind](), 0.34), shape = mould.clone(), c = shape.attributes.color, painted = [];
  for (let i = 0; i < c.count; i++) if (skinned || Math.min(c.getX(i), c.getY(i), c.getZ(i)) > 0.999) painted.push(i); coat({ shell: [shape], painted }, color);
  add(body, shape); const wheel = skinned && wheelGeometry(kind);
  const wheels = skinned ? [0, 1, 2, 3].map((i) => {
    const hub = new THREE.Group(), spin = new THREE.Group(); add(spin, wheel); hub.add(spin);
    hub.position.set((i % 2 ? -1 : 1) * d.track / 2, d.wheel, i < 2 ? STYLES[kind].axle[0] : STYLES[kind].axle[1]); root.add(hub); return hub;
  }) : [];

  return { root, body, wheels, lamps: mat.userData.lamps || { lampHead: {}, lampBrake: {} }, shell: [shape], painted, dents: new Dents([shape]) };
}
function coat(m, color) { const c = m.shell[0].attributes.color, k = new THREE.Color(color); for (const i of m.painted) c.setXYZ(i, k.r * 0.998, k.g * 0.998, k.b * 0.998); c.needsUpdate = true; }
