shader_type spatial;
render_mode cull_front, shadows_disabled;
#include "street.gdshaderinc"
#include "car.gdshaderinc"
#define FOGK haze_k(D)
#define INDOORS // no rain falls in here
// The inside of the doors, the posts and the roof: the body itself, seen from behind
uniform float craft = 0.; varying vec3 opos;
void vertex() { opos = VERTEX; }
void fragment() {
	float D = -VERTEX.z; if (D > 28. || craft < .5 && window(T(guide, UV).rgb, opos)) discard;
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = -normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float R = .85; if (!FRONT_FACING) { N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz); N = N0; }
	C = mix(vec3(.05, .048, .046), vec3(.3, .285, .26), smoothstep(cab.y - .1, cab.y, opos.y)) * (1. - .5 * smoothstep(.02, .0, abs(opos.y - cab.x + .09)));
#include "end.gdshaderinc"
}
