// Turns Microsoft Rocketbox characters (MIT) into public/people.bin, small enough for a phone.
//   node tools/people/convert.mjs <rocketbox checkout> <folder with node_modules/meshoptimizer>
// Then: python3 tools/people/textures.py <rocketbox checkout>
import fs from 'fs';
import path from 'path';
globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) };
const T = await import('three'), { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
const [, , ROOT, MO] = process.argv, { MeshoptSimplifier: Simp } = await import(path.resolve(MO, 'node_modules/meshoptimizer/index.js')); await Simp.ready;
const load = (f) => { const b = fs.readFileSync(path.join(ROOT, 'Assets', f)); const g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); g.updateMatrixWorld(true); return g; };
export const CAST = [['Adults/Male_Adult_08', 7400], ['Professions/Wood_Male_01', 2300], ['Adults/Male_Adult_15', 2300], ['Adults/Male_Adult_14', 2300], ['Adults/Male_Adult_07', 2300], ['Adults/Male_Adult_20', 2300],
  ['Adults/Female_Adult_05', 2300], ['Adults/Female_Adult_02', 2300], ['Adults/Female_Adult_06', 2300], ['Adults/Female_Adult_09', 2300], ['Professions/Business_Female_01', 2300], ['Animals/Cow_Brown_01', 1500], ['Animals/Dog_GermanShepard_01', 1300], ['Professions/Police_Male_01', 2800], ['Professions/Police_Male_05', 2600]];
const FACE = /Bip01_(M|R|L)(UpperLip|Upperlip|Caninus|EyeBlink|MouthCorner|Cheek|InnerEyebrow|OuterEyebrow|MiddleEyebrow|Nose|Eye|Jaw|MouthBottom|Tongue|BottomLip|Masseter)/;
const drop = (n) => FACE.test(n) || /Finger|Toe01|Nub|Xtra/.test(n);
const chunks = []; let at = 0; const out = { people: [], clips: {} };
const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4, o = at; chunks.push(b, Buffer.alloc(pad)); at += b.length + pad; return [o, a.length]; };
// Atlas cells: body left half, head right top, hair and lashes right bottom (u0, v0, width, height; v up)
const CELL = { body: [0, 0, 0.5, 1], head: [0.5, 0.375, 0.5, 0.625], opacity: [0.5, 0, 0.5, 0.375], all: [0, 0, 1, 1] };

for (const [name, want] of CAST) {
  const animal = name.startsWith('Animals'), base = name.split('/').pop(), g = load(`${animal ? '' : 'Avatars/'}${name}/Export/${base}.fbx`); let mesh; g.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  const geo = mesh.geometry, sk = mesh.skeleton, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, I = geo.attributes.skinIndex, W = geo.attributes.skinWeight;
  const keep = []; g.traverse((o) => { if (o.isBone && !drop(o.name) && !keep.some((k) => k.name === o.name)) keep.push(o); });
  const target = sk.bones.map((b) => { let q = b; while (!keep.includes(q)) { const same = keep.find((k) => k.name === q.name); if (same) { q = same; break; } q = q.parent; } return keep.indexOf(q); });
  // Join corners that match, after moving every point into metres
  const map = new Map(), pos = [], nor = [], uv = [], bi = [], bw = [], idx = [], v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const mats = [].concat(mesh.material), groups = geo.groups.length ? geo.groups : [{ start: 0, count: P.count, materialIndex: 0 }]; let wrap = 0;
  for (const gr of groups) {
    const m = mats[gr.materialIndex].name, cell = animal ? CELL.all : CELL[/opacity/.test(m) ? 'opacity' : /head/.test(m) ? 'head' : 'body'];
    for (let i = gr.start; i < gr.start + gr.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(0.01); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      let a = U.getX(i), b = U.getY(i); if (a < -0.01 || a > 1.01 || b < -0.01 || b > 1.01) wrap++; a -= Math.floor(a - 1e-6); b -= Math.floor(b - 1e-6);
      const uu = cell[0] + Math.min(0.998, Math.max(0.002, a)) * cell[2], vv = cell[1] + Math.min(0.998, Math.max(0.002, b)) * cell[3];
      const k = [v.x, v.y, v.z, uu, vv].map((x) => x.toFixed(4)).join() + n.toArray().map((x) => x.toFixed(1)).join();
      if (!map.has(k)) {
        map.set(k, pos.length / 3); pos.push(...v.toArray()); nor.push(...n.toArray()); uv.push(uu, vv);
        const s = {}; for (let q = 0; q < 4; q++) { const w = W.getComponent(i, q); if (w > 0) { const t = target[I.getComponent(i, q)]; s[t] = (s[t] || 0) + w; } }
        const e = Object.entries(s).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = e.reduce((x, y) => x + y[1], 0); while (e.length < 4) e.push([0, 0]);
        bi.push(...e.map((x) => +x[0])); bw.push(...e.map((x) => Math.round((x[1] / sum) * 255)));
      }
      idx.push(map.get(k));
    }
  }
  const nv = pos.length / 3, attr = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) { attr.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5); }
  let ind = new Uint32Array(idx); let err = 0;
  if (idx.length / 3 > want) [ind, err] = Simp.simplifyWithAttributes(ind, new Float32Array(pos), 3, attr, 5, [0.3, 0.3, 0.3, 1.5, 1.5], null, want * 3, 0.08, []);
  const re = new Map(), pick = []; const ni = new Uint16Array(ind.length); ind.forEach((q, i) => { if (!re.has(q)) { re.set(q, pick.length); pick.push(q); } ni[i] = re.get(q); });
  const take = (Type, src, size, f) => { const a = new Type(pick.length * size); pick.forEach((q, i) => { for (let c = 0; c < size; c++) a[i * size + c] = f(src[q * size + c]); }); return a; };
  const bones = keep.map((b) => { let p = b.parent; while (p && !keep.includes(p)) p = p.parent; return { name: b.name.replace(/^(Bip01|cow|dog)_/, ''), up: keep.indexOf(p), m: b.matrixWorld.clone().scale(new T.Vector3().setFromMatrixScale(b.matrixWorld).revert?.() || new T.Vector3(1, 1, 1)).elements.map((x, i) => +(i > 11 && i < 15 ? x * 0.01 : x).toFixed(5)) }; });
  out.people.push({ name: base, female: /Female/.test(base), animal, bones, pos: put(take(Int16Array, pos, 3, (x) => Math.round(x * 10000))), nor: put(take(Int8Array, nor, 3, (x) => Math.round(x * 127))), uv: put(take(Uint16Array, uv, 2, (x) => Math.round(x * 65535))), bi: put(take(Uint8Array, bi, 4, (x) => x)), bw: put(take(Uint8Array, bw, 4, (x) => x)), idx: put(ni) });
  console.log(base, 'tris', ni.length / 3, 'verts', pick.length, 'bones', bones.length, 'err', err.toFixed(4), 'wrapped uv', wrap);
}

