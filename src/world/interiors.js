import * as THREE from 'three';

// Rooms in the ordinary buildings of the town. Eleven rooms were designed and lit in
// Blender (tools/blender/rooms.py); tools/interiors.py chose which building gets which.
// The nearest few exist at any moment, right where they belong: you walk in by the door.
export const KINDS = { // gain: how bright the stored light is shown. room: light on the people inside
  home1: { title: 'A small flat', gain: 1.5, room: [1.0, 0.98, 0.92] }, home2: { title: 'A family flat', gain: 1.5, room: [1.0, 0.96, 0.88] },
  duplex1: { title: 'A new duplex', gain: 1.5, room: [1.02, 1, 0.95] }, duplex2: { title: 'An old family duplex', gain: 1.5, room: [1.05, 0.95, 0.82] },
  kirana: { title: 'Provision store', gain: 1.4, room: [0.98, 1, 0.98] }, salon: { title: 'Salon', gain: 1.4, room: [1, 0.97, 0.95] }, cafe: { title: 'Café', gain: 1.6, room: [1.05, 0.92, 0.78] },
  boutique: { title: 'Silk and sarees', gain: 1.35, room: [1.02, 0.98, 0.92] }, office: { title: 'Office', gain: 1.4, room: [0.97, 1, 1.02] }, gadgets: { title: 'Phones and gadgets', gain: 1.35, room: [0.95, 0.99, 1.04] }, bank: { title: 'Namma Ooru Bank', gain: 0.95, room: [1, 0.98, 0.94] },
};
const FLOOR = 0.17, STEP = 24, REACH = { high: 34, low: 24 }, MOST = { high: 7, low: 3 }, M = new THREE.Matrix4(), O = new THREE.Object3D(), damp = (k, dt) => 1 - Math.exp(-k * dt);

export class Interiors {
  constructor(world, venues, scene, mats) {
    Object.assign(this, { world, venues, scene, live: [], models: {}, clock: 0, low: false }); this.cells = new Map(); const put = (map, x, z, o) => { const k = Math.floor(x / STEP) * 5003 + Math.floor(z / STEP); if (!map.has(k)) map.set(k, []); map.get(k).push(o); };
    this.sites = world.sites.map((s) => { const v = venues.place({ ...KINDS[s.name], ...s, y: FLOOR, site: true, kind: s.name }); v.door = s.dx; v.half = s.hw; v.out = s.out; put(this.cells, ...s.at, v); s.m.v = v; return v; });
    this.bank = this.sites.find((v) => v.name === 'bank'); this.#leaves(mats, put);
    world.extra.push((x, z) => { for (const v of this.live) { const dx = x - v.at[0], dz = z - v.at[1]; if (Math.abs(dx) > 17 || Math.abs(dz) > 17) continue; const h = this.height(v, x, z); if (h !== undefined) return h; } return undefined; });
  }
  // How high the floor is here, on the storey being asked about (collision.floor)
  height(v, x, z) {
    const [a, b] = v.toLocal(x, z), I = v.head.info, d = -b; if (Math.abs(a) > I.w - 0.02 || b > (v.home ? 0.12 : 0.3) || d > I.d + 0.1) return undefined; if (!I.up) return v.y;
    const [x0, x1, y0, y1] = I.stairs, t = (d - y0) / (y1 - y0); if (a > x0 - 0.05 && a < x1 + 0.05 && t > -0.02 && t < 1.02) return v.y + I.up * Math.min(1, Math.max(0, t)); return this.world.collision.floor && d > I.over - 0.1 ? v.y + I.up : v.y;
  }
  // Which storey somebody at this height is on
  level(x, z, y) { for (const v of this.live) if (v.head.info.up && Math.abs(x - v.at[0]) < 14 && Math.abs(z - v.at[1]) < 14) { const [a, b] = v.toLocal(x, z), I = v.head.info; if (Math.abs(a) < I.w && b < 0.3 && -b < I.d + 0.1) return y > v.y + I.up * 0.5 ? 1 : 0; } return 0; }

