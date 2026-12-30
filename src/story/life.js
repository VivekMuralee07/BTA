// Everything the player owns and is: Arjun or Kavya, their clothes, the garage
// with its vehicles and upgrades, and a home to come back to.
import * as THREE from 'three';

const hyp = Math.hypot, rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const WHO = {
  you: { name: 'Arjun', who: 0, pic: 'you', punch: 1, pace: 1, tough: 1, quick: 1, top: 1, grip: 1, crash: 1, note: 'Hits harder and takes more' },
  kavya: { name: 'Kavya', who: 9, pic: 'kavya', punch: 0.84, pace: 1.09, tough: 1.12, quick: 0.55, top: 1.05, grip: 1.08, crash: 0.85, note: 'Drives better, runs faster, opens any lock' },
};
// --- Clothes: [name, colour, price, second colour and pattern]
export const TOPS = [
  { name: 'As you came', price: 0 }, { name: 'Plain white', c: '#e9e6df', price: 900 }, { name: 'Maroon', c: '#7a1f2b', price: 1200 }, { name: 'Mustard', c: '#c8922a', price: 1200 }, { name: 'Peacock blue', c: '#0f6b80', price: 1500 }, { name: 'Black', c: '#1d1e22', price: 1800 },
  { name: 'Mysuru check', c: '#b23a2e', d: '#efe2c4', p: 'check', price: 2600 }, { name: 'Railway stripe', c: '#e4e0d6', d: '#29456f', p: 'stripe', price: 2600 }, { name: 'Leaf print', c: '#1f5a3c', d: '#8fc07a', p: 'leaf', price: 3400 }, { name: 'Gold border', c: '#4a1d57', d: '#d9a93b', p: 'border', price: 6500 },
];
export const LEGS = [{ name: 'As you came', price: 0 }, { name: 'Blue jeans', c: '#3a5478', price: 1500 }, { name: 'Khaki', c: '#a08a62', price: 1400 }, { name: 'White cotton', c: '#dcd7cb', price: 1600 }, { name: 'Bottle green', c: '#23402f', price: 1700 }, { name: 'Wine', c: '#54202c', price: 1900 }];
export const PAINTS = [['Red', '#b01217'], ['White', '#f1f1ee'], ['Black', '#17181b'], ['Silver', '#a9b0b6'], ['Sea blue', '#1d5fa8'], ['Yellow', '#e7b416'], ['Green', '#1f6b45'], ['Orange', '#d4581b'], ['Purple', '#57307d']];
export const PARTS = {
  engine: { name: 'Engine', note: 'Faster, and pulls harder', price: [8000, 20000, 45000] }, tyres: { name: 'Tyres', note: 'Holds the road in a bend', price: [5000, 12000, 28000] },
  brakes: { name: 'Brakes', note: 'Stops sooner', price: [6000, 15000] }, armour: { name: 'Body armour', note: 'Takes less damage', price: [10000, 25000, 50000] },
};
const KEEP = { car: 'Hatchback', sedan: 'Sedan', suv: 'SUV', auto: 'Auto', bike: 'Scooter', moto: 'Motorbike' }, PAPERS = 3000, SPACE = [2, 4, 7], ROOM = [0, 25000, 60000], PAINT = 3000;
export const HOUSES = {
  flat: { name: 'Flat off 100 Feet Road', room: ['home2', 63, -41], price: 75000, note: 'Two rooms, one ceiling fan, good neighbours' },
  villa: { name: 'The old family villa', room: ['duplex2', 61, -69], price: 400000, note: 'Two floors, a garden and a view of the banyan' },
};
export const GARAGE = [250, -72], TABLE = [243, -79];

