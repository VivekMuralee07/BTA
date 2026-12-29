import * as THREE from 'three';

// Realistic people and animals (Microsoft Rocketbox, MIT), many at once.
// Each clip is worked out once at start-up as one row of bone matrices per
// picture; the graphics chip then bends every body by itself, so a crowd costs
// about as much as standing statues.
export const CAST = { player: 0, men: [1, 2, 3, 4, 5], women: [6, 7, 8, 9, 10], cow: 11, dog: 12 };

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
function toTexture(r, rows) {
  const n = r.bind.length, data = new Float32Array(rows.length * n * 12), m = M(), one = V(1, 1, 1);
  rows.forEach(({ rot, root, hip }, f) => {
    const pos = [];
    for (let i = 0; i < n; i++) {
      pos[i] = i === root ? hip : r.up[i] < 0 ? r.at[i] : r.off[i].clone().applyQuaternion(rot[r.up[i]]).add(pos[r.up[i]]);
      const e = m.compose(pos[i], rot[i], one).multiply(r.inv[i]).elements, o = (f * n + i) * 12;
      for (let k = 0; k < 3; k++) data.set([e[k], e[4 + k], e[8 + k], e[12 + k]], o + k * 4);
    }
  });
  const t = new THREE.DataTexture(data, n * 3, rows.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
// Turn a bone so that it points a given way, bringing everything below it along
function aim(r, rot, bone, child, dir) {
  const i = r.id[bone], c = r.id[child], now = r.off[c].clone().normalize().applyQuaternion(rot[i]), t = Q().setFromUnitVectors(now, dir.clone().normalize());
  const below = (k) => { while (k >= 0) { if (k === i) return true; k = r.up[k]; } return false; };
  rot.forEach((q, k) => { if (below(k)) q.premultiply(t); });
}

function bakePerson(p, clips, names) {
  const r = rig(p), s = p.female ? 'f_' : 'm_', pelvis = r.id.Pelvis, k = r.at[pelvis].y / clips[`${s}idle`].hip[1], rows = [], out = {}, order = p.bones.map((b) => names.indexOf(b.name));
  const read = (c, f) => { const hip = V(c.hip[f * 3], c.hip[f * 3 + 1], c.hip[f * 3 + 2] - c.speed * f / 30).multiplyScalar(k); return { root: pelvis, hip, rot: order.map((o, i) => (o < 0 ? r.rot[i].clone() : Q().fromArray(c.rot, (f * names.length + o) * 4).normalize())) }; };
  for (const name of ['idle', 'walk', 'run', 'phone', 'sit']) {
    const c = clips[s + name] || clips[`m_${name}`]; out[name] = { at: rows.length, n: c.frames, speed: c.speed * k };
    for (let f = 0; f < c.frames; f++) rows.push(read(c, f));
  }
  const pose = (name, edit) => { const row = read(clips.m_sit, 0); edit(row.rot, row); out[name] = { at: rows.length, n: 1, speed: 0 }; rows.push(row); };
  const arms = (rot, wide, up, bend) => { for (const [q, x] of [['L', 1], ['R', -1]]) { aim(r, rot, `${q}_UpperArm`, `${q}_Forearm`, V(x * wide, -0.75, 0.62)); aim(r, rot, `${q}_Forearm`, `${q}_Hand`, V(x * bend, up, 1)); } };
  pose('ride', (rot) => { arms(rot, 0.28, 0.1, 0.02); for (const [q, x] of [['L', 1], ['R', -1]]) { aim(r, rot, `${q}_Thigh`, `${q}_Calf`, V(x * 0.3, -0.35, 1)); aim(r, rot, `${q}_Calf`, `${q}_Foot`, V(0, -1, -0.12)); } });
  pose('drive', (rot) => arms(rot, 0.2, 0.15, -0.12));
  pose('pillion', (rot) => { arms(rot, 0.3, -0.35, -0.1); for (const [q, x] of [['L', 1], ['R', -1]]) { aim(r, rot, `${q}_Thigh`, `${q}_Calf`, V(x * 0.42, -0.3, 1)); aim(r, rot, `${q}_Calf`, `${q}_Foot`, V(0, -1, -0.35)); } });
  return { bones: toTexture(r, rows), clips: out, hip: r.at[pelvis].y, width: p.bones.length * 3 };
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
attribute vec4 boneId; attribute vec4 boneW; attribute float pose; uniform sampler2D bones;
mat4 boneAt(float i, int row){ int x=int(i+.5)*3; vec4 a=texelFetch(bones,ivec2(x,row),0),b=texelFetch(bones,ivec2(x+1,row),0),c=texelFetch(bones,ivec2(x+2,row),0); return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.))); }
mat4 bend(){ int row=int(pose+.5); mat4 m=boneAt(boneId.x,row)*boneW.x; if(boneW.y>0.)m+=boneAt(boneId.y,row)*boneW.y; if(boneW.z>0.)m+=boneAt(boneId.z,row)*boneW.z; if(boneW.w>0.)m+=boneAt(boneId.w,row)*boneW.w; return m; }`;
const bendable = (m, bones, normals) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.bones = { value: bones }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BEND}`).replace('#include <begin_vertex>', `${normals ? '' : 'mat4 bm=bend();'} vec3 transformed=(bm*vec4(position,1.)).xyz;`);
    if (normals) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 bm=bend(); vec3 objectNormal=mat3(bm)*normal;');
  };
  m.customProgramCacheKey = () => `bend${normals}`; return m;
};

export class Crowd {
  constructor(scene, models, most = 40) {
    this.models = models.map((m, i) => {
      const cap = i ? most : 1, geo = m.geo; geo.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage));
      const mesh = new THREE.InstancedMesh(geo, bendable(new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide }), m.bones, true), cap);
      mesh.customDepthMaterial = bendable(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.5, side: THREE.DoubleSide }), m.bones, false);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
      return { ...m, mesh, cap, pose: geo.attributes.pose };
    });
  }
  begin() { for (const m of this.models) m.mesh.count = 0; }
  // Draw one body this frame. t: seconds into the clip. lean: fallen over, 0 to 1
  draw(i, clip, t, x, y, z, yaw, tilt = 0, size = 1, tint = WHITE) {
    const m = this.models[i], c = m.clips[clip], k = m.mesh.count; if (k >= m.cap) return; m.mesh.count++;
    let f = Math.floor(t * 30); if (clip === 'phone') { f %= 2 * c.n - 2; if (f >= c.n) f = 2 * c.n - 2 - f; } else f = ((f % c.n) + c.n) % c.n;
    m.pose.array[k] = c.at + f; O.position.set(x, y, z); O.rotation.set(tilt, yaw, 0, 'YXZ'); O.scale.setScalar(size); O.updateMatrix(); m.mesh.setMatrixAt(k, O.matrix); m.mesh.setColorAt(k, tint);
  }
  end() { for (const m of this.models) { m.mesh.visible = m.mesh.count > 0; if (!m.mesh.count) continue; m.pose.needsUpdate = m.mesh.instanceMatrix.needsUpdate = m.mesh.instanceColor.needsUpdate = true; } }
}
const O = new THREE.Object3D(), WHITE = new THREE.Color(1, 1, 1);
