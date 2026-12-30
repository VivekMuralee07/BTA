import * as THREE from 'three';
import { share } from './weather.js';

// Car and bus bodies. A body is a smooth skin stretched over cross-sections
// from tail to nose, then "photographed" from the side, top, front and back:
// lamps, windows, seams and wheels are drawn on those four pictures.
// All shapes are original and carry no maker's badge.
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const curve = (keys) => (z) => { // smooth line through [z, value] pairs
  let i = 1; while (i < keys.length - 1 && keys[i][0] < z) i++;
  const [z0, a] = keys[i - 1], [z1, b] = keys[i], t = clamp((z - z0) / (z1 - z0), 0, 1), L = z1 - z0;
  const slope = (k) => { if (k < 1 || k > keys.length - 2) return 0; const s0 = (keys[k][1] - keys[k - 1][1]) / (keys[k][0] - keys[k - 1][0]), s1 = (keys[k + 1][1] - keys[k][1]) / (keys[k + 1][0] - keys[k][0]); return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1); };
  const t2 = t * t, t3 = t2 * t; return a * (2 * t3 - 3 * t2 + 1) + slope(i - 1) * L * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + slope(i) * L * (t3 - t2);
};

export const STYLES = {
  car: { hl: 1.93, W: 0.845, roof: 0.585, belt: [0.95, 0.88], axle: [1.22, -1.23], r: 0.3, nose: [0.27, 0.6], tail: [0.3, 0.92], glass: { front: [0.3, 1.05], rear: null, side: [[1.02, -1.42]], pillars: [-0.34, -1.12] },
    top: [[-1.93, 0.92], [-1.86, 1.0], [-1.74, 1.13], [-1.58, 1.38], [-1.42, 1.47], [-0.9, 1.515], [-0.2, 1.515], [0.25, 1.44], [0.65, 1.22], [1.06, 0.97], [1.4, 0.895], [1.7, 0.8], [1.86, 0.7], [1.93, 0.6]] },
  sedan: { hl: 2.1, W: 0.855, roof: 0.565, belt: [0.95, 0.87], axle: [1.31, -1.29], r: 0.305, nose: [0.27, 0.6], tail: [0.32, 0.86], glass: { front: [0.24, 1.02], rear: [-1.5, -0.98], side: [[1.0, -1.32]], pillars: [-0.36, -1.12] },
    top: [[-2.1, 0.86], [-2.0, 0.97], [-1.6, 1.01], [-1.42, 1.06], [-1.15, 1.27], [-0.9, 1.4], [-0.5, 1.45], [-0.1, 1.455], [0.22, 1.39], [0.62, 1.18], [1.02, 0.95], [1.45, 0.875], [1.85, 0.77], [2.04, 0.67], [2.1, 0.6]] },
  suv: { hl: 1.99, W: 0.885, roof: 0.65, belt: [1.09, 1.03], axle: [1.27, -1.26], r: 0.345, nose: [0.36, 0.84], tail: [0.4, 1.08], clad: true, glass: { front: [0.42, 1.0], rear: null, side: [[0.98, -1.6]], pillars: [-0.3, -1.12] },
    top: [[-1.99, 1.08], [-1.94, 1.18], [-1.86, 1.36], [-1.76, 1.58], [-1.6, 1.655], [-0.9, 1.69], [-0.1, 1.685], [0.34, 1.6], [0.68, 1.36], [1.0, 1.13], [1.4, 1.07], [1.74, 1.01], [1.92, 0.93], [1.99, 0.84]] },
  bus: { hl: 5, W: 1.245, roof: 1.13, belt: [1.36, 1.36], axle: [2.95, -2.35], r: 0.48, nose: [0.42, 2.78], tail: [0.45, 2.78], bus: true,
    top: [[-5, 2.78], [-4.93, 2.93], [-4.7, 3.03], [-4, 3.07], [4, 3.07], [4.7, 3.03], [4.93, 2.93], [5, 2.78]] },
};

STYLES.police = { ...STYLES.suv, police: true };

// Where each picture sits on the sheet, in pixels of a 1024 sheet
const SHEET = 1024, SIDE = [0, 0, 1024, 400], TOP = [0, 400, 1024, 224], FRONT = [0, 624, 400, 400], BACK = [400, 624, 400, 400], WHEEL = [800, 624, 224, 224], BLACK = [900, 950];

