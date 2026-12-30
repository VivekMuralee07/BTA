import * as THREE from 'three';
import { SPEC, PAINTS, VEHICLES, FAR } from './world/models.js';
import { Signals } from './signals.js';
import { Dents, dentable } from './damage.js';
import { lie, G } from './ground.js';

// Every vehicle apart from the player's own. A vehicle is in one of these modes:
//   parked - standing at the kerb   drive - following a lane
//   free   - knocked loose          rest  - stopped after a knock
//   hunt   - police on a call, steered by police.js
const CELL = 10, ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const LIMIT = [0, 6.5, 9.5, 12.5]; // m/s by road class: side street, busy street, main road
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PATROLS = 3;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const CAP = 110, MOST = 48; // vehicles with their own dented shape at one time
const lookup = (w, table) => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return table[i]; return table[0]; };

export class Traffic {
  constructor(world, mats, scene, fx) {
    Object.assign(this, { world, mats, scene, fx, target: 80, range: 270, tick: 0, clock: 0, moving: [], own: [], walkers: [], foot: null });
    this.grid = new Map();
    for (const p of world.parked) this.#store({ ...p, spec: SPEC[p.kind], mode: 'parked', vx: 0, vz: 0, w: 0, dmg: 0, tilt: SPEC[p.kind].two ? 0.12 : 0 });
    this.shapes = Object.fromEntries(Object.entries(VEHICLES).map(([k, make]) => [k, SPEC[k].two ? make() : dentable(make(), k === 'bus' ? 0.9 : 0.34)]));
    const many = (set) => Object.fromEntries(Object.entries(set).map(([k, make]) => {
      const g = make(), live = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('live', live); // wheel turn and brake lamps
      const m = new THREE.InstancedMesh(g, mats.vehicle[k], CAP); m.live = live; m.setColorAt(0, new THREE.Color()); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return [k, m];
    }));
    this.inst = many(VEHICLES); this.far = many(FAR);
    this.#lanes(world.roads);
    this.signals = new Signals(this.lanes, world, scene, mats.painted);
  }

