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
export function carParts(style = 'hatch') {
  const sedan = style === 'sedan', suv = style === 'suv', tail = sedan ? -2.06 : -1.9;
  const half = CAR.base / 2, arch = 0.355;
  const plan = (v) => { v.x *= 1 - 0.13 * Math.max(0, (Math.abs(v.z) - 1.05) / 0.85) ** 2; };  // rounded corners
  const lean = (v) => { plan(v); v.x *= 1 - 0.27 * Math.max(0, v.y - 0.92); };                 // cabin narrows upwards
  const lower = warp(slab((s) => {
    s.moveTo(tail + 0.06, 0.32); s.lineTo(-half - arch, 0.3); s.absarc(-half, 0.3, arch, Math.PI, 0, true);
    s.lineTo(half - arch, 0.28); s.absarc(half, 0.3, arch, Math.PI, 0, true); s.lineTo(1.78, 0.32);
    s.quadraticCurveTo(1.93, 0.42, 1.88, 0.62); s.quadraticCurveTo(1.72, 0.84, 0.98, 0.93);
    s.lineTo(tail + 0.18, sedan ? 0.95 : 0.97); s.quadraticCurveTo(tail, 0.86, tail, 0.6); s.quadraticCurveTo(tail - 0.03, 0.4, tail + 0.06, 0.32);
  }, 1.7, 0.07), plan);
  const cabin = warp(slab((s) => { if (sedan) { s.moveTo(0.98, 0.88); s.quadraticCurveTo(0.52, 1.26, 0.12, 1.4); s.quadraticCurveTo(-0.4, 1.47, -0.86, 1.39); s.quadraticCurveTo(-1.2, 1.24, -1.5, 0.9); return; } s.moveTo(1.0, 0.88); s.quadraticCurveTo(0.55, 1.28, 0.16, 1.43); s.quadraticCurveTo(-0.5, 1.52, -1.3, 1.43); s.quadraticCurveTo(-1.62, 1.25, -1.76, 0.9); }, 1.5, 0.05), lean);
  const roof = warp(slab((s) => { if (sedan) { s.moveTo(0.16, 1.4); s.quadraticCurveTo(-0.4, 1.5, -0.92, 1.38); s.lineTo(-0.8, 1.35); s.lineTo(0.12, 1.37); return; } s.moveTo(0.2, 1.43); s.quadraticCurveTo(-0.5, 1.55, -1.5, 1.42); s.lineTo(-1.3, 1.39); s.lineTo(0.16, 1.4); }, 1.54, 0.045), lean);
  const post = (z0, y0, z1, y1, w) => [-1, 1].map((s) => { // body-coloured window pillars
    const g = new THREE.BoxGeometry(0.03, Math.hypot(z1 - z0, y1 - y0), w).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(s * 0.765, (y0 + y1) / 2, (z0 + z1) / 2); return warp(g.toNonIndexed(), lean); });
  const back = sedan ? post(-1.36, 0.9, -0.92, 1.38, 0.15) : [...post(-1.62, 0.9, -1.36, 1.42, 0.24), box(1.3, 0.13, 0.04, 0, 0.93, -1.86)];
  const out = {
    paint: [lower, ...(suv ? [] : [roof]), ...post(0.98, 0.9, 0.2, sedan ? 1.38 : 1.42, 0.07), ...back, ...(sedan || suv ? [] : [box(1.24, 0.05, 0.16, 0, 1.47, -1.5)])],
    glass: [cabin],
    black: [box(1.46, 0.18, 3.4, 0, 0.33, 0), box(1.4, 0.13, 0.12, 0, 0.36, 1.86), box(1.44, 0.17, 0.12, 0, 0.39, tail + 0.03), ...(suv ? [roof, ...[-1, 1].map((k) => box(0.03, 0.05, 1.3, k * 0.56, 1.53, -0.55)), ...[-1, 1].map((k) => box(0.05, 0.16, 1.7, k * 0.85, 0.36, 0))] : []), box(0.86, 0.1, 0.06, 0, 0.6, 1.88),
      ...post(-0.42, 0.94, -0.42, 1.44, 0.09), box(0.2, 0.13, 0.1, 0.93, 1.0, 0.66), box(0.2, 0.13, 0.1, -0.93, 1.0, 0.66),
      box(1.5, 0.012, 0.02, 0, 0.79, tail), ...[-1, 1].map((s) => box(0.012, 0.5, 0.014, s * 0.852, 0.66, -0.4)), ...[-1, 1].map((s) => box(0.03, 0.03, 0.15, s * 0.86, 0.8, -0.24))],
    lamp: [box(0.36, 0.14, 0.12, 0.54, 0.69, 1.75), box(0.36, 0.14, 0.12, -0.54, 0.69, 1.75)],
    brake: [box(0.2, sedan ? 0.16 : 0.26, 0.1, 0.58, 0.79, tail), box(0.2, sedan ? 0.16 : 0.26, 0.1, -0.58, 0.79, tail)],
  };
  if (suv) for (const g of Object.values(out).flat()) g.scale(1.04, 1.12, 1.04);
  return out;
}
export function wheelParts(r = CAR.wheel, w = 0.19) {
  const spokes = [cyl(0.07, 0.07, w + 0.02).rotateZ(Math.PI / 2)];
  for (let i = 0; i < 5; i++) spokes.push(new THREE.BoxGeometry(w + 0.01, r * 0.62, 0.055).translate(0, r * 0.34, 0).rotateX(i * Math.PI * 0.4));
  for (const s of [-1, 1]) spokes.push(new THREE.TorusGeometry(r * 0.68, 0.018, detail ? 6 : 3, detail ? 20 : 10).rotateY(Math.PI / 2).translate(s * w * 0.48, 0, 0));
  return { tyre: cyl(r, r, w, 22).rotateZ(Math.PI / 2), rim: mergeGeometries(spokes) };
}
const wheelsAt = (list, r = CAR.wheel, w = 0.19) => list.flatMap(([x, z]) => [['#141516', cyl(r, r, w).rotateZ(Math.PI / 2).translate(x, r, z)], ['#8f9396', cyl(r * 0.66, r * 0.66, w + 0.012).rotateZ(Math.PI / 2).translate(x, r, z)], ['#303336', cyl(r * 0.2, r * 0.2, w + 0.03, 6).rotateZ(Math.PI / 2).translate(x, r, z)]]);
const coarse = (make) => () => { detail = 0; try { return make(); } finally { detail = 1; } };

