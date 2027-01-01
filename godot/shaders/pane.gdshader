shader_type spatial;
render_mode cull_disabled, depth_draw_never, shadows_disabled;
// Window glass of the great places: from outside it mirrors the sky and hides the rooms from afar, from inside it is almost not there
#include "street.gdshaderinc"
uniform float see_ = 0.; /* 1: shop-window glass, seen through from both sides */ uniform float far_ = 0.; // 1 where the rooms behind are left out from afar
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N = normalize((INV_VIEW_MATRIX * vec4(FRONT_FACING ? NORMAL : -NORMAL, 0.)).xyz), V = normalize(CAMERA_POSITION_WORLD - P); float side = dot(N, V), c = abs(side), D = -VERTEX.z;
	vec2 u = vec2(P.x + P.z, P.y); vec3 wob = vec3(noise(u * .9) - .5, noise(u * .7 + 9.) - .5, noise(u * 1.1 + 4.) - .5) * .05; // no pane is perfectly flat
	float mir = .5 + .5 * pow(1. - c, 3.), a = side > 0. ? mix(mix(mix(.68, .12, see_), 1., pow(1. - c, 3. + 2. * see_)), 1., far_ * smoothstep(34., 56., D)) : .05 + .3 * pow(1. - c, 4.);
	NORMAL = normalize((VIEW_MATRIX * vec4((side > 0. ? N : -N) + wob, 0.)).xyz); ALBEDO = vec3(.62, .7, .74) * (side > 0. ? mix(mir / a, 1., see_ * (1. - smoothstep(34., 56., D))) : 1.); /* rooms look dark from out in the sun */ METALLIC = 1.; ROUGHNESS = .06; ALPHA = a * mix(1., .75, g_night); EMISSION = g_night * side > 0. ? vec3(1., .72, .4) * .16 * g_night * far_ * smoothstep(34., 56., D) : vec3(0.);
	FOG = vec4(haze_at(-V), haze_k(D));
}