// level: 2 the player's own car, 1 ordinary, 0 seen from afar
export function bodyGeometry(kind, level = 1) {
  const fine = level === 2, low = level === 0;
  const s = STYLES[kind], { hl, W } = s, top = curve(s.top), n = fine ? 46 : low ? (s.bus ? 8 : 14) : s.bus ? 18 : 30, zs = [];
  for (let i = 0; i <= n; i++) { const t = i / n, e = 0.5 - 0.5 * Math.cos(Math.PI * t); zs.push(-hl + 2 * hl * lerp(t, e, 0.55)); } // closer together at the ends
  const end = s.bus ? 0.35 : 0.85, round = (z) => { const d = Math.max(0, Math.abs(z) - (hl - end)) / end; return 1 - (s.bus ? 0.05 : 0.17) * d ** 2.6; };
  const floor = curve(s.bus ? [[-5, s.tail[0]], [5, s.nose[0]]] : [[-hl, s.tail[0]], [-hl + 0.25, 0.22], [hl - 0.3, 0.2], [hl, s.nose[0]]]);
  const ring = (z) => {
    const w = W * round(z), T = top(z), b = Math.min(lerp(s.belt[0], s.belt[1], (z + hl) / (2 * hl)), T - 0.035), y0 = floor(z), g = clamp((T - b - 0.03) / 0.42, 0, 1), rx = lerp(w * 0.9, Math.min(w, s.roof * lerp(1, round(z), 0.6)), g), h = T - b;
    if (s.bus) return [[w * 0.95, y0], [w, y0 + 0.08], [w, lerp(y0, b, 0.5)], [w, b], [w * 0.998, lerp(b, T, 0.4)], [w * 0.99, lerp(b, T, 0.72)], [w * 0.965, T - 0.13], [w * 0.86, T - 0.03], [w * 0.5, T], [0, T + 0.015]];
    return [[w * 0.84, y0], [w * 0.955, y0 + 0.06], [w * 0.995, lerp(y0, b, 0.36)], [w, lerp(y0, b, 0.62)], [w * 0.99, lerp(y0, b, 0.8)], [w * 0.955, b], [lerp(w * 0.955, rx, 0.36), b + h * lerp(0.3, 0.4, g)], [lerp(w * 0.955, rx, 0.74), b + h * lerp(0.55, 0.76, g)], [rx, b + h * lerp(0.72, 0.945, g)], [rx * 0.86, T - 0.012], [rx * 0.45, T], [0, T + 0.008]];
  };
  const keep = s.bus ? [0, 2, 3, 6, 8, 9] : [0, 1, 3, 5, 8, 10, 11], rings = zs.map(ring).map((r) => (low ? keep.map((i) => r[i]) : r)), m = rings[0].length, full = rings.map((r, i) => [...r.map(([x, y]) => [x, y, zs[i]]), ...r.slice(0, -1).reverse().map(([x, y]) => [-x, y, zs[i]])]), cols = 2 * m - 1;
  // Smooth normals from the grid, then flat pictures chosen per panel
  const at = (i, j) => full[i][j], V = (p) => new THREE.Vector3(...p), nor = full.map((r, i) => r.map((_, j) => { const a = V(at(Math.min(n, i + 1), j)).sub(V(at(Math.max(0, i - 1), j))), b = V(at(i, Math.min(cols - 1, j + 1))).sub(V(at(i, Math.max(0, j - 1)))); return b.cross(a).normalize(); }));
  const P = [], N = [], U = [], H = [], sheet = ([px, py]) => [px / SHEET, 1 - py / SHEET];
  const project = (p, f) => { const [x, y, z] = p;
    if (f === 'side') return sheet([SIDE[0] + 4 + ((z + hl) / (2 * hl)) * (SIDE[2] - 8), SIDE[1] + SIDE[3] - 4 - (y / s.H) * (SIDE[3] - 8)]);
    if (f === 'top') return sheet([TOP[0] + 4 + ((z + hl) / (2 * hl)) * (TOP[2] - 8), TOP[1] + TOP[3] / 2 + (x / W) * (TOP[3] / 2 - 4)]);
    const R = f === 'front' ? FRONT : BACK; return sheet([R[0] + R[2] / 2 + (f === 'front' ? x : -x) / W * (R[2] / 2 - 4), R[1] + R[3] - 4 - (y / s.H) * (R[3] - 8)]); };
  s.H = s.bus ? 3.2 : 1.76;
  const tri = (a, b, c, na, nb, nc, f) => { for (const [p, q] of [[a, na], [b, nb], [c, nc]]) { P.push(...p); N.push(q.x, q.y, q.z); U.push(...project(p, f)); H.push(0, 0, 0); } };
  const quad = (a, b, c, d, na, nb, nc, nd) => { // a, b along the tail side; d, c along the nose side
    const q = na.clone().add(nb).add(nc).add(nd).normalize(), side = Math.abs(q.x), up = Math.abs(q.y), ends = Math.abs(q.z) * (s.bus ? 1 : q.z > 0 ? 1.05 : 1.25), f = side >= up && side >= ends ? 'side' : up >= ends ? 'top' : q.z > 0 ? 'front' : 'back';
    tri(a, b, c, na, nb, nc, f); tri(a, c, d, na, nc, nd, f); };
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < cols; j++) quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), nor[i][j], nor[i][j + 1], nor[i + 1][j + 1], nor[i + 1][j]);
  for (const [i, f, dz] of [[0, 'back', -1], [n, 'front', 1]]) { const N1 = new THREE.Vector3(0, 0, dz); for (let j = 0; j < m - 1; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i, cols - 2 - j), d = at(i, cols - 1 - j); if (dz > 0) { tri(a, b, c, N1, N1, N1, f); tri(a, c, d, N1, N1, N1, f); } else { tri(a, c, b, N1, N1, N1, f); tri(a, d, c, N1, N1, N1, f); } } }
  // Correct the winding wherever a triangle faces inwards
  for (let i = 0; i < P.length; i += 9) { const a = V(P.slice(i, i + 3)), b = V(P.slice(i + 3, i + 6)), c = V(P.slice(i + 6, i + 9)), q = b.clone().sub(a).cross(c.clone().sub(a)); if (q.dot(V(N.slice(i, i + 3))) < 0) { for (const [arr, w] of [[P, 3], [N, 3], [U, 2]]) { const o = (i / 3) * w; for (let k = 0; k < w; k++) { const t = arr[o + w + k]; arr[o + w + k] = arr[o + 2 * w + k]; arr[o + 2 * w + k] = t; } } } }
  const blackUv = sheet(BLACK), extra = (g, uv, hub = [0, 0, 0]) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); U.push(...(uv ? uv(p.getX(i), p.getY(i), p.getZ(i), q.getX(i)) : blackUv)); H.push(...hub); } };
  // Door mirrors, and rails on the tall car
  if (s.bus) for (const x of [-1, 1]) extra(new THREE.BoxGeometry(0.1, 0.42, 0.2).translate(x * 1.36, 2.15, 4.85));
  else {
    const paintUv = sheet([SIDE[0] + 512, SIDE[1] + SIDE[3] - 4 - (0.72 / s.H) * (SIDE[3] - 8)]), mz = s.glass.front[1] - 0.22, my = lerp(s.belt[0], s.belt[1], 0.75) + 0.1;
    for (const x of [-1, 1]) { extra(new THREE.SphereGeometry(0.1, fine ? 12 : low ? 4 : 7, fine ? 8 : low ? 3 : 5).scale(1, 0.72, 0.62).translate(x * (W + 0.06), my, mz), () => paintUv); extra(new THREE.BoxGeometry(0.13, 0.03, 0.05).translate(x * (W - 0.03), my - 0.04, mz)); }
    if (!low) { // what a real car carries: handles, wipers, aerial, exhaust, mud flaps
      const by = lerp(s.belt[0], s.belt[1], 0.5), glassUv = sheet([TOP[0] + 4 + ((lerp(...s.glass.front, 0.5) + hl) / (2 * hl)) * (TOP[2] - 8), TOP[1] + TOP[3] / 2]), chrome = sheet([BACK[0] + BACK[2] / 2, BACK[1] + BACK[3] - 4 - (0.732 / s.H) * (BACK[3] - 8)]);
      for (const x of [-1, 1]) { extra(new THREE.SphereGeometry(0.086, fine ? 12 : 6, fine ? 8 : 4).scale(1, 0.72, 0.12).translate(x * (W + 0.06), my, mz - 0.058), () => glassUv); extra(new THREE.BoxGeometry(0.2, 0.17, 0.02).translate(x * (W - 0.12), 0.2, s.axle[1] - s.r - 0.08));
        for (const z of [s.glass.pillars[0] + 0.2, s.axle[1] + 0.35]) extra(new THREE.BoxGeometry(0.035, 0.026, 0.17).translate(x * (W * 0.992 + 0.008), by - 0.122, z), () => (s.clad ? chrome : paintUv)); }
      extra(new THREE.CylinderGeometry(0.028, 0.028, 0.16, fine ? 12 : 6).rotateX(Math.PI / 2).translate(-0.45, 0.24, -hl + 0.02), () => chrome); extra(new THREE.CylinderGeometry(0.004, 0.007, 0.34, 4).rotateX(-0.75).translate(0, top(-1.1) + 0.1, -1.2));
      const [z0, z1] = s.glass.front, y1 = top(z1) + 0.012, y0 = top(z0), tilt = Math.atan2(y0 - y1, z0 - z1); for (const x of [-0.1, 0.42]) extra(new THREE.BoxGeometry(0.5, 0.012, 0.016).rotateZ(-0.09).rotateX(-(Math.PI - Math.abs(tilt))).translate(x, y1 + 0.02, z1 - 0.05));
    }
    if (s.police) extra(new THREE.BoxGeometry(1.25, 0.07, 0.3).translate(0, 1.73, 0.0));
    else if (s.clad) for (const x of [-1, 1]) extra(new THREE.BoxGeometry(0.035, 0.035, 1.7).translate(x * 0.6, 1.69, -0.6));
  }
  const wheels = []; if (!fine) for (const z of s.axle) for (const x of [-1, 1]) wheels.push([x, z]);
  const tw = s.bus ? 0.27 : 0.2; for (const [x, z] of wheels) extra(new THREE.CylinderGeometry(s.r, s.r, tw, low ? 8 : s.bus ? 14 : 16).rotateZ(Math.PI / 2).translate(x * (W - tw / 2 + 0.012), s.r, z), (px, py, pz, nx) => (Math.abs(nx) > 0.9 ? wheelUv((pz - z) / s.r, (py - s.r) / s.r) : sheet([WHEEL[0] + 112, WHEEL[1] + 4])), [s.r, z, 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('hub', new THREE.Float32BufferAttribute(H, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.length).fill(1), 3)); return g;
}
export const wheelUv = (a, b) => [(WHEEL[0] + 112 + a * 109) / SHEET, 1 - (WHEEL[1] + 112 - b * 109) / SHEET];
export function wheelGeometry(kind) { // one loose wheel for the player's car
  const r = STYLES[kind].r, g = new THREE.CylinderGeometry(r, r, 0.2, 28).rotateZ(Math.PI / 2).toNonIndexed(), p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, ...(Math.abs(q.getX(i)) > 0.9 ? wheelUv(p.getZ(i) / r, p.getY(i) / r) : wheelUv(0, 0.98)));
  g.setAttribute('hub', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g;
}

