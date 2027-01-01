shader_type spatial;
render_mode unshaded;
// A helper in a shop or a home. Rooms have no lamps of their own, so it carries a little light from above; colour, and in alpha how much a part glows
global uniform float g_room; global uniform float g_clock; uniform float mood = 0.;
varying vec3 n_; void vertex() { n_ = NORMAL; }
void fragment() { vec3 v = normalize(VIEW), n = normalize(NORMAL); float f = pow(1. - clamp(dot(n, v), 0., 1.), 4.); vec3 c = COLOR.rgb * COLOR.rgb; c = c * (.5 + .3 * n_.y) + vec3(.55, .6, .65) * f * .5 + pow(max(0., dot(reflect(-v, n), normalize((VIEW_MATRIX * vec4(.2, 1., .1, 0.)).xyz))), 40.) * .5; vec3 on = mix(vec3(.12, .85, 1.), vec3(1., .5, .1), mood); ALBEDO = mix(c, on * (1.15 + .15 * sin(g_clock * 3.)), COLOR.a < .5 ? 1. : 0.) * g_room; }
