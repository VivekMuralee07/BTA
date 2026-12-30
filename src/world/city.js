import { contactGeometry } from '../contact.js';
import * as THREE from 'three';
import { CollisionWorld } from '../collision.js';
import { scanTree, scanBush } from './trees.js';
import { rng, poleModel, dishModel, barricade, VEHICLES, FAR, PAINTS, SPEC, PROPS, propModel } from './models.js';

// Builds the streets from public/map/indiranagar.json, tile by tile, so that
// whole tiles out of view cost nothing. See tools/build_map.py for the data.
export const KERB = 0.13;
const BOARDS = { kirana: [0, 21], cafe: [1, 18, 4, 9, 24], salon: [28, 14], boutique: [5, 7, 17, 16], office: [26, 30, 14], gadgets: [11, 8], bank: [0] };
const FLOOR = 3.2, BAY = 3.2, ATLAS = 4, ROWS = 5;
const SMALL = new Set(['kerb', 'fence', 'marks', 'trim']);
// What stands out from the wall in each picture of the facade: [left, right, bottom, top, depth, kind], in metres on a 3.2 m bay
const SHADE = (a, b, y, d = 0.52) => [a, b, y, y + 0.1, d, 0], SILL = (a, b, y) => [a, b, y - 0.07, y, 0.12, 0], PIPE = [2.7, 2.8, 0, 3.2, 0.12, 1];
const RELIEF = {
  0: [SHADE(0.65, 2.55, 2.4), SILL(0.75, 2.45, 0.95)], 1: [SHADE(0.3, 2.9, 2.4), SILL(0.4, 2.8, 0.85)], 2: [SHADE(0.2, 2.95, 2.38)], 3: [PIPE], 4: [SHADE(0.25, 1.5, 2.4), SHADE(1.7, 2.95, 2.4), SILL(0.35, 1.4, 0.85), SILL(1.8, 2.85, 0.85)], 5: [SHADE(0.22, 1.92, 2.35), SILL(0.32, 1.82, 0.95), [2.03, 2.62, 1.1, 1.52, 0.34, 2]],
  7: [SILL(0.2, 3, 0.62), [-0.08, 0.16, 0, 3.2, 0.12, 3], [3.04, 3.28, 0, 3.2, 0.12, 3]], 9: [[0.1, 3.1, 2.52, 2.68, 0.22, 1]], 11: [[0.2, 3, 2.45, 2.55, 0.16, 1]], 12: [SHADE(0.15, 3.05, 2.58)], 13: [SHADE(0.5, 2.7, 2.4), SILL(0.6, 2.6, 0.98)], 15: [PIPE, [0.55, 0.97, 1.21, 1.75, 0.13, 2], [1.05, 1.47, 1.21, 1.75, 0.13, 2]],
};
const HUMP_LEN = 1.4, HUMP_H = 0.1;
const WALLS = ['#e8dcc4', '#efe9dc', '#d8a583', '#c9cfca', '#e3c58c', '#b5bfa2', '#cda093', '#dcdfe0', '#f0dfae', '#c4a98c', '#e6e2da', '#a9b8bf'];
const FENCE_WALLS = ['#d9cfba', '#c7b299', '#b9b5aa', '#d0a98a', '#e2ddd0', '#a9ad9a', '#c0a58e', '#cfcabc'];

class Builder { // collects triangles for one material
  constructor(colour) { this.p = []; this.n = []; this.u = []; this.c = colour ? [] : null; this.i = []; }
  // Corners anticlockwise as seen from the front: bottom left, bottom right, top right, top left
  quad(a, b, c, d, n, uv, col) {
    const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) this.n.push(...n);
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    if (this.c) for (let q = 0; q < 4; q++) this.c.push(col.r, col.g, col.b); if (this.l) this.l.push(this.lamp, this.lamp, this.lamp, this.lamp);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  flat(rings, y, size, col) { // filled area with holes, facing up
    const v = rings.map((r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i] / 100, r[i + 1] / 100)); return o; });
    const faces = THREE.ShapeUtils.triangulateShape(v[0], v.slice(1)), all = v.flat(), k = this.p.length / 3;
    for (const q of all) { this.p.push(q.x, y, q.y); this.n.push(0, 1, 0); this.u.push(q.x / size, -q.y / size); if (this.c) this.c.push(col.r, col.g, col.b); }
    for (const [a, b, c] of faces) { const A = all[a], B = all[b], C = all[c]; const s = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x); s > 0 ? this.i.push(k + a, k + c, k + b) : this.i.push(k + a, k + b, k + c); }
  }
  // Low wall that follows a line: both sides and the top
  ribbon(l, half, y0, y1, uLen, col, top = true, closed = false) {
    const pts = []; for (let i = 0; i < l.length; i += 2) pts.push([l[i] / 100, l[i + 1] / 100]); if (closed) pts.push(pts[0]);
    const off = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L * half, -(b[0] - a[0]) / L * half]; });
    let u = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], [ox, oz] = off[i], [qx, qz] = off[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
      const u1 = u + L / uLen, nx = (bz - az) / L, nz = -(bx - ax) / L, v = (y1 - y0) / uLen;
      this.quad([bx + qx, y0, bz + qz], [ax + ox, y0, az + oz], [ax + ox, y1, az + oz], [bx + qx, y1, bz + qz], [nx, 0, nz], [u1, 0, u, v], col);
      this.quad([ax - ox, y0, az - oz], [bx - qx, y0, bz - qz], [bx - qx, y1, bz - qz], [ax - ox, y1, az - oz], [-nx, 0, -nz], [u, 0, u1, v], col);
      if (top) this.quad([bx + qx, y1, bz + qz], [ax + ox, y1, az + oz], [ax - ox, y1, az - oz], [bx - qx, y1, bz - qz], [0, 1, 0], [u1, 0, u, 0.1], col);
      u = u1;
    }
  }
  box(x0, y0, z0, x1, y1, z1, col) {
    const f = [0, 0, 1, 1];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], f, col); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], f, col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], f, col); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], f, col);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], f, col);
  }
  mesh(mat, cast) {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry(); g.setIndex(this.i);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.l) g.setAttribute('lit', new THREE.Uint8BufferAttribute(this.l, 1, true));
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}

