shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform float rough = .38; uniform float metal = .12; uniform float post = 0.; varying float ring; varying vec3 tint;
void vertex() { tint = COLOR.rgb * COLOR.rgb; if (min(COLOR.r, min(COLOR.g, COLOR.b)) > .998 && INSTANCE_CUSTOM.a > .5) tint = INSTANCE_CUSTOM.rgb; ring = 0.; if (post > .5 && g_future > .5) { float l = length(VERTEX.xz), r = mix(.09, .055, clamp(VERTEX.y / 5.6, 0., 1.)); if (VERTEX.y > 5.6) VERTEX.y = 5.6; ring = VERTEX.y; VERTEX.xz *= min(1., r / max(l, .001)); } } // where the old poles stood, slim ones with a ring of light
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	C = tint; R = rough; METALLIC = metal; if (post > .5 && g_future > .5) { C = vec3(.5, .54, .58); R = .3; METALLIC = .5; glow = neon(.1) * shine() * 1.4 * (smoothstep(5.2, 5.22, ring) * (1. - smoothstep(5.42, 5.44, ring)) + .8 * smoothstep(1.1, 1.11, ring) * (1. - smoothstep(1.15, 1.16, ring))); }
#include "end.gdshaderinc"
}
