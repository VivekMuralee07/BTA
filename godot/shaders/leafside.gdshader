shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform float pink = 0.; uniform vec3 lift = vec3(1.); uniform float grassy = 0.; varying vec3 up_;
void vertex() { COLOR.rgb *= COLOR.rgb;
	vec3 tc = MODEL_MATRIX[3].xyz; float ts = length(MODEL_MATRIX[0].xyz); vec2 tr = MODEL_MATRIX[0].xz / ts, tw = normalize(CAMERA_POSITION_WORLD.xz - tc.xz + vec2(1e-3)), tl = vec2(dot(tw, tr), dot(tw, vec2(-tr.y, tr.x))); vec3 q = VERTEX;
	VERTEX = vec3(tl.y * q.x, q.y, -tl.x * q.x); float turn = UV2.y, tq = mod(floor(atan(-tl.y, tl.x * turn) / .7853982 + .5), 8.); UV = vec2((tq + (turn > 0. ? UV.x : 1. - UV.x)) / 8., (3. - UV2.x + UV.y) / 6.); up_ = vec3(tw.x * .5 + tw.y * q.x * .16, .3 + q.y * .1, tw.y * .5 - tw.x * q.x * .16);
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	N0 = N = normalize(up_); vec4 m = T(map, UV); C = m.rgb;
	float k = smoothstep(.25, .5, 1. - m.b / max(m.g, .002)) * smoothstep(.8, .95, m.g / max(m.r, .002)); if (grassy > .5) k = 0.;
	if (pink > .5) C = mix(C, vec3(.95, .34, .62) * (.1 + dot(C, vec3(.25, .65, .1)) * 4.2), k); else C *= mix(vec3(1.), vec3(.86, 1.3, .46), k);
	if (grassy > .5) C *= vec3(.92, 1.2, .42) * mix(.4, 1.2, UV.y);
	C *= lift * COLOR.rgb; ALPHA = m.a; ALPHA_SCISSOR_THRESHOLD = .42; R = .72; SPECULAR = .18;
	glow = C * vec3(.85, 1.1, .3) * pow(max(dot(normalize(P - CAMERA_POSITION_WORLD), g_sun), 0.), 2.) * .8 * g_sunamt;
#include "end.gdshaderinc"
}