// --- Drawing the four pictures ---------------------------------------------------
// Two sheets: the colours, and a guide where red = takes the paint colour,
// green = shiny like glass, blue = lamp (half: head lamp, full: brake lamp).
export function bodySkin(kind, plate = 'KA 03 MN 4127', sharp = 1.5) {
  const s = STYLES[kind], { hl, W } = s, H = s.bus ? 3.2 : 1.76, mk = (z) => { const c = document.createElement('canvas'); c.width = c.height = SHEET * z; const g = c.getContext('2d'); g.scale(z, z); g.lineJoin = g.lineCap = 'round'; return [c, g]; }, [cc, C] = mk(sharp), [cm, K] = mk(1);
  C.fillStyle = '#fff'; C.fillRect(0, 0, SHEET, SHEET); K.fillStyle = '#f00'; K.fillRect(0, 0, SHEET, SHEET);
  const view = (R, fx, fy, kx) => {
    const X = fx, Y = fy, path = (pts) => { const p = new Path2D(); pts.forEach(([a, b], i) => (i ? p.lineTo(X(a), Y(b)) : p.moveTo(X(a), Y(b)))); p.closePath(); return p; };
    const soft = (pts, r) => { const p = new Path2D(), q = pts.map(([a, b]) => [X(a), Y(b)]), n = q.length; q.forEach((v, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n], la = Math.hypot(a[0] - v[0], a[1] - v[1]), lb = Math.hypot(b[0] - v[0], b[1] - v[1]), ra = Math.min(r * kx, la / 2.1), rb = Math.min(r * kx, lb / 2.1), s0 = [v[0] + (a[0] - v[0]) * ra / la, v[1] + (a[1] - v[1]) * ra / la], s1 = [v[0] + (b[0] - v[0]) * rb / lb, v[1] + (b[1] - v[1]) * rb / lb]; if (i) p.lineTo(...s0); else p.moveTo(...s0); p.quadraticCurveTo(...v, ...s1); }); p.closePath(); return p; };
    const clip = (fn) => { for (const g of [C, K]) { g.save(); g.beginPath(); g.rect(...R); g.clip(); } fn(); C.restore(); K.restore(); };
    const fill = (p, col, guide) => { C.fillStyle = col; C.fill(p); if (guide) { C.strokeStyle = col; C.lineWidth = 3; C.stroke(p); K.fillStyle = guide; K.fill(p); } };
    const seam = (pts, w = 0.008, col = 'rgba(12,14,16,.8)') => { C.strokeStyle = col; C.lineWidth = Math.max(1.3, w * kx); C.beginPath(); pts.forEach(([a, b], i) => (i ? C.lineTo(X(a), Y(b)) : C.moveTo(X(a), Y(b)))); C.stroke(); };
    const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const grad = (y0, y1, stops) => { const g = C.createLinearGradient(0, Y(y0), 0, Y(y1)); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; };
    return { X, Y, path, soft, clip, fill, seam, rect, grad, k: kx };
  };
  const GLASS = '#0f0', MATTE = '#000', CHROME = '#0c0', HEAD = 'rgb(0,255,120)', BRAKE = 'rgb(0,235,255)';
  const S = view(SIDE, (z) => SIDE[0] + 4 + ((z + hl) / (2 * hl)) * (SIDE[2] - 8), (y) => SIDE[1] + SIDE[3] - 4 - (y / H) * (SIDE[3] - 8), 1016 / (2 * hl));
  const T = view(TOP, (z) => TOP[0] + 4 + ((z + hl) / (2 * hl)) * (TOP[2] - 8), (x) => TOP[1] + TOP[3] / 2 + (x / W) * (TOP[3] / 2 - 4), 1016 / (2 * hl));
  const F = view(FRONT, (x) => FRONT[0] + FRONT[2] / 2 + (x / W) * (FRONT[2] / 2 - 4), (y) => FRONT[1] + FRONT[3] - 4 - (y / H) * (FRONT[3] - 8), 392 / (2 * W));
  const B = view(BACK, (x) => BACK[0] + BACK[2] / 2 + (x / W) * (BACK[2] / 2 - 4), (y) => BACK[1] + BACK[3] - 4 - (y / H) * (BACK[3] - 8), 392 / (2 * W));
  const plateAt = (v, y, w = 0.25, h = 0.058) => { v.fill(v.path(v.rect(-w - 0.012, y - h - 0.012, w + 0.012, y + h + 0.012)), '#16181a', MATTE); v.fill(v.path(v.rect(-w, y - h, w, y + h)), kind === 'bus' ? '#e8c331' : '#f3f3ee', MATTE); C.fillStyle = '#121212'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.font = `700 ${h * 1.7 * v.k}px sans-serif`; C.fillText(plate, v.X(0), v.Y(y) + 1, w * 1.88 * v.k); };
  const cabinGlass = (v, p, y0, y1) => { v.fill(p, v.grad(y1, y0, [[0, '#2c3a40'], [0.5, '#1a2226'], [1, '#0c1012']]), GLASS); };
  if (s.bus) busArt(); else carArt();
  // Wheel: tyre, rim, spokes
  const [wx, wy] = [WHEEL[0] + 112, WHEEL[1] + 112]; K.fillStyle = MATTE; K.fillRect(800, 624, 224, 400); C.fillStyle = '#111214'; C.fillRect(800, 624, 224, 400);
  const disc = (g, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(wx, wy, r, 0, 7); g.fill(); }; disc(C, 110, '#1a1b1d'); C.strokeStyle = '#2b2d30'; C.lineWidth = 2; for (const r of [103, 92, 84]) { C.beginPath(); C.arc(wx, wy, r, 0, 7); C.stroke(); }
  const rim = s.bus ? 66 : 76; disc(C, rim, '#8d9296'); disc(K, rim, CHROME); disc(C, rim - 7, '#17191b');
  if (s.bus) { disc(C, rim - 9, '#a9adab'); disc(C, 26, '#6c7072'); for (let i = 0; i < 8; i++) { C.fillStyle = '#4a4d4f'; C.beginPath(); C.arc(wx + Math.cos(i * 0.785) * 40, wy + Math.sin(i * 0.785) * 40, 6, 0, 7); C.fill(); } }
  else for (let i = 0; i < 5; i++) { C.save(); C.translate(wx, wy); C.rotate(i * 1.2566); const g = C.createLinearGradient(-16, 0, 16, 0); g.addColorStop(0, '#74797d'); g.addColorStop(0.45, '#dfe2e4'); g.addColorStop(1, '#7d8286'); C.fillStyle = g; C.beginPath(); C.moveTo(-9, 0); C.lineTo(-17, -rim + 5); C.lineTo(-4, -rim + 5); C.lineTo(0, -28); C.lineTo(4, -rim + 5); C.lineTo(17, -rim + 5); C.lineTo(9, 0); C.fill(); C.restore(); }
  disc(C, 14, '#9a9fa3'); disc(C, 8, '#55595c');

  function carArt() {
    const top = curve(s.top), belt = (z) => lerp(s.belt[0], s.belt[1], (z + hl) / (2 * hl)), by = belt(0), roof = Math.max(...s.top.map((t) => t[1]));
    S.clip(() => {
      C.fillStyle = S.grad(by + 0.05, 0.2, [[0, '#ffffff'], [0.22, '#f4f4f4'], [0.3, '#dcdcdc'], [0.42, '#fafafa'], [0.75, '#d6d6d6'], [1, '#8f8f8f']]); C.fillRect(...SIDE);
      S.fill(S.path(S.rect(-hl, 0, hl, 0.27)), '#1a1c1e', MATTE);
      // Windows: one long shape under the roof line, cut by pillars
      for (const [z1, z0] of s.glass.side) {
        const up = [], n = 14; for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n); up.push([z, Math.max(belt(z) + 0.05, top(z) - 0.085)]); }
        const shape = [[z0 + (kind === 'sedan' ? 0.06 : -0.02), belt(z0) + 0.07], ...up, [z1 - 0.02, belt(z1) + 0.035], [z0 + 0.1, belt(z0) + 0.035]];
        C.lineWidth = 0.035 * S.k; C.strokeStyle = '#111315'; C.stroke(S.path(shape)); K.lineWidth = 0.035 * S.k - 4; K.strokeStyle = MATTE; K.stroke(S.path(shape)); cabinGlass(S, S.path(shape), by, roof);
        C.save(); C.clip(S.path(shape)); // seats and head rests just show through
        for (const z of [0.02, -0.92]) { C.fillStyle = 'rgba(70,72,74,.5)'; C.beginPath(); C.ellipse(S.X(z - 0.12), S.Y(by + 0.27), 0.085 * S.k, 0.075 * S.k, 0.2, 0, 7); C.fill(); C.fillRect(S.X(z - 0.24), S.Y(by + 0.17), 0.22 * S.k, 0.2 * S.k); }
        C.fillStyle = 'rgba(210,228,236,.1)'; for (const z of [0.5, -0.65]) C.fill(S.path([[z, 0.8], [z + 0.24, 0.8], [z - 0.06, 1.8], [z - 0.3, 1.8]])); C.restore();
        for (const [z, w] of [[s.glass.pillars[0], 0.05], [s.glass.pillars[1], 0.035]]) S.fill(S.path([[z - w, belt(z) + 0.02], [z + w, belt(z) + 0.02], [z + w - 0.03, top(z) - 0.08], [z - w - 0.03, top(z) - 0.08]]), '#121416', MATTE);
      }
      // Doors, handles, lower trim
      const zA = s.glass.front[1] - 0.12, zB = s.glass.pillars[0], zC = s.axle[1] + 0.12; for (const [a, b] of [[zA, zB], [zB, zC]]) { S.seam([[a, belt(a)], [a + 0.04, 0.62], [a - 0.02, 0.33]]); S.seam([[a - 0.02, 0.33], [b + 0.02, 0.33]]); }
      S.seam([[zC, belt(zC)], [zC + 0.1, 0.72], [zC + 0.24, 0.56]]);
      for (const z of [zB + 0.14, zC + 0.16]) { S.fill(S.soft(S.rect(z - 0.02, by - 0.16, z + 0.15, by - 0.105), 0.02), 'rgba(20,22,24,.55)'); S.fill(S.soft(S.rect(z - 0.02, by - 0.142, z + 0.15, by - 0.112), 0.014), '#e9e9e9'); }
      S.seam([[-hl + 0.2, 0.7], [0, 0.735], [hl - 0.4, 0.71]], 0.012, 'rgba(0,0,0,.16)'); S.seam([[-hl + 0.2, 0.715], [0, 0.75], [hl - 0.4, 0.725]], 0.01, 'rgba(255,255,255,.7)');
      S.seam([[hl - 0.42, 0.68], [hl - 0.38, 0.45], [hl - 0.36, 0.3]]); S.seam([[-hl + 0.36, 0.72], [-hl + 0.34, 0.3]]); S.fill(S.soft(S.rect(-hl + 0.44, 0.74, -hl + 0.6, 0.88), 0.03), 'rgba(0,0,0,.08)');
      S.seam([[zC, belt(zC) + 0.028], [zA + 0.05, belt(zA) + 0.028]], 0.016, '#c9cdd0'); S.seam([[-hl + 0.5, 0.3], [hl - 0.5, 0.3]], 0.03, 'rgba(0,0,0,.35)'); S.seam([[zC + 0.3, 0.44], [zA - 0.05, 0.44]], 0.022, 'rgba(0,0,0,.28)'); S.seam([[zC + 0.3, 0.462], [zA - 0.05, 0.462]], 0.01, 'rgba(255,255,255,.6)');
      if (s.clad) { S.fill(S.path(S.rect(-hl, 0, hl, 0.4)), '#1d1f21', MATTE); S.fill(S.path(S.rect(-0.75, 0.33, 0.75, 0.355)), '#8b8f92', CHROME); }
      if (s.police) { // patrol colours: blue band, thin red line, plain lettering
        S.fill(S.path(S.rect(-hl, 0.62, hl, 0.86)), '#17479e', MATTE); S.fill(S.path(S.rect(-hl, 0.58, hl, 0.61)), '#c8201c', MATTE);
        C.fillStyle = '#ffffff'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.font = `800 ${0.2 * S.k}px sans-serif`; C.fillText('POLICE', S.X(-0.02), S.Y(0.735));
      }
      for (const z of s.axle) { const p = new Path2D(); p.arc(S.X(z), S.Y(s.r), (s.r + (s.clad ? 0.13 : 0.075)) * S.k, 0, 7); S.fill(p, s.clad ? '#1b1d1f' : 'rgba(0,0,0,.28)', s.clad ? MATTE : null); const q = new Path2D(); q.arc(S.X(z), S.Y(s.r), (s.r + 0.055) * S.k, 0, 7); S.fill(q, '#070808', MATTE); }
      // Lamps wrap round the corners
      const [ny0, ny1] = s.clad ? [0.74, 0.93] : [0.58, 0.76]; S.fill(S.soft([[hl, ny0], [hl, ny1], [hl - 0.42, ny1 + 0.07], [hl - 0.3, ny0 + 0.03]], 0.03), '#d9e0e3', HEAD); S.fill(S.soft([[hl - 0.12, ny0 + 0.03], [hl - 0.12, ny1 - 0.02], [hl - 0.33, ny1 + 0.03], [hl - 0.26, ny0 + 0.06]], 0.02), '#e8953a', HEAD);
      const [ty0, ty1] = tailY(); S.fill(S.soft([[-hl, ty0], [-hl, ty1], [-hl + 0.3, ty1 - 0.02], [-hl + 0.2, ty0 + 0.02]], 0.03), '#a01313', BRAKE);
    });
    T.clip(() => {
      C.fillStyle = '#fbfbfb'; C.fillRect(...TOP); const [z0, z1] = s.glass.front, w = W * 0.8, r = s.roof * 0.93;
      T.seam([[hl - 0.12, -W * 0.72], [z1 + 0.1, -W * 0.84]]); T.seam([[hl - 0.12, W * 0.72], [z1 + 0.1, W * 0.84]]); T.seam([[z1 + 0.05, -W], [z1 + 0.05, W]], 0.02);
      for (const x of [-0.42, 0.42]) T.seam([[hl - 0.35, x * 0.8], [z1 + 0.2, x]], 0.02, 'rgba(0,0,0,.1)');
      const glass = (a, b, wa, wb) => { const p = T.soft([[a, -wa], [b, -wb], [b, wb], [a, wa]], 0.05); C.strokeStyle = '#101214'; C.lineWidth = 0.05 * T.k; C.stroke(p); K.strokeStyle = MATTE; K.lineWidth = 0.05 * T.k - 4; K.stroke(p); const g = C.createLinearGradient(T.X(a), 0, T.X(b), 0); g.addColorStop(0, '#26333a'); g.addColorStop(1, '#0e1315'); T.fill(p, g, GLASS); };
      glass(z0, z1, r, w); T.seam([[z1 - 0.02, 0.1], [z1 - 0.1, 0.62]], 0.018, '#050606'); T.seam([[z1 - 0.02, -0.45], [z1 - 0.1, 0.05]], 0.018, '#050606'); C.fillStyle = 'rgba(60,64,66,.6)'; C.fillRect(T.X(z0 + 0.12), T.Y(-0.1), 0.05 * T.k, 0.2 / W * 108);
      if (s.glass.rear) { glass(s.glass.rear[1], s.glass.rear[0], r, W * 0.76); for (let i = 1; i < 6; i++) { const z = lerp(...s.glass.rear, i / 6); T.seam([[z, -r], [z, r]], 0.004, 'rgba(150,120,80,.4)'); } T.seam([[s.glass.rear[0] - 0.09, -W * 0.8], [s.glass.rear[0] - 0.09, W * 0.8]]); }
      for (const x of [-0.52, 0.52]) T.seam([[z0 - 0.08, x * 0.95], [-1.3, x]], 0.014, 'rgba(0,0,0,.35)'); T.fill(T.path(T.rect(-1.34, -0.02, -1.24, 0.02)), '#17191b', MATTE);
      if (s.clad) { T.fill(T.path([[z0 - 0.05, -r], [-1.72, -r], [-1.72, r], [z0 - 0.05, r]]), s.police ? '#eceeee' : '#17191b', CHROME); }
      if (s.police) { C.save(); C.translate(T.X((z1 + hl) / 2), T.Y(0)); C.rotate(Math.PI / 2); C.fillStyle = '#17479e'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.font = '800 44px sans-serif'; C.scale(0.62, 1); C.fillText('ಪೊಲೀಸ್', 0, 0); C.restore(); }
    });
    F.clip(() => {
      const tall = s.clad, y0 = tall ? 0.74 : 0.58, y1 = tall ? 0.93 : 0.755; C.fillStyle = F.grad(0.95, 0.2, [[0, '#fff'], [0.5, '#e8e8e8'], [1, '#a0a0a0']]); C.fillRect(...FRONT);
      const mesh = (p, a, b) => { F.fill(p, '#0b0c0d', MATTE); C.save(); C.clip(p); C.strokeStyle = 'rgba(120,126,130,.55)'; C.lineWidth = 1.4; for (let y = a; y < b; y += 0.028) { C.beginPath(); C.moveTo(F.X(-W), F.Y(y)); C.lineTo(F.X(W), F.Y(y)); C.stroke(); } for (let x = -W; x < W; x += 0.05) { C.beginPath(); C.moveTo(F.X(x), F.Y(a)); C.lineTo(F.X(x), F.Y(b)); C.stroke(); } C.restore(); };
      const g1 = F.soft([[-0.4, y1 - 0.02], [0.4, y1 - 0.02], [0.34, y0 + 0.01], [-0.34, y0 + 0.01]], 0.03), g2 = F.soft([[-0.52, y0 - 0.1], [0.52, y0 - 0.1], [0.44, 0.31], [-0.44, 0.31]], 0.04); mesh(g1, y0, y1); mesh(g2, 0.3, y0 - 0.1);
      C.strokeStyle = '#cfd4d7'; C.lineWidth = 3; C.stroke(g1); K.strokeStyle = CHROME; K.lineWidth = 3; K.stroke(g1); F.fill(F.soft(F.rect(-0.36, (y0 + y1) / 2 - 0.014, 0.36, (y0 + y1) / 2 + 0.02), 0.01), '#dde1e3', CHROME);
      F.fill(F.path([[-W, 0], [W, 0], [W, 0.29], [-W, 0.29]]), '#17191b', MATTE); F.seam([[-W, y0 - 0.05], [-0.5, y0 - 0.03], [0.5, y0 - 0.03], [W, y0 - 0.05]]);
      for (const x of [-1, 1]) {
        const l = F.soft([[x * 0.4, y0 + 0.03], [x * 0.45, y1 - 0.02], [x * W, y1 + 0.05], [x * W, y0 - 0.01]], 0.03); F.fill(l, '#3b4246', HEAD); C.save(); C.clip(l); const cx = F.X(x * 0.6), cy = F.Y((y0 + y1) / 2), q = C.createRadialGradient(cx, cy, 1, cx, cy, 24); q.addColorStop(0, '#ffffff'); q.addColorStop(0.55, '#e4ecef'); q.addColorStop(1, 'rgba(110,122,128,.2)'); C.fillStyle = q; C.fillRect(cx - 30, cy - 30, 60, 60); C.strokeStyle = '#f4f8fa'; C.lineWidth = 5; C.beginPath(); C.moveTo(F.X(x * 0.45), F.Y(y0 + 0.035)); C.lineTo(F.X(x * W), F.Y(y0 + 0.01)); C.stroke(); C.fillStyle = '#e58c2c'; C.fillRect(F.X(x * 0.76) - 9, cy - 14, 18, 22); C.restore();
        const f = new Path2D(); f.arc(F.X(x * 0.63), F.Y(0.41), 0.05 * F.k, 0, 7); F.fill(F.soft([[x * 0.55, 0.49], [x * 0.77, 0.51], [x * 0.75, 0.34], [x * 0.56, 0.34]], 0.03), '#121416', MATTE); F.fill(f, '#dfe5e6', HEAD);
      }
      plateAt(F, 0.405);
    });
    B.clip(() => {
      const [t0, t1] = tailY(); C.fillStyle = B.grad(1.1, 0.2, [[0, '#fff'], [0.5, '#efefef'], [1, '#a4a4a4']]); C.fillRect(...BACK);
      if (!s.glass.rear) { const y0 = by + 0.1, y1 = roof - 0.1, p = B.soft([[-W * 0.78, y0], [W * 0.78, y0], [s.roof * 0.94, y1], [-s.roof * 0.94, y1]], 0.06); C.strokeStyle = '#101214'; C.lineWidth = 7; C.stroke(p); K.strokeStyle = MATTE; K.lineWidth = 3; K.stroke(p); cabinGlass(B, p, y0, y1); for (let y = y0 + 0.06; y < y1 - 0.04; y += 0.045) B.seam([[-W * 0.6, y], [W * 0.6, y]], 0.004, 'rgba(150,120,80,.35)'); B.seam([[0, y0 + 0.02], [0.3, y0 + 0.07]], 0.016, '#050606'); B.fill(B.soft(B.rect(-0.12, y1 + 0.035, 0.12, y1 + 0.055), 0.01), '#8c1212', BRAKE); }
      B.fill(B.path([[-W, 0], [W, 0], [W, s.clad ? 0.46 : 0.32], [-W, s.clad ? 0.46 : 0.32]]), '#191b1d', MATTE); B.seam([[-W, 0.55], [W, 0.55]]); B.seam([[-0.62, 0.55], [-0.6, t1 + 0.05]]); B.seam([[0.62, 0.55], [0.6, t1 + 0.05]]);
      for (const x of [-1, 1]) { const l = B.soft([[x * 0.47, t0 + 0.03], [x * 0.5, t1 - 0.01], [x * W, t1], [x * W, t0]], 0.03); B.fill(l, '#8f1010', BRAKE); C.save(); C.clip(l); C.fillStyle = '#d9281c'; C.fillRect(B.X(x * 0.66) - 24, B.Y(t1), 48, 0.6 * (t1 - t0) * B.k); C.fillStyle = '#f1e6e0'; C.fillRect(B.X(x * 0.6) - 12, B.Y(t0 + 0.07), 24, 0.05 * B.k); C.fillStyle = '#e8953a'; C.fillRect(B.X(x * 0.77) - 11, B.Y(t0 + 0.07), 22, 0.05 * B.k); C.restore(); B.fill(B.path(B.rect(x * 0.68 - 0.07, 0.4, x * 0.68 + 0.07, 0.425)), '#a51a14', CHROME); }
      B.fill(B.soft(B.rect(-0.34, 0.72, 0.34, 0.745), 0.01), '#d5d9db', CHROME); plateAt(B, 0.64);
      if (s.police) { C.fillStyle = '#17479e'; C.textAlign = 'center'; C.font = `800 ${0.13 * B.k}px sans-serif`; C.fillText('POLICE', B.X(0), B.Y(0.86)); }
    });
    function tailY() { return s.clad ? [0.78, 1.04] : s.glass.rear ? [0.68, 0.88] : [0.7, 0.98]; }
  }

  function busArt() {
    const strip = (v, a, b) => { v.fill(v.path(v.rect(a, 0, b, 3.2)), '#e9ebe9', MATTE); v.fill(v.path(v.rect(a, 0.4, b, 1.18)), v.grad(1.18, 0.4, [[0, '#ffffff'], [0.6, '#e6e6e6'], [1, '#a9a9a9']]), '#f00'); v.fill(v.path(v.rect(a, 2.72, b, 2.86)), '#fff', '#f00'); v.fill(v.path(v.rect(a, 0, b, 0.5)), '#22262a', MATTE); };
    const crowd = (v, p, x0, x1, y) => { C.save(); C.clip(p); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let x = x0; x < x1; x += 0.42 + r() * 0.35) { if (r() < 0.3) continue; C.fillStyle = `hsla(${r() * 360},30%,${22 + r() * 22}%,.85)`; C.beginPath(); C.ellipse(v.X(x), v.Y(y - 0.3), 0.19 * v.k, 0.26 * v.k, 0, 0, 7); C.fill(); C.fillStyle = 'rgba(74,48,34,.95)'; C.beginPath(); C.arc(v.X(x), v.Y(y + 0.02), 0.095 * v.k, 0, 7); C.fill(); C.fillStyle = '#0c0a09'; C.beginPath(); C.arc(v.X(x), v.Y(y + 0.06), 0.095 * v.k, 3.1, 6.3); C.fill(); } C.restore(); };
    S.clip(() => {
      strip(S, -hl, hl);
      for (let i = 0; i < 7; i++) { const z = -4.05 + i * 1.18, p = S.soft(S.rect(z - 0.52, 1.52, z + 0.52, 2.48), 0.08); C.strokeStyle = '#14181a'; C.lineWidth = 5; C.stroke(p); cabinGlass(S, p, 1.52, 2.48); crowd(S, p, z - 0.6, z + 0.6, 1.93); S.seam([[z, 1.54], [z, 2.46]], 0.03, '#14181a'); C.fillStyle = 'rgba(210,228,236,.12)'; C.fill(S.path([[z - 0.3, 1.5], [z - 0.1, 1.5], [z + 0.2, 2.5], [z, 2.5]])); }
      const d = S.soft(S.rect(3.65, 0.52, 4.6, 2.5), 0.05); S.fill(d, '#1b2125', GLASS); for (const z of [3.65, 4.12, 4.6]) S.seam([[z, 0.55], [z, 2.48]], 0.045, '#8d9396'); S.fill(S.path(S.rect(-3, 2.56, 1.6, 2.7)), '#1a1d1f', MATTE); C.fillStyle = '#f4b62c'; C.font = '700 20px sans-serif'; C.textAlign = 'left'; C.textBaseline = 'middle'; C.fillText('INDIRANAGAR  -  DOMLUR  -  MAJESTIC', S.X(-2.9), S.Y(2.63), 440);
      for (let z = -4.6; z < 3.4; z += 1.3) S.seam([[z, 0.5], [z, 1.18]], 0.012, 'rgba(0,0,0,.25)'); S.seam([[-hl, 1.2], [hl, 1.2]], 0.03, '#3a3f42');
      for (const z of s.axle) { const q = new Path2D(); q.arc(S.X(z), S.Y(s.r), (s.r + 0.09) * S.k, 0, 7); S.fill(q, '#08090a', MATTE); }
    });
    T.clip(() => { T.fill(T.path(T.rect(-hl, -W, hl, W)), '#e6e8e5', MATTE); for (const z of [-2.5, 1.5]) T.fill(T.path(T.rect(z - 0.5, -0.5, z + 0.5, 0.5)), '#c3c6c2', MATTE); for (let z = -4.5; z < 5; z += 1.1) T.seam([[z, -W], [z, W]], 0.012, 'rgba(0,0,0,.2)'); });
    F.clip(() => {
      strip(F, -W, W); const p = F.soft(F.rect(-1.1, 1.3, 1.1, 2.42), 0.12); C.strokeStyle = '#111416'; C.lineWidth = 9; C.stroke(p); cabinGlass(F, p, 1.3, 2.42); crowd(F, p, 0.45, 0.6, 1.8); F.seam([[0, 1.32], [0, 2.4]], 0.03, '#111416'); F.seam([[0.1, 1.33], [0.75, 1.52]], 0.03, '#050606'); F.seam([[-0.9, 1.33], [-0.25, 1.52]], 0.03, '#050606');
      F.fill(F.soft(F.rect(-0.95, 2.48, 0.95, 2.76), 0.04), '#0b0c0d', GLASS); C.fillStyle = '#ffb52b'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.font = '700 30px sans-serif'; C.fillText('201 R  INDIRANAGAR', F.X(0), F.Y(2.62), 280);
      F.fill(F.soft(F.rect(-0.55, 0.78, 0.55, 1.08), 0.05), '#15181a', MATTE); for (let y = 0.83; y < 1.06; y += 0.06) F.seam([[-0.5, y], [0.5, y]], 0.012, '#6d7376'); for (const x of [-0.88, 0.88]) { const l = F.soft(F.rect(x - 0.2, 0.74, x + 0.2, 1.0), 0.07); F.fill(l, '#454c50', HEAD); for (const q of [-0.09, 0.09]) { const c = new Path2D(); c.arc(F.X(x + q), F.Y(0.87), 0.075 * F.k, 0, 7); F.fill(c, '#eef3f4', HEAD); } } plateAt(F, 0.62, 0.26, 0.07);
    });
    B.clip(() => { strip(B, -W, W); const p = B.soft(B.rect(-0.95, 1.62, 0.95, 2.4), 0.1); C.strokeStyle = '#111416'; C.lineWidth = 8; C.stroke(p); cabinGlass(B, p, 1.62, 2.4); crowd(B, p, -0.8, 0.8, 1.9); B.fill(B.path(B.rect(-0.7, 0.72, 0.7, 1.12)), '#2a2f33', MATTE); for (let y = 0.76; y < 1.1; y += 0.05) B.seam([[-0.66, y], [0.66, y]], 0.012, '#5a6165'); for (const x of [-1.02, 1.02]) { B.fill(B.soft(B.rect(x - 0.1, 0.95, x + 0.1, 1.35), 0.03), '#a01313', BRAKE); B.fill(B.soft(B.rect(x - 0.1, 0.72, x + 0.1, 0.92), 0.03), '#e8953a', CHROME); } plateAt(B, 0.6, 0.26, 0.07); C.fillStyle = '#c62a20'; C.font = '700 17px sans-serif'; C.textAlign = 'center'; C.fillText('KEEP DISTANCE', B.X(0), B.Y(1.42)); });
  }
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return { map: tex(cc, true), guide: tex(cm, false) };
}

