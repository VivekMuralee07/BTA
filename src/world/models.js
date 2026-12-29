import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// Original models built in code. Each faces +z with its wheels at y = 0.
export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let detail = 1;
export const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, detail ? n : Math.min(n, 10));

// Side view (length, height) pushed out to a width.
function slab(draw, width, bevel) {
  const s = new THREE.Shape(); draw(s);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: detail ? 2 : 1, curveSegments: detail ? 8 : 3 });
  return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
}
function warp(g, fn) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  return toCreasedNormals(g, 0.6);
}
// Join parts into one mesh, with a colour per part. Pure white means "use the paint colour".
export function paintParts(list) {
  const c = new THREE.Color();
  return mergeGeometries(list.map(([color, g]) => {
    g = g.index ? g.toNonIndexed() : g.clone(); g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3); c.set(color);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }));
}

export const CAR = { base: 2.45, track: 1.44, wheel: 0.3 };
export function carParts() {
  const half = CAR.base / 2, arch = 0.355;
  const plan = (v) => { v.x *= 1 - 0.13 * Math.max(0, (Math.abs(v.z) - 1.05) / 0.85) ** 2; };  // rounded corners
  const lean = (v) => { plan(v); v.x *= 1 - 0.27 * Math.max(0, v.y - 0.92); };                 // cabin narrows upwards
  const lower = warp(slab((s) => {
    s.moveTo(-1.84, 0.32); s.lineTo(-half - arch, 0.3); s.absarc(-half, 0.3, arch, Math.PI, 0, true);
    s.lineTo(half - arch, 0.28); s.absarc(half, 0.3, arch, Math.PI, 0, true); s.lineTo(1.78, 0.32);
    s.quadraticCurveTo(1.93, 0.42, 1.88, 0.62); s.quadraticCurveTo(1.72, 0.84, 0.98, 0.93);
    s.lineTo(-1.72, 0.97); s.quadraticCurveTo(-1.9, 0.86, -1.9, 0.6); s.quadraticCurveTo(-1.93, 0.4, -1.84, 0.32);
  }, 1.7, 0.07), plan);
  const cabin = warp(slab((s) => { s.moveTo(1.0, 0.88); s.quadraticCurveTo(0.55, 1.28, 0.16, 1.43); s.quadraticCurveTo(-0.5, 1.52, -1.3, 1.43); s.quadraticCurveTo(-1.62, 1.25, -1.76, 0.9); }, 1.5, 0.05), lean);
  const roof = warp(slab((s) => { s.moveTo(0.2, 1.43); s.quadraticCurveTo(-0.5, 1.55, -1.5, 1.42); s.lineTo(-1.3, 1.39); s.lineTo(0.16, 1.4); }, 1.54, 0.045), lean);
  const post = (z0, y0, z1, y1, w) => [-1, 1].map((s) => { // body-coloured window pillars
    const g = new THREE.BoxGeometry(0.03, Math.hypot(z1 - z0, y1 - y0), w).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(s * 0.765, (y0 + y1) / 2, (z0 + z1) / 2); return warp(g.toNonIndexed(), lean); });
  return {
    paint: [lower, roof, ...post(0.98, 0.9, 0.2, 1.42, 0.07), ...post(-1.62, 0.9, -1.36, 1.42, 0.24), box(1.24, 0.05, 0.16, 0, 1.47, -1.5), box(1.3, 0.13, 0.04, 0, 0.93, -1.86)],
    glass: [cabin],
    black: [box(1.46, 0.18, 3.4, 0, 0.33, 0), box(1.4, 0.13, 0.12, 0, 0.36, 1.86), box(1.44, 0.17, 0.12, 0, 0.39, -1.87), box(0.86, 0.1, 0.06, 0, 0.6, 1.88),
      ...post(-0.42, 0.94, -0.42, 1.44, 0.09), box(0.2, 0.13, 0.1, 0.93, 1.0, 0.66), box(0.2, 0.13, 0.1, -0.93, 1.0, 0.66),
      box(1.5, 0.012, 0.02, 0, 0.79, -1.9), ...[-1, 1].map((s) => box(0.012, 0.5, 0.014, s * 0.852, 0.66, -0.4)), ...[-1, 1].map((s) => box(0.03, 0.03, 0.15, s * 0.86, 0.8, -0.24))],
    lamp: [box(0.36, 0.14, 0.12, 0.54, 0.69, 1.75), box(0.36, 0.14, 0.12, -0.54, 0.69, 1.75)],
    brake: [box(0.2, 0.26, 0.1, 0.58, 0.79, -1.9), box(0.2, 0.26, 0.1, -0.58, 0.79, -1.9)],
  };
}
export function wheelParts(r = CAR.wheel, w = 0.19) {
  const spokes = [cyl(0.07, 0.07, w + 0.02).rotateZ(Math.PI / 2)];
  for (let i = 0; i < 5; i++) spokes.push(new THREE.BoxGeometry(w + 0.01, r * 0.62, 0.055).translate(0, r * 0.34, 0).rotateX(i * Math.PI * 0.4));
  for (const s of [-1, 1]) spokes.push(new THREE.TorusGeometry(r * 0.68, 0.018, detail ? 6 : 3, detail ? 20 : 10).rotateY(Math.PI / 2).translate(s * w * 0.48, 0, 0));
  return { tyre: cyl(r, r, w, 22).rotateZ(Math.PI / 2), rim: mergeGeometries(spokes) };
}
const wheelsAt = (list, r = CAR.wheel, w = 0.19) => list.flatMap(([x, z]) => [['#141516', cyl(r, r, w).rotateZ(Math.PI / 2).translate(x, r, z)], ['#8f9396', cyl(r * 0.66, r * 0.66, w + 0.012).rotateZ(Math.PI / 2).translate(x, r, z)], ['#303336', cyl(r * 0.2, r * 0.2, w + 0.03, 6).rotateZ(Math.PI / 2).translate(x, r, z)]]);
const coarse = (make) => () => { detail = 0; try { return make(); } finally { detail = 1; } };

