shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D rock : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D grass : source_color, filter_linear_mipmap;
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec3 w = pow(abs(N0), vec3(4.)); w /= w.x + w.y + w.z; vec3 r = texture(rock, P.zy / 3.1).rgb * w.x + texture(rock, P.xz / 3.1).rgb * w.y + texture(rock, P.xy / 3.1).rgb * w.z; r *= mix(1.15, .7, texture(grass, P.xz / 2.3).g * 2.); C = mix(r, texture(grass, P.xz / 2.).rgb * vec3(.8, 1., .6), smoothstep(.75, .95, N0.y) * .55); R = 1.;
#include "end.gdshaderinc"
}