export async function createCity(data, mats, onProgress) {
  const group = new THREE.Group(), collision = new CollisionWorld(), tiles = new Map(), T = data.tileSize;
  const palette = WALLS.map((c) => new THREE.Color(c)), fencePalette = FENCE_WALLS.map((c) => new THREE.Color(c));
  const grey = new THREE.Color('#b0aaa0'), dark = new THREE.Color('#1d1e20'), slab = new THREE.Color('#cfc8ba'), signBack = new THREE.Color('#3a3d40'), stone = new THREE.Color('#5d534c'), casing = new THREE.Color('#d9d8d2');
  const trees = [scanTree('jac', 3), scanTree('isl', 11), scanTree('jac', 29, true)], bushes = [scanBush(5), scanBush(8, 'jac')], parked = [], pole = poleModel(), fence = barricade();
  const vehicles = Object.fromEntries(Object.entries(VEHICLES).map(([k, make]) => [k, make()]));
  const patchOf = (side) => { const g = new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (u.getX(i) + side) / 2); return g; }, litter = [patchOf(0), patchOf(1)];
  const props = Object.fromEntries(Object.keys(PROPS).map((k) => [k, propModel(k)])), scars = [0, 1, 2].map((k) => { const g = new THREE.PlaneGeometry(k === 2 ? 1 : 2.2, k === 2 ? 1 : 2.8).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (u.getX(i) + k) / 3); return g; });
  const dish = dishModel(), clay = new THREE.Color('#a4552f'), CLOTH = [['#b8322a', '#ece4d4'], ['#1f6b4a', '#ece4d4'], ['#24508f', '#e8e6df'], ['#c98a1c', '#efe6cf'], ['#7a2b4a', '#d9b9a0'], ['#3b4044', '#8d9296']].map((p) => p.map((c) => new THREE.Color(c))), WASH = ['#d8d3c6', '#b23a3a', '#2f5f9a', '#d9a53a', '#4d8a62', '#8d5a9a', '#e9e4da', '#c8683c', '#31405a'].map((c) => new THREE.Color(c)), pickCloth = (r) => WASH[Math.floor(r() * WASH.length)];
  const o = new THREE.Object3D(), tint = new THREE.Color();
  const names = nameBoards(data);

  const shade = contactGeometry(), vehiclesFar = Object.fromEntries(Object.entries(FAR).map(([k, make]) => [k, make()]));
  const instanced = (geo, mat, list, place, cast = true) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); const c = place(it, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (c?.isColor) m.setColorAt(i, c); });
    m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; return m;
  };

  const building = (b, B) => {
    const late = rng(b.s ^ 5151), glow = (id) => (late() < ({ 8: 0.95, 10: 1, 14: 1, 16: 1, 17: 1, 6: 0.38, 19: 0.5 }[id] ?? 0.42) ? 80 + Math.floor(late() ** 1.6 * 175) : 0);
    const r = rng(b.s), n = b.p.length / 2, col = palette[Math.floor(r() * palette.length)], shop = b.k > 0, floors = b.f;
    const y0 = 0, h = floors * FLOOR + KERB, boutique = b.k === 2 && r() < 0.2, arched = r() < 0.4, office = !boutique && b.k === 2 && r() < 0.35, upper = boutique ? 19 : office ? 6 : b.k === 2 && r() < 0.5 ? 7 : -1, trim = Math.floor(r() * 6), balcony = !office && !boutique && r() < 0.55;
    const P = (i) => [b.p[(i % n) * 2] / 100, b.p[(i % n) * 2 + 1] / 100];
    const rooms = (b.r || []).map(([edge, s, k]) => { const [name, W, D, F, dx, hw] = data.rooms[k]; return { edge, s: s / 100, name, k, W: W / 100, D: D / 100, tall: name === 'bank' ? 2 : 1, home: k < 4, dx: dx / 100, hw: hw / 100 }; }).sort((u, v) => u.s - v.s), banked = rooms.some((m) => m.name === 'bank');
    for (let i = 0; i < n; i++) {
      const a = P(i), c = P(i + 1), L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) continue;
      const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L, face = b.e[i], bays = Math.max(1, Math.round(L / BAY)), narrow = L / bays < 1.9;
      // Seen from outside, the wall runs from c (left) to a (right)
      const at = (t) => [c[0] + (a[0] - c[0]) * t, c[1] + (a[1] - c[1]) * t];
      // Rooms behind this wall: a doorway for each, which opens once the room is there
      const mine = rooms.filter((m) => m.edge === i); let from = 0;
      for (const m of mine) { const d0 = (m.s + m.dx - m.hw) / L, d1 = (m.s + m.dx + m.hw) / L; collision.addSegment(...at(from), ...at(d0), h); m.shut = collision.addSegment(...at(d0), ...at(d1), h); from = d1; } collision.addSegment(...at(from), ...a, h);
      const piece = (to, m0, m1, ya, yb, id, u0 = 0, u1 = 1, v0 = 0, v1 = 1, paint = col) => { const p = at(m0 / L), q = at(m1 / L), U = id % ATLAS, V = ROWS - 1 - Math.floor(id / ATLAS), e = 0.004; to.lamp = glow(id); to.quad([p[0], ya, p[1]], [q[0], ya, q[1]], [q[0], yb, q[1]], [p[0], yb, p[1]], [nx, 0, nz], [(U + u0) / ATLAS + e, (V + v0) / ROWS + e, (U + u1) / ATLAS - e, (V + v1) / ROWS - e], paint); };
      // Real sunshades, sills, pipes and cooling units over the pictures of them, so that they catch the sun and throw shadows
      const box = (t0, t1, ya, yb, d, paint, top = true, face = null) => { const p = at(t0), q = at(t1), A = [p[0] + nx * 0.004, p[1] + nz * 0.004], D = [q[0] + nx * 0.004, q[1] + nz * 0.004], E = [p[0] + nx * d, p[1] + nz * d], F = [q[0] + nx * d, q[1] + nz * d], tx = (q[0] - p[0]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1), tz = (q[1] - p[1]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1), T = B.trim, U = [0, 0, 1, 1];
        if (face) B.facade.lamp = 0; if (face) B.facade.quad([E[0], ya, E[1]], [F[0], ya, F[1]], [F[0], yb, F[1]], [E[0], yb, E[1]], [nx, 0, nz], face, paint); else T.quad([E[0], ya, E[1]], [F[0], ya, F[1]], [F[0], yb, F[1]], [E[0], yb, E[1]], [nx, 0, nz], U, paint);
        T.quad([A[0], ya, A[1]], [E[0], ya, E[1]], [E[0], yb, E[1]], [A[0], yb, A[1]], [-tx, 0, -tz], U, paint); T.quad([F[0], ya, F[1]], [D[0], ya, D[1]], [D[0], yb, D[1]], [F[0], yb, F[1]], [tx, 0, tz], U, paint);
        if (top) { T.quad([E[0], yb, E[1]], [F[0], yb, F[1]], [D[0], yb, D[1]], [A[0], yb, A[1]], [0, 1, 0], U, paint); T.quad([A[0], ya, A[1]], [D[0], ya, D[1]], [F[0], ya, F[1]], [E[0], ya, E[1]], [0, -1, 0], U, paint); } };
      const made0 = (m) => mine.some((q) => Math.abs(m - q.s) < q.W / 2 + 0.3 || Math.abs(m - q.s - q.dx) < q.hw + 0.5), AC = [(1 + 2.03 / 3.2) / ATLAS, (3 + 1.1 / 3.2) / ROWS, (1 + 2.62 / 3.2) / ATLAS, (3 + 1.52 / 3.2) / ROWS];
      const relief = (id, m0, m1, ya, yb, full = 3.2) => { const kx = (m1 - m0) / full, ky = (yb - ya) / 3.2; for (const [a, b, y0, y1, d, kind] of RELIEF[id] || []) { if (b > full + 0.1) continue; const U = id % ATLAS, V = ROWS - 1 - Math.floor(id / ATLAS); box((m0 + a * kx) / L, (m0 + b * kx) / L, ya + y0 * ky, ya + y1 * ky, d, kind === 3 ? stone : kind ? casing : col, y1 - y0 < 3, kind === 2 ? [(U + a / 3.2) / ATLAS, (V + y0 / 3.2) / ROWS, (U + b / 3.2) / ATLAS, (V + y1 / 3.2) / ROWS] : null); } };
      const bare = (m0, m1, ya, yb, pick) => { if (m1 - m0 < 0.02) return; const k = Math.max(1, Math.round((m1 - m0) / BAY)); for (let j = 0; j < k; j++) { const w = (m1 - m0) / k; if (w < 2.2) piece(B.facade, m0 + w * j, m0 + w * (j + 1), ya, yb, 3, 0.3, 0.5); else { const id = pick(j); piece(B.facade, m0 + w * j, m0 + w * (j + 1), ya, yb, id); relief(id, m0 + w * j, m0 + w * (j + 1), ya, yb); } } };
      const fronted = (f, ya, yb) => { // the storeys that have a room behind them are put together piece by piece
        const q = rng(b.s + f * 7 + i * 31); let x = 0;
        for (const m of mine) {
          if (m.home) { // the picture of a house door has the door cut out; a real one hangs there
            const d = m.s + m.dx, x0 = d - 0.9, wide = Math.min(3.2, L - x0), bw = wide < 3 ? Math.min(wide, 1.72) : 3.2, cut = bw / 3.2, top = 2.6, k = (y) => (y - ya) / (yb - ya);
            bare(x, x0, ya, yb, (j) => (j || q() < 0.7 ? 13 : 15)); relief(12, x0, x0 + bw, ya, yb, bw); if (bw < 3) box((x0 + 0.1) / L, (x0 + bw) / L, 2.6, 2.7, 0.55, col); piece(B.facade, x0, d - m.hw, ya, yb, 12, 0, 0.105); piece(B.facade, d + m.hw, x0 + bw, ya, yb, 12, 0.46, cut); piece(B.facade, d - m.hw, d + m.hw, top, yb, 12, 0.105, 0.46, k(top), 1); piece(B.facade, d - m.hw, d + m.hw, ya, 0.17, 12, 0.105, 0.46, 0, k(0.17)); x = x0 + bw;
            const g = at((d - m.hw) / L); leaves.push({ kind: 'door', x: g[0], z: g[1], y: 0.17, yaw: Math.atan2(nx, nz), w: m.hw * 2, h: top - 0.17, shut: m.shut, m });
          } else { // a picture of a shop stands in until the player comes near
            const m0 = m.s - m.W / 2, m1 = m.s + m.W / 2, n2 = Math.max(1, Math.round(m.W / BAY)), first = covers.p.length / 3; bare(x, m0, ya, yb, (j) => (j ? 13 : 15)); const look = { kirana: [10, 10], salon: [8, 6], cafe: [14, 14], boutique: [16, 17], office: [6, 6], gadgets: [8, 8], bank: [6, 6] }[m.name];
            for (let j = 0; j < n2; j++) piece(covers, m0 + m.W * j / n2, m0 + m.W * (j + 1) / n2, ya, yb, m.name === 'bank' ? (j === 2 || j === 1 ? 6 : 18) : look[j % 2]); (m.cover ??= []).push([first, covers.p.length / 3]); x = m1;
          }
          if (f === 0) sites.push({ ...m, m, at: at(m.s / L), out: [nx, nz], colour: col, seed: b.s });
        }
        bare(x, L, ya, yb, (j) => (b.k ? (j ? 13 : 15) : q() < 0.7 ? 13 : 15));
      };
      for (let f = 0; f <= floors; f++) {
        const ya = f === 0 ? y0 : f * FLOOR + KERB, yb = f === floors ? h + 0.95 : (f + 1) * FLOOR + KERB;
        const made = mine.length && f < mine[0].tall; if (made) fronted(f, ya, yb);
        for (let k = 0; k < bays; k++) {
          let id = 3, x = r();
          if (f === floors || face === 2 || narrow) id = boutique ? 18 : 3;
          else if (boutique) id = face !== 1 ? (x < 0.75 ? 18 : 19) : f === 0 ? (arched ? 16 : 17) : f === 1 && arched ? 16 : 19;
          else if (f === 0) id = shop && face === 1 ? [8, 9, 9, 14, 6, 7, 10, 11][Math.floor(x * 8)] : face === 1 ? [12, 13, 11, 13, 15][Math.floor(x * 5)] : x < 0.55 ? 13 : x < 0.72 ? 15 : 3;
          else if (upper >= 0 && face === 1) id = upper;
          else if (face === 1) id = x < 0.62 ? [0, 1, 4, 2, 1, 0][trim] : [0, 1, 5, 4, 2, 5][Math.floor(r() * 6)];
          else id = x < 0.4 ? 3 : x < 0.75 ? 0 : x < 0.88 ? 4 : 5;
          if (made) continue;
          const p = at(k / bays), q = at((k + 1) / bays), U = id % ATLAS, V = ROWS - 1 - Math.floor(id / ATLAS), e = 0.004;
          const plain = f === floors || face === 2 || narrow || (id === 3 && k % 3 !== 1), u0 = plain ? 0.3 : 0, u1 = plain ? 0.5 : 1, v0 = f === floors ? 0.5 : 0, v1 = f === floors ? 0.75 : 1;
          B.facade.lamp = plain ? 0 : glow(id); B.facade.quad([p[0], ya, p[1]], [q[0], ya, q[1]], [q[0], yb, q[1]], [p[0], yb, p[1]], [nx, 0, nz],
            [(U + u0) / ATLAS + e, (V + v0) / ROWS + e, (U + u1) / ATLAS - e, (V + v1) / ROWS - e], col);
          if (!plain) relief(id, L * k / bays, L * (k + 1) / bays, ya, yb);
        }
      }
      if (face !== 2 && L > 1.5) box(0, 1, h + 0.9, h + 1.0, 0.1, grey); // the rim of the roof
      if (face === 1 && L > 3 && !boutique) { const deco = rng(b.s + i * 97); // bands between the storeys and pillars that stand out
        for (let f = 1; f <= floors; f++) box(0, 1, f * FLOOR + KERB - 0.1, f * FLOOR + KERB + 0.05, 0.08, f === floors ? grey : col); if (deco() < 0.6 && !office) for (let k = 0; k <= bays; k++) { const w = 0.17, m = Math.min(L - w, Math.max(w, L * k / bays)); if (made0(m)) continue; box((m - w) / L, (m + w) / L, 0, deco() < 0.5 && b.k ? FLOOR + KERB - 0.1 : h, 0.1, b.k ? stone : col, false); }
        for (let f = 1; f < floors; f++) for (let k = 0; k < bays; k++) if (deco() < (b.k ? 0.3 : 0.12) && !(balcony && !b.k)) { const m = L * (k + 0.5) / bays + (deco() - 0.5) * 0.7, y = f * FLOOR + KERB + 0.16; box((m - 0.42) / L, (m + 0.42) / L, y, y + 0.56, 0.36, casing, true, AC); box((m - 0.36) / L, (m + 0.36) / L, y - 0.07, y, 0.34, dark, true); box((m + 0.36) / L, (m + 0.4) / L, y - 0.9, y, 0.05, casing, false); } }
      if (face !== 1 || L < 3) continue;
      // Signboards, one per shop, standing proud of the wall
      const strip = (t0, t1, ya, yb, out, cell, back = signBack) => { // a shallow box on the wall; cell is a sign picture
        const p = at(t0), q = at(t1), w = (v, d) => [v[0] + nx * d, v[1] + nz * d], A = w(p, 0), D = w(q, 0), E = w(p, out), F = w(q, out);
        const full = [0, 0, 1, 1], tx = (q[0] - p[0]), tz = (q[1] - p[1]), tl = Math.hypot(tx, tz) || 1;
        if (cell >= 0) { const cu = (cell % 4) / 4, cv = 1 - (Math.floor(cell / 4) + 1) / 16; B.signs.quad([E[0], ya, E[1]], [F[0], ya, F[1]], [F[0], yb, F[1]], [E[0], yb, E[1]], [nx, 0, nz], [cu + 0.002, cv + 0.001, cu + 0.248, cv + 0.0615], back); }
        else B.wall.quad([E[0], ya, E[1]], [F[0], ya, F[1]], [F[0], yb, F[1]], [E[0], yb, E[1]], [nx, 0, nz], full, back);
        B.wall.quad([E[0], yb, E[1]], [F[0], yb, F[1]], [D[0], yb, D[1]], [A[0], yb, A[1]], [0, 1, 0], full, back);
        B.wall.quad([A[0], ya, A[1]], [D[0], ya, D[1]], [F[0], ya, F[1]], [E[0], ya, E[1]], [0, -1, 0], full, back);
        B.wall.quad([A[0], ya, A[1]], [E[0], ya, E[1]], [E[0], yb, E[1]], [A[0], yb, A[1]], [-tx / tl, 0, -tz / tl], full, back);
        B.wall.quad([F[0], ya, F[1]], [D[0], ya, D[1]], [D[0], yb, D[1]], [F[0], yb, F[1]], [tx / tl, 0, tz / tl], full, back);
      };
      if (shop && !(banked && mine.length)) {
        const count = Math.max(1, Math.round(L / 5.2));
        for (let k = 0; k < count; k++) {
          const w = L / count, sw = Math.min(w - 0.3, 4.6), t = (k + 0.5) / count, d = sw / 2 / L, sh = Math.min(1.05, sw / 4);
          let name = Math.floor(r() * 64); const m = mine.find((o) => !o.home && !o.named && Math.abs(t * L - o.s) < o.W / 2 + 0.6); if (m) { m.named = true; const set = BOARDS[m.name]; name = set[name % set.length] + (name > 31 ? 32 : 0); } // the name fits what is inside
          strip(t - d, t + d, 2.72, 2.72 + sh, 0.18, name);
          if (r() < 0.55) { // a cloth awning in stripes, on two thin arms
            const [ca, cb] = CLOTH[Math.floor(r() * CLOTH.length)], y1 = 2.68, y0 = 2.24, out = 1.25, N = Math.max(4, Math.round(sw / 0.42)), T = B.trim, sl = norm(nx * (y1 - y0), out, nz * (y1 - y0));
            for (let j = 0; j < N; j++) { const c = j % 2 ? ca : cb, p = at(t - d + 2 * d * j / N), q = at(t - d + 2 * d * (j + 1) / N), P0 = [p[0] + nx * out, y0, p[1] + nz * out], P1 = [q[0] + nx * out, y0, q[1] + nz * out], Q0 = [p[0] + nx * 0.02, y1, p[1] + nz * 0.02], Q1 = [q[0] + nx * 0.02, y1, q[1] + nz * 0.02], lo = (v) => [v[0], y0 - 0.2, v[2]];
              T.quad(P0, P1, Q1, Q0, sl, [0, 0, 1, 1], c); T.quad(Q0, Q1, P1, P0, [-sl[0], -sl[1], -sl[2]], [0, 0, 1, 1], c); T.quad(lo(P0), lo(P1), P1, P0, [nx, 0, nz], [0, 0, 1, 1], c); T.quad(lo(P1), lo(P0), P0, P1, [-nx, 0, -nz], [0, 0, 1, 1], c); }
          }
          if (r() < 0.45) { // a sign that sticks out over the footpath, read from both sides
            const p = at(t + d * 0.96), cell = name, y = floors > 1 ? 3.95 : 3.75, w = 1.7, hh = 0.42, e0 = [p[0] + nx * 0.12, p[1] + nz * 0.12], e1 = [p[0] + nx * (0.12 + w), p[1] + nz * (0.12 + w)], tx = (a[0] - c[0]) / L, tz = (a[1] - c[1]) / L, cu = (cell % 4) / 4, cv = 1 - (Math.floor(cell / 4) + 1) / 16, uv = [cu + 0.002, cv + 0.001, cu + 0.248, cv + 0.0615], g = 0.05;
            const f = (v, s) => [v[0] + tx * g * s, v[1] + tz * g * s], face4 = (A, D, s) => B.signs.quad([A[0], y, A[1]], [D[0], y, D[1]], [D[0], y + hh, D[1]], [A[0], y + hh, A[1]], [tx * s, 0, tz * s], uv); face4(f(e1, 1), f(e0, 1), 1); face4(f(e0, -1), f(e1, -1), -1);
            B.trim.quad([f(e1, -1)[0], y, f(e1, -1)[1]], [f(e1, 1)[0], y, f(e1, 1)[1]], [f(e1, 1)[0], y + hh, f(e1, 1)[1]], [f(e1, -1)[0], y + hh, f(e1, -1)[1]], [nx, 0, nz], [0, 0, 1, 1], dark); box(t + d * 0.96 - 0.02 / L, t + d * 0.96 + 0.02 / L, y + hh, y + hh + 0.05, 0.12 + w, dark);
          }
          if (floors > 1 && r() < 0.3) strip(t - d * 0.8, t + d * 0.8, FLOOR * 1 + 2.62, FLOOR + 2.62 + sh * 0.8, 0.12, Math.floor(r() * 64));
        }
      }
      if (balcony && L > 4 && !(banked && mine.length)) for (let f = 1; f < floors; f++) {
        const y = f * FLOOR + KERB, d = 0.95, t0 = 0.06, t1 = b.k ? 0.94 : 0.55 + r() * 0.35, p = at(t0), q = at(t1);
        strip(t0, t1, y - 0.14, y, d, -1, slab);
        const E = [p[0] + nx * d, p[1] + nz * d], F = [q[0] + nx * d, q[1] + nz * d], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        B.fence.quad([E[0], y, E[1]], [F[0], y, F[1]], [F[0], y + 0.95, F[1]], [E[0], y + 0.95, E[1]], [nx, 0, nz], [0, 0, len, 1]);
        // Life on the balcony: washing on a line, pots along the edge
        const own = rng(b.s + f * 13 + i), M = (u, v) => [p[0] + (q[0] - p[0]) * u + nx * v, p[1] + (q[1] - p[1]) * u + nz * v]; if (own() < 0.4) { let u = 0.12 + own() * 0.3; const line = y + 2.02; box(t0 + (t1 - t0) * 0.02, t0 + (t1 - t0) * 0.98, line, line + 0.012, 0.6, dark, false); while (u < 0.86) { const w = (0.35 + own() * 0.75) / len, tall = 0.5 + own() * 0.7, c = pickCloth(own), g0 = M(u, 0.62), g1 = M(u + w, 0.62); B.trim.quad([g0[0], line - tall, g0[1]], [g1[0], line - tall, g1[1]], [g1[0], line, g1[1]], [g0[0], line, g0[1]], [nx, 0, nz], [0, 0, 1, 1], c); B.trim.quad([g1[0], line - tall, g1[1]], [g0[0], line - tall, g0[1]], [g0[0], line, g0[1]], [g1[0], line, g1[1]], [-nx, 0, -nz], [0, 0, 1, 1], c); u += w + 0.06 / len + own() * 0.12; } }
        if (own() < 0.5) for (let u = 0.08; u < 0.95; u += (0.5 + own() * 1.1) / len) { const g = M(u, d - 0.16), c = own() < 0.7 ? clay : casing; B.trim.box(g[0] - 0.11, y, g[1] - 0.11, g[0] + 0.11, y + 0.22, g[1] + 0.11, c); B.bushes.push([g[0] * 100, g[1] * 100, 0.2 + own() * 0.13, y + 0.18]); }
        for (const [s, e] of [[p, E], [F, q]]) B.fence.quad([s[0], y, s[1]], [e[0], y, e[1]], [e[0], y + 0.95, e[1]], [s[0], y + 0.95, s[1]], [nz, 0, -nx], [0, 0, 1, 1]);
      }
    }
    B.wall.flat([b.p], h, 4, grey);
    // Rooftop: stair room and the usual black water tank
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += P(i)[0] / n; cz += P(i)[1] / n; }
    if (inside(b.p, cx, cz)) { const s = 1.3 + r(); if (r() < 0.6) B.wall.box(cx - s, h, cz - s, cx + s, h + 2.5, cz + s, col); B.tanks.push([cx + (r() - 0.5) * 2, r() < 0.5 ? h + 2.5 : h, cz + (r() - 0.5) * 2, 0.8 + r() * 0.5]); }
    // On the roof edge: dishes, and now and then a big board over the street
    const top = rng(b.s ^ 777); for (let i = 0; i < n; i++) if (b.e[i] === 1) { const a = P(i), c = P(i + 1), L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 4) continue; const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L, on = (u, v) => [c[0] + (a[0] - c[0]) * u - nx * v, c[1] + (a[1] - c[1]) * u - nz * v];
      for (let k = 0; k < L / 6; k++) if (top() < 0.45) B.dishes.push([...on(0.1 + top() * 0.8, 0.5), h + 0.95, 0.85 + top() * 0.3]);
      if (b.k && floors > 1 && L > 7 && top() < 0.22) { const w = Math.min(L * 0.8, 9.6), hh = w / 4, y = h + 1.5, cell = Math.floor(top() * 64), u0 = 0.5 - w / 2 / L, u1 = 0.5 + w / 2 / L, p = on(u0, 0.35), q = on(u1, 0.35), cu = (cell % 4) / 4, cv = 1 - (Math.floor(cell / 4) + 1) / 16; B.signs.quad([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + hh, q[1]], [p[0], y + hh, p[1]], [nx, 0, nz], [cu + 0.002, cv + 0.001, cu + 0.248, cv + 0.0615]); const p2 = on(u0, 0.42), q2 = on(u1, 0.42); B.wall.quad([q2[0], y, q2[1]], [p2[0], y, p2[1]], [p2[0], y + hh, p2[1]], [q2[0], y + hh, q2[1]], [-nx, 0, -nz], [0, 0, 1, 1], signBack); for (let k = 0; k < 4; k++) { const g = on(u0 + (u1 - u0) * (k + 0.5) / 4, 0.6); B.wall.box(g[0] - 0.05, h, g[1] - 0.05, g[0] + 0.05, y + hh * 0.8, g[1] + 0.05, signBack); } } }
  };

  const covers = lit(), sites = [], leaves = []; // shop pictures, rooms, and everything that swings
  const layers = []; // per tile: the big shapes, and small things hidden at a distance
  let done = 0, slice = performance.now();
  const wires = new Map();
  for (const t of data.tiles) {
    const B = { asphalt: new Builder(), foot: new Builder(), plot: new Builder(), green: new Builder(), kerb: new Builder(), median: new Builder(), marks: new Builder(), facade: lit(), wall: new Builder(true), trim: new Builder(true), fence: new Builder(), signs: new Builder(), boards: new Builder(), tanks: [], dishes: [], bushes: [] };
    const cell = new THREE.Group(), detail = new THREE.Group(); group.add(cell, detail); tiles.set(key(t.i, t.j), t); const swaps = []; layers.push({ t, cell, detail, swaps });
    for (const r of t.asphalt) B.asphalt.flat(r, 0, 3.4);
    for (const r of t.foot) B.foot.flat(r, KERB, 2.4);
    for (const r of t.plot) B.plot.flat(r, KERB - 0.01, 3);
    for (const r of t.green) B.green.flat(r, KERB - 0.01, 4);
    for (const l of t.kerb) B.kerb.ribbon(l, 0.1, -0.02, KERB + 0.03, 2);
    for (const r of t.median) {
      B.plot.flat(r, 0.3, 3);
      const q = r[0], rr = rng(q[0] + q[1]); let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
      for (let i = 0; i < q.length; i += 2) { bx0 = Math.min(bx0, q[i]); bx1 = Math.max(bx1, q[i]); bz0 = Math.min(bz0, q[i + 1]); bz1 = Math.max(bz1, q[i + 1]); }
      for (let k = (bx1 - bx0 + bz1 - bz0) / 60; k > 0; k--) { const x = bx0 + rr() * (bx1 - bx0), z = bz0 + rr() * (bz1 - bz0); if (inside(q, x / 100, z / 100)) B.bushes.push([x, z, 0.75 + rr() * 0.5, 0.25]); }
      for (const q of r) { B.median.ribbon(q, 0.1, -0.02, 0.36, 2, undefined, true, true); collision.addPolygon(pairs(q), 0.36); }
    }
    for (const b of t.build) building(b, B);
    for (const [c, ...l] of t.wall) { B.wall.ribbon(l, 0.09, 0, 1.55, 2, fencePalette[c]); B.wall.ribbon(l, 0.14, 1.55, 1.63, 2, slab); addLine(collision, l, 1.6); }
    for (const l of t.wall) { const q = rng(l[1] + l[2]); for (let i = 1; i + 3 < l.length; i += 2) { const L = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]); for (let d = 80; d < L - 60; d += 130 + q() * 260) if (q() < 0.6) B.bushes.push([l[i] + (l[i + 2] - l[i]) * d / L, l[i + 1] + (l[i + 3] - l[i + 1]) * d / L, 0.85 + q() * 0.6, q() < 0.7 ? 1.05 : KERB]); } }
    for (const l of t.door) { // house gates between two pillars
      const e = l.length, ax = l[0] / 100, az = l[1] / 100, bx = l[e - 2] / 100, bz = l[e - 1] / 100, w = Math.hypot(bx - ax, bz - az) / 2, yaw = Math.atan2(-(bz - az), bx - ax), shut = collision.addSegment(ax, az, bx, bz, 1.7); // two leaves, one from each pillar
      leaves.push({ kind: 'gate', x: ax, z: az, y: KERB, yaw, w, h: 1.7, shut, side: 1 }, { kind: 'gate', x: bx, z: bz, y: KERB, yaw: yaw + Math.PI, w, h: 1.7, shut, side: -1 });
      for (const [x, z] of [[l[0], l[1]], [l[e - 2], l[e - 1]]]) { const X = x / 100, Z = z / 100; B.wall.box(X - 0.17, 0, Z - 0.17, X + 0.17, 1.95, Z + 0.17, slab); B.wall.box(X - 0.22, 1.95, Z - 0.22, X + 0.22, 2.03, Z + 0.22, slab); }
    }
    for (const l of t.fence) { B.fence.ribbon(l, 0.01, KERB, 1.35, 1.2, undefined, false); addLine(collision, l, 1.3); }

    // Markings
    const line = (x0, z0, x1, z1, half) => { const L = Math.hypot(x1 - x0, z1 - z0), ox = (z1 - z0) / L * half, oz = -(x1 - x0) / L * half; B.marks.quad([x1 + ox, 0.02, z1 + oz], [x0 + ox, 0.02, z0 + oz], [x0 - ox, 0.02, z0 - oz], [x1 - ox, 0.02, z1 - oz], [0, 1, 0], [x0, z0, x0 + L, z0 + half * 2]); };
    const along = (l, on, off, half) => { let carry = 0; for (let i = 0; i + 3 < l.length; i += 2) { const x0 = l[i] / 100, z0 = l[i + 1] / 100, dx = l[i + 2] / 100 - x0, dz = l[i + 3] / 100 - z0, L = Math.hypot(dx, dz); if (L < 0.05) continue; let d = -carry; while (d < L) { const a = Math.max(0, d), b = Math.min(L, d + on); if (b > a + 0.05) line(x0 + dx * a / L, z0 + dz * a / L, x0 + dx * b / L, z0 + dz * b / L, half); d += on + off; } carry = (((L + carry) % (on + off)) + on + off) % (on + off); } };
    for (const l of t.dash) along(l, 2, 3, 0.06);
    for (const l of t.solid) along(l, 1e6, 1, 0.05);
    for (const [x, z, yaw, w] of t.zebra) { const s = Math.sin(yaw), c = Math.cos(yaw), W = w / 100; for (let d = -W / 2 + 0.5; d < W / 2 - 0.2; d += 1) { const X = x / 100 + c * d, Z = z / 100 - s * d; line(X - s * 1.5, Z - c * 1.5, X + s * 1.5, Z + c * 1.5, 0.25); } }
    for (const [x, z, yaw, w] of t.hump) { // speed breakers
      const s = Math.sin(yaw), c = Math.cos(yaw), W = w / 200 - 0.1, at = (d, k) => [x / 100 + s * d + c * k, 0.012 + hump(d), z / 100 + c * d - s * k];
      for (let i = 0; i < 8; i++) { const d0 = -HUMP_LEN + i * HUMP_LEN / 4, d1 = d0 + HUMP_LEN / 4, sl = (hump(d1) - hump(d0)) / (d1 - d0); B.median.quad(at(d0, -W), at(d0, W), at(d1, W), at(d1, -W), norm(-sl * s, 1, -sl * c), [0, 0, W, 0.2]); }
    }
    for (const [x, z, yaw, name] of t.board) names.board(B, x / 100, z / 100, yaw, name);

    for (const [k, cast] of [['asphalt'], ['foot'], ['plot'], ['green'], ['kerb'], ['median', true], ['marks'], ['facade', true], ['wall', true], ['trim', true], ['fence', true], ['signs', true]]) { const m = B[k].mesh(mats[k === 'trim' ? 'wall' : k], !!cast); if (m) (SMALL.has(k) ? detail : cell).add(m); }
    const nb = B.boards.mesh(names.material, true); if (nb) detail.add(nb);

    const add = (m) => m && detail.add(m), at = (x, z, y = KERB) => o.position.set(x / 100, y, z / 100);
    for (const pink of [0, 1]) for (let k = 0; k < 3; k++) {
      const list = t.tree.filter((q, i) => q[3] === pink && (pink ? k === (i % 2) * 2 : i % 3 === k)), put = ([x, z, s]) => { at(x, z); o.scale.setScalar(s); o.rotation.y = (x * 7 + z) % 6.28; const g = 0.92 + (Math.abs(x + z * 3) % 40) / 110; return pink ? tint.setRGB(1, g * 0.95, 1) : tint.setRGB(g * (0.92 + (Math.abs(x) % 30) / 90), g, g * 0.94); };
      const crowns = instanced(trees[k].crown, pink ? mats.blossom : mats.leaves, list, put); if (!crowns) continue; const full = new THREE.Group(); full.add(crowns, instanced(trees[k].trunk, mats.bark, list, (v) => { put(v); })); const side = instanced(trees[k].side, pink ? mats.blossom_far : mats.leaves_far, list, put, false); cell.add(full, side); swaps.push([full, side, 58]);
    }
    for (const pink of [0, 1]) for (const y of [0.022, KERB + 0.012]) add(instanced(litter[pink], mats.litter, t.tree.filter((q, i) => q[3] === pink && (pink || (i * 7) % 3 < 2) && (y < 0.1 || pink)), ([x, z, s]) => { at(x, z, y); o.rotation.y = x % 6; o.scale.setScalar(s * (pink ? 1.25 : 1)); }, false));
    for (const k of [0, 1, 2]) add(instanced(bushes[k % 2], k === 2 ? mats.blossom : mats.leaves, B.bushes.filter(([x, z]) => Math.abs(Math.round(x * 3 + z)) % 7 % 3 === k), ([x, z, s, y]) => { at(x, z, y); o.scale.setScalar(s); o.rotation.y = x; const g = 0.9 + (Math.abs(x) % 20) / 70; return tint.setRGB(g, g, g); }));
    for (const [x, z, s] of t.tree) collision.addCircle(x / 100, z / 100, 0.24 * s);
    for (const kind of Object.keys(vehicles)) {
      const list = t.park.filter((p) => p[3] === kind), cols = PAINTS[kind];
      const m = instanced(vehicles[kind], mats.vehicle[kind], list, ([x, z, yaw, , c]) => { at(x, z, 0); o.rotation.y = yaw; if (SPEC[kind].two) o.rotation.z = 0.12; return tint.set(cols[c % cols.length]); });
      if (m) { // the far version shares places and colours, so hiding one hides both
        const q = new THREE.InstancedMesh(vehiclesFar[kind], m.material, 1); q.instanceMatrix = m.instanceMatrix; q.instanceColor = m.instanceColor; q.count = m.count; q.boundingSphere = m.boundingSphere; q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; q.visible = false; add(m); add(q); swaps.push([m, q]);
        add(instanced(shade, mats.contact, list, ([x, z, yaw]) => { at(x, z, 0.02); o.rotation.y = yaw; o.scale.set(SPEC[kind].hw * 2.7, 1, SPEC[kind].hl * 2.35); }, false));
      }
      list.forEach(([x, z, yaw, , c], index) => parked.push({ kind, x: x / 100, z: z / 100, yaw, color: cols[c % cols.length], mesh: m, index }));
    }
    add(instanced(new THREE.CylinderGeometry(0.62, 0.66, 1.4, 12).translate(0, 0.7, 0), mats.wall_plain, B.tanks, ([x, y, z, s]) => { o.position.set(x, y, z); o.scale.setScalar(s); }));
    add(instanced(dish, mats.painted, B.dishes, ([x, z, y, s]) => { o.position.set(x, y, z); o.rotation.y = 2.2 + (x % 1) * 0.3; o.scale.setScalar(s); }));
    for (const k of Object.keys(props)) { const list = t.prop.filter((p) => p[3] === k); add(instanced(props[k], mats.painted, list, ([x, z, yaw]) => { at(x, z); o.rotation.y = yaw + Math.PI / 2; })); for (const [x, z] of list) collision.addCircle(x / 100, z / 100, PROPS[k].r * 0.8, 1); }
    for (const k of [0, 1, 2]) add(instanced(scars[k], mats.scar, t.scar.filter((p) => p[3] === k), ([x, z, yaw, , c]) => { at(x, z, 0.012); o.rotation.y = yaw; o.scale.setScalar(k === 2 ? 0.8 : c); }, false));
    const gates = t.gate.flatMap(([x, z, yaw, w]) => { const n = Math.max(1, Math.round(w / 210)), out = []; for (let i = 0; i < n; i++) { const d = (i + 0.5) / n * w - w / 2; out.push([x + Math.cos(yaw) * d, z - Math.sin(yaw) * d, yaw]); } return out; });
    add(instanced(fence, mats.painted, gates, ([x, z, yaw]) => { at(x, z, 0); o.rotation.y = yaw; }));

    done++;
    if (performance.now() - slice > 40) { onProgress(done / data.tiles.length); await new Promise((r) => setTimeout(r)); slice = performance.now(); }
  }

  // Poles, with wires sagging from one to the next
  const poleTiles = new Map();
  for (const [, ...run] of data.poles) run.forEach(([x, z, yaw], i) => {
    const k = key(Math.floor(x / 100 / T), Math.floor(z / 100 / T));
    if (!poleTiles.has(k)) { poleTiles.set(k, []); wires.set(k, []); }
    poleTiles.get(k).push([x, z, yaw]); collision.addCircle(x / 100, z / 100, 0.14);
    if (!i) return;
    const [px, pz, py] = run[i - 1], w = wires.get(k);
    for (const [dx, y, sag] of [[-0.75, 8.1, 0.5], [0, 8.1, 0.55], [0.75, 8.1, 0.5], [-0.55, 7.36, 0.7], [0.55, 7.36, 0.75], [0.1, 6.2, 0.9], [0.12, 6.05, 1.15]]) {
      const A = [px / 100 + Math.cos(py) * dx, pz / 100 - Math.sin(py) * dx], C = [x / 100 + Math.cos(yaw) * dx, z / 100 - Math.sin(yaw) * dx], pt = (t) => [A[0] + (C[0] - A[0]) * t, y - 4 * sag * t * (1 - t), A[1] + (C[1] - A[1]) * t];
      for (let s = 0; s < 7; s++) w.push(...pt(s / 7), ...pt((s + 1) / 7));
    }
  });
  for (const [k, list] of poleTiles) {
    const { detail } = layers.find((l) => key(l.t.i, l.t.j) === k) || layers[0];
    detail.add(instanced(pole, mats.painted, list, ([x, z, yaw]) => { o.position.set(x / 100, KERB, z / 100); o.rotation.y = yaw; }));
    if (wires.get(k).length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires.get(k), 3)); detail.add(new THREE.LineSegments(g, mats.wire)); }
  }

  // The Freedom Wall: art runs on from piece to piece
  const art = new Builder(), cap = new Builder(true); let panel = 0;
  for (const l of data.mural) {
    const p = pairs(l), top = 2.72;
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 5.2)), nx = (bz - az) / L, nz = -(bx - ax) / L;
      for (let k = 0; k < n; k++) for (const s of [1, -1]) { // both faces, each reading left to right
        const f = (t) => [ax + (bx - ax) * t + nx * 0.12 * s, az + (bz - az) * t + nz * 0.12 * s], q0 = f((s > 0 ? k + 1 : k) / n), q1 = f((s > 0 ? k : k + 1) / n), c = (s > 0 ? n - 1 - k + panel : panel + k) % 8, u = (c % 2) / 2, v = 1 - (Math.floor(c / 2) + 1) / 4;
        art.quad([q0[0], KERB, q0[1]], [q1[0], KERB, q1[1]], [q1[0], top, q1[1]], [q0[0], top, q0[1]], [nx * s, 0, nz * s], [u + 0.001, v + 0.001, u + 0.499, v + 0.249]);
      }
      for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; cap.box(x - 0.16, 0, z - 0.16, x + 0.16, top + 0.08, z + 0.16, slab); }
      panel += n;
    }
    cap.ribbon(l, 0.18, top, top + 0.12, 2, slab); addLine(collision, l, 2.8);
  }
  group.add(art.mesh(mats.mural, true), cap.mesh(mats.wall, true));

  const cover = covers.mesh(mats.facade, true); if (cover) { cover.frustumCulled = false; cover.name = 'covers'; group.add(cover); }
  return {
    group, collision, parked, sites, leaves, leafUv: [12 % ATLAS / ATLAS + 0.105 / ATLAS, (ROWS - 1 - Math.floor(12 / ATLAS) + 0.04 / 3.33) / ROWS, (12 % ATLAS + 0.46) / ATLAS, (ROWS - 1 - Math.floor(12 / ATLAS) + 2.6 / 3.33) / ROWS], covers: cover, roads: data.roads, walks: data.walks, spawn: { x: data.spawn[0] / 100, z: data.spawn[1] / 100, yaw: data.spawn[2] },
    // Show only tiles in range; small things have a shorter range.
    cull(x, z, far, near) {
      for (const { t, cell, detail, swaps } of layers) {
        const d = Math.hypot(Math.max(t.i * T - x, 0, x - (t.i + 1) * T), Math.max(t.j * T - z, 0, z - (t.j + 1) * T));
        cell.visible = d < far; detail.visible = d < near; for (const [m, q, r = 35] of swaps) { m.visible = d < (near < 100 ? r * 0.4 : r); q.visible = !m.visible; }
      }
    },
    sea: -99, flat: () => true, surfaceAt: () => 0, open: () => 0, town: () => -1, baseAt: () => 0, waterAt: () => 0, onRoad(x, z) { return this.heightAt(x, z) < 0.115 && this.footAt(x, z) < 0.115; },
    // For feet: also the top of the divider
    footAt(x, z) { const t = tiles.get(key(Math.floor(x / T), Math.floor(z / T))); return t && t.median.some((r) => inside(r[0], x, z)) ? 0.36 : this.heightAt(x, z); },
    heightAt(x, z) {
      const t = tiles.get(key(Math.floor(x / T), Math.floor(z / T))); if (!t) return KERB;
      if (!t.asphalt.some((r) => inside(r[0], x, z) && !r.slice(1).some((h) => inside(h, x, z)))) return KERB;
      for (const [hx, hz, yaw, w] of t.hump) { const dx = x - hx / 100, dz = z - hz / 100, d = dx * Math.sin(yaw) + dz * Math.cos(yaw); if (Math.abs(d) < HUMP_LEN && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < w / 200) return hump(d); }
      return 0;
    },
  };
}

