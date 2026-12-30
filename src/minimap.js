// The map: one drawing of the whole area, used small in the corner (turning with
// the player) and large on the map screen.
const TAU = Math.PI * 2, C = { land: '#e9eae1', town: '#eeece4', block: '#dcd8cd', blockEdge: '#c6c1b4', park: '#b9dba6', sea: '#8fcbe6', sand: '#f1e2b6', casing: '#c3c6c8', road: '#ffffff', main: '#ffd672', mainEdge: '#dd9f33', text: '#4d5560', route: '#1a6dff', routeEdge: '#0b41b0' };
const ROAD = [[3.6, 1], [5.6, 1.5], [7.6, 2.6], [9.4, 3.6]]; // metres, least pixels
// Small pictures for places, drawn on a 24 by 24 field
export const ICON = {
  garage: 'M21 6.500a5.500 5.500 0 0 1-7.300 5.200L6.500 19a2.300 2.300 0 0 1-3.300-3.300l7.200-7.200A5.500 5.500 0 0 1 17.500 3l-3.300 3.300.7 2.700 2.700.7z', heist: 'M5 8h14l2 12H3zM12 2a4 4 0 0 1 4 4v2h-2V6a2 2 0 0 0-4 0v2H8V6a4 4 0 0 1 4-4zM11 11v6h2v-6z', home: 'M12 3l9 8h-2.500v9H14v-6h-4v6H5.500v-9H3z',
  story: 'M12 2.2l3 6.5 7 .8-5.2 4.8 1.4 7-6.200-3.500-6.200 3.500 1.400-7L2 9.500l7-.8z', job: 'M9 4h6a2 2 0 0 1 2 2v2h3a2 2 0 0 1 2 2v3H2v-3a2 2 0 0 1 2-2h3V6a2 2 0 0 1 2-2zM9 6v2h6V6zM2 14.500h8V16h4v-1.500h8V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
  bank: 'M12 2l10 6v2H2V8zM4 12h3v6H4zM10.500 12h3v6h-3zM17 12h3v6h-3zM2 20h20v2H2z', pub: 'M6 4h10v3h3a2 2 0 0 1 2 2v4a3 3 0 0 1-3 3h-2v4H6zM16 9v5h2a1 1 0 0 0 1-1V9z', mall: 'M5 8h14l1 13H4zM8 8a4 4 0 0 1 8 0h-2a2 2 0 0 0-4 0z', beach: 'M12 3a9 9 0 0 1 9 8H13v9h-2v-9H3a9 9 0 0 1 9-8z', view: 'M2 20 9 7l4 7 2-3 7 9z', art: 'M4 4h16v12H4zM6 6v8h12V6zM8 18h8v2H8zM7 13l3-4 2 2 2-3 3 5z', park: 'M12 2l6 8h-3l4 6h-6v5h-2v-5H5l4-6H6z', road: 'M9 3h2v4h2V3h2l5 18h-4l-1-4H9l-1 4H4zM11 9v3h2V9zM11 14v3h2v-3z', pin: 'M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
};
const shapes = {}, shape = (k) => (shapes[k] ??= new Path2D(ICON[k]));

