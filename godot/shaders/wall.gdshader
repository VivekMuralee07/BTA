shader_type spatial;
#include "street.gdshaderinc"
#include "wall.gdshaderinc"
#define FOGK haze_k(D)
uniform float roofs = 1.;
void vertex() { COLOR.rgb *= COLOR.rgb; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	C = weathered(COLOR.rgb, P, N0, D, N, R); if (g_future > .5) { glow = strips(P, N0, D, COLOR.rgb); METALLIC = .12; if (roofs > .5) rooftop(P, N0, C, R, METALLIC, glow); }
#include "end.gdshaderinc"
}
