import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR, SPEC, carParts, wheelParts } from './world/models.js';
import { Dents, dentable } from './damage.js';
import { dent } from './traffic.js';

// Yaw 0 faces +z. Forward = (sin yaw, cos yaw), right = (-cos yaw, sin yaw).
const WHEELBASE = CAR.base, TRACK = CAR.track, WHEEL_R = CAR.wheel;
const HIT_R = 0.84, HIT_OFFSETS = [1.18, 0, -1.18];
const TOP = 31, TOP_REVERSE = 7;   // m/s
const GRIP = 9.5, GRIP_HAND = 4.2; // m/s² of sideways grip
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export class Car {
  constructor(world) {
    this.world = world;
    this.mesh = buildCar();
    this.prev = { x: 0, z: 0, yaw: 0 };
    this.wheelY = [0, 0, 0, 0]; // FL FR RL RR
    this.spec = SPEC.car; this.dents = new Dents(this.mesh.shell);
    this.reset();
  }

  get w() { return this.yawRate; }
  set w(v) { this.yawRate = v; }

  reset() {
    this.health = 100; this.lastHit = 0; this.lastDv = 0; this.time = 0; this.dents.repair(); this.mesh.lamp.emissiveIntensity = 0.5;
    const s = this.world.spawn;
    Object.assign(this, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, yawRate: 0, steer: 0, speed: 0, spin: 0,
      heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, accel: 0, lateral: 0, braking: false, bump: 0 });
    this.wheelY.fill(0);
    this.savePrev();
  }

  savePrev() { this.prev.x = this.x; this.prev.z = this.z; this.prev.yaw = this.yaw; }

  // A crash changed the car's speed by dv metres per second, pushing along (nx, nz)
  onHit(x, z, nx, nz, dv) {
    if (dv < 0.9 || (this.lastHit > this.time - 0.12 && dv < this.lastDv * 1.3)) return;
    this.lastHit = this.time; this.lastDv = dv;
    this.health = Math.max(0, this.health - (dv - 0.9) * 3.6);
    dent(this, this.dents, x, z, nx, nz, dv);
    const ahead = (x - this.x) * Math.sin(this.yaw) + (z - this.z) * Math.cos(this.yaw);
    if (ahead > 1.3 && dv > 4) this.mesh.lamp.emissiveIntensity = 0; // headlights smashed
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
    const lock = 0.6 / (1 + (abs / 11) ** 1.5) + 0.035;
    this.steer += (input.steer * lock - this.steer) * damp(9, dt);

    // Engine and brakes
    this.braking = false;
    const slow = (a) => { f -= Math.sign(f) * Math.min(Math.abs(f), a * dt); };
    if (input.brake && f > 0.4) { slow(9.5); this.braking = true; }
    else if (input.brake && power) f = Math.max(-TOP_REVERSE, f - 3.2 * dt);
    else if (input.gas && f < -0.4) { slow(9.5); this.braking = true; }
    else if (input.gas && power) f += 5.6 * power * Math.max(0, 1 - (Math.max(0, f) / TOP) ** 1.6 * 0.97) * dt;
    else slow(1.1);
    if (input.hand) { slow(5); this.braking = true; }
    slow(0.0012 * f * f);

    // Sideways grip kills the slide, up to what the tyres can hold.
    const grip = input.hand ? GRIP_HAND : GRIP;
    r -= clamp(r * 12 * dt, -grip * dt, grip * dt);

    // Turning, capped by grip so the car runs wide instead of spinning.
    const cap = (input.hand ? 14 : GRIP) / Math.max(Math.abs(f), 2);
    const want = clamp(f * Math.tan(this.steer) / WHEELBASE, -cap, cap);
    this.yawRate += (-want - this.yawRate) * damp(input.hand ? 5 : 10, dt);
    this.lateral += (want * f - this.lateral) * damp(8, dt);
    this.accel += ((f - f0) / dt - this.accel) * damp(8, dt);

    this.vx = f * sin - r * cos; this.vz = f * cos + r * sin;
    this.yaw += this.yawRate * dt;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.#collide();

    sin = Math.sin(this.yaw); cos = Math.cos(this.yaw);
    this.speed = this.vx * sin + this.vz * cos;
    this.spin += (this.speed / WHEEL_R) * dt * (input.hand ? 0.1 : 1);
    this.#suspension(sin, cos, dt);
  }

  #collide() {
    this.bump *= 0.9;
    for (const o of HIT_OFFSETS) {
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
    const w = this.wheelY, k = damp(28, dt);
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
    spring('roll', 'rollV', (w[0] + w[2] - w[1] - w[3]) / 2 / TRACK - this.lateral * 0.0055);
  }

  render(alpha) {
    const m = this.mesh, p = this.prev;
    m.root.position.set(p.x + (this.x - p.x) * alpha, 0, p.z + (this.z - p.z) * alpha);
    m.root.rotation.y = p.yaw + (this.yaw - p.yaw) * alpha;
    m.body.position.y = this.heave;
    m.body.rotation.set(this.pitch, 0, this.roll);
    m.wheels.forEach((w, i) => {
      w.position.y = WHEEL_R + this.wheelY[i];
      w.rotation.y = i < 2 ? -this.steer : 0;
      w.children[0].rotation.x = this.spin;
    });
    m.brakeLight.emissiveIntensity = this.braking ? 2.2 : 0.25;
    m.blob.position.y = 0.03 + Math.max(...this.wheelY);
  }
}

