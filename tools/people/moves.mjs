// Adds more movements (dancing, drinking, clapping) from Microsoft Rocketbox (MIT) to public/people.bin.
//   node tools/people/moves.mjs <folder with the .fbx clips>
import fs from 'fs'; import path from 'path';
globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) };
const T = await import('three'), { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'), [, , DIR] = process.argv, FILE = 'public/people.bin';
const LIST = { m_dance: ['m_dancing_cool', 210], f_dance: ['f_dancing_neutral', 210], m_dance2: ['m_dancing_neutral', 180], f_dance2: ['f_dancing_cool', 180], m_drink: ['m_drink_drinking', 130], f_drink: ['f_drink_drinking', 130], m_clap: ['m_claphands_01', 60], f_clap: ['f_claphands_01', 60], m_cheer: ['m_cheer_01', 70], m_sit2: ['m_sit_chair_idle_look_around', 120], f_sit2: ['f_sit_chair_idle_relaxed_01', 120] };
const buf = fs.readFileSync(FILE), size = buf.readUInt32LE(0), head = JSON.parse(buf.subarray(4, 4 + size).toString()), parts = []; const have = Object.keys(LIST).filter((k) => head.clips[k]); if (have.length) { console.log('already there:', have.join()); process.exit(1); }
let body = buf.subarray(4 + size), at = body.length; parts.push(body); const names = head.names.map((b) => (b === 'Bip01' ? b : `Bip01_${b}`));
for (const [clip, [file, most]] of Object.entries(LIST)) {
  const b = fs.readFileSync(path.join(DIR, `${file}.fbx`)), g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), anim = g.animations[0], mix = new T.AnimationMixer(g); mix.clipAction(anim).play();
  const nodes = names.map((x) => g.getObjectByName(x)), total = Math.round(anim.duration * 30), n = Math.min(total, most), rot = [], hip = [], q = new T.Quaternion(), p = new T.Vector3();
  for (let i = 0; i < n; i++) { mix.setTime(i / 30); g.updateMatrixWorld(true); for (const o of nodes) { o.getWorldQuaternion(q); rot.push(...q.toArray().map((x) => Math.round(x * 32767))); } nodes[names.indexOf('Bip01_Pelvis')].getWorldPosition(p); hip.push(...p.toArray().map((x) => +(x * 0.01).toFixed(4))); }
  // Loop without a jump: the last pictures ease back into the first
  const E = Math.min(20, n >> 2), K = names.length; for (let e = 0; e < E; e++) { const t = (e + 1) / (E + 1), f = n - E + e, a = new T.Quaternion(), z = new T.Quaternion(); for (let k = 0; k < K; k++) { a.fromArray(rot, (f * K + k) * 4).normalize(); z.fromArray(rot, k * 4).normalize(); a.slerp(z, t).toArray().forEach((v, c) => { rot[(f * K + k) * 4 + c] = Math.round(v * 32767); }); } for (let c = 0; c < 3; c++) hip[f * 3 + c] += (hip[c] - hip[f * 3 + c]) * t; }
  const d = Buffer.from(new Int16Array(rot).buffer), pad = (4 - (d.length % 4)) % 4; head.clips[clip] = { frames: n, rot: [at, rot.length], hip, speed: 0 }; parts.push(d, Buffer.alloc(pad)); at += d.length + pad; console.log(clip, n, 'of', total, 'hip', hip.slice(0, 3).join(), 'reach', Math.max(...hip.filter((_, i) => i % 3 !== 1).map(Math.abs)).toFixed(2));
}
const j = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - (j.length % 4)) % 4, 32), s = Buffer.alloc(4); s.writeUInt32LE(j.length + pad.length); fs.writeFileSync(FILE, Buffer.concat([s, j, pad, ...parts])); console.log('kB', (at + j.length) / 1000 | 0);
