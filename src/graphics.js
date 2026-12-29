import * as THREE from 'three';

const PRESETS = {
  low: { ratio: 1, shadows: false, far: 220, near: 70, traffic: 50, people: 24 },
  high: { ratio: 2, shadows: true, far: 380, near: 130, traffic: 90, people: 46 },
};
const HAZE = 0xa9b3c2, SHADOW_SPAN = 62, SHADOW_MAP = 2048;
const SUN = new THREE.Vector3(0.556, 0.745, 0.368).normalize() // where the sun sits in sky.webp;

export class Graphics {
  constructor(canvas, textures) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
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
    c.left = c.bottom = -SHADOW_SPAN; c.right = c.top = SHADOW_SPAN; c.near = 10; c.far = 260;
    sun.shadow.mapSize.setScalar(SHADOW_MAP); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004;
    this.scene.add(sun, sun.target);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { sky: { value: textures.sky }, haze: { value: new THREE.Color(HAZE) } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
      fragmentShader: `uniform sampler2D sky; uniform vec3 haze; varying vec3 d;
        void main(){ vec3 n=normalize(d); vec2 uv=vec2(atan(n.z,n.x)/6.2831853+.5, asin(clamp(n.y,0.,1.))/1.5707963);
          gl_FragColor=vec4(mix(haze, texture2D(sky,uv).rgb*1.12, smoothstep(.015,.16,n.y)),1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.sky.renderOrder = -1; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }

  setQuality(name, camera) {
    const q = PRESETS[name] || PRESETS.high;
    this.quality = PRESETS[name] ? name : 'high'; this.preset = q;
    this.sun.castShadow = q.shadows; this.renderer.shadowMap.enabled = q.shadows;
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.scene.fog.near = q.far * 0.3; this.scene.fog.far = q.far * 0.95;
    camera.far = q.far; this.ratio = q.ratio;
    this.resize(camera);
  }

  resize(camera) {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.ratio));
    this.renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  // Called twice a second. If the phone cannot keep up, draw fewer pixels.
  adapt(fps, camera) {
    this.slow = fps < 54 ? (this.slow || 0) + 1 : 0;
    if (this.slow >= 6 && this.ratio > 1) { this.ratio = Math.max(1, Math.min(this.ratio, devicePixelRatio) - 0.25); this.slow = 0; this.resize(camera); }
  }

  render(camera, focus) {
    // The shadow area travels with the car in whole-texel steps, or edges shimmer.
    const s = this.sun, step = (2 * SHADOW_SPAN) / SHADOW_MAP;
    s.position.copy(focus).addScaledVector(SUN, 130); s.target.position.copy(focus);
    s.target.updateMatrixWorld(); s.updateMatrixWorld();
    if (s.castShadow) {
      const m = s.shadow.camera; m.position.copy(s.position); m.lookAt(focus); m.updateMatrixWorld();
      const right = new THREE.Vector3().setFromMatrixColumn(m.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(m.matrixWorld, 1);
      const fix = right.clone().multiplyScalar(-(focus.dot(right) % step)).addScaledVector(up, -(focus.dot(up) % step));
      s.position.add(fix); s.target.position.add(fix);
    }
    this.renderer.render(this.scene, camera);
  }
}