const wholeCar = (style) => {
  const suv = style === 'suv', k = suv ? 1.04 : 1, p = carParts(style), h = CAR.base / 2 * k, t = CAR.track / 2 * k;
  return paintParts([...p.paint.map((g) => ['#ffffff', g]), ...p.glass.map((g) => ['#11181d', g]), ...p.black.map((g) => ['#17191b', g]), ...p.lamp.map((g) => ['#e8ebe6', g]), ...p.brake.map((g) => ['#8c1212', g]),
    ['#eeeeea', box(0.46, 0.11, 0.02, 0, 0.62, style === 'sedan' ? -2.1 : -1.94 * k)], ['#eeeeea', box(0.44, 0.1, 0.02, 0, 0.44, 1.93 * k)], ...wheelsAt([[t, h], [-t, h], [t, -h], [-t, -h]], suv ? 0.335 : 0.3)]);
};
export const hatchback = coarse(() => wholeCar('hatch')), sedanCar = coarse(() => wholeCar('sedan')), suvCar = coarse(() => wholeCar('suv'));

export const cityBus = coarse(() => {
  const B = '#ffffff', W = '#e9ecec', K = '#141a1e', out = [[W, box(2.44, 1.5, 9.9, 0, 2.12, 0)], [B, box(2.48, 0.86, 9.96, 0, 0.98, 0)], [W, box(2.3, 0.16, 9.5, 0, 2.94, 0)], [K, box(2.36, 0.3, 9.4, 0, 0.42, 0)],
    [K, box(2.2, 1.06, 0.06, 0, 1.98, 4.96)], [K, box(1.9, 0.7, 0.06, 0, 2.1, -4.96)], ['#e9a21b', box(1.7, 0.26, 0.05, 0, 2.7, 4.97)], ['#e9ecdf', box(0.3, 0.18, 0.05, 0.9, 0.86, 4.99)], ['#e9ecdf', box(0.3, 0.18, 0.05, -0.9, 0.86, 4.99)], ['#8c1212', box(0.16, 0.36, 0.05, 1.05, 1.1, -4.99)], ['#8c1212', box(0.16, 0.36, 0.05, -1.05, 1.1, -4.99)], [K, box(0.12, 0.4, 0.2, 1.36, 2.1, 4.8)], [K, box(0.12, 0.4, 0.2, -1.36, 2.1, 4.8)]];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) out.push([K, box(0.03, 0.78, 1.14, s * 1.225, 2.05, -3.9 + i * 1.27)]);
  out.push(['#2a3338', box(0.03, 1.9, 0.95, 1.25, 1.45, 4.1)], ['#2a3338', box(0.03, 1.9, 0.95, 1.25, 1.45, -4.4)]);
  return paintParts([...out, ...wheelsAt([[1.08, 3.0], [-1.08, 3.0], [1.08, -2.7], [-1.08, -2.7]], 0.48, 0.28)]);
});

