shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled;
#include "street.gdshaderinc"
// Pictures and shapes made of light, hanging in the air. flat_: a panel with one of the pictures (x: which one); otherwise a shape, brightest at its edges
uniform sampler2D signs : source_color, filter_linear_mipmap_anisotropic; uniform float flat_ = 0.; uniform float grid_ = 0.; varying flat vec4 c; varying vec3 at;
void vertex() { c = INSTANCE_CUSTOM; at = VERTEX; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz; float D = -VERTEX.z, k = haze_k(D), line = .8 + .2 * sin(P.y * 140. + g_clock * 9.) * (flat_ > .5 ? .3 * smoothstep(14., 5., D) : smoothstep(40., 15., D)), flick = .93 + .07 * sin(g_clock * 23. + c.y * 40.) * step(.96, fract(g_clock * .17 + c.y));
	if (flat_ > .5) { vec2 u = UV; if (!FRONT_FACING) u.x = 1. - u.x; vec2 e = min(u, 1. - u); u = vec2((floor(c.x + .5) + clamp(u.x, .004, .996)) / 8., .5 + .5 * (1. - u.y)); vec3 m = T(signs, u).rgb; ALBEDO = mix((m + .012) * line * flick * shine() * 1.35, g_haze, k); ALPHA = c.z * (.86 + .14 * smoothstep(.05, .5, max(m.r, max(m.g, m.b)))) * smoothstep(0., .01, min(e.x, e.y)); }
	else { float f = 1. - abs(dot(normalize(NORMAL), normalize(VERTEX))); vec3 tone = neon(c.x); float g = 0.; if (grid_ > .5) { vec2 q = UV * vec2(18., 10.), w = fwidth(q); vec2 a = abs(fract(q) - .5); g = max(smoothstep(.44 - w.x, .48, a.x), smoothstep(.44 - w.y, .48, a.y)); } float band = smoothstep(.9, 1., fract(at.y * .22 - g_clock * .35)); ALBEDO = mix(mix(tone, vec3(1.), .25 * f + .3 * g) * shine() * (1. + band), g_haze, k); ALPHA = c.z * line * flick * clamp(.1 + .75 * f * f + .7 * g + .25 * band, 0., .9) * (1. - .6 * k); }
}