export class Life {
  constructor(S) {
    this.S = S; let d = {}; try { d = JSON.parse(S.store.get('life')) || {}; } catch { /* a damaged save starts afresh */ }
    const wear = (w) => ({ top: 0, leg: 0, tops: [0], legs: [0], ...w }); this.who = 'you'; this.wear = { you: wear(d.wear?.you), kavya: wear(d.wear?.kavya) };
    this.houses = (d.houses || []).filter((h) => HOUSES[h]); this.home = HOUSES[d.home] ? d.home : this.houses.at(-1) || null; this.space = d.space || 0; this.cars = d.cars?.length ? d.cars : [{ id: 0, kind: 'car', color: PAINTS[0][1], up: {} }]; if (!this.cars.some((c) => c.id === 0)) this.cars.unshift({ id: 0, kind: 'car', color: PAINTS[0][1], up: {} }); this.daily = this.cars.some((c) => c.id === d.daily) ? d.daily : 0;
    this.heist = d.heist || {}; this.ends = d.ends || []; this.spots = {}; this.twin = null; this.dressed = {};
    const first = this.rec(0); S.car.base = { color: first.color, up: first.up, own: 0 }; S.car.up = first.up; S.car.own = 0; if (first.color !== PAINTS[0][1]) S.car.paint(first.color); this.be('you'); for (const w of ['you', 'kavya']) this.dress(w);
  }
  save() { const { wear, houses, home, space, cars, daily, heist, ends } = this; this.S.store.set('life', JSON.stringify({ v: 1, wear, houses, home, space, cars, daily, heist, ends })); }
  rec(id) { return this.cars.find((c) => c.id === id); }
  get me() { return WHO[this.who]; }
  get other() { return this.who === 'you' ? 'kavya' : 'you'; }

  // --- Who you are -------------------------------------------------------------------
  be(who) {
    this.who = who; const m = WHO[who], { foot, car } = this.S; Object.assign(foot, { who: m.who, punch: m.punch, pace: m.pace, tough: m.tough }); car.skill = { top: m.top, grip: m.grip, crash: m.crash }; car.retune(); this.onChange?.();
  }
  // Where this person is now, to come back to
  note() {
    const { foot, car } = this.S, on = !foot.active; return { x: on ? car.x : foot.x, z: on ? car.z : foot.z, y: on ? undefined : foot.y, lv: on ? 0 : foot.lv || 0, yaw: on ? car.yaw : foot.yaw, hp: foot.hp, mesh: on ? car.mesh : null };
  }
  // Become this person at that place: in the vehicle they left, or on foot
  settle(who, p) {
    const S = this.S, { foot, car } = S; this.be(who); foot.hp = Math.max(30, p.hp ?? 100); foot.calm = 9; const b = p.mesh && (car.mesh === p.mesh ? car : S.traffic.own.find((o) => o.mine === p.mesh)); foot.start(p.x, p.z, p.yaw || 0); if (p.y !== undefined) { foot.y = p.y; foot.lv = p.lv || 0; }
    if (b === car) S.sit(); else if (b) S.swap(b); S.follow.snap = true; S.follow.yaw = p.yaw || 0; S.mode();
  }
  // The button with the other face on it
  swapOver() {
    const S = this.S, f = S.foot, r = S.run; if (S.locked || S.busy) return; if (r?.q?.do === 'both') { S.flip(); return; } if (S.mission) { S.say('Not in this part of the mission'); return; }
    if (S.police.level) { S.say('Lose the police first'); return; } if (f.active && (f.rag || f.busy || f.doing || f.fighting || f.swim)) return; if (!f.active && Math.abs(S.car.speed) > 1.5) { S.say('Stop first'); return; } S.dropEvent();
    const next = this.other, W = WHO[next]; this.spots[this.who] = this.note();
    S.fade(W.name, W.note, () => { this.twin && (this.twin.over = true); this.twin = null; const at = this.spots[next] || S.at(next === 'kavya' ? [GARAGE[0] + 4, GARAGE[1]] : [-12, 66]); this.settle(next, at); S.roam(); }, true);
  }
  // The other one stands where you left them
  shadow() {
    const S = this.S, p = this.spots[this.other]; if (!p || S.run) { if (this.twin) { this.twin.over = true; this.twin = null; } return; } const d = hyp(p.x - S.me.x, p.z - S.me.z);
    if (!this.twin && d < 60) { const a = p.mesh ? S.stand(p.x, p.z, [S.foot]) : p; this.twin = S.walkers.guest({ who: WHO[this.other].who, x: a.x, z: a.z, y: a.y, lv: a.lv || 0, yaw: a.yaw || 0, safe: true }); } else if (this.twin && (d > 80 || this.twin.gone)) { this.twin.over = true; this.twin = null; }
  }

