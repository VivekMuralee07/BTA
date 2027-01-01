shader_type spatial;
render_mode blend_mix, depth_draw_never, shadows_disabled;
#include "street.gdshaderinc"
// Blood on the ground. INSTANCE_CUSTOM: 0 a pool, 1 spatter, 2 a smear; a number of its own; its size
varying flat vec4 c;
void vertex() { c = INSTANCE_CUSTOM; }
void fragment() {
	vec2 u = UV - .5, m = u * c.zw, s = vec2(c.y * 71., c.y * 37.); float D = -VERTEX.z, a, edge = .03;
	if (c.x < .5) { float r = length(u) * 2., w = noise(m * 5. + s) * .6 + noise(m * 15. + s) * .25 + noise(m * 2.1 + s) * .55; a = smoothstep(.0, .07, 1. - r - (w - .35) * .55); edge = smoothstep(.0, .3, 1. - r - (w - .35) * .55); }
	else if (c.x < 1.5) { vec2 q = m * vec2(19., 13.) + s, i = floor(q), f = fract(q) - .5; float h = hash(i + s), fall = length(u * vec2(2.2, 1.9)); a = smoothstep(.05, -.02, length(f - (vec2(hash(i + 3.1), hash(i + 7.7)) - .5) * .5) - .42 * h * h * (1.15 - fall)) * step(fall, .98); vec2 q2 = m * vec2(8., 5.4) + s, i2 = floor(q2), f2 = fract(q2) - .5; float h2 = hash(i2 + 9.); a = max(a, smoothstep(.06, -.02, length(f2) - .44 * step(.55, h2) * h2 * (1. - fall))); edge = .3; }
	else { float wob = (noise(vec2(m.y * 2.3, s.x)) - .5) * .1, streak = noise(vec2((m.x + wob) * 38. + s.x, m.y * 2.6)) * .5 + noise(vec2((m.x + wob) * 11. + s.y, m.y * 4.)) * .45 + noise(m * 31. + s) * .25; a = smoothstep(.34, .95, streak + .24 - abs(u.x) * 1.2) * smoothstep(.5, .38, abs(u.x)) * smoothstep(.5, .3, abs(u.y)) * .88; edge = .25; }
	a *= smoothstep(85., 50., D); if (a < .01) discard;
	ALBEDO = mix(vec3(.085, .007, .005), vec3(.036, .003, .002), edge); ROUGHNESS = mix(.42, .12, edge); SPECULAR = .5; METALLIC = 0.; ALPHA = a * .96;
}