// Clips: world rotation of each kept bone, 30 pictures a second
const A = 'Animations/all_animations_max_motextr_', CLIPS = { m_walk: 'xy/m_walk_neutral', m_run: 'xy/m_run_fast_01', m_idle: 'static/m_idle_breathe_01', m_phone: 'static/m_cell_phone_talk_01', m_sit: 'static/m_sit_chair_idle_neutral_01', f_walk: 'xy/f_walk_neutral_01', f_run: 'xy/f_run_neutral_01', f_idle: 'static/f_idle_breathe_01' };
for (const [clip, file] of Object.entries(CLIPS)) {
  const f = [`${file}.max.fbx`, `${file.replace('xy/', 'static/')}.max.fbx`].find((x) => fs.existsSync(path.join(ROOT, 'Assets', A + x))); if (!f) { console.log('missing', file); continue; }
  const g = load(A + f), anim = g.animations[0], mix = new T.AnimationMixer(g); mix.clipAction(anim).play();
  const names = out.people[0].bones.map((b) => `Bip01${b.name === 'Bip01' ? '' : '_' + b.name}`), nodes = names.map((x) => g.getObjectByName(x)), total = Math.round(anim.duration * 30), n = clip.endsWith('sit') ? 1 : Math.min(total, /idle|phone/.test(clip) ? 90 : total);
  const rot = [], hip = [], q = new T.Quaternion(), p = new T.Vector3();
  for (let i = 0; i < n; i++) {
    mix.setTime((i / 30)); g.updateMatrixWorld(true);
    for (const o of nodes) { o.getWorldQuaternion(q); rot.push(...q.toArray().map((x) => Math.round(x * 32767))); }
    nodes[names.indexOf('Bip01_Pelvis')].getWorldPosition(p); hip.push(...p.toArray().map((x) => +(x * 0.01).toFixed(4)));
  }

  out.clips[clip] = { frames: n, rot: put(new Int16Array(rot)), hip, speed: +((hip[hip.length - 1] - hip[2]) / Math.max(1, n - 1) * 30).toFixed(2) };
  console.log(clip, 'frames', n, 'of', total, 'hip', hip.slice(0, 3), 'last', hip.slice(-3), 'foot speed', out.clips[clip].speed);
}
out.names = out.people[0].bones.map((b) => b.name);
const head = Buffer.from(JSON.stringify(out)), size = Buffer.alloc(4), pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32); size.writeUInt32LE(head.length + pad.length);
fs.writeFileSync('public/people.bin', Buffer.concat([size, head, pad, ...chunks])); console.log('people.bin kB', Math.round((at + head.length) / 1000), 'json', head.length);