  // --- Clothes ------------------------------------------------------------------------
  dress(id) {
    const w = this.wear[id], n = WHO[id].who, m = this.S.crowd.models[n], key = `${w.top}/${w.leg}`; if (this.dressed[id] === key || (!this.dressed[id] && key === '0/0')) return; this.dressed[id] = key; const mat = m.mesh.material, old = mat.map; mat.map = key === '0/0' ? m.map : recolour(m.map, id, TOPS[w.top], LEGS[w.leg]); if (old !== m.map) old.dispose();
  }
  wardrobe() {
    const S = this.S, id = this.who, w = this.wear[id]; S.ui.shop(() => ({ title: 'Clothes', sub: `For ${WHO[id].name}`, look: 'person', groups: [['Shirts', TOPS, 'top', 'tops'], ['Trousers', LEGS, 'leg', 'legs']].map(([name, list, k, has]) => ({ name, rows: list.map((t, i) => ({ name: t.name, swatch: t.c || (id === 'you' ? (k === 'top' ? '#8fb0cc' : '#23262e') : k === 'top' ? '#4d3a28' : '#17191a'), swatch2: t.d, on: w[k] === i, price: w[has].includes(i) ? 0 : t.price, act: () => { if (!w[has].includes(i)) { if (!S.heist.pay(t.price)) return; w[has].push(i); S.sound.till(); } else S.sound.click(); w[k] = i; this.dress(id); this.save(); } })) })) }));
  }