// Whatever stands where the new country roads leave town has to go
export function prune(data, clear) {
  const near = (l, r) => { for (let i = 0; i + 1 < l.length; i += 2) { const x = l[i] / 100, z = l[i + 1] / 100, k = i + 2 < l.length ? i + 2 : i, X = l[k] / 100, Z = l[k + 1] / 100, n = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / 2)); for (let q = 0; q <= n; q++) if (clear(x + (X - x) * q / n, z + (Z - z) * q / n, r)) return true; } return false; };
  for (const t of data.tiles) {
    t.build = t.build.filter((b) => !near([...b.p, b.p[0], b.p[1]], 3)); t.wall = t.wall.filter(([, ...l]) => !near(l, 1)); for (const k of ['fence', 'door']) t[k] = t[k].filter((l) => !near(l, 1));
    for (const k of ['tree', 'prop', 'park', 'gate', 'board']) t[k] = t[k].filter(([x, z]) => !clear(x / 100, z / 100, 2));
  }
  data.poles = data.poles.map(([n, ...run]) => [n, ...run.filter(([x, z]) => !clear(x / 100, z / 100, 1))]);
}

const lit = () => { const b = new Builder(true); b.l = []; b.lamp = 0; return b; }; // remembers which windows have a light on at night
const key = (i, j) => i * 1000 + j;
const hump = (d) => (Math.abs(d) < HUMP_LEN ? HUMP_H * 0.5 * (1 + Math.cos((Math.PI * d) / HUMP_LEN)) : 0);
const norm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const pairs = (l) => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i] / 100, l[i + 1] / 100]); return o; };
const length = (l) => { let s = 0; for (let i = 2; i < l.length; i += 2) s += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]) / 100; return s; };
const addLine = (c, l, h) => { const p = pairs(l); for (let i = 1; i < p.length; i++) c.addSegment(...p[i - 1], ...p[i], h); };
const pickColour = (r, a, b) => (r() < 0.5 ? b : a[Math.floor(r() * a.length)]);
function inside(ring, x, z) { // ring in centimetres
  x *= 100; z *= 100; let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) c = !c;
  return c;
}

