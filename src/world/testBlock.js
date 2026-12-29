import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CollisionWorld } from '../collision.js';
import { rng, asphalt, paving, earth, facade, shopfront } from './textures.js';

// Stage 1 stand-in for the real map: one divided main road, narrow side roads,
// built-up blocks and an open maidan. 1 unit = 1 metre, x east, z south.
// Stage 2 replaces this file and must return the same shape of object.
const KERB = 0.15;
const X = { side: 80, sideHalf: 3.5, main: 10 };
const Z = { cross: 110, crossHalf: 4.5 };
const EDGE = { x: 112, z: 142 };

const xIn = X.side - X.sideHalf, zIn = Z.cross - Z.crossHalf;
const xOut = X.side + X.sideHalf, zOut = Z.cross + Z.crossHalf;

const SLABS = [ // raised ground: [x0, z0, x1, z1, kind]
  [-xIn, -zIn, -X.main, -Z.crossHalf, 'paved'], [X.main, -zIn, xIn, -Z.crossHalf, 'paved'],
  [-xIn, Z.crossHalf, -X.main, zIn, 'paved'], [X.main, Z.crossHalf, xIn, zIn, 'earth'],
  [-EDGE.x, -EDGE.z, EDGE.x, -zOut, 'paved'], [-EDGE.x, zOut, EDGE.x, EDGE.z, 'paved'],
  [-EDGE.x, -zOut, -xOut, zOut, 'paved'], [xOut, -zOut, EDGE.x, zOut, 'paved'],
];
const HUMPS = [ // speed breakers: centre, half width across the road, along x or z
  { x: -5.3, z: -60, half: 4.6 }, { x: 5.3, z: 60, half: 4.6 },
  { x: -X.side, z: 30, half: 3.4 }, { x: X.side, z: -30, half: 3.4 },
];
const HUMP_LEN = 1.5, HUMP_H = 0.1;