export const parkedCar = coarse(() => {
  const p = carParts(), h = CAR.base / 2, t = CAR.track / 2;
  return paintParts([...p.paint.map((g) => ['#ffffff', g]), ...p.glass.map((g) => ['#11181d', g]), ...p.black.map((g) => ['#17191b', g]), ...p.lamp.map((g) => ['#e8ebe6', g]), ...p.brake.map((g) => ['#8c1212', g]),
    ['#eeeeea', box(0.46, 0.11, 0.02, 0, 0.62, -1.93)], ...wheelsAt([[t, h], [-t, h], [t, -h], [-t, -h]])]);
});

export const autoRickshaw = coarse(() => {
  const G = '#1d6b3c', Y = '#e3b31c', K = '#17181a';
  const tub = warp(slab((s) => { s.moveTo(-1.2, 0.3); s.lineTo(0.75, 0.3); s.quadraticCurveTo(1.32, 0.42, 1.24, 0.92); s.lineTo(1.0, 1.02); s.quadraticCurveTo(0.72, 0.6, 0.42, 0.56); s.lineTo(-0.1, 0.56); s.lineTo(-0.18, 0.88); s.lineTo(-1.24, 0.92); }, 1.3, 0.05), (v) => { v.x *= 1 - 0.5 * Math.max(0, v.z - 0.15) / 1.1; });
  const hood = warp(slab((s) => { s.moveTo(0.95, 1.6); s.quadraticCurveTo(0.6, 1.78, -0.3, 1.78); s.quadraticCurveTo(-1.15, 1.76, -1.24, 1.3); s.lineTo(-1.26, 0.9); s.lineTo(-1.16, 0.9); s.quadraticCurveTo(-1.1, 1.62, -0.4, 1.68); s.lineTo(0.95, 1.55); }, 1.32, 0.03), (v) => { v.x *= 1 - 0.22 * Math.max(0, v.z - 0.2); });
  const side = [-1, 1].map((s) => [Y, slab((q) => { q.moveTo(-1.2, 0.92); q.lineTo(-0.62, 0.92); q.quadraticCurveTo(-0.6, 1.4, -0.3, 1.7); q.lineTo(-0.9, 1.7); q.quadraticCurveTo(-1.2, 1.5, -1.2, 0.92); }, 0.06, 0.01).translate(s * 0.63, 0, 0)]);
  const rod = (x, y0, z0, y1, z1) => [K, cyl(0.022, 0.022, Math.hypot(y1 - y0, z1 - z0), 6).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(x, (y0 + y1) / 2, (z0 + z1) / 2)];
  return paintParts([[G, tub], [Y, hood], ...side,
    rod(0.42, 0.95, 1.12, 1.58, 0.9), rod(-0.42, 0.95, 1.12, 1.58, 0.9), rod(0.6, 0.5, 0.1, 1.62, 0.1), rod(-0.6, 0.5, 0.1, 1.62, 0.1),
    ['#2b3a40', box(0.8, 0.56, 0.015, 0, 1.28, 1.02).rotateX(-0.0)], [K, box(1.0, 0.12, 0.45, 0, 0.72, -0.55)], [K, box(1.0, 0.5, 0.1, 0, 1.0, -0.86)], [K, box(0.42, 0.1, 0.32, 0, 0.78, 0.22)],
    [K, box(0.62, 0.04, 0.04, 0, 1.0, 0.8)], ['#e9ecdf', cyl(0.09, 0.09, 0.06, 14).rotateX(Math.PI / 2).translate(0, 0.72, 1.27)], [G, box(0.26, 0.05, 0.42, 0, 0.46, 1.25)],
    ['#8c1212', box(0.1, 0.12, 0.03, 0.52, 0.7, -1.3)], ['#8c1212', box(0.1, 0.12, 0.03, -0.52, 0.7, -1.3)], ['#f1c232', box(0.44, 0.11, 0.02, 0, 0.6, -1.3)], ['#26313a', box(0.6, 0.24, 0.02, 0, 1.38, -1.25)],
    ...wheelsAt([[0, 1.12], [0.56, -0.78], [-0.56, -0.78]], 0.215, 0.11)]);
});

