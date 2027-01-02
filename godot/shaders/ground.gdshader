shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic;
uniform float bump = .6; uniform float rough = .9; uniform float mid = .1; uniform float blend = .6; uniform vec3 tint = vec3(.8); uniform float grey = .5; uniform float calm = .3; uniform float kind_ = 0.; // 1: road, 2: footpath
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec3 ga = T(map, UV).rgb, gb = T(map, UV.yx * vec2(-.37, .37) + .31).rgb; float gn = T(map, UV * .061 + .7).g, gm = T(map, UV.yx * .017).g;
	vec3 gc = mix(ga, gb, smoothstep(mid * .85, mid * 1.15, gn) * blend); gc = mix(gc, vec3(dot(gc, vec3(.33))), grey); gc = mix(gc, vec3(mid), calm);
	C = gc * tint * clamp(.75 + .25 * gm / mid, .85, 1.15); R = rough * clamp(.62 + .4 * gm / mid, .6, 1.1); vec3 nm = T(nor, UV).xyz; if (D < 5. + 9. * g_rich) { float in_ = smoothstep(5. + 9. * g_rich, 3., D); vec2 q = UV.yx * 4.3 + .17; C *= mix(1., clamp(T(map, q).g / mid, .5, 1.6), .32 * in_); nm.xy += (T(nor, q).xy - .5) * .7 * in_; } N = relief(N0, nm, bump);
	if (g_future > .5 && kind_ > .5) {
		if (kind_ < 1.5) { // a road that makes power: dark six-sided tiles, some of them waking up as the current runs through
			vec2 h = P.xz / 1.1, r = vec2(1., 1.7320508), a = mod(h, r) - r * .5, b = mod(h - r * .5, r) - r * .5, g = dot(a, a) < dot(b, b) ? a : b, id = h - g; vec2 e = abs(g); float edge = .5 - max(dot(e, r * .5), e.x), px = fwidth(h.x) + .004, near_ = smoothstep(70., 20., D), rim = smoothstep(.022 + px, .0, edge) * near_, wake = pow(.5 + .5 * sin(g_clock * .9 + hash(floor(id * 7.)) * 6.28 + dot(id, vec2(.13, .09))), 14.);
			C = mix(C * vec3(.62, .68, .76), vec3(.035, .045, .058), .28) * (1. - .35 * rim); { float worn = noise(P.xz * .17) * .6 + noise(P.xz * .9 + 5.) * .4, mend = step(.86, hash(floor(P.xz / vec2(3.3, 5.1)) + 2.)); C *= mix(.78, 1.24, worn) * mix(1., .72, mend); C = mix(C, vec3(.15, .125, .1), .22 * smoothstep(.55, .8, worn)); } R = mix(R * .72, .38, .5); glow += vec3(.03, .5, .8) * (rim * mix(.17, .075, g_night) + wake * near_ * .05) * shine(); }
		else { C = mix(C, vec3(dot(C, vec3(.33))) * vec3(.96, 1.02, 1.08), .7) * 1.12; R *= .75; vec2 sl = abs(fract(P.xz / 1.6) - .5) * 1.6, sw = fwidth(P.xz) + .003; C *= 1. - .35 * max(smoothstep(.785 - sw.x, .795, sl.x) * min(1., .02 / sw.x), smoothstep(.785 - sw.y, .795, sl.y) * min(1., .02 / sw.y)); vec2 c = P.xz / 3.2, i = floor(c), f = (fract(c) - .5) * 3.2; float dot_ = smoothstep(.085, .06, length(f)) * smoothstep(60., 30., D); glow += neon(hash(floor(i / 9.)) * .6) * dot_ * shine() * (.6 + .6 * sin(g_clock * 2. + i.x + i.y)); } }
#include "end.gdshaderinc"
}
