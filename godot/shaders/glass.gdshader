shader_type spatial;
render_mode unshaded, blend_premul_alpha, depth_draw_never, shadows_disabled;
#include "street.gdshaderinc"
#include "car.gdshaderinc"
// Windows: a little tint, the street and the sky mirrored in them, more so at a slant, and cracks where they were hit
uniform float craft = 0.; varying vec3 opos;
void vertex() { opos = VERTEX; if (dents > 0) { VERTEX += bend(VERTEX); VERTEX.y = max(VERTEX.y, .06); } }
// Glass that was hit: cracks running out from the blow in a web, and holes where the pieces have gone
vec2 shatter(vec3 p) { float crack = 0., hole = 0.; for (int i = 0; i < dents; i++) { vec4 a = dent_at[i]; float deep = dent_by[i].z; if (deep < .06) continue; vec3 q = p - vec3(a.x, max(a.y, .95), a.z); float d = length(q), r = a.w * 1.25; if (d > r) continue; float an = atan(q.y, abs(a.z) > abs(a.x) ? q.x : q.z), n = 9. + floor(hash(a.xz) * 6.), seg = an * n / 6.2831853, wob = noise(vec2(d * 9., floor(seg) * 3.7)) * .35; float ray = abs(fract(seg + wob) - .5) * 2., ring = abs(fract(d * 7. + noise(vec2(an * 3., a.x)) * .5) - .5) * 2.; float px = max(length(fwidth(p)), .0015), wide = max(.004, px * .8), lr = (1. - ray) * 3.1416 / n * d, lg = (1. - ring) * .0714; crack = max(crack, max(smoothstep(wide, 0., lr), smoothstep(wide, 0., lg) * .6) * smoothstep(r, r * .4, d) * min(1., .006 / px + .25)); float cell = hash(vec2(floor(seg + wob) + float(i) * 13., floor(d * 7.))); hole = max(hole, step(d, r * deep * 2.1) * step(.25, cell)); } return vec2(crack, hole); }
void fragment() {
	vec3 gd = T(guide, UV).rgb; float D = -VERTEX.z; if (D > 28. || craft < .5 && !window(gd, opos)) discard;
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), V = normalize(P - CAMERA_POSITION_WORLD), rd = reflect(V, N);
	float fr = pow(1. - clamp(-dot(V, N), 0., 1.), 5.), sp = street_power(), a = mix(.34, .9, smoothstep(17., 28., D)); vec3 C = vec3(.012, .016, .016) * sp + street_at(rd, 1.5) * sp * (.07 + .8 * fr) + vec3(1., .95, .85) * pow(max(dot(rd, g_sun), 0.), 1400.) * g_sunamt * 5.; if (craft > .5) { C = C * .8 + vec3(.01, .016, .022) * sp; a = max(a, .72); } a = max(a, fr * .85);
	float rim = craft > .5 ? 0. : smoothstep(.94, .6, textureLod(guide, vec2(UV.x, -UV.y), 3.2).g); C *= 1. - .6 * rim; a = mix(a, 1., rim * .85); // the rubber round the edge
	if (dents > 0) { vec2 sh = shatter(opos); if (sh.y > .5) discard; C += vec3(.55, .6, .62) * sh.x * sp * .8; a = max(a, sh.x); }
	ALBEDO = C; ALPHA = a;
}
