import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEA, CELL, X0, Z0, NX, NZ, noise, shore } from './plan.js';
import { patch, std } from './materials.js';
import { rng } from './models.js';
import { scanTree, scanBush } from './trees.js';

// Draws the country round the city from plan.js and answers questions about it:
// how high the ground is, what it is made of, how deep the water.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PART = 32, TILE = 100;

// Haze for things seen from far away: thick low down, clearing with height
const FAR_FOG = `#ifdef USE_FOG
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); fogFactor = max(fogFactor, .2 * (1. - exp(-vFogDepth * .007)));
  float fogUp = smoothstep(14., 120., vWp.y); fogFactor = min(fogFactor, mix(1., .5 + .38 * smoothstep(500., 3000., vFogDepth), fogUp));
  float fogSun = pow(max(dot(normalize(vFogDir), vec3(.556, .745, .368)), 0.), 5.); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, vec3(1., .86, .66), fogSun * .6), fogFactor);
#endif`;
const WORLD = [['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;'], ['#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normal;']];

function landMaterial(t) {
  const U = { sandT: { value: t.sand }, grassT: { value: t.hill }, rockT: { value: t.rock }, rockN: { value: t.rock_n }, dirtT: { value: t.dirt } };
  return patch(std({ roughness: 1 }), [[WORLD[0][0], `${WORLD[0][1]} attribute vec3 kind; varying vec3 vKind;`], [WORLD[1][0], `${WORLD[1][1]} vKind = kind;`]], [
    ['#include <common>', `#include <common>\nvarying vec3 vWp; varying vec3 vWn; varying vec3 vKind; uniform sampler2D sandT, grassT, rockT, rockN, dirtT; vec3 lk; float lRock, lWet; vec3 lN;
    vec3 both(sampler2D s, vec2 p, float a, float b){ vec3 x = texture2D(s, p / a).rgb, y = texture2D(s, p.yx / b + .37).rgb; return mix(x, y, .45); }`],
    ['#include <map_fragment>', `
    float ln = texture2D(grassT, vWp.xz / 61.).g * 2. - .5, lm = texture2D(dirtT, vWp.zx / 19.).g * 5.;
    vec3 nn = normalize(vWn); lk = clamp(vKind + (vec3(ln, ln, lm) - .5) * 2.4 * vKind * max(vec3(0.), 1. - vKind), 0., 1.); lRock = smoothstep(.22, .74, lk.y + (1. - nn.y) * 1.1 - .12); float lSand = smoothstep(.35, .65, lk.x), lDirt = smoothstep(.4, .75, lk.z);
    vec3 g = both(grassT, vWp.xz, 7.3, 31.) ; g = mix(g, vec3(dot(g, vec3(.33))) * vec3(.82, 1.02, .5), .5) * vec3(.84, 1., .82) * (.75 + .5 * ln); float lv = texture2D(dirtT, vWp.xz / 193.).g * 5., lu = texture2D(grassT, vWp.zx / 317.).g * 2.6 - .1; g *= mix(vec3(.72, .86, .7), vec3(1.22, 1.08, .84), smoothstep(.2, .8, lv * .5 + lu * .5));
    vec3 d = both(dirtT, vWp.xz, 5., 23.); d = mix(d, vec3(dot(d, vec3(.33))) * vec3(1.12, 1., .84), .75) * 1.55; vec3 s = both(sandT, vWp.xz, 3.4, 17.); s = mix(s, vec3(dot(s, vec3(.33))) * vec3(1.14, 1., .8), .5) * 2.05; s = mix(vec3(.5, .415, .285) * (.86 + .28 * lm), s, .42);
    vec3 w = pow(abs(nn), vec3(4.)); w /= w.x + w.y + w.z; vec3 r = texture2D(rockT, vWp.zy / 9.).rgb * w.x + texture2D(rockT, vWp.xz / 9.).rgb * w.y + texture2D(rockT, vWp.xy / 9.).rgb * w.z; r = mix(r, texture2D(rockT, vWp.zy / 41.).rgb * w.x + texture2D(rockT, vWp.xz / 41.).rgb * w.y + texture2D(rockT, vWp.xy / 41.).rgb * w.z, .55); r = mix(r, vec3(dot(r, vec3(.33))), .35); r *= .7 + .6 * texture2D(rockT, vWp.xy / 53. + vWp.z / 71.).g / .4 * .5;
    lWet = lSand * smoothstep(${(SEA + 0.42).toFixed(2)}, ${(SEA + 0.12).toFixed(2)}, vWp.y); vec3 c = mix(mix(g, d, lDirt), r, lRock); c = mix(c, s, lSand); c *= mix(1., .52, lWet);
    diffuseColor.rgb *= c;`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .22, lWet);'],
    ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    if (lRock > .05) { vec3 q = (texture2D(rockN, vWp.zy / 9.).xyz * w.x + texture2D(rockN, vWp.xz / 9.).xyz * w.y + texture2D(rockN, vWp.xy / 9.).xyz * w.z) * 2. - 1.; normal = normalize(normal + (viewMatrix * vec4(q.x, q.y * .4, q.y, 0.)).xyz * .75 * lRock); }`],
    ['#include <fog_fragment>', FAR_FOG]], U);
}

const rockMaterial = (t) => patch(std({ roughness: 1 }), [WORLD[0], ['#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vWn = mat3(instanceMatrix) * normal;']], [
  ['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform sampler2D rockT, grassT;'],
  ['#include <map_fragment>', 'vec3 nn = normalize(vWn), w = pow(abs(nn), vec3(4.)); w /= w.x + w.y + w.z; vec3 r = texture2D(rockT, vWp.zy / 3.1).rgb * w.x + texture2D(rockT, vWp.xz / 3.1).rgb * w.y + texture2D(rockT, vWp.xy / 3.1).rgb * w.z; r *= mix(1.15, .7, texture2D(grassT, vWp.xz / 2.3).g * 2.); diffuseColor.rgb *= mix(r, texture2D(grassT, vWp.xz / 2.).rgb * vec3(.8, 1., .6), smoothstep(.75, .95, nn.y) * .55);']], { rockT: { value: t.rock }, grassT: { value: t.hill } });
function stone(seed) { // a boulder: a ball pushed about and sliced by flat faces
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, r = rng(seed), v = new THREE.Vector3(), cuts = Array.from({ length: 11 }, () => [new THREE.Vector3(r() - 0.5, r() * 0.8 - 0.25, r() - 0.5).normalize(), 0.55 + r() * 0.3]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.22 * (noise(v.x * 2.1 + seed, v.y * 2.1 + v.z * 1.3) - 0.5)); for (const [n, d] of cuts) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * 0.88); } v.multiplyScalar(1 + 0.09 * (noise(v.x * 7 + seed, v.y * 7 + v.z * 5) - 0.5)); p.setXYZ(i, v.x * 1.15, v.y * 0.85 + 0.35, v.z); }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); return m;
}

function waves() { // a tile of small waves that repeats without a seam
  const N = 256, a = new Uint8Array(N * N * 4), r = rng(5), w = Array.from({ length: 34 }, () => { const k = 2 + r() * 15, q = r() * 6.283; return [Math.round(Math.cos(q) * k), Math.round(Math.sin(q) * k), r() * 6.283, 1 / (1 + k * 0.5)]; });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let x = 0, y = 0, h = 0; for (const [u, v, p, m] of w) { const f = (i * u + j * v) / N * 6.283185 + p, c = Math.cos(f) * m; x += c * u; y += c * v; h += Math.sin(f) * m; } const o = (j * N + i) * 4; a[o] = 128 + clamp(x * 6.2, -127, 127); a[o + 1] = 128 + clamp(y * 6.2, -127, 127); a[o + 2] = 128 + clamp(h * 24, -127, 127); a[o + 3] = 255; }
  const t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function seaMaterial(time) {
  return patch(std({ color: '#0d3f4a', roughness: 0.07, metalness: 0, transparent: true, depthWrite: false }), [[WORLD[0][0], `${WORLD[0][1]} attribute float deep; varying float vDeep; uniform float time;`], ['#include <begin_vertex>', '#include <begin_vertex>\nvDeep = deep + sin(time * .55 + position.x * .02) * .13 + .05;'], WORLD[1]], [
    ['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; varying float vDeep; uniform sampler2D waveT; uniform float time; float foam;'],
    ['#include <map_fragment>', `
    vec3 wa = texture2D(waveT, vWp.xz / 13. + vec2(time * .018, -time * .035)).xyz * 2. - 1., wb = texture2D(waveT, vWp.zx / 29. + vec2(-time * .012, -time * .014)).xyz * 2. - 1., wc = texture2D(waveT, vWp.xz / 131. + vec2(0., -time * .006)).xyz * 2. - 1.;
    if (vDeep < 0.) discard; float d = max(vDeep, 0.), roll = sin(vWp.z * .32 - time * .9 + wc.z * 3. + sin(vWp.x * .021) * 3.), br = smoothstep(.72, 1., roll) * smoothstep(1.9, .5, d) * smoothstep(.02, .2, d);
    foam = clamp(smoothstep(.16, .0, d - .05 * wb.z) * .85 + br * (.55 + .8 * wa.z) + smoothstep(.55, .95, wa.z * .6 + wc.z * .7) * .12, 0., 1.) * (.65 + .5 * wa.z + .2);
    vec3 shallow = vec3(.11, .42, .4), deepc = diffuseColor.rgb; diffuseColor.rgb = mix(mix(shallow, deepc, 1. - exp(-d * .42)), vec3(.93, .96, .96), clamp(foam, 0., 1.)); diffuseColor.a = clamp(max(1. - exp(-d * 1.15), foam), .1, .97);`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .8, clamp(foam, 0., 1.));'],
    ['#include <normal_fragment_maps>', 'vec2 wn = (wa.xy * .5 + wb.yx * .6 + wc.xy * .5) * .17 / (1. + vFogDepth * .004); normal = normalize((viewMatrix * vec4(-wn.x, 1., -wn.y, 0.)).xyz);'],
    ['#include <fog_fragment>', FAR_FOG]], { waveT: { value: waves() }, time });
}

// Coconut palm: a leaning trunk and drooping fronds
function palmModel(seed) {
  const r = rng(seed), trunk = { p: [], n: [], i: [], c: [] }, leaf = { p: [], n: [], u: [], i: [], c: [] }, H = 7.5 + r() * 3, bend = 1 + r() * 1.6, a0 = r() * 6.28, mid = (t) => [Math.cos(a0) * bend * t * t, H * t, Math.sin(a0) * bend * t * t];
  for (let k = 0; k <= 12; k++) { const t = k / 12, m = mid(t), R = (0.2 - 0.09 * t) * (k % 2 ? 1.06 : 1) + (k ? 0 : 0.1); for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; trunk.p.push(m[0] + Math.cos(a) * R, m[1] - (k ? 0 : 0.4), m[2] + Math.sin(a) * R); trunk.n.push(Math.cos(a), 0, Math.sin(a)); trunk.c.push(...[0.42, 0.36, 0.29].map((v) => v * (k % 2 ? 0.8 : 1.08))); if (k < 12) { const b = k * 8 + q, c = k * 8 + (q + 1) % 8; trunk.i.push(b, b + 8, c, c, b + 8, c + 8); } } }
  const top = mid(1);
  for (let f = 0; f < 22; f++) { const a = f * 2.4 + r() * 0.4, up = 1.15 - f * 0.085, L = 2.9 + r() * 0.9, dx = Math.cos(a), dz = Math.sin(a), S = 6, b0 = leaf.p.length / 3; let x = 0, y = 0, ang = up; for (let k = 0; k <= S; k++) { const t = k / S, w = 0.62 * Math.sin(Math.min(1, t * 1.5 + 0.12) * 1.57) * (1 - t * t * 0.75), fold = 0.3 * w, g = 0.62 + 0.4 * (1 - f / 22); for (const s of [-1, 0, 1]) { leaf.p.push(top[0] + dx * x - dz * s * w, top[1] + y - Math.abs(s) * fold, top[2] + dz * x + dx * s * w); const n = new THREE.Vector3(-dx * Math.sin(ang) - dz * s * 0.4, Math.cos(ang) + 0.35, -dz * Math.sin(ang) + dx * s * 0.4).normalize(); leaf.n.push(n.x, n.y, n.z); leaf.u.push(0.5 + s * 0.5, t); leaf.c.push(g, g, g * 0.9); } if (k < S) for (const s of [0, 1]) { const i = b0 + k * 3 + s; leaf.i.push(i, i + 3, i + 1, i + 1, i + 3, i + 4); } x += Math.cos(ang) * L / S; y += Math.sin(ang) * L / S; ang -= 0.3 + r() * 0.1; } }
  const geo = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); if (o.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setIndex(o.i); return g; }; return { trunk: geo(trunk), crown: geo(leaf) };
}
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const frondPicture = () => picture(128, 512, (g) => { const r = rng(3); g.fillStyle = 'rgba(70,96,34,0)'; g.fillRect(0, 0, 128, 512); for (let i = 0; i < 74; i++) { const y = 506 - i * 6.7, L = 64 * (0.75 + r() * 0.25), v = 70 + r() * 46; g.strokeStyle = `rgb(${v * 0.78},${v * 1.12},${v * 0.36})`; g.lineWidth = 4.6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + s * L * 0.5, y - 14, 64 + s * L, y - 8 + r() * 16); g.stroke(); } } g.strokeStyle = '#a9a05a'; g.lineWidth = 6; g.beginPath(); g.moveTo(64, 512); g.lineTo(64, 4); g.stroke(); });

class Mesher { // positions with ground-plane texture coordinates
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  quad(a, b, c, d, uv) { const k = this.p.length / 3, e = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) this.n.push(e.x, e.y, e.z); this.u.push(...uv); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  mesh(mat, cast = false) { if (!this.i.length) return null; const g = new THREE.BufferGeometry(); g.setIndex(this.i); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}

export function buildLand(world, plan, data, mats, tex) {
  const { H, lines, strips, pads } = plan, group = new THREE.Group(), mat = landMaterial(tex), at = (i, j) => H[clamp(j, 0, NZ - 1) * NX + clamp(i, 0, NX - 1)], C = world.collision; world.group.add(group);

  // --- Ground, in square parts with a coarse version for far away ---------------
  const parts = [], kindOf = (x, z, h) => { const s = z - shore(x), gx = plan.ground(x + 6, z) - plan.ground(x - 6, z), gz = plan.ground(x, z + 6) - plan.ground(x, z - 6), g = Math.hypot(gx, gz) / 12, st = plan.strip(x, z), d = plan.town(x, z); return [clamp((s + 124) / 24, 0, 1), clamp((g - 0.32) * 1.7, 0, 1) + clamp((h - 90) / 260, 0, 0.3), st && st.s.road ? 0.75 : clamp(1 - (d - 30) / 60, 0, 0.7)]; };
  const patchGeo = (i0, j0, step) => {
    const n = PART / step, w = n + 3, p = [], nr = [], k = [], idx = [];
    for (let b = -1; b <= n + 1; b++) for (let a = -1; a <= n + 1; a++) { const edge = a < 0 || b < 0 || a > n || b > n, i = clamp(i0 + clamp(a, 0, n) * step, 0, NX - 1), j = clamp(j0 + clamp(b, 0, n) * step, 0, NZ - 1), x = X0 + i * CELL, z = Z0 + j * CELL, h = at(i, j); p.push(x, h - (edge ? step * 1.5 : 0), z); const v = new THREE.Vector3(at(i - 1, j) - at(i + 1, j), 2 * CELL, at(i, j - 1) - at(i, j + 1)).normalize(); nr.push(v.x, v.y, v.z); k.push(...kindOf(x, z, h)); }
    for (let b = 0; b < n + 2; b++) for (let a = 0; a < n + 2; a++) { const q = b * w + a; idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(k, 3)); return g;
  };
  for (let j = 0; j + 1 < NZ; j += PART) for (let i = 0; i + 1 < NX; i += PART) {
    let hi = -99; for (let b = 0; b <= PART; b += 2) for (let a = 0; a <= PART; a += 2) hi = Math.max(hi, at(i + a, j + b)); if (hi < SEA - 6) continue;
    const near = new THREE.Mesh(patchGeo(i, j, 1), mat), far = new THREE.Mesh(patchGeo(i, j, 4), mat); for (const m of [near, far]) { m.receiveShadow = m === near; m.matrixAutoUpdate = false; group.add(m); } parts.push({ near, far, hi, x: X0 + (i + PART / 2) * CELL, z: Z0 + (j + PART / 2) * CELL });
  }

  // --- Sea -----------------------------------------------------------------------
  const sea = new THREE.Group(), sp = [], sd = [], si = [], zs = [1290, 1330, 1350, 1360, 1370, 1380, 1390, 1400, 1410, 1420, 1430, 1440, 1450, 1460, 1470, 1480, 1500, 1530, 1580, 1650, 1800, 2100, 4500], nx = 300; for (const z of zs) for (let i = 0; i <= nx; i++) { const u = i / nx, x = i === 0 ? -5000 : i === nx ? 5600 : X0 + 5 + (u * (NX - 2)) * CELL; sp.push(x, SEA, z); sd.push(z > 1990 || x < X0 || x > 1900 ? 14 : SEA - plan.ground(x, z)); }
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; si.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  { const g = new THREE.BufferGeometry(); g.setIndex(si); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(sp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('deep', new THREE.Float32BufferAttribute(sd, 1)); const m = new THREE.Mesh(g, seaMaterial(mats.time)); m.matrixAutoUpdate = false; m.renderOrder = 2; sea.add(m); group.add(sea); }

  const heightCity = (x, z) => world.heightAt(x, z); // still the plain city one here
  // --- Roads -----------------------------------------------------------------------
  const roads = [], uvs = (...q) => q.flatMap(([x, , z]) => [x / 3.4, -z / 3.4]);
  const sides = (s) => s.line.map((p, i) => { const a = s.line[Math.max(0, i - 1)], b = s.line[Math.min(s.line.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; }); // to the left
  for (const s of strips) {
    const n = sides(s), pt = (i, o, up = 0) => [s.line[i][0] + n[i][0] * o, s.y[i] + up, s.line[i][1] + n[i][1] * o], low = (i, o) => { const q = pt(i, o); q[1] = Math.min(q[1], plan.ground(q[0], q[2])) - 0.12; return q; }, w = s.half, lift = s.road ? 0.012 : 0;
    for (let i0 = 0; i0 + 1 < s.line.length; i0 += 40) {
      const top = new Mesher(), side = new Mesher(), mark = new Mesher(), wear = new Mesher(), rail = new Mesher(), i1 = Math.min(s.line.length - 1, i0 + 40);
      for (let i = i0; i < i1; i++) {
        const j = i + 1, q = [pt(j, w, lift), pt(i, w, lift), pt(i, -w, lift), pt(j, -w, lift)]; top.quad(...q, uvs(...q));
        for (const e of [1, -1]) { const a = pt(i, w * e, lift), b = pt(j, w * e, lift), c = low(j, (w + 2.2) * e), d = low(i, (w + 2.2) * e), r = e > 0 ? [a, b, c, d] : [b, a, d, c]; side.quad(...r, uvs(...r)); }
        if (!s.road) continue; const line = (o, h) => { const k = [pt(j, o + h, 0.024), pt(i, o + h, 0.024), pt(i, o - h, 0.024), pt(j, o - h, 0.024)]; mark.quad(...k, uvs(...k)); };
        line(w - 0.35, 0.055); line(-w + 0.35, 0.055); if (s.l.r.length) { if (w > 6) { line(0.13, 0.055); line(-0.13, 0.055); if (i % 3 === 0) { line(3.45, 0.055); line(-3.45, 0.055); } } else if (s.l.a === 'E1' || s.l.a === 'H1') { line(0.11, 0.045); line(-0.11, 0.045); } else if (i % 3 !== 2) line(0, 0.055); } else if (i % 3 === 0) line(0, 0.055);
        for (const o of [...s.l.f, ...s.l.r]) { const v = o / 100, k = [pt(j, v + 1.5, 0.018), pt(i, v + 1.5, 0.018), pt(i, v - 1.5, 0.018), pt(j, v - 1.5, 0.018)], y0 = i * 4 / 19, y1 = j * 4 / 19; wear.quad(...k, [1, y1, 1, y0, 0, y0, 0, y1]); }
        for (const e of [1, -1]) { // steel rail wherever the ground falls away
          const drop = (q) => { const [x, y, z] = pt(q, (w + 9) * e); return y - plan.ground(x, z); }; if (drop(i) < 2 && drop(j) < 2) continue; const a = pt(i, (w + 0.9) * e), b = pt(j, (w + 0.9) * e); if (plan.pads.some((p) => p.name === 'view' && a[0] > p.x0 - 3 && a[0] < p.x1 + 3 && a[2] > p.z0 - 9 && a[2] < p.z1 + 16)) continue;
          C.addSegment(a[0], a[2], b[0], b[2], 0.8); const u = i % 2; for (const f of [1, -1]) { const [c, d] = f > 0 ? [a, b] : [b, a]; rail.quad([c[0], c[1] + 0.42, c[2]], [d[0], d[1] + 0.42, d[2]], [d[0], d[1] + 0.76, d[2]], [c[0], c[1] + 0.76, c[2]], [0, 0, 1, 0, 1, 1, 0, 1]); } if (u) rail.quad([a[0] - 0.05, a[1] - 0.3, a[2]], [a[0] + 0.05, a[1] - 0.3, a[2]], [a[0] + 0.05, a[1] + 0.74, a[2]], [a[0] - 0.05, a[1] + 0.74, a[2]], [0, 0, 0.05, 0, 0.05, 0.3, 0, 0.3]);
        }
      }
      const g = new THREE.Group(); for (const [m, k, c] of [[top, s.road ? mats.asphalt : mats.foot], [side, mats.plot], [mark, mats.marks], [wear, mats.wear], [rail, mats.rail, true]]) { const q = m.mesh(k, !!c); if (q) g.add(q); } group.add(g); const m = s.line[Math.floor((i0 + i1) / 2)]; roads.push({ g, x: m[0], z: m[1] });
    }
  }
  { // City lanes: dark tyre tracks, and dust that gathers along the kerbs
    const cells = new Map(), cell = (x, z) => { const k = `${Math.floor(x / 160)},${Math.floor(z / 160)}`; if (!cells.has(k)) cells.set(k, { wear: new Mesher(), dust: new Mesher(), x: (Math.floor(x / 160) + 0.5) * 160, z: (Math.floor(z / 160) + 0.5) * 160 }); return cells.get(k); };
    const walk = (l, step, fn) => { let run = 0; for (let i = 0; i + 3 < l.length; i += 2) { const x = l[i] / 100, z = l[i + 1] / 100, X = l[i + 2] / 100, Z = l[i + 3] / 100, L = Math.hypot(X - x, Z - z); if (L < 0.4) continue; const n = Math.max(1, Math.round(L / step)), dx = (X - x) / L, dz = (Z - z) / L; for (let k = 0; k < n; k++) { const a = L * k / n, b = L * (k + 1) / n; fn(x + dx * a, z + dz * a, x + dx * b, z + dz * b, dz, -dx, run + a, run + b); } run += L; } };
    for (const [, , , f, r, line] of data.roads) for (const o of [...f, ...r]) walk(line, 14, (x, z, X, Z, nx, nz, a, b) => { const v = o / 100, q = [[X, Z, v + 1.5], [x, z, v + 1.5], [x, z, v - 1.5], [X, Z, v - 1.5]].map(([p, w, e]) => [p + nx * e, 0.006, w + nz * e]); if (!plan.inTown(x, z)) return; cell(x, z).wear.quad(...q, [1, b / 19, 1, a / 19, 0, a / 19, 0, b / 19]); });
    for (const t of data.tiles) for (const l of t.kerb) walk(l, 10, (x, z, X, Z, nx, nz, a, b) => { const mx = (x + X) / 2, mz = (z + Z) / 2, e = heightCity(mx + nx * 0.6, mz + nz * 0.6) < 0.06 ? 1 : heightCity(mx - nx * 0.6, mz - nz * 0.6) < 0.06 ? -1 : 0; if (!e) return; const w = 1.15 * e, p = [x, 0.007, z], q = [X, 0.007, Z], c = [X + nx * w, 0.007, Z + nz * w], d = [x + nx * w, 0.007, z + nz * w], m = cell(x, z).dust; if (e > 0) m.quad(c, d, p, q, [b / 9, 1, a / 9, 1, a / 9, 0, b / 9, 0]); else m.quad(q, p, d, c, [b / 9, 0, a / 9, 0, a / 9, 1, b / 9, 1]); });
    for (const c of cells.values()) { const g = new THREE.Group(); for (const [m, k] of [[c.wear, mats.wear], [c.dust, mats.dust]]) { const q = m.mesh(k, false); if (q) { q.receiveShadow = true; g.add(q); } } group.add(g); roads.push({ g, x: c.x, z: c.z, city: true }); }
  }
  const pad = new THREE.Group(); group.add(pad); const PAVE = { paving: mats.foot, boards: mats.boards, asphalt: mats.asphalt };
  for (const p of pads) { const t = new Mesher(), b = new Mesher(), y = p.y + 0.004, k = [[p.x0, y, p.z1], [p.x1, y, p.z1], [p.x1, y, p.z0], [p.x0, y, p.z0]]; t.quad(...k, uvs(...k)); k.forEach((a, i) => { const c = k[(i + 1) % 4]; b.quad([a[0], y - 1.6, a[2]], [c[0], y - 1.6, c[2]], c, a, uvs(a, c, c, a)); }); pad.add(t.mesh(PAVE[p.kind]), b.mesh(mats.plot)); }

  // --- What grows and lies about ---------------------------------------------------
  const trees = [scanTree('jac', 3), scanTree('isl', 11), scanTree('jac', 29, true)], bush = scanBush(5), palms = [palmModel(2), palmModel(8)], palmLeaf = mats.foliage(frondPicture()), palmBark = patch(std({ vertexColors: true, roughness: 1 }), [['#include <common>', '#include <common>\nvarying vec3 vPb;'], ['#include <begin_vertex>', '#include <begin_vertex>\n  vPb = vec3(position.xz * 9., position.y);']], [['#include <common>', '#include <common>\nvarying vec3 vPb; uniform sampler2D barkT;'], ['#include <color_fragment>', `#include <color_fragment>\n  { float a = atan(vPb.x, vPb.y), y = vPb.z * 5.5 + sin(a * 2.) * .3, f = fract(y), n = texture2D(barkT, vec2(a * .16, vPb.z * .35)).g, m = texture2D(barkT, vec2(a * .05 + .3, vPb.z * .07)).g; diffuseColor.rgb *= (.55 + .6 * smoothstep(0., .3, f) - .25 * smoothstep(.75, 1., f)) * (.55 + n * 2.6) * mix(vec3(.8, .74, .66), vec3(1.1, 1.06, 1.), m * 3.); }`]], { barkT: { value: tex.bark ?? tex.rock } }), stones = [stone(3), stone(8)], stoneMat = rockMaterial(tex);
  const tiles = new Map(), put = (x, z, kind, s, turn) => { const k = Math.floor(x / TILE) * 1000 + Math.floor(z / TILE); if (!tiles.has(k)) tiles.set(k, { i: Math.floor(x / TILE), j: Math.floor(z / TILE), list: [], group: null }); tiles.get(k).list.push([kind, x, z, s, turn]); }, r = rng(77);
  const free = (x, z, m) => { if (plan.town(x, z) < 48) return false; const s = plan.strip(x, z); if (s && s.e < m) return false; return !pads.some((p) => x > p.x0 - m - 1 && x < p.x1 + m + 1 && z > p.z0 - m - 1 && z < p.z1 + m + 1); };
  for (let z = Z0 + 60; z < 1420; z += TILE) for (let x = X0 + 60; x < 1840; x += TILE) for (let k = 0; k < 26; k++) {
    const px = x + r() * TILE, pz = z + r() * TILE, q = r(), h = plan.ground(px, pz), s = pz - shore(px); if (s > -118 || !free(px, pz, 2.4)) continue; const g = Math.hypot(plan.ground(px + 4, pz) - h, plan.ground(px, pz + 4) - h) / 4, wood = noise(px / 130, pz / 130) + (h > 14 ? 0.18 : 0);
    if (q < 0.34 && wood > 0.52 && g < 0.75) { const v = 0.75 + r() * 0.6; put(px, pz, k % 3, v, r() * 6.28); C.addCircle(px, pz, 0.24 * v); } else if (q < 0.66 && g < 0.9) put(px, pz, 3, 0.6 + r() * 1.1, r() * 6.28); else if (q > 0.9 && (h > 16 || r() < 0.12)) { const v = 0.6 + r() * r() * 2.6; put(px, pz, 6, v, r() * 6.28); if (v > 0.8) C.addCircle(px, pz, 0.7 * v, v * 0.8); }
  }
  for (let x = -700; x < 1000; x += 8 + r() * 9) { const z = shore(x) - 104 - r() * 26; if (free(x, z, 1.5)) { put(x, z, 4 + (x & 1), 0.85 + r() * 0.35, r() * 6.28); C.addCircle(x, z, 0.24); } }
  for (const l of lines) if (l.half > 4) l.line.forEach((p, i) => { if (i % 5 !== 2 || !l.r.length) return; const n = sides(l)[i], e = i % 10 < 5 ? 1 : -1, o = l.half + 4.5 + r() * 2, x = p[0] + n[0] * o * e, z = p[1] + n[1] * o * e; if (z - shore(x) > -112 || !free(x, z, 1.6)) return; const v = 0.85 + r() * 0.4; put(x, z, i % 3, v, r() * 6.28); C.addCircle(x, z, 0.24 * v); }); // avenue trees
  const O = new THREE.Object3D(), T = new THREE.Color();
  const grow = (t) => {
    const g = t.group = new THREE.Group(), many = (geo, m, list, tint, sink = 0, into = g) => { if (!list.length) return; const q = new THREE.InstancedMesh(geo, m, list.length); list.forEach(([, x, z, s, a], i) => { O.position.set(x, plan.ground(x, z) - sink * s, z); O.rotation.set(0, a, 0); O.scale.setScalar(s); O.updateMatrix(); q.setMatrixAt(i, O.matrix); if (tint) q.setColorAt(i, tint(x, z)); }); q.castShadow = q.receiveShadow = true; q.computeBoundingSphere(); into.add(q); }, of = (k) => t.list.filter((q) => q[0] === k);
    const leafy = (x, z) => { const v = 0.85 + (Math.abs(x + z * 3) % 40) / 110; return T.setRGB(v * (0.95 + (Math.abs(x) % 30) / 90), v, v * 0.94); }; const full = t.full = new THREE.Group(), side = t.side = new THREE.Group();
    for (const k of [0, 1, 2]) { many(trees[k].crown, mats.leaves, of(k), leafy, 0.1, full); many(trees[k].trunk, mats.bark, of(k), null, 0.1, full); many(trees[k].side, mats.leaves_far, of(k), leafy, 0.1, side); } side.children.forEach((q) => { q.castShadow = false; }); g.add(full, side); many(bush, mats.leaves, of(3), leafy, 0.05); for (const k of [0, 1]) { many(palms[k].crown, palmLeaf, of(4 + k)); many(palms[k].trunk, palmBark, of(4 + k)); } for (const k of [0, 1]) many(stones[k], stoneMat, of(6).filter((q) => (Math.abs(q[1]) & 1) === k), null, 0.25);
    group.add(g);
  };
  const shed = (t) => { group.remove(t.group); t.group.traverse((m) => m.dispose?.()); t.group = null; };

  // Grass blades round the player's feet
  const blades = new THREE.InstancedMesh((() => { const g = new Mesher(); for (let k = 0; k < 3; k++) { const a = k * 1.047, c = Math.cos(a) * 0.55, s = Math.sin(a) * 0.55; g.quad([-c, 0, -s], [c, 0, s], [c, 0.42, s], [-c, 0.42, -s], [0, 0, 1, 0, 1, 1, 0, 1]); } const m = g.mesh(null).geometry; m.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12 * 3).fill(1), 3)); const n = m.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return m; })(), mats.blades, 2600); blades.frustumCulled = false; blades.receiveShadow = true; blades.count = 0; group.add(blades); let bx = 1e9, bz = 1e9;
  const mow = (x, z) => { if (Math.hypot(x - bx, z - bz) < 5) return; bx = x; bz = z; let n = 0; const G = 0.78, R = 22; for (let i = Math.floor((x - R) / G); i < (x + R) / G; i++) for (let j = Math.floor((z - R) / G); j < (z + R) / G; j++) { const a = noise(i * 1.37 + 0.5, j * 1.91 + 0.5), b = noise(i * 2.71 + 9.5, j * 0.77 + 4.5), px = (i + a) * G, pz = (j + b) * G; if (n >= 2600 || Math.hypot(px - x, pz - z) > R || noise(px / 6, pz / 6) < 0.24 || !free(px, pz, 1.3) || pz - shore(px) > -116) continue; const s = 0.42 + a * 0.62; O.position.set(px, plan.ground(px, pz) - 0.03, pz); O.rotation.set(0, b * 6.28, 0); O.scale.set(s, s * (0.7 + b * 0.8), s); O.updateMatrix(); blades.setMatrixAt(n, O.matrix); blades.setColorAt(n++, T.setRGB(0.72 + noise(px / 19, pz / 19) * 0.6, 0.95 + a * 0.25, 0.75)); } blades.count = n; blades.instanceMatrix.needsUpdate = true; if (blades.instanceColor) blades.instanceColor.needsUpdate = true; };

  // The city as seen from the hills: plain blocks, one for each building
  const city = new Mesher(), tint = []; { const q = rng(4), PAL = ['#cfc4ae', '#d8d3c8', '#c2917a', '#b9beb9', '#cdb385', '#a5ad95', '#b89286', '#c6c9ca'].map((c) => new THREE.Color(c)); for (const t of data.tiles) for (const b of t.build) { const c = PAL[Math.floor(q() * 8)], n = b.p.length / 2, h = b.f * 3.2 + 0.6, P = (i) => [b.p[(i % n) * 2] / 100, b.p[(i % n) * 2 + 1] / 100], s = city.p.length / 3; for (let i = 0; i < n; i++) { const u = P(i), v = P(i + 1); if (Math.hypot(u[0] - v[0], u[1] - v[1]) < 2) continue; city.quad([v[0], 0, v[1]], [u[0], 0, u[1]], [u[0], h, u[1]], [v[0], h, v[1]], [0, 0, 0, 0, 0, 0, 0, 0]); } const f = THREE.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new THREE.Vector2(...P(i))), []), k = city.p.length / 3; for (let i = 0; i < n; i++) { const u = P(i); city.p.push(u[0], h, u[1]); city.n.push(0, 1, 0); city.u.push(0, 0); } for (const [a, d, e] of f) { const [A, D, E] = [P(a), P(d), P(e)], w = (D[0] - A[0]) * (E[1] - A[1]) - (D[1] - A[1]) * (E[0] - A[0]); w > 0 ? city.i.push(k + a, k + e, k + d) : city.i.push(k + a, k + d, k + e); } for (let i = s; i < city.p.length / 3; i++) tint.push(c.r, c.g, c.b); } }
  const skyline = city.mesh(patch(std({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 6 }), WORLD, [['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;'], ['#include <color_fragment>', '#include <color_fragment>\n float wx = abs(vWn.x) > abs(vWn.z) ? vWp.z : vWp.x; if (vWn.y < .5) diffuseColor.rgb *= mix(1., .3, step(.35, fract(wx / 3.2)) * step(.3, fract(vWp.y / 3.2)) * step(fract(vWp.y / 3.2), .78)); else diffuseColor.rgb = vec3(.42, .4, .37);'], ['#include <fog_fragment>', FAR_FOG]])); skyline.geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); skyline.receiveShadow = false; group.add(skyline);

  // Too far out: the edge of the world is steep hills on three sides and open sea on the fourth
  C.addPolygon([[X0 + 70, Z0 + 70], [X0 + (NX - 1) * CELL - 70, Z0 + 70], [X0 + (NX - 1) * CELL - 70, 1700], [X0 + 70, 1700]], 60);

  const { cull, heightAt, footAt } = world, onGround = (x, z) => plan.strip(x, z) || !plan.inTown(x, z) || !!plan.pad(x, z);
  return Object.assign(world, {
    sea: SEA, plan, land: group, extra: [],
    // The large shape of the ground, without kerbs and speed breakers
    baseAt(x, z) { for (const e of this.extra) { const h = e(x, z); if (h !== undefined) return h; } return onGround(x, z) ? plan.height(x, z) : 0; },
    heightAt(x, z) { for (const e of this.extra) { const h = e(x, z); if (h !== undefined) return h; } return onGround(x, z) ? plan.height(x, z) : heightAt.call(world, x, z); },
    footAt(x, z) { for (const e of this.extra) { const h = e(x, z); if (h !== undefined) return h; } return onGround(x, z) ? plan.height(x, z) : footAt.call({ heightAt: (a, b) => heightAt.call(world, a, b) }, x, z); },
    flat: (x, z) => !plan.strip(x, z) && plan.inTown(x, z),
    onRoad(x, z) { const s = plan.strip(x, z); if (s) return s.s.road && s.e < 0; return plan.inTown(x, z) && heightAt.call(world, x, z) < 0.115 && this.footAt(x, z) < 0.115; },
    waterAt: (x, z) => (z < 1290 ? 0 : Math.max(0, SEA - plan.ground(x, z))),
    // 0 road or paving, 1 sand, 2 grass and earth
    surfaceAt(x, z) { if (!onGround(x, z)) return 0; const s = plan.strip(x, z); if ((s && s.e < 0.3) || plan.pad(x, z)) return 0; return z - shore(x) > -116 ? 1 : 2; },
    // How far out of town: 0 in the streets, 1 in the open country
    open: (x, z) => ease(10, 170, plan.town(x, z)),
    cull(x, z, far, near, y = 0) {
      cull.call(world, x, z, Math.min(far, 380), near); const o = this.open(x, z), wide = far * (1 + 0.5 * o); for (const p of parts) { const d = Math.hypot(p.x - x, p.z - z); p.near.visible = d < 520 && (o > 0 || p.hi > 16); p.far.visible = d >= 520 && (o > 0.02 || p.hi > 24); }
      for (const p of roads) p.g.visible = Math.hypot(p.x - x, p.z - z) < (p.city ? near + 110 : wide * 1.6 + 80); sea.visible = z > 400 || y > 25 || o > 0.5; skyline.visible = o > 0.02 || y > 12; mow(x, z); blades.visible = o > 0;
      let one = false; for (const t of tiles.values()) { const d = Math.hypot(Math.max(t.i * TILE - x, 0, x - (t.i + 1) * TILE), Math.max(t.j * TILE - z, 0, z - (t.j + 1) * TILE)); if (d < wide && !t.group && !one) { grow(t); one = true; } else if (t.group) { if (d > wide + 160) shed(t); else { t.group.visible = d < wide; t.full.visible = d < (near < 100 ? 20 : 58); t.side.visible = !t.full.visible; } } }
    },
  });
}
