shader_type spatial;
render_mode shadows_disabled;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
#define INDOORS // no rain falls in here
// Seats, dashboard and the people in a vehicle. The last colour channel says what a part is, UV.x whose body it belongs to (0: nobody's, 1: the driver, 2 and up: passengers)
// INSTANCE_CUSTOM: a number of its own, is anybody driving (2: seen through his own eyes), how likely each other seat is taken, how far the wheel is turned
varying vec3 dye; varying float gloss; varying float dim; varying float lit; varying flat float what; varying vec3 at; varying vec2 pane; uniform float mine = 0.; uniform float speed = 0.;
void vertex() {
	float kind = floor(COLOR.a * 15. + .5), man = floor(UV.x + .1), own = INSTANCE_CUSTOM.x, h = hash(vec2(own * 91. + man * 7.3, man * 3.1 + own * 17.)), h2 = fract(h * 13.7), h3 = fract(h * 29.1); bool she = h2 > .62; gloss = .8; dye = COLOR.rgb * COLOR.rgb; dim = UV.y; lit = kind == 9. ? 1. : 0.; what = kind; at = VERTEX; pane = UV2;
	if (kind == 1.) { float t = fract(own * 7.3); dye *= t > .6 ? vec3(.34, .27, .2) : t > .3 ? vec3(.13, .125, .125) : vec3(.2, .205, .22); gloss = .6; }
	else if (kind == 2.) dye *= mix(vec3(.62, .62, .6), .5 + .5 * cos(6.28 * (h * 5. + vec3(0., .33, .67))), .42) * .62;
	else if (kind == 3.) { dye *= mix(vec3(.21, .105, .06), vec3(.46, .27, .17), fract(h * 3.1)); gloss = .5; }
	else if (kind >= 4. && kind <= 7.) { dye = h3 > .84 ? vec3(.075, .07, .066) : vec3(.016, .013, .011); gloss = .45; }
	bool gone = man > .5 && (INSTANCE_CUSTOM.y < .5 || man > 1.5 && (INSTANCE_CUSTOM.z > 1.5 ? mod(floor((INSTANCE_CUSTOM.z - 2.) / pow(2., man - 2.) + .01), 2.) < .5 : fract(h * 47.) > INSTANCE_CUSTOM.z)) || kind == 5. && !she || kind == 6. && (she || h3 > .6) || kind == 7. && (she || h3 > .28); // long hair, a moustache, a beard
	if ((kind == 8. || kind == 14.) && INSTANCE_CUSTOM.w != 0.) { vec3 mid = vec3(UV2.x > 1.5 ? -.77 : -.37, UV2), ax = UV2.x > 1.5 ? vec3(0., .853, -.522) : vec3(0., .399, -.917), q = VERTEX - mid; float a = INSTANCE_CUSTOM.w, c = cos(a), s = sin(a); VERTEX = mid + q * c + cross(ax, q) * s + ax * dot(ax, q) * (1. - c); NORMAL = NORMAL * c + cross(ax, NORMAL) * s + ax * dot(ax, NORMAL) * (1. - c); }
	if (INSTANCE_CUSTOM.y > 1.5 && man == 1. && fract(UV.x) > .2) gone = true;
	if (man == 1. && INSTANCE_CUSTOM.y > .6 && INSTANCE_CUSTOM.y < .9) { float up = max(0., VERTEX.y - .8); VERTEX += vec3(.22, -.38, .5) * up; dye = mix(dye, vec3(.1, .004, .003), .8 * smoothstep(.35, .55, noise(VERTEX.xy * 14.)) * smoothstep(.1, .3, up)); } // slumped over the wheel
	if (gone) VERTEX = vec3(0., .5, 0.);
}
// What the driver's screen shows: a map that moves as you do, the battery, a ring that fills with the speed, the lane ahead
vec3 display(vec2 u, vec2 me) {
	vec2 p = u * vec2(7.4, 1.); float px = fwidth(p.y) * 1.2 + .004; vec3 c = mix(vec3(.006, .012, .02), vec3(.012, .03, .05), u.y); const vec3 BLUE = vec3(.06, .6, 1.);
	if (p.x < 3.1) { vec2 q = (p - vec2(1.55, .45)) * 130. + me * vec2(1., 1.), a = abs(fract(q / vec2(62., 47.)) - .5), b = abs(fract((q + 11.) / vec2(23., 31.)) - .5); float w = px * 130.; float big = max(smoothstep(.06 + w / 62., .05, a.x), smoothstep(.07 + w / 47., .06, a.y)), small = max(smoothstep(.06 + w / 23., .05, b.x), smoothstep(.05 + w / 31., .04, b.y)) * step(.35, hash(floor(q / vec2(23., 31.)))); float park = step(.8, hash(floor(q / vec2(62., 47.)) + 4.)); c = mix(vec3(.02, .035, .05), vec3(.02, .07, .035), park); c = mix(c, vec3(.1, .13, .16), small * .7); c = mix(c, vec3(.3, .25, .12), big);
		vec2 d = p - vec2(1.55, .45); float way = smoothstep(.03 + px, .03, abs(d.x + .0)) * step(0., d.y); c = mix(c, BLUE, way); float arrow = step(abs(d.x), .07 * (1. - (d.y + .08) / .2)) * step(-.08, d.y) * step(d.y, .12); c = mix(c, vec3(1.), arrow); c *= smoothstep(3.1, 2.9, p.x) * smoothstep(0., .15, p.x); }
	else if (p.x < 4.1) { vec2 d = p - vec2(3.3, 0.); for (int i = 0; i < 4; i++) { float y = .2 + float(i) * .19; float on = step(0., d.x) * step(abs(d.y - y), .022), len = i == 1 ? .15 + speed * .5 : .3 + .3 * hash(vec2(float(i), 3.)); c += (step(d.x, len) * BLUE * .9 + step(d.x, .62) * .05) * on; } }
	vec2 g = p - vec2(5.12, .47); float r = length(g), t = atan(g.x, -g.y), f = 1. - (t + 2.5) / 5.; if (r < .47) { float band = smoothstep(.43, .43 - px, r) * smoothstep(.35, .35 + px, r) * step(abs(t), 2.5); vec3 tone = mix(BLUE, vec3(1., .22, .12), smoothstep(.65, 1., speed)); c += band * mix(vec3(.05, .07, .09), tone * 1.3, step(abs(t) > 2.5 ? 1. : 1. - f, speed + .01)); c += smoothstep(.335, .33, r) * smoothstep(.3, .33, r) * BLUE * .25; }
	if (p.x > 5.8) { vec2 d = p - vec2(6.55, 0.); float h = 1. - d.y, far = max(.06, .9 - d.y), edge = smoothstep(.018 + px, .01, abs(abs(d.x) - .1 - .42 * far)) * step(d.y, .88), dash_ = step(.5, fract(1.6 / far + g_clock * (.4 + speed * 6.))); c += edge * BLUE * .9 * step(.05, d.y); c += smoothstep(.014 + px, .006, abs(d.x)) * step(d.y, .8) * step(.34, d.y) * dash_ * .35; float car = step(abs(d.x), .1) * step(.14, d.y) * step(d.y, .3); c = mix(c, vec3(.75, .82, .88), car); c *= smoothstep(7.4, 7.2, p.x); }
	return c; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C = dye * dim * .8, glow = dye * lit * (.12 + 1.1 * g_night); float D = -VERTEX.z, R = gloss; if (D > 38.) discard;
	if (what > 9.5) { // the new inside
		if (what < 10.5) { float near_ = smoothstep(2.4, .8, D), g = noise(at.xz * 420. + at.y * 300.) * .6 + noise(at.xy * 900.) * .4; C *= mix(1., .82 + .36 * g, near_); R = .74; float seam = smoothstep(.0022, .0012, abs(abs(at.x) - .31)) + smoothstep(.0022, .0012, abs(abs(at.x) - .05)); C *= 1. - .45 * min(1., seam) * near_; }
		else if (what < 11.5) { glow = display(pane, CAMERA_POSITION_WORLD.xz) * mix(1.5, .8, g_night); C = vec3(.008); R = .12; }
		else if (what < 12.5) { C = dye; R = .3; METALLIC = .85; }
		else { glow = dye * (.55 + .5 * g_night); C = dye * .2; } }
#include "end.gdshaderinc"
}
