import * as THREE from 'three';
import { bodyGeometry } from './bodywork.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// Original models built in code. Each faces +z with its wheels at y = 0.
export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let detail = 1, lean = false;
export const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, detail ? n : Math.min(n, lean ? 6 : 10));

// Side view (length, height) pushed out to a width.
function slab(draw, width, bevel) {
  const s = new THREE.Shape(); draw(s);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: detail ? 2 : 1, curveSegments: detail ? 8 : lean ? 1 : 3 });
  return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
}
function warp(g, fn) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  return toCreasedNormals(g, 0.6);
}
// Join parts into one mesh, with a colour per part. Pure white means "use the paint colour".
export function paintParts(list) {
  const c = new THREE.Color(); if (lean) list = list.filter(([, g]) => { g.computeBoundingSphere(); return g.boundingSphere.radius > 0.2; });
  return mergeGeometries(list.map(([color, g]) => {
    g = g.index ? g.toNonIndexed() : g.clone(); g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3); c.set(color);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }));
}

const wheelsAt = (list, r, w = 0.19) => list.flatMap(([x, z]) => [['#141516', cyl(r, r, w).rotateZ(Math.PI / 2).translate(x, r, z)], ['#8f9396', cyl(r * 0.66, r * 0.66, w + 0.012).rotateZ(Math.PI / 2).translate(x, r, z)], ['#303336', cyl(r * 0.2, r * 0.2, w + 0.03, 6).rotateZ(Math.PI / 2).translate(x, r, z)]]);
const coarse = (make) => () => { detail = 0; try { return make(); } finally { detail = 1; } };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CAR = { base: 2.45, track: 1.5, wheel: 0.3 };

// Size in metres (half width, half length) and weight in kilograms, fuel and people included.
export const SPEC = Object.fromEntries(Object.entries({ car: [0.86, 1.94, 980], sedan: [0.86, 2.1, 1150], suv: [0.9, 2.0, 1400], auto: [0.66, 1.36, 450], bike: [0.32, 0.88, 190], moto: [0.32, 1.0, 220], police: [0.9, 2.0, 1500], bus: [1.24, 5.0, 9500] }).map(([k, [hw, hl, m]]) => {
  const n = Math.max(2, Math.ceil((hl - hw) * 2 / (hw * 1.1)) + 1), offs = Array.from({ length: n }, (_, i) => (hl - hw) * (1 - (2 * i) / (n - 1)));
  return [k, { kind: k, two: k === 'bike' || k === 'moto', hw, hl, m, offs, reach: hl + 0.1, spin: m * (4 * hw * hw + 4 * hl * hl) / 12 }];
}));
export const PAINTS = { police: ['#f4f4f2'], car: ['#f1f1ee', '#f1f1ee', '#d5d7d8', '#8f9599', '#2b2f34', '#a3191c', '#1d3f6e', '#eceae4'], sedan: ['#f1f1ee', '#eceae4', '#c9cccd', '#3a3f44', '#5a1a1f', '#f1f1ee', '#7c8a94', '#20344f'], suv: ['#c01d1f', '#f1f1ee', '#e9e7e1', '#33383c', '#4b5a4a', '#f1f1ee', '#8f9599', '#b5532a'], auto: ['#ffffff'], bike: ['#25282c', '#a01a1e', '#1f4a80', '#8c8f92', '#25282c', '#c9a227', '#3a3d40', '#e8e8e4'], moto: ['#17181b', '#17181b', '#7a1216', '#17181b', '#1b3f78', '#2c2f33', '#17181b', '#8f1a1c'], bus: ['#2465a8', '#2465a8', '#2f7f56', '#2465a8', '#b3352b'] };
export const VEHICLES = { car: () => bodyGeometry('car'), sedan: () => bodyGeometry('sedan'), suv: () => bodyGeometry('suv'), auto: () => autoRickshaw(), bike: () => scooter(), moto: () => motorbike(), police: () => bodyGeometry('police'), bus: () => bodyGeometry('bus') };
// The same shapes for the distance: fewer triangles, small fittings left out
const plain = (make) => () => { lean = true; try { return make(); } finally { lean = false; } };
export const FAR = { car: () => bodyGeometry('car', 0), sedan: () => bodyGeometry('sedan', 0), suv: () => bodyGeometry('suv', 0), auto: plain(() => autoRickshaw()), bike: plain(() => scooter()), moto: plain(() => motorbike()), police: () => bodyGeometry('police', 0), bus: () => bodyGeometry('bus', 0) };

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
    ...[-1, 1].flatMap((q) => [[K, cyl(0.012, 0.012, 0.3, 5).rotateZ(q * -0.9).translate(q * 0.55, 1.22, 1.0)], [K, box(0.04, 0.16, 0.11, q * 0.68, 1.32, 1.0)], ['#e8a13a', box(0.07, 0.07, 0.05, q * 0.3, 0.78, 1.2)], [Y, box(0.012, 0.05, 1.5, q * 0.652, 0.8, -0.45)], ['#0f3d22', box(0.014, 0.018, 1.7, q * 0.655, 0.5, -0.35)], ['#6d7072', cyl(0.016, 0.016, 0.9, 6).rotateX(Math.PI / 2).translate(q * 0.6, 0.98, -0.2)]]),
    [K, box(0.86, 0.03, 0.03, 0, 1.0, 1.04)], [K, box(0.86, 0.03, 0.03, 0, 1.57, 0.96)], [K, box(0.02, 0.36, 0.02, 0.12, 1.2, 1.045).rotateZ(0.1)], ['#c9ced0', cyl(0.105, 0.105, 0.03, 14).rotateX(Math.PI / 2).translate(0, 0.72, 1.25)], ['#f1f1ec', box(0.34, 0.08, 0.02, 0, 0.56, 1.33)], ['#26282a', box(1.24, 0.1, 0.05, 0, 0.38, -1.26)], ['#7d2320', box(1.04, 0.1, 0.44, 0, 0.8, -0.54)], ['#7d2320', box(1.04, 0.36, 0.08, 0, 1.06, -0.8)], ['#d9d4c4', box(0.2, 0.12, 0.1, -0.36, 1.06, 0.9)],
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

