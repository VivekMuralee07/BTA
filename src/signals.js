import * as THREE from 'three';
import { share } from './world/weather.js';
import { paintParts, box } from './world/models.js';

// Traffic signals at the bigger junctions. As at most Bengaluru junctions, one
// road gets green at a time, so with four roads you wait about a minute and a
// half. Each signal shows the seconds left.
const GREEN = [0, 13, 20, 28], AMBER = 3, CLEAR = 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Signals {
  // lanes come from Traffic: { ej: junction, y1: heading at the end, cls, line, short }
  constructor(lanes, world, scene, material) {
    this.sites = new Map(); this.heads = []; this.t = 0;
    const by = new Map(); for (const l of lanes) if (!l.short) { if (!by.has(l.ej)) by.set(l.ej, []); by.get(l.ej).push(l); }
    for (const [j, list] of by) {
      const arms = []; for (const l of list) { let a = arms.find((q) => Math.abs(wrap(q.yaw - l.y1)) < 0.6); if (!a) arms.push(a = { yaw: l.y1, cls: 0, lanes: [] }); a.cls = Math.max(a.cls, l.cls); a.lanes.push(l); }
      if (arms.length < 3 || arms.filter((a) => a.cls >= 2).length < 2) continue;
      const [x, z] = arms[0].lanes[0].line.at(-1); if ([...this.sites.values()].some((s) => Math.hypot(s.x - x, s.z - z) < 55)) continue; // not two sets side by side
      arms.sort((a, b) => a.yaw - b.yaw); let at = 0; for (const a of arms) { a.from = at; a.green = GREEN[a.cls]; at += a.green + AMBER + CLEAR; }
      const site = { arms, cycle: at, shift: (this.sites.size * 23) % at, x, z }; this.sites.set(j, site); for (const a of arms) this.#place(a, site, world);
    }
    this.#build(scene, material, world);
  }

  #place(arm, site, world) {
    // Stop line across the approach; the post stands on the left pavement beside it
    const ends = arm.lanes.map((l) => l.line.at(-1)), s = Math.sin(arm.yaw), c = Math.cos(arm.yaw), side = (p) => p[0] * c - p[1] * s, left = ends.reduce((a, b) => (side(b) > side(a) ? b : a)); let d = 0.5;
    while (d < 9 && world.heightAt(left[0] + c * d, left[1] - s * d) < 0.1) d += 0.25;
    if (d >= 9) d = 2.4; arm.half = (Math.max(...ends.map(side)) - Math.min(...ends.map(side))) / 2 + 1.5; arm.mid = [ends.reduce((a, b) => a + b[0], 0) / ends.length, ends.reduce((a, b) => a + b[1], 0) / ends.length];
    const x = left[0] + c * (d + 0.45), z = left[1] - s * (d + 0.45); this.heads.push({ arm, site, x, z, yaw: arm.yaw, reach: Math.min(5, d + 1.2) }); world.collision.addCircle(x, z, 0.13);
  }

  // 'g', 'a' or 'r', and the seconds left before it changes
  state(site, arm) {
    const t = (this.t + site.shift) % site.cycle, d = (t - arm.from + site.cycle) % site.cycle;
    if (d < arm.green) return ['g', arm.green - d]; if (d < arm.green + AMBER) return ['a', arm.green + AMBER - d]; return ['r', site.cycle - d];
  }
  at(j, yaw) { const s = this.sites.get(j); if (!s) return null; const a = s.arms.reduce((p, q) => (Math.abs(wrap(q.yaw - yaw)) < Math.abs(wrap(p.yaw - yaw)) ? q : p)); return this.state(s, a); }
  // Is it safe for people to cross near (x, z)? Only while no arm close by has green
  walk(x, z) { for (const s of this.sites.values()) for (const a of s.arms) if (Math.hypot(a.mid[0] - x, a.mid[1] - z) < 14) return this.state(s, a)[0] === 'r' && this.state(s, a)[1] > 7; return null; }

  #build(scene, material) {
    const S = '#5b6165', K = '#141617', Y = '#d9b21c', post = [[S, box(0.13, 5.4, 0.13, 0, 2.7, 0)], [K, box(0.42, 1.2, 0.2, 0, 3.0, -0.12)], [K, box(0.46, 0.4, 0.2, 0, 3.86, -0.12)]]; for (let i = 0; i < 6; i++) post.push([i % 2 ? K : Y, box(0.15, 0.22, 0.15, 0, 0.35 + i * 0.22, 0)]);
    for (let i = 0; i < 3; i++) post.push([K, box(0.34, 0.03, 0.2, 0, 3.55 - i * 0.37, -0.3)]);
    const arm = paintParts([[S, box(1, 0.1, 0.1, -0.5, 5.3, 0)]]), over = paintParts([[K, box(0.44, 1.2, 0.2, 0, 4.75, -0.1)], [K, box(0.46, 0.4, 0.2, 0, 5.6, -0.1)]]), geo = paintParts(post), n = this.heads.length, o = new THREE.Object3D(); if (!n) return;
    const many = (g, m, count) => { const q = new THREE.InstancedMesh(g, m, count); q.frustumCulled = false; q.castShadow = m === material; scene.add(q); return q; };
    const A = many(geo, material, n), B = many(arm, material, n), C = many(over, material, n); this.lamps = many(new THREE.CircleGeometry(0.14, 14).rotateY(Math.PI), new THREE.MeshBasicMaterial({ toneMapped: false }), n * 6);
    // Seconds: a strip with the ten figures and a blank
    const c = document.createElement('canvas'); c.width = 704; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#050505'; g.fillRect(0, 0, 704, 96); g.fillStyle = '#fff'; g.font = '700 86px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 10; i++) g.fillText(i, i * 64 + 32, 52);
    const strip = new THREE.CanvasTexture(c), dm = new THREE.MeshBasicMaterial({ map: strip, toneMapped: false }); dm.onBeforeCompile = (s) => { share(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float figure;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x=(vMapUv.x+figure)/11.;'); };
    const dg = new THREE.PlaneGeometry(0.18, 0.3).rotateY(Math.PI); this.figure = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 1).setUsage(THREE.DynamicDrawUsage); dg.setAttribute('figure', this.figure); this.digits = many(dg, dm, n * 4);
    this.heads.forEach((h, i) => { // everything faces the drivers coming towards it
      const s = Math.sin(h.yaw), k = Math.cos(h.yaw), put = (m, idx, right, y, fwd, sx = 1) => { o.position.set(h.x - k * right + s * fwd, y, h.z + s * right + k * fwd); o.rotation.set(0, h.yaw, 0); o.scale.set(sx, 1, 1); o.updateMatrix(); m.setMatrixAt(idx, o.matrix); };
      put(A, i, 0, 0.1, 0); put(B, i, 0, 0.1, 0, h.reach); put(C, i, h.reach, 0.1, 0);
      [[0, 3.47, 3.96], [h.reach, 5.22, 5.7]].forEach(([r, y, dy], q) => { for (let l = 0; l < 3; l++) put(this.lamps, i * 6 + q * 3 + l, r, y - l * 0.37, -0.235); for (let l = 0; l < 2; l++) put(this.digits, i * 4 + q * 2 + l, r + (l ? 0.1 : -0.1), dy, -0.235); });
    });
    const line = new THREE.PlaneGeometry(1, 0.4).rotateX(-Math.PI / 2), stop = many(line, new THREE.MeshStandardMaterial({ color: '#d9d9d2', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); stop.receiveShadow = true;
    this.heads.forEach((h, i) => { const { arm: a } = h; o.position.set(a.mid[0] + Math.sin(a.yaw) * 0.5, 0.02, a.mid[1] + Math.cos(a.yaw) * 0.5); o.rotation.set(0, a.yaw, 0); o.scale.set(a.half * 2, 1, 1); o.updateMatrix(); stop.setMatrixAt(i, o.matrix); });
  }

  // The lit lamp of each head, for the glow round it at night
  *glow() { for (const h of this.heads) { const on = 'rag'.indexOf(this.state(h.site, h.arm)[0]), c = LIT[on], s = Math.sin(h.yaw), k = Math.cos(h.yaw); if (on < 0) continue; for (const [r, y] of [[0, 3.57], [h.reach, 5.32]]) yield [h.x - k * r - s * 0.3, y - on * 0.37, h.z + s * r - k * 0.3, c.r * 1.6, c.g * 1.6, c.b * 1.6, 0.75]; } }
  update(dt) {
    this.t += dt; if (!this.lamps || (this.next = (this.next || 0) - dt) > 0) return; this.next = 0.2;
    this.heads.forEach((h, i) => {
      const [s, left] = this.state(h.site, h.arm), on = 'rag'.indexOf(s), sec = Math.min(199, Math.ceil(left)), col = LIT[on];
      for (let q = 0; q < 2; q++) { for (let l = 0; l < 3; l++) this.lamps.setColorAt(i * 6 + q * 3 + l, l === on ? LIT[l] : OFF[l]); [sec >= 10 ? Math.floor(sec / 10) % 10 : 10, sec % 10].forEach((v, l) => { this.figure.array[i * 4 + q * 2 + l] = v; this.digits.setColorAt(i * 4 + q * 2 + l, col); }); }
    });
    this.lamps.instanceColor.needsUpdate = this.digits.instanceColor.needsUpdate = this.figure.needsUpdate = true;
  }
}
const LIT = ['#ff2a1a', '#ffb01f', '#25e07a'].map((c) => new THREE.Color(c)), OFF = ['#3a0d0a', '#3a2a0a', '#08301c'].map((c) => new THREE.Color(c));
