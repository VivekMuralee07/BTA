shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D rock : source_color, filter_linear_mipmap; varying vec3 pb;
void vertex() { COLOR.rgb *= COLOR.rgb; pb = vec3(VERTEX.xz * 9., VERTEX.y); }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	float a = atan(pb.x, pb.y), y = pb.z * 5.5 + sin(a * 2.) * .3, f = fract(y), n = texture(rock, vec2(a * .16, pb.z * .35)).g, m = texture(rock, vec2(a * .05 + .3, pb.z * .07)).g;
	C = COLOR.rgb * (.55 + .6 * smoothstep(0., .3, f) - .25 * smoothstep(.75, 1., f)) * (.55 + n * 2.6) * mix(vec3(.8, .74, .66), vec3(1.1, 1.06, 1.), m * 3.); R = 1.;
#include "end.gdshaderinc"
}