// `live` holds, for each copy, how far the wheels have turned and whether it brakes
export function bodyMaterial(skin, rich) {
  const m = rich ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05 }) : new THREE.MeshStandardMaterial(); Object.assign(m, { map: skin.map, vertexColors: true, roughness: 1, metalness: 1 });
  m.defines.BODY = ''; const u = m.userData.lamps = { lampHead: { value: 0.35 }, lampBrake: { value: 0 } };
  m.onBeforeCompile = (s) => {
    share(s); Object.assign(s.uniforms, u, { guide: { value: skin.guide } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 hub; attribute vec2 live; varying float vBrake;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat ws=sin(live.x),wc=cos(live.x); vBrake=live.y;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif(hub.z>.5){ vec2 w=transformed.yz-hub.xy; transformed.yz=hub.xy+vec2(w.x*wc-w.y*ws,w.x*ws+w.y*wc); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#define tail (night*.9)\nuniform sampler2D guide; uniform float lampHead,lampBrake; varying float vBrake; vec3 gd;')
      .replace('#include <color_fragment>', 'gd=texture2D(guide,vMapUv).rgb; diffuseColor.rgb*=mix(vec3(1.),vColor.rgb,gd.r);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.78,.36,gd.r),.05,gd.g*(1.-gd.r));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(.22*gd.r,.35,gd.g*(1.-gd.r));')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(gd.b>.8?max(vBrake,lampBrake)*3.2+tail:gd.b>.3&&gd.b<.7&&fwidth(gd.b)<.08?lampHead:0.);');
  };
  m.customProgramCacheKey = () => `body${rich}`; return m;
}
