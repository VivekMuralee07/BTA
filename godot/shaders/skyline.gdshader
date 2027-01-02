shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_far(D, P.y)
// Stays just inside the real walls. A house with a room behind its door (alpha) lets go of its lowest floors when the camera is near
void vertex() { COLOR.rgb *= COLOR.rgb; VERTEX -= NORMAL * .3; if (COLOR.a < .9 && distance((MODEL_MATRIX * vec4(VERTEX, 1.)).xz, CAMERA_POSITION_WORLD.xz) < 190.) VERTEX.y = max(VERTEX.y, COLOR.a > .3 ? 3.34 : 6.48); }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	float wx = abs(N0.x) > abs(N0.z) ? P.z : P.x, w = step(.35, fract(wx / 3.2)) * step(.3, fract(P.y / 3.2)) * step(fract(P.y / 3.2), .78); C = N0.y < .5 ? COLOR.rgb * mix(1., .3, w) : vec3(.42, .4, .37);
	if (N0.y < .5) glow = vec3(1.2, .85, .5) * w * step(.62, hash(floor(vec2(wx, P.y) / 3.2))) * g_night * .5;
	if (g_future > .5) { if (N0.y < .5) { C = mix(C, vec3(.5, .54, .58) * (.4 + dot(C, vec3(.5))), .6); glow += strips(P, N0, D * .4, COLOR.rgb); } }
	if (N0.y > .9) { float m_ = 0.; rooftop(P, N0, COLOR.rgb, C, R, m_, glow); }
#include "end.gdshaderinc"
}
