shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic;
void vertex() { COLOR.rgb *= COLOR.rgb; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	C = T(map, UV).rgb * COLOR.rgb * vec3(1., .9, .78); R = 1.; N = relief(N0, T(nor, UV).xyz, .9);
#include "end.gdshaderinc"
}
