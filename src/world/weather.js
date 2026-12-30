// The hour and the weather: where the sun is, what the sky looks like, street
// lamps, wet ground and rain. Every surface reads the same few numbers from here.
import * as THREE from 'three';
const v = (value) => ({ value }), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dir = (x, z, up) => new THREE.Vector3(x, 0, z).normalize().multiplyScalar(Math.cos(up)).setY(Math.sin(up));
export const SUN = new THREE.Vector3(0.556, 0.745, 0.368).normalize(); // where the sun sits in sky.webp

export const U = {
  sunDir: v(SUN.clone()), sunAmt: v(1), hazeSun: v(new THREE.Vector4(1, 0.86, 0.66, 0.6)), // haze towards the sun; how much of it
  grid: v(null), gridBox: v(new THREE.Vector4(-620, -1720, 1 / 1440, 1 / 2340)), // the baked light of the town, see tools/bake/light.py
  night: v(0), wet: v(0), rainAmt: v(0), clock: v(0), lampCol: v(new THREE.Vector3()), shopCol: v(new THREE.Vector3()), bounce: v(new THREE.Vector3()),
  beamPos: v(new THREE.Vector3(0, -99, 0)), beamDir: v(new THREE.Vector4(0, 0, 1, 0)), // the player's own headlamps
  indoor: v(new THREE.Vector4(0, 0, 0, 0)), // x, z, reach and strength of a room's own light
};
export const share = (s) => Object.assign(s.uniforms, U);
THREE.Material.prototype.onBeforeCompile = function (s) { share(s); };

export const PUDDLE = `
float pHash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float pNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(pHash(i), pHash(i + vec2(1., 0.)), f.x), mix(pHash(i + vec2(0., 1.)), pHash(i + vec2(1., 1.)), f.x), f.y); }
float puddle(vec2 p){ return smoothstep(.5, .66, pNoise(p * .33) * .62 + pNoise(p * 1.15 + 7.) * .28 + pNoise(p * 4.3) * .1); }`;

const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vFogDir;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z; vFogDir=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor, sunDir; uniform vec4 hazeSun; uniform float sunAmt; varying float vFogDepth; varying vec3 vFogDir; uniform float fogNear,fogFar;
vec3 hazeAt(){ return mix(fogColor, hazeSun.rgb, pow(max(dot(normalize(vFogDir), sunDir), 0.), 5.) * hazeSun.a); }
#ifdef STANDARD
uniform sampler2D grid; uniform vec4 gridBox, beamDir, indoor; uniform float night, wet, rainAmt, clock; uniform vec3 lampCol, shopCol, bounce, beamPos; float gSky = 1.;${PUDDLE}
#endif
#endif`;
C.fog_fragment = '#ifdef USE_FOG\nfloat fogFactor=smoothstep(fogNear,fogFar,vFogDepth); fogFactor=max(fogFactor,.2*(1.-exp(-vFogDepth*.007)));\ngl_FragColor.rgb=mix(gl_FragColor.rgb,hazeAt(),fogFactor);\n#endif';

// Rain: the ground darkens and turns glossy, water stands in the hollows and drops ring in it
C.lights_physical_fragment = `#ifdef USE_FOG
  vec3 gPos = cameraPosition + vFogDir, gN = inverseTransformDirection(normal, viewMatrix);
  if (wet > .001) {
    float up = smoothstep(.55, .92, gN.y) * step(gPos.y, 40.), pd = 0.;
    if (up > 0. && vFogDepth < 160.) pd = puddle(gPos.xz) * smoothstep(.35, .9, wet) * smoothstep(.96, .99, inverseTransformDirection(nonPerturbedNormal, viewMatrix).y);
    float w = wet * (.35 + .65 * up); diffuseColor.rgb *= mix(1., mix(.6, .42, pd), w * (1. - metalnessFactor)); roughnessFactor = mix(roughnessFactor, mix(max(.24, roughnessFactor * .42), .05, pd), wet * up);
    if (pd > 0.) { vec3 flat_ = nonPerturbedNormal;
      if (rainAmt > .01 && vFogDepth < 30.) for (int k = 0; k < 2; k++) { vec2 rp = gPos.xz * (k == 0 ? 2.6 : 3.7), ri = floor(rp); float rh = pHash(ri + float(k) * 17.), rt = fract(clock * 1.3 + rh * 7.); vec2 rc = fract(rp) - .5 - (vec2(rh, fract(rh * 13.7)) - .5) * .5; float rd = length(rc), rw = sin(clamp((rd - rt * .45) * 40., -3.14, 3.14)) * (1. - rt) * smoothstep(.5, .3, rd); flat_ += (viewMatrix * vec4(rc.x / (rd + .01), 0., rc.y / (rd + .01), 0.)).xyz * rw * .28 * rainAmt * smoothstep(30., 12., vFogDepth); }
      normal = normalize(mix(normal, flat_, pd * wet)); }
  }
#endif
${C.lights_physical_fragment}`;

