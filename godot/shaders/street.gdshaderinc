// The light every surface shares: the baked town light, rain, haze. Texture v runs upwards, as in the exported data.
global uniform sampler2D g_grid : filter_linear, repeat_disable; global uniform sampler2D g_west : filter_linear, repeat_disable; // the first neighbourhood, and the city west of it
vec3 grid(vec2 p) { return p.x < -590. ? texture(g_west, (p + vec2(5960., 2080.)) / vec2(5400., 2700.)).rgb : texture(g_grid, (p + vec2(620., 1720.)) / vec2(1440., 2340.)).rgb; }
global uniform vec3 g_sun; global uniform float g_sunamt; global uniform vec3 g_haze; global uniform vec4 g_hazesun; global uniform vec2 g_fog;
global uniform float g_rich; // how far off the fine details reach: 0 on Low, 1 on Ultra
global uniform float g_night; global uniform float g_wet; global uniform float g_rain; global uniform float g_clock;
global uniform vec3 g_lamp; global uniform vec3 g_shop; global uniform vec3 g_bounce; global uniform vec4 g_indoor;
global uniform float g_future; // 1: the city of the future, 0: the city of today
vec3 neon(float h) { h = fract(h); return h < .42 ? vec3(.06, .72, 1.) : h < .62 ? vec3(1., .1, .5) : h < .82 ? vec3(.42, .2, 1.) : vec3(1., .46, .08); }
float shine() { return mix(1.1, 2.6, smoothstep(.15, .8, g_night)); } // how bright built-in lights are by day and by night
#define T(s, u) texture(s, vec2((u).x, -(u).y))
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
// Lines of light let into a wall: under every second ledge, up some of the edges, with a pulse that runs along. wu: metres along the wall
vec3 strips(vec3 P, vec3 N0, float D, vec3 paint) {
	if (abs(N0.y) > .5 || P.y < 3.) return vec3(0.);
	float wu = abs(N0.x) > abs(N0.z) ? P.z : P.x, id = hash(floor(paint.rg * 61.) + floor(paint.b * 47.)), fl = (P.y - .13) / 3.2, n = floor(fl + .5), px = fwidth(P.y) * .75 + .002, on = step(.5, fract(n * .5 + .25 + step(.5, id) * .5));
	float line = smoothstep(.085 + px, .065, abs(P.y - .13 - n * 3.2 + .14)) * min(1., .14 / px) * on, run = .55 + .9 * smoothstep(.86, 1., sin(wu * .22 + g_clock * (id < .5 ? 1.1 : -.8) + n * 2.) * .5 + .5);
	return neon(id * 7.3) * line * run * shine() * smoothstep(420., 200., D); }
