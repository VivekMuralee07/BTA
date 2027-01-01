shader_type spatial;
render_mode shadows_disabled;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
#define INDOORS // no rain falls in here
// Seats, dashboard and the people in a vehicle. The last colour channel says what a part is, UV.x whose body it belongs to (0: nobody's, 1: the driver, 2 and up: passengers)
// INSTANCE_CUSTOM: a number of its own, is anybody driving (2: seen through his own eyes), how likely each other seat is taken, how far the wheel is turned
varying vec3 dye; varying float gloss; varying float dim; varying float lit;
void vertex() {
	float kind = floor(COLOR.a * 15. + .5), man = floor(UV.x + .1), own = INSTANCE_CUSTOM.x, h = hash(vec2(own * 91. + man * 7.3, man * 3.1 + own * 17.)), h2 = fract(h * 13.7), h3 = fract(h * 29.1); bool she = h2 > .62; gloss = .8; dye = COLOR.rgb * COLOR.rgb; dim = UV.y; lit = step(8.5, kind);
	if (kind == 1.) { float t = fract(own * 7.3); dye *= t > .6 ? vec3(.34, .27, .2) : t > .3 ? vec3(.13, .125, .125) : vec3(.2, .205, .22); gloss = .6; }
	else if (kind == 2.) dye *= mix(vec3(.62, .62, .6), .5 + .5 * cos(6.28 * (h * 5. + vec3(0., .33, .67))), .42) * .62;
	else if (kind == 3.) { dye *= mix(vec3(.21, .105, .06), vec3(.46, .27, .17), fract(h * 3.1)); gloss = .5; }
	else if (kind >= 4. && kind <= 7.) { dye = h3 > .84 ? vec3(.075, .07, .066) : vec3(.016, .013, .011); gloss = .45; }
	bool gone = man > .5 && (INSTANCE_CUSTOM.y < .5 || man > 1.5 && (INSTANCE_CUSTOM.z > 1.5 ? mod(floor((INSTANCE_CUSTOM.z - 2.) / pow(2., man - 2.) + .01), 2.) < .5 : fract(h * 47.) > INSTANCE_CUSTOM.z)) || kind == 5. && !she || kind == 6. && (she || h3 > .6) || kind == 7. && (she || h3 > .28); // long hair, a moustache, a beard
	if (kind == 8. && INSTANCE_CUSTOM.w != 0.) { vec3 mid = vec3(UV2.x > 1.5 ? -.77 : -.37, UV2), ax = UV2.x > 1.5 ? vec3(0., .853, -.522) : vec3(0., .399, -.917), q = VERTEX - mid; float a = INSTANCE_CUSTOM.w, c = cos(a), s = sin(a); VERTEX = mid + q * c + cross(ax, q) * s + ax * dot(ax, q) * (1. - c); NORMAL = NORMAL * c + cross(ax, NORMAL) * s + ax * dot(ax, NORMAL) * (1. - c); }
	if (INSTANCE_CUSTOM.y > 1.5 && man == 1. && fract(UV.x) > .2) gone = true;
	if (man == 1. && INSTANCE_CUSTOM.y > .6 && INSTANCE_CUSTOM.y < .9) { float up = max(0., VERTEX.y - .8); VERTEX += vec3(.22, -.38, .5) * up; dye = mix(dye, vec3(.1, .004, .003), .8 * smoothstep(.35, .55, noise(VERTEX.xy * 14.)) * smoothstep(.1, .3, up)); } // slumped over the wheel
	if (gone) VERTEX = vec3(0., .5, 0.);
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C = dye * dim * .8, glow = dye * lit * (.12 + 1.1 * g_night); float D = -VERTEX.z, R = gloss; if (D > 38.) discard;
#include "end.gdshaderinc"
}
