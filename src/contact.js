import * as THREE from 'three';
// Soft dark patches where things meet the ground, for everything that moves
export const contactGeometry = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export const contactMaterial = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), im = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const x = Math.abs((i % 64) - 31.5) / 32, y = Math.abs(Math.floor(i / 64) - 31.5) / 32, a = Math.max(0, 1 - Math.max(0, x - 0.35) / 0.65) * Math.max(0, 1 - Math.max(0, y - 0.55) / 0.45); im.data[i * 4 + 3] = 255 * 0.72 * a * a * (3 - 2 * a); } g.putImageData(im, 0, 0); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); };
const O = new THREE.Object3D();
export class Contacts {
  constructor(scene, mat, cap = 260) { this.m = new THREE.InstancedMesh(contactGeometry(), mat, cap); this.cap = cap; this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = 1; scene.add(this.m); }
  begin() { this.m.count = 0; }
  put(x, y, z, yaw, w, l, pitch = 0, roll = 0) { if (this.m.count >= this.cap) return; O.position.set(x, y + 0.025, z); O.rotation.set(pitch, yaw, roll, 'YXZ'); O.scale.set(w, 1, l); O.updateMatrix(); this.m.setMatrixAt(this.m.count++, O.matrix); }
  end() { this.m.instanceMatrix.needsUpdate = true; }
}