// The baked light: how open the sky is above, sun thrown back by the street, lamps and shop windows at night
C.lights_fragment_maps += `
#if defined( STANDARD ) && defined( USE_FOG ) && defined( RE_IndirectDiffuse )
{
  vec2 gu = (gPos.xz - gridBox.xy) * gridBox.zw; vec3 gl = texture2D(grid, gu + gN.xz * .9 * gridBox.zw).rgb; float gh = max(gPos.y, 0.);
  #ifdef BODY
    // Paint and glass mirror the street: a row of house fronts on both sides, with the sky above them
    vec3 rv = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix), ra = abs(rv); float side_ = ra.x > ra.z ? 1. : 0., far_ = 13. / max(max(ra.x, ra.z), .05); vec3 rp = gPos + rv * far_; float along = (side_ > .5 ? rp.z : rp.x) / 8.5, lot = floor(along), hs = pHash(vec2(lot, side_ + sign(side_ > .5 ? rv.x : rv.z) * 3.)), tall = 5. + 9. * hs, wall_ = smoothstep(tall + .6, tall - .6, rp.y) * smoothstep(-2., 0., rp.y); vec2 wd = fract(vec2(along * 3., rp.y / 3.2)); float pane = smoothstep(.15, .35, wd.x) * smoothstep(.85, .65, wd.x) * smoothstep(.2, .4, wd.y) * smoothstep(.9, .7, wd.y);
    vec3 front = irradiance * RECIPROCAL_PI * mix(vec3(.5, .46, .4), vec3(.34, .3, .28), fract(hs * 7.3)) * mix(1., .6, pane) + lampCol * (.05 + .3 * pane * step(.5, pHash(vec2(floor(along * 3.), floor(rp.y / 3.2) + hs * 90.)))); radiance = mix(radiance, front, wall_ * .85);
    #ifdef USE_CLEARCOAT
      clearcoatRadiance = mix(clearcoatRadiance, front, wall_ * .9);
    #else
      { float cn = saturate(dot(normal, geometryViewDir)); vec3 coat = mix(getIBLRadiance(geometryViewDir, normal, .05), front, wall_ * .9); reflectedLight.indirectSpecular += coat * (.04 + .8 * pow(1. - cn, 5.)) * gd.r * mix(gl.b, 1., .5); }
    #endif
  #endif
  gSky = mix(gl.b, 1., smoothstep(0., 15., gh)); gSky = mix(1., gSky, .9); irradiance *= gSky * vec3(.97, 1., 1.04); 
  #ifdef RE_IndirectSpecular
    float gs = mix(gSky, 1., .45 * (1. - material.roughness)); radiance *= gs;
    #ifdef USE_CLEARCOAT
      clearcoatRadiance *= gs;
    #endif
  #endif
  irradiance += bounce * (.62 - .38 * gN.y) * exp(-gh * .11) * gl.b * smoothstep(.12, .5, gl.b);
  if (night > .001) {
    float lm = texture2D(grid, gu + gN.xz * 2.4 * gridBox.zw).r, side = .42 + .58 * max(gN.y, 0.) - .3 * max(-gN.y, 0.);
    irradiance += lampCol * lm * side * smoothstep(9.5, 5.5, gh) * (.75 + .5 * smoothstep(0., 6., gh)) + shopCol * gl.g * (.55 + .45 * abs(gN.y)) * exp(-gh * .5);
  }
  if (beamDir.w > .001) {
    vec3 bl = beamPos - gPos; float bd = length(bl); bl /= bd + .001; vec3 f = beamDir.xyz; float ahead = dot(-bl, f), low = dot(-bl, vec3(0., 1., 0.));
    irradiance += vec3(1., .95, .84) * beamDir.w * smoothstep(.72, .97, ahead) * smoothstep(.07, -.03, low) * (.16 + .84 * max(dot(gN, bl), 0.)) / (1. + bd * bd * .006) * smoothstep(75., 30., bd);
  }
  if (indoor.w > 0.) { float r = smoothstep(indoor.z + 1., indoor.z - 1., max(abs(gPos.x - indoor.x), abs(gPos.z - indoor.y))); irradiance += vec3(1., .93, .82) * indoor.w * r; }
}
#endif`;

