import * as THREE from 'three';
import { patch, std } from './materials.js';

// Places the player can walk into. Each comes from Blender (tools/blender/venue.py)
// with its light already worked out: a light map for walls and floors, and light
// stored at the corners of everything else. Files load when the player comes near.
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// at: middle of the front. gain: how bright the stored light is shown. room: light on people inside
export const PLACES = [
  { name: 'pub', title: 'The Tipsy Banyan', kind: 'Pub', at: [23.63, 37.14], out: [-1, 0.02], y: 0.17, gain: 6.8, room: [1.15, 0.94, 0.78], colour: '#c77dff', go: [9.5, 37.5] },
  { name: 'mall', title: 'Namma Bazaar', kind: 'Mall', at: [100, 628], out: [-1, 0], y: 0.15, gain: 1.12, room: [0.95, 0.93, 0.9], colour: '#ffd23f', go: [80, 628] },
  { name: 'shack', title: 'Ale & Alegalu', kind: 'Beach', at: [146, 1322], out: [0, 1], y: 0.13, gain: 1, colour: '#4cc9f0', go: [196, 1278] },
  { name: 'stall', title: 'Gudda Chai', kind: 'Viewpoint', at: [869, -2250], out: [0, 1], gain: 1, colour: '#80ed99', go: [850, -2240] },
];

// The city building where the pub goes makes way for it
export function clearSite(map) {
  const p = PLACES[0], s = -p.out[0], f = (x, z, front = 1.6) => { const u = (x - p.at[0]) * s, v = Math.abs(z - p.at[1]); return u > -front && u < 23.5 && v < 8.6; };
  for (const t of map.tiles) { t.build = t.build.filter((b) => b.s !== 29594); if (Math.abs(t.i) > 1 || Math.abs(t.j) > 1) continue;
    for (const k of ['wall', 'fence', 'door']) t[k] = t[k].filter((l) => { const o = k === 'wall' ? l.slice(1) : l; return !f((o[0] + o[2]) / 200, (o[1] + o[3]) / 200); }); for (const k of ['tree', 'prop', 'park', 'gate', 'board']) t[k] = t[k].filter(([x, z]) => !f(x / 100, z / 100, k === 'tree' ? 10 : 4)); }
}

const loader = new THREE.TextureLoader(), scans = new Map();
const scan = (name, data) => { const k = name; if (!scans.has(k)) scans.set(k, loader.loadAsync(`venues/${k}.webp`).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!data) t.colorSpace = THREE.SRGBColorSpace; return t; })); return scans.get(k); };
const picture = async (name, flip = true, wrap) => { const t = new THREE.TextureLoader(); const p = await t.loadAsync(`venues/${name}.webp`); p.colorSpace = THREE.SRGBColorSpace; p.flipY = flip; p.anisotropy = 4; if (wrap) p.wrapS = THREE.RepeatWrapping; p.needsUpdate = true; return p; };