const limb = (r, a, b) => { const d = new THREE.Vector3().subVectors(b, a), g = cyl(r * 0.8, r, d.length(), 7); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), ball = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z);
function person(sit) {
  const shirt = '#8a3344', legs = '#2b3444', skin = '#8f5c3c', y = sit ? 0.86 : 0.88, z = sit ? -0.3 : 0, out = [];
  out.push([shirt, limb(0.19, V(0, y, z), V(0, y + 0.56, z + (sit ? 0.08 : 0)))], [skin, ball(0.1, 0, y + 0.74, z + 0.1)], [sit ? '#1c1d20' : '#17120f', ball(0.145, 0, y + 0.78, z + 0.07)]);
  for (const s of [-1, 1]) {
    if (sit) out.push([legs, limb(0.085, V(s * 0.1, y, z), V(s * 0.19, y - 0.08, z + 0.46))], [legs, limb(0.07, V(s * 0.19, y - 0.08, z + 0.46), V(s * 0.13, 0.36, z + 0.42))], [shirt, limb(0.055, V(s * 0.2, y + 0.5, z + 0.06), V(s * 0.3, y + 0.24, z + 0.34))], [skin, limb(0.045, V(s * 0.3, y + 0.24, z + 0.34), V(s * 0.28, 1.1, 0.3))]);
    else out.push([legs, limb(0.08, V(s * 0.09, y, 0), V(s * 0.11, 0.04, 0))], [shirt, limb(0.055, V(s * 0.2, y + 0.5, 0), V(s * 0.27, y + 0.2, 0.03))], [skin, limb(0.045, V(s * 0.27, y + 0.2, 0.03), V(s * 0.26, y - 0.06, 0.08))]);
  }
  return paintParts(out);
}
export const standing = coarse(() => person(false)), riderScooter = coarse(() => mergeGeometries([scooter(), person(true)]));

// Size in metres (half width, half length) and weight in kilograms, fuel and people included.
export const SPEC = Object.fromEntries(Object.entries({ car: [0.86, 1.94, 980], sedan: [0.86, 2.08, 1150], suv: [0.89, 2.0, 1400], auto: [0.66, 1.36, 450], bike: [0.32, 0.88, 190], bus: [1.24, 5.0, 9500] }).map(([k, [hw, hl, m]]) => {
  const n = Math.max(2, Math.ceil((hl - hw) * 2 / (hw * 1.1)) + 1), offs = Array.from({ length: n }, (_, i) => (hl - hw) * (1 - (2 * i) / (n - 1)));
  return [k, { kind: k, hw, hl, m, offs, reach: hl + 0.1, spin: m * (4 * hw * hw + 4 * hl * hl) / 12 }];
}));
export const PAINTS = { car: ['#f1f1ee', '#f1f1ee', '#d5d7d8', '#8f9599', '#2b2f34', '#a3191c', '#1d3f6e', '#eceae4'], sedan: ['#f1f1ee', '#eceae4', '#c9cccd', '#3a3f44', '#5a1a1f', '#f1f1ee', '#7c8a94', '#20344f'], suv: ['#c01d1f', '#f1f1ee', '#e9e7e1', '#33383c', '#4b5a4a', '#f1f1ee', '#8f9599', '#b5532a'], auto: ['#ffffff'], bike: ['#25282c', '#a01a1e', '#1f4a80', '#8c8f92', '#25282c', '#c9a227', '#3a3d40', '#e8e8e4'], bus: ['#2465a8', '#2465a8', '#2f7f56', '#2465a8'] };
export const VEHICLES = { car: hatchback, sedan: sedanCar, suv: suvCar, auto: () => autoRickshaw(), bike: () => scooter(), bus: cityBus };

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