// Each hour of the day. sun: direction, colour and strength. env: how strong the light of the sky is
const DAY = { sky: 'day', dir: SUN, turn: 0, sun: [1, 0.838, 0.631], power: 4.2, env: 1.12, tint: [1, 1, 1], haze: [0.397, 0.451, 0.539], edge: [0.397, 0.451, 0.539], glow: [1, 0.86, 0.66, 0.6], bounce: 0.38, lamp: 0, view: 1, expo: 1.05 };
const EVE = { sky: 'evening', dir: dir(-0.45, 0.89, 0.23), sun: [1, 0.47, 0.17], power: 3.6, env: 1.0, tint: [1, 1, 1], haze: [0.42, 0.27, 0.24], edge: [0.42, 0.27, 0.24], glow: [1, 0.52, 0.2, 0.8], bounce: 0.35, lamp: 0.55, view: 0.95, expo: 1.12 };
const NIGHT = { sky: 'night', dir: dir(0.62, -0.78, 0.6), sun: [0.55, 0.7, 1], power: 0.5, env: 0.34, tint: [1, 1, 1], haze: [0.035, 0.05, 0.085], edge: [0.035, 0.05, 0.085], glow: [0.2, 0.28, 0.42, 0.35], bounce: 0, lamp: 1, view: 0.9, expo: 1.2 };
const MORN = { ...EVE, dir: dir(0.95, 0.25, 0.3), sun: [1, 0.62, 0.36], power: 3.2, lamp: 0.25 };
const WAY = [[0, DAY], [0.42, DAY], [0.5, EVE], [0.6, EVE], [0.675, NIGHT], [0.9, NIGHT], [0.95, MORN], [1, DAY]]; // one turn of the clock
const LONG = 24 * 60; // seconds for a whole day
export const TIMES = { auto: null, day: 0.2, evening: 0.55, night: 0.78 };
const lerp3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));