async function read(name) {
  const r = await fetch(`venues/${name}.bin`); if (!r.ok) throw new Error(`${name} did not load`); let b = await r.arrayBuffer(); const m = new Uint8Array(b, 0, 2);
  if (m[0] === 0x1f && m[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); // some servers unpack it on the way
  const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n; return { head, get: ([o, c], T) => new T(b, at + o, c) };
}

export class Venues {
  constructor(world, scene, sound) { Object.assign(this, { world, scene, sound }); this.list = PLACES.map((p) => this.#place(p)); }
  #place(p) {
    const W = this.world, y = p.y ?? W.plan.pad(...p.at).y + 0.03, yaw = Math.atan2(...p.out), s = Math.sin(yaw), c = Math.cos(yaw);
    return { ...p, y, yaw, toWorld: (x, z) => [p.at[0] + x * c + z * s, p.at[1] - x * s + z * c], toLocal: (x, z) => { const a = x - p.at[0], b = z - p.at[1]; return [a * c - b * s, a * s + b * c]; }, state: 'far', group: null };
  }
  near(x, z, r) { return this.list.filter((v) => Math.hypot(v.at[0] - x, v.at[1] - z) < r); }
  // Inside which closed room is this, if any
  within(x, z, m = 0) { for (const v of this.list) { if (!v.head || v.head.info.open) continue; const [a, b] = v.toLocal(x, z), i = v.head.info; if (Math.abs(a) < i.w + m && b < m && -b < i.d + m) return v; } return null; }
  room(x, z) { const v = this.within(x, z); return v ? v.room : null; }

  // Once a picture: fetch what is near, show what can be seen
  update(x, z, low) {
    let one = false; for (const v of this.list) { if (v.site) continue; const d = Math.hypot(v.at[0] - x, v.at[1] - z); if (d < 260 && v.state === 'far') { v.state = 'loading'; this.#load(v).catch((e) => { console.warn(e); v.state = 'far'; v.again = performance.now(); }); } if (v.group) { v.group.visible = d < (v.name === 'mall' ? 420 : 300); if (v.inner) v.inner.visible = d < (v.name === 'mall' ? 130 : 60); } one ||= d < 60; } return one;
  }

  place(p) { return this.#place(p); }
  // Reads the file and makes everything there is to see, standing at the origin
  async build(name, gain) {
    const { head, get } = await read(name), I = head.info, group = new THREE.Group(), inner = new THREE.Group(), v = { name }; group.add(inner);
    const geometry = (g, light) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(get(g.pos, Int16Array), 3)); o.setAttribute('normal', new THREE.BufferAttribute(get(g.nor, Int8Array), 3, true)); if (light) o.setAttribute('uv1', new THREE.BufferAttribute(get(g.uv1, Uint16Array), 2, true)); return o; };
    const lightMap = head.arch.length ? await picture(`${v.name}_light`) : null, mirror = lightMap ? await picture(`${v.name}_pano`) : null; if (lightMap) lightMap.channel = 1; if (mirror) mirror.mapping = THREE.EquirectangularReflectionMapping;
    for (const g of [...head.arch, ...head.ext]) {
      const o = geometry(g, !g.ext); o.setAttribute('uv', new THREE.BufferAttribute(get(g.uv, Float32Array), 2)); o.setIndex(new THREE.BufferAttribute(get(g.idx, g.big ? Uint32Array : Uint16Array), 1));
      const file = g.tex + (g.grey ? '_g' : ''), map = await scan(file), color = new THREE.Color(...g.col).multiplyScalar(g.lift); let m;
      if (g.ext) m = std({ map, color, normalMap: await scan(`${g.tex}_n`, true), roughness: 0.85 });
      else {
        m = new THREE.MeshBasicMaterial({ map, color, lightMap, lightMapIntensity: Math.PI * head.light * gain, fog: false }); // the room carries its own light
        if (g.shine) { m.envMap = mirror; m.combine = THREE.AddOperation; m.reflectivity = g.shine * 0.55 * gain; patch(m, [['#include <common>', '#include <common>\nvarying float vUp;'], ['#include <fog_vertex>', '#include <fog_vertex>\nvUp = normalize(cameraPosition - (modelMatrix * vec4(transformed, 1.)).xyz).y;']], [['#include <common>', '#include <common>\nvarying float vUp;'], ['#include <envmap_fragment>', THREE.ShaderChunk.envmap_fragment.replace('envColor.xyz * specularStrength * reflectivity', 'envColor.xyz * reflectivity * (.06 + .94 * pow(1. - clamp(vUp, 0., 1.), 4.))')]]); if (g.mat !== 'floor') m.reflectivity *= 0.7; }
      }
      const e = new THREE.Mesh(o, m); e.scale.setScalar(0.002); e.castShadow = true; e.receiveShadow = !!g.ext; (g.ext ? group : inner).add(e);
    }
    if (head.props) {
      const p = head.props, o = geometry(p), idx = new Uint32Array(get(p.idx, Int32Array)); for (let i = 1; i < idx.length; i++) idx[i] += idx[i - 1]; o.setAttribute('uv', new THREE.BufferAttribute(get(p.uv, Uint16Array), 2, true)); o.setAttribute('color', new THREE.BufferAttribute(get(p.col, Uint8Array), 3, true));
      const map = await picture(`${v.name}_props`, false), k = I.open ? 1 : head.plight * gain, square = [['#include <color_vertex>', 'vColor = vec4(color.rgb * color.rgb, 1.);']], m = patch(I.open ? std({ map, vertexColors: true, roughness: 0.75 }) : new THREE.MeshBasicMaterial({ map, vertexColors: true, color: new THREE.Color(k, k, k), fog: false }), square, []);
      const pos = o.attributes.position.array; let from = 0; for (const n of p.parts) { // one block per patch of floor, so that only those in view are drawn
        const q = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv', 'color']) q.setAttribute(a, o.attributes[a]); q.setIndex(new THREE.BufferAttribute(idx.subarray(from, from + n), 1)); const b = new THREE.Box3(), t = new THREE.Vector3(); for (let i = from; i < from + n; i++) b.expandByPoint(t.fromArray(pos, idx[i] * 3)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); from += n;
        const e = new THREE.Mesh(q, m); e.scale.setScalar(0.002); e.castShadow = !!I.open; e.receiveShadow = !!I.open; (I.open ? group : inner).add(e);
      }
    }
    if (head.glass.length) { const p = [], n = []; for (const q of head.glass) for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...q[i]); n.push(0, 0, 1); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); group.add(new THREE.Mesh(o, std({ color: '#9fb4b8', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.6, side: THREE.DoubleSide, depthWrite: false }))); }
    if (head.signs.length) (I.up || I.vault || I.door !== undefined ? inner : group).add(signs(head.signs, gain)); return { head, group, inner };
  }
  // Puts a finished place where it belongs, with its walls, furniture and floor for the physics
  settle(v, { head, group, inner }) {
    const I = head.info, W = this.world; group.position.set(v.at[0], v.y, v.at[1]); group.rotation.y = v.yaw; if (!v.solid) { v.solid = true;
    // Walls, furniture and floor for the physics. Everything stands on the floor of the place
    const C = W.collision, w = v.toWorld; for (const s of head.solid) if (s[0] === 'c') C.addCircle(...w(s[1], s[2]), s[3], s[4], s[5]); else C.addPolygon(s[1].map((q) => w(...q)), s[2], s[3]); }
    if (!I.open && !v.site) W.extra.push((x, z) => { const [a, b] = v.toLocal(x, z); return Math.abs(a) < I.w + 0.3 && b < 0.35 && -b < I.d + 0.3 ? v.y : undefined; });
    const w = v.toWorld; v.spots = head.spots.map((s) => { const [x, z] = w(s.x, s.z); return { ...s, x, z, yaw: v.yaw + s.yaw, y: s.drop ? W.footAt(x, z) : v.y + (s.lv ? I.up : 0), t: s.tx === undefined ? null : [...w(s.tx, s.tz)] }; }); v.folk = head.folk.map((s) => { const [x, z] = w(s.x, s.z); return { ...s, x, z, yaw: v.yaw + s.yaw }; });
    Object.assign(v, { head, group, inner, state: 'here' }); this.scene.add(group); group.updateMatrixWorld(true); this.onReady?.(v);
  }
  async #load(v) { this.settle(v, await this.build(v.name, v.gain)); }
}

// All lettering of a place on one picture
const LOOKS = [['#20262b00', '#2b2622', 'normal'], ['#1b130d00', '#ffd98a', 'glow'], ['#0b0b0b', '#ff4f6b', 'glow'], ['#0d3b22', '#ffffff', 'score'], ['#2b1a1400', '#ffb938', 'glow'], ['#15181b', '#fff4dc', 'glow'], ['#20262b', '#ffcf70', 'glow'], ['#2a1a10', '#ffe9c0', 'normal']];
function signs(list, gain) {
  const H = 96, c = document.createElement('canvas'), g = c.getContext('2d'), rows = Math.max(1, list.length); c.width = 1024; c.height = Math.min(2048, rows * H); const p = [], u = [], i = [], n = [], col = [];
  list.forEach((s, k) => {
    const [bg, ink, how] = LOOKS[s.style], y = k * H, w = Math.min(1024, Math.round(H * s.w / s.h)); g.save(); g.beginPath(); g.rect(0, y, w, H); g.clip(); g.fillStyle = bg; g.fillRect(0, y, w, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (how === 'score') { g.fillStyle = '#1d7a3f'; g.fillRect(0, y, w, H); g.fillStyle = '#c9a66b'; g.fillRect(w * 0.44, y + 26, w * 0.12, 60); g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.42, y + 40, 4, 0, 7); g.arc(w * 0.62, y + 58, 4, 0, 7); g.fill(); g.fillStyle = '#0a1a2ccc'; g.fillRect(0, y + 72, w, 24); g.fillStyle = '#fff'; g.font = '700 15px system-ui'; g.fillText('BLR 187/4   (18.2)', w / 2, y + 85); }
    else { let z = 74; do g.font = `800 ${z}px Georgia, serif`; while (g.measureText(s.text).width > w * 0.93 && (z -= 2) > 12); g.fillStyle = ink; if (how === 'glow') { g.shadowColor = ink; g.shadowBlur = 9; } g.fillText(s.text, w / 2, y + H / 2 + 3); }
    g.restore(); const a = Math.cos(s.yaw), b = Math.sin(s.yaw), m = p.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(s.x + a * e * s.w / 2, s.y + f * s.h / 2, s.z - b * e * s.w / 2); n.push(b, 0, a); u.push((e + 1) / 2 * w / 1024, 1 - (y + (1 - f) / 2 * H) / c.height); const q = how === 'normal' ? 0.85 : 1.25; col.push(q, q, q); } i.push(m, m + 1, m + 2, m, m + 2, m + 3);
  });
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setIndex(i); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(o, new THREE.MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}
export { ease };
