import * as THREE from 'three';
import { contactMaterial } from '../contact.js';
import { SIDE } from './trees.js';
import { STYLES, bodySkin, bodyMaterial } from './bodywork.js';
import { U, share } from './weather.js';

const FILES = ['asphalt', 'asphalt_n', 'pavers', 'pavers_n', 'dirt', 'dirt_n', 'grass', 'trunk', 'trunk_n', 'trees', 'trees_n', 'blades', 'plaster', 'facade', 'facade_n', 'facade_o', 'signs', 'litter', 'mural', 'sky', 'env', 'sky_evening', 'env_evening', 'sky_night', 'env_night', 'sky_rain', 'env_rain', 'grid', 'sand', 'hill', 'rock', 'rock_n', 'boards'];
const DATA = /_[no]$/;

export async function loadTextures(onProgress) {
  const loader = new THREE.TextureLoader(), out = {}; let done = 0;
  await Promise.all(FILES.map(async (f) => {
    const t = out[f] = await loader.loadAsync(`tex/${f}.webp`);
    if (!DATA.test(f) && f !== 'grid') t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    onProgress(++done / FILES.length);
  }));
  for (const k of FILES) if (/^(sky|env)/.test(k)) { const t = out[k]; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapT = THREE.ClampToEdgeWrapping; if (k[0] === 'e') t.mapping = THREE.EquirectangularReflectionMapping; }
  const g = out.grid; g.flipY = false; g.generateMipmaps = false; g.minFilter = THREE.LinearFilter; g.wrapS = g.wrapT = THREE.ClampToEdgeWrapping; g.needsUpdate = true;
  return out;
}

export function patch(m, vertex, fragment, uniforms = {}) {
  m.onBeforeCompile = (s) => {
    share(s); Object.assign(s.uniforms, uniforms);
    for (const [a, b] of vertex) s.vertexShader = s.vertexShader.replace(a, b);
    for (const [a, b] of fragment) s.fragmentShader = s.fragmentShader.replace(a, b);
  };
  m.customProgramCacheKey = () => JSON.stringify([vertex, fragment]);
  return m;
}
export const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
const nor = (v) => new THREE.Vector2(v, v);

// Mixes the texture with a turned, larger copy of itself and slow light-dark
// drift, so large areas do not show a repeating pattern.
const ground = (o, tint) => patch(std(o), [], [['#include <map_fragment>', `
  vec3 ga = texture2D(map, vMapUv).rgb, gb = texture2D(map, vMapUv.yx * vec2(-.37, .37) + .31).rgb;
  float gn = texture2D(map, vMapUv * .061 + .7).g, gm = texture2D(map, vMapUv.yx * .017).g;
  float gk = ${tint.mid};
  vec3 gc = mix(ga, gb, smoothstep(gk * .85, gk * 1.15, gn) * ${tint.mix});
  gc = mix(gc, vec3(dot(gc, vec3(.33))), ${tint.grey});
  gc = mix(gc, vec3(gk), ${tint.calm});
  diffuseColor.rgb *= gc * vec3(${tint.rgb}) * clamp(.75 + .25 * gm / gk, .85, 1.15);`], ['#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * clamp(.62 + .4 * gm / gk, .6, 1.1);']]);

