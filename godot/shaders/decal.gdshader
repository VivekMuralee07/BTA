shader_type spatial;
render_mode depth_draw_never;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform float rough = .8; uniform float old = 0.; uniform float line_ = 0.;
void vertex() { if (old > .5 && g_future > .5) VERTEX *= 0.; } // nobody lets dirt lie in the future
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec4 m = T(map, UV); C = m.rgb; R = rough; ALPHA = m.a; if (g_future > .5 && line_ > .5) glow = mix(C, vec3(.3, .85, 1.) * dot(C, vec3(.4)), .55) * shine() * .8;
#include "end.gdshaderinc"
}
