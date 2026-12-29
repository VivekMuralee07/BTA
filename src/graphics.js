import * as THREE from 'three';

const PRESETS = {
  low: { ratio: 1, shadows: false, far: 260 },
  high: { ratio: 2, shadows: true, far: 480 },
};
const HAZE = 0xc9d9e2, SHADOW_SPAN = 62, SHADOW_MAP = 2048;
const SUN = new THREE.Vector3(0.55, 0.85, 0.42).normalize();

export class Graphics {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(HAZE, 80, 400);
    this.scene.add(new THREE.HemisphereLight(0xcfe4f5, 0x8a7a66, 1.7));

    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 3.1);
    const c = sun.shadow.camera;
    c.left = c.bottom = -SHADOW_SPAN; c.right = c.top = SHADOW_SPAN; c.near = 10; c.far = 260;
    sun.shadow.mapSize.setScalar(SHADOW_MAP); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004;
    this.scene.add(sun, sun.target);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { haze: { value: new THREE.Color(HAZE) }, top: { value: new THREE.Color(0x3f7fb8) }, sun: { value: SUN } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
      fragmentShader: `uniform vec3 haze,top,sun; varying vec3 d;
        void main(){ vec3 n=normalize(d); vec3 c=mix(haze,top,pow(smoothstep(0.,.75,n.y),.7));
          float s=max(dot(n,sun),0.); c+=vec3(1.,.85,.6)*(pow(s,700.)*3.+pow(s,12.)*.18);
          gl_FragColor=vec4(c,1.);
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
    camera.far = q.far;
    this.resize(camera);
  }

  resize(camera) {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.preset.ratio));
    this.renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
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