// A plain commuter motorcycle: tank, long seat, open engine, spoked wheels
export const motorbike = coarse(() => {
  const K = '#17181a', W = '#ffffff', S = '#9ba1a5', G = '#4b5054', rod = (c, r, a, b) => { const d = b.clone().sub(a); return [c, cyl(r, r, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)]; };
  const wheel = (z) => [['#141516', new THREE.TorusGeometry(0.265, 0.042, 6, 18).rotateY(Math.PI / 2).translate(0, 0.305, z)], [S, new THREE.TorusGeometry(0.222, 0.012, 4, 16).rotateY(Math.PI / 2).translate(0, 0.305, z)], [G, cyl(0.07, 0.07, 0.12, 10).rotateZ(Math.PI / 2).translate(0, 0.305, z)], ...[0, 1, 2, 3].map((i) => [S, box(0.012, 0.43, 0.014, 0, 0, 0).rotateX(i * 0.785).translate(0, 0.305, z)])];
  return paintParts([...wheel(0.68), ...wheel(-0.62),
    [W, slab((s) => { s.moveTo(-0.14, 0.76); s.quadraticCurveTo(-0.1, 0.94, 0.12, 0.98); s.quadraticCurveTo(0.34, 0.98, 0.37, 0.84); s.lineTo(0.28, 0.74); }, 0.27, 0.07)], [K, slab((s) => { s.moveTo(-0.8, 0.83); s.lineTo(-0.72, 0.89); s.quadraticCurveTo(-0.3, 0.8, -0.1, 0.86); s.lineTo(-0.1, 0.77); s.lineTo(-0.7, 0.77); }, 0.25, 0.03)],
    [W, slab((s) => { s.moveTo(-0.84, 0.72); s.lineTo(-0.8, 0.82); s.lineTo(-0.16, 0.78); s.lineTo(-0.2, 0.58); s.lineTo(-0.42, 0.6); }, 0.19, 0.02)], [G, box(0.24, 0.24, 0.3, 0, 0.42, 0.06)], [S, box(0.2, 0.2, 0.18, 0, 0.6, 0.1)], [K, box(0.05, 0.06, 0.62, 0, 0.7, 0.05)],
    rod(S, 0.022, V(0.08, 0.3, 0.68), V(0.08, 0.98, 0.42)), rod(S, 0.022, V(-0.08, 0.3, 0.68), V(-0.08, 0.98, 0.42)), rod(K, 0.022, V(0.09, 0.3, -0.62), V(0.1, 0.72, -0.5)), rod(K, 0.022, V(-0.09, 0.3, -0.62), V(-0.1, 0.72, -0.5)), rod(K, 0.02, V(0, 0.32, 0.2), V(0, 0.8, 0.4)), rod(K, 0.024, V(0.07, 0.3, -0.62), V(0.06, 0.36, 0)), rod(K, 0.024, V(-0.07, 0.3, -0.62), V(-0.06, 0.36, 0)),
    rod(S, 0.03, V(-0.13, 0.34, 0.16), V(-0.14, 0.27, -0.1)), rod(S, 0.045, V(-0.15, 0.28, -0.15), V(-0.17, 0.38, -0.82)), rod(K, 0.016, V(-0.34, 1.08, 0.24), V(-0.1, 1.05, 0.38)), rod(K, 0.016, V(0.34, 1.08, 0.24), V(0.1, 1.05, 0.38)), rod(K, 0.018, V(-0.1, 1.05, 0.38), V(0.1, 1.05, 0.38)),
    [W, box(0.1, 0.03, 0.34, 0, 0.62, 0.7)], [W, new THREE.SphereGeometry(0.12, 8, 6).scale(1, 1, 0.8).translate(0, 0.93, 0.5)], ['#e9efef', cyl(0.092, 0.092, 0.03, 12).rotateX(Math.PI / 2).translate(0, 0.93, 0.595)], ['#8c1212', box(0.14, 0.07, 0.04, 0, 0.78, -0.86)], ['#f1f1ec', box(0.22, 0.1, 0.012, 0, 0.62, -0.88)], [K, box(0.13, 0.03, 0.3, 0, 0.6, -0.74)],
    ...[-1, 1].flatMap((q) => [rod(K, 0.007, V(q * 0.26, 1.08, 0.3), V(q * 0.3, 1.24, 0.3)), [K, box(0.11, 0.075, 0.015, q * 0.31, 1.27, 0.3)], ['#e8953a', box(0.07, 0.04, 0.04, q * 0.17, 0.92, 0.5)], ['#e8953a', box(0.07, 0.04, 0.04, q * 0.14, 0.76, -0.84)], rod(S, 0.012, V(q * 0.06, 0.3, 0.02), V(q * 0.26, 0.3, 0.02))])]);
});

