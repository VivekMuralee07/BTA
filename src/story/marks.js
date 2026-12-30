// Light on the ground where something is to be done, and a floating pointer above it
import * as THREE from 'three';
const COL = { goal: '#ffc21a', gate: '#ffc21a', foe: '#ff3b22', story: '#ffc21a', job: '#25d0ac', garage: '#9fc0d8', heist: '#e06ab8', home: '#6aa9f0' }, MOST = 16;
export class Marks {
  constructor(scene, world) {
    this.world = world; this.time = 0; const ring = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), tip = new THREE.OctahedronGeometry(0.17).scale(0.8, 1.35, 0.8); this.list = [];
    for (let i = 0; i < MOST; i++) {
      const glow = new THREE.Mesh(ring, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, t: { value: 0 } }, vertexShader: 'varying float h; varying vec2 q; void main(){ h=position.y; q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float t; varying float h; varying vec2 q; void main(){ float a=pow(1.-h,2.4)*.75+smoothstep(.05,.0,h)*.8; a*=.8+.2*sin(q.x*50.26+t*3.); gl_FragColor=vec4(c*a,1.); }' }));
      const top = new THREE.Mesh(tip, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false })); glow.visible = top.visible = false; glow.frustumCulled = top.frustumCulled = true; scene.add(glow, top); this.list.push({ glow, top });
    }
  }
  render(spots, at) {
    const near = spots.length > MOST ? [...spots].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)) : spots;
    this.list.forEach(({ glow, top }, i) => { const s = near[i]; glow.visible = !!s && !s.low && !s.up; top.visible = !!s && s.kind !== 'gate'; if (!s) return; const y = s.y ?? this.world.footAt(s.x, s.z), w = s.wide || 0.75, col = COL[s.kind] || COL.goal, far = Math.hypot(s.x - at.x, s.z - at.z), k = 1 + Math.min(2.2, far / 45); glow.position.set(s.x, y + 0.02, s.z); glow.scale.set(w, s.kind === 'gate' ? 5 : 1.3 + (w > 1 ? 1 : 0), w); glow.material.uniforms.c.value.set(col); glow.material.uniforms.t.value = this.time; top.position.set(s.x, y + (s.up || 1.5) + 0.35 + Math.sin(this.time * 3 + i) * 0.07, s.z); top.scale.setScalar((s.low ? 0.75 : 1) * k); top.rotation.y = this.time * 1.8; top.material.color.set(col); });
  }
}
