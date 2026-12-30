import * as THREE from 'three';
import { CAST } from './world/people.js';
import { Venues, PLACES } from './world/venues.js';
import { Interiors } from './world/interiors.js';

// What goes on inside the pub, the mall, on the beach and at the viewpoint:
// the people there, and everything the player can do.
const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)], $ = (id) => document.getElementById(id);
const LABEL = { sit: 'Sit', drink: 'Order a drink', eat: 'Eat', dance: 'Dance', darts: 'Play darts', outfit: 'Try clothes', music: 'Next song', lie: 'Lie down', ball: 'Kick', trim: 'Haircut' }, PRICE = { drink: 150, eat: 60, trim: 200, outfit: 0 }, HOME = ['duplex1', 'duplex2', 'home1', 'home2'];
const FOOD = ['You had a masala dosa', 'You had filter coffee and a bun', 'You had idli and vada', 'You had a glass of mosambi juice', 'You had hot chai and biscuits'], ROUND = ['Cheers!', 'One more down. Steady now', 'The room begins to sway', 'Perhaps a glass of water next'];
const CLOTHES = [['White', '#ffffff'], ['Maroon', '#d98a86'], ['Mustard', '#f0cf7e'], ['Peacock blue', '#8fc4dd'], ['Leaf green', '#a8d6a0'], ['Lilac', '#cdb4e6'], ['Charcoal', '#8b8f96']];

export class Places {
  constructor(world, scene, foot, walkers, sound, say, mats) {
    Object.assign(this, { world, foot, walkers, sound, say, low: false, song: 0, venues: new Venues(world, scene, sound), ball: new Ball(world, scene, sound), darts: null, look: 0 });
    this.rooms = new Interiors(world, this.venues, scene, mats); this.rooms.onEnter = (v) => this.heist?.enter(v); this.rooms.onLeave = (v) => { this.#folk(v, false); this.heist?.leave(v); }; this.rooms.onDoor = () => sound.latch(); foot.rooms = walkers.rooms = this.rooms;
    this.venues.onReady = (v) => { if (v.name === 'shack') { const s = v.spots.find((q) => q.kind === 'ball'); this.ball.put(s.x, s.z); v.spots = v.spots.filter((q) => q !== s); } };
  }
  get list() { return PLACES; }

  // The people of a place come and go with the player
  #folk(v, here) {
    const L = this.walkers.list; if (this.claims?.has(v)) here = false; if (here === !!v.filled) return; v.filled = here;
    if (!here) { for (const w of L) if (w.post?.v === v) w.over = true; return; }
    v.folk.forEach((s, i) => {
      if ((this.low && !s.staff && i % 2) || R() > (s.chance ?? 1)) return; const men = s.who === 'men', who = s.guard ? CAST.cop : pick(men ? CAST.men : CAST.women), clips = this.walkers.crowd.models[who].clips, clip = s.clip === 'dance' && R() < 0.5 ? 'dance2' : s.clip === 'sit2' && !s.up && R() < 0.35 ? 'sit' : s.clip, y = s.drop ? this.world.footAt(s.x, s.z) : v.y + (s.lv ? v.head.info.up : 0);
      L.push({ who, path: this.walkers.paths[0], s: 0, dir: 1, off: 0, x: s.x, z: s.z, y, up: s.up || 0, yaw: s.yaw, t: R() * 9, size: 0.93 + R() * 0.1, tint: this.walkers.tint(), mode: 'post', clip, wait: 0, fixed: true, natural: clips.walk.speed, pace: clips.walk.speed, hp: 100, brave: men ? R() < 0.7 : R() < 0.35, tough: !!s.guard || R() < 0.35, lv: s.lv || 0, staff: !!s.staff, guards: s.guard, post: { v, x: s.x, z: s.z, yaw: s.yaw, clip, up: s.up || 0, y } });
    });
  }

  // What the player could do right here
  option() { const a = this.#mine(), b = this.extra?.(); return b && this.foot.active && !this.foot.rag && !this.foot.busy && !this.foot.doing && !this.darts && !this.heist?.lock && (!a || b.d < a.d) ? b : a; }
  #mine() {
    const f = this.foot; if (!f.active || f.rag || f.busy || f.swim || f.fighting && !f.doing) return null; if (this.darts) return { label: 'Throw', kind: 'throw' }; if (this.heist?.lock) return { label: 'Now!', kind: 'vault', s: this.heist.lock.s, v: this.heist.here, offer: {} }; if (f.doing) return { label: 'Stop', kind: 'stop' };
    let best = null, bd = 1.25; const b = this.ball; if (b.live && Math.hypot(b.x - f.x, b.z - f.z) < 1.5 && Math.abs(b.y - f.y) < 1.6) { best = { label: 'Kick', kind: 'ball', d: 0 }; bd = 0.4; }
    for (const v of this.venues.near(f.x, f.z, 75)) for (const s of v.spots || []) { if (Math.abs(s.y - f.y) > 1.3) continue; const offer = this.heist?.offer(s, v); if (offer === null) continue; const d = Math.hypot(s.x - f.x, s.z - f.z) - (s.kind === 'sit' || s.kind === 'lie' ? 0 : 0.35); if (d < bd && !this.walkers.list.some((w) => !w.rag && Math.hypot(w.x - s.x, w.z - s.z) < 0.35)) { bd = d; best = { label: offer?.label || LABEL[s.kind], kind: s.kind, s, v, d, offer }; } } return best;
  }

