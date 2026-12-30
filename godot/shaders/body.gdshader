shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D guide : filter_linear_mipmap_anisotropic; // guide: r paint, g glass, b lamps
instance uniform vec4 paint : source_color = vec4(1.); instance uniform vec4 lamps = vec4(.35, 0., 0., 0.); uniform float many = 1.; varying vec3 tint; varying float brake;
void vertex() {
	tint = COLOR.rgb * COLOR.rgb; brake = lamps.y;
	if (many > .5) { tint *= INSTANCE_CUSTOM.rgb; brake = step(1.5, INSTANCE_CUSTOM.a); float roll = fract(INSTANCE_CUSTOM.a) * 6.2831853; if (CUSTOM0.z > .5) { float s = sin(roll), c = cos(roll); vec2 w = VERTEX.yz - CUSTOM0.xy; VERTEX.yz = CUSTOM0.xy + vec2(w.x * c - w.y * s, w.x * s + w.y * c); NORMAL.yz = vec2(NORMAL.y * c - NORMAL.z * s, NORMAL.y * s + NORMAL.z * c); } } else tint *= paint.rgb;
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec3 gd = T(guide, UV).rgb; C = T(map, UV).rgb * mix(vec3(1.), tint, gd.r); float gl = gd.g * (1. - gd.r); R = mix(mix(.78, .34, gd.r), .04, gl); METALLIC = mix(.25 * gd.r, .35, gl);
	CLEARCOAT = gd.r * .9; CLEARCOAT_ROUGHNESS = .06; glow = C * (gd.b > .8 ? brake * 3.2 + g_night * .9 : gd.b > .3 && gd.b < .7 && fwidth(gd.b) < .08 ? max(lamps.x, g_night * 5.) : 0.);
#include "end.gdshaderinc"
}
