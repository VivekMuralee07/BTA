shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic;
uniform float bump = .6; uniform float rough = .9; uniform float mid = .1; uniform float blend = .6; uniform vec3 tint = vec3(.8); uniform float grey = .5; uniform float calm = .3;
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec3 ga = T(map, UV).rgb, gb = T(map, UV.yx * vec2(-.37, .37) + .31).rgb; float gn = T(map, UV * .061 + .7).g, gm = T(map, UV.yx * .017).g;
	vec3 gc = mix(ga, gb, smoothstep(mid * .85, mid * 1.15, gn) * blend); gc = mix(gc, vec3(dot(gc, vec3(.33))), grey); gc = mix(gc, vec3(mid), calm);
	C = gc * tint * clamp(.75 + .25 * gm / mid, .85, 1.15); R = rough * clamp(.62 + .4 * gm / mid, .6, 1.1); N = relief(N0, T(nor, UV).xyz, bump);
#include "end.gdshaderinc"
}
