shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform float rough = .38; uniform float metal = .12; varying vec3 tint;
void vertex() { tint = COLOR.rgb * COLOR.rgb; if (min(COLOR.r, min(COLOR.g, COLOR.b)) > .998 && INSTANCE_CUSTOM.a > .5) tint = INSTANCE_CUSTOM.rgb; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	C = tint; R = rough; METALLIC = metal;
#include "end.gdshaderinc"
}
