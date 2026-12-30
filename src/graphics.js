import * as THREE from 'three';
import { Finish } from './post.js';
import { Glows, Rain, U, Weather } from './world/weather.js';

const PRESETS = {
  low: { ratio: 1, shadows: false, far: 220, near: 70, traffic: 72, people: 26 },
  high: { ratio: 2, shadows: true, far: 450, near: 150, traffic: 130, people: 50 },
  ultra: { ratio: 3, shadows: true, far: 620, near: 210, traffic: 150, people: 64, fine: true },
};
const FINE = [84, 4096], WIDE = [120, 6144], PLAIN = [62, 2048]; // how far shadows reach, in metres, and how finely
const chunk = THREE.ShaderChunk; // film-like colour
chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, 'vec3 CustomToneMapping( vec3 color ) { vec3 c = AgXToneMapping( color * 1.45 ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.26 ); c = pow( max( c, 0. ), vec3( 1.2 ) ) * 1.16; return c * vec3( 1.02, 1., .975 ); }');

export class Graphics {
  constructor(canvas, textures) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xffffff, 80, 400);
    this.weather = new Weather(this.renderer, this.scene, textures); this.rain = new Rain(this.scene); // light from the whole sky, measured from the sky photos

    const sun = this.sun = new THREE.DirectionalLight(0xffecd0, 4.2);
    const c = sun.shadow.camera;
    c.near = 10; c.far = 300; this.shadows(PLAIN); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004;
    this.scene.add(sun, sun.target);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), this.weather.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false;
    this.scene.add(this.sky); this.finish = new Finish(this.renderer);
  }

  shadows([span, size]) {
    if (this.span === span) return; const s = this.sun.shadow, c = s.camera, max = this.renderer.capabilities.maxTextureSize; this.span = span; this.grain = Math.min(size, max);
    c.left = c.bottom = -span; c.right = c.top = span; c.updateProjectionMatrix(); s.mapSize.setScalar(this.grain); s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null;
  }

  lamps(list) { this.glows = new Glows(this.scene, list); }

  setQuality(name, camera) {
    const q = PRESETS[name] || PRESETS.high;
    this.quality = PRESETS[name] ? name : 'high'; this.preset = q; this.rich = q.shadows;
    this.sun.castShadow = q.shadows; this.renderer.shadowMap.enabled = q.shadows;
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    camera.far = 4200; this.finish.ultra.value = q.fine ? 1 : 0; this.open = -1; this.finish.shafts.value = 1; this.finish.on.value = 1; this.ratio = q.ratio; this.shadows(q.fine ? WIDE : this.rich ? FINE : PLAIN);
    this.resize(camera);
  }

  // Out of town the air is clearer and the view goes further, more so from a height
  air(open, y) { const k = Math.round(open * 50) / 50, h = Math.round(Math.max(0, y) / 4) * 4, w = this.weather.now.view ?? 1; if (k === this.open && h === this.up && w === this.seen) return; this.open = k; this.up = h; this.seen = w; const f = this.scene.fog, q = this.preset.far, big = this.rich ? 1500 : 1000, near = q * 0.3, far = q * 0.95; f.near = (near + (110 + h - near) * k) * w * w; f.far = (far + (big + h * 11 - far) * k) * (0.35 + 0.65 * w); }

  resize(camera) {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.ratio));
    this.renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); if (this.rich) this.finish.resize();
  }

  // Called twice a second. If the phone cannot keep up, draw fewer pixels.
  adapt(fps, camera) {
    this.slow = fps < 54 ? (this.slow || 0) + 1 : 0;
    if (this.slow < 6) return; this.slow = 0; const f = this.finish;
    if (this.rich && this.span > PLAIN[0]) this.shadows(this.span > FINE[0] ? FINE : PLAIN); else if (this.rich && f.shafts.value) f.shafts.value = 0; else if (this.ratio > 2 && devicePixelRatio > 2) { this.ratio = 2; this.resize(camera); } else if (this.rich && f.on.value) f.on.value = 0; else if (this.ratio > 1) { this.ratio = Math.max(1, Math.min(this.ratio, devicePixelRatio) - 0.25); this.resize(camera); }
  }

  render(camera, focus, indoors = false) {
    const W = this.weather, now = W.now; W.apply(); const SUN = W.dir; this.sun.color.copy(W.sun); this.sun.intensity = now.power; this.scene.environmentIntensity = now.env; this.scene.fog.color.setRGB(...now.haze); this.renderer.toneMappingExposure = now.expo; this.rain.update(W, indoors); this.finish.light(W);
    const map = this.renderer.shadowMap; this.n = (this.n || 0) + 1; map.autoUpdate = !indoors; if (indoors && this.n % 6 === 0) map.needsUpdate = true; // under a roof the sun's shadow hardly changes
    // The shadow area travels with the car in whole-texel steps, or edges shimmer.
    const s = this.sun, step = (2 * this.span) / this.grain;
    s.position.copy(focus).addScaledVector(SUN, 130); s.target.position.copy(focus);
    s.target.updateMatrixWorld(); s.updateMatrixWorld();
    if (s.castShadow) {
      const m = s.shadow.camera; m.position.copy(s.position); m.lookAt(focus); m.updateMatrixWorld();
      const right = new THREE.Vector3().setFromMatrixColumn(m.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(m.matrixWorld, 1);
      const fix = right.clone().multiplyScalar(-(focus.dot(right) % step)).addScaledVector(up, -(focus.dot(up) % step));
      s.position.add(fix); s.target.position.add(fix);
    }
    if (!this.rich || this.plain) return this.renderer.render(this.scene, camera);
    if (this.plain === undefined) { this.plain = !this.finish.works(this.scene, camera, s.castShadow ? s.shadow : null); if (this.plain) return this.render(camera, focus, indoors); }
    this.finish.render(this.scene, camera, s.castShadow ? s.shadow : null);
  }
}