export const scooter = coarse(() => {
  const K = '#17181a', W = '#ffffff';
  return paintParts([
    [W, slab((s) => { s.moveTo(-0.72, 0.42); s.lineTo(-0.2, 0.32); s.lineTo(-0.12, 0.66); s.lineTo(-0.78, 0.74); }, 0.34, 0.05)],
    [W, box(0.32, 0.06, 0.46, 0, 0.3, 0.06)], [W, box(0.38, 0.62, 0.06, 0, 0.62, 0.4).rotateX(-0.12)], [W, box(0.3, 0.2, 0.2, 0, 1.0, 0.36)], [W, box(0.16, 0.06, 0.34, 0, 0.5, 0.62)],
    [K, box(0.28, 0.1, 0.72, 0, 0.8, -0.42)], [K, cyl(0.018, 0.018, 0.68, 6).rotateZ(Math.PI / 2).translate(0, 1.08, 0.32)], [K, cyl(0.03, 0.03, 0.5, 8).rotateX(-0.2).translate(0, 0.45, 0.56)],
    ['#e9ecdf', box(0.16, 0.1, 0.03, 0, 1.0, 0.47)], ['#8c1212', box(0.18, 0.08, 0.03, 0, 0.62, -0.8)], ['#9aa0a3', cyl(0.045, 0.045, 0.5, 8).rotateX(Math.PI / 2).translate(0.17, 0.3, -0.6)],
    ...[-1, 1].flatMap((s) => [[K, box(0.012, 0.16, 0.012, s * 0.24, 1.16, 0.32)], [K, box(0.1, 0.07, 0.015, s * 0.27, 1.26, 0.32)]]),
    ...wheelsAt([[0, 0.64], [0, -0.58]], 0.225, 0.09)]);
});

