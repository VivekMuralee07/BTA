shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D guide : filter_linear_mipmap_anisotropic; // guide: r paint, g glass, b lamps
instance uniform vec4 paint : source_color = vec4(1.); instance uniform vec4 lamps = vec4(.35, 0., 0., 0.); uniform float many = 1.; varying vec3 tint; varying float brake; varying float bent;
uniform int dents = 0; uniform vec4 dent_at[10]; uniform vec4 dent_by[10]; // where and how wide; which way (left, ahead) and how deep
void vertex() {
	tint = COLOR.rgb * COLOR.rgb; brake = lamps.y;
	if (many > .5) { tint *= INSTANCE_CUSTOM.rgb; brake = step(1.5, INSTANCE_CUSTOM.a); float roll = fract(INSTANCE_CUSTOM.a) * 6.2831853; if (CUSTOM0.z > .5) { float s = sin(roll), c = cos(roll); vec2 w = VERTEX.yz - CUSTOM0.xy; VERTEX.yz = CUSTOM0.xy + vec2(w.x * c - w.y * s, w.x * s + w.y * c); NORMAL.yz = vec2(NORMAL.y * c - NORMAL.z * s, NORMAL.y * s + NORMAL.z * c); } } else { tint *= paint.rgb; if (lamps.z > 0. && CUSTOM0.z > .5) { float roll = lamps.z * 6.2831853, s = sin(roll), c = cos(roll); vec2 w = VERTEX.yz - CUSTOM0.xy; VERTEX.yz = CUSTOM0.xy + vec2(w.x * c - w.y * s, w.x * s + w.y * c); } }
	bent = 0.; if (dents > 0 && CUSTOM0.z < .5) { vec3 p = VERTEX, o = vec3(0.); float r = fract(sin(dot(floor(p * 40.), vec3(57.3, 131.7, 93.1))) * 43758.5); for (int i = 0; i < dents; i++) { vec4 a = dent_at[i], b = dent_by[i]; vec3 q = p - a.xyz; q.y *= .7; float k = 1. - length(q) / a.w; if (k <= 0.) continue; float m = b.z * k * k * (3. - 2. * k) * (.65 + .7 * r); o += vec3(b.x * m, (r - .45) * m * .5, b.y * m); } float l = length(o); if (l > .55) o *= .55 / l; VERTEX += o; VERTEX.y = max(VERTEX.y, .06); bent = min(1., l * 4.5); }
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec3 gd = T(guide, UV).rgb; C = T(map, UV).rgb * mix(vec3(1.), tint, gd.r); float gl = gd.g * (1. - gd.r); R = mix(mix(.78, .34, gd.r), .04, gl); METALLIC = mix(.25 * gd.r, .35, gl);
	if (bent > .02) { vec3 f = normalize(cross(dFdy(P), dFdx(P))); if (dot(f, N0) < 0.) f = -f; N = normalize(mix(N, f, min(1., bent * 1.6))); vec2 cr = UV * 90.; float n = noise(cr) * .6 + noise(cr * 3.1) * .4, scrape = smoothstep(.62 - bent * .3, .8 - bent * .3, n) * bent; C = mix(C, vec3(.09, .09, .095), scrape * .8); R = mix(R, .6, bent * .7 + scrape * .3); if (gl > .4) { float w = smoothstep(.75, 1., 1. - abs(noise(UV * 160.) - .5) * 4.); C = mix(C, vec3(.55, .6, .62), w * bent); R = mix(R, .5, bent); } }
	CLEARCOAT = gd.r * .9 * (1. - bent * .8); CLEARCOAT_ROUGHNESS = .06; glow = C * (gd.b > .8 ? brake * 3.2 + g_night * .9 : gd.b > .3 && gd.b < .7 && fwidth(gd.b) < .08 ? max(lamps.x, g_night * 5.) : 0.);
#include "end.gdshaderinc"
}