export function createTestBlock() {
  const group = new THREE.Group();
  const collision = new CollisionWorld();
  const rand = rng(560038); // Indiranagar PIN code
  const pick = (a) => a[Math.floor(rand() * a.length)];

  const mesh = (geos, mat, { cast = false, receive = true } = {}) => {
    const m = new THREE.Mesh(Array.isArray(geos) ? mergeGeometries(geos) : geos, mat);
    m.castShadow = cast; m.receiveShadow = receive;
    m.matrixAutoUpdate = false; group.add(m); return m;
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
  const flat = (x0, z0, x1, z1, y, tile) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    return g;
  };
  const tint = (g, color) => {
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  };
  const box = (w, h, d, x, y, z, color) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

  // --- Ground ---
  mesh(flat(-EDGE.x, -EDGE.z, EDGE.x, EDGE.z, 0, 7), std({ map: asphalt() }));
  const tops = { paved: [], earth: [] }, plain = [];
  for (const [x0, z0, x1, z1, kind] of SLABS) {
    tops[kind].push(flat(x0, z0, x1, z1, KERB, 3));
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, n = Math.floor((d + w) / 2);
    // Black and white kerbstones
    const along = (len, put) => { const k = Math.max(2, Math.round(len / 3)); for (let i = 0; i < k; i++) put((i + 0.5) / k, len / k, i % 2 ? '#e9e6dd' : '#3a3b3c'); };
    along(w, (t, l, c) => { for (const z of [z0 + 0.09, z1 - 0.09]) plain.push(box(l, 0.17, 0.2, x0 + t * w, 0.085, z, c)); });
    along(d, (t, l, c) => { for (const x of [x0 + 0.09, x1 - 0.09]) plain.push(box(0.2, 0.17, l, x, 0.085, z0 + t * d, c)); });
  }
  mesh(tops.paved, std({ map: paving() }));
  mesh(tops.earth, std({ map: earth(), roughness: 1 }));

  // --- Road markings, for driving on the left ---
  const paint = [];
  const line = (x0, z0, x1, z1) => paint.push(flat(x0, z0, x1, z1, 0.02, 1));
  const arrow = (x, z, yaw) => {
    const s = new THREE.Shape();
    [[-0.09, -1.5], [0.09, -1.5], [0.09, 0.3], [0.34, 0.3], [0, 1.5], [-0.34, 0.3], [-0.09, 0.3]].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
    const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(yaw).translate(x, 0.02, z); // points to -z at yaw 0
    paint.push(g);
  };
  for (const [a, b] of [[-zIn, -Z.crossHalf], [Z.crossHalf, zIn]]) {
    for (let z = a + 6; z < b - 6; z += 6) for (const x of [-5.3, 5.3]) line(x - 0.07, z, x + 0.07, z + 3);
    for (const x of [-9.6, -1.1, 1.1, 9.6]) line(x - 0.06, a, x + 0.06, b);
    for (let z = a + 3; z < b - 3; z += 6) for (const x of [-X.side, X.side]) line(x - 0.06, z, x + 0.06, z + 3);
    for (const z of [a + 18, b - 24]) { arrow(-7.4, z, 0); arrow(-3.2, z, 0); arrow(7.4, z, Math.PI); arrow(3.2, z, Math.PI); }
  }
  for (const z of [-Z.cross, 0, Z.cross]) for (const [a, b] of [[-xIn, -X.main], [X.main, xIn]]) {
    for (let x = a + 3; x < b - 3; x += 6) line(x, z - 0.06, x + 3, z + 0.06);
    arrow((a + b) / 2, z + 2.2, Math.PI / 2); arrow((a + b) / 2, z - 2.2, -Math.PI / 2);
  }
  for (const s of [-1, 1]) for (let x = -9.2; x < 9.4; x += 1) { // zebra crossings
    if (Math.abs(x) < 1) continue;
    line(x - 0.25, s * 7 - 1.5, x + 0.25, s * 7 + 1.5);
  }
  mesh(paint.map((g) => g.toNonIndexed()), std({ color: 0xe8e4d6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  // --- Median ---
  for (const [a, b] of [[-zIn + 5, -11], [11, zIn - 5]]) {
    const n = Math.round((b - a) / 2.5), l = (b - a) / n;
    for (let i = 0; i < n; i++) plain.push(box(1.2, 0.42, l, 0, 0.21, a + (i + 0.5) * l, i % 2 ? '#e9e6dd' : '#d99a1c'));
    collision.addRect(-0.6, a, 0.6, b, 0.42);
  }

  // --- Speed breakers ---
  for (const h of HUMPS) for (let i = 0; i < 10; i++) {
    const a = -HUMP_LEN + (i * 2 * HUMP_LEN) / 10, b = a + (2 * HUMP_LEN) / 10;
    const g = new THREE.PlaneGeometry(h.half * 2, b - a).rotateX(-Math.PI / 2).translate(h.x, 0, h.z + (a + b) / 2);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setY(k, 0.025 + hump(p.getZ(k) - h.z));
    g.computeVertexNormals();
    plain.push(tint(g, i % 3 === 1 ? '#e6bf2e' : '#3b3c3e'));
  }

  // --- Buildings ---
  const upper = [], shops = [], roofs = [], tanks = [];
  const walls = ['#e9dcc3', '#f1ece2', '#d9a98a', '#c7d0cf', '#e8c98d', '#b9c7a8', '#cfa7a0', '#dfe3e6'];
  const signs = ['#b3261e', '#0b5d8a', '#e08a00', '#1f6b3a', '#5b2a6e', '#222b33', '#f0ede4'];
  const wallRing = (w, d, h, x, y, z, tu, tv, color, snap) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
    const uv = g.attributes.uv; // faces: +x -x +y -y +z -z, four corners each
    for (let i = 0; i < uv.count; i++) {
      const len = i < 8 ? d : w;
      uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(len / tu)) * snap, uv.getY(i) * Math.round(h / tv) * snap);
    }
    const idx = Array.from(g.index.array); idx.splice(12, 12); g.setIndex(idx); // no top or bottom
    return tint(g, color);
  };
  const building = (x0, z0, x1, z1, face) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const floors = 1 + Math.floor(rand() * 4), h = floors * 3.1, y = KERB + 3.4, color = pick(walls);
    shops.push(wallRing(w, d, 3.4, cx, KERB, cz, 3.4, 3.4, '#ffffff', 0.5));
    upper.push(wallRing(w, d, h, cx, y, cz, 3.4, 3.1, color, 1));
    roofs.push(tint(flat(x0, z0, x1, z1, y + h, 3), '#a9a49a'));
    for (const [bw, bd, bx, bz] of [[w, 0.2, cx, z0 + 0.1], [w, 0.2, cx, z1 - 0.1], [0.2, d, x0 + 0.1, cz], [0.2, d, x1 - 0.1, cz]])
      plain.push(box(bw, 0.9, bd, bx, y + h + 0.45, bz, color));
    tanks.push([x0 + 2 + rand() * (w - 4), y + h, z0 + 2 + rand() * (d - 4)]);
    // Signboard over the shop, and an awning
    const s = pick(signs), sy = KERB + 3.25;
    if (face === 'x-') plain.push(box(0.2, 0.9, d * 0.86, x0 - 0.1, sy, cz, s), box(1, 0.06, d * 0.8, x0 - 0.5, 2.75, cz, '#777d80'));
    if (face === 'x+') plain.push(box(0.2, 0.9, d * 0.86, x1 + 0.1, sy, cz, s), box(1, 0.06, d * 0.8, x1 + 0.5, 2.75, cz, '#777d80'));
    if (face === 'z-') plain.push(box(w * 0.86, 0.9, 0.2, cx, sy, z0 - 0.1, s), box(w * 0.8, 0.06, 1, cx, 2.75, z0 - 0.5, '#777d80'));
    if (face === 'z+') plain.push(box(w * 0.86, 0.9, 0.2, cx, sy, z1 + 0.1, s), box(w * 0.8, 0.06, 1, cx, 2.75, z1 + 0.5, '#777d80'));
    collision.addRect(x0, z0, x1, z1, y + h);
  };
  const row = (a, b, put) => { // fill a street front with plots of varied width
    let p = a;
    while (p < b - 7) {
      let w = 9 + rand() * 7; if (b - (p + w) < 9) w = b - p;
      put(p, p + w); p += w + (rand() < 0.4 ? 1.3 : 0.05);
    }
  };
  const foot = 3; // footpath width
  for (const [x0, z0, x1, z1, kind] of SLABS.slice(0, 4)) {
    if (kind === 'earth') continue;
    row(z0 + foot, z1 - foot, (a, b) => building(x0 + foot, a, x0 + 24, b, 'x-'));
    row(z0 + foot, z1 - foot, (a, b) => building(x1 - 24, a, x1 - foot, b, 'x+'));
  }
  row(-EDGE.x, EDGE.x, (a, b) => building(a, -EDGE.z + 4, b, -zOut - foot, 'z+'));
  row(-EDGE.x, EDGE.x, (a, b) => building(a, zOut + foot, b, EDGE.z - 4, 'z-'));
  row(-zOut, zOut, (a, b) => building(-EDGE.x + 4, a, -xOut - foot, b, 'x+'));
  row(-zOut, zOut, (a, b) => building(xOut + foot, a, EDGE.x - 4, b, 'x-'));
  collision.addRect(-EDGE.x + 3, -EDGE.z + 3, EDGE.x - 3, EDGE.z - 3, 20); // edge of the world

  mesh(upper, std({ map: facade(), vertexColors: true }), { cast: true });
  mesh(shops, std({ map: shopfront(), vertexColors: true, roughness: 0.7 }), { cast: true });
  mesh(roofs, std({ vertexColors: true }), { cast: true });

  // --- Trees, poles, tanks (instanced) ---
  const dummy = new THREE.Object3D();
  const instances = (geo, mat, list, place) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((item, i) => {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
      const color = place(dummy, item, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      if (color?.isColor) m.setColorAt(i, color);
    });
    m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  const trees = [], poles = [];
  const tree = (x, z, s) => { trees.push([x, z, s, rand()]); collision.addCircle(x, z, 0.28 * s); };
  for (let z = -98; z < 100; z += 15) {
    if (Math.abs(z) < 9) continue;
    tree(-X.main - 1, z + rand() * 4, 0.9 + rand() * 0.5);
    tree(X.main + 1, z + rand() * 4, 0.9 + rand() * 0.5);
    if (rand() < 0.6) tree(-xOut - 1, z, 0.7 + rand() * 0.4);
    if (rand() < 0.6) tree(xOut + 1, z, 0.7 + rand() * 0.4);
  }
  for (let i = 0; i < 16; i++) tree(20 + rand() * 48, 14 + rand() * 80, 0.9 + rand() * 0.6);

  const leaf = [[0, 4.9, 0, 1.9], [1.2, 4.4, 0.5, 1.4], [-1.1, 4.5, 0.7, 1.45], [0.2, 4.3, -1.3, 1.4], [-0.4, 5.9, -0.2, 1.3]].map(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, seed = rng(i + 9), seen = new Map();
    for (let k = 0; k < p.count; k++) { // roughen, moving shared corners together
      const id = [p.getX(k), p.getY(k), p.getZ(k)].map((v) => v.toFixed(3)).join();
      if (!seen.has(id)) seen.set(id, 0.85 + seed() * 0.3);
      const f = seen.get(id); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.8, p.getZ(k) * f);
    }
    return g.translate(x, y, z);
  });
  const crown = mergeGeometries(leaf); crown.computeVertexNormals();
  instances(crown, std({ flatShading: true }), trees, (o, [x, z, s, r]) => {
    o.position.set(x, KERB, z); o.scale.setScalar(s); o.rotation.y = r * 6.28;
    return new THREE.Color().setHSL(0.25 + r * 0.06, 0.42, 0.24 + r * 0.08);
  });
  instances(new THREE.CylinderGeometry(0.16, 0.28, 4, 7).translate(0, 2, 0), std({ color: 0x6b5644 }), trees,
    (o, [x, z, s]) => { o.position.set(x, KERB, z); o.scale.setScalar(s); });

  for (const x of [-xIn + 0.8, xIn - 0.8]) for (let z = -100; z <= 100; z += 25) if (Math.abs(z) > 6) { poles.push([x, z]); collision.addCircle(x, z, 0.14); }
  instances(mergeGeometries([
    new THREE.CylinderGeometry(0.1, 0.14, 8, 8).translate(0, 4, 0),
    new THREE.BoxGeometry(1.8, 0.1, 0.1).translate(0, 7.5, 0), new THREE.BoxGeometry(1.4, 0.1, 0.1).translate(0, 6.9, 0),
  ]), std({ color: 0x8c8c88 }), poles, (o, [x, z]) => o.position.set(x, KERB, z));
  instances(new THREE.CylinderGeometry(0.75, 0.8, 1.6, 14).translate(0, 0.8, 0), std({ color: 0x1c1d1f, roughness: 0.6 }), tanks,
    (o, [x, y, z]) => o.position.set(x, y, z));

  const wire = [];
  for (let i = 1; i < poles.length; i++) {
    const [x, z0] = poles[i - 1], [x2, z1] = poles[i];
    if (x !== x2) continue;
    for (const [dx, y] of [[-0.8, 7.7], [0, 7.7], [0.8, 7.7], [-0.6, 7.05], [0.6, 7.05]])
      for (let k = 0; k < 8; k++) {
        const at = (t) => [x + dx, y - 4 * 0.55 * t * (1 - t), z0 + (z1 - z0) * t];
        wire.push(...at(k / 8), ...at((k + 1) / 8));
      }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x15171a })));

  mesh(plain, std({ vertexColors: true }), { cast: true });

  return {
    group, collision,
    spawn: { x: -7.4, z: 80, yaw: Math.PI }, // left lane of the main road, heading north
    heightAt(x, z) {
      for (const [x0, z0, x1, z1] of SLABS) if (x > x0 && x < x1 && z > z0 && z < z1) return KERB;
      for (const h of HUMPS) if (Math.abs(x - h.x) < h.half) { const y = hump(z - h.z); if (y) return y; }
      return 0;
    },
  };
}

function hump(d) { return Math.abs(d) < HUMP_LEN ? HUMP_H * 0.5 * (1 + Math.cos((Math.PI * d) / HUMP_LEN)) : 0; }
