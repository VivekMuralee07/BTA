// The finish on High: soft darkness in corners and under things (from the depth
// of the picture), sunbeams through the leaves (from the shadow map), a little glow round bright spots, and the film-like colour.
import * as THREE from 'three';
const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', quad = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, defines, depthTest: false, depthWrite: false });
const DEPTH = 'uniform highp sampler2D depth; uniform vec4 lens; float dist(vec2 p){ float z = texture2D(depth, p).r; return lens.x * lens.y / (lens.y - z * (lens.y - lens.x)); }';

export class Finish {
  constructor(renderer) {
    this.r = renderer; const half = THREE.HalfFloatType, o = { type: half, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: half, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.main.texture.minFilter = THREE.LinearFilter;
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.glow = new THREE.WebGLRenderTarget(4, 4, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.lens = { value: new THREE.Vector4() }; this.px = { value: new THREE.Vector2() }; this.on = { value: 1 }; this.shafts = { value: 1 }; this.sun = { value: null }; this.toSun = { value: new THREE.Matrix4() }; this.eye = { value: new THREE.Matrix4() }; this.towards = { value: new THREE.Vector3() };
    this.aoPass = quad({ depth: { value: this.main.depthTexture }, lens: this.lens, px: this.px, sun: this.sun, toSun: this.toSun, eye: this.eye, towards: this.towards, shafts: this.shafts }, `${DEPTH} uniform vec2 px; uniform highp sampler2DShadow sun; uniform mat4 toSun, eye; uniform vec3 towards; uniform float shafts; varying vec2 v;
      vec3 at(vec2 p){ float d = dist(p); return vec3((p * 2. - 1.) * lens.zw * d, d); }
      void main(){ vec3 c = at(v); float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), beam = 0.;
        if (shafts > .5) { // walk along the view and count how much of the air is in the sun
          float len = min(c.z, 60.); vec3 o = eye[3].xyz, e = mat3(eye) * (vec3(c.xy, -c.z) * (len / c.z));
          for (int i = 0; i < 12; i++) { float q = (float(i) + a0) / 12.; q *= q; vec4 s = toSun * vec4(o + e * q, 1.); s.xyz = s.xyz / s.w; beam += (any(lessThan(s.xy, vec2(0.))) || any(greaterThan(s.xy, vec2(1.))) ? 1. : texture(sun, vec3(s.xy, s.z - .0006))) * (2. * (float(i) + a0) / 12.) / 12.; }
          float k = max(dot(normalize(e), towards), 0.); beam *= (1. - exp(-len * .018)) * (.16 + .84 * pow(k, 5.)); }
        if (c.z > 90.) { gl_FragColor = vec4(1., beam, 0., 1.); return; }
        vec3 r = at(v + vec2(px.x, 0.)), l = at(v - vec2(px.x, 0.)), u = at(v + vec2(0., px.y)), b = at(v - vec2(0., px.y));
        vec3 dx = abs(r.z - c.z) < abs(c.z - l.z) ? r - c : c - l, dy = abs(u.z - c.z) < abs(c.z - b.z) ? u - c : c - b; vec3 n = normalize(cross(dy, dx)); n *= -sign(dot(n, c));
        float R = .75 + c.z * .012, s = 0., a = a0 * 6.2832; vec2 k = R / (c.z * lens.zw) * .5; k *= min(1., .16 / k.y);
        for (int i = 0; i < 14; i++) { float q = (float(i) + .5) / 14.; a += 2.39996; vec3 e = at(v + vec2(cos(a), sin(a)) * k * q) - c; float d = length(e) + 1e-4; s += max(0., dot(e, n) / d - .08) * smoothstep(R * 1.7, R * .5, d); }
        float ao = 1. - s / 14. * 1.9; gl_FragColor = vec4(mix(clamp(ao, 0., 1.), 1., smoothstep(45., 90., c.z)), beam, 0., 1.); }`);
    this.glowPass = quad({ map: { value: this.main.texture } }, 'uniform sampler2D map; varying vec2 v; void main(){ vec4 t = texture2D(map, v); vec3 c = min(t.rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.1, 2.6, l) * t.a, 1.); }');
    this.last = quad({ map: { value: this.main.texture }, aoMap: { value: this.ao.texture }, glow: { value: this.glow.texture }, depth: { value: this.main.depthTexture }, lens: this.lens, px: this.px, on: this.on }, `${DEPTH} uniform sampler2D map, aoMap, glow; uniform vec2 px; uniform float on; varying vec2 v;
      void main(){ vec4 t = texture2D(map, v); float ao = 1., beam = 0.; if (on > .5) { float d = dist(v), w = 0., s = 0., u = 0.; for (int i = 0; i < 9; i++) { vec2 o = v + (vec2(float(i % 3), float(i / 3)) - 1.) * px * 1.35; float q = 1. / (.02 + abs(dist(o) - d) / d); vec2 m = texture2D(aoMap, o).rg; s += m.r * q; u += m.g * q; w += q; } ao = s / w; beam = u / w; }
        vec3 g = textureLod(glow, v, 2.).rgb * .3 + textureLod(glow, v, 3.5).rgb * .35 + textureLod(glow, v, 5.).rgb * .35;
        float l = dot(t.rgb, vec3(.3, .6, .1)); ao = mix(ao, 1., smoothstep(.5, 2.5, l) * .5); gl_FragColor = vec4(t.rgb * mix(vec3(1.), pow(vec3(ao), vec3(1., 1.06, 1.12)), t.a) + g * .22 + vec3(1., .8, .52) * beam * .62 * t.a, 1.); vec3 raw = t.rgb;
        #include <tonemapping_fragment>
        gl_FragColor.rgb = mix(raw, gl_FragColor.rgb, clamp(t.a, 0., 1.));
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
      }`);
    this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.last); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  resize() { const s = this.r.getDrawingBufferSize(new THREE.Vector2()); this.main.setSize(s.x, s.y); const w = s.x >> 1, h = s.y >> 1; this.ao.setSize(w, h); this.glow.setSize(w >> 1, h >> 1); this.px.value.set(1 / w, 1 / h); }
  #pass(m, to) { this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, camera, shadow) {
    const r = this.r, i = r.info, t = Math.tan(camera.fov * Math.PI / 360); this.lens.value.set(camera.near, camera.far, t * camera.aspect, t); r.setRenderTarget(this.main); r.render(scene, camera); const map = shadow?.map?.depthTexture; if (map) { this.sun.value = map; this.toSun.value.copy(shadow.matrix); this.eye.value.copy(camera.matrixWorld); } const had = this.shafts.value; if (!map) this.shafts.value = 0; const n = i.render.calls, k = i.render.triangles, s = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const need = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    if (this.on.value) this.#pass(this.aoPass, this.ao); this.#pass(this.glowPass, this.glow); this.#pass(this.last, null); this.shafts.value = had; r.shadowMap.autoUpdate = s; r.shadowMap.needsUpdate = need; i.render.calls = n; i.render.triangles = k;
  }
  // Some phones cannot do this; better plain than black
  works(scene, camera, shadow) { try { this.render(scene, camera, shadow); const g = this.r.getContext(), p = new Uint8Array(4 * 16 * 16), s = this.r.getDrawingBufferSize(new THREE.Vector2()); g.readPixels(s.x >> 1, s.y * 0.75 | 0, 16, 16, g.RGBA, g.UNSIGNED_BYTE, p); return !g.getError() && p.some((v, i) => i % 4 < 3 && v > 8); } catch { return false; } }
}