// Street trees: a forked trunk, and leaf cards spread over a wide crown.
export function treeModel(seed) {
  const r = rng(seed), trunk = [cyl(0.15, 0.27, 3.2, 9).translate(0, 1.6, 0)], pos = [], nor = [], uv = [], col = [], idx = [];
  const lobes = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28 + r(), len = 2.1 + r() * 0.8, tilt = 0.55 + r() * 0.3;
    const g = cyl(0.05, 0.12, len, 6).translate(0, len / 2, 0).rotateZ(-tilt).rotateY(a).translate(0, 2.9, 0); trunk.push(g);
    lobes.push([Math.cos(a) * Math.sin(tilt) * len * 1.15, 3.1 + Math.cos(tilt) * len * 1.25 + r() * 0.5, -Math.sin(a) * Math.sin(tilt) * len * 1.15, 1.35 + r() * 0.4]);
  }
  lobes.push([0, 5.9, 0, 1.6]);
  const centre = new THREE.Vector3(0, 4.3, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [lx, ly, lz, lr] of lobes) for (let k = 0; k < 9; k++) {
    const u = r() * 2 - 1, a = r() * 6.28, h = Math.sqrt(1 - u * u), d = lr * (0.45 + r() * 0.4);
    const cx = lx + Math.cos(a) * h * d, cy = ly + u * d * 0.65, cz = lz + Math.sin(a) * h * d, s = 0.95 + r() * 0.5;
    q.setFromEuler(e.set(r() * 6.28, r() * 6.28, r() * 6.28)); const b = pos.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.set(x * s, y * s, 0).applyQuaternion(q).add(n.set(cx, cy, cz)); pos.push(p.x, p.y, p.z);
      n.copy(p).sub(centre); n.y += 0.7; n.normalize(); nor.push(n.x, n.y, n.z); uv.push((x + 1) / 2, (y + 1) / 2);
      const shade = 0.42 + 0.58 * THREE.MathUtils.smoothstep(p.y + Math.hypot(p.x, p.z) * 0.35, 3.6, 7); col.push(shade, shade, shade);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const crown = new THREE.BufferGeometry(); crown.setIndex(idx);
  for (const [k, v, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) crown.setAttribute(k, new THREE.Float32BufferAttribute(v, s));
  return { trunk: mergeGeometries(trunk), crown };
}

// Concrete electricity pole with cross-arms and a street light over the road (+z).
export function poleModel() {
  const C = '#a5a198', S = '#6d7274';
  return paintParts([[C, cyl(0.09, 0.15, 8.4, 8).translate(0, 4.2, 0)], [S, box(1.7, 0.09, 0.09, 0, 7.9, 0)], [S, box(1.3, 0.09, 0.09, 0, 7.3, 0)],
    ...[-0.75, 0, 0.75].map((x) => ['#ece6da', cyl(0.045, 0.06, 0.16, 6).translate(x, 8.02, 0)]),
    [S, cyl(0.03, 0.035, 1.9, 6).rotateX(1.25).translate(0, 6.65, 0.9)], ['#dfe2e0', box(0.2, 0.08, 0.55, 0, 6.94, 1.95)], ['#50565a', box(0.34, 0.5, 0.24, 0, 2.3, 0.2)]]);
}
export function barricade() {
  const Y = '#e2b714', K = '#1b1c1e', out = [];
  for (let i = 0; i < 5; i++) out.push([i % 2 ? K : Y, box(0.4, 0.42, 0.05, -0.8 + i * 0.4, 0.85, 0)]);
  for (const x of [-0.95, 0.95]) out.push([Y, box(0.05, 1.25, 0.05, x, 0.62, 0)], [K, box(0.06, 0.05, 0.7, x, 0.03, 0)]);
  out.push([Y, box(1.95, 0.05, 0.05, 0, 1.23, 0)], [Y, box(1.95, 0.05, 0.05, 0, 0.4, 0)]);
  return paintParts(out);
}
