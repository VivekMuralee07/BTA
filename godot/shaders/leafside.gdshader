shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform float pink = 0.; uniform vec3 lift = vec3(1.); uniform float grassy = 0.; varying vec3 up_; global uniform float g_wood; // nearer than this the real tree stands here
void vertex() { COLOR.rgb *= COLOR.rgb;
	vec3 tc = MODEL_MATRIX[3].xyz; float ts = length(MODEL_MATRIX[0].xyz); vec2 tr = MODEL_MATRIX[0].xz / ts, tw = normalize(CAMERA_POSITION_WORLD.xz - tc.xz + vec2(1e-3)), tl = vec2(dot(tw, tr), dot(tw, vec2(-tr.y, tr.x))); vec3 q = VERTEX;
	VERTEX = vec3(tl.y * q.x, q.y, -tl.x * q.x); float turn = UV2.y, tq = mod(floor(atan(-tl.y, tl.x * turn) / .7853982 + .5), 8.); UV = vec2((tq + (turn > 0. ? UV.x : 1. - UV.x)) / 8., (3. - UV2.x + UV.y) / 6.); if (distance(INSTANCE_CUSTOM.xyz, CAMERA_POSITION_WORLD) < g_wood) VERTEX = vec3(0.); up_ = vec3(tw.x * .5 + tw.y * q.x * .16, .3 + q.y * .1, tw.y * .5 - tw.x * q.x * .16);
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	N0 = N = normalize(up_); vec4 m = T(map, UV); if (m.a < .42) discard; C = m.rgb;
	float k = smoothstep(.25, .5, 1. - m.b / max(m.g, .002)) * smoothstep(.8, .95, m.g / max(m.r, .002)); if (grassy > .5) k = 0.;
	if (pink > .5) { float g0 = noise(P.xz * 1.1 + P.y * 1.7), g1 = noise(P.zx * 5.3 - P.y * 6.1), lum = dot(C, vec3(.25, .65, .1)); vec3 fl = mix(vec3(.84, .4, .6), vec3(.93, .66, .78), g0 * .6 + g1 * .4) * (.05 + lum * 4.4 + lum * lum * 9.); C = mix(C * vec3(.9, 1.25, .5), fl, k * smoothstep(.16, .34, g0 * .55 + g1 * .45)); } else { float g0 = noise(P.xz * .9 + P.y * 1.3), g1 = noise(P.zx * 6. - P.y * 5.); C *= mix(vec3(1.), mix(vec3(.7, 1.02, .42), vec3(1.12, 1.4, .5), g0 * .55 + g1 * .45), k); }
	if (grassy > .5) C *= vec3(.92, 1.2, .42) * mix(.4, 1.2, UV.y);
	C *= lift * COLOR.rgb; if (!IN_SHADOW_PASS) m.a *= clear_(P, FRAGCOORD.xy, CAMERA_POSITION_WORLD); ALPHA = m.a; ALPHA_SCISSOR_THRESHOLD = .42; R = .72; SPECULAR = .18;
	glow = C * vec3(.85, 1.1, .3) * pow(max(dot(normalize(P - CAMERA_POSITION_WORLD), g_sun), 0.), 2.) * .8 * g_sunamt;
#include "end.gdshaderinc"
}
