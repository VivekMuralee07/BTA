import * as THREE from 'three';
import { share } from './weather.js';

// Realistic people and animals (Microsoft Rocketbox, MIT), many at once.
// Each clip is worked out once at start-up as one row of bone matrices per
// picture; the graphics chip then bends every body by itself, so a crowd costs
// about as much as standing statues.
export const CAST = { player: 0, men: [1, 2, 3, 4, 5], women: [6, 7, 8, 10], friend: 9, cow: 11, dog: 12, cop: 13, traffic: 14 };

export async function loadPeople(onProgress) {
  const buf = await (await fetch('people.bin')).arrayBuffer(), size = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))), base = 4 + size;
  const get = (Type, [at, n]) => new Type(buf, base + at, n), loader = new THREE.TextureLoader(); let done = 0;
  const clips = Object.fromEntries(Object.entries(head.clips).map(([k, c]) => [k, { ...c, rot: get(Int16Array, c.rot) }]));
  return Promise.all(head.people.map(async (p) => {
    const map = await loader.loadAsync(`people/${p.name}.webp`); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; onProgress(++done / head.people.length);
    const g = new THREE.BufferGeometry(), pos = get(Int16Array, p.pos), f = new Float32Array(pos.length); for (let i = 0; i < f.length; i++) f[i] = pos[i] / 10000;
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(get(Int8Array, p.nor), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(get(Uint16Array, p.uv), 2, true));
    g.setAttribute('boneId', new THREE.BufferAttribute(get(Uint8Array, p.bi), 4)); g.setAttribute('boneW', new THREE.BufferAttribute(get(Uint8Array, p.bw), 4, true)); g.setIndex(new THREE.BufferAttribute(get(Uint16Array, p.idx), 1));
    return { name: p.name, geo: g, ...(p.animal ? bakeAnimal(p) : bakePerson(p, clips, head.names)), map };
  }));
}

