shader_type spatial;
#include "street.gdshaderinc"
#define FOGK haze_far(D, P.y)
uniform sampler2D sand : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D grass : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D rock : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D rockn : hint_normal, filter_linear_mipmap_anisotropic; uniform sampler2D dirt : source_color, filter_linear_mipmap_anisotropic;
void vertex() { COLOR.rgb *= COLOR.rgb; }
vec3 both(sampler2D s, vec2 p, float a, float b) { return mix(texture(s, p / a).rgb, texture(s, p.yx / b + .37).rgb, .45); }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec3 K = COLOR.rgb; float ln = texture(grass, P.xz / 61.).g * 2. - .5, lm = texture(dirt, P.zx / 19.).g * 5.;
	vec3 lk = clamp(K + (vec3(ln, ln, lm) - .5) * 2.4 * K * max(vec3(0.), 1. - K), 0., 1.); float lRock = smoothstep(.22, .74, lk.y + (1. - N0.y) * 1.1 - .12), lSand = smoothstep(.35, .65, lk.x), lDirt = smoothstep(.4, .75, lk.z);
	vec3 g = both(grass, P.xz, 7.3, 31.); g = mix(g, vec3(dot(g, vec3(.33))) * vec3(.82, 1.02, .5), .5) * vec3(.84, 1., .82) * (.75 + .5 * ln); float lv = texture(dirt, P.xz / 193.).g * 5., lu = texture(grass, P.zx / 317.).g * 2.6 - .1; g *= mix(vec3(.72, .86, .7), vec3(1.22, 1.08, .84), smoothstep(.2, .8, lv * .5 + lu * .5));
	vec3 d = both(dirt, P.xz, 5., 23.); d = mix(d, vec3(dot(d, vec3(.33))) * vec3(1.12, 1., .84), .75) * 1.55; vec3 s = both(sand, P.xz, 3.4, 17.); s = mix(s, vec3(dot(s, vec3(.33))) * vec3(1.14, 1., .8), .5) * 2.05; s = mix(vec3(.5, .415, .285) * (.86 + .28 * lm), s, .42);
	vec3 w = pow(abs(N0), vec3(4.)); w /= w.x + w.y + w.z; vec3 r = texture(rock, P.zy / 9.).rgb * w.x + texture(rock, P.xz / 9.).rgb * w.y + texture(rock, P.xy / 9.).rgb * w.z; r = mix(r, texture(rock, P.zy / 41.).rgb * w.x + texture(rock, P.xz / 41.).rgb * w.y + texture(rock, P.xy / 41.).rgb * w.z, .55); r = mix(r, vec3(dot(r, vec3(.33))), .35); r *= .7 + .6 * texture(rock, P.xy / 53. + P.z / 71.).g / .4 * .5;
	float lWet = lSand * smoothstep(-1.58, -1.88, P.y); C = mix(mix(mix(g, d, lDirt), r, lRock), s, lSand) * mix(1., .52, lWet); R = mix(1., .22, lWet);
	if (lRock > .05) { vec2 q = (texture(rockn, P.zy / 9.).xy * w.x + texture(rockn, P.xz / 9.).xy * w.y + texture(rockn, P.xy / 9.).xy * w.z) * 2. - 1.; N = normalize(N + vec3(q.x, q.y * .4, q.y) * .75 * lRock); }
#include "end.gdshaderinc"
}
