// The way to the pinned place: found along the traffic lanes, drawn as a blue
// line on the road, with the next turn in words. Follows the player and is
// worked out again when they leave it.
import * as THREE from 'three';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), GAP = 2, AHEAD = 100, NARROW = 1e5, SPEED = [0, 1.35, 1, 0.85, 0.75];

export class Nav {
  constructor(world, traffic, scene, names, narrow = []) {
    Object.assign(this, { world, traffic, names, pin: null, line: null, k: 0, lost: 0, wrong: 0, clock: 0 });
    // Every lane, and for one-way roads the way against the arrows as a last resort
    const list = traffic.lanes.map((l) => ({ line: l.line, start: l.start, end: l.end, L: l.L, cls: l.cls, road: l.road, sj: l.sj, ej: l.ej, y0: l.y0, y1: l.y1, short: l.short })), two = new Set(traffic.lanes.map((l) => `${l.road}${l.back}`));
    for (const l of traffic.lanes) if (!two.has(`${l.road}${!l.back}`)) { two.add(`${l.road}${!l.back}`); list.push({ ...list[traffic.lanes.indexOf(l)], line: [...l.line].reverse(), start: l.end, end: l.start, sj: l.ej, ej: l.sj, y0: l.y1 + Math.PI, y1: l.y0 + Math.PI, against: true }); }
    // Lanes too narrow for the traffic, both ways unless marked one-way
    narrow.forEach(([a, b, one, p], i) => { const line = []; for (let k = 0; k < p.length; k += 2) line.push([p[k] / 100, p[k + 1] / 100]); let L = 0; for (let k = 1; k < line.length; k++) L += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]); for (const back of [false, true]) { const q = back ? [...line].reverse() : line, yaw = (u, v) => Math.atan2(v[0] - u[0], v[1] - u[1]); list.push({ line: q, start: back ? b : a, end: back ? a : b, L, cls: 0, road: NARROW + i, y0: yaw(q[0], q[1]), y1: yaw(q.at(-2), q.at(-1)), short: L < 15, against: one === (back ? 1 : -1) }); } });
    for (const l of list) if (l.road >= NARROW) for (let i = 1; i < l.line.length && !l.tight; i++) { const p = l.line[i - 1], q = l.line[i], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5); for (let k = 0; k <= n; k++) world.collision.circle(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, 0.95, () => { l.tight = true; }, 0.1); } // no room for a car
    this.arcs = list; this.from = new Map(); list.forEach((l, i) => { l.i = i; if (!this.from.has(l.start)) this.from.set(l.start, []); this.from.get(l.start).push(l); }); this.#build(scene);
  }
  name(road) { return this.names.of(road); }

  #touch(l, x, z) { // closest place on a lane: distance, metres from its start
    let bd = 1e9, bs = 0, s = 0; for (let i = 1; i < l.line.length; i++) { const p = l.line[i - 1], q = l.line[i], ux = q[0] - p[0], uz = q[1] - p[1], L = Math.hypot(ux, uz) || 1e-6, t = clamp(((x - p[0]) * ux + (z - p[1]) * uz) / L, 0, L), d = Math.hypot(x - p[0] - ux / L * t, z - p[1] - uz / L * t); if (d < bd) { bd = d; bs = s + t; } s += L; } return [bd, bs, s];
  }
  #cut(l, a, b) { // the part of a lane between two distances from its start
    const out = []; let s = 0; for (let i = 1; i < l.line.length; i++) { const p = l.line[i - 1], q = l.line[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-6, at = (d) => [p[0] + (q[0] - p[0]) * d / L, p[1] + (q[1] - p[1]) * d / L]; if (!out.length && a <= s + L) out.push(at(Math.max(0, a - s))); if (b <= s + L) { out.push(at(Math.max(0, b - s))); return out; } if (out.length) out.push(q); s += L; } return out;
  }

  nearest(x, z) { let b = null, bd = 1e9; for (const l of this.arcs) { const [d, s] = this.#touch(l, x, z); if (d < bd) { bd = d; b = this.#cut(l, s, s)[0]; } } return b; }

  // Shortest way; walkers may go either way, drivers keep to the one-ways
  route(from, to, foot) {
    const N = this.arcs.length, cost = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), start = new Array(N), done = new Uint8Array(N), open = [], rate = (l) => l.L * (foot ? 1 : SPEED[l.cls + 1] * (l.against ? 7 : 1) * (l.tight ? 15 : 1));
    const ends = this.arcs.map((l) => this.#touch(l, to.x, to.z)), near = Math.min(...ends.map((e) => e[0])), goal = (i) => ends[i][0] < near + 9 && !((this.arcs[i].against || this.arcs[i].tight) && !foot), first = this.arcs.map((l) => this.#touch(l, from.x, from.z)), close = Math.min(...first.map((e) => e[0]));
    const push = (i, c, p) => { if (c < cost[i]) { cost[i] = c; prev[i] = p; open.push(i); } }; let best = -1, bc = Infinity, via = -1;
    this.arcs.forEach((l, i) => { const [d, s, L] = first[i]; if (d > close + (foot ? 14 : 6)) return; const [px, pz] = this.#cut(l, s, Math.min(L, s + 2)).at(-1), [ox, oz] = this.#cut(l, s, s)[0], face = from.yaw === undefined || foot ? 0 : (1 - Math.cos(Math.atan2(px - ox, pz - oz) - from.yaw)) * 26; start[i] = s;
      const extra = d * 4 + face; if (goal(i) && ends[i][1] >= s - 1) { const c = extra + ends[i][1] - s + ends[i][0] * 3; if (c < bc) { bc = c; best = i; via = -1; } } push(i, extra + rate(l) * (1 - s / (L || 1)), -1); });
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[k]]) k = i; const i = open[k]; open[k] = open.at(-1); open.pop(); if (done[i]) continue; done[i] = 1; if (cost[i] >= bc) break; const a = this.arcs[i];
      for (const b of this.from.get(a.end) || []) { const t = Math.abs(wrap(b.y0 - a.y1)), c = cost[i] + (foot ? 0 : t > 2.6 ? (a.short || b.short ? 25 : 90) : t > 0.6 ? 9 : 0); if (goal(b.i)) { const e = c + rate(b) * ends[b.i][1] / (ends[b.i][2] || 1) + ends[b.i][0] * 3; if (e < bc) { bc = e; best = b.i; via = i; } } push(b.i, c + rate(b), i); }
    }
    if (best < 0) return null; const way = [best]; for (let i = via; i >= 0 && way.length < 900; i = prev[i]) way.unshift(i);
    const raw = [], corners = []; way.forEach((i, n) => { const l = this.arcs[i], L = first[i][2], a = n ? 0 : start[i] ?? 0, b = n === way.length - 1 ? ends[i][1] : L; if (n && raw.length && (l.road >= NARROW || this.arcs[way[n - 1]].road >= NARROW || this.traffic.junctions.has(l.sj))) corners.push([raw.length, l.sj]); for (const p of this.#cut(l, a, b)) raw.push([...p, l.road, corners.length]); });
    return this.#shape(raw, corners, to, foot);
  }

  // Even steps, rounded corners, on the footpath for a walker; and the turns in words
  #shape(raw, corners, to, foot) {
    let pts = [raw[0]], left = GAP; for (let i = 1; i < raw.length; i++) { const p = raw[i - 1], q = raw[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-3) continue; let s = left; for (; s <= L; s += GAP) pts.push([p[0] + (q[0] - p[0]) * s / L, p[1] + (q[1] - p[1]) * s / L, q[2], q[3]]); left = s - L; } const e = raw.at(-1); pts.push(e);
    const lane = pts;
    if (foot) { const W = this.world, side = pts.map((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[1] - a[1]) / l, uz = -(b[0] - a[0]) / l; for (let d = 0.6; d < 9; d += 0.4) { const x = p[0] + ux * d, z = p[1] + uz * d; if (!W.onRoad(x, z)) { const m = d + 0.9; let ok = true; W.collision.circle(p[0] + ux * m, p[1] + uz * m, 0.25, () => { ok = false; }, 0.4); ok &&= W.collision.clearFraction(p[0], p[1], p[0] + ux * m, p[1] + uz * m, 0.4) >= 1; return [ux, uz, ok ? m : Math.max(0, d - 0.7)]; } } return [ux, uz, 1.5]; }); const far = pts.map(() => 9); pts.forEach((p, i) => { if (i && (p[3] !== pts[i - 1][3] || p[2] !== pts[i - 1][2])) for (let j = -7; j < 7; j++) if (i + j >= 0 && i + j < pts.length) far[i + j] = Math.min(far[i + j], j < 0 ? -j : j + 1); }); // at a corner it crosses on the road
      pts = pts.map((p, i) => { let m = 0, n = 0; for (let j = Math.max(0, i - 4); j <= Math.min(pts.length - 1, i + 4); j++) { m += side[j][2]; n++; } m *= clamp((far[i] - 2) / 4, 0, 1); return [p[0] + side[i][0] * m / n, p[1] + side[i][1] * m / n, p[2], p[3], side[i][0], side[i][1]]; }); }
    for (let r = 0; r < (foot ? 4 : 3); r++) pts = pts.map((p, i) => { const a = pts[i - 1], b = pts[i + 1]; return a && b ? [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4, p[2], p[3], p[4], p[5]] : p; });
    if (!foot) pts = pts.map((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0], p[1], p[2], p[3], (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    for (let r = 0; r < 5; r++) pts = this.#around(pts, foot ? 0.5 : 1.05, foot ? 0.4 : 0.1);
    if (foot) for (let r = 0; r < 4; r++) { const back = new Map(); pts.forEach((p, i) => { const q = pts[i + 1]; if (q && !this.#open(p[0], p[1], q, 0.4, 0.4)) for (let j = -3; j <= 4; j++) back.set(i + j, Math.max(back.get(i + j) || 0, 1 - Math.max(0, Math.abs(j - 0.5) - 1.5) / 3)); }); if (!back.size) break; pts = pts.map((p, i) => { const k = back.get(i); return k ? [p[0] + (lane[i][0] - p[0]) * k, p[1] + (lane[i][1] - p[1]) * k, ...p.slice(2)] : p; }); } // no way through: walk on the road there
    const turns = [], yaw = (i, j) => { const a = pts[clamp(i, 0, pts.length - 1)], b = pts[clamp(j, 0, pts.length - 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    for (let c = 1; c <= corners.length; c++) { let i = pts.findIndex((p) => p[3] >= c); if (i < 1) continue; const t = wrap(yaw(i + 4, i + 9) - yaw(i - 9, i - 4)); if (Math.abs(t) < 0.6 || i > pts.length - 4 || i < 3) continue; const last = turns.at(-1); if (last && i - last.i < (foot ? 16 : 9)) { last.t = wrap(yaw(i + 4, i + 9) - yaw(last.i - 9, last.i - 4)); last.road = pts[Math.min(pts.length - 1, i + 6)][2]; if (Math.abs(last.t) < 0.6) turns.pop(); continue; } turns.push({ i, t, road: pts[Math.min(pts.length - 1, i + 6)][2] }); }
    return { pts, turns, L: (pts.length - 1) * GAP, end: Math.hypot(to.x - pts.at(-1)[0], to.z - pts.at(-1)[1]) };
  }

  #clear(x, z, wide, low) {
    let ok = true; this.world.collision.circle(x, z, wide, () => { ok = false; }, low);
    if (ok) for (const b of this.traffic.parkedNear(x, z)) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c - dz * s) < b.spec.hw + wide - 0.1 && Math.abs(dx * s + dz * c) < b.spec.hl + wide) return false; }
    return ok;
  }
  #open(x, z, q, wide, low) { return this.#clear(x, z, wide, low) && (!q || this.world.collision.clearFraction(x, z, q[0], q[1], low) >= 1 && [0.25, 0.5, 0.75].every((t) => this.#clear(x + (q[0] - x) * t, z + (q[1] - z) * t, wide, low))); }
  // The line steps round trees, poles, dividers and walls, towards the road
  #around(pts, wide, low) {
    const open = (x, z, q) => this.#open(x, z, q, wide, low);
    let any = false; const shift = pts.map((p, i) => { if (p[4] === undefined || open(p[0], p[1], pts[i + 1])) return 0; for (let d = 0.3; d < 6; d += 0.3) for (const e of [d, -d]) if (open(p[0] - p[4] * e, p[1] - p[5] * e, pts[i + 1] && [pts[i + 1][0] - p[4] * e, pts[i + 1][1] - p[5] * e])) { any = true; return e + 0.15 * Math.sign(e); } return 0; });
    return any ? pts.map((p, i) => { let m = 0; for (let j = Math.max(0, i - 4); j <= Math.min(pts.length - 1, i + 4); j++) { const v = shift[j] * (1 - Math.abs(i - j) / 5); if (Math.abs(v) > Math.abs(m)) m = v; } return m ? [p[0] - p[4] * m, p[1] - p[5] * m, p[2], p[3], p[4], p[5]] : p; }) : pts;
  }

  set(pin) { this.pin = pin; this.line = null; this.k = this.lost = this.wrong = 0; this.shown = -1; this.ribbon.visible = this.beam.visible = false; }
  plan(p, foot) { this.line = this.pin && this.route(p, this.pin, foot); this.foot = foot; this.k = 0; this.lost = this.wrong = 0; this.shown = -1; return this.line; }
  get left() { return this.line ? (this.line.pts.length - 1 - this.k) * GAP + this.line.end : 0; }

  // p: where the player is, how they face, how fast
  update(dt, p, foot) {
    if (!this.pin) return; this.clock += dt; const straight = Math.hypot(this.pin.x - p.x, this.pin.z - p.z);
    if (straight < (foot ? this.pin.r ?? 7 : Math.max(13, this.pin.r ?? 0)) && (foot || Math.abs(p.v) < 9)) { const done = this.pin; this.set(null); this.onArrive?.(done); return; }
    if (!this.line || this.foot !== foot) this.plan(p, foot); const pts = this.line?.pts; if (!pts) return;
    let bd = 1e9, bk = this.k; for (let i = Math.max(0, this.k - 12); i < Math.min(pts.length, this.k + 50); i++) { const d = Math.hypot(pts[i][0] - p.x, pts[i][1] - p.z); if (d < bd - 0.01) { bd = d; bk = i; } } this.k = bk; this.off = bd;
    const q = pts[Math.min(pts.length - 1, bk + 3)], o = pts[Math.max(0, bk - 1)], against = !foot && p.v > 4 && Math.cos(Math.atan2(q[0] - o[0], q[1] - o[1]) - p.yaw) < -0.4; this.lost = bd > (foot ? 24 : 17) ? this.lost + dt : 0; this.wrong = against ? this.wrong + dt : 0;
    if ((this.lost > 0.7 || this.wrong > 1.8) && this.clock > (this.again || 0)) { this.again = this.clock + 2.5; this.plan(p, foot); return; }
    if (this.shown < 0 || Math.abs(this.k - this.shown) > 3) this.#lay();
    this.ribbon.material.uniforms.time.value = this.clock; this.beam.rotation.y += dt * 0.8;
  }
  // What to do next: { t, text, d }
  next() {
    if (!this.pin || !this.line) return null; const n = this.line.turns.find((t) => t.i > this.k + 1); if (!n) return { t: null, d: this.left, text: this.pin.title || 'Pinned place' };
    const road = this.name(n.road), a = Math.abs(n.t), way = a > 2.4 ? 'Make a U-turn' : a < 1 ? (n.t > 0 ? 'Bear left' : 'Bear right') : n.t > 0 ? 'Turn left' : 'Turn right'; return { t: n.t, d: (n.i - this.k) * GAP, text: road ? `${way} · ${road}` : way };
  }

  // --- The blue line on the ground, and the light over the place ------------------
  #build(scene) {
    const n = AHEAD, g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('way', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
    this.ribbon = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { time: { value: 0 } },
      vertexShader: 'attribute vec3 way; varying vec3 w; varying float d; void main(){ w=way; vec4 m=modelViewMatrix*vec4(position,1.); d=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `uniform float time; varying vec3 w; varying float d; void main(){ float e=abs(w.x), f=fwidth(w.x)+.001; float body=1.-smoothstep(1.-f*1.5,1.,e); float s=fract((w.y+e*1.1*w.z)/7.-time*.55), a=smoothstep(.0,.03,s)*(1.-smoothstep(.13,.16,s))*(1.-smoothstep(.62,.68,e));
        vec3 c=mix(vec3(.01,.16,.95),vec3(.01,.08,.55),smoothstep(.74,.8,e)); c=mix(c,vec3(.75,.88,1.),a*(1.-smoothstep(60.,110.,d))); gl_FragColor=vec4(c,body*.86*smoothstep(1.5,5.,w.y+3.)*(1.-smoothstep(120.,185.,d))); #include <colorspace_fragment>
      }`.replace('#include', '\n#include') })); this.ribbon.frustumCulled = false; this.ribbon.visible = false; this.ribbon.renderOrder = 2;
    const b = this.beam = new THREE.Group(), glow = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 60, 24, 1, true).translate(0, 30, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h; void main(){ h=position.y/60.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor=vec4(vec3(.12,.42,1.)*.75*pow(1.-h,2.2),1.); }' }));
    const pin = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.28, 0.75], [0.55, 1.35], [0.62, 1.7], [0.5, 2.05], [0.25, 2.25], [0, 2.3]].map(([x, y]) => new THREE.Vector2(x, y)), 20), new THREE.MeshStandardMaterial({ color: 0x1668ff, emissive: 0x0b3fb8, emissiveIntensity: 0.7, roughness: 0.3 })); pin.position.y = 2.6; b.add(glow, pin); b.visible = false; scene.add(this.ribbon, b);
  }
  #lay() {
    this.shown = this.k; const { pts, end } = this.line, P = this.ribbon.geometry.attributes.position, A = this.ribbon.geometry.attributes.way, W = this.world, w = this.foot ? 0.42 : 0.95, from = Math.max(0, this.k - 1), list = pts.slice(from, from + AHEAD); if (list.length < AHEAD && end > 3) { const o = pts.at(-1), n = Math.min(AHEAD - list.length, Math.ceil(end / GAP)); for (let i = 1; i <= n; i++) list.push([o[0] + (this.pin.x - o[0]) * i / n, o[1] + (this.pin.z - o[1]) * i / n]); }
    list.forEach((p, i) => { const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[1] - a[1]) / l * w, uz = -(b[0] - a[0]) / l * w; for (const s of [1, -1]) { const x = p[0] + ux * s, z = p[1] + uz * s, j = i * 2 + (s < 0 ? 1 : 0); P.setXYZ(j, x, Math.max(W.footAt(x, z), W.footAt(p[0], p[1])) + 0.045, z); A.setXYZ(j, s, i * GAP, w); } });
    P.needsUpdate = A.needsUpdate = true; this.ribbon.geometry.setDrawRange(0, Math.max(0, (list.length - 1) * 6)); this.ribbon.visible = list.length > 1; this.beam.position.set(this.pin.x, W.footAt(this.pin.x, this.pin.z), this.pin.z); this.beam.visible = true;
  }
}