// Blue street-name boards, lettered with the real street names
function nameBoards(data) {
  const list = [...new Set(data.tiles.flatMap((t) => t.board.map((b) => b[3])))], rows = Math.max(1, Math.ceil(list.length / 4)), H = 2 ** Math.ceil(Math.log2(rows * 48));
  const c = document.createElement('canvas'); c.width = 1024; c.height = H; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  list.forEach((n, i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 48; g.fillStyle = '#0d4a8f'; g.fillRect(x, y, 256, 48); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, 248, 40); g.fillStyle = '#fff'; g.font = '700 24px system-ui,sans-serif'; g.fillText(n, x + 128, y + 25, 232); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const steel = new THREE.Color('#7b8083');
  return {
    material: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }),
    board(B, x, z, yaw, name) {
      const i = list.indexOf(name), u = (i % 4) / 4, v = 1 - (Math.floor(i / 4) + 1) * 48 / H, uv = [u + 0.002, v + 2 / H, u + 0.248, v + 46 / H];
      const s = Math.sin(yaw), k = Math.cos(yaw), hw = 0.8, y0 = 2.05, y1 = 2.38;
      for (const f of [1, -1]) B.boards.quad([x - k * hw * f + s * 0.03 * f, y0, z + s * hw * f + k * 0.03 * f], [x + k * hw * f + s * 0.03 * f, y0, z - s * hw * f + k * 0.03 * f], [x + k * hw * f + s * 0.03 * f, y1, z - s * hw * f + k * 0.03 * f], [x - k * hw * f + s * 0.03 * f, y1, z + s * hw * f + k * 0.03 * f], [s * f, 0, k * f], uv);
      for (const d of [-0.7, 0.7]) { const px = x + k * d, pz = z - s * d; B.wall.box(px - 0.025, 0, pz - 0.025, px + 0.025, 2.4, pz + 0.025, steel); }
    },
  };
}
