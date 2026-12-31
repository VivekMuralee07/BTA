// People for the Android game: the same Microsoft Rocketbox characters (MIT) as the browser, and twelve more, with
// all their triangles for looking at close up, relaxed hands, eyes that blink, jaws that move and more gestures.
//   node tools/people/app.mjs <rocketbox checkout> <folder with node_modules/meshoptimizer>
//   node tools/people/app.mjs <checkout> <folder> add    puts the characters in LATER behind those already in people.bin (no need for the rest of the checkout)
// Then: python3 tools/people/textures.py <rocketbox checkout> app, and node tools/godot/people.mjs
import fs from 'fs'; import path from 'path';
globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) };
const T = await import('three'), { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'), [, , ROOT, MO] = process.argv, { MeshoptSimplifier: Simp } = await import(path.resolve(MO, 'node_modules/meshoptimizer/index.js')); await Simp.ready;
const load = (f) => { const b = fs.readFileSync(path.join(ROOT, 'Assets', f)), g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); g.updateMatrixWorld(true); return g; };
const MORE = ['Adults/Male_Adult_02', 'Adults/Male_Adult_10', 'Adults/Male_Adult_11', 'Adults/Male_Adult_12', 'Adults/Male_Adult_17', 'Professions/Business_Male_06', 'Professions/Construction_Male_08', 'Professions/Security_Male_01', 'Adults/Female_Adult_03', 'Adults/Female_Adult_07', 'Adults/Female_Adult_08', 'Adults/Female_Adult_10'];
const LATER = ['Military_Male_03', 'Military_Male_05', 'Business_Male_01', 'Business_Male_03', 'Medical_Male_01', 'Medical_Female_01', 'Chef_Female_01', 'Pilot_Male_03', 'Gardener_Male_01'].map((n) => 'Professions/' + n), ADD = process.argv[4] === 'add';
const FACE = /Bip01_(M|R|L)(UpperLip|Upperlip|Caninus|EyeBlink|MouthCorner|Cheek|InnerEyebrow|OuterEyebrow|MiddleEyebrow|Nose|Eye|Jaw|MouthBottom|Tongue|BottomLip|Masseter)/, drop = (n) => FACE.test(n) || /Finger|Toe01|Nub|Xtra/.test(n);
const CELL = { body: [0, 0, 0.5, 1], head: [0.5, 0.375, 0.5, 0.625], opacity: [0.5, 0, 0.5, 0.375] };
const old = fs.readFileSync(ADD ? 'assets/godot_people/people.bin' : 'public/people.bin'), size = old.readUInt32LE(0), was = JSON.parse(old.subarray(4, 4 + size).toString()), chunks = [], out = { people: [], clips: {}, names: was.names }; let at = 0;
const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4, o = at; chunks.push(b, Buffer.alloc(pad)); at += b.length + pad; return [o, a.length]; };
const copy = ([o, n], bytes) => put(new Uint8Array(old.subarray(4 + size + o, 4 + size + o + n * bytes)))[0];
const where = (n) => (fs.existsSync(path.join(ROOT, `Assets/Avatars/Adults/${n}/Export`)) ? 'Adults/' : 'Professions/') + n, V = () => new T.Vector3();