  // --- Garage --------------------------------------------------------------------------
  get slots() { return SPACE[this.space]; }
  garage() {
    const S = this.S, c = S.car; S.ui.shop(() => {
      const r = c.own === undefined ? null : this.rec(c.own), pay = (n, fn) => { if (!S.heist.pay(n)) return; S.sound.till(); fn(); this.save(); }, fix = Math.ceil(100 - c.health) * 30, groups = [];
      const first = [{ name: c.health >= 100 ? 'No damage' : 'Repair everything', note: `Condition ${Math.round(c.health)}%`, price: fix, off: c.health >= 100, act: () => pay(fix, () => { c.mend(); }) }];
      if (!r) first.push({ name: 'Keep this vehicle', note: !KEEP[c.kind] ? 'Too large, or too well known' : this.cars.length >= this.slots ? `The garage is full: ${this.cars.length} of ${this.slots}` : 'New papers and plates. Then you can upgrade it', price: PAPERS, off: !KEEP[c.kind] || this.cars.length >= this.slots, act: () => pay(PAPERS, () => { const id = Math.max(...this.cars.map((q) => q.id)) + 1, q = { id, kind: c.kind, color: c.color, up: {} }; this.cars.push(q); c.own = id; c.up = q.up; c.stolen = false; c.tag = undefined; }) });
      groups.push({ name: r ? `Your ${KEEP[r.kind].toLowerCase()}` : 'This vehicle', rows: first });
      if (r) {
        for (const [k, p] of Object.entries(PARTS)) { const lv = r.up[k] || 0; first.push({ name: p.name, note: p.note, level: [lv, p.price.length], price: p.price[lv] || 0, off: lv >= p.price.length, done: lv >= p.price.length ? 'Best' : '', act: () => pay(p.price[lv], () => { r.up[k] = lv + 1; c.up = r.up; if (r.id === 0) c.base.up = r.up; c.retune(); }) }); }
        groups.push({ name: 'Paint', chips: PAINTS.map(([name, col]) => ({ name, col, on: r.color === col, act: () => { if (r.color !== col) pay(PAINT, () => { r.color = col; if (r.id === 0) c.base.color = col; c.paint(col); }); } })), note: `${rupees(PAINT)} a coat` });
      }
      groups.push({ name: `Your vehicles: ${this.cars.length} of ${this.slots}`, rows: [...this.cars.map((q) => ({ name: `${KEEP[q.kind]}${q.id ? '' : ', the old red one'}`.replace('old red one', q.color === PAINTS[0][1] ? 'old red one' : 'old one'), swatch: q.color, on: c.own === q.id, note: this.daily === q.id ? 'Waits for you at every start' : '', done: c.own === q.id ? 'Here' : 'Drive it', act: () => { if (c.own === q.id) return; this.fetch(q.id); this.daily = q.id; this.save(); }, extra: q.id && c.own !== q.id ? ['Sell', () => { const b = S.traffic.own.find((o) => o.own === q.id); if (b) S.traffic.drop(b); this.cars.splice(this.cars.indexOf(q), 1); if (this.daily === q.id) this.daily = 0; S.heist.cash += 2000; S.heist.save(); this.save(); S.sound.till(); }] : null })),
        ...(this.space < SPACE.length - 1 ? [{ name: 'Rent more space', note: `Room for ${SPACE[this.space + 1]} vehicles`, price: ROOM[this.space + 1], act: () => pay(ROOM[this.space + 1], () => { this.space++; }) }] : [])] });
      return { title: 'Kavya’s garage', sub: 'Repairs, parts, paint and parking', look: 'car', groups };
    });
  }
  // Bring one of your vehicles out and sit in it
  fetch(id) {
    const S = this.S, c = S.car, T = S.traffic, r = this.rec(id), s = T.slot(GARAGE[0], GARAGE[1], 70, [c]), b = T.own.find((o) => o.own === id), old = c.leave(); if (b) T.take(b); S.clearRoad(s); c.use({ kind: r.kind, color: r.color, mesh: b?.mine || (id === 0 ? c.first : undefined), up: r.up, own: id }); Object.assign(c, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, yawRate: 0, speed: 0, stolen: false, fallen: 0 }); c.mend(); c.settle(); c.savePrev(); T.adopt(old); if (S.foot.active) S.sit(); S.follow.snap = true;
  }
  // The car that waits for the player becomes the one they like best
  mount(id = this.daily) {
    const S = this.S, c = S.car, r = this.rec(id); if (!r || c.own === id) return; const b = S.traffic.own.find((o) => o.own === id); if (b) S.traffic.take(b); S.gfx.scene.remove(c.mesh.root); c.use({ kind: r.kind, color: r.color, mesh: b?.mine || (id === 0 ? c.first : undefined), up: r.up, own: id }); c.stolen = false; c.mend(); c.settle(); c.savePrev();
  }

  // --- Home ----------------------------------------------------------------------------
  site(h = this.home) { return this.S.venue({ room: HOUSES[h].room }); }
  claim() { for (const h of this.houses) this.S.claims.add(this.site(h)); }
  // Where the day starts: at home if there is one
  wake() { if (!this.home || this.S.run) return false; const p = this.S.at({ room: HOUSES[this.home].room }); this.S.put(p); this.S.home(p); return true; }
  door(h) {
    const S = this.S, H = HOUSES[h], mine = this.houses.includes(h); S.ui.shop(() => {
      const have = this.houses.includes(h), rows = have ? [{ name: 'Rest', note: 'Sleep, eat, start fresh', done: 'Rest', act: () => { S.foot.hp = S.foot.st = 100; S.foot.drunk = 0; S.say('Rested'); S.sound.bell(); } }, { name: 'Wardrobe', note: 'Everything you have bought', done: 'Open', act: () => this.wardrobe() }, { name: 'Plan a heist', note: 'Papers on the dining table', done: 'Open', act: () => { S.ui.shut2(); S.ui.show('world', 'heists'); } }, { name: 'Start the day here', note: 'After a hospital visit, and when you open the game', on: this.home === h, done: this.home === h ? 'Set' : 'Choose', act: () => { this.home = h; this.save(); } }]
        : [{ name: 'Buy it', note: H.note, price: H.price, act: () => { if (!S.heist.pay(H.price)) return; this.houses.push(h); this.home = h; this.claim(); this.save(); S.sound.till(); S.sound.bell(); S.say('The keys are yours'); S.roam(); } }];
      return { title: H.name, sub: have ? 'Home' : 'For sale', groups: [{ name: have ? 'At home' : 'The price', rows, note: have ? '' : 'A place to start the day, rest, change clothes and plan. Nobody else will be inside.' }] };
    });
  }
}