function buildCar() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xb3241a, roughness: 0.42, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0d1418, roughness: 0.04, metalness: 0.4 });
  const black = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.8 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc4c8cb, roughness: 0.3, metalness: 0.85 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 0.5, roughness: 0.15 });
  const brakeLight = new THREE.MeshStandardMaterial({ color: 0x9c0f0f, emissive: 0xff1a10, emissiveIntensity: 0.25, roughness: 0.2 });
  const add = (mat, parent, ...gs) => {
    gs = gs.map((g) => (g.index ? g.toNonIndexed() : g));
    const m = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat);
    m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  // Split into small triangles so the body can crumple; the paint can scrape
  const parts = Object.fromEntries(Object.entries(carParts()).map(([k, list]) => [k, list.map((g) => dentable(g, 0.17))]));
  const whole = (list) => { const g = mergeGeometries(list), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return [g]; };
  paint.vertexColors = true;
  const shell = [[paint, whole(parts.paint)], [glass, parts.glass], [black, parts.black], [lamp, parts.lamp], [brakeLight, parts.brake]].map(([m, l]) => add(m, body, ...l).geometry);

  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#111'; g.font = 'bold 42px sans-serif'; g.textAlign = 'center'; g.fillText('KA 03 NAMMA', 128, 47, 236);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), body, new THREE.PlaneGeometry(0.46, 0.115).translate(0, 0.44, 1.93),
    new THREE.PlaneGeometry(0.46, 0.115).rotateY(Math.PI).translate(0, 0.64, -1.985));

  const { tyre, rim } = wheelParts();
  const wheels = [0, 1, 2, 3].map((i) => {
    const hub = new THREE.Group(), spin = new THREE.Group();
    add(black, spin, tyre); add(silver, spin, rim);
    hub.add(spin);
    hub.position.set((i % 2 ? -1 : 1) * TRACK / 2, WHEEL_R, (i < 2 ? 1 : -1) * WHEELBASE / 2);
    root.add(hub); return hub;
  });

  // Soft dark patch that stands in for a shadow on Low graphics.
  const b = document.createElement('canvas'); b.width = b.height = 64;
  const bg = b.getContext('2d'), grad = bg.createRadialGradient(32, 32, 8, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,.65)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  bg.fillStyle = grad; bg.fillRect(0, 0, 64, 64);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(b), transparent: true, depthWrite: false }));
  root.add(blob);
  return { root, body, wheels, brakeLight, blob, lamp, shell };
}