export class Weather {
  constructor(renderer, scene, textures) {
    Object.assign(this, { r: renderer, scene, t: textures, at: 0.3, time: 'auto', sky: 'auto', rain: 0, wetness: 0, next: 260, flash: 0, bolt: 9 }); U.grid.value = textures.grid;
    const pm = this.pm = new THREE.PMREMGenerator(renderer), T = this.T = new THREE.WebGLRenderTarget(256, 128, { type: THREE.HalfFloatType, depthBuffer: false }); T.texture.mapping = THREE.EquirectangularReflectionMapping; this.pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: v(textures.env), b: v(textures.env), c: v(textures.env_rain), k: v(0), w: v(0), ta: v(0), tb: v(0), tint: v(new THREE.Vector3(1, 1, 1)) }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 q; uniform sampler2D a, b, c; uniform float k, w, ta, tb; uniform vec3 tint; void main(){ vec3 s = mix(texture2D(a, q + vec2(ta, 0.)).rgb, texture2D(b, q + vec2(tb, 0.)).rgb, k); gl_FragColor = vec4(mix(s, texture2D(c, q).rgb * tint, w), 1.); }' })); this.pass.frustumCulled = false; this.lone = new THREE.Scene(); this.lone.add(this.pass); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.env = pm.fromEquirectangular(textures.env); scene.environment = this.env.texture;
    this.dir = SUN.clone(); this.sun = new THREE.Color(); this.now = { ...DAY }; this.key = '';
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { a: v(textures.sky), b: v(textures.sky), c: v(textures.sky_rain), k: v(0), w: v(0), ta: v(0), tb: v(0), haze: v(new THREE.Vector3()), dim: v(1), tint: v(new THREE.Vector3(1, 1, 1)), lit: v(new THREE.Vector3()), sunDir: U.sunDir, hazeSun: U.hazeSun },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.); }',
      fragmentShader: `uniform sampler2D a, b, c; uniform float k, w, ta, tb, dim; uniform vec3 haze, tint, lit, sunDir; uniform vec4 hazeSun; varying vec3 d;
        void main(){ vec3 n=normalize(d); vec2 uv=vec2(atan(n.z,n.x)/6.2831853+.5, asin(clamp(n.y,0.,1.))/1.5707963);
          float g=pow(max(dot(n,sunDir),0.),5.); vec3 s = k < 1. ? texture2D(a,uv+vec2(ta,0.)).rgb : vec3(0.); if (k > 0.) s = mix(s, texture2D(b,uv+vec2(tb,0.)).rgb, k); if (w > 0.) s = mix(s, texture2D(c,uv).rgb*tint, w);
          gl_FragColor=vec4(mix(mix(haze,hazeSun.rgb,g*hazeSun.a), s*1.12*dim+lit*pow(g,3.), smoothstep(.015,.16,n.y)),0.);
          #include <colorspace_fragment>
        }` });
  }
  get name() { return this.time; }
  set(time, sky, sharp = false) { if (time) { this.time = time; if (sharp && TIMES[time] !== null) this.at = TIMES[time]; } if (sky) { this.sky = sky; if (sharp) { this.rain = sky === 'rain' ? 1 : 0; this.wetness = this.rain; } } this.key = ''; }
  step(dt) {
    if (this.time === 'auto') this.at = (this.at + dt / LONG) % 1; else { const to = TIMES[this.time], d = ((to - this.at + 1.5) % 1) - 0.5; if (Math.abs(d) < 0.002) this.at = to; else this.at = (this.at + Math.sign(d) * Math.min(Math.abs(d), dt * 0.09) + 1) % 1; }
    if (this.sky === 'auto') { this.next -= dt; if (this.next < 0) { this.pour = !this.pour; this.next = this.pour ? 130 + Math.random() * 100 : 380 + Math.random() * 360; } } const wantRain = this.sky === 'rain' || (this.sky === 'auto' && this.pour);
    this.rain = Math.min(1, Math.max(0, this.rain + (wantRain ? dt / 14 : -dt / 14))); this.wetness = Math.min(1, Math.max(0, this.wetness + (this.rain > 0.3 ? dt / 16 : -dt / 70)));
    if (this.rain > 0.9 && (this.bolt -= dt) < 0) { this.bolt = 14 + Math.random() * 26; this.flash = 1; this.onThunder?.(0.6 + Math.random() * 1.6); } this.flash = Math.max(0, this.flash - dt * 2.6);
  }
  // Works out the light for this moment. Returns true when the picture of the sky for reflections changed
  apply() {
    let i = 0; while (i < WAY.length - 2 && this.at >= WAY[i + 1][0]) i++; const [t0, A] = WAY[i], [t1, B] = WAY[i + 1], k = A === B ? 0 : ease(t0, t1, this.at), n = this.now, w = this.rain, d = this.dir;
    const f = (key) => mix(A[key], B[key], k), f3 = (key) => lerp3(A[key], B[key], k); n.night = f('lamp');
    // Between two different suns the light goes out before it moves
    const far = A.dir.angleTo(B.dir) > 1.2; let power = f('power'); if (far) { const o = k < 0.5 ? A : B; d.copy(o.dir); power = o.power * Math.abs(k * 2 - 1) ** 1.2; } else d.copy(A.dir).lerp(B.dir, Math.round(k * 160) / 160).normalize();
    const dark = mix(1, 0.1, w), lum = mix(1, 0.62, n.night), haze = f3('haze'), gray = haze.reduce((a, b) => a + b) / 3, rh = lerp3(haze, [gray * 0.86, gray * 0.95, gray * 1.04], w), bright = f('env'), tint = mix(1, 0.62, ease(0.1, 0.55, n.night)) * mix(1, 0.34, ease(0.6, 1, n.night));
    n.power = power * dark; const c = f3('sun'), pale = c.reduce((a, b) => a + b) / 3; this.sun.setRGB(...lerp3(c, [pale, pale, pale * 1.05], w * 0.8)); n.env = mix(bright, bright * 0.92, w) + this.flash * 0.8; n.haze = rh.map((x) => x + this.flash * 0.12); n.view = f('view') * mix(1, 0.62, w); n.expo = f('expo');
    const g = f3('glow'), ga = mix(A.glow[3], B.glow[3], k) * (far ? Math.abs(k * 2 - 1) : 1) * (1 - w * 0.9); U.hazeSun.value.set(...g, ga); U.sunDir.value.copy(d); U.sunAmt.value = n.power / 4.2; U.night.value = Math.max(n.night, w * 0.3); U.wet.value = this.wetness; U.rainAmt.value = w;
    const lamp = Math.max(ease(0.2, 0.6, n.night) * mix(0.75, 1, n.night), ease(0.5, 1, w) * 0.3); this.lamp = lamp; U.lampCol.value.set(5, 3.5, 2.05).multiplyScalar(lamp); U.shopCol.value.set(2.3, 2.05, 1.65).multiplyScalar(lamp); const b = f('bounce') * dark; U.bounce.value.set(1.05 * b, 0.92 * b, 0.74 * b);
    // The turn that brings each photo's sun to where the light comes from
    const az = (q) => Math.atan2(q.z, q.x) / 6.2831853, home = { day: SUN, evening: EVE.dir, night: NIGHT.dir }, turn = (K) => az(home[K.sky]) - az(far ? K.dir : d), S = this.skyMat.uniforms, tex = (K, p) => this.t[K.sky === 'day' ? p : `${p}_${K.sky}`];
    S.a.value = tex(A, 'sky'); S.b.value = tex(B, 'sky'); S.k.value = k; S.w.value = w; S.ta.value = turn(A); S.tb.value = turn(B); S.haze.value.fromArray(n.haze); S.tint.value.set(tint, tint * 1.01, tint * 1.04).addScalar(this.flash * 0.5); S.dim.value = mix(1, 0.42, ease(0.55, 1, n.night)) * mix(1, 1.6, w * ease(0.55, 1, n.night)); S.lit.value.set(0.3 * c[0], 0.22 * c[1] / 0.84, 0.1 * c[2] / 0.63).multiplyScalar(Math.min(1, n.power / 4) * lum);
    const key = [A.sky, B.sky, Math.round(k * 24), Math.round(w * 12), Math.round(this.at * 60) * (k > 0 ? 1 : 0)].join(); if (key === this.key) return false; this.key = key;
    const e = this.pass.material.uniforms, r = this.r, was = r.getRenderTarget(), au = r.shadowMap.autoUpdate, tone = r.toneMapping; e.a.value = tex(A, 'env'); e.b.value = tex(B, 'env'); e.k.value = k; e.w.value = w; e.ta.value = S.ta.value; e.tb.value = S.tb.value; const q = Math.max(tint, 0.36); e.tint.value.set(q, q, q * 1.02); r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.T); r.render(this.lone, this.cam); r.setRenderTarget(was); this.pm.fromEquirectangular(this.T.texture, this.env); r.toneMapping = tone; r.shadowMap.autoUpdate = au; return true;
  }
}