  // --- Lanes ---------------------------------------------------------------
  #lanes(roads) {
    const root = []; const find = (i) => { while (root[i] !== undefined && root[i] !== i) i = root[i]; return i; };
    const len = (p) => { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 100; return s; };
    for (const [a, b, , , , p] of roads) if (len(p) < 15) root[find(a)] = find(b); // nearby corners act as one junction
    const arms = new Map(), out = this.from = new Map(); this.lanes = [];
    for (const [road, [a, b, cls, f, r, p]] of roads.entries()) {
      const L = len(p), A = find(a), B = find(b), short = L < 15;
      if (!short) for (const n of [A, B]) arms.set(n, (arms.get(n) || 0) + 1);
      for (const [offs, back] of [[f, false], [r, true]]) for (const off of offs) {
        const pts = []; for (let i = 0; i < p.length; i += 2) pts.push([p[i] / 100, p[i + 1] / 100]);
        let line = pts.map((q, i) => { const u = pts[Math.max(0, i - 1)], v = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [q[0] + (v[1] - u[1]) / l * off / 100, q[1] - (v[0] - u[0]) / l * off / 100]; });
        if (back) line.reverse();
        const [s, e, sj, ej] = back ? [b, a, B, A] : [a, b, A, B]; line = trim(line, Math.min(short ? 1 : 6, L * 0.35));
        const lane = { road, back, line, cls, short, L, start: s, end: e, sj, ej, y0: yawOf(line[0], line[1]), y1: yawOf(line[line.length - 2], line[line.length - 1]) };
        this.lanes.push(lane); if (!out.has(s)) out.set(s, []); out.get(s).push(lane);
      }
    }
    this.junctions = new Map([...arms].filter(([, n]) => n > 2).map(([k]) => [k, new Map()]));
    this.good = this.lanes.filter((l) => !l.short && l.L > 16);
  }

  // --- Vehicles with somewhere to go: rivals, cars to follow, cars that follow you ----
  // How far every corner is from a place, along the lanes
  reachTo(x, z) { const bad = new Set(); let w; for (let n = 0; n < 12; n++) { w = this.#reach(x, z, bad); if (w.D.size > this.into.size * 0.5) return w; for (const l of w.goals.keys()) bad.add(l); } return w; } // a cut-off stub of road will not do
  #reach(x, z, bad) {
    const near = this.lanes.map((l) => { let bd = 1e9, bs = 0, s = 0; for (let i = 1; i < l.line.length; i++) { const p = l.line[i - 1], q = l.line[i], ux = q[0] - p[0], uz = q[1] - p[1], L = Math.hypot(ux, uz) || 1e-6, t = clamp(((x - p[0]) * ux + (z - p[1]) * uz) / L, 0, L), d = Math.hypot(x - p[0] - ux / L * t, z - p[1] - uz / L * t); if (d < bd) { bd = d; bs = s + t; } s += L; } return [bd, bs]; }), low = Math.min(...near.map((n, i) => (bad.has(this.lanes[i]) ? 1e9 : n[0])));
    const goals = new Map(), D = new Map(), into = this.into ??= (() => { const m = new Map(); for (const l of this.lanes) { if (!m.has(l.end)) m.set(l.end, []); m.get(l.end).push(l); } return m; })(), open = [];
    this.lanes.forEach((l, i) => { if (near[i][0] < low + 9 && !bad.has(l)) { goals.set(l, near[i][1]); const d = near[i][1] + near[i][0]; if (d < (D.get(l.start) ?? 1e9)) { D.set(l.start, d); open.push(l.start); } } });
    while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (D.get(open[i]) < D.get(open[k])) k = i; const n = open[k]; open[k] = open.at(-1); open.pop(); const d = D.get(n); for (const l of into.get(n) || []) if ((D.get(l.start) ?? 1e9) > d + l.L + 2) { D.set(l.start, d + l.L + 2); open.push(l.start); } }
    let p = [x, z], pd = 1e9; for (const l of goals.keys()) for (let i = 1; i < l.line.length; i++) { const a = l.line[i - 1], b = l.line[i], L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L, 0, 1), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = Math.hypot(q[0] - x, q[1] - z); if (d < pd) { pd = d; p = q; } }
    return { x: p[0], z: p[1], D, goals };
  }
  #left(plan, l) { return plan.way.goals.has(l) ? plan.way.goals.get(l) : l.L + (plan.way.D.get(l.end) ?? 9e3); }
  // Puts a vehicle on the road at (x, z) with a plan: { way, speed, bold (ignores lamps and overtakes) }
  send({ kind, color, x, z, yaw, tag }, plan) {
    let best = null, bs = 1e9; for (const l of this.lanes) for (let i = 0; i + 1 < l.line.length; i++) { const p = l.line[i], q = l.line[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = clamp(((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / (L * L), 0, 0.98), a = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], s = Math.hypot(a[0] - x, a[1] - z) + (yaw === undefined ? 0 : (1 - Math.cos(yawOf(p, q) - yaw)) * 12) + Math.min(60, this.#left(plan, l) * 0.02); if (s < bs) { bs = s; best = [l, i, a]; } }
    const [lane, i, at] = best; for (const o of [...this.moving]) if (!o.plan && Math.hypot(o.x - at[0], o.z - at[1]) < 9) this.#remove(o);
    const v = { kind, spec: SPEC[kind], mode: 'drive', color, x: at[0], z: at[1], yaw: lane.y0, vx: 0, vz: 0, w: 0, dmg: 0, tilt: 0, temper: 1, v: 0, wait: 0, traffic: true, plan, tag }; this.#route(v, lane, i, at); this.moving.push(v); return v;
  }
  // Another place to make for: carry on, or turn round in the road if that is much shorter
  aim(v, way, must = false) {
    v.plan.way = way; if (v.mode !== 'drive') return; v.ends = false; const l0 = v.lane, rest = v.cum[v.cum.length - 1] - v.s, on = l0.L - rest, D = (l) => way.D.get(l.end) ?? 9e3, g0 = way.goals.get(l0); let best = null, bs = must ? 1e9 : (g0 !== undefined && g0 > on ? g0 - on : rest + D(l0)) - 40;
    for (const l of this.lanes) { let s = 0; for (let i = 0; i + 1 < l.line.length; i++) { const p = l.line[i], q = l.line[i + 1], ux = q[0] - p[0], uz = q[1] - p[1], L = Math.hypot(ux, uz) || 1e-6, t = ((v.x - p[0]) * ux + (v.z - p[1]) * uz) / L; if (t >= -1 && t <= L + 1 && Math.hypot(v.x - p[0] - ux / L * t, v.z - p[1] - uz / L * t) < 13 && Math.abs(wrap(yawOf(p, q) - v.yaw)) > 2) { const at = s + t, g = way.goals.get(l), c = 30 + (g !== undefined && g > at ? g - at : l.L - at + D(l)); if (c < bs) { bs = c; best = [l, i]; } } s += L; } }
    if (!best) return; const yaw = v.yaw; this.#release(v); this.#route(v, best[0], best[1], [v.x, v.z]); v.yaw = yaw; snap(v);
  }
  // A free place at the kerb near here, taken from whoever is parked there
  slot(x, z, r = 70, busy = [], kind = 'car') {
    let best = null, bd = r; const two = SPEC[kind].two; if (kind !== 'bus') for (const c of this.grid.values()) for (const b of c) { if (b.mode !== 'parked' || b.tag || (!two && (b.spec.two || (kind !== 'auto' && b.kind === 'auto')))) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < bd && !busy.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 7)) { bd = d; best = b; } }
    if (best) { this.#remove(best); if (best.mesh) { best.mesh.setMatrixAt(best.index, ZERO); best.mesh.instanceMatrix.needsUpdate = true; best.mesh = null; } return { x: best.x, z: best.z, yaw: best.yaw }; }
    let at = null, ad = 1e9; for (const l of this.good) for (let i = 0; i + 1 < l.line.length; i++) { const p = l.line[i], q = l.line[i + 1], n = Math.max(1, Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8)); for (let k = 0; k < n; k++) { const u = p[0] + (q[0] - p[0]) * k / n, v = p[1] + (q[1] - p[1]) * k / n, d = Math.hypot(u - x, v - z) + (l.L < 30 ? 12 : 0); if (d < ad && !busy.some((o) => Math.hypot(o.x - u, o.z - v) < 9)) { ad = d; at = [u, v, yawOf(p, q)]; } } }
    const [u, v, yaw] = at, c = Math.cos(yaw), s = Math.sin(yaw), w = SPEC[kind].hw; let off = 0; const free = (o) => [-1, 0, 1].every((e) => { let ok = true; this.world.collision.circle(u + c * o + s * e * SPEC[kind].hl * 0.7, v - s * o + c * e * SPEC[kind].hl * 0.7, w + 0.15, () => { ok = false; }, 0.1); return ok; }); // the left edge of the road, or the verge beside it
    for (let o = 0; o < 7; o += 0.3) { if (!free(o)) break; off = o; if (!this.world.onRoad(u + c * (o - w), v - s * (o - w))) break; } return { x: u + c * off, z: v - s * off, yaw };
  }
  // A vehicle standing somewhere, ready for the player
  stand({ kind, color, x, z, yaw, tag, dmg = 0 }) { const b = { kind, spec: SPEC[kind], color, x, z, yaw, vx: 0, vz: 0, w: 0, dmg, tilt: SPEC[kind].two ? 0.12 : 0, tag, stolen: false }; for (const o of [...this.moving]) if (!o.plan && Math.hypot(o.x - x, o.z - z) < 7) this.#remove(o); for (const o of this.parkedNear(x, z)) if (!o.tag && !o.mine && Math.hypot(o.x - x, o.z - z) < o.spec.hl + b.spec.hl) this.slotless(o); this.abandon(b); b.driven = true; return b; }
  slotless(o) { if (o.mesh) { o.mesh.setMatrixAt(o.index, ZERO); o.mesh.instanceMatrix.needsUpdate = true; o.mesh = null; } this.#remove(o); }

  #next(v, lane) {
    if (v.plan) { let b = null, bs = 1e9; for (const l of this.from.get(lane.end) || []) { const s = this.#left(v.plan, l) + (Math.abs(wrap(l.y0 - lane.y1)) > 2.5 ? 60 : 0); if (s < bs) { bs = s; b = l; } } return b; }
    const all = this.from.get(lane.end) || []; let best = null, total = 0;
    for (const l of all) {
      const turn = Math.abs(wrap(l.y0 - lane.y1));
      let w = l.cls * (turn < 0.5 ? 3 : 1); if (turn > 2.5) w = 0.002; if (v.kind === 'bus' && l.cls < 2) w *= 0.001;
      total += w; if (Math.random() * total < w) best = l;
    }
    return best;
  }

  #extend(v) { // keep at least 45 m of road mapped out ahead
    while (!v.ends && v.cum[v.cum.length - 1] - v.s < 45) {
      const lane = v.lane, n = this.#next(v, lane), p = v.path, a = p[p.length - 1]; if (!n) { v.ends = true; break; }
      const b = n.line[0], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = d * 0.42, s = v.cum[v.cum.length - 1];
      if (!lane.short && this.junctions.has(lane.ej)) v.gates.push({ s, j: lane.ej, yaw: lane.y1, straight: Math.abs(wrap(n.y0 - lane.y1)) < 0.6 });
      const c1 = [a[0] + Math.sin(lane.y1) * k, a[1] + Math.cos(lane.y1) * k], c2 = [b[0] - Math.sin(n.y0) * k, b[1] - Math.cos(n.y0) * k];
      for (let i = 1; i <= 7; i++) { const t = i / 7, u = 1 - t; push(v, [0, 1].map((q) => u * u * u * a[q] + 3 * u * u * t * c1[q] + 3 * u * t * t * c2[q] + t * t * t * b[q])); }
      if (!n.short) v.leaves.push(v.cum[v.cum.length - 1] + v.spec.hl);
      for (const q of n.line.slice(1)) push(v, q);
      v.lane = n;
    }
    while (v.cum.length > 3 && v.cum[2] < v.s - 8) { v.cum.shift(); v.path.shift(); }
  }

  #at(v, s) {
    const c = v.cum; let i = 1; while (i < c.length - 1 && c[i] < s) i++;
    const t = clamp((s - c[i - 1]) / (c[i] - c[i - 1] || 1), 0, 1), a = v.path[i - 1], b = v.path[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  // Stretches of lane within reach. Long country roads count several times
  #near(at) {
    const c = this.reach; if (c && Math.hypot(c.x - at.x, c.z - at.z) < 30 && c.r === this.range) return c.list; const list = [], r = this.range; let len = 0;
    for (const l of this.good) { const b = l.box ??= l.line.reduce((q, [x, z]) => [Math.min(q[0], x), Math.max(q[1], x), Math.min(q[2], z), Math.max(q[3], z)], [1e9, -1e9, 1e9, -1e9]); if (at.x < b[0] - r || at.x > b[1] + r || at.z < b[2] - r || at.z > b[3] + r) continue; let i0 = 0, i1 = l.line.length - 1, L = l.L; if (L > 200) { const ok = (p) => Math.hypot(p[0] - at.x, p[1] - at.z) < r + 20; i0 = l.line.findIndex(ok); if (i0 < 0) continue; i1 = Math.max(i0 + 1, l.line.findLastIndex(ok)); if (i1 >= l.line.length) { i1 = l.line.length - 1; i0 = i1 - 1; } L *= (i1 - i0) / (l.line.length - 1); } len += L; for (let k = 0; k < L; k += 110) list.push([l, i0, i1]); }
    this.reach = { x: at.x, z: at.z, r, list, room: len / 60 }; return list;
  }
  get most() { return Math.min(this.target, this.reach ? this.reach.room : this.target); }

  #spawn(player, first) {
    const near = this.#near(player); if (!near.length) return; const [lane, i0, i1] = pick(near), i = i0 + Math.floor(Math.random() * (i1 - i0)), a = lane.line[i], b = lane.line[i + 1], t = Math.random(), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    if (Math.random() > lane.cls / 3 + 0.15) return;
    const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz); if (d > this.range || d < (first ? 16 : 60)) return;
    if (!first && d < this.range * 0.72 && (dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw)) / d > 0.3) return; // never appear in plain view
    const kind = lane.cls > 1 && Math.random() < 0.05 && this.moving.filter((o) => o.kind === 'police').length < PATROLS ? 'police' : lane.cls > 1 ? lookup([3.4, 2.2, 2.2, 3, 2.6, 4, lane.cls > 2 ? 0.9 : 0.35], ['car', 'sedan', 'suv', 'auto', 'bike', 'moto', 'bus']) : lookup([3.4, 2, 2, 2.4, 2.6, 3.4], ['car', 'sedan', 'suv', 'auto', 'bike', 'moto']);
    const spec = SPEC[kind]; for (const o of this.moving) if (Math.hypot(o.x - x, o.z - z) < (spec.two || o.spec.two ? 2 : 3.6) + spec.hl + o.spec.hl) return;
    if (this.moving.filter((o) => o.kind === kind).length > CAP - 6) return;
    const v = { kind, spec, mode: 'drive', color: pick(PAINTS[kind]), x, z, yaw: lane.y0, vx: 0, vz: 0, w: 0, dmg: 0, tilt: 0, temper: 0.85 + Math.random() * 0.3, v: LIMIT[lane.cls] * 0.6, wait: 0, traffic: true };
    this.#route(v, lane, i, [x, z]); this.moving.push(v);
  }
  // A patrol car joining from further away, out of sight
  callPolice(eye, view, can = () => true, close = false) {
    for (let n = 0; n < 400; n++) {
      const lane = pick(this.good); if (!can(lane)) continue; const i = Math.floor(Math.random() * (lane.line.length - 1)), [x, z] = lane.line[i], dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz); if (close ? d < 32 || d > 95 || this.world.collision.clearFraction(eye.x, eye.z, x, z, 1.5) > 0.97 : d < 85 || d > 190 || (d < 150 && (dx * Math.sin(view) + dz * Math.cos(view)) / d > 0.4)) continue;
      if (this.moving.some((o) => Math.hypot(o.x - x, o.z - z) < 8)) continue;
      const b = { kind: 'police', spec: SPEC.police, mode: 'hunt', color: PAINTS.police[0], x, z, yaw: lane.y0, vx: 0, vz: 0, w: 0, dmg: 0, tilt: 0, temper: 1.1, v: 0, wait: 0, traffic: true, holds: [] }; snap(b); this.moving.push(b); return b;
    }
    return null;
  }
  engage(b) { this.#release(b); b.mode = 'hunt'; } // an ordinary patrol answers the call
  standDown(b) { this.moving.splice(this.moving.indexOf(b), 1); b.mode = 'rest'; b.rested = this.clock; b.vx = b.vz = b.w = 0; this.#store(b); if (!this.#resume(b, { x: 1e6, z: 1e6 })) this.#ownShape(b); }
  drop(b) { this.#remove(b); }

  // A fist or boot against the bodywork. (nx, nz): which way it pushes. Riders of two-wheelers come off
  punch(b, x, z, nx, nz, heavy) {
    if (b.spec.two) { if (b.fall || (b.mode !== 'drive' && !heavy)) return false; this.#loosen(b); const side = nx * Math.cos(b.yaw) - nz * Math.sin(b.yaw); b.vx = b.vx * 0.5 + nx * 1.4; b.vz = b.vz * 0.5 + nz * 1.4; this.#topple(b, side); return true; }
    if (!b.dents) this.#ownShape(b); if (!b.dents) return false; b.dmg = Math.min(100, b.dmg + (heavy ? 4.5 : 2)); dent(b, b.dents, x, z, nx, nz, heavy ? 2.8 : 1.7, 0.85); return false;
  }
  // The driver has got out: the vehicle stands where it is, open to anyone
  abandon(b) { if (this.moving.includes(b)) { this.#release(b); this.moving.splice(this.moving.indexOf(b), 1); } b.mode = 'rest'; b.rested = this.clock + 1e6; b.traffic = false; b.driven = false; b.open = true; b.vx = b.vz = b.w = 0; b.rider = null; snap(b); this.#store(b); this.#ownShape(b); b.keep = true; }

  // The player takes a vehicle away, driven or not, or leaves one behind
  take(b) {
    const m = this.moving.indexOf(b); if (m >= 0) { this.#release(b); this.moving.splice(m, 1); } else this.#unstore(b); if (b.mesh) { b.mesh.setMatrixAt(b.index, ZERO); b.mesh.instanceMatrix.needsUpdate = true; b.mesh = null; }
    if (b.solo) { const i = this.own.indexOf(b); if (i >= 0) this.own.splice(i, 1); if (!b.mine) { this.scene.remove(b.solo); b.solo.geometry.dispose(); } }
  }
  adopt(b) { Object.assign(b, { spec: SPEC[b.kind], vx: 0, vz: 0, w: 0, tilt: b.fall ? 1.32 * b.fall : b.spec?.two || SPEC[b.kind].two ? 0.12 : 0, solo: b.mine.root, traffic: false }); snap(b); this.#store(b); this.own.push(b); place(b, 1, this.world); return b; }

  #route(v, lane, i, from) { Object.assign(v, { lane, path: [from], cum: [0], s: 0, gates: [], leaves: [], holds: [], ends: false }); for (const q of lane.line.slice(i + 1)) push(v, q); if (v.path.length < 2) push(v, [from[0] + Math.sin(lane.y1), from[1] + Math.cos(lane.y1)]); this.#extend(v); const p = this.#at(v, 1); v.yaw = yawOf(from, p); snap(v); }

  // --- Driving -------------------------------------------------------------
  #drive(v, dt, player) {
    const sp = v.spec; this.#extend(v);
    const P = v.plan, brave = P?.bold; let limit = P ? P.speed : LIMIT[v.lane.cls] * v.temper; if (v.kind === 'bus') limit *= 0.75; if (v.kind === 'auto') limit *= 0.85;
    const A = this.#at(v, v.s + 3), B = this.#at(v, v.s + 8), bend = Math.abs(wrap(yawOf([v.x, v.z], B) - v.yaw)) + Math.abs(wrap(yawOf(A, B) - v.yaw)) * 0.5;
    let want = Math.min(limit, (2.6 + 1.6 / Math.max(0.09, bend) * 0.75) * (brave ? 1.45 : 1)); if (P?.halt) want = 0;
    // One stream at a time through each junction
    const g = v.gates[0]; let red = false, cause = null;
    if (g) {
      const gap = g.s - v.s - sp.hl, users = this.junctions.get(g.j);
      if (gap < 4 + v.v * v.v / 5) {
        let clear = true; const [lamp, left] = this.signals.at(g.j, g.yaw) || [];
        red = lamp === 'r' || (lamp === 'a' && gap > v.v * v.v / 8);
        for (const [o, yaw, straight] of users.values()) { const d = Math.abs(wrap(yaw - g.yaw)); if (o !== v && !(d < 0.6 || (d > 2.5 && straight && g.straight))) clear = false; }
        if (brave) red = false; if (!red && (clear || brave || v.wait > 14)) { users.set(v, [v, g.yaw, g.straight]); v.holds.push(g.j); v.gates.shift(); } else want = Math.min(want, Math.sqrt(Math.max(0, 5 * (gap - 0.5))));
      }
    }
    while (v.leaves.length && v.s > v.leaves[0]) { v.leaves.shift(); const j = v.holds.shift(); if (j !== undefined) this.junctions.get(j)?.delete(v); }
    // Keep a gap to whatever is in front
    const sin = Math.sin(v.yaw), cos = Math.cos(v.yaw), bold = v.wait > 16;
    let pass = false;
    const look = (o, isPlayer) => {
      if (brave && !isPlayer) { const dx = o.x - v.x, dz = o.z - v.z, f = dx * sin + dz * cos; if (o !== v && !o.plan && f > -4 && f < 24 && Math.abs(dx * cos - dz * sin) < sp.hw + o.spec.hw + 0.5 && Math.cos(o.yaw - v.yaw) > 0) pass = true; if (!o.plan || o === v) return; } if (isPlayer && P?.ram && !P.halt) return;
      if (o === v || (bold && !isPlayer && Math.hypot(player.x - v.x, player.z - v.z) > 14)) return;
      const dx = o.x - v.x, dz = o.z - v.z, f = dx * sin + dz * cos; if (f < 0 || f > 34) return;
      const l = dx * cos - dz * sin, turn = wrap(o.yaw - v.yaw), cs = Math.abs(Math.cos(turn)), sn = Math.abs(Math.sin(turn));
      if (Math.abs(turn) > 2.3 && Math.abs(l) > 1 && !isPlayer) return; // oncoming, in its own lane
      if (Math.abs(l) > sp.hw + cs * o.spec.hw + sn * o.spec.hl + 0.25) return;
      const gap = f - sp.hl - cs * o.spec.hl - sn * o.spec.hw - (sp.two ? 0.9 : 1.5), theirs = Math.max(0, (o.vx * sin + o.vz * cos)); const w = gap < 0 ? 0 : Math.sqrt(theirs * theirs + 6 * gap); if (w < want) { want = w; cause = o; }
    };
    for (const o of this.moving) look(o, false); look(player, true);
    this.#around(v.x, v.z, (o) => { if (o.mode === 'rest') look(o, false); });
    // A siren coming up: pull to the left and let it by
    if (v.kind !== 'police' && !brave) { let siren = false; for (const o of this.moving) if ((o.mode === 'hunt' && !o.officer) || o.plan?.bold) { const dx = v.x - o.x, dz = v.z - o.z, d = Math.hypot(dx, dz); if (d < 32 && Math.hypot(o.vx, o.vz) > 3 && (dx * o.vx + dz * o.vz) > 0 && Math.cos(o.yaw - v.yaw) > 0.5) siren = true; } v.pull = (v.pull || 0) + ((siren && bend < 0.25 ? 0.75 : 0) - (v.pull || 0)) * Math.min(1, dt * 1.6) * (v.v > 0.4 ? 1 : 0); if (siren) want = Math.min(want, 4.5); }
    if (brave) v.pull = (v.pull || 0) + ((pass ? -1.7 : 0) - (v.pull || 0)) * Math.min(1, dt * 2.2) * (v.v > 0.4 ? 1 : 0);
    // Give way to people in the road
    const person = (p) => { const dx = p.x - v.x, dz = p.z - v.z, f = dx * sin + dz * cos; if (f < 0 || f > 22 || Math.abs(dx * cos - dz * sin) > sp.hw + 0.75) return; const gap = f - sp.hl - 1.4, w = gap < 0 ? 0 : Math.sqrt(5 * gap); if (w < want) { want = w; cause = p; } };
    if (!brave) for (const p of this.walkers) person(p); if (this.foot) person(this.foot);
    if (v.grab > 0) { v.grab -= dt; want = 0; v.wait = 0; }
    v.held = red || !!cause?.held; // in a queue at a signal: patience does not run out
    v.v += clamp(want - v.v, (v.grab > 0 ? -14 : -7.5) * dt, (brave ? 4.6 : 2.3) * dt); if (v.v < 0.05 && want < 0.3) v.v = 0;
    v.wait = v.held ? Math.min(v.wait, 2) : v.v < 0.4 ? v.wait + dt : 0; v.roll = ((v.roll || 0) + v.v * dt / (v.kind === 'bus' ? 0.48 : 0.305)) % 6.2832; v.brake = want < v.v - 0.25 || (v.v < 0.3 && want < 0.5);
    v.s += v.v * dt;
    const m = this.#at(v, v.s), axle = sp.hl * 0.62, ahead = this.#at(v, v.s + axle), behind = this.#at(v, Math.max(v.cum[0], v.s - axle));
    const old = v.yaw; v.x = m[0] + cos * (v.pull || 0); v.z = m[1] - sin * (v.pull || 0); v.yaw += wrap(yawOf(behind, ahead) - v.yaw) * Math.min(1, dt * 12);
    v.w = wrap(v.yaw - old) / dt; v.vx = Math.sin(v.yaw) * v.v; v.vz = Math.cos(v.yaw) * v.v;
    if (v.ends && v.s > v.cum[v.cum.length - 1] - 1) { if (v.plan) this.aim(v, v.plan.way, true); else v.gone = true; }
  }

  #walls(b) {
    for (const o of b.spec.offs) this.world.collision.circle(b.x + Math.sin(b.yaw) * o, b.z + Math.cos(b.yaw) * o, b.spec.hw * 0.98, (nx, nz, d) => {
      b.x += nx * d; b.z += nz * d; const px = Math.sin(b.yaw) * o - nx * b.spec.hw, pz = Math.cos(b.yaw) * o - nz * b.spec.hw, vn = (b.vx + b.w * pz) * nx + (b.vz - b.w * px) * nz; if (vn >= 0) return;
      const arm = pz * nx - px * nz, J = -1.2 * vn / (1 / b.spec.m + arm * arm / b.spec.spin); push2(b, px, pz, nx * J, nz * J); this.#damage(b, b.x + px, b.z + pz, nx, nz, J / b.spec.m);
    });
  }

  // --- Knocked vehicles ------------------------------------------------------
  #slide(b, dt) {
    const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), fallen = b.spec.two && b.fall;
    let f = b.vx * sin + b.vz * cos, r = b.vx * cos - b.vz * sin; const cut = (v, a) => v - Math.sign(v) * Math.min(Math.abs(v), a * dt);
    const l = lie(this.world, b.x, b.z, b.yaw, b.spec.hl * 0.7, b.spec.hw * 0.8), wet = this.world.waterAt(b.x, b.z), stiff = Math.hypot(b.vx, b.vz) < 0.3 && Math.hypot(l.gx, l.gz) < 0.3; if (l.gx || l.gz) { const k = stiff ? 0 : G * dt / (1 + l.gx * l.gx + l.gz * l.gz); f -= (l.gx * sin + l.gz * cos) * k; r -= (l.gx * cos - l.gz * sin) * k; } if (wet > 0.1) { const k = Math.exp(-Math.min(3, wet * 2) * dt); f *= k; r *= k; }
    f = cut(f, fallen ? 6 : b.traffic ? 3 : 4.5); r = cut(r, fallen ? 6 : 7.5); b.w = cut(b.w, 3.2) * Math.exp(-1.2 * dt);
    b.vx = f * sin + r * cos; b.vz = f * cos - r * sin; b.x += b.vx * dt; b.z += b.vz * dt; b.yaw += b.w * dt;
    if (fallen) b.tilt += (1.32 * b.fall - b.tilt) * Math.min(1, dt * 7);
    this.#walls(b);
    b.still = Math.hypot(b.vx, b.vz) < 0.2 && Math.abs(b.w) < 0.12 ? (b.still || 0) + dt : 0;
    if (b.still > 0.4 && (!fallen || Math.abs(b.tilt) > 1.2)) { b.mode = 'rest'; b.vx = b.vz = b.w = 0; b.rested = this.clock; this.moving.splice(this.moving.indexOf(b), 1); this.#store(b); }
  }

  // Two vehicles touching: find the deepest overlap and trade momentum there.
  #touch(a, b) {
    if (a === b || ((a.ghost || b.ghost) && !a.player && !b.player) || Math.hypot(a.x - b.x, a.z - b.z) > a.spec.reach + b.spec.reach) return;
    const ra = a.spec.hw * 0.98, rb = b.spec.hw * 0.98, as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw); let D = 0, nx, nz, cx, cz;
    for (const i of a.spec.offs) for (const j of b.spec.offs) {
      const dx = a.x + as * i - b.x - bs * j, dz = a.z + ac * i - b.z - bc * j, d = Math.hypot(dx, dz), o = ra + rb - d;
      if (o > D && d > 1e-5) { D = o; nx = dx / d; nz = dz / d; cx = b.x + bs * j + nx * (rb - o / 2); cz = b.z + bc * j + nz * (rb - o / 2); }
    }
    if (!D) return;
    const A = a.spec.m, B = b.spec.m, pax = cx - a.x, paz = cz - a.z, pbx = cx - b.x, pbz = cz - b.z;
    const rvx = a.vx + a.w * paz - b.vx - b.w * pbz, rvz = a.vz - a.w * pax - b.vz + b.w * pbx, vn = rvx * nx + rvz * nz;
    const aa = paz * nx - pax * nz, ab = pbz * nx - pbx * nz; let inv = 1 / A + aa * aa / a.spec.spin, ib = 1 / B + ab * ab / b.spec.spin;
    let J = vn < 0 ? -1.14 * vn / (inv + ib) : 0; const loose = b.mode === 'free' || b.mode === 'hunt' || J / B > 0.35;
    if (!loose) { ib = 0; J = vn < 0 ? -1.05 * vn / inv : 0; } // a gentle nudge does not shift a braked vehicle
    const share = loose ? B / (A + B) : 1; a.x += nx * D * share; a.z += nz * D * share;
    if (loose) { if (b.mode !== 'free') this.#loosen(b); b.x -= nx * D * (1 - share); b.z -= nz * D * (1 - share); }
    if (!J) return;
    const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz, F = clamp(-vt / (inv + ib) * 0.5, -0.35 * J, 0.35 * J), jx = nx * J + tx * F, jz = nz * J + tz * F;
    push2(a, pax, paz, jx, jz); if (loose) push2(b, pbx, pbz, -jx, -jz);
    if (b.spec.two && J / B > 1.1) this.#topple(b, ab);
    this.#damage(a, cx, cz, nx, nz, J / A); this.#damage(b, cx, cz, -nx, -nz, J / B);
  }

  #loosen(b) {
    if (b.mode === 'hunt') return;
    if (b.mode === 'parked' || b.mode === 'rest') { this.#unstore(b); this.moving.push(b); } else this.#release(b);
    b.mode = 'free'; b.still = 0; snap(b); this.#ownShape(b);
  }
  #topple(b, side) {
    if (b.fall) return; b.fall = side > 0 ? 1 : -1;
    if (b.traffic) this.onSpill?.(b);
  }

  // dv: how much the crash changed this vehicle's speed, in m/s. That is the
  // force of the hit divided by its weight, so it sets how deep the dent goes.
  #damage(b, x, z, nx, nz, dv) {
    if (dv < 0.9) return;
    if (b.onHit) { b.onHit(x, z, nx, nz, dv); return; }
    if (b.lastHit > this.clock - 0.1 && dv < b.lastDv * 1.3) return; b.lastHit = this.clock; b.lastDv = dv;
    if (!b.dents) this.#ownShape(b);
    b.dmg = Math.min(100, b.dmg + (dv - 0.9) * 7);
    if (!b.spec.two) dent(b, b.dents, x, z, nx, nz, dv);
    this.fx.crash(x, 0.6 + this.world.baseAt(x, z), z, dv);
  }
  #ownShape(b) {
    if (b.solo) return;
    if (this.own.length >= MOST) { const far = this.own.reduce((p, o) => (o.mode !== 'drive' && o.mode !== 'free' && o.mode !== 'hunt' && !o.driven && !o.plan && !o.tag && o.far > (p?.far ?? 90) ? o : p), null); if (far) this.#remove(far); }
    if (b.mesh) { b.mesh.setMatrixAt(b.index, ZERO); b.mesh.instanceMatrix.needsUpdate = true; b.mesh = null; }
    const g = this.shapes[b.kind].clone(), c = g.attributes.color, k = new THREE.Color(b.color);
    for (let i = 0; i < c.count; i++) if (Math.min(c.getX(i), c.getY(i), c.getZ(i)) > 0.999) c.setXYZ(i, k.r * 0.998, k.g * 0.998, k.b * 0.998);
    b.solo = new THREE.Mesh(g, this.mats.vehicle[b.kind]); b.solo.castShadow = b.solo.receiveShadow = true; b.solo.rotation.order = 'YXZ'; b.dents = new Dents([g]); this.scene.add(b.solo); this.own.push(b); place(b, 1, this.world);
  }
  #remove(b) {
    if (b.mode === 'drive' || b.mode === 'free' || b.mode === 'hunt') { this.#release(b); const i = this.moving.indexOf(b); if (i >= 0) this.moving.splice(i, 1); } else this.#unstore(b);
    if (b.solo) { this.scene.remove(b.solo); if (b.mine) b.mine.shell[0].dispose(); else b.solo.geometry.dispose(); this.own.splice(this.own.indexOf(b), 1); }
  }
  #release(b) { for (const j of b.holds || []) this.junctions.get(j)?.delete(b); b.holds = []; }

  // --- Bookkeeping -------------------------------------------------------------
  #store(b) { const k = b.cell = Math.floor(b.x / CELL) * 5003 + Math.floor(b.z / CELL); if (!this.grid.has(k)) this.grid.set(k, new Set()); this.grid.get(k).add(b); }
  #unstore(b) { this.grid.get(b.cell)?.delete(b); }
  #around(x, z, fn) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) { const c = this.grid.get(p * 5003 + q); if (c?.size) for (const b of [...c]) fn(b); } }

  parkedNear(x, z) { const o = []; this.#around(x, z, (b) => o.push(b)); return o; }
  populate(player) { for (let i = 0; i < 4000 && this.moving.length < this.most; i++) this.#spawn(player, true); }

  // player: the car. eye: where the player is, in it or on foot
  step(player, dt, eye = player) {
    this.clock += dt; this.signals.update(dt);
    for (const b of this.moving) if (b.mode === 'free') snap(b);
    if (this.tick++ % 2 === 0) for (const v of [...this.moving]) if (v.mode === 'drive') { snap(v); this.#drive(v, dt * 2, player); if (v.gone) this.#remove(v); }
    for (const b of [...this.moving]) if (b.mode === 'free') this.#slide(b, dt);
    for (const b of [...this.moving]) if (b.mode === 'hunt') { snap(b); this.onHunt?.(b, dt); b.x += b.vx * dt; b.z += b.vz * dt; b.yaw += b.w * dt; if (!b.ghost) this.#walls(b); b.roll = ((b.roll || 0) + (b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw)) * dt / 0.345) % 6.2832; }
    const loose = (b) => b.mode === 'free' || b.mode === 'hunt', hot = this.moving.filter(loose);
    for (const a of [player, ...hot]) {
      for (const b of [...this.moving]) if (a !== b && !(loose(b) && a !== player && hot.indexOf(b) < hot.indexOf(a))) this.#touch(a, b);
      this.#around(a.x, a.z, (b) => this.#touch(a, b));
    }
    if (this.tick % 30 === 0) this.#tidy(player, eye);
  }

  #tidy(player, eye) {
    for (const v of [...this.moving]) { const d = Math.hypot(v.x - eye.x, v.z - eye.z); if (v.mode === 'drive' && !v.plan && (d > this.range + 25 || (v.wait > 40 && d > 60))) this.#remove(v); }
    for (const b of [...this.own]) {
      b.far = Math.hypot(b.x - eye.x, b.z - eye.z); if (b.plan && b.mode === 'rest') { if (!b.plan.halt && !b.fall && this.clock - b.rested > 0.4) this.#resume(b, { x: 1e6, z: 1e6 }); continue; } if (b.mode !== 'rest' || (!b.traffic && !b.driven)) continue;
      if (b.far > (b.driven ? 400 : 170)) { if (!b.keep) this.#remove(b); }
      else if (b.traffic && b.dmg < 45 && !b.fall && this.clock - b.rested > 3) this.#resume(b, player);
    }
    this.#near(eye); for (let i = 0; i < 24 && this.moving.length < this.most; i++) this.#spawn(eye, false);
  }
  #resume(b, player) { // shaken but drivable: rejoin the nearest lane going roughly the same way
    if (Math.hypot(player.x - b.x, player.z - b.z) < 6) return false; let best = null, bd = 9;
    for (const l of this.lanes) for (let i = 0; i + 1 < l.line.length; i++) { const p = l.line[i], q = l.line[i + 1], y = yawOf(p, q); if (Math.abs(wrap(y - b.yaw)) > 1.2) continue; const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = clamp(((b.x - p[0]) * (q[0] - p[0]) + (b.z - p[1]) * (q[1] - p[1])) / (L * L), 0, 1), d = Math.hypot(p[0] + (q[0] - p[0]) * t - b.x, p[1] + (q[1] - p[1]) * t - b.z); if (d < bd) { bd = d; best = [l, i]; } }
    if (!best && b.plan) { bd = 60; for (const l of this.lanes) for (let i = 0; i + 1 < l.line.length; i++) { const p = l.line[i], d = Math.hypot(p[0] - b.x, p[1] - b.z) + (1 - Math.cos(yawOf(p, l.line[i + 1]) - b.yaw)) * 6; if (d < bd) { bd = d; best = [l, i]; } } }
    if (!best) return false; const yaw = b.yaw; this.#unstore(b); b.mode = 'drive'; b.v = 0; b.wait = 0; b.temper ??= 0.8; this.#route(b, best[0], best[1], [b.x, b.z]); b.yaw = yaw; snap(b); this.moving.push(b); return true;
  }

  render(one, dt) {
    for (const set of [this.inst, this.far]) for (const m of Object.values(set)) m.count = 0;
    const half = (((this.tick + 1) % 2) + one) / 2; // lane followers move every second step
    for (const b of this.moving) {
      const alpha = b.mode === 'drive' ? half : one;
      b.rx = b.px + (b.x - b.px) * alpha; b.rz = b.pz + (b.z - b.pz) * alpha; b.ryaw = b.pyaw + wrap(b.yaw - b.pyaw) * alpha;
      const l = b.lie = lie(this.world, b.rx, b.rz, b.ryaw, b.spec.hl * 0.65, b.spec.hw * 0.8); b.y = l.y;
      if (b.solo) { place(b, alpha, this.world); if (b.dmg > 60 && b.far < 90 && Math.random() < dt * 5) this.fx.smoke(b.x + Math.sin(b.yaw) * b.spec.hl * 0.7, 1 + b.y, b.z + Math.cos(b.yaw) * b.spec.hl * 0.7, false); continue; }
      const m = (b.far > 55 ? this.far : this.inst)[b.kind], i = m.count++; m.live.array[i * 2] = b.roll || 0; m.live.array[i * 2 + 1] = b.brake || b.mode === 'free' ? 1 : 0; O.position.set(b.rx, l.y, b.rz); O.rotation.set(l.pitch, b.ryaw, b.spec.two ? clamp(b.w * -0.25, -0.35, 0.35) : l.roll, 'YXZ'); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, C.set(b.color));
    }
    for (const set of [this.inst, this.far]) for (const m of Object.values(set)) { m.visible = m.count > 0; m.live.needsUpdate = m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}

const O = new THREE.Object3D(), C = new THREE.Color();
const yawOf = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const snap = (b) => { b.px = b.x; b.pz = b.z; b.pyaw = b.yaw; };
const push = (v, q) => { const l = v.path[v.path.length - 1], d = Math.hypot(q[0] - l[0], q[1] - l[1]); if (d < 0.02) return; v.path.push(q); v.cum.push(v.cum[v.cum.length - 1] + d); };
const push2 = (b, px, pz, jx, jz) => { b.vx += jx / b.spec.m; b.vz += jz / b.spec.m; b.w = clamp(b.w + (pz * jx - px * jz) / b.spec.spin, -7, 7); };
function place(b, t, world) { const m = b.solo, x = b.px + (b.x - b.px) * t, z = b.pz + (b.z - b.pz) * t, yaw = b.pyaw + wrap(b.yaw - b.pyaw) * t, l = b.lie = lie(world, x, z, yaw, b.spec.hl * 0.65, b.spec.hw * 0.8); b.y = l.y; m.position.set(x, l.y + (b.fall ? 0.22 * Math.min(1, Math.abs(b.tilt)) : world.heightAt(b.x, b.z) - world.baseAt(b.x, b.z)), z); m.rotation.set(l.pitch, yaw, b.tilt + l.roll); }
function trim(line, d) { // cut both ends short to leave room for the turn
  const cut = (l) => { let left = d; l = l.slice(); while (l.length > 1) { const L = Math.hypot(l[1][0] - l[0][0], l[1][1] - l[0][1]); if (L > left) { l[0] = [l[0][0] + (l[1][0] - l[0][0]) * left / L, l[0][1] + (l[1][1] - l[0][1]) * left / L]; return l; } if (l.length === 2) return l; left -= L; l.shift(); } return l; };
  return cut(cut(line).reverse()).reverse();
}
// World hit to the vehicle's own frame; deeper and wider for harder hits
export function dent(b, dents, x, z, nx, nz, dv, y = 0.62) {
  const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z, depth = Math.min(0.55, 0.03 + (dv - 0.9) * 0.05);
  dents.hit(dx * c - dz * s, y, dx * s + dz * c, nx * c - nz * s, nx * s + nz * c, depth, 0.55 + depth * 1.7);
}
