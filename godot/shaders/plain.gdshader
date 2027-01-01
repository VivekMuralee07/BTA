shader_type spatial;
render_mode cull_back;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic, hint_default_white; uniform vec3 tint = vec3(1.); uniform float rough = .9; uniform float metal = 0.; uniform float cut = 0.; uniform float lit = 0.; uniform float kerb_ = 0.;
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	if (!FRONT_FACING) { N0 = -N0; N = N0; } vec4 m = T(map, UV); if (m.a < cut) discard; C = m.rgb * tint; R = rough; METALLIC = metal; glow = m.rgb * lit * min(1., dot(g_lamp, vec3(.1)));
	if (g_future > .5 && kerb_ > .5) { float l = smoothstep(.1, .45, max(m.r, m.g)); vec3 c = kerb_ > 1.5 ? vec3(1., .42, .06) : vec3(.06, .72, 1.); C = mix(vec3(.05, .06, .075), vec3(.5, .54, .58), l * .7); R = .4; glow += c * l * shine() * .42 * smoothstep(260., 120., D); } // the light blocks of the kerb really are lights
#include "end.gdshaderinc"
}