// Falling rain round the camera, in one draw
export class Rain {
  constructor(scene, n = 5200) {
    const p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
    this.m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.clock, amt: U.rainAmt, tone: v(new THREE.Vector3(1, 1, 1)) },
      vertexShader: 'attribute float end; uniform float t; varying float a; void main(){ vec3 box = vec3(26., 15., 26.), s = position * box; s.y -= t * (15. + position.x * 5.); s.xz += t * vec2(1.3, .5); vec3 q = mod(s - cameraPosition, box) - box * .5; q += cameraPosition; q.y += end * (.34 + position.z * .3); q.x -= end * .035; vec4 m = viewMatrix * vec4(q, 1.); a = (1. - end * .7) * smoothstep(.6, 2.5, -m.z) * smoothstep(13., 7., -m.z); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float amt; uniform vec3 tone; varying float a; void main(){ gl_FragColor = vec4(tone, a * amt * .34);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 9; this.m.visible = false; scene.add(this.m);
  }
  update(w, indoors) { const n = w.now; this.m.visible = w.rain > 0.02 && !indoors; const k = 0.42 * (1 - n.night) + 0.1 + w.flash; this.m.material.uniforms.tone.value.set(k, k * 1.03, k * 1.1); }
}

// Points of light with a glow round them, and pools of light on the road, for lamps at night
const POOL = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), im = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const d = y / 255, s = 0.16 + d * 0.6, a = Math.exp(-(((x / 63.5 - 1) / s) ** 2)) * Math.min(1, d * 9) * (1 - d) ** 1.7, o = (y * 128 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255 * a; im.data[o + 3] = 255; } g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); };
export class Glows {
  constructor(scene, lamps, cap = 900) {
    const mat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { amt: v(1), scale: v(400), far: v(400) },
      vertexShader: 'attribute vec4 tone; uniform float scale, far; varying vec3 c; void main(){ vec4 m = viewMatrix * vec4(position, 1.); float d = -m.z; m.xyz *= 1. - min(.5, d * .1) / max(d, .1); gl_Position = projectionMatrix * m; gl_PointSize = clamp(scale * tone.w / max(d, .5), 1.5, 220.); c = tone.rgb * smoothstep(far, far * .6, d) * min(1., 1.2 * scale * tone.w / max(d, .5) / 3.); }',
      fragmentShader: 'uniform float amt; varying vec3 c; void main(){ float d = length(gl_PointCoord * 2. - 1.); float g = max(0., 1. - d); gl_FragColor = vec4(c * amt * (g * g * g * .55 + smoothstep(.2, .08, d) * 2.2), 1.);\n#include <colorspace_fragment>\n}' });
    const make = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); const p = new THREE.Points(g, mat()); p.frustumCulled = false; p.renderOrder = 8; scene.add(p); return p; };
    this.fixed = make(lamps.length); lamps.forEach(([x, y, z], i) => { this.fixed.geometry.attributes.position.setXYZ(i, x, y, z); this.fixed.geometry.attributes.tone.setXYZW(i, 1.5, 1.05, 0.6, 2.1); });
    this.live = make(cap); this.cap = cap; for (const a of Object.values(this.live.geometry.attributes)) a.setUsage(THREE.DynamicDrawUsage); this.n = 0;
    this.pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5).rotateY(0), new THREE.MeshBasicMaterial({ map: POOL(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), 160); this.pool.frustumCulled = false; this.pool.renderOrder = 2; this.pool.count = 0; scene.add(this.pool);
  }
  begin(k) { this.k = k; this.n = 0; this.pool.count = 0; }
  put(x, y, z, r, g, b, size) { if (this.n >= this.cap) return; const { position: p, tone: t } = this.live.geometry.attributes; p.setXYZ(this.n, x, y, z); t.setXYZW(this.n++, r, g, b, size); }
  beam(x, y, z, yaw, w, l) { if (this.pool.count >= 160) return; O.position.set(x, y + 0.03, z); O.rotation.set(0, yaw, 0); O.scale.set(w, 1, l); O.updateMatrix(); this.pool.setMatrixAt(this.pool.count++, O.matrix); }
  end(height, fov, far, wet) {
    const s = height / Math.tan(fov * Math.PI / 360) / 2; for (const p of [this.fixed, this.live]) { p.material.uniforms.scale.value = s; p.material.uniforms.far.value = far; p.visible = this.k > 0.02; p.material.uniforms.amt.value = this.k; }
    this.live.visible &&= this.n > 0; this.live.geometry.setDrawRange(0, this.n); for (const a of Object.values(this.live.geometry.attributes)) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
    this.pool.visible = this.k > 0.02 && this.pool.count > 0; this.pool.instanceMatrix.needsUpdate = true; this.pool.material.color.setScalar(0.3 * this.k * (1 - 0.4 * wet));
  }
}
const O = new THREE.Object3D();
