shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform float pink = 0.; uniform vec3 lift = vec3(1.); uniform float grassy = 0.; uniform float full = 0.; uniform sampler2D nor : filter_linear_mipmap; varying vec3 up_;
void vertex() { COLOR.rgb *= COLOR.rgb;
	float wp = g_clock * 1.4 + MODEL_MATRIX[3].x * .3 + VERTEX.x; VERTEX.xz += vec2(sin(wp), cos(wp * .83)) * .035 * min(2., VERTEX.y * .4); up_ = (MODEL_MATRIX * vec4(NORMAL, 0.)).xyz;
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	N0 = N = normalize(up_); vec4 m = T(map, UV); vec2 at = UV; float near_ = IN_SHADOW_PASS ? 0. : full * smoothstep(18., 11., D / max(g_rich, .01)); // shadows go without the close-up detail
	if (near_ > .01) { vec2 cell = vec2(4., 3.), q = UV * cell, i = floor(q), f = q - i; vec2 u2 = (i + clamp(vec2(1. - f.y, f.x) * 1.12 - .06, .01, .99)) / cell; vec4 b = T(map, u2); if (m.a < .42 && b.a > m.a) { m = vec4(b.rgb * .72, b.a * near_); at = u2; } } // a second layer of leaves behind the first
	if (!IN_SHADOW_PASS && full > .5 && D < 48. * g_rich) { // up close the blur of a whole branch breaks up into single leaves
		vec2 cell = vec2(4., 3.), g = UV * cell; g = fract(g * 2.6 + floor(g) * .37); vec4 d1 = T(map, (vec2(3., 1.) + .2 + g * .6) / cell); float dn = smoothstep(48., 22., D / g_rich), dl = dot(d1.rgb, vec3(.25, .65, .1)); m.rgb *= mix(1., mix(.42, clamp(dl * 11., .55, 1.9), smoothstep(.3, .6, d1.a)), dn * .8); m.a *= mix(1., mix(smoothstep(.55, 1., m.a), 1., smoothstep(.3, .6, d1.a)), dn); }
	if (m.a < .42) discard; // everything after this only makes a leaf more see-through, so the gaps between leaves need no colour and no light
	C = m.rgb; if (full > .5) { float lum0 = dot(C, vec3(.25, .65, .1)); C *= 1. + .5 * smoothstep(.07, .015, lum0); }
	if (near_ > .01) { vec3 r = T(nor, at).xyz * 2. - 1.; N = normalize(N0 + (INV_VIEW_MATRIX * vec4(r.x, r.y, 0., 0.)).xyz * .75 * near_); }
	float k = smoothstep(.25, .5, 1. - m.b / max(m.g, .002)) * smoothstep(.8, .95, m.g / max(m.r, .002)); if (grassy > .5) k = 0.;
	if (pink > .5) { float g0 = noise(P.xz * 1.1 + P.y * 1.7), g1 = noise(P.zx * 5.3 - P.y * 6.1), lum = dot(C, vec3(.25, .65, .1)); vec3 fl = mix(vec3(.84, .4, .6), vec3(.93, .66, .78), g0 * .6 + g1 * .4) * (.05 + lum * 4.4 + lum * lum * 9.); C = mix(C * vec3(.9, 1.25, .5), fl, k * smoothstep(.16, .34, g0 * .55 + g1 * .45)); } else { float g0 = noise(P.xz * .9 + P.y * 1.3), g1 = noise(P.zx * 6. - P.y * 5.); C *= mix(vec3(1.), mix(vec3(.7, 1.02, .42), vec3(1.12, 1.4, .5), g0 * .55 + g1 * .45), k); }
	if (grassy > .5) C *= vec3(.92, 1.2, .42) * mix(.4, 1.2, UV.y);
	C *= lift * COLOR.rgb; vec3 fc = normalize(cross(dFdx(VERTEX), dFdy(VERTEX))); if (grassy < .5) m.a *= smoothstep(.1, .34, abs(dot(fc, normalize(VERTEX)))); if (!IN_SHADOW_PASS) m.a *= clear_(P, FRAGCOORD.xy, CAMERA_POSITION_WORLD); ALPHA = m.a; ALPHA_SCISSOR_THRESHOLD = .42; R = .7; SPECULAR = .16; BACKLIGHT = C * vec3(.7, .95, .25) * (grassy > .5 ? .3 : .8);
	glow = C * vec3(.85, 1.1, .3) * pow(max(dot(normalize(P - CAMERA_POSITION_WORLD), g_sun), 0.), 2.) * .8 * g_sunamt;
#include "end.gdshaderinc"
}