export class Atlas {
  constructor(map, plan, world, info, places) {
    this.places = places; this.info = info; const first = map.roads.length; this.names = { of: (road) => (road >= 1e5 ? info.names[info.roads[first + road - 1e5] - 1] || '' : road < first ? info.names[info.roads[road] - 1] || '' : COUNTRY[((l) => l && `${l.a}${l.b}`)(plan.lines[road - first])] || '') };
    this.roads = world.roads.map(([a, b, cls, , , p], i) => { const q = []; for (let k = 0; k < p.length; k += 2) q.push([p[k] / 100, p[k + 1] / 100]); return { a, b, cls, q, name: this.names.of(i) }; });
    map.narrow.forEach(([a, b, , p], i) => { const q = []; for (let k = 0; k < p.length; k += 2) q.push([p[k] / 100, p[k + 1] / 100]); this.roads.push({ a, b, cls: 0, q, name: this.names.of(1e5 + i) }); });
    const all = this.roads.flatMap((r) => r.q), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]), PAD = 420; this.reach = [Math.min(...xs) - PAD, Math.min(...zs) - PAD, Math.max(...xs) + PAD, Math.max(...zs) + PAD]; this.box = [Math.min(...xs) - PAD * 6, Math.min(...zs) - PAD, Math.max(...xs) + PAD * 6, Math.max(...zs) + PAD];
    this.path = [0, 1, 2, 3].map((k) => { const p = new Path2D(); for (const r of this.roads) if (r.cls === k) r.q.forEach(([x, z], i) => p[i ? 'lineTo' : 'moveTo'](x, z)); return p; });
    this.tiles = map.tiles.map((t) => { const p = new Path2D(), T = map.tileSize; let n = 0; for (const b of t.build) { n++; for (let i = 0; i < b.p.length; i += 2) p[i ? 'lineTo' : 'moveTo'](b.p[i] / 100, b.p[i + 1] / 100); p.closePath(); } return { x: t.i * T, z: t.j * T, T, p, n }; });
    this.parks = info.parks.map(([name, f]) => { const p = new Path2D(); let x = 0, z = 0; for (let i = 0; i < f.length; i += 2) { p[i ? 'lineTo' : 'moveTo'](f[i], f[i + 1]); x += f[i]; z += f[i + 1]; } p.closePath(); return { name, p, x: x * 2 / f.length, z: z * 2 / f.length, w: Math.hypot(f[0] - f[4], f[1] - f[5]) }; });
    this.halls = places.filter((p) => p.hall).map((p) => { const [w, d] = p.hall, q = new Path2D(), k = [[-w, 0], [w, 0], [w, -d], [-w, -d]]; k.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](...p.toWorld(a, b))); q.closePath(); return q; });
    this.#chains(); this.#land(world);
  }
  // Pieces of the same street joined up, so that its name can be written along it
  #chains() {
    const by = new Map(); for (const r of this.roads) if (r.name) { const k = `${r.name}|${r.cls}`; if (!by.has(k)) by.set(k, []); by.get(k).push([...r.q]); } this.chains = []; const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 16;
    for (const [k, list] of by) { const [name, cls] = k.split('|'); while (list.length) { let c = list.pop(), hit = true; while (hit) { hit = false; for (let i = 0; i < list.length; i++) { const o = list[i]; if (same(c.at(-1), o[0])) c = c.concat(o.slice(1)); else if (same(c.at(-1), o.at(-1))) c = c.concat([...o].reverse().slice(1)); else if (same(c[0], o.at(-1))) c = o.concat(c.slice(1)); else if (same(c[0], o[0])) c = [...o].reverse().concat(c.slice(1)); else continue; list.splice(i, 1); hit = true; break; } } const at = [0]; for (let i = 1; i < c.length; i++) at.push(at[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); this.chains.push({ name, cls: +cls, q: c, at, L: at.at(-1) }); } } this.chains.sort((a, b) => b.cls - a.cls || b.L - a.L);
  }
  #land(world) { // sea, sand and hills, shaded as if lit from the top left
    const K = 14, [x0, z0, x1, z1] = this.box, w = Math.ceil((x1 - x0) / K), h = Math.ceil((z1 - z0) / K), c = this.land = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), P = world.plan, H = new Float32Array((w + 1) * (h + 1)), rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), L = { sea: rgb(C.sea), sand: rgb(C.sand), town: rgb(C.town) };
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) H[j * (w + 1) + i] = P.ground(x0 + i * K, z0 + j * K);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + (i + 0.5) * K, z = z0 + (j + 0.5) * K, y = H[j * (w + 1) + i], deep = world.waterAt(x, z), slope = (y * 2 - H[j * (w + 1) + i + 1] - H[(j + 1) * (w + 1) + i]) / K, e = Math.min(1, Math.max(0, y) / 170); let q; if (deep > 0) { const d = Math.min(1, deep / 9); q = L.sea.map((v, k) => v - d * [44, 32, 16][k]); } else if (P.inTown(x, z)) q = L.town; else if (world.surfaceAt(x, z) === 1) q = L.sand; else { const s = Math.min(1.16, Math.max(0.72, 1 - slope * 0.5)); q = [[205, 222, 184], [186, 200, 150], [196, 186, 152]].reduce((a, v, k) => a.map((b, n) => b + v[n] * Math.max(0, 1 - Math.abs(e * 2 - k))), [0, 0, 0]).map((v) => v * s); } im.data.set([q[0], q[1], q[2], 255], (j * w + i) * 4); }
    g.putImageData(im, 0, 0); this.K = K;
  }

  // Everything that turns and scales with the ground. g is already set so that one unit is one metre
  ground(g, x, z, r, zoom, line = null) {
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(this.land, this.box[0], this.box[1], this.land.width * this.K, this.land.height * this.K); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = C.park; for (const p of this.parks) g.fill(p.p); if (zoom > 0.28) { g.fillStyle = C.block; g.strokeStyle = C.blockEdge; g.lineWidth = 0.9 / zoom; for (const t of this.tiles) if (t.n && Math.abs(t.x + t.T / 2 - x) < r + t.T && Math.abs(t.z + t.T / 2 - z) < r + t.T) { g.fill(t.p); if (zoom > 0.8) g.stroke(t.p); } } g.fillStyle = '#f2c9a5'; for (const p of this.halls) g.fill(p);
    for (const edge of [1, 0]) for (const k of [0, 1, 2, 3]) { const [m, px] = ROAD[k], w = Math.max(m, px / zoom); g.strokeStyle = edge ? (k > 1 ? C.mainEdge : C.casing) : k === 3 ? C.main : k === 2 ? '#ffe9ae' : C.road; g.lineWidth = w + (edge ? 2.2 / zoom : 0); g.stroke(this.path[k]); }
    if (line) this.route(g, line, zoom);
  }
  route(g, { pts, k, pin }, zoom) {
    if (pts.length < 2) return; const step = zoom < 0.3 ? 4 : 2, draw = (from, to) => { g.beginPath(); for (let i = from; i < to; i += step) g[i === from ? 'moveTo' : 'lineTo'](pts[i][0], pts[i][1]); const e = pts[to - 1]; g.lineTo(e[0], e[1]); };
    const w = Math.max(5.5 / zoom, 4); draw(Math.min(k, pts.length - 2), pts.length); g.strokeStyle = C.routeEdge; g.lineWidth = w + 2.4 / zoom; g.stroke(); g.strokeStyle = C.route; g.lineWidth = w; g.stroke(); const e = pts.at(-1); if (Math.hypot(e[0] - pin.x, e[1] - pin.z) > 4) { g.setLineDash([0.1, 9 / zoom]); g.lineWidth = 5 / zoom; g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(pin.x, pin.z); g.stroke(); g.setLineDash([]); }
  }
  // Street and park names, written in screen pixels; at(x, z) turns a place into pixels
  labels(g, at, zoom, w, h, px, way) {
    const taken = [], line = [], free = (x, y, r) => { for (const [a, b, c] of taken) if (Math.hypot(a - x, b - y) < c + r) return false; taken.push([x, y, r]); return true; }; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const say = (text, x, y, a, col, size, bold = 600) => { g.save(); g.translate(x, y); g.rotate(a); g.font = `${bold} ${size * px}px system-ui,sans-serif`; g.strokeStyle = '#ffffffe6'; g.lineWidth = 3.2 * px; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); g.restore(); };
    for (const [n, x, z, lo, hi, s, col] of AREAS) if (zoom / px >= lo && zoom / px < hi) { const [u, v] = at(x, z); if (u > -90 && v > -20 && u < w + 90 && v < h + 20 && free(u, v, 44 * px)) say(n, u, v, 0, col, s, 700); }
    if (way) for (let i = way.k, a = -99, b = -99; i < way.pts.length; i++) { const [u, v] = at(way.pts[i][0], way.pts[i][1]); if (u < 0 || v < 0 || u > w || v > h || Math.hypot(u - a, v - b) < 9 * px) continue; line.push([u, v, 3 * px]); a = u; b = v; } // names keep off the blue line
    for (const p of this.places) { const [u, v] = at(p.x, p.z); taken.push([u, v - 14 * px, 16 * px]); }
    if (zoom / px > 0.42) for (const p of this.parks) if (p.name && p.w * zoom > 16 * px) { const [u, v] = at(p.x, p.z); if (u > 0 && v > 0 && u < w && v < h && free(u, v, 30 * px)) say(p.name, u, v, 0, '#3f7d33', 10.5); }
    if (zoom / px < 0.2) return; for (const c of this.chains) { const size = c.cls > 1 ? 12 : 10.5; if (c.cls < 2 && zoom / px < 0.55) break; g.font = `600 ${size * px}px system-ui,sans-serif`; c.wide ??= g.measureText(c.name).width / px; const W = c.wide * px + 14 * px, m = W / zoom; if (c.L < m) continue;
      const n = Math.max(1, Math.floor(c.L * zoom / (420 * px))); for (let i = 0; i < n; i++) { const mid = c.L * (i + 0.5) / n, [ax, az] = along(c, mid - m / 2), [bx, bz] = along(c, mid + m / 2), chord = Math.hypot(bx - ax, bz - az); if (chord < m * 0.95) continue; const [u, v] = at((ax + bx) / 2, (az + bz) / 2); if (u < -40 || v < -40 || u > w + 40 || v > h + 40) continue; const [p, q] = at(ax, az), [r, s] = at(bx, bz); let a = Math.atan2(s - q, r - p); if (Math.abs(a) > Math.PI / 2) a += Math.PI; const dx = Math.cos(a) * W / 4, dy = Math.sin(a) * W / 4; if ([...taken, ...line].some(([x, y, d]) => [-1.6, -0.8, 0, 0.8, 1.6].some((k) => Math.hypot(x - u - dx * k, y - v - dy * k) < d + 8 * px))) continue; for (const k of [-1.6, -0.8, 0, 0.8, 1.6]) taken.push([u + dx * k, v + dy * k, 9 * px]); say(c.name, u, v, a, C.text, size); } }
  }
  // A round badge with a picture, its point on the place
  badge(g, x, y, kind, colour, s) { g.save(); g.translate(x, y); g.scale(s, s); g.shadowColor = '#0006'; g.shadowBlur = 4 * s; g.shadowOffsetY = 1.5 * s; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-3, -7, -8.5, -11); g.arc(0, -18, 12, 2.3, 0.84); g.quadraticCurveTo(3, -7, 0, 0); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = colour; g.beginPath(); g.arc(0, -18, 10, 0, TAU); g.fill(); g.translate(-7.2, -25.2); g.scale(0.6, 0.6); g.fillStyle = '#fff'; g.fill(shape(kind), 'evenodd'); g.restore(); }
  flag(g, x, y, s) { g.save(); g.translate(x - 12 * s, y - 22 * s); g.scale(s, s); g.shadowColor = '#0007'; g.shadowBlur = 5 * s; g.fillStyle = '#e5322d'; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.fill(shape('pin'), 'evenodd'); g.shadowColor = 'transparent'; g.stroke(shape('pin')); g.fillStyle = '#fff'; g.beginPath(); g.arc(12, 9, 2.7, 0, TAU); g.fill(); g.restore(); }
  me(g, x, y, a, s) { g.save(); g.translate(x, y); g.fillStyle = '#1a6dff33'; g.beginPath(); g.arc(0, 0, 17 * s, 0, TAU); g.fill(); g.rotate(a); g.scale(s, s); g.fillStyle = '#1a6dff'; g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -12); g.lineTo(8.8, 9); g.lineTo(0, 4.5); g.lineTo(-8.8, 9); g.closePath(); g.stroke(); g.fill(); g.restore(); }
}
const along = (c, d) => { let i = 1; while (i < c.at.length - 1 && c.at[i] < d) i++; const t = (d - c.at[i - 1]) / (c.at[i] - c.at[i - 1] || 1), p = c.q[i - 1], q = c.q[i]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
const COUNTRY = { 'S0J1': 'Bazaar Road', 'J1J2': 'Beach Road', 'J2W1': 'Shore Road', 'W1J1': 'Palm Grove Road', 'J2E1': 'Coast Road', 'E1H1': 'Ghat Road', 'H1N0': 'Lookout Road' };
// Area names: text, x, z, shown between these scales, size, colour
const AREAS = [['Indiranagar', 60, -330, 0, 0.36, 17, '#3c4652'], ['Palm Beach', -330, 1335, 0.1, 9, 13, '#9a7a34'], ['Open Sea', 200, 1700, 0, 9, 15, '#2f7fa8'], ['Chai Hills', 720, -2010, 0, 0.6, 15, '#6b6f3f'], ['Coastal Plain', 640, 520, 0, 0.5, 12, '#6d7d52']];

export class Minimap {
  constructor(canvas, atlas) { this.c = canvas; this.g = canvas.getContext('2d'); this.a = atlas; this.sheet = document.createElement('canvas'); this.sheet.width = this.sheet.height = 560; this.s = this.sheet.getContext('2d'); this.at = null; }
  // The ground is drawn on a sheet a little larger than needed, and drawn again only when the player nears its edge
  #refresh(x, z, zoom) { const N = this.sheet.width, half = N / 2 / zoom, need = this.c.width / 2 / zoom; if (this.at && this.at[2] === zoom && Math.max(Math.abs(x - this.at[0]), Math.abs(z - this.at[1])) < (half - need) * 0.95) return; this.at = [x, z, zoom]; const g = this.s; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.sea; g.fillRect(0, 0, N, N); g.setTransform(zoom, 0, 0, zoom, N / 2 - x * zoom, N / 2 - z * zoom); this.a.ground(g, x, z, half * 1.1, zoom); }
  // view: which way is up. marks: [x, z, colour, size, keep at the edge]
  draw(x, z, view, yaw, marks, zoom, way = null) {
    this.#refresh(x, z, zoom); const { g, c, a } = this, w = c.width, h = w / 2, R = h - 7; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w); g.save(); g.beginPath(); g.arc(h, h, R, 0, TAU); g.clip();
    g.translate(h, h); g.rotate(view + Math.PI); g.save(); g.translate((this.at[0] - x) * zoom, (this.at[1] - z) * zoom); g.drawImage(this.sheet, -this.sheet.width / 2, -this.sheet.width / 2); g.restore(); if (way) { g.scale(zoom, zoom); g.translate(-x, -z); g.lineCap = g.lineJoin = 'round'; a.route(g, way, zoom); } g.restore();
    const s = Math.sin(view), q = Math.cos(view), to = (mx, mz, keep, m = 13) => { const dx = mx - x, dz = mz - z; let u = (-dx * q + dz * s) * zoom, v = -(dx * s + dz * q) * zoom; const d = Math.hypot(u, v), lim = R - m; if (d > lim) { if (!keep) return null; u *= lim / d; v *= lim / d; } return [h + u, h + v, d > lim]; };
    for (const p of [...a.places, ...(a.extra || [])]) { const t = to(p.x, p.z, false, 4); if (t) a.badge(g, t[0], t[1], p.icon, p.colour, 1.05); } for (const [mx, mz, col, r, edge] of marks) { const t = to(mx, mz, edge); if (!t) continue; g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(t[0], t[1], r, 0, TAU); g.fill(); g.stroke(); }
    if (way) { const t = to(way.pin.x, way.pin.z, true, 14); if (t[2]) { g.fillStyle = '#e5322d'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(t[0], t[1], 8, 0, TAU); g.fill(); g.stroke(); } else a.flag(g, t[0], t[1], 1.5); }
    a.me(g, h, h, -(yaw - view), 1.15); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(h, h, R, 0, TAU); g.stroke(); g.strokeStyle = '#0003'; g.lineWidth = 1.5; g.beginPath(); g.arc(h, h, R + 3.5, 0, TAU); g.stroke();
    const nu = -s, nv = q; g.fillStyle = '#d8322a'; g.beginPath(); g.arc(h + nu * (R - 4), h + nv * (R - 4), 11, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '800 15px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', h + nu * (R - 4), h + nv * (R - 4) + 1);
  }
}
