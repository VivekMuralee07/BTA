shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform float pink = 0.; uniform vec3 lift = vec3(1.); uniform float grassy = 0.; varying vec3 up_;
void vertex() { COLOR.rgb *= COLOR.rgb;
	float wp = g_clock * 1.4 + MODEL_MATRIX[3].x * .3 + VERTEX.x; VERTEX.xz += vec2(sin(wp), cos(wp * .83)) * .035 * min(2., VERTEX.y * .4); up_ = (MODEL_MATRIX * vec4(NORMAL, 0.)).xyz;
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	N0 = N = normalize(up_); vec4 m = T(map, UV); C = m.rgb;
	float k = smoothstep(.25, .5, 1. - m.b / max(m.g, .002)) * smoothstep(.8, .95, m.g / max(m.r, .002)); if (grassy > .5) k = 0.;
	if (pink > .5) { float g0 = noise(P.xz * 1.1 + P.y * 1.7), g1 = noise(P.zx * 5.3 - P.y * 6.1), lum = dot(C, vec3(.25, .65, .1)); vec3 fl = mix(vec3(.84, .4, .6), vec3(.93, .66, .78), g0 * .6 + g1 * .4) * (.05 + lum * 4.4 + lum * lum * 9.); C = mix(C * vec3(.9, 1.25, .5), fl, k * smoothstep(.16, .34, g0 * .55 + g1 * .45)); } else { float g0 = noise(P.xz * .9 + P.y * 1.3), g1 = noise(P.zx * 6. - P.y * 5.); C *= mix(vec3(1.), mix(vec3(.7, 1.02, .42), vec3(1.12, 1.4, .5), g0 * .55 + g1 * .45), k); }
	if (grassy > .5) C *= vec3(.92, 1.2, .42) * mix(.4, 1.2, UV.y);
	C *= lift * COLOR.rgb; vec3 fc = normalize(cross(dFdx(VERTEX), dFdy(VERTEX))); if (grassy < .5) m.a *= smoothstep(.06, .24, abs(dot(fc, normalize(VERTEX)))); ALPHA = m.a; ALPHA_SCISSOR_THRESHOLD = .42; R = .72; SPECULAR = .18;
	glow = C * vec3(.85, 1.1, .3) * pow(max(dot(normalize(P - CAMERA_POSITION_WORLD), g_sun), 0.), 2.) * .8 * g_sunamt;
#include "end.gdshaderinc"
}