  use(o, aim) {
    if (o.run) { o.run(); return; }
    const f = this.foot, s = o.s, go = (clip, end, more = {}) => { f.vx = f.vz = f.v = 0; f.act = null; f.doing = { clip, end, yaw: s.yaw, ...more }; };
    if (o.offer) { if (!o.offer.time) { this.heist.use(s, o.v); return; } go(o.kind === 'key' ? 'force' : 'force', o.offer.time * (1 + f.drunk * 0.1), { job: 1, after: () => this.heist.done(s, o.v) }); return; }
    const price = o.v?.site && HOME.includes(o.v.name) ? 0 : PRICE[o.kind]; if (price && !this.heist.pay(price)) return;
    if (o.kind === 'trim') { go('sit2', 5, { out: [f.x, f.z], after: () => { f.hp = f.st = 100; this.sound.bell(); this.say('A fresh haircut and a head massage. You feel new'); } }); return; }
    if (o.kind === 'throw') return this.#throw(); if (o.kind === 'stop') { f.rise(); return; }
    if (o.kind === 'ball') { this.ball.kick(Math.sin(aim), Math.cos(aim), 7.5 + f.v * 0.8); f.kickAt = 0; f.doing = { clip: 'lowkick', end: 0.55, yaw: aim }; return; }
    if (o.kind === 'sit') { go('sit2', 1e9, { up: s.up || 0, out: [f.x, f.z], rest: 1 }); f.x = f.px = s.x; f.z = f.pz = s.z; return; }
    if (o.kind === 'lie') { go('lie', 1e9, { up: 0.42, lay: -1.32, out: [f.x, f.z], rest: 1 }); f.x = f.px = s.x; f.z = f.pz = s.z; return; }
    if (o.kind === 'drink') { this.sound.pour(); go('drink', 4.2, { glass: 1, after: () => { f.drunk = Math.min(6, f.drunk + 1); f.hp = Math.min(100, f.hp + 8); this.say(ROUND[Math.min(3, Math.floor(f.drunk) - 1)] || ROUND[0]); } }); return; }
    if (o.kind === 'eat') { this.sound.pour(); go('drink', 4.2, { glass: 1, after: () => { f.hp = f.st = 100; f.drunk = Math.max(0, f.drunk - 1); this.say(pick(FOOD)); } }); return; }
    if (o.kind === 'dance') { go(R() < 0.5 ? 'dance' : 'dance2', 1e9); this.say('Move the stick to stop dancing'); return; }
    if (o.kind === 'music') { this.song++; this.sound.door(); this.say('Next song'); return; }
    if (o.kind === 'outfit') { if (this.tailor) { this.tailor(); return; } this.look = (this.look + 1) % CLOTHES.length; const [n, c] = CLOTHES[this.look]; f.tint = new THREE.Color(c); this.say(`${n} it is. Tap again for another`); this.sound.swing(); go('idle', 0.7); return; }
    if (o.kind === 'darts') { go('idle', 1e9); this.darts = { n: 0, sum: 0, t: R() * 9, hits: [], s }; $('darts').hidden = false; }
  }
  // Darts: the aim drifts about; let go when it crosses the middle
  #throw() {
    const d = this.darts; if (d.fly) return; const r = Math.hypot(d.ax, d.ay), n = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5][Math.floor(((Math.atan2(d.ax, -d.ay) / 6.2832 * 20 + 20.5) % 20))], pts = r < 0.05 ? 50 : r < 0.11 ? 25 : r > 1 ? 0 : r > 0.92 ? n * 2 : r > 0.55 && r < 0.63 ? n * 3 : n;
    d.fly = 0.55; d.hits.push([d.ax, d.ay]); d.sum += pts; d.n++; d.last = pts; this.sound.swing(); this.foot.doing = { ...this.foot.doing, clip: 'punchR', t: 0 }; setTimeout(() => this.sound.guard(), 180);
  }
  #board(dt) {
    const d = this.darts; if (!d) return; if (!this.foot.doing || !this.foot.active) { this.darts = null; $('darts').hidden = true; return; } const sway = 1 + this.foot.drunk * 0.35;
    if (d.fly) { d.fly -= dt; if (d.fly <= 0) { d.fly = 0; this.foot.doing.clip = 'idle'; if (d.n === 3) { this.say(d.sum >= 100 ? `${d.sum}! The whole pub cheers` : d.sum >= 50 ? `${d.sum}. Well thrown` : `${d.sum}. Try once more`); if (d.sum >= 50) this.sound.bell(); this.foot.doing = null; this.darts = null; $('darts').hidden = true; return; } } } else d.t += dt;
    d.ax = (Math.sin(d.t * 2.3) * 0.62 + Math.sin(d.t * 3.7 + 1) * 0.3) * sway; d.ay = (Math.cos(d.t * 1.9) * 0.55 + Math.sin(d.t * 4.3) * 0.3) * sway; const c = $('darts'), g = c.getContext('2d'), H = c.width / 2, Q = H * 0.8; g.clearRect(0, 0, H * 2, H * 2); g.fillStyle = '#14110f'; g.beginPath(); g.arc(H, H, H - 2, 0, 7); g.fill();
    for (const [a, b, p, q] of [[1, 0.92, '#b3202a', '#1f7a3d'], [0.92, 0.63, '#16130f', '#e6d8b4'], [0.63, 0.55, '#b3202a', '#1f7a3d'], [0.55, 0.11, '#16130f', '#e6d8b4']]) for (let i = 0; i < 20; i++) { const u = (i - 0.5) * 0.31416 - 1.5708; g.fillStyle = i % 2 ? q : p; g.beginPath(); g.arc(H, H, a * Q, u, u + 0.31416); g.arc(H, H, b * Q, u + 0.31416, u, true); g.fill(); }
    for (const [r, k] of [[0.11, '#1f7a3d'], [0.05, '#b3202a']]) { g.fillStyle = k; g.beginPath(); g.arc(H, H, r * Q, 0, 7); g.fill(); } for (const [x, y] of d.hits) { g.fillStyle = '#ffc93c'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(H + x * Q, H + y * Q, 6, 0, 7); g.fill(); g.stroke(); }
    if (!d.fly) { const x = H + d.ax * Q, y = H + d.ay * Q; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 13, 0, 7); g.moveTo(x - 22, y); g.lineTo(x + 22, y); g.moveTo(x, y - 22); g.lineTo(x, y + 22); g.stroke(); } g.fillStyle = '#fff'; g.font = '700 22px system-ui'; g.textAlign = 'center'; g.fillText(`${d.sum}`, H, 24);
  }

  step(dt, bodies) { this.ball.step(dt, bodies); }
  update(dt, at, playing) {
    const f = this.foot, V = this.venues; V.update(at.x, at.z); this.#board(dt); this.ball.render(at);
    const cops = this.walkers.list.filter((w) => (w.cop || w.mode === 'flee' || w.mode === 'back') && !w.rag); this.rooms.low = this.low; this.rooms.update(dt, at, f.active && !f.rag ? [f, ...cops] : cops, f.active);
    const now = this.rooms.inside; if (now?.site && now !== this.last) { if (this.world.time - (now.seen ?? -99) > 60 || now.seen === undefined) this.say(now.title); now.seen = this.world.time; } this.last = now; this.world.time = (this.world.time || 0) + dt;
    for (const v of V.list) if (v.head) { if (v.site) { this.#folk(v, v.home ? v.inner.visible : v.dist < (v.filled ? 34 : 26)); continue; } const d = Math.hypot(v.at[0] - at.x, v.at[1] - at.z); this.#folk(v, d < (v.filled ? 105 : 80)); }
    const v = V.within(at.x, at.z) || V.near(at.x, at.z, 60).find((q) => q.head?.info.music), inside = V.within(at.x, at.z) === v; this.inside = inside && v ? v : null; let vol = 0; if (v?.head && v.head.info.music) { const d = Math.hypot(v.at[0] - at.x, v.at[1] - at.z); vol = inside ? 1 : v.head.info.open ? 1 / (1 + (d / 14) ** 2) : 0.5 / (1 + (d / 8) ** 2); } if (playing) this.sound.music(v?.head?.info.music, vol, inside || v?.head?.info.open, this.song);
    if (f.doing?.rest) { f.hp = Math.min(100, f.hp + dt * 6); f.drunk = Math.max(0, f.drunk - dt / 25); }
  }
}

// A beach ball that flies, bounces, rolls, floats and is pushed by people and cars
const G = 9.81, r = 0.24;
class Ball {
  constructor(world, scene, sound) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 192; c.height = 64; ['#e63946', '#fdfdfd', '#ffbe0b', '#fdfdfd', '#2a7fff', '#fdfdfd'].forEach((k, i) => { g.fillStyle = k; g.fillRect(i * 32, 0, 32, 64); }); g.fillStyle = '#fdfdfd'; g.fillRect(0, 0, 192, 5); g.fillRect(0, 59, 192, 5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 })); this.mesh.castShadow = true; this.mesh.visible = false; scene.add(this.mesh); Object.assign(this, { world, sound, live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
  }
  put(x, z) { this.home = [x, z]; Object.assign(this, { live: true, x, z, y: this.world.baseAt(x, z) + r + 0.5, vx: 0, vy: 0, vz: 0 }); }
  kick(dx, dz, v) { this.vx = dx * v; this.vz = dz * v; this.vy = v * 0.62; this.sound.guard(); }
  step(dt, bodies) {
    if (!this.live) return; const W = this.world, me = bodies.at; if (Math.abs(me.x - this.x) + Math.abs(me.z - this.z) > 220) { if (this.home && Math.hypot(this.x - this.home[0], this.z - this.home[1]) > 5) this.put(...this.home); return; }
    for (const b of bodies.list) { const h = b.spec, ox = this.x - b.x, oz = this.z - b.z; if (Math.abs(ox) > 4 || Math.abs(oz) > 4) continue; let nx = ox, nz = oz, R0 = 0.3; if (h) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), f = Math.max(-h.hl, Math.min(h.hl, ox * s + oz * c)), l = Math.max(-h.hw, Math.min(h.hw, ox * c - oz * s)); nx = ox - f * s - l * c; nz = oz - f * c + l * s; R0 = 0; } const d = Math.hypot(nx, nz) || 1e-3, y = this.y - (b.y || 0); if (d > R0 + r || y > (h ? 1.5 : 1.8)) continue; nx /= d; nz /= d; this.x += nx * (R0 + r - d); this.z += nz * (R0 + r - d); const vn = ((b.vx || 0) - this.vx) * nx + ((b.vz || 0) - this.vz) * nz; if (vn > 0) { this.vx += nx * vn * 1.7; this.vz += nz * vn * 1.7; this.vy += vn * 0.32; if (vn > 4) this.sound.guard(); } }
    const v = Math.hypot(this.vx, this.vy, this.vz), k = 0.055 * v; this.vx -= this.vx * k * dt; this.vz -= this.vz * k * dt; this.vy -= (this.vy * k + G) * dt; // light and large, so the air holds it back
    const deep = W.waterAt(this.x, this.z), px = this.x, pz = this.z; if (deep > 0.05 && this.y - r < W.sea) { const sunk = Math.min(1, (W.sea - this.y + r) / (2 * r)); this.vy += (sunk * 42 - this.vy * 4) * dt; const q = Math.exp(-1.4 * dt); this.vx *= q; this.vz *= q; this.vz -= 0.22 * dt; }
    this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; const f = W.collision.clearFraction(px, pz, this.x, this.z, this.y - (deep ? W.sea : W.baseAt(px, pz))); if (f < 1) { this.x = px; this.z = pz; this.vx *= -0.6; this.vz *= -0.6; }
    W.collision.circle(this.x, this.z, r, (nx, nz, d) => { this.x += nx * d; this.z += nz * d; const n = this.vx * nx + this.vz * nz; if (n < 0) { this.vx -= nx * n * 1.65; this.vz -= nz * n * 1.65; } }, Math.max(0, this.y - W.baseAt(this.x, this.z)));
    const e = 0.3, g0 = W.baseAt(this.x, this.z); if (this.y - r < g0) { const gx = (W.baseAt(this.x + e, this.z) - W.baseAt(this.x - e, this.z)) / (2 * e), gz = (W.baseAt(this.x, this.z + e) - W.baseAt(this.x, this.z - e)) / (2 * e); this.y = g0 + r; const into = this.vy - this.vx * gx - this.vz * gz; if (into < -0.6) { this.vy = -into * 0.68 + this.vx * gx + this.vz * gz; if (into < -2) this.sound.bounce(Math.min(1, -into / 8)); } else this.vy = Math.max(0, this.vx * gx + this.vz * gz); if (Math.hypot(gx, gz) > 0.03) { this.vx -= gx * G * 0.6 * dt; this.vz -= gz * G * 0.6 * dt; } const q = Math.exp(-(W.surfaceAt(this.x, this.z) ? 1.3 : 0.45) * dt); this.vx *= q; this.vz *= q; }
    this.roll = (this.roll || new THREE.Quaternion()); const s = Math.hypot(this.vx, this.vz); if (s > 0.02) this.roll.premultiply(Q.setFromAxisAngle(A.set(this.vz / s, 0, -this.vx / s), s * dt / r));
  }
  render(at) { this.mesh.visible = this.live && Math.hypot(at.x - this.x, at.z - this.z) < 150; if (!this.mesh.visible) return; this.mesh.position.set(this.x, this.y, this.z); if (this.roll) this.mesh.quaternion.copy(this.roll); }
}
const Q = new THREE.Quaternion(), A = new THREE.Vector3();
