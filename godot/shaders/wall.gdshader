shader_type spatial;
#include "street.gdshaderinc"
#include "wall.gdshaderinc"
#define FOGK haze_k(D)
uniform float roofs = 1.;
void vertex() { COLOR.rgb *= COLOR.rgb; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	C = weathered(COLOR.rgb, P, N0, D, N, R); if (g_future > .5) { glow = strips(P, N0, D, COLOR.rgb); METALLIC = .12; if (COLOR.a > .4 && COLOR.a < .6) { /* a canopy of dark glass with a lit edge, where a cloth one hung */ N = N0; float edge = smoothstep(.5, .2, abs(N0.y)); C = vec3(.035, .05, .06); R = .12; METALLIC = .3; glow = edge * neon(floor(P.x * .07) * .31 + floor(P.z * .07) * .17) * shine() * 1.1; } }
	if (roofs > .5 && N0.y > .9 && !(COLOR.a > .4 && COLOR.a < .6)) { float m_ = 0.; rooftop(P, N0, COLOR.rgb, C, R, m_, glow); METALLIC = m_; N = N0; }
#include "end.gdshaderinc"
}
