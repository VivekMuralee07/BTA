import * as THREE from 'three';

const FILES = ['asphalt', 'asphalt_n', 'pavers', 'pavers_n', 'dirt', 'dirt_n', 'grass', 'bark', 'plaster', 'facade', 'facade_n', 'facade_o', 'signs', 'leaves', 'blossom', 'litter', 'mural', 'sky', 'env'];
const DATA = /_[no]$/;

export async function loadTextures(onProgress) {
  const loader = new THREE.TextureLoader(), out = {}; let done = 0;
  await Promise.all(FILES.map(async (f) => {
    const t = out[f] = await loader.loadAsync(`tex/${f}.webp`);
    if (!DATA.test(f)) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    onProgress(++done / FILES.length);
  }));
  for (const k of ['sky', 'env']) { out[k].generateMipmaps = false; out[k].minFilter = THREE.LinearFilter; out[k].wrapT = THREE.ClampToEdgeWrapping; }
  out.env.mapping = THREE.EquirectangularReflectionMapping;
  return out;
}

function patch(m, vertex, fragment, uniforms = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    for (const [a, b] of vertex) s.vertexShader = s.vertexShader.replace(a, b);
    for (const [a, b] of fragment) s.fragmentShader = s.fragmentShader.replace(a, b);
  };
  m.customProgramCacheKey = () => JSON.stringify([vertex, fragment]);
  return m;
}
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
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
  diffuseColor.rgb *= gc * vec3(${tint.rgb}) * clamp(.75 + .25 * gm / gk, .85, 1.15);`]]);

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
    signs: std({ map: t.signs, roughness: 0.45 }),
    mural: std({ map: t.mural, roughness: 0.8 }),
    bark: std({ map: t.bark, roughness: 1, color: '#e6dccf' }),
    litter: std({ map: t.litter, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    gate: std({ map: gateTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 }),
    wall_plain: std({ color: '#1b1c1e', roughness: 0.55 }),
    wire: new THREE.LineBasicMaterial({ color: 0x17191b }),
  };
  // Buildings: the atlas gives windows and doors; wall paint comes from the
  // vertex colour, with scanned plaster and rain streaks over it.
  const worldV = [['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;'], ['#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normal;']];
  const weather = `
    float wu = abs(vWn.x) > abs(vWn.z) ? vWp.z : vWp.x;
    float wp = texture2D(plaster, vec2(wu, vWp.y) / 4.3).g / .36;
    float ws = texture2D(plaster, vec2(wu * .31, vWp.y * .021)).g / .36;
    vec3 wall = vColor.rgb * mix(1., wp * wp, .55) * mix(1., ws * ws * ws, .5) * mix(vec3(.6, .54, .48), vec3(1.), smoothstep(-.2, 1.5, vWp.y));`;
  const plaster = { plaster: { value: t.plaster } }, head = ['#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform sampler2D plaster;'];
  m.facade = patch(std({ map: t.facade, normalMap: t.facade_n, roughnessMap: t.facade_o, metalnessMap: t.facade_o, roughness: 1, metalness: 1, vertexColors: true }),
    worldV, [head, ['#include <color_fragment>', `${weather} diffuseColor.rgb *= mix(vec3(1.), wall, texture2D(roughnessMap, vMapUv).r);`]], plaster);
  m.wall = patch(std({ vertexColors: true }), worldV, [head, ['#include <color_fragment>', `${weather} diffuseColor.rgb *= wall;`]], plaster);
  // Vehicles and poles: pure white vertices take the per-copy paint colour.
  m.painted = patch(std({ vertexColors: true, roughness: 0.38, metalness: 0.12 }), [['#include <color_vertex>', `
    vColor = vec4(color.rgb, 1.);
    #ifdef USE_INSTANCING_COLOR
      if (min(color.r, min(color.g, color.b)) > .999) vColor.rgb = instanceColor.rgb;
    #endif`]], []);
  const foliage = (map) => patch(std({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 }), [],
    [['#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;']]);
  m.leaves = foliage(t.leaves); m.blossom = foliage(t.blossom);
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
