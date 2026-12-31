shader_type spatial;
render_mode cull_back;
// Outside walls of the great places: relief from the picture, rain streaks under the ledges, damp at the foot and patches of age
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic, repeat_enable; uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable; uniform vec3 tint = vec3(1.); uniform float bumpy = 0.; uniform float age = 1.; uniform float clean = 0.; uniform float foot = 0.; uniform float rough = .85;
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = rough, H = P.y - foot;
	C = mix(texture(map, UV).rgb, textureLod(map, UV, 12.).rgb, clean) * tint; if (bumpy > 0. && D < 60.) N = relief(N0, texture(nor, UV).xyz, bumpy * smoothstep(60., 25., D));
	if (age > 0.) { float side = 1. - abs(N0.y), u = P.x * .83 + P.z * 1.07, big = noise(vec2(u * .23, H * .31)) * .6 + noise(P.xz * .19 + H * .4) * .4, streak = noise(vec2(u * 3.1, H * .22)) * noise(vec2(u * 9.7, H * .5 + 3.));
		float damp_ = side * smoothstep(1.3 + big, .0, H), run = side * smoothstep(.3, .62, streak) * (.35 + .65 * big), top_ = max(N0.y, 0.) * smoothstep(.35, .75, noise(P.xz * 1.3));
		C *= mix(vec3(1.), vec3(.93, .96, 1.03) * (.8 + .4 * big), .55 * age); C *= mix(vec3(1.), vec3(.6, .54, .46), run * .5 * age); C *= mix(vec3(1.), vec3(.55, .52, .44), damp_ * .55 * age); C = mix(C, C * vec3(.6, .62, .5), top_ * .5 * age); R = min(1., R + .1 * run); }
	glow = C * g_bounce * (.75 - .3 * N.y) * exp(-max(H, 0.) * .05) * .45; // the sunlit ground throws light back up the walls
#include "end.gdshaderinc"
}