function person(name) {
  const base = name.split('/').pop(), g = load(`Avatars/${name}/Export/${base}.fbx`); let mesh; g.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  const geo = mesh.geometry, sk = mesh.skeleton, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, I = geo.attributes.skinIndex, W = geo.attributes.skinWeight, B = Object.fromEntries(sk.bones.map((b) => [b.name, b])), spot = (n) => B[n].getWorldPosition(V());
  const keep = []; g.traverse((o) => { if (o.isBone && !drop(o.name) && !keep.some((k) => k.name === o.name)) keep.push(o); });
  const target = sk.bones.map((b) => { let q = b; while (!keep.includes(q)) { const same = keep.find((k) => k.name === q.name); if (same) { q = same; break; } q = q.parent; } return keep.indexOf(q); });
  const bones = keep.map((b) => { let p = b.parent; while (p && !keep.includes(p)) p = p.parent; return { name: b.name.replace(/^Bip01_/, ''), up: keep.indexOf(p), m: b.matrixWorld.elements.map((x, i) => +(i > 11 && i < 15 ? x * 0.01 : x).toFixed(5)) }; });
  const pivot = B.Bip01_MJaw ? spot('Bip01_MJaw').multiplyScalar(0.01) : V();
  // Hands at rest are a little closed
  for (const [s, side] of [['L', 1], ['R', -1]]) {
    const f = (i) => `Bip01_${s}_Finger${i}`; if (!B[f(4)] || !B[f(11)]) { console.log(base, 'no fingers', s); continue; } const across = spot(f(1)).sub(spot(f(4))).normalize();
    for (let k = 0; k < 5; k++) { const d = spot(f(`${k}1`)).sub(spot(f(k))).normalize(), palm = V().crossVectors(across, d).multiplyScalar(-side).normalize(), axis = V().crossVectors(d, palm).normalize();
      [k ? 0.22 + k * 0.05 : 0.05, k ? 0.5 + k * 0.04 : 0.22, k ? 0.34 : 0.25].forEach((a, j) => { const b = B[j ? f(`${k}${j}`) : f(k)]; if (!b) return; const q = b.parent.getWorldQuaternion(new T.Quaternion()), x = axis.clone().applyQuaternion(q.invert()); b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(x, a)); b.updateMatrixWorld(true); }); } }
  sk.update();
  const lid = sk.bones.map((b) => (/EyeBlinkTop/.test(b.name) ? 1 : /EyeBlinkBottom/.test(b.name) ? -0.22 : 0)), eye = sk.bones.map((b) => (/Bip01_[LR]Eye$/.test(b.name) ? 1 : 0)), jaw = sk.bones.map((b) => (/MJaw|BottomLip|MouthBottom|Tongue/.test(b.name) ? 1 : /MouthCorner/.test(b.name) ? 0.4 : 0));
  const map = new Map(), pos = [], nor = [], uv = [], bi = [], bw = [], face = [], idx = [], v = V(), n = V(), r = V(), mats = [].concat(mesh.material);
  for (const gr of geo.groups.length ? geo.groups : [{ start: 0, count: P.count, materialIndex: 0 }]) {
    const m = mats[gr.materialIndex].name; if (/pistol|knife|tools/.test(m)) continue; const cell = CELL[/opacity|helmet|equipment/.test(m) ? 'opacity' : /head/.test(m) ? 'head' : 'body'];
    for (let i = gr.start; i < gr.start + gr.count; i++) {
      v.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i).multiplyScalar(0.05).add(v); mesh.applyBoneTransform(i, v); mesh.applyBoneTransform(i, n); v.applyMatrix4(mesh.matrixWorld); n.applyMatrix4(mesh.matrixWorld).sub(v).normalize(); v.multiplyScalar(0.01);
      let a = U.getX(i), b = U.getY(i); a -= Math.floor(a - 1e-6); b -= Math.floor(b - 1e-6); const uu = cell[0] + Math.min(0.998, Math.max(0.002, a)) * cell[2], vv = cell[1] + Math.min(0.998, Math.max(0.002, b)) * cell[3], k = [v.x, v.y, v.z, uu, vv].map((x) => x.toFixed(4)).join() + n.toArray().map((x) => x.toFixed(1)).join();
      if (!map.has(k)) {
        map.set(k, pos.length / 3); pos.push(...v.toArray()); nor.push(...n.toArray()); uv.push(uu, vv); const s = {}; let L = 0, J = 0, E = 0, sum = 0;
        for (let q = 0; q < 4; q++) { const w = W.getComponent(i, q), o = I.getComponent(i, q); if (w > 0) { s[target[o]] = (s[target[o]] || 0) + w; L += lid[o] * w; J += jaw[o] * w; E += eye[o] * w; sum += w; } }
        const e = Object.entries(s).sort((x, y) => y[1] - x[1]).slice(0, 4), t = e.reduce((x, y) => x + y[1], 0); while (e.length < 4) e.push([0, 0]); bi.push(...e.map((x) => +x[0])); bw.push(...e.map((x) => Math.round((x[1] / t) * 255))); face.push(Math.round((L / sum) * 120), Math.round((J / sum) * 120), E / sum > 0.5 ? 120 : 0, 0);
      }
      idx.push(map.get(k));
    }
  }
  const cut = (ind) => { const re = new Map(), pick = [], ni = new Uint16Array(ind.length); ind.forEach((q, i) => { if (!re.has(q)) { re.set(q, pick.length); pick.push(q); } ni[i] = re.get(q); }); const take = (Type, src, c, f = (x) => x) => { const a = new Type(pick.length * c); pick.forEach((q, i) => { for (let k = 0; k < c; k++) a[i * c + k] = f(src[q * c + k]); }); return put(a); };
    return { pos: take(Int16Array, pos, 3, (x) => Math.round(x * 10000)), nor: take(Int8Array, nor, 3, (x) => Math.round(x * 127)), uv: take(Uint16Array, uv, 2, (x) => Math.round(x * 65535)), bi: take(Uint8Array, bi, 4), bw: take(Uint8Array, bw, 4), face: take(Int8Array, face, 4), idx: put(ni) }; };
  const nv = pos.length / 3, attr = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) attr.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
  const full = new Uint32Array(idx), [some, err] = Simp.simplifyWithAttributes(full, new Float32Array(pos), 3, attr, 5, [0.3, 0.3, 0.3, 1.5, 1.5], null, 2600 * 3, 0.08, []);
  out.people.push({ name: base, female: /Female/.test(base), animal: false, bones, jaw: [+pivot.y.toFixed(4), +pivot.z.toFixed(4)], ...cut(some), fine: cut(full) }); console.log(base, 'all', full.length / 3, 'some', some.length / 3, 'bones', bones.length, 'err', err.toFixed(4));
}
if (ADD) { chunks.push(old.subarray(4 + size)); at = old.length - 4 - size; out.people = was.people.filter((p) => !LATER.some((n) => n.endsWith(p.name))); out.clips = was.clips; for (const n of LATER) person(n); }
else {
for (const p of was.people) if (p.animal) out.people.push({ ...p, pos: [copy(p.pos, 2), p.pos[1]], nor: [copy(p.nor, 1), p.nor[1]], uv: [copy(p.uv, 2), p.uv[1]], bi: [copy(p.bi, 1), p.bi[1]], bw: [copy(p.bw, 1), p.bw[1]], idx: [copy(p.idx, 2), p.idx[1]] }); else person(where(p.name));
for (const n of MORE) person(n);
for (const [k, c] of Object.entries(was.clips)) out.clips[k] = { ...c, rot: [copy(c.rot, 2), c.rot[1]] };
// New gestures; the last pictures of each ease back into the first
const NEW = { talk: 'gestic_talk_neutral_01', talk2: 'gestic_talk_relaxed_01', listen: 'gestic_listen_neutral_01', look: 'idle_look_around_01', wait: 'idle_waiting_01', text: 'cell_phone_textmessage' };
for (const s of ['m', 'f']) for (const [clip, file] of Object.entries(NEW)) {
  const g = load(`Animations/all_animations_max_motextr_static/${s}_${file}.max.fbx`), anim = g.animations[0], mix = new T.AnimationMixer(g); mix.clipAction(anim).play(); const nodes = out.names.map((b) => g.getObjectByName(b === 'Bip01' ? b : `Bip01_${b}`)), total = Math.round(anim.duration * 30), n = Math.min(total, 170), rot = [], hip = [], q = new T.Quaternion(), K = nodes.length;
  for (let i = 0; i < n; i++) { mix.setTime(i / 30); g.updateMatrixWorld(true); for (const o of nodes) rot.push(...o.getWorldQuaternion(q).toArray()); hip.push(...nodes[out.names.indexOf('Pelvis')].getWorldPosition(V()).toArray().map((x) => x * 0.01)); }
  const E = 24, a = new T.Quaternion(), z = new T.Quaternion(); for (let e = 0; e < E; e++) { const t = (e + 1) / (E + 1), u = t * t * (3 - 2 * t), f = n - E + e; for (let k = 0; k < K; k++) { a.fromArray(rot, (f * K + k) * 4); z.fromArray(rot, k * 4); a.slerp(z, u).toArray(rot, (f * K + k) * 4); } for (let c = 0; c < 3; c++) hip[f * 3 + c] += (hip[c] - hip[f * 3 + c]) * u; }
  out.clips[`${s}_${clip}`] = { frames: n, rot: put(Int16Array.from(rot, (x) => Math.round(x * 32767))), hip: hip.map((x) => +x.toFixed(4)), speed: 0 }; console.log(s, clip, n, 'of', total);
}
}
const head = Buffer.from(JSON.stringify(out)), sz = Buffer.alloc(4), pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32); sz.writeUInt32LE(head.length + pad.length); fs.writeFileSync('assets/godot_people/people.bin', Buffer.concat([sz, head, pad, ...chunks])); console.log('kB', Math.round((at + head.length) / 1000));
