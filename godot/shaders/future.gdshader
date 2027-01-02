shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_far(D, P.y)
// What the future has added to the town. The last colour channel says what a part is: light, steel, white shell, dark glass, a screen, red light
uniform sampler2D signs : source_color, filter_linear_mipmap_anisotropic; uniform float body = 0.; varying vec3 own; varying float seed; // body: many copies, each with its own colour and number
void vertex() { COLOR.rgb *= COLOR.rgb; own = INSTANCE_CUSTOM.rgb; seed = INSTANCE_CUSTOM.a; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C = COLOR.rgb, glow = vec3(0.); float D = -VERTEX.z, R = .35; int kind = int(COLOR.a * 8.);
	if (kind == 0) { if (body > .5 && C.b > C.r * .9 && C.r < .5) C = neon(seed); glow = C * shine() * 1.9 * mix(.42, 1., smoothstep(8., 170., D)); C *= .3; }
	else if (kind == 1) { R = .42; METALLIC = .7; }
	else if (kind == 2) { if (body > .5) C = own; R = .22; METALLIC = .15; CLEARCOAT = .8; CLEARCOAT_ROUGHNESS = .08; }
	else if (kind == 3) { R = .06; METALLIC = .4; }
	else if (kind == 4) { vec2 u = UV; float line = .88 + .12 * sin(u.y * 900. + g_clock * 3.), sweep = smoothstep(.97, 1., fract(u.y * 2. - g_clock * .11)); C = T(signs, u).rgb; glow = C * (line + sweep * .5) * shine() * 1.5; C *= .2; R = .2; }
	else { C = vec3(.3, .02, .01); glow = vec3(4., .2, .1) * smoothstep(.3, .8, .5 + .5 * sin(g_clock * 3. + P.x * .03)); }
#include "end.gdshaderinc"
}
