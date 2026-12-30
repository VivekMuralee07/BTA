// Trees made from scans (tools/blender/tree.py): near ones have a real trunk and
// hundreds of cards with rendered leaf sprays; far ones are one picture that
// turns to face the viewer, chosen from eight sides.
import * as THREE from 'three';
import { rng } from './models.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), ROW = { jac: 0, isl: 1 };
let data = null;
export const loadTrees = async () => { data = await fetch('tex/trees.json').then((r) => { if (!r.ok) throw new Error('the trees did not load'); return r.json(); }); };

const bag = () => ({ pos: [], nor: [], uv: [], col: [], idx: [] });
const geo = (o) => { const g = new THREE.BufferGeometry(); g.setIndex(o.idx); for (const [k, v, s] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2], ['color', o.col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); return g; };
// One leaf spray: centre, two half axes, which picture, where the crown's middle is, how much sky it sees
function spray(out, c, u, v, row, cell, mid, light, flip) {
  const b = out.pos.length / 3, U = cell / 4, T = 1 - row / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const p = c.clone().addScaledVector(u, x).addScaledVector(v, y), n = p.clone().sub(mid); n.y = n.y * 0.8 + 1.4; n.normalize(); out.pos.push(p.x, p.y, p.z); out.nor.push(n.x, n.y, n.z);
    out.uv.push(U + ((x * flip + 1) / 2 * 0.98 + 0.01) / 4, T - 1 / 3 + ((y + 1) / 2 * 0.98 + 0.01) / 3); const s = light * (0.86 + 0.14 * y); out.col.push(s, s, s); }
  out.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
// kind: which scan. few: fraction of the cards to keep, for weaker phones
export function scanTree(kind, seed = 1, mirror = false) {
  const d = data[kind], r = rng(seed), out = bag(), m = mirror ? -1 : 1, mid = V(d.crown[0] * m, d.crown[1] - 0.6, d.crown[2]); for (const [x, y, z, ox, oy, oz, size, light] of d.cards) {
    const c = V(x * m, y, z), up = V(ox * m, oy, oz).normalize(), a = up.clone().cross(V(0.3, 0.2, 1)).normalize().applyAxisAngle(up, r() * 3.14), b = up.clone().cross(a), s = Math.max(0.34, size) * 1.32, sky = 0.42 + 0.58 * light;
    spray(out, c, a.clone().multiplyScalar(s), up.clone().multiplyScalar(s), ROW[kind], Math.floor(r() * 4), mid, sky, r() < 0.5 ? 1 : -1); spray(out, c, b.clone().multiplyScalar(s), up.clone().multiplyScalar(s), ROW[kind], Math.floor(r() * 4), mid, sky, r() < 0.5 ? 1 : -1);
    const q = r() * 3.14; spray(out, c.clone().addScaledVector(up, s * 0.1), a.clone().multiplyScalar(Math.cos(q) * s).addScaledVector(b, Math.sin(q) * s), a.clone().multiplyScalar(-Math.sin(q) * s).addScaledVector(b, Math.cos(q) * s), ROW[kind], Math.floor(r() * 4), mid, sky, 1);
  }
  const t = bag(); for (const [x, y, z, nx, ny, nz, u, v] of d.trunk) { t.pos.push(x * m, y, z); t.nor.push(nx * m, ny, nz); t.uv.push(u, v); const s = 0.62 + 0.38 * THREE.MathUtils.smoothstep(y, 0, 0.7) - 0.3 * THREE.MathUtils.smoothstep(y, 2.6, 5); t.col.push(s, s, s); } for (let i = 0; i < d.index.length; i += 3) t.idx.push(...(mirror ? [d.index[i], d.index[i + 2], d.index[i + 1]] : d.index.slice(i, i + 3)));
  const [w, h] = d.side, f = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), uv = f.attributes.uv, k = 256 * h / w / 256; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * k); f.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3)); f.setAttribute('row', new THREE.Float32BufferAttribute(new Array(4).fill(2 + ROW[kind]), 1)); f.setAttribute('turn', new THREE.Float32BufferAttribute(new Array(4).fill(m), 1)); f.computeBoundingSphere(); f.boundingSphere.radius += w / 2;
  return { crown: geo(out), trunk: geo(t), side: f };
}
// A shrub from the same sprays: thick at the foot, loose on top
export function scanBush(seed, kind = 'isl') {
  const r = rng(seed), out = bag(), mid = V(0, 0.1, 0), pick = kind === 'isl' ? [0, 3, 1, 2, 0] : [0, 1, 2, 3, 1]; for (let i = 0; i < 17; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.52, y = 0.24 + r() * 0.5 * (1.15 - d), s = 0.32 + r() * 0.14, c = V(Math.cos(a) * d, y, Math.sin(a) * d), up = V(Math.cos(a) * d * 1.3, 0.75, Math.sin(a) * d * 1.3).normalize(), u = up.clone().cross(V(Math.cos(r() * 6.28), 0.1, Math.sin(r() * 6.28))).normalize(); spray(out, c, u.multiplyScalar(s), up.multiplyScalar(s), ROW[kind], pick[i % 5], mid, 0.5 + 0.5 * Math.min(1, y * 1.4), r() < 0.5 ? 1 : -1); } return geo(out);
}
// Turns the far picture towards the camera and picks the side it is seen from
export const SIDE = [['#include <common>', '#include <common>\nattribute float row, turn;'], ['#include <begin_vertex>', `
  vec3 tc = instanceMatrix[3].xyz; float ts = length(instanceMatrix[0].xyz); vec2 tr = instanceMatrix[0].xz / ts, tw = normalize(cameraPosition.xz - tc.xz + vec2(1e-3)), tl = vec2(dot(tw, tr), dot(tw, vec2(-tr.y, tr.x)));
  vec3 transformed = vec3(tl.y * position.x, position.y, -tl.x * position.x); float tq = mod(floor(atan(-tl.y, tl.x * turn) / .7853982 + .5), 8.);
  vMapUv = vec2((tq + (turn > 0. ? uv.x : 1. - uv.x)) / 8., (3. - row + uv.y) / 6.);`], ['#include <project_vertex>', `#include <project_vertex>
  { vec3 n = vec3(tw.x * .5 + tw.y * position.x * .16, .3 + position.y * .1, tw.y * .5 - tw.x * position.x * .16); vNormal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`]];
