shader_type spatial;
render_mode specular_schlick_ggx;
#include "street.gdshaderinc"
#define FOGK haze_far(D, P.y)
// The tall towers. UV counts metres: along the wall, and up from the base. The last colour channel says what kind of wall this is.
// Lines are averaged over the size of a pixel, so that a tower far away does not flicker.
void vertex() { COLOR.rgb *= COLOR.rgb; }
float upto(float x, float p, float w) { return floor(x / p) * w + min(mod(x, p), w); }
float line(float x, float p, float w, float fw) { fw = max(fw, .004); return (upto(x + fw * .5, p, w) - upto(x - fw * .5, p, w)) / fw; } // how much of the pixel lies within the first w of every p
// The room behind the glass, as deep as a real one: d points right, up and in
vec3 room(vec2 at, vec2 s, vec3 d, float deep, float seed) {
	vec2 c = floor(at / s), f = at - c * s; d += vec3(equal(d, vec3(0.))) * 1e-4; vec3 t = vec3(((d.x > 0. ? s.x : 0.) - f.x) / d.x, ((d.y > 0. ? s.y : 0.) - f.y) / d.y, deep / d.z); float h = hash(c + seed), h2 = fract(h * 17.3); vec3 q = vec3(f, 0.) + d * min(t.x, min(t.y, t.z));
	vec3 wall = mix(vec3(.62, .58, .52), vec3(.45, .5, .52), h2), C = wall * .62; if (t.y < t.x && t.y < t.z) C = d.y > 0. ? vec3(.5) + vec3(1.2, 1.15, 1.) * step(abs(fract(q.x / 1.8) - .5), .12) * step(abs(fract(q.z / 2.2) - .5), .3) : vec3(.2, .17, .14); else if (t.z < t.x) C = wall * mix(1., .55, step(q.y, 1.1 + .5 * h2) * step(.25, fract(q.x / 1.5 + h)));
	C *= 1. - .45 * q.z / deep; float blind = s.y * (1. - .75 * smoothstep(.45, 1., h2)); return f.y > blind ? vec3(.55, .53, .48) * (.85 + .15 * step(.5, fract(f.y * 9.))) : C; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .8, glass = 0.; int kind = int(COLOR.a * 16.); vec2 u = UV, fw = fwidth(UV); vec3 paint = COLOR.rgb;
	vec3 wv = normalize(P - CAMERA_POSITION_WORLD), rt = normalize(cross(vec3(0., 1., 0.), N0 + vec3(0., 0., 1e-4))), d = vec3(dot(wv, rt), wv.y, max(.08, -dot(wv, N0))); float seed = floor(u.x / 64.); vec2 s = vec2(3., 3.8); vec3 frame = paint;
	if (kind == 0) { // a curtain of glass: thin uprights, a dark band at every floor
		float up = line(u.x, 1.5, .07, fw.x), sill = line(u.y, 3.8, .85, fw.y), rail = line(u.y - .85, 3.8, .06, fw.y) + line(u.y, 3.8, .06, fw.y) ; glass = (1. - min(1., up)) * (1. - min(1., rail)); frame = vec3(.3, .32, .34); C = mix(paint * .55, paint * .34, sill); glass *= 1. - .0 * sill; seed += sill * .0;
		if (glass > .05) { float in_ = (1. - sill) * smoothstep(420., 160., D); vec3 r = mix(vec3(.34, .33, .31), room(u, s, d, 5.5, seed), smoothstep(200., 90., D)); C = mix(C, r * paint * 1.5, .62 * in_); glow = mix(vec3(.42, .36, .28), r, smoothstep(200., 90., D)) * (1. - sill); } s = vec2(3., 3.8); }
	else if (kind == 1) { // deep windows in stone
		float bay = 1.6, a = line(u.x - .32, bay, .96, fw.x) * line(u.y - .75, 3.8, 2.35, fw.y); vec2 f = vec2(mod(u.x - .32, bay), mod(u.y - .75, 3.8)); float near_ = smoothstep(160., 60., D); vec2 back = f + d.xy / d.z * .3; float side = near_ * (1. - step(0., back.x) * step(back.x, .96) * step(0., back.y) * step(back.y, 2.35)); glass = a * (1. - side); float bar = line(back.x - .46, 9., .05, fw.x) + line(back.y - 1.7, 9., .05, fw.y); glass *= 1. - near_ * min(1., bar);
		vec3 stone = paint * (.9 + .2 * noise(u * vec2(.9, .35)) - .1 * noise(u * 5.)) * (1. - .28 * line(u.x, 1.6, .03, fw.x) - .28 * line(u.y, 1.9, .03, fw.y)); frame = mix(stone, paint * .45, a * side); C = vec3(.07, .085, .1); vec3 r = mix(vec3(.3, .29, .27), room(u + d.xy / d.z * .3, s, d, 5., seed), smoothstep(160., 70., D)); C = mix(C, r * .6, .55); glow = r; s = vec2(3.2, 3.8); }
	else if (kind == 2) { // flats: wide glass doors, plaster between
		float bay = 4.2, a = line(u.x - .5, bay, 2.5, fw.x) * line(u.y - .12, 3.2, 2.35, fw.y) + line(u.x - 3.3, bay, .6, fw.x) * line(u.y - 1.2, 3.2, 1.1, fw.y); float bar = line(u.x - .5, .84, .06, fw.x); glass = a * (1. - bar); frame = mix(paint * (.92 + .12 * noise(u * vec2(.7, .22)) - .1 * smoothstep(.55, .8, noise(u * vec2(1.3, .12)))), vec3(.16), a); s = vec2(4.2, 3.2); vec3 r = mix(vec3(.34, .3, .25), room(u, s, d, 4.5, seed), smoothstep(150., 60., D)); C = mix(vec3(.08, .095, .11), r * .7, .55); glow = r; }
	else if (kind == 3) { // ribbons
		float a = line(u.y - 1.05, 3.8, 1.95, fw.y), bar = line(u.x, 1.5, .06, fw.x); glass = a * (1. - bar); frame = mix(paint * (.95 + .07 * noise(u * vec2(.5, .2))) * (1. - .25 * line(u.x, 3., .025, fw.x)), vec3(.2, .21, .22), a); vec3 r = mix(vec3(.32, .31, .29), room(u, s, d, 6., seed), smoothstep(180., 80., D)); C = mix(vec3(.08, .1, .115), r * .65, .55); glow = r; }
	else if (kind == 4) { float a = line(u.y, .3, .2, fw.y); frame = paint * mix(.35, 1., a); R = .55; }
	else if (kind == 6) { frame = paint * .7; glow = paint * 3.2 * g_night; }
	else if (kind == 7) { frame = vec3(.4, .04, .03); glow = vec3(5., .35, .2) * g_night * smoothstep(.3, .9, .5 + .5 * sin(g_clock * 2.2 + P.x * .01)); }
	else if (kind == 8) { frame = paint * .5; R = .12; }
	else if (kind == 9) { float m_ = 0.; rooftop(P, N0, paint, C, R, m_, glow); frame = C; }
	else frame = paint * (.9 + .18 * noise(P.xz * .6 + P.y * .3) - (kind == 5 ? .1 * smoothstep(.5, .8, noise(vec2((P.x + P.z) * 1.1, P.y * .1))) : 0.));
	if ((kind == 5 || kind == 4) && D < 70.) { // stone and metal close up: slabs with open joints, grain, rain marks from every joint down
		float wu = abs(N0.x) > abs(N0.z) ? P.z : P.x; vec2 q = abs(N0.y) > .7 ? P.xz : vec2(wu, P.y), sz = vec2(1.5, 1.2), f = abs(fract(q / sz) - .5) * sz, fq = fwidth(q) + .002; float in_ = smoothstep(70., 25., D), gap = max(smoothstep(sz.x * .5 - .01 - fq.x, sz.x * .5 - .004, f.x) * min(1., .018 / fq.x), smoothstep(sz.y * .5 - .01 - fq.y, sz.y * .5 - .004, f.y) * min(1., .018 / fq.y)), tone = hash(floor(q / sz) + 3.);
		if (kind == 5) frame *= mix(1., (.88 + .2 * tone) * (1. - .55 * gap) * (.9 + .2 * noise(q * 9.)) * (.93 + .14 * noise(q * 41.)) * (1. - .28 * smoothstep(.5, .85, noise(vec2(q.x * 2.1, q.y * .16))) * smoothstep(.3, 1., fract(q.y / 3.6))), in_); R = mix(R, .55 + .3 * tone, in_); }
	if (kind < 4) { vec2 c = floor(u / s); float h = hash(c * 1.7 + seed + 3.), on = step(kind == 2 ? .52 : .56, h), all_ = smoothstep(.2, 2., max(fw.x / s.x, fw.y / s.y) * 3.); on = mix(on, .44, all_); glow *= glass * (.045 + g_night * on * mix(1.5, 2.6, fract(h * 9.)) * .55) * mix(vec3(1.2, .86, .54), vec3(.9, 1., 1.1), step(kind == 2 ? .85 : .45, fract(h * 23.)));
		float pane = smoothstep(.5, .1, fw.x); vec2 pc = floor(u / vec2(1.5, s.y)); N = normalize(N0 + (rt * (hash(pc) - .5) + vec3(0., 1., 0.) * (hash(pc + 7.) - .5)) * .022 * glass * pane); C = mix(frame, C, glass); R = mix(.72, .07, glass); METALLIC = glass * (kind == 0 ? .5 : .22); if (kind == 0) C = mix(C, C * 1.35, glass); } else C = frame;
	SPECULAR = mix(.35, .75, glass);
	if (g_future > .5) { float far_ = smoothstep(2600., 900., D), id = fract(seed * .37 + paint.r * 7.);
		if (kind < 4) { float fl = s.y * (kind == 2 ? 4. : 5.), v = kind == 1 ? 6.4 : kind == 2 ? 8.4 : 6., h_ = line(u.y, fl, .16, fw.y), v_ = line(u.x, v, .14, fw.x) * step(.35, hash(vec2(floor(u.x / v), seed))), up_ = fract(u.y * .011 - g_clock * .13 + hash(vec2(floor(u.x / v), 3.))), beat = .35 + 1.6 * smoothstep(.75, 1., up_); glow += neon(id * 3.) * h_ * shine() * 1.1 * far_ + neon(id * 3. + .45) * v_ * beat * shine() * far_; if (kind != 0) C = mix(C, mix(vec3(.5, .54, .58), vec3(.1, .12, .15), step(.55, id)) * (.5 + dot(C, vec3(.5))), .65 * (1. - glass)); R = mix(min(R, .4), R, glass); }
		else if (kind == 6) { glow = neon(id * 3.) * 1.5 * shine() * mix(.3, 1., smoothstep(10., 260., D)); frame = vec3(.5); C = frame; } }
#include "end.gdshaderinc"
}