// Flat roofs as they are in this city: bare screed with joints, red waterproof tiles, white paint against the heat, grey gravel. Rain has stood on all of them. In the future many carry solar panels and planted beds
void rooftop(vec3 P, vec3 N0, vec3 paint, inout vec3 C, inout float R, inout float metal, inout vec3 glow) {
	if (N0.y < .9 || P.y < 3.) return; vec2 p = P.xz, fw = fwidth(p) + .002; float px = max(fw.x, fw.y), id = hash(floor(paint.rg * 61.) + floor(paint.b * 47.) + floor(P.y * 2.)), fine = smoothstep(.35, .05, px);
	float n1 = noise(p * .31 + id * 40.), n2 = noise(p * 1.3 + id * 9.), n3 = mix(.5, noise(p * 7.), fine), pool = smoothstep(.52, .7, n1 * .65 + n2 * .35), tide = smoothstep(.05, .0, abs(n1 * .65 + n2 * .35 - .54)) ; vec2 j; float gap;
	if (id < .34) { j = abs(fract(p / 3.) - .5) * 3.; gap = max(smoothstep(1.47 - fw.x, 1.49, j.x) * min(1., .03 / fw.x), smoothstep(1.47 - fw.y, 1.49, j.y) * min(1., .03 / fw.y)); C = vec3(.42, .405, .375) * (.84 + .3 * n3) * (1. - .45 * gap); R = .92; }
	else if (id < .56) { j = abs(fract(p / .3) - .5) * .3; gap = max(smoothstep(.14 - fw.x, .147, j.x) * min(1., .012 / fw.x), smoothstep(.14 - fw.y, .147, j.y) * min(1., .012 / fw.y)); C = mix(vec3(.4, .17, .1), vec3(.47, .25, .16), hash(floor(p / .3)) * fine + .5 * (1. - fine)) * (1. - .45 * gap); R = .8; }
	else if (id < .82) { C = vec3(.66, .67, .66) * (.92 + .12 * n3); R = .7; }
	else { C = vec3(.27, .265, .255) * (.7 + .6 * n3); R = .97; }
	C *= mix(1., .68, pool) * (1. - .16 * tide) * (.86 + .28 * n2); C = mix(C, vec3(.16, .17, .11), .35 * pool * smoothstep(.45, .75, n3)); R = mix(R, .5, .5 * pool); metal = 0.;
	vec2 b = floor(p / 8.), q = (fract(p / 8.) - .5) * 8.; float pick = hash(b + 3.), many = mix(.07, .4, g_future); vec2 a = abs(q);
	if (pick < many && max(a.x, a.y) < 3.45) { // rows of panels with a way to walk between them; what lies under their edge is in shade
		float row = mod(q.y + 3.45, 2.3), on = step(.0, row) * step(row, 1.75); vec2 c = vec2(mod(q.x + 3.45, 1.15), row), e = vec2(min(c.x, 1.15 - c.x), min(c.y, 1.75 - c.y)); float rim = smoothstep(.045 + fw.x, .025, min(e.x, e.y)) * min(1., .05 / px), cells = max(smoothstep(.43, .49, abs(fract(c.x / .19) - .5)), smoothstep(.43, .49, abs(fract(c.y / .19) - .5))) * smoothstep(.06, .02, px);
		C = mix(C * mix(1., .45, smoothstep(2.05, 1.75, row)), mix(mix(vec3(.022, .04, .085), vec3(.1, .14, .2), cells * .5), vec3(.5, .53, .56), rim), on); R = mix(R, .22, on * (1. - rim)); glow += vec3(.05, .45, .7) * smoothstep(.97, 1., sin(g_clock * .8 + pick * 40. + p.x * .2)) * .15 * on * g_future; }
	else if (pick > 1. - .17 * g_future && max(a.x, a.y) < 3.3) { float edge = smoothstep(3.3, 3.12, max(a.x, a.y)), path = smoothstep(.42, .36, abs(q.x + sin(q.y * .9) * .5)), leaf = noise(p * 2.3), tuft = mix(.5, noise(p * 10.), fine); vec3 green = mix(vec3(.045, .1, .025), vec3(.16, .25, .07), leaf * .6 + tuft * .5); green = mix(green, pick > .93 ? vec3(.55, .2, .3) : vec3(.6, .45, .12), .7 * smoothstep(.72, .8, noise(p * 4.1 + 9.)) * fine); C = mix(vec3(.36, .29, .22), mix(green * (.55 + .7 * tuft), vec3(.5, .46, .38), path), edge); R = .95; } }
float puddle(vec2 p) { return smoothstep(.5, .66, noise(p * .33) * .62 + noise(p * 1.15 + 7.) * .28 + noise(p * 4.3) * .1); }
vec3 haze_at(vec3 dir) { return mix(g_haze, g_hazesun.rgb, pow(max(dot(dir, g_sun), 0.), 5.) * g_hazesun.a); }
float haze_k(float d) { float t = clamp((d - g_fog.x) / (g_fog.y - g_fog.x), 0., 1.); return max(t * t * (3. - 2. * t), .16 * (1. - exp(-d * .005))); }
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
	extra += g_bounce * vec3(1.06, .94, .82) * (max(0., -dot(n.xz, g_sun.xz)) * .55 * (1. - .45 * gl.b) + .08 * (1. - gl.b)) / (1. + gh * .05); // walls in the sun light up what stands across from them, and a little of it reaches the shade
	if (g_night > .001) { float lm = grid(p.xz + n.xz * 2.4).r, side = .42 + .58 * max(n.y, 0.) - .3 * max(-n.y, 0.); extra += g_lamp * lm * side * smoothstep(9.5, 5.5, gh) * (.75 + .5 * smoothstep(0., 6., gh)) + g_shop * gl.g * (.55 + .45 * abs(n.y)) * exp(-gh * .5); }
	if (g_indoor.w != 0.) extra += vec3(1., .93, .82) * (g_indoor.w > 0. ? g_indoor.w : -g_indoor.w * step(4.6, p.y)) * smoothstep(g_indoor.z + 1., g_indoor.z - 1., max(abs(p.x - g_indoor.x), abs(p.z - g_indoor.y)));
	extra *= .318; return open;
}

// Leaves and twigs between the eye and whoever you play melt away, in a dotted pattern
global uniform vec4 g_seen; // where the player is, and whether this is wanted
float clear_(vec3 P, vec2 px, vec3 eye) { vec3 to = g_seen.xyz - eye, v = P - eye; float L = length(to), t = dot(v, to) / max(L, .01), off = length(v - to * clamp(t / max(L, .01), 0., 1.)); float gone = g_seen.w * max(smoothstep(1.1 + .9 * clamp(t / max(L, .01), 0., 1.), .7, off) * smoothstep(L + .2, L - 1.2, t), smoothstep(3.2, 1.6, length(v))); return step(gone * 1.02, fract(52.9829189 * fract(dot(px, vec2(.06711056, .00583715))))  ); }
