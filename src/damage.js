import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

// Dents: pushes the vertices near a hit inwards. Geometry must not be indexed.
const MAX = 0.62; // metres any point may move in total
export const dentable = (g, edge = 0.24) => new TessellateModifier(edge, 5).modify(g.index ? g.toNonIndexed() : g);
const noise = (x, y, z) => { const s = Math.sin(x * 57.3 + y * 131.7 + z * 93.1) * 43758.5; return s - Math.floor(s); };

export class Dents {
  constructor(geometries) {
    this.parts = geometries.map((g) => ({ g, p0: g.attributes.position.array.slice(), n0: g.attributes.normal.array.slice(), c0: g.attributes.color?.array.slice() }));
  }
  // (x, y, z): hit point, (dx, dz): direction of the push, both in the vehicle's own frame
  hit(x, y, z, dx, dz, depth, radius) {
    (this.log ??= []).push([x, y, z, dx, dz, depth, radius]);
    for (const { g, p0, c0 } of this.parts) {
      const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color?.array; let any = false;
      const reach = radius + MAX;
      for (let t = 0; t < p.length; t += 9) {
        if (Math.abs(p[t] - x) > reach || Math.abs(p[t + 2] - z) > reach) continue;
        let moved = 0;
        for (let i = t; i < t + 9; i += 3) {
          const ax = p0[i], ay = p0[i + 1], az = p0[i + 2], d = Math.hypot(ax - x, (ay - y) * 0.7, az - z); // measured on the undamaged shape, so shared corners stay together
          if (d >= radius) continue;
          const k = 1 - d / radius, r = noise(ax, ay, az), m = depth * k * k * (3 - 2 * k) * (0.6 + 0.8 * r);
          let ox = p[i] - ax + dx * m, oy = p[i + 1] - ay + (r - 0.45) * m * 0.55, oz = p[i + 2] - az + dz * m;
          const l = Math.hypot(ox, oy, oz); if (l > MAX) { ox *= MAX / l; oy *= MAX / l; oz *= MAX / l; }
          p[i] = ax + ox; p[i + 1] = Math.max(0.06, ay + oy); p[i + 2] = az + oz; moved = Math.max(moved, m);
          if (c && c0) { const s = Math.min(0.75, l * 2.1) * (0.45 + 0.55 * r); for (let q = 0; q < 3; q++) c[i + q] = c0[i + q] * (1 - s) + 0.09 * s; } // scraped paint
        }
        if (moved < 0.006) continue;
        any = true;
        const ux = p[t + 3] - p[t], uy = p[t + 4] - p[t + 1], uz = p[t + 5] - p[t + 2], vx = p[t + 6] - p[t], vy = p[t + 7] - p[t + 1], vz = p[t + 8] - p[t + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
        for (let i = t; i < t + 9; i += 3) { n[i] = nx / l; n[i + 1] = ny / l; n[i + 2] = nz / l; } // creased metal
      }
      if (any) { g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; if (c) g.attributes.color.needsUpdate = true; }
    }
  }
  repair() {
    this.log = [];
    for (const { g, p0, n0, c0 } of this.parts) {
      g.attributes.position.array.set(p0); g.attributes.normal.array.set(n0); if (c0) { g.attributes.color.array.set(c0); g.attributes.color.needsUpdate = true; }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    }
  }
}

// One pool of points for glass, sparks, dust and smoke
const N = 260;
export class Particles {
  constructor(scene) {
    this.i = 0; this.list = Array.from({ length: N }, () => ({ life: 0 }));
    const g = this.g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['color', 4], ['size', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * s), s).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { scale: { value: 500 } },
      vertexShader: 'attribute float size; attribute vec4 color; varying vec4 c; uniform float scale; void main(){ c=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*scale/max(.1,-m.z); }',
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=c.a*smoothstep(1.,.25,d); if(a<.01) discard; gl_FragColor=vec4(c.rgb,a);\n#include <colorspace_fragment>\n}' });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points);
  }
  add(o) { this.list[this.i = (this.i + 1) % N] = { max: o.life, grow: 0, fall: 9.8, drag: 0, ...o }; }
  crash(x, y, z, dv) {
    const r = () => Math.random() - 0.5, n = Math.min(34, 4 + dv * 3);
    for (let k = 0; k < n; k++) { const glass = k % 3; this.add({ x, y: y + r() * 0.4, z, vx: r() * dv, vy: 1 + Math.random() * dv * 0.45, vz: r() * dv, life: 0.5 + Math.random() * 0.6, floor: y - 0.6, size: glass ? 0.05 : 0.035, c: glass ? [0.75, 0.88, 0.92, 0.9] : [1, 0.72, 0.25, 1] }); }
    for (let k = 0; k < Math.min(8, dv); k++) this.add({ x, y: 0.3, z, vx: r() * 2, vy: 0.6, vz: r() * 2, life: 1.1, size: 0.6, grow: 1.6, fall: 0, drag: 2, c: [0.5, 0.46, 0.4, 0.35] });
  }
  dust(x, y, z, v, sand) { this.add({ x, y: y + 0.15, z, vx: (Math.random() - 0.5) * 1.4, vy: 0.5 + v * 0.05, vz: (Math.random() - 0.5) * 1.4, life: 0.9 + Math.random() * 0.8, size: 0.4 + v * 0.02, grow: 1.5, fall: 0.3, floor: y - 9, drag: 1.4, c: sand ? [0.76, 0.66, 0.5, 0.3] : [0.5, 0.42, 0.3, 0.26] }); }
  splash(x, y, z, v, n = 6) { for (let i = 0; i < n; i++) this.add({ x: x + (Math.random() - 0.5) * 1.6, y, z: z + (Math.random() - 0.5) * 1.6, vx: (Math.random() - 0.5) * v * 0.7, vy: 1 + Math.random() * v * 0.5, vz: (Math.random() - 0.5) * v * 0.7, life: 0.5 + Math.random() * 0.5, size: 0.1 + Math.random() * 0.22, grow: 0.5, fall: 9.8, floor: y - 0.3, c: [0.86, 0.93, 0.95, 0.55] }); }
  smoke(x, y, z, dark) { this.add({ x: x + (Math.random() - 0.5) * 0.5, y, z: z + (Math.random() - 0.5) * 0.5, vx: 0.3, vy: 1.5, vz: 0.1, life: 1.7, size: 0.35, grow: 1.1, fall: -0.4, drag: 0.5, c: dark ? [0.08, 0.08, 0.08, 0.55] : [0.75, 0.75, 0.75, 0.32] }); }
  update(dt) {
    const p = this.g.attributes.position.array, c = this.g.attributes.color.array, s = this.g.attributes.size.array;
    this.list.forEach((o, i) => {
      if (o.life <= 0) { s[i] = 0; c[i * 4 + 3] = 0; return; }
      o.life -= dt; const d = Math.exp(-o.drag * dt); o.vx *= d; o.vz *= d; o.vy -= o.fall * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.size += o.grow * dt;
      if (o.y < (o.floor || 0) + 0.03 && o.fall > 0) { o.y = (o.floor || 0) + 0.03; o.vy *= -0.3; o.vx *= 0.6; o.vz *= 0.6; }
      p.set([o.x, o.y, o.z], i * 3); c.set([o.c[0], o.c[1], o.c[2], o.c[3] * Math.min(1, (Math.max(0, o.life) / o.max) * 1.8)], i * 4); s[i] = o.size;
    });
    for (const a of Object.values(this.g.attributes)) a.needsUpdate = true;
  }
}