  // --- Doors of houses and leaves of garden gates: one mesh each, whatever is near -------
  #leaves(mats, put) {
    this.gates = new Map(); const all = this.world.leaves; for (const l of all) { l.a = l.goal = 0; put(this.gates, l.x, l.z, l); }
    const leaf = (kind, n, mat, uv, thick) => {
      const g = new THREE.BoxGeometry(1, 1, thick); g.translate(0.5, 0.5, 0); const u = g.attributes.uv, nor = g.attributes.normal; for (let i = 0; i < u.count; i++) { let a = u.getX(i); if (nor.getZ(i) < -0.5) a = 1 - a; if (Math.abs(nor.getZ(i)) < 0.5) a = 0.02; u.setXY(i, uv[0] + (uv[2] - uv[0]) * a, uv[1] + (uv[3] - uv[1]) * u.getY(i)); }
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(u.count * 3).fill(1), 3)); const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = kind; this.scene.add(m); return m;
    };
    this.doors = leaf('door', 260, mats.facade, this.world.leafUv, 0.045); this.wings = leaf('gate', 420, mats.gate, [0, 0, 0.5, 1], 0.03); this.shown = [];
  }
  #swing(dt, people) {
    if (!this.at) return; let D = 0, G = 0;
    for (const l of this.shown) {
      if (l.d < 26) {
        const s = Math.sin(l.yaw), c = Math.cos(l.yaw), mx = l.x + c * l.w * (l.kind === 'door' ? 0.5 : 1), mz = l.z - s * l.w * (l.kind === 'door' ? 0.5 : 1); let open = 0;
        if (l.kind === 'gate' || l.m.v.group) for (const p of people) { const dx = p.x - mx, dz = p.z - mz, d = Math.hypot(dx, dz); if (d < (l.goal ? 2.9 : 2.3)) open ||= l.kind === 'door' ? 1.75 : l.goal || Math.sign(dx * s + dz * c) * l.side * 1.6 || 1.6; } // a gate swings away from whoever comes
        if (open && !l.goal) this.onDoor?.(l); l.goal = open; l.a += (l.goal - l.a) * damp(l.goal ? 7 : 4.5, dt); if (Math.abs(l.a) < 0.004) l.a = 0; l.shut.open = Math.abs(l.a) > 0.45 || !!l.goal;
      } else if (l.a || l.shut.open) { l.a = l.goal = 0; l.shut.open = false; }
      O.position.set(l.x, l.y, l.z); O.rotation.set(0, l.yaw + l.a, 0); O.scale.set(l.w, l.h, 1); O.updateMatrix(); const m = l.kind === 'door' ? this.doors : this.wings, i = l.kind === 'door' ? D++ : G++; if (i < m.instanceMatrix.count) m.setMatrixAt(i, O.matrix);
    }
    for (const [m, n] of [[this.doors, D], [this.wings, G]]) { m.count = Math.min(n, m.instanceMatrix.count); m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  #around(map, x, z, r, fn) { const n = Math.ceil(r / STEP), i = Math.floor(x / STEP), j = Math.floor(z / STEP); for (let p = i - n; p <= i + n; p++) for (let q = j - n; q <= j + n; q++) for (const o of map.get(p * 5003 + q) || []) fn(o); }

  // --- Which rooms are there -----------------------------------------------------------
  // people: everybody on foot for whom doors open
  update(dt, at, people, walking) {
    this.at = at; this.clock -= dt; if (this.clock < 0) {
      this.clock = 0.2; const q = this.low ? 'low' : 'high', near = []; this.#around(this.cells, at.x, at.z, 60, (v) => { v.dist = Math.hypot(v.at[0] - at.x, v.at[1] - at.z) - (v.name === 'bank' ? 22 : 0) - (v === this.inside ? 99 : 0) - (v.group ? 2.5 : 0); if (v.dist < REACH[q] + (v.group ? 5 : 0)) near.push(v); });
      near.sort((a, b) => a.dist - b.dist); const want = new Set(near.slice(0, MOST[q])); for (const v of [...this.live]) if (!want.has(v)) this.#leave(v);
      let one = false; for (const v of want) if (!v.group && !one) { const t = this.models[v.name]; if (t?.group) { this.#enter(v, t); one = true; } else if (!t) this.models[v.name] = this.#model(v.name); } // one at a time
      this.shown = []; const reach = this.low ? 60 : 115; this.#around(this.gates, at.x, at.z, reach, (l) => { l.d = Math.hypot(l.x - at.x, l.z - at.z); if (l.d < reach) this.shown.push(l); else if (l.a) { l.a = l.goal = 0; l.shut.open = false; } });
    }
    this.inside = walking ? this.venues.within(at.x, at.z) : null; this.#swing(dt, people);
    for (const v of this.live) { v.inner.visible = v === this.inside || !v.home || Math.abs(this.leafOf(v)?.a || 0) > 0.02; this.onFrame?.(v, dt); }
  }
  leafOf(v) { return (v.leaf ??= this.world.leaves.find((l) => l.m === v.m)); }
  #model(name) { const t = { name }; this.venues.build(name, KINDS[name].gain).then((b) => { Object.assign(t, b); t.head.info.door = 1; }).catch((e) => { console.warn(e); setTimeout(() => { delete this.models[name]; }, 4000); }); return t; }
  #enter(v, t) {
    const group = t.group.clone(true); this.venues.settle(v, { head: t.head, group, inner: group.children[0] }); this.live.push(v); if (!this.venues.list.includes(v)) this.venues.list.push(v);
    if (!v.home) { this.#cover(v, false); v.m.shut.open = true; } this.onEnter?.(v);
  }
  #leave(v) { this.onLeave?.(v); this.scene.remove(v.group); v.group = v.inner = null; v.state = 'far'; this.live.splice(this.live.indexOf(v), 1); const L = this.venues.list; L.splice(L.indexOf(v), 1); if (v.home) { const l = this.leafOf(v); if (l) l.a = l.goal = 0; v.m.shut.open = false; } else { this.#cover(v, true); v.m.shut.open = false; } }
  // The painted front gives way to the real one
  #cover(v, on) { const g = this.world.covers.geometry, I = g.index; for (const [a, b] of v.m.cover || []) for (let q = a / 4; q < b / 4; q++) { const k = q * 6, n = q * 4; [n, n + 1, n + 2, n, n + 2, n + 3].forEach((x, i) => { I.array[k + i] = on ? x : 0; }); I.addUpdateRange(k, 6); } I.needsUpdate = true; }

  // For someone on foot making for (x, z): the next point on the way, through doors and up or down stairs. Null: straight on
  way(w, x, z, lv) {
    const mine = this.venues.within(w.x, w.z), den = this.venues.within(x, z), my = w.lv || 0; const S = mine?.head.info.stairs;
    if (S && (mine !== den ? my : my !== lv || this.#on(mine, w))) { const [x0, x1, y0, y1] = S, m = (x0 + x1) / 2, e = Math.sign(y1 - y0), up = mine === den && lv, foot = mine.toWorld(m, -(y0 - e * 0.5)), top = mine.toWorld(m, -(y1 + e * 0.5)), [from, to] = up ? [foot, top] : [top, foot]; if (this.#on(mine, w) || Math.hypot(from[0] - w.x, from[1] - w.z) < 0.6) return to; if (mine === den ? my !== lv : my) return from; }
    if (den === mine) { w.gate = 0; return null; } const v = mine || den, d = v.door ?? 0.6, from = v.toWorld(d, mine ? -1.2 : 1.8), to = v.toWorld(d, mine ? 1.8 : -1.2); if (!w.gate && Math.hypot(from[0] - w.x, from[1] - w.z) < 0.9) w.gate = 4; return w.gate > 0 ? to : from;
  }
  #on(v, w) { const [a, b] = v.toLocal(w.x, w.z), [x0, x1, y0, y1] = v.head.info.stairs; return a > x0 - 0.1 && a < x1 + 0.1 && -b > Math.min(y0, y1) - 0.1 && -b < Math.max(y0, y1) + 0.1; }
}
