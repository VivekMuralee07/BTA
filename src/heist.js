import * as THREE from 'three';

// Money, shop tills and the bank. Stolen money is only yours once the police
// have lost you; if they catch you, or you are knocked out, it is gone.
const $ = (id) => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a);
export const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const BUNDLE = [14000, 22000], PINS = 3;

export class Heist {
  constructor(world, scene, foot, walkers, police, sound, say, store) {
    Object.assign(this, { world, scene, foot, walkers, police, sound, say, store, loot: 0, bags: 0, quiet: 0, clock: 0, tills: new Map(), bank: null, lock: null, stage: 'calm', key: false, taken: new Set(), swing: 0 });
    const kept = store.get('money'); this.cash = kept === null ? 500 : Math.max(0, parseInt(kept, 10) || 0);
  }
  save() { this.store.set('money', String(Math.round(this.cash))); }
  pay(n) { if (this.cash < n) { this.say(`That costs ${rupees(n)}. You have ${rupees(this.cash)}`); return false; } this.cash -= n; this.save(); return true; }
  take(n) { this.loot += n; this.quiet = 0; this.flash?.(n); }
  // The police lost you, or nobody ever came
  keep() { if (!this.loot) return; const n = this.loot; this.cash += n; this.loot = this.bags = 0; this.foot.load = 0; this.save(); this.say(`You got away with ${rupees(n)}`); this.sound.till(); }
  lose() { const n = this.loot; this.loot = this.bags = 0; this.foot.load = 0; this.close(); return n; }