const M = () => new THREE.Matrix4(), Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function rig(p) {
  const bind = p.bones.map((b) => M().fromArray(b.m)), inv = bind.map((m) => m.clone().invert()), rot = bind.map((m) => Q().setFromRotationMatrix(m)), at = bind.map((m) => V().setFromMatrixPosition(m));
  const off = p.bones.map((b, i) => (b.up < 0 ? at[i].clone() : at[i].clone().applyMatrix4(inv[b.up])));
  return { bind, inv, rot, at, off, id: Object.fromEntries(p.bones.map((b, i) => [b.name, i])), up: p.bones.map((b) => b.up) };
}
// rows: list of { rot: [quaternion per bone], hip: position of the pelvis }
const ONE = V(1, 1, 1), TMP = M();
export function joints(r, { rot, root, hip }) { const pos = []; for (let i = 0; i < r.bind.length; i++) pos[i] = i === root ? hip : r.up[i] < 0 ? r.at[i] : r.off[i].clone().applyQuaternion(rot[r.up[i]]).add(pos[r.up[i]]); return pos; }
function writeRow(r, data, f, row) {
  const n = r.bind.length, pos = joints(r, row);
  for (let i = 0; i < n; i++) { const e = TMP.compose(pos[i], row.rot[i], ONE).multiply(r.inv[i]).elements, o = (f * n + i) * 12; for (let k = 0; k < 3; k++) { data[o + k * 4] = e[k]; data[o + k * 4 + 1] = e[4 + k]; data[o + k * 4 + 2] = e[8 + k]; data[o + k * 4 + 3] = e[12 + k]; } }
}
function toTexture(r, rows) {
  const n = r.bind.length, data = new Float32Array(rows.length * n * 12);
  rows.forEach((row, f) => writeRow(r, data, f, row));
  const t = new THREE.DataTexture(data, n * 3, rows.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
// Turn a bone so that it points a given way, bringing everything below it along
export function aim(r, rot, bone, child, dir) {
  const i = r.id[bone], c = r.id[child], now = r.off[c].clone().normalize().applyQuaternion(rot[i]), t = Q().setFromUnitVectors(now, dir.clone().normalize());
  const below = (k) => { while (k >= 0) { if (k === i) return true; k = r.up[k]; } return false; };
  rot.forEach((q, k) => { if (below(k)) q.premultiply(t); });
}

function bakePerson(p, clips, names) {
  const r = rig(p), s = p.female ? 'f_' : 'm_', pelvis = r.id.Pelvis, k = r.at[pelvis].y / clips[`${s}idle`].hip[1], rows = [], out = {}, order = p.bones.map((b) => names.indexOf(b.name));
  const read = (c, f) => { const hip = V(c.hip[f * 3], c.hip[f * 3 + 1], c.hip[f * 3 + 2] - c.speed * f / 30).multiplyScalar(k); return { root: pelvis, hip, rot: order.map((o, i) => (o < 0 ? r.rot[i].clone() : Q().fromArray(c.rot, (f * names.length + o) * 4).normalize())) }; };
  const LIST = ['idle', 'walk', 'run', 'phone', 'sit', 'sit2', 'dance', 'dance2', 'drink', 'clap', 'cheer'], more = Object.keys(clips).filter((q) => q.startsWith(s) && !LIST.includes(q.slice(2))).map((q) => q.slice(2)); // the Android game brings more
  for (const name of [...LIST, ...more]) {
    const c = clips[s + name] || clips[`m_${name}`]; out[name] = { at: rows.length, n: c.frames, speed: c.speed * k };
    for (let f = 0; f < c.frames; f++) rows.push(read(c, f));
  }
  const pose = (name, edit) => { const row = read(clips.m_sit, 0); edit(row.rot, row); out[name] = { at: rows.length, n: 1, speed: 0 }; rows.push(row); };
  const arms = (rot, wide, up, bend) => { for (const [q, x] of [['L', 1], ['R', -1]]) { aim(r, rot, `${q}_UpperArm`, `${q}_Forearm`, V(x * wide, -0.75, 0.62)); aim(r, rot, `${q}_Forearm`, `${q}_Hand`, V(x * bend, up, 1)); } };
  { const row = read(clips[`${s}idle`], 0); for (const [q, x] of [['L', 1], ['R', -1]]) { aim(r, row.rot, `${q}_UpperArm`, `${q}_Forearm`, V(x * 0.75, 0.55, 0.05)); aim(r, row.rot, `${q}_Forearm`, `${q}_Hand`, V(x * -0.8, 0.5, -0.12)); } out.lie = { at: rows.length, n: 1, speed: 0 }; rows.push(row); }
  pose('ride', (rot) => { arms(rot, 0.28, 0.1, 0.02); for (const [q, x] of [['L', 1], ['R', -1]]) { aim(r, rot, `${q}_Thigh`, `${q}_Calf`, V(x * 0.3, -0.35, 1)); aim(r, rot, `${q}_Calf`, `${q}_Foot`, V(0, -1, -0.12)); } });
  pose('drive', (rot) => arms(rot, 0.2, 0.15, -0.12));
  pose('pillion', (rot) => { arms(rot, 0.3, -0.35, -0.1); for (const [q, x] of [['L', 1], ['R', -1]]) { aim(r, rot, `${q}_Thigh`, `${q}_Calf`, V(x * 0.42, -0.3, 1)); aim(r, rot, `${q}_Calf`, `${q}_Foot`, V(0, -1, -0.35)); } });
  fightClips(r, rows, out, () => read(clips[`${s}idle`], 0));
  return { bones: toTexture(r, rows), clips: out, hip: r.at[pelvis].y, width: p.bones.length * 3, rig: r, rows };
}

// Fighting and a few other moves, built from key poses. Directions are in the
// body's own space: x to its left, y up, z ahead.
function fightClips(r, rows, out, idle) {
  const below = (k, i) => { while (k >= 0) { if (k === i) return true; k = r.up[k]; } return false; };
  const turn = (rot, bone, x, y, z) => { const i = r.id[bone], t = Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')); rot.forEach((q, k) => { if (below(k, i)) q.premultiply(t); }); };
  const make = ({ twist = 0, lean = 0, head = 0, L, R, legL = [[0.14, -1, 0.32], [0.04, -1, -0.12]], legR = [[-0.18, -1, -0.12], [-0.08, -1, -0.38]], ahead = 0 }) => {
    const row = idle(), { rot } = row; turn(rot, 'Spine', lean, twist * 0.6, 0); turn(rot, 'Spine2', 0, twist * 0.4, 0); turn(rot, 'Neck', head - lean * 0.6, -twist * 0.8, 0);
    for (const [s, arm, leg] of [['L', L, legL], ['R', R, legR]]) { if (arm) { aim(r, rot, `${s}_UpperArm`, `${s}_Forearm`, V(...arm[0])); aim(r, rot, `${s}_Forearm`, `${s}_Hand`, V(...arm[1])); } const foot = rot[r.id[`${s}_Foot`]].clone(), toe = rot[r.id[`${s}_Toe0`]]?.clone(); if (leg) { aim(r, rot, `${s}_Thigh`, `${s}_Calf`, V(...leg[0])); aim(r, rot, `${s}_Calf`, `${s}_Foot`, V(...leg[1])); if (leg[1][1] < -0.5) { rot[r.id[`${s}_Foot`]] = foot; if (toe) rot[r.id[`${s}_Toe0`]] = toe; } } }
    const at = joints(r, row), low = Math.min(at[r.id.L_Foot].y, at[r.id.R_Foot].y); row.hip = row.hip.clone().add(V(0, r.at[r.id.L_Foot].y - low, ahead)); return row; // the lower foot stays on the ground
  };
  const upL = [[0.35, -0.8, 0.5], [-0.25, 0.85, 0.55]], upR = [[-0.4, -0.9, 0.25], [0.25, 0.9, 0.45]];
  const P = {
    guard: make({ twist: -0.35, lean: 0.12, head: 0.1, L: upL, R: upR }), guard2: make({ twist: -0.3, lean: 0.17, head: 0.08, L: [[0.38, -0.75, 0.5], [-0.25, 0.8, 0.6]], R: [[-0.42, -0.85, 0.3], [0.25, 0.85, 0.5]], legL: [[0.14, -1, 0.42], [0.04, -1, -0.2]], legR: [[-0.18, -1, -0.05], [-0.08, -1, -0.48]] }),
    jab: make({ twist: -0.8, lean: 0.2, L: [[0.12, 0.02, 1], [0, 0.06, 1]], R: upR, ahead: 0.14, legL: [[0.12, -1, 0.5], [0.02, -1, -0.1]] }), wind: make({ twist: -0.7, lean: 0.1, L: upL, R: [[-0.7, -0.6, -0.3], [0.1, 0.5, 0.9]] }),
    cross: make({ twist: 0.75, lean: 0.24, L: upL, R: [[-0.1, 0.04, 1], [0.12, 0.08, 1]], ahead: 0.2, legL: [[0.12, -1, 0.5], [0.02, -1, -0.1]] }),
    knee: make({ twist: 0.1, lean: -0.1, L: upL, R: upR, legL: [[0.08, -1, 0.05], [0, -1, -0.1]], legR: [[-0.05, 0.12, 1], [0, -0.9, 0.1]] }), kick: make({ twist: 0.35, lean: -0.42, L: [[0.6, -0.6, 0.3], [0, 0.5, 0.8]], R: [[-0.6, -0.8, -0.2], [-0.1, -0.2, 0.8]], legL: [[0.08, -1, 0.02], [0, -1, -0.06]], legR: [[-0.02, 0.05, 1], [0, 0.12, 1]], ahead: 0.16 }),
    hurt: make({ twist: 0.3, lean: -0.36, head: -0.5, L: [[0.7, -0.7, 0.1], [0.3, 0.1, 0.9]], R: [[-0.7, -0.6, 0.2], [-0.2, 0.3, 0.8]], legL: [[0.16, -1, 0.15], [0.04, -1, 0]], legR: [[-0.2, -1, -0.3], [-0.1, -1, -0.3]] }), hurt2: make({ twist: -0.35, lean: 0.62, head: 0.35, L: [[0.3, -0.7, 0.6], [-0.6, -0.2, 0.6]], R: [[-0.3, -0.7, 0.6], [0.6, -0.2, 0.6]], legL: [[0.16, -1, 0.35], [0.04, -1, -0.3]] }),
    hands: make({ L: [[0.85, 0.35, 0.1], [-0.12, 1, 0.12]], R: [[-0.85, 0.35, 0.1], [0.12, 1, 0.12]], legL: [[0.1, -1, 0], [0.04, -1, 0]], legR: [[-0.1, -1, 0], [-0.04, -1, 0]] }),
    forceA: make({ lean: 0.4, head: 0.1, L: [[0.2, -0.5, 0.8], [-0.1, 0, 1]], R: [[-0.2, -0.45, 0.8], [0.1, 0.1, 1]] }), forceB: make({ twist: 0.35, lean: 0.3, head: 0.1, L: [[0.2, -0.5, 0.8], [-0.1, 0, 1]], R: [[-0.4, -0.7, 0.2], [0.1, 0.2, 1]] }),
    crouch: make({ lean: 0.75, head: 0.2, L: [[0.25, -0.9, 0.4], [-0.1, -0.7, 0.7]], R: [[-0.25, -0.9, 0.4], [0.1, -0.7, 0.7]], legL: [[0.22, 0.02, 1], [0.05, -1, -0.45]], legR: [[-0.22, -0.45, 1], [-0.05, -0.75, -0.8]] }), idle: idle(),
  };
  Object.assign(P, {
    hookA: make({ twist: -0.95, lean: 0.14, L: [[0.85, -0.35, 0.1], [0.1, 0.5, 0.9]], R: upR }), hookB: make({ twist: 0.55, lean: 0.2, L: [[0.75, 0, 0.75], [-1, 0.08, 0.35]], R: upR, ahead: 0.12, legL: [[0.12, -1, 0.42], [0.02, -1, -0.12]] }),
    gutA: make({ twist: -0.75, lean: 0.42, head: 0.05, L: upL, R: [[-0.45, -0.9, -0.35], [0.1, 0.1, 1]], legL: [[0.14, -0.9, 0.62], [0.04, -1, -0.35]], legR: [[-0.18, -0.95, 0.15], [-0.08, -0.9, -0.62]] }), gutB: make({ twist: 0.6, lean: 0.5, L: upL, R: [[-0.12, -0.4, 1], [0.1, -0.08, 1]], ahead: 0.16, legL: [[0.14, -0.9, 0.66], [0.04, -1, -0.3]], legR: [[-0.18, -0.95, 0], [-0.08, -0.9, -0.55]] }),
    upA: make({ twist: -0.8, lean: 0.4, L: upL, R: [[-0.35, -1, -0.2], [0, -0.35, 1]], legL: [[0.14, -0.85, 0.6], [0.04, -1, -0.45]], legR: [[-0.18, -0.9, 0.25], [-0.08, -0.85, -0.7]] }), upB: make({ twist: 0.7, lean: -0.08, L: upL, R: [[-0.05, -0.1, 1], [0.05, 1, 0.35]], ahead: 0.14 }),
    lowA: make({ twist: -0.3, lean: 0.1, L: upL, R: upR, legL: [[0.1, -1, 0.1], [0, -1, -0.1]], legR: [[-0.35, -0.9, -0.1], [-0.2, -0.6, -0.8]] }), lowB: make({ twist: 0.45, lean: -0.12, L: upL, R: [[-0.6, -0.8, -0.2], [-0.1, 0.2, 0.8]], legL: [[0.1, -1, 0.05], [0, -1, -0.08]], legR: [[-0.1, -0.75, 0.75], [0.15, -0.5, 0.9]] }),
    block: make({ twist: -0.15, lean: 0.26, head: 0.28, L: [[0.22, -0.35, 0.9], [-0.22, 1, 0.06]], R: [[-0.22, -0.35, 0.9], [0.22, 1, 0.06]], legL: [[0.14, -0.95, 0.42], [0.04, -1, -0.25]], legR: [[-0.18, -0.95, -0.02], [-0.08, -1, -0.45]] }),
    dizzyA: make({ twist: 0.3, lean: 0.28, head: 0.35, L: [[0.4, -1, 0.1], [0.1, -0.8, 0.5]], R: [[-0.35, -1, 0.15], [-0.1, -0.7, 0.6]], legL: [[0.25, -1, 0.2], [0.1, -1, -0.1]], legR: [[-0.28, -1, -0.15], [-0.1, -1, -0.3]] }), dizzyB: make({ twist: -0.25, lean: 0.12, head: -0.15, L: [[0.5, -1, 0.1], [0.2, -0.9, 0.4]], R: [[-0.4, -1, 0], [-0.1, -0.9, 0.4]], legL: [[0.2, -1, 0.05], [0.1, -1, -0.15]], legR: [[-0.25, -1, 0.1], [-0.1, -1, -0.25]] }),
    swimA: make({ L: [[0.15, 1, 0.15], [0.05, 1, 0.05]], R: [[-0.35, -1, -0.1], [-0.1, -1, 0.2]], head: -0.7, legL: [[0.08, -1, 0.22], [0.05, -1, 0]], legR: [[-0.08, -1, -0.2], [-0.05, -1, -0.25]] }), swimB: make({ L: [[0.35, -0.1, 1], [0.05, -0.6, 0.8]], R: [[-0.6, 0.2, -0.7], [-0.3, 0.8, -0.2]], head: -0.7, legL: [[0.08, -1, 0], [0.05, -1, -0.1]], legR: [[-0.08, -1, 0], [-0.05, -1, -0.1]] }),
    swimC: make({ R: [[-0.15, 1, 0.15], [-0.05, 1, 0.05]], L: [[0.35, -1, -0.1], [0.1, -1, 0.2]], head: -0.7, legR: [[-0.08, -1, 0.22], [-0.05, -1, 0]], legL: [[0.08, -1, -0.2], [0.05, -1, -0.25]] }), swimD: make({ R: [[-0.35, -0.1, 1], [-0.05, -0.6, 0.8]], L: [[0.6, 0.2, -0.7], [0.3, 0.8, -0.2]], head: -0.7, legL: [[0.08, -1, 0], [0.05, -1, -0.1]], legR: [[-0.08, -1, 0], [-0.05, -1, -0.1]] }),
    treadA: make({ lean: 0.2, L: [[0.8, -0.5, 0.5], [0.5, 0, 0.8]], R: [[-0.8, -0.5, 0.5], [-0.5, 0, 0.8]], legL: [[0.25, -0.8, 0.5], [0.1, -1, -0.5]], legR: [[-0.2, -1, -0.1], [-0.1, -1, -0.4]] }), treadB: make({ lean: 0.2, L: [[0.6, -0.6, 0.8], [-0.3, 0, 1]], R: [[-0.6, -0.6, 0.8], [0.3, 0, 1]], legL: [[0.2, -1, -0.1], [0.1, -1, -0.4]], legR: [[-0.25, -0.8, 0.5], [-0.1, -1, -0.5]] }),
  });
  const mix = (a, b, t) => ({ root: a.root, hip: a.hip.clone().lerp(b.hip, t), rot: a.rot.map((q, i) => q.clone().slerp(b.rot[i], t)) });
  const clip = (name, keys, loop = false) => { const n = keys.at(-1)[0] + 1; out[name] = { at: rows.length, n, speed: 0, once: !loop }; for (let f = 0; f < n; f++) { let k = 1; while (keys[k] && keys[k][0] < f) k++; const [a, p] = keys[k - 1], [b, q] = keys[k] || keys[k - 1], u = b > a ? (f - a) / (b - a) : 0; rows.push(mix(P[p], P[q], u * u * (3 - 2 * u))); } };
  clip('guard', [[0, 'guard'], [11, 'guard2'], [23, 'guard']], true); clip('punchL', [[0, 'guard'], [4, 'jab'], [6, 'jab'], [12, 'guard']]); clip('punchR', [[0, 'guard'], [3, 'wind'], [7, 'cross'], [9, 'cross'], [15, 'guard']]);
  clip('kick', [[0, 'guard'], [6, 'knee'], [11, 'kick'], [13, 'kick'], [18, 'knee'], [25, 'guard']]); clip('hurt', [[0, 'guard'], [3, 'hurt'], [7, 'hurt'], [15, 'guard']]); clip('hurt2', [[0, 'guard'], [4, 'hurt2'], [8, 'hurt2'], [17, 'guard']]);
  clip('hands', [[0, 'hands'], [1, 'hands']], true); clip('force', [[0, 'forceA'], [7, 'forceB'], [11, 'forceA'], [20, 'forceA']], true);
  clip('hook', [[0, 'guard'], [4, 'hookA'], [8, 'hookB'], [10, 'hookB'], [18, 'guard']]); clip('gut', [[0, 'guard'], [3, 'gutA'], [7, 'gutB'], [9, 'gutB'], [17, 'guard']]); clip('upper', [[0, 'guard'], [6, 'upA'], [11, 'upB'], [14, 'upB'], [24, 'guard']]); clip('lowkick', [[0, 'guard'], [4, 'lowA'], [8, 'lowB'], [10, 'lowB'], [19, 'guard']]);
  clip('block', [[0, 'block'], [1, 'block']], true); clip('dizzy', [[0, 'dizzyA'], [14, 'dizzyB'], [28, 'dizzyA']], true); clip('swim', [[0, 'swimA'], [9, 'swimB'], [18, 'swimC'], [27, 'swimD'], [36, 'swimA']], true); clip('tread', [[0, 'treadA'], [16, 'treadB'], [32, 'treadA']], true); out.key = { crouch: P.crouch, idle: P.idle };
}

function bakeAnimal(p) { // the files hold no movement, so the walk and idle are made here
  const r = rig(p), rows = [], out = {}, dog = /Dog/.test(p.name), pelvis = r.id.Pelvis;
  const make = (name, n, speed, fn) => { out[name] = { at: rows.length, n, speed }; for (let f = 0; f < n; f++) { const rot = r.rot.map((q) => q.clone()), hip = r.at[pelvis].clone(); fn((f / n) * Math.PI * 2, (bone, x, y = 0, z = 0) => { const i = r.id[bone]; if (i === undefined) return; const t = Q().setFromEuler(new THREE.Euler(x, y, z)); rot.forEach((q, k) => { let b = k; while (b >= 0) { if (b === i) { q.premultiply(t); break; } b = r.up[b]; } }); }, hip); rows.push({ rot, root: pelvis, hip }); } };
  const tail = (t, turn, a) => { turn('Tail', 0, Math.sin(t) * a); turn('Tail2', 0, Math.sin(t - 0.6) * a); };
  make('idle', 60, 0, (t, turn) => { tail(t * (dog ? 4 : 1), turn, dog ? 0.3 : 0.16); turn('Neck', Math.sin(t) * 0.05, Math.sin(t) * 0.18); turn('Head', 0, Math.sin(t * 2 + 1) * 0.08); });
  make('walk', dog ? 20 : 40, dog ? 1.3 : 0.7, (t, turn, hip) => {
    const a = dog ? 0.5 : 0.36, leg = (up, mid, low, ph, back) => { const s = Math.sin(t + ph), lift = Math.max(0, Math.cos(t + ph)); turn(up, -s * a); turn(mid, (back ? 0.5 : 0.75) * lift * a * (back ? 1.6 : 1.8)); turn(low, -(back ? 0.6 : -0.7) * lift * a); };
    leg('L_Thigh', 'L_Calf', 'L_Foot', 0, true); leg('R_Thigh', 'R_Calf', 'R_Foot', Math.PI, true); leg('L_UpperArm', 'L_Forearm', 'L_Hand', Math.PI, false); leg('R_UpperArm', 'R_Forearm', 'R_Hand', 0, false);
    hip.y += Math.abs(Math.sin(t)) * 0.012; tail(t * 2, turn, 0.2); turn('Neck', Math.sin(t * 2) * 0.04);
  });
  return { bones: toTexture(r, rows), clips: out, hip: r.at[pelvis].y, width: p.bones.length * 3 };
}

// Bends the body in the shader. `pose` is the row to show; the shadow uses it too.
const BEND = `
attribute vec4 boneId; attribute vec4 boneW; attribute vec3 pose; uniform sampler2D bones,dyn; // pose: now, before, how much of before. Below zero: worked out live
mat4 boneAt(float i, int row){ int x=int(i+.5)*3; vec4 a,b,c; if(row<0){ int q=-row-1; a=texelFetch(dyn,ivec2(x,q),0);b=texelFetch(dyn,ivec2(x+1,q),0);c=texelFetch(dyn,ivec2(x+2,q),0); } else { a=texelFetch(bones,ivec2(x,row),0);b=texelFetch(bones,ivec2(x+1,row),0);c=texelFetch(bones,ivec2(x+2,row),0); } return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.))); }
mat4 bendTo(float p){ int row=int(floor(p+.5)); mat4 m=boneAt(boneId.x,row)*boneW.x; if(boneW.y>0.)m+=boneAt(boneId.y,row)*boneW.y; if(boneW.z>0.)m+=boneAt(boneId.z,row)*boneW.z; if(boneW.w>0.)m+=boneAt(boneId.w,row)*boneW.w; return m; }
mat4 bend(){ mat4 m=bendTo(pose.x); if(pose.z>.01) m=m*(1.-pose.z)+bendTo(pose.y)*pose.z; return m; }`;
const bendable = (m, bones, dyn, normals) => {
  m.onBeforeCompile = (s) => {
    share(s); s.uniforms.bones = { value: bones }; s.uniforms.dyn = { value: dyn }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BEND}`).replace('#include <begin_vertex>', `${normals ? '' : 'mat4 bm=bend();'} vec3 transformed=(bm*vec4(position,1.)).xyz;`);
    if (normals) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 bm=bend(); vec3 objectNormal=mat3(bm)*normal;'); if (!normals) return;
    // Folds in the cloth and pores in the skin; skin shines a little and glows red where light turns to shade
    s.uniforms.bumps = m.userData.bumps ??= { value: null }; s.uniforms.fine = m.userData.fine ??= { value: 0 };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D bumps; uniform float fine; float skin_, shine_, hair_;')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness; hair_ = step(.5, vMapUv.x) * step(vMapUv.y, .375); { vec3 q = diffuseColor.rgb; float h = max(q.r, .001); skin_ = smoothstep(.12, .3, (q.r - q.b) / h) * smoothstep(.85, .6, q.g / h) * smoothstep(.93, .8, (q.r - q.b) / h) * smoothstep(.04, .1, q.r); shine_ = fine > .5 ? texture2D(bumps, vMapUv).b : .15; roughnessFactor = mix(roughness, .38, clamp(shine_ * 1.9 + skin_ * .3, 0., 1.)); if (hair_ > .5) { skin_ = 0.; roughnessFactor = .7; diffuseColor.rgb *= .75; } }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  if (hair_ > .5) { material.specularColor *= .25; material.specularF90 = .15; }')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  if (hair_ > .5) normal = nonPerturbedNormal = normalize(vNormal);')
      .replace('#include <normal_fragment_maps>', `if (fine > .5 && hair_ < .5 && vFogDepth < 30.) { vec2 b = texture2D(bumps, vMapUv).rg * 2. - 1.004; b *= 1.35 * smoothstep(30., 12., vFogDepth); vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 u1 = dFdx(vMapUv), u2 = dFdy(vMapUv); vec3 a1 = cross(p2, normal), a2 = cross(normal, p1), T = a1 * u1.x + a2 * u2.x, B = a1 * u1.y + a2 * u2.y; float d = max(dot(T, T), dot(B, B)); if (d > 0.) { d = inversesqrt(d); normal = normalize(T * d * b.x + B * d * b.y + normal * sqrt(max(.1, 1. - dot(b, b)))); } }`)
      .replace('#include <emissivemap_fragment>', `{ float sl = dot(nonPerturbedNormal, (viewMatrix * vec4(sunDir, 0.)).xyz); totalEmissiveRadiance += diffuseColor.rgb * vec3(.85, .26, .16) * skin_ * sunAmt * smoothstep(-.3, .12, sl) * smoothstep(.55, .12, sl) * .55; }`);
  };
  m.customProgramCacheKey = () => `bend${normals}`; return m;
};

export class Crowd {
  constructor(scene, models, most = 40) {
    this.models = models.map((m, i) => {
      const cap = i ? most : 2, geo = m.geo; geo.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const live = new THREE.DataTexture(new Float32Array(m.width * 4 * SLOTS), m.width, SLOTS, THREE.RGBAFormat, THREE.FloatType); live.needsUpdate = true;
      const mesh = new THREE.InstancedMesh(geo, bendable(new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide }), m.bones, live, true), cap);
      mesh.customDepthMaterial = bendable(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.5, side: THREE.DoubleSide }), m.bones, live, false);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
      return { ...m, mesh, cap, pose: geo.attributes.pose, live, used: new Set() };
    });
  }
  // The finer pictures come once the game runs, and only where the graphics are set to High or Ultra
  async sharpen() {
    if (this.sharp) return; this.sharp = true; const L = new THREE.TextureLoader();
    for (const m of this.models) { if (m.animal) continue; try { const [map, bumps] = await Promise.all(['hd', 'n'].map((k) => L.loadAsync(`people/${m.name}_${k}.webp`))); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bumps.anisotropy = 8; const mat = m.mesh.material, old = mat.map; mat.map = map; m.mesh.customDepthMaterial.map = map; mat.userData.bumps ??= { value: null }; mat.userData.fine ??= { value: 0 }; mat.userData.bumps.value = bumps; mat.userData.fine.value = 1; old.dispose(); } catch { /* the plain ones stay */ } }
  }
  begin(dt = 0.016) { this.dt = dt; for (const m of this.models) m.mesh.count = 0; }
  // A slot holds one body whose pose is worked out live, such as a falling one
  take(i) { const u = this.models[i].used; for (let s = 0; s < SLOTS; s++) if (!u.has(s)) { u.add(s); return s; } return -1; }
  give(i, s) { this.models[i].used.delete(s); }
  write(i, s, row) { const m = this.models[i]; writeRow(m.rig, m.live.image.data, s, row); m.live.needsUpdate = true; }
  row(i, clip, t) { const m = this.models[i], c = m.clips[clip]; return m.rows[c.at + this.#frame(c, clip, t)]; }
  #frame(c, clip, t) { let f = Math.floor(t * 30); if (c.once) return Math.min(c.n - 1, Math.max(0, f)); if (clip === 'phone') { f %= 2 * c.n - 2; return f >= c.n ? 2 * c.n - 2 - f : f; } return ((f % c.n) + c.n) % c.n; }
  // Draw one body this frame. t: seconds into the clip. lean: fallen over, 0 to 1
  draw(i, clip, t, x, y, z, yaw, tilt = 0, size = 1, tint = WHITE, self = null, lean = 0) { // self: whoever this is, so that a change of clip can be blended
    const m = this.models[i], live = typeof clip === 'number', c = m.clips[clip], k = m.mesh.count; if (k >= m.cap) return; m.mesh.count++;
    const row = live ? -1 - clip : c.at + this.#frame(c, clip, t); let old = 0, w = 0;
    if (self) { if (self.shown !== clip) { self.old = live || typeof self.shown === 'number' ? null : self.row; self.shown = clip; self.fade = 1; } self.row = row; self.fade = Math.max(0, (self.fade || 0) - this.dt * 6.5); if (self.old != null) { old = self.old; w = self.fade; } }
    m.pose.array.set([row, old, w], k * 3); O.position.set(x, y, z); O.rotation.set(tilt, yaw, lean, 'YXZ'); O.scale.setScalar(size); O.updateMatrix(); m.mesh.setMatrixAt(k, O.matrix); const dim = this.room?.(x, z); m.mesh.setColorAt(k, dim ? D.copy(tint).multiply(D2.fromArray(dim)) : tint);
  }
  end() { for (const m of this.models) { m.mesh.visible = m.mesh.count > 0; if (!m.mesh.count) continue; m.pose.needsUpdate = m.mesh.instanceMatrix.needsUpdate = m.mesh.instanceColor.needsUpdate = true; } }
}
const D = new THREE.Color(), D2 = new THREE.Color();
const SLOTS = 8, O = new THREE.Object3D(), WHITE = new THREE.Color(1, 1, 1);
