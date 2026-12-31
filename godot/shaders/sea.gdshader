shader_type spatial;
render_mode depth_draw_never;
#include "street.gdshaderinc"
#define FOGK haze_far(D, P.y)
uniform sampler2D waves : filter_linear_mipmap_anisotropic;
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	float deep = UV.x + sin(g_clock * .55 + P.x * .02) * .13 + .05, t = g_clock; vec3 wa = texture(waves, P.xz / 13. + vec2(t * .018, -t * .035)).xyz * 2. - 1., wb = texture(waves, P.zx / 29. + vec2(-t * .012, -t * .014)).xyz * 2. - 1., wc = texture(waves, P.xz / 131. + vec2(0., -t * .006)).xyz * 2. - 1.;
	if (deep < 0.) discard; float roll = sin(P.z * .32 - t * .9 + wc.z * 3. + sin(P.x * .021) * 3.), br = smoothstep(.72, 1., roll) * smoothstep(1.9, .5, deep) * smoothstep(.02, .2, deep);
	bool lake = P.z < 0.; if (lake) br = 0.; float foam = lake ? smoothstep(.75, 1., wa.z * .6 + wc.z * .5) * .05 : clamp(smoothstep(.16, .0, deep - .05 * wb.z) * .85 + br * (.55 + .8 * wa.z) + smoothstep(.55, .95, wa.z * .6 + wc.z * .7) * .12, 0., 1.) * (.65 + .5 * wa.z + .2);
	C = mix(mix(lake ? vec3(.085, .1, .05) : vec3(.11, .42, .4), lake ? vec3(.02, .034, .024) : vec3(.004, .05, .069), 1. - exp(-deep * .42)), vec3(.93, .96, .96), clamp(foam, 0., 1.)); ALPHA = clamp(max(1. - exp(-deep * 1.15), foam), .1, .97); R = mix(.07, .8, clamp(foam, 0., 1.));
	vec2 wn = (wa.xy * .5 + wb.yx * .6 + wc.xy * .5) * .17 / (1. + D * .004) * (lake ? .4 : 1.); N = normalize(vec3(-wn.x, 1., -wn.y)); N0 = vec3(0., .5, 0.);
#include "end.gdshaderinc"
}