  // --- What a spot offers right now. Null: nothing
  offer(s, v) {
    const k = s.kind; if (k === 'till') return this.clock - (this.tills.get(v) ?? -1e9) > 300 ? { label: 'Rob the till', time: 2.2 } : null;
    if (k === 'rob') return this.stage === 'calm' && !this.hush ? { label: 'Rob the bank' } : null;
    if (k === 'key') return this.stage !== 'calm' && !this.key && this.stage !== 'open' ? { label: 'Search desk', time: 3 } : null;
    if (k === 'vault') return this.stage === 'alarm' || (this.hush && this.stage === 'calm') ? { label: this.lock ? 'Now!' : this.key ? 'Open vault' : 'Needs key card' } : null;
    if (k === 'cash') return this.stage === 'open' && !this.taken.has(s) ? { label: 'Grab cash', time: 2 } : null; return undefined;
  }
  // The job is done (after its time has passed)
  done(s, v) {
    const k = s.kind;
    if (k === 'till') { this.tills.set(v, this.clock); const n = Math.round(rnd(70, 260)) * 10; this.take(n); this.sound.till(); this.say(`${rupees(n)} from the till. Now run`); this.#scare(v, 0.55); this.police.crime('shop', this.foot.x, this.foot.z); }
    else if (k === 'key') { this.key = true; this.sound.bell(); this.say('You found the key card. The strong room is at the back'); }
    else if (k === 'cash') { this.taken.add(s); const n = Math.round(rnd(...BUNDLE) / 100) * 100; this.take(n); this.bags++; this.foot.load = this.bags * 0.05; this.sound.till(); const left = v.spots.filter((q) => q.kind === 'cash' && !this.taken.has(q)).length; this.say(left ? `${rupees(n)} more. The bags get heavy` : 'That is all of it. Get out!'); }
  }
  use(s, v) {
    if (s.kind === 'rob') return this.#start(v); if (s.kind !== 'vault') return; if (!this.key) { this.sound.door(); this.say('Locked. A key card is in the manager’s cabin, and the vault guard carries one'); return; }
    if (!this.lock) { this.bank = v; this.since = 0; this.lock = { n: 0, t: Math.random() * 6, s, bad: 0 }; $('darts').hidden = false; this.foot.doing = { clip: 'force', end: 1e9, yaw: s.yaw }; this.say('Tap when the needle is in the green'); return; }
    this.#pin(v);
  }
  #start(v) {
    this.bank = v; this.stage = 'alarm'; this.since = 0; const n = Math.round(rnd(30, 55)) * 100; this.take(n); this.sound.alarm(24); this.say(`This is a robbery! The teller hands over ${rupees(n)}`, true); this.police.crime('bank', this.foot.x, this.foot.z); this.#scare(v, 0);
  }
  #scare(v, bold) { // guards come at you, the staff put their hands up, everyone else runs
    for (const w of this.walkers.list) if (w.post?.v === v && !w.rag) { if (w.guards || (w.staff && Math.random() < bold && w.brave)) { w.temper = 60; w.brave = true; this.walkers.provoke(w); } else if (w.staff || w.clip === 'sit2' || w.clip === 'lie') { w.mode = 'yield'; w.wait = 25 + Math.random() * 12; w.scared = true; w.clip = 'hands'; w.up = 0; } else this.walkers.scatter(w, 9); }
  }
  // Three pins, each quicker than the last. A miss sets the pin back and wastes time
  #pin(v) {
    const l = this.lock, a = l.a, hit = Math.abs(Math.atan2(Math.sin(a - l.goal), Math.cos(a - l.goal))) < l.wide; if (l.pause > 0) return;
    if (hit) { l.n++; l.pause = 0.45; this.sound.click(); if (l.n === PINS) { this.close(); this.foot.doing = null; this.stage = 'open'; this.wall && (this.wall.open = true); this.say(this.hush ? 'The vault is open. Not a sound' : 'The vault is open', true); if (this.hush) { this.sound.latch(); this.hush = false; } else { this.sound.crash(3); this.police.crime('vault', this.foot.x, this.foot.z); } } else l.goal = undefined; }
    else { l.bad++; l.pause = 1.1; l.n = Math.max(0, l.n - 1); l.goal = undefined; this.sound.guard(); this.say('Missed. The pin fell back'); if (this.hush) { this.hush = false; this.stage = 'alarm'; this.sound.alarm(24); this.say('Missed! The alarm is going', true); this.police.crime('bank', this.foot.x, this.foot.z); this.#scare(v, 0); } }
  }
  close() { this.lock = null; if (!this.other?.()) $('darts').hidden = true; }

  // --- The vault door and the money on the tables
  enter(v) {
    if (v.name !== 'bank') return; const [x, y, r, h] = v.head.info.vault, g = this.door = new THREE.Group(), pic = steel(); g.position.set(x + r, 0, -(y + 0.2)); const slab = new THREE.Mesh(new THREE.BoxGeometry(r * 2, h, 0.32), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshBasicMaterial(i > 3 ? { map: pic, fog: false } : { color: '#8d959c', fog: false }))); slab.position.set(-r, h / 2, 0); g.add(slab); v.inner.add(g);
    const a = v.toWorld(x - r, -y), b = v.toWorld(x + r, -y); this.wall ??= this.world.collision.addSegment(...a, ...b, 4, 0); this.wall.open = this.stage === 'open'; this.swing = this.stage === 'open' ? 1 : 0;
    const note = notes(), box = new THREE.BoxGeometry(0.16, 0.05, 0.075), side = new THREE.MeshBasicMaterial({ color: '#d8c9b8', fog: false }), top = new THREE.MeshBasicMaterial({ map: note, fog: false }), m = [side, side, top, side, side, side]; this.piles = v.spots.filter((s) => s.kind === 'cash').map((s) => { const p = new THREE.InstancedMesh(box, m, 60), o = new THREE.Object3D(); let i = 0; for (let ax = 0; ax < 4; ax++) for (let az = 0; az < 5; az++) for (let ay = 0; ay < 3 && i < 60; ay++) { o.position.set(-0.27 + ax * 0.18, 0.03 + ay * 0.052, -0.19 + az * 0.092); o.rotation.y = (Math.random() - 0.5) * 0.12; o.updateMatrix(); p.setMatrixAt(i++, o.matrix); } p.position.set(s.tx, s.ty, s.tz); p.userData.s = s; v.inner.add(p); return p; });
    for (const p of this.piles) p.visible = ![...this.taken].some((t) => t.tx === p.userData.s.tx && t.tz === p.userData.s.tz); for (const s of v.spots) if ([...this.taken].some((t) => t.kind === s.kind && t.tx === s.tx && t.tz === s.tz)) this.taken.add(s); this.here = v;
  }
  leave(v) { if (v === this.here) { this.here = null; this.door = null; this.piles = []; } }
  reset() { this.#reset(); }
  #reset() { this.stage = 'calm'; this.key = false; this.taken.clear(); this.swing = 0; if (this.wall) this.wall.open = false; for (const p of this.piles || []) p.visible = true; }

  update(dt, playing) {
    if (!playing) return; this.clock += dt; const f = this.foot, l = this.lock;
    if (this.loot && !this.police.level && !this.police.pending && !f.rag) { const in_ = this.bank && this.stage !== 'calm' && Math.hypot(f.x - this.bank.at[0], f.z - this.bank.at[1]) < 40 && f.active; this.quiet += in_ ? 0 : dt; if (this.quiet > 14) this.keep(); } else this.quiet = 0;
    if (this.stage !== 'calm') { this.since += dt; const g = this.walkers.list.find((w) => w.guards === 2); if (!this.key && this.stage === 'alarm' && g?.beaten && g.rag && f.active && Math.hypot(g.x - f.x, g.z - f.z) < 1.6) { this.key = true; this.sound.bell(); this.say('You took the key card from the guard'); }
      const p = this.bank, far = Math.hypot((f.active ? f.x : this.police.car.x) - p.at[0], (f.active ? f.z : this.police.car.z) - p.at[1]); if (this.since > 420 && far > 160 && !this.police.level) this.#reset(); } // the bank opens again after a while
    if (this.door) { this.swing += ((this.stage === 'open' ? 1 : 0) - this.swing) * Math.min(1, dt * 1.4); this.door.rotation.y = -this.swing * 1.75; for (const p of this.piles) if (this.taken.has(p.userData.s)) p.visible = false; }
    if (!l) return; if (!f.doing || !f.active || f.rag) { this.close(); return; } l.pause = Math.max(0, (l.pause || 0) - dt); l.goal ??= Math.random() * 6.283; l.wide = 0.36 - l.n * 0.07; if (!l.pause) l.t += dt * (2.3 + l.n * 0.75); l.a = l.t % 6.2832; this.#dial(l);
  }
  #dial(l) {
    const c = $('darts'), g = c.getContext('2d'), H = c.width / 2, Q = H * 0.78; g.clearRect(0, 0, H * 2, H * 2); g.fillStyle = '#14181cee'; g.beginPath(); g.arc(H, H, H - 2, 0, 7); g.fill(); g.lineCap = 'butt'; g.lineWidth = 26; g.strokeStyle = '#4a5560'; g.beginPath(); g.arc(H, H, Q, 0, 7); g.stroke(); g.strokeStyle = '#37c871'; g.beginPath(); g.arc(H, H, Q, l.goal - l.wide, l.goal + l.wide); g.stroke();
    g.strokeStyle = l.pause ? '#ff6a55' : '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(H + Math.cos(l.a) * Q * 0.35, H + Math.sin(l.a) * Q * 0.35); g.lineTo(H + Math.cos(l.a) * (Q + 14), H + Math.sin(l.a) * (Q + 14)); g.stroke(); for (let i = 0; i < PINS; i++) { g.fillStyle = i < l.n ? '#37c871' : '#59646e'; g.beginPath(); g.arc(H + (i - 1) * 34, H, 11, 0, 7); g.fill(); }
  }
}
function steel() { // the face of the vault door, with its wheel and bolts
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 384; c.height = 512; const f = g.createLinearGradient(0, 0, 384, 512); f.addColorStop(0, '#b9c1c7'); f.addColorStop(0.5, '#8b949b'); f.addColorStop(1, '#5e666d'); g.fillStyle = f; g.fillRect(0, 0, 384, 512); g.strokeStyle = '#3c434a'; g.lineWidth = 6; g.strokeRect(22, 22, 340, 468); g.strokeStyle = '#d5dbdf'; g.lineWidth = 2; g.strokeRect(27, 27, 330, 458);
  for (let i = 0; i < 9; i++) for (const x of [44, 340]) { g.fillStyle = '#4b535a'; g.beginPath(); g.arc(x, 50 + i * 51, 9, 0, 7); g.fill(); g.fillStyle = '#c9d0d5'; g.beginPath(); g.arc(x - 2, 48 + i * 51, 5, 0, 7); g.fill(); }
  const wheel = (o, col) => { g.strokeStyle = col; g.lineWidth = 15; g.beginPath(); g.arc(192 + o, 256 + o, 74, 0, 7); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * 1.0472; g.beginPath(); g.moveTo(192 + o, 256 + o); g.lineTo(192 + o + Math.cos(a) * 104, 256 + o + Math.sin(a) * 104); g.stroke(); } }; wheel(5, '#2f353a'); wheel(0, '#c9a552'); g.fillStyle = '#e4c578'; g.beginPath(); g.arc(192, 256, 24, 0, 7); g.fill(); g.fillStyle = '#20262b'; g.fillRect(262, 382, 62, 78); g.fillStyle = '#7fe0a0'; g.fillRect(270, 390, 46, 16); g.fillStyle = '#8f989f'; for (let i = 0; i < 9; i++) g.fillRect(270 + (i % 3) * 17, 414 + Math.floor(i / 3) * 14, 12, 9); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function notes() { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 64; g.fillStyle = '#b9a7c9'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#7d6896'; g.lineWidth = 3; g.strokeRect(5, 5, 118, 54); g.fillStyle = '#7d6896'; g.beginPath(); g.arc(88, 32, 14, 0, 7); g.fill(); g.font = '700 20px system-ui'; g.fillText('₹', 16, 38); g.fillStyle = '#f0e6d2'; g.fillRect(52, 0, 13, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