// Street trees after the rain trees of Indiranagar: a leaning trunk that forks
// low, long bare limbs, and a wide flat crown that meets across the road.
function cards(out, r, cx, cy, cz, s, q, centre) {
  const e = new THREE.Euler(), p = new THREE.Vector3(), n = new THREE.Vector3(), b = out.pos.length / 3;
  q.setFromEuler(e.set(-Math.PI / 2 + (r() - 0.5) * 1.9, (r() - 0.5) * 1.9, r() * 6.28));
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    p.set(x * s, y * s, 0).applyQuaternion(q).add(n.set(cx, cy, cz)); out.pos.push(p.x, p.y, p.z);
    n.copy(p).sub(centre); n.y = Math.abs(n.y) * 1.2 + 1.2; n.normalize(); out.nor.push(n.x, n.y, n.z); out.uv.push((x + 1) / 2, (y + 1) / 2);
    const shade = 0.4 + 0.6 * THREE.MathUtils.smoothstep(p.y, centre.y - 0.6, centre.y + 2.4); out.col.push(shade, shade, shade);
  }
  out.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
const toCrown = (o) => { const g = new THREE.BufferGeometry(); g.setIndex(o.idx); for (const [k, v, s] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2], ['color', o.col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); return g; };
export function treeModel(seed, spread = 1) {
  const r = rng(seed), bits = [], limbTo = (a, b, r0, r1) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1, true); bits.push(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)); };
  const lean = V((r() - 0.5) * 0.7, 2.1, (r() - 0.5) * 0.7); limbTo(V(0, -0.1, 0), lean, 0.34, 0.25);
  const out = { pos: [], nor: [], uv: [], col: [], idx: [] }, q = new THREE.Quaternion(), centre = V(0, 5.4, 0), n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r() * 0.7, reach = (2.7 + r() * 1.1) * spread, mid = V(lean.x + Math.cos(a) * reach * 0.36, 3.7 + r() * 0.5, lean.z + Math.sin(a) * reach * 0.36), end = V(lean.x + Math.cos(a) * reach, 5.4 + r() * 1.1, lean.z + Math.sin(a) * reach);
    limbTo(lean, mid, 0.17, 0.12); limbTo(mid, end, 0.12, 0.05); limbTo(mid, V(end.x * 0.6 + (r() - 0.5) * 2, 6.3, end.z * 0.6 + (r() - 0.5) * 2), 0.08, 0.03);
    for (let k = 0; k < 11; k++) { const b = r() * 6.28, d = Math.sqrt(r()) * 1.9 * spread; cards(out, r, end.x + Math.cos(b) * d, end.y + (r() - 0.35) * 1.3, end.z + Math.sin(b) * d, 1.0 + r() * 0.55, q, centre); }
  }
  for (let k = 0; k < 16; k++) { const b = r() * 6.28, d = Math.sqrt(r()) * 2.6 * spread; cards(out, r, Math.cos(b) * d, 6.5 + r() * 0.9, Math.sin(b) * d, 1.15 + r() * 0.5, q, centre); }
  return { trunk: mergeGeometries(bits), crown: toCrown(out) };
}
export function bushModel(seed) {
  const r = rng(seed), out = { pos: [], nor: [], uv: [], col: [], idx: [] }, q = new THREE.Quaternion(), centre = V(0, 0.2, 0);
  for (let k = 0; k < 12; k++) { const b = r() * 6.28, d = Math.sqrt(r()) * 0.55; cards(out, r, Math.cos(b) * d, 0.35 + r() * 0.5, Math.sin(b) * d, 0.42 + r() * 0.2, q, centre); }
  return toCrown(out);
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
