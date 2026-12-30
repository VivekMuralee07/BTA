shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_far(D, P.y)
void vertex() { COLOR.rgb *= COLOR.rgb; VERTEX -= NORMAL * .3; } // stays just inside the real walls
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	float wx = abs(N0.x) > abs(N0.z) ? P.z : P.x, w = step(.35, fract(wx / 3.2)) * step(.3, fract(P.y / 3.2)) * step(fract(P.y / 3.2), .78); C = N0.y < .5 ? COLOR.rgb * mix(1., .3, w) : vec3(.42, .4, .37);
	if (N0.y < .5) glow = vec3(1.2, .85, .5) * w * step(.62, hash(floor(vec2(wx, P.y) / 3.2))) * g_night * .5;
#include "end.gdshaderinc"
}
