// The light every surface shares: the baked town light, rain, haze. Texture v runs upwards, as in the exported data.
global uniform sampler2D g_grid : filter_linear, repeat_disable; global uniform sampler2D g_west : filter_linear, repeat_disable; // the first neighbourhood, and the city west of it
vec3 grid(vec2 p) { return p.x < -590. ? texture(g_west, (p + vec2(5960., 2080.)) / vec2(5400., 2700.)).rgb : texture(g_grid, (p + vec2(620., 1720.)) / vec2(1440., 2340.)).rgb; }
global uniform vec3 g_sun; global uniform float g_sunamt; global uniform vec3 g_haze; global uniform vec4 g_hazesun; global uniform vec2 g_fog;
global uniform float g_rich; // how far off the fine details reach: 0 on Low, 1 on Ultra
global uniform float g_night; global uniform float g_wet; global uniform float g_rain; global uniform float g_clock;
global uniform vec3 g_lamp; global uniform vec3 g_shop; global uniform vec3 g_bounce; global uniform vec4 g_indoor;
#define T(s, u) texture(s, vec2((u).x, -(u).y))
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float puddle(vec2 p) { return smoothstep(.5, .66, noise(p * .33) * .62 + noise(p * 1.15 + 7.) * .28 + noise(p * 4.3) * .1); }
vec3 haze_at(vec3 dir) { return mix(g_haze, g_hazesun.rgb, pow(max(dot(dir, g_sun), 0.), 5.) * g_hazesun.a); }
float haze_k(float d) { return max(smoothstep(g_fog.x, g_fog.y, d), .27 * (1. - exp(-d * .0065))); }
float haze_far(float d, float y) { return min(haze_k(d), mix(1., .5 + .38 * smoothstep(500., 3000., d), smoothstep(14., 120., y))); }
// Relief from a picture, on a surface that faces n: right as seen from outside, then up
vec3 relief(vec3 n, vec3 m, float k) { vec3 t = abs(n.y) > .9 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), n)); vec3 b = cross(n, t); vec2 q = (m.xy * 2. - 1.) * k; return normalize(t * q.x + b * q.y + n * sqrt(max(.05, 1. - dot(q, q)))); }
// Rain: the ground darkens and turns glossy, water stands in the hollows and drops ring in it
void wetten(vec3 p, vec3 flat_, float dist, float metal, inout vec3 n, inout vec3 albedo, inout float rough) {
	if (g_wet < .001) return;
	float up = smoothstep(.55, .92, n.y) * step(p.y, 40.), pd = 0.;
	if (up > 0. && dist < 160.) pd = puddle(p.xz) * smoothstep(.35, .9, g_wet) * smoothstep(.96, .99, flat_.y);
	float w = g_wet * (.35 + .65 * up); albedo *= mix(1., mix(.6, .42, pd), w * (1. - metal)); rough = mix(rough, mix(max(.18, rough * .36), .05, pd), g_wet * up);
	if (pd > 0.) { vec3 f = flat_;
		if (g_rain > .01 && dist < 30.) for (int k = 0; k < 2; k++) { vec2 rp = p.xz * (k == 0 ? 2.6 : 3.7), ri = floor(rp); float rh = hash(ri + float(k) * 17.), rt = fract(g_clock * 1.3 + rh * 7.); vec2 rc = fract(rp) - .5 - (vec2(rh, fract(rh * 13.7)) - .5) * .5; float rd = length(rc), rw = sin(clamp((rd - rt * .45) * 40., -3.14, 3.14)) * (1. - rt) * smoothstep(.5, .3, rd); f += vec3(rc.x / (rd + .01), 0., rc.y / (rd + .01)) * rw * .28 * g_rain * smoothstep(30., 12., dist); }
		n = normalize(mix(n, f, pd * g_wet)); }
}
// What the town adds to the light: how open the sky is above (returned), sun thrown back by the street, lamps and shop windows
float town_light(vec3 p, vec3 n, out vec3 extra) {
	vec3 gl = grid(p.xz + n.xz * .9); float gh = max(p.y, 0.);
	float open = mix(1., mix(gl.b, 1., smoothstep(0., 15., gh)), .9);
	extra = g_bounce * (.62 - .38 * n.y) * exp(-gh * .11) * gl.b * smoothstep(.12, .5, gl.b);
	vec2 away = normalize(g_sun.xz + vec2(1e-4)); float back = max(0., -dot(n.xz, away)); extra += g_bounce * vec3(1.06, .94, .82) * back * .42 * exp(-gh * .045) * (1. - .45 * gl.b) + g_bounce * .1 * (1. - gl.b) * (.6 + .4 * abs(n.y)) * exp(-gh * .2); // walls in the sun light up what stands across from them, and a little of it reaches the shade
	if (g_night > .001) { float lm = grid(p.xz + n.xz * 2.4).r, side = .42 + .58 * max(n.y, 0.) - .3 * max(-n.y, 0.); extra += g_lamp * lm * side * smoothstep(9.5, 5.5, gh) * (.75 + .5 * smoothstep(0., 6., gh)) + g_shop * gl.g * (.55 + .45 * abs(n.y)) * exp(-gh * .5); }
	if (g_indoor.w > 0.) extra += vec3(1., .93, .82) * g_indoor.w * smoothstep(g_indoor.z + 1., g_indoor.z - 1., max(abs(p.x - g_indoor.x), abs(p.z - g_indoor.y)));
	extra *= .318; return open;
}

// Leaves and twigs between the eye and whoever you play melt away, in a dotted pattern
global uniform vec4 g_seen; // where the player is, and whether this is wanted
float clear_(vec3 P, vec2 px, vec3 eye) { vec3 to = g_seen.xyz - eye, v = P - eye; float L = length(to), t = dot(v, to) / max(L, .01), off = length(v - to * clamp(t / max(L, .01), 0., 1.)); float gone = g_seen.w * max(smoothstep(1.1 + .9 * clamp(t / max(L, .01), 0., 1.), .7, off) * smoothstep(L + .2, L - 1.2, t), smoothstep(3.2, 1.6, length(v))); return step(gone * 1.02, fract(52.9829189 * fract(dot(px, vec2(.06711056, .00583715))))  ); }
