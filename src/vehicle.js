import * as THREE from 'three';
import { CAR, SPEC, VEHICLES } from './world/models.js';
import { STYLES, bodyGeometry, wheelGeometry } from './world/bodywork.js';
import { Dents, dentable } from './damage.js';
import { dent } from './traffic.js';

// Yaw 0 faces +z. Forward = (sin yaw, cos yaw), right = (-cos yaw, sin yaw).
const TOP_REVERSE = 7, GRIP_HAND = 4.2;
// How each kind drives: top speed m/s, pull m/s², sideways grip m/s², wheelbase, track, wheel, steering lock
const DRIVE = {
  car: { top: 31, pull: 5.6, grip: 9.5, base: CAR.base, track: CAR.track, wheel: CAR.wheel, lock: 0.6 }, sedan: { top: 36, pull: 6.1, grip: 9.9, base: 2.6, track: 1.5, wheel: 0.305, lock: 0.56 },
  suv: { top: 33, pull: 5.7, grip: 8.6, base: 2.53, track: 1.56, wheel: 0.345, lock: 0.56 }, auto: { top: 16, pull: 3.1, grip: 7, base: 1.9, track: 1.12, wheel: 0.2, lock: 0.75 },
  bike: { top: 23, pull: 4.8, grip: 8.8, base: 1.25, track: 0.4, wheel: 0.23, lock: 0.62 }, moto: { top: 33, pull: 7.4, grip: 9.4, base: 1.3, track: 0.4, wheel: 0.3, lock: 0.58 },
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export class Car {
  constructor(world, mats) {
    this.world = world; this.mats = mats; this.scene = null; this.kind = 'car';
    this.first = this.mesh = buildVehicle(mats, 'car', '#b01217', true); this.color = '#b01217'; this.drive = DRIVE.car;
    this.prev = { x: 0, z: 0, yaw: 0 };
    this.wheelY = [0, 0, 0, 0]; // FL FR RL RR
    this.spec = SPEC.car; this.dents = this.mesh.dents;
    this.reset();
  }

  get w() { return this.yawRate; }
  set w(v) { this.yawRate = v; }

  reset() {
    this.use({ kind: 'car', color: '#b01217', mesh: this.first }); this.health = 100; this.lastHit = 0; this.lastDv = 0; this.time = 0; this.dents.repair(); this.mesh.lamps.lampHead.value = 0.35; this.stolen = false;
    const s = this.world.spawn;
    Object.assign(this, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, yawRate: 0, steer: 0, speed: 0, spin: 0,
      heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, accel: 0, lateral: 0, braking: false, bump: 0 });
    this.wheelY.fill(0);
    this.savePrev();
  }

  // Take the wheel of another vehicle. `mesh` when the player has driven it before.
  use({ kind, color, mesh, dents }) {
    if (mesh === this.mesh) return; if (!mesh) { mesh = buildVehicle(this.mats, kind, color, false); for (const h of dents?.log || []) mesh.dents.hit(...h); }
    mesh.dents ??= this.dents; this.scene?.add(mesh.root); Object.assign(this, { kind, color, mesh, spec: SPEC[kind], drive: DRIVE[kind], dents: mesh.dents });
  }
  takeOver(b) {
    const h = this.world.heightAt(b.x, b.z); this.use({ kind: b.kind, color: b.color, mesh: b.mine, dents: b.dents });
    Object.assign(this, { x: b.x, z: b.z, yaw: b.yaw, vx: 0, vz: 0, yawRate: 0, steer: 0, speed: 0, heave: h, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, accel: 0, lateral: 0, bump: 0, lastHit: 0, health: b.health !== undefined ? Math.min(b.health, 100 - b.dmg * 0.9) : Math.max(20, 100 - b.dmg * 0.7), stolen: b.stolen ?? true }); this.wheelY.fill(h); this.savePrev(); this.mesh.lamps.lampHead.value = 0.35;
  }
  // What stays behind on the road when the player takes something else
  leave() {
    const m = this.mesh; m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.lamps.lampBrake.value = 0; for (const w of m.wheels) { w.position.y = this.drive.wheel; w.rotation.y = 0; }
    return { kind: this.kind, color: this.color, x: this.x, z: this.z, yaw: this.yaw, mine: this.mesh, dents: this.dents, health: this.health, stolen: this.stolen, mode: 'rest', dmg: 100 - this.health, driven: true };
  }

  savePrev() { this.prev.x = this.x; this.prev.z = this.z; this.prev.yaw = this.yaw; }

  // A crash changed the car's speed by dv metres per second, pushing along (nx, nz)
  onHit(x, z, nx, nz, dv) {
    if (dv < 0.9 || (this.lastHit > this.time - 0.12 && dv < this.lastDv * 1.3)) return;
    this.lastHit = this.time; this.lastDv = dv;
    this.health = Math.max(0, this.health - (dv - 0.9) * 3.6);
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

    // Steering: less lock at speed, and the wheels take time to turn.
    const { top, pull, grip: hold, base } = this.drive, lock = this.drive.lock / (1 + (abs / 11) ** 1.5) + 0.035;
    this.steer += (input.steer * lock - this.steer) * damp(9, dt);

    // Engine and brakes
    this.braking = false;
    const slow = (a) => { f -= Math.sign(f) * Math.min(Math.abs(f), a * dt); };
    if (input.brake && f > 0.4) { slow(9.5 * input.brake); this.braking = true; }
    else if (input.brake && power) f = Math.max(-TOP_REVERSE * (this.spec.two ? 0.3 : 1), f - 3.2 * input.brake * dt);
    else if (input.gas && f < -0.4) { slow(9.5); this.braking = true; }
    else if (input.gas && power) f += pull * input.gas * power * Math.max(0, 1 - (Math.max(0, f) / top) ** 1.6 * 0.97) * dt;
    else slow(1.1);
    if (input.hand) { slow(5); this.braking = true; }
    slow(0.0012 * f * f);

    // Sideways grip kills the slide, up to what the tyres can hold.
    const grip = input.hand ? GRIP_HAND : hold; this.slip = Math.abs(r);
    r -= clamp(r * 12 * dt, -grip * dt, grip * dt);

    // Turning, capped by grip so the car runs wide instead of spinning.
    const cap = (input.hand ? 14 : hold) / Math.max(Math.abs(f), 2);
    const want = clamp(f * Math.tan(this.steer) / base, -cap, cap);
    this.yawRate += (-want - this.yawRate) * damp(input.hand ? 5 : 10, dt);
    this.lateral += (want * f - this.lateral) * damp(8, dt);
    this.accel += ((f - f0) / dt - this.accel) * damp(8, dt);

    this.vx = f * sin - r * cos; this.vz = f * cos + r * sin;
    this.yaw += this.yawRate * dt;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.#collide();

    sin = Math.sin(this.yaw); cos = Math.cos(this.yaw);
    this.speed = this.vx * sin + this.vz * cos;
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
      const h = this.world.heightAt(this.x + sin * fo - cos * ro, this.z + cos * fo + sin * ro);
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
    m.root.position.set(p.x + (this.x - p.x) * alpha, 0, p.z + (this.z - p.z) * alpha);
    m.root.rotation.y = p.yaw + (this.yaw - p.yaw) * alpha;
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
  const mould = moulds[kind] ??= skinned ? dentable(bodyGeometry(kind, 2), 0.2) : dentable(VEHICLES[kind](), 0.34), shape = mould.clone(), c = shape.attributes.color, paint = new THREE.Color(color);
  for (let i = 0; i < c.count; i++) if (skinned || Math.min(c.getX(i), c.getY(i), c.getZ(i)) > 0.999) c.setXYZ(i, paint.r * 0.998, paint.g * 0.998, paint.b * 0.998);
  add(body, shape); const wheel = skinned && wheelGeometry(kind);
  const wheels = skinned ? [0, 1, 2, 3].map((i) => {
    const hub = new THREE.Group(), spin = new THREE.Group(); add(spin, wheel); hub.add(spin);
    hub.position.set((i % 2 ? -1 : 1) * d.track / 2, d.wheel, i < 2 ? STYLES[kind].axle[0] : STYLES[kind].axle[1]); root.add(hub); return hub;
  }) : [];

  return { root, body, wheels, lamps: mat.userData.lamps || { lampHead: {}, lampBrake: {} }, shell: [shape], dents: new Dents([shape]) };
}