// --- New clothes from the old ones: the folds stay, the colour changes ---------------------------
const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11, hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const PART = { // which bit of the picture is which. a, b: across and down the clothes half
  you: (a, b, r, g, bl) => { const l = lum(r, g, bl); if (b < 0.465 && (a < 0.31 || a > 0.69)) return l > 4 ? 2 : 0; return bl > r * 1.05 && l > 62 ? 1 : 0; },
  kavya: (a, b, r, g, bl) => { const l = lum(r, g, bl); if (b > 0.515 && b < 0.99 && (a < 0.31 || a > 0.685)) return l > 3 ? 2 : 0; return ((a > 0.33 && a < 0.67 && b < 0.93) || (b > 0.275 && b < 0.53)) && r > bl * 1.12 && l > 14 && l < 88 && r < 118 ? 1 : 0; },
};
function recolour(map, id, top, leg) {
  const im = map.image, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = im.width; c.height = im.height; g.drawImage(im, 0, 0); const W = c.width >> 1, H = c.height, d = g.getImageData(0, 0, W, H), p = d.data, of = PART[id], kind = new Uint8Array(W * H), sum = [0, 0, 0], n = [0, 0, 0];
  for (let i = 0; i < W * H; i++) { const k = i * 4, t = of((i % W) / W, Math.floor(i / W) / H, p[k], p[k + 1], p[k + 2]); kind[i] = t; if (t) { sum[t] += lum(p[k], p[k + 1], p[k + 2]); n[t]++; } }
  const s = W / 512; for (const [t, w] of [[1, top], [2, leg]]) if (w.c) {
    const A = hex(w.c), B = w.d ? hex(w.d) : A, mean = sum[t] / Math.max(1, n[t]), dark = lum(...A) < 60 ? 0.6 : 0.85; for (let i = 0; i < W * H; i++) if (kind[i] === t) {
      const k = i * 4, x = (i % W) / s, y = Math.floor(i / W) / s, f = Math.min(1.7, Math.max(0.25, 1 + (lum(p[k], p[k + 1], p[k + 2]) / mean - 1) * dark)), m = w.p === 'check' ? ((x % 22 < 4 ? 0.55 : 0) + (y % 22 < 4 ? 0.55 : 0)) : w.p === 'stripe' ? (x % 13 < 4 ? 1 : 0) : w.p === 'leaf' ? (Math.sin(x * 0.33 + Math.sin(y * 0.2) * 2) * Math.sin(y * 0.29 + Math.sin(x * 0.17) * 2) > 0.45 ? 0.8 : 0) : w.p === 'border' ? (y % 128 < 9 || (y % 128 > 14 && y % 128 < 18) ? 1 : 0) : 0, q = Math.min(1, m);
      for (let e = 0; e < 3; e++) p[k + e] = Math.min(255, (A[e] + (B[e] - A[e]) * q) * f);
    }
  }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = map.colorSpace; t.anisotropy = map.anisotropy; t.flipY = map.flipY; t.wrapS = map.wrapS; t.wrapT = map.wrapT; return t;
}
