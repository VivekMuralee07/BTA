shader_type spatial;
#include "street.gdshaderinc"
#include "wall.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic; uniform sampler2D orm : filter_linear_mipmap_anisotropic;
void vertex() { COLOR.rgb *= COLOR.rgb; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	float lit = COLOR.a; vec3 wn; float wr; vec3 wall = weathered(COLOR.rgb, P, N0, D, wn, wr), fm = T(orm, UV).rgb; C = T(map, UV).rgb;
	float glass = smoothstep(.3, .14, fm.g) * smoothstep(.2, .4, fm.r) * (1. - smoothstep(.62, .8, fm.r)); vec2 cl = floor(UV * vec2(4., 5.)); float fid = (4. - cl.y) * 4. + cl.x;
	if (glass > .01 && D < 90.) { // the room behind the glass shifts as you pass
		vec3 wv = normalize(P - CAMERA_POSITION_WORLD); float sx = abs(N0.x) > abs(N0.z) ? -wv.z * sign(N0.x) : wv.x * sign(N0.z), face = max(.25, -dot(wv, N0)); vec2 q = UV + clamp(vec2(sx, wv.y) / face, -1.3, 1.3) * .42 / 3.2 * vec2(.25, .2); vec3 qm = T(orm, q).rgb;
		float in_ = (floor(q * vec2(4., 5.)) == cl ? 1. : 0.) * smoothstep(.3, .14, qm.g) * step(qm.r, .7); C = mix(C, T(map, q).rgb * .92, glass * in_ * .8); }
	float shop = fid == 8. || fid == 14. || fid == 16. || fid == 17. ? glass : fid == 10. ? 1. - smoothstep(.3, .7, fm.r) : 0.; vec3 room = C * (shop * 1.9 + glass * (1. - shop) * 1.5) * lit;
	if (shop < .1) room = mix(room, vec3(dot(room, vec3(.4))) + .03 * glass * lit, .4) * mix(vec3(1.25, .85, .5), vec3(.85, .97, 1.1), step(.72, fract(lit * 37.)));
	C *= mix(vec3(1.), wall, mix(fm.r, fm.r * .4, glass)); C *= mix(vec3(1.), vec3(.42, .47, .5), glass * step(shop, .1)); glow = room * (.12 * step(.5, shop) + g_night * 1.05);
	float pw = fm.r * (1. - glass); R = max(.04, mix(fm.g, wr, pw * step(.5, fm.g))); METALLIC = fm.b; N = normalize(relief(N0, T(nor, UV).xyz, 1.) + (wn - N0) * pw);
#include "end.gdshaderinc"
}