// Things that stand on the pavement. `r` is how much room each takes up.
const canopy = (r, y, h, cols) => { const out = []; for (let i = 0; i < 8; i++) { const g = new THREE.ConeGeometry(r, h, 2, 1, true, i * Math.PI / 4, Math.PI / 4).translate(0, y, 0), b = g.toNonIndexed(); out.push([cols[i % 2], b], [cols[i % 2], b.clone().scale(1, 1, 1).translate(0, -0.01, 0)]); } return out; };
export const PROPS = {
  cart: { r: 0.95, make: () => { const out = [['#7a5230', box(1.7, 0.06, 1.0, 0, 0.82, 0)], ['#2d6f8e', box(1.72, 0.16, 0.04, 0, 0.74, 0.5)], ['#2d6f8e', box(1.72, 0.16, 0.04, 0, 0.74, -0.5)], ['#c9a227', box(0.04, 0.16, 1.0, 0.86, 0.74, 0)], ['#c9a227', box(0.04, 0.16, 1.0, -0.86, 0.74, 0)], ['#6b6e70', cyl(0.022, 0.022, 1.5, 6).translate(0, 1.55, 0)], ...canopy(1.35, 2.3, 0.42, ['#c43a2c', '#efe6d2'])], q = rng(4);
    for (const [x, z] of [[-0.66, 0.42], [0.66, 0.42], [-0.66, -0.42], [0.66, -0.42]]) out.push(['#5a3d24', box(0.06, 0.6, 0.06, x, 0.5, z)]); for (const [x, z] of [[-0.55, 0.52], [0.55, 0.52], [-0.55, -0.52], [0.55, -0.52]]) out.push(['#1c1d1f', new THREE.TorusGeometry(0.2, 0.03, 5, 12).translate(x, 0.23, z)], ['#8d9295', box(0.36, 0.02, 0.02, x, 0.23, z)], ['#8d9295', box(0.02, 0.36, 0.02, x, 0.23, z)]);
    ['#d97b1e', '#c22a22', '#8fae3a', '#e2b52c', '#5e7f2b'].forEach((c, i) => { for (let k = 0; k < 9; k++) out.push([c, new THREE.IcosahedronGeometry(0.062, 0).translate(-0.66 + i * 0.33 + (q() - 0.5) * 0.2, 0.9 + (k > 5 ? 0.09 : 0), (q() - 0.5) * 0.62)]); }); return out; } },
  stall: { r: 1.0, make: () => [['#b9b2a2', box(1.7, 0.95, 0.5, 0, 0.48, 0.35)], ['#e8e3d6', box(1.8, 0.05, 0.62, 0, 0.98, 0.35)], ['#3c6e57', box(0.06, 2.1, 1.2, -0.87, 1.05, 0)], ['#3c6e57', box(0.06, 2.1, 1.2, 0.87, 1.05, 0)], ['#3c6e57', box(1.8, 2.1, 0.06, 0, 1.05, -0.58)], ['#2a4a7c', box(2.1, 0.05, 1.9, 0, 2.2, 0.25).rotateX(0.0)], ['#d9342b', box(1.8, 0.34, 0.05, 0, 2.02, 0.62)], ['#ffffff', box(1.2, 0.08, 0.055, 0, 2.05, 0.625)], ...['#d8452f', '#e2b52c', '#3b78b3', '#4e9a4a', '#e8e3d6'].flatMap((c, i) => [0, 1, 2].map((k) => [c, box(0.24, 0.2, 0.1, -0.6 + i * 0.3, 1.25 + k * 0.26, -0.48)])), ...[0, 1, 2, 3, 4].map((i) => [['#e2b52c', '#c22a22', '#4e9a4a'][i % 3], box(0.12, 0.36, 0.03, -0.64 + i * 0.32, 1.72, 0.66)]), ['#8d9295', cyl(0.12, 0.13, 0.26, 10).translate(-0.5, 1.13, 0.35)], ['#c9ced0', cyl(0.06, 0.05, 0.12, 8).translate(-0.2, 1.06, 0.4)], ['#a5713c', cyl(0.09, 0.09, 0.24, 8).translate(0.35, 1.12, 0.35)], ['#a5713c', cyl(0.09, 0.09, 0.24, 8).translate(0.6, 1.12, 0.35)]] },
  board: { r: 0.32, make: () => [['#1d2a24', box(0.55, 0.85, 0.03, 0, 0.45, 0.12).rotateX(-0.18)], ['#1d2a24', box(0.55, 0.85, 0.03, 0, 0.45, -0.12).rotateX(0.18)], ['#e8dfc6', box(0.4, 0.05, 0.035, 0, 0.68, 0.125).rotateX(-0.18)], ['#e8a13a', box(0.34, 0.04, 0.035, 0, 0.55, 0.125).rotateX(-0.18)], ['#e8dfc6', box(0.3, 0.03, 0.035, 0, 0.44, 0.125).rotateX(-0.18)], ['#9b6a3a', box(0.59, 0.04, 0.05, 0, 0.88, 0)]] },
  box: { r: 0.5, make: () => [['#8f9893', box(0.85, 1.25, 0.42, 0, 0.78, 0)], ['#737b77', box(0.95, 0.06, 0.52, 0, 1.43, 0)], ['#9d968a', box(0.95, 0.16, 0.52, 0, 0.08, 0)], ['#5d6461', box(0.015, 1.1, 0.43, 0, 0.78, 0.004)], ['#d9b21c', box(0.18, 0.18, 0.43, 0.2, 1.1, 0.006)], ['#c22a22', box(0.1, 0.05, 0.435, 0.2, 1.1, 0.007)]] },
  bin: { r: 0.32, make: () => [['#2f7d4a', cyl(0.24, 0.2, 0.72, 12).translate(-0.02, 0.48, 0)], ['#1f5a34', cyl(0.26, 0.26, 0.06, 12).translate(-0.02, 0.86, 0)], ['#5f6668', box(0.04, 0.95, 0.04, 0.27, 0.48, 0)], ['#5f6668', box(0.5, 0.04, 0.04, 0.02, 0.62, 0)]] },
  bollard: { r: 0.16, make: () => [['#b8b2a6', cyl(0.11, 0.14, 0.75, 8).translate(0, 0.38, 0)], ['#b8b2a6', new THREE.IcosahedronGeometry(0.12, 1).translate(0, 0.78, 0)], ['#d9b21c', cyl(0.118, 0.12, 0.1, 8).translate(0, 0.6, 0)]] },
  pot: { r: 0.25, make: () => { const q = rng(9), out = []; for (const [x, z, k] of [[0, 0, 1], [0.05, 0.42, 0.8]]) { out.push(['#a5532f', cyl(0.17 * k, 0.12 * k, 0.28 * k, 10).translate(x, 0.14 * k, z)], ['#8c4426', cyl(0.185 * k, 0.185 * k, 0.05 * k, 10).translate(x, 0.28 * k, z)]); for (let i = 0; i < 15; i++) { const a = q() * 6.28, l = 0.34 + q() * 0.3; out.push([['#3f6b2c', '#547f33', '#2f5527'][i % 3], new THREE.ConeGeometry(0.055, l * k, 3).scale(1, 1, 0.3).translate(0, l * k / 2, 0).rotateX(0.25 + q() * 0.6).rotateY(a).translate(x, 0.28 * k, z)]); } } return out; } },
  rubbish: { r: 0.4, make: () => { const q = rng(3), out = []; for (let i = 0; i < 6; i++) out.push([['#1b1c1f', '#23262b', '#3f6f9c', '#d8d4c8'][i % 4], new THREE.IcosahedronGeometry(0.17 + q() * 0.1, 1).scale(1, 0.72, 1).translate((q() - 0.5) * 0.7, 0.13, (q() - 0.5) * 0.6)]); for (let i = 0; i < 8; i++) out.push([['#cbb98f', '#e6e1d4', '#a9753f'][i % 3], box(0.16, 0.015, 0.11, 0, 0, 0).rotateY(q() * 3).translate((q() - 0.5) * 1.3, 0.012, (q() - 0.5) * 1.1)]); return out; } },
};
export const propModel = (k) => { detail = 0; try { return paintParts(PROPS[k].make()); } finally { detail = 1; } };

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