export function makeMaterials(t) {
  const tile = (tex) => tex;
  const m = {
    asphalt: ground({ map: tile(t.asphalt), normalMap: t.asphalt_n, normalScale: nor(0.55), roughness: 0.86 }, { mid: '.1', mix: '.6', rgb: '.8,.79,.8', grey: '.6', calm: '.34' }),
    foot: ground({ map: t.pavers, normalMap: t.pavers_n, normalScale: nor(0.9), roughness: 0.92 }, { mid: '.15', mix: '0.', rgb: '1.25,1.28,1.32', grey: '.55', calm: '0.' }),
    plot: ground({ map: t.dirt, normalMap: t.dirt_n, normalScale: nor(0.7), roughness: 1 }, { mid: '.09', mix: '.6', rgb: '1.75,1.62,1.45', grey: '.78', calm: '.35' }),
    green: ground({ map: t.grass, roughness: 1 }, { mid: '.13', mix: '.6', rgb: '.75,1.,.7', grey: '0.', calm: '0.' }),
    kerb: std({ map: kerbTexture('#d8d4c8', '#2c2d2e'), roughness: 0.9 }),
    median: std({ map: kerbTexture('#e0b21c', '#232425'), roughness: 0.85 }),
    marks: std({ map: paintTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.7 }),
    fence: std({ map: fenceTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 }),
    signs: std({ map: t.signs, roughness: 0.45, emissive: 0xffffff, emissiveMap: t.signs, emissiveIntensity: 0 }),
    mural: std({ map: t.mural, roughness: 0.8 }),
    bark: std({ map: t.trunk, normalMap: t.trunk_n, normalScale: nor(1.1), vertexColors: true, roughness: 1, color: '#fff3e4' }),
    litter: std({ map: t.litter, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    gate: std({ map: gateTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 }),
    wall_plain: std({ color: '#1b1c1e', roughness: 0.55 }),
    boards: std({ map: t.boards, roughness: 0.85 }), rail: std({ color: '#a9aeb0', roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide }),
    wear: std({ map: wearTexture(), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    dust: std({ map: dustTexture(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    wire: new THREE.LineBasicMaterial({ color: 0x17191b }),
  };
  // Buildings: the atlas gives windows and doors; wall paint comes from the
  // vertex colour, with scanned plaster and rain streaks over it.
  const worldV = [['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;'], ['#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normal;']];
  const weather = `
    float wu = abs(vWn.x) > abs(vWn.z) ? vWp.z : vWp.x;
    float wp = texture2D(plaster, vec2(wu, vWp.y) / 4.3).g / .36;
    float ws = texture2D(plaster, vec2(wu * .31, vWp.y * .021)).g / .36;
    vec3 wall = vColor.rgb * mix(1., wp * wp, .55) * mix(1., ws * ws * ws, .5) * mix(vec3(.6, .54, .48), vec3(1.), smoothstep(-.2, 1.5, vWp.y));
    { float fy = (vWp.y - .13) / 3.2, ff = fract(fy), run = texture2D(plaster, vec2(wu * .83 + 3.1, .37 + floor(fy) * .23)).g / .36; // soot and rain marks under every ledge
      wall *= 1. - (abs(vWn.y) < .5 ? .34 * smoothstep(.55, 1., ff) * smoothstep(.75, 1.25, run) + .2 * smoothstep(.93, 1., ff) : 0.); wall = mix(wall, vec3(dot(wall, vec3(.33))) * vec3(.8, .86, .72), .3 * smoothstep(1.02, 1.35, run) * smoothstep(1.6, 0., vWp.y)); }`;
  const plaster = { plaster: { value: t.plaster } }, head = ['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform sampler2D plaster;'];
  // Windows: the room behind the glass shifts as you pass, and has its light on in the evening
  m.facade = patch(std({ map: t.facade, normalMap: t.facade_n, roughnessMap: t.facade_o, metalnessMap: t.facade_o, roughness: 1, metalness: 1, vertexColors: true }),
    [[worldV[0][0], `${worldV[0][1]} attribute float lit; varying float vLit;`], [worldV[1][0], `${worldV[1][1]} vLit = lit;`]], [[head[0], `${head[1]} varying float vLit; vec3 inside_;`], ['#include <color_fragment>', `${weather}
    vec3 fm = texture2D(roughnessMap, vMapUv).rgb; float glass = smoothstep(.3, .14, fm.g) * smoothstep(.2, .4, fm.r) * (1. - smoothstep(.62, .8, fm.r)); vec2 cl = floor(vMapUv * vec2(4., 5.)); float fid = (4. - cl.y) * 4. + cl.x; inside_ = vec3(0.);
    if (glass > .01 && vFogDepth < 90.) { vec3 wv = normalize(vFogDir), wn = normalize(vWn); float sx = abs(wn.x) > abs(wn.z) ? -wv.z * sign(wn.x) : wv.x * sign(wn.z), face = max(.25, -dot(wv, wn)); vec2 q = vMapUv + clamp(vec2(sx, wv.y) / face, -1.3, 1.3) * .42 / 3.2 * vec2(.25, .2); vec3 qm = texture2D(roughnessMap, q).rgb; float in_ = (floor(q * vec2(4., 5.)) == cl ? 1. : 0.) * smoothstep(.3, .14, qm.g) * step(qm.r, .7); diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, q).rgb * .92, glass * in_ * .8); }
    float shop = fid == 8. || fid == 14. || fid == 16. || fid == 17. ? glass : fid == 10. ? 1. - smoothstep(.3, .7, fm.r) : 0.; inside_ = diffuseColor.rgb * (shop * 1.9 + glass * (1. - shop) * 1.5) * vLit; if (shop < .1) inside_ = mix(inside_, vec3(dot(inside_, vec3(.4))) + .03 * glass * vLit, .4) * mix(vec3(1.25, .85, .5), vec3(.85, .97, 1.1), step(.72, fract(vLit * 37.)));
    diffuseColor.rgb *= mix(vec3(1.), wall, mix(fm.r, fm.r * .4, glass)); diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .47, .5), glass * step(shop, .1));`], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += inside_ * (.12 * step(.5, shop) + night * 1.05);']], plaster);
  m.wall = patch(std({ vertexColors: true }), worldV, [head, ['#include <color_fragment>', `${weather} diffuseColor.rgb *= wall;`]], plaster);
  // Vehicles and poles: pure white vertices take the per-copy paint colour.
  m.painted = patch(std({ vertexColors: true, roughness: 0.38, metalness: 0.12 }), [['#include <color_vertex>', `
    vColor = vec4(color.rgb, 1.);
    #ifdef USE_INSTANCING_COLOR
      if (min(color.r, min(color.g, color.b)) > .999) vColor.rgb = instanceColor.rgb;
    #endif`]], []);
  m.time = U.clock; m.contact = contactMaterial();
  // Leaves sway a little and let the sun shine through them
  // extra: more changes to the shader. normals: relief for the leaves
  const foliage = (map, extra = [], normals = null, vertex = []) => patch(std({ map, normalMap: normals, normalScale: nor(0.75), alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: 0.72 }), [['#include <common>', '#include <common>\nuniform float time;'], ...vertex, ...(vertex.length ? [] : [['#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    float wp = time * 1.4 + instanceMatrix[3].x * .3 + position.x; transformed.xz += vec2(sin(wp), cos(wp * .83)) * .035 * min(2., position.y * .4);
  #endif`]])],
    [['#include <normal_fragment_begin>', `float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;
  #ifdef USE_NORMALMAP_TANGENTSPACE
    mat3 tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv);
  #endif`], ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.specularColor *= .35; material.specularF90 = .12;'], ...extra, ['#include <emissivemap_fragment>', `#ifdef USE_FOG
  totalEmissiveRadiance += diffuseColor.rgb * vec3(.85, 1.1, .3) * pow(max(dot(normalize(vFogDir), sunDir), 0.), 2.) * .8 * sunAmt;
#endif`]], { time: m.time });
  // In flower: the green of the same leaves becomes petals, the wood stays wood
  const petals = [['#include <map_fragment>', `#include <map_fragment>
  { float g = dot(diffuseColor.rgb, vec3(.25, .65, .1)); float k = smoothstep(.25, .5, 1. - sampledDiffuseColor.b / max(sampledDiffuseColor.g, .002)) * smoothstep(.8, .95, sampledDiffuseColor.g / max(sampledDiffuseColor.r, .002)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .34, .62) * (.1 + g * 4.2), k); }`]], leafy = [['#include <map_fragment>', '#include <map_fragment>\n  { float k = smoothstep(.25, .5, 1. - sampledDiffuseColor.b / max(sampledDiffuseColor.g, .002)) * smoothstep(.8, .95, sampledDiffuseColor.g / max(sampledDiffuseColor.r, .002)); diffuseColor.rgb *= mix(vec3(1.), vec3(.86, 1.3, .46), k); }']];
  // Bodies with drawn skins; the simpler vehicles use plain painted parts
  const skins = Object.fromEntries(Object.keys(STYLES).map((k) => [k, bodySkin(k)]));
  m.vehicle = { auto: m.painted, bike: m.painted, moto: m.painted, ...Object.fromEntries(Object.entries(skins).map(([k, s]) => [k, bodyMaterial(s, false)])) };
  // A material of its own for a vehicle the player drives, so its lamps work by themselves
  const mine = bodySkin('car', 'KA 03 NAMMA', 2);
  m.drivable = (kind, own) => (skins[kind] ? bodyMaterial(own ? mine : skins[kind], true) : m.painted);
  m.scar = std({ map: scarTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, roughness: 0.95 });
  m.leaves = foliage(t.trees, leafy, t.trees_n); m.blossom = foliage(t.trees, petals, t.trees_n); const lift = ['#include <alphatest_fragment>', 'diffuseColor.rgb *= vec3(1.35, 1.5, 1.2);\n#include <alphatest_fragment>']; m.leaves_far = foliage(t.trees, [...leafy, lift], null, SIDE); m.blossom_far = foliage(t.trees, [...petals, lift], null, SIDE); m.foliage = foliage; m.blades = foliage(t.blades, [['#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= vec3(.92, 1.2, .42) * mix(.4, 1.2, vMapUv.y);']]);
  // Night: lamps on, windows and signs lit. room: a lit room round the player
  m.night = (k) => { m.signs.emissiveIntensity = 1.15 * k; };
  m.beam = (x, y, z, s, c, k) => { U.beamPos.value.set(x, y, z); U.beamDir.value.set(s, -0.05, c, k); };
  m.room = (at, k, reach) => U.indoor.value.set(at?.[0] ?? 0, at?.[1] ?? 0, reach, at ? 1.7 * k : 0);
  return m;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function wear(g, w, h, n, colour, max) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${colour},${Math.random() * max})`; const s = 1 + Math.random() * 7; g.fillRect(Math.random() * w, Math.random() * h, s, s * 0.6); } }
const kerbTexture = (a, b) => canvasTexture(256, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 128, 64); g.fillStyle = b; g.fillRect(128, 0, 128, 64); wear(g, 256, 64, 900, '120,112,100', 0.55); });
const paintTexture = () => canvasTexture(128, 128, (g) => { g.fillStyle = 'rgba(232,228,214,.88)'; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'destination-out'; wear(g, 128, 128, 620, '0,0,0', 0.8); });
const fenceTexture = () => canvasTexture(128, 64, (g) => { g.fillStyle = '#6f777a'; for (let x = 4; x < 128; x += 16) g.fillRect(x, 4, 3, 60); g.fillRect(0, 4, 128, 5); g.fillRect(0, 54, 128, 3); });
const gateTexture = () => canvasTexture(256, 128, (g) => { g.strokeStyle = g.fillStyle = '#23282b'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 122); g.fillRect(124, 0, 8, 128); g.fillRect(0, 84, 256, 44); for (let x = 12; x < 256; x += 14) g.fillRect(x, 0, 4, 90); g.lineWidth = 3; for (let x = 32; x < 256; x += 64) { g.beginPath(); g.arc(x, 42, 20, 0, 7); g.stroke(); } });
// What tyres and oil do to a lane: two polished tracks and a dark drip line between them
const wearTexture = () => canvasTexture(128, 512, (g) => {
  const im = g.createImageData(128, 512), N = 23, q = Array.from({ length: N * 40 }, Math.random), at = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, v = (p, r) => q[(p % N) + (r % 40) * N]; return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < 512; y++) for (let x = 0; x < 128; x++) { const u = (x / 127 - 0.5) * 3, tyre = Math.exp(-(((Math.abs(u) - 0.76) / 0.2) ** 2)), oil = Math.exp(-((u / 0.24) ** 2)) * (0.35 + 0.9 * at(x / 9, y / 12.8) ** 2), n = 0.55 + 0.6 * at(x / 30 + 3, y / 12.8), k = (y * 128 + x) * 4; im.data[k] = 14; im.data[k + 1] = 13; im.data[k + 2] = 13; im.data[k + 3] = 255 * Math.min(0.5, (tyre * 0.24 + oil * 0.34) * n) * Math.min(1, (1.5 - Math.abs(u)) * 5); }
  g.putImageData(im, 0, 0);
});
// Dust, dry leaves and grit against a kerb; bottom edge is the kerb
const dustTexture = () => canvasTexture(1024, 128, (g) => {
  const im = g.createImageData(1024, 128), q = Array.from({ length: 4096 }, Math.random), at = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, v = (p, r) => q[((p % n) + r * 71) & 4095]; return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < 128; y++) for (let x = 0; x < 1024; x++) { const u = 1 - y / 127, n = at(x / 32, y / 40, 32) * 0.6 + at(x / 8, y / 9, 128) * 0.3 + Math.random() * 0.25, k = (y * 1024 + x) * 4, a = Math.max(0, 1 - u / (0.35 + n * 0.75)), c = 0.8 + Math.random() * 0.35; im.data[k] = 132 * c; im.data[k + 1] = 116 * c; im.data[k + 2] = 92 * c; im.data[k + 3] = 255 * Math.min(0.72, a ** 1.3 * 0.95); }
  g.putImageData(im, 0, 0); for (let i = 0; i < 90; i++) { const y = 127 - Math.random() ** 2 * 70; g.fillStyle = ['#6b5a34c0', '#7d6b2fc0', '#4e4a35c0', '#a08a50c0'][i % 4]; g.beginPath(); g.ellipse(Math.random() * 1024, y, 2 + Math.random() * 5, 1 + Math.random() * 1.8, Math.random() * 3, 0, 7); g.fill(); }
});
// Left: a square of newer tar. Middle: a cracked, sunken patch. Right: a drain cover.
const scarTexture = () => canvasTexture(768, 256, (g) => {
  g.clearRect(0, 0, 768, 256); let q = 11; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  g.fillStyle = 'rgba(24,25,27,.62)'; g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * 4, s = Math.floor(t) % 4, f = t % 1, j = r() * 5, [x, y] = [[18 + f * 220, 18 + j], [238 - j, 18 + f * 220], [238 - f * 220, 238 - j], [18 + j, 238 - f * 220]][s]; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.fill(); g.strokeStyle = 'rgba(8,8,9,.75)'; g.lineWidth = 5; g.stroke();
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '95,95,96' : '10,10,11'},${r() * 0.35})`; g.fillRect(24 + r() * 208, 24 + r() * 208, 2, 2); }
  g.save(); g.translate(384, 128); g.strokeStyle = 'rgba(8,8,9,.8)'; for (let i = 0; i < 17; i++) { let a = r() * 6.28, x = (r() - 0.5) * 90, y = (r() - 0.5) * 90; g.lineWidth = 1 + r() * 2.4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (r() - 0.5) * 1.5; x += Math.cos(a) * 17; y += Math.sin(a) * 17; if (Math.hypot(x, y) > 118) break; g.lineTo(x, y); } g.stroke(); } const s = g.createRadialGradient(0, 0, 10, 0, 0, 100); s.addColorStop(0, 'rgba(70,60,48,.5)'); s.addColorStop(1, 'rgba(70,60,48,0)'); g.fillStyle = s; g.fillRect(-120, -120, 240, 240); g.restore();
  g.fillStyle = 'rgba(120,116,108,.9)'; g.fillRect(560, 48, 160, 160); g.fillStyle = '#2c2d2f'; g.beginPath(); g.arc(640, 128, 66, 0, 7); g.fill(); g.strokeStyle = '#4a4c4e'; g.lineWidth = 4; g.beginPath(); g.arc(640, 128, 57, 0, 7); g.stroke(); g.fillStyle = '#54575a'; for (let x = -45; x <= 45; x += 15) for (let y = -45; y <= 45; y += 15) if (Math.hypot(x, y) < 50) g.fillRect(636 + x, 124 + y, 8, 8);
});
