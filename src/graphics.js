import * as THREE from 'three';
import { Finish } from './post.js';

const PRESETS = {
  low: { ratio: 1, shadows: false, far: 220, near: 70, traffic: 72, people: 26 },
  high: { ratio: 2, shadows: true, far: 450, near: 150, traffic: 130, people: 50 },
};
const HAZE = 0xa9b3c2, FINE = [84, 4096], PLAIN = [62, 2048]; // how far shadows reach, in metres, and how finely
const SUN = new THREE.Vector3(0.556, 0.745, 0.368).normalize() // where the sun sits in sky.webp;

const SUNLIT = `vec3(${SUN.toArray().map((v) => v.toFixed(4)).join()})`;

// Haze that glows towards the sun, on everything, and film-like colour
const chunk = THREE.ShaderChunk;
chunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vFogDir;\n#endif';
chunk.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z; vFogDir=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
chunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir; uniform float fogNear,fogFar;\n#endif';
chunk.fog_fragment = `#ifdef USE_FOG\nfloat fogFactor=smoothstep(fogNear,fogFar,vFogDepth); fogFactor=max(fogFactor,.2*(1.-exp(-vFogDepth*.007))); float fogSun=pow(max(dot(normalize(vFogDir),${SUNLIT}),0.),5.);\ngl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,vec3(1.,.86,.66),fogSun*.6),fogFactor);\n#endif`;
chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, 'vec3 CustomToneMapping( vec3 color ) { vec3 c = AgXToneMapping( color * 1.45 ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.26 ); c = pow( max( c, 0. ), vec3( 1.2 ) ) * 1.16; return c * vec3( 1.02, 1., .975 ); }');

export class Graphics {
  constructor(canvas, textures) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(HAZE, 80, 400);
    // Light from the whole sky, measured from the sky photo itself
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(textures.env).texture; pmrem.dispose();
    this.scene.environmentIntensity = 1.25;

    const sun = this.sun = new THREE.DirectionalLight(0xffecd0, 4.2);
    const c = sun.shadow.camera;
    c.near = 10; c.far = 300; this.shadows(PLAIN); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004;
    this.scene.add(sun, sun.target);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { sky: { value: textures.sky }, haze: { value: new THREE.Color(HAZE) } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.); }',
      fragmentShader: `uniform sampler2D sky; uniform vec3 haze; varying vec3 d;
        void main(){ vec3 n=normalize(d); vec2 uv=vec2(atan(n.z,n.x)/6.2831853+.5, asin(clamp(n.y,0.,1.))/1.5707963);
          float g=pow(max(dot(n,${SUNLIT}),0.),5.); gl_FragColor=vec4(mix(mix(haze,vec3(1.,.86,.66),g*.6), texture2D(sky,uv).rgb*1.12+vec3(.3,.22,.1)*pow(g,3.), smoothstep(.015,.16,n.y)),0.);
          #include <colorspace_fragment>
        }`,
    }));
    this.sky.renderOrder = -1; this.sky.frustumCulled = false;
    this.scene.add(this.sky); this.finish = new Finish(this.renderer);
  }

  shadows([span, size]) {
    if (this.span === span) return; const s = this.sun.shadow, c = s.camera, max = this.renderer.capabilities.maxTextureSize; this.span = span; this.grain = Math.min(size, max);
    c.left = c.bottom = -span; c.right = c.top = span; c.updateProjectionMatrix(); s.mapSize.setScalar(this.grain); s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null;
  }

  setQuality(name, camera) {
    const q = PRESETS[name] || PRESETS.high;
    this.quality = PRESETS[name] ? name : 'high'; this.preset = q;
    this.sun.castShadow = q.shadows; this.renderer.shadowMap.enabled = q.shadows;
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.scene.fog.near = q.far * 0.3; this.scene.fog.far = q.far * 0.95;
    camera.far = 4200; this.finish.towards.value.copy(SUN); this.open = -1; this.finish.shafts.value = 1; this.finish.on.value = 1; this.ratio = q.ratio; this.shadows(this.quality === 'high' ? FINE : PLAIN);
    this.resize(camera);
  }

  // Out of town the air is clearer and the view goes further, more so from a height
  air(open, y) { const k = Math.round(open * 50) / 50, h = Math.round(Math.max(0, y) / 4) * 4; if (k === this.open && h === this.up) return; this.open = k; this.up = h; const f = this.scene.fog, q = this.preset.far, big = this.quality === 'high' ? 1500 : 1000, near = q * 0.3, far = q * 0.95; f.near = near + (110 + h - near) * k; f.far = far + (big + h * 11 - far) * k; }

  resize(camera) {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.ratio));
    this.renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); if (this.quality === 'high') this.finish.resize();
  }

  // Called twice a second. If the phone cannot keep up, draw fewer pixels.
  adapt(fps, camera) {
    this.slow = fps < 54 ? (this.slow || 0) + 1 : 0;
    if (this.slow >= 6 && this.quality === 'high' && this.finish.shafts.value) { this.finish.shafts.value = 0; this.shadows(PLAIN); this.slow = 0; } else if (this.slow >= 6 && this.quality === 'high' && this.finish.on.value) { this.finish.on.value = 0; this.slow = 0; } else if (this.slow >= 6 && this.ratio > 1) { this.ratio = Math.max(1, Math.min(this.ratio, devicePixelRatio) - 0.25); this.slow = 0; this.resize(camera); }
  }

  render(camera, focus, indoors = false) {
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
    if (this.quality !== 'high' || this.plain) return this.renderer.render(this.scene, camera);
    if (this.plain === undefined) { this.plain = !this.finish.works(this.scene, camera, s.castShadow ? s.shadow : null); if (this.plain) return this.render(camera, focus, indoors); }
    this.finish.render(this.scene, camera, s.castShadow ? s.shadow : null);
  }
}
