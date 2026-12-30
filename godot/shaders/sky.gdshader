shader_type sky;
uniform sampler2D a : source_color, filter_linear, repeat_enable; uniform sampler2D b : source_color, filter_linear, repeat_enable; uniform sampler2D c : source_color, filter_linear, repeat_enable;
uniform sampler2D ea : source_color, filter_linear, repeat_enable; uniform sampler2D eb : source_color, filter_linear, repeat_enable; uniform sampler2D ec : source_color, filter_linear, repeat_enable;
uniform float k = 0.; uniform float w = 0.; uniform float ta = 0.; uniform float tb = 0.; uniform vec3 haze = vec3(.4, .45, .54); uniform float dim = 1.; uniform vec3 tint = vec3(1.); uniform vec3 lit = vec3(.3, .22, .1); uniform vec3 sun = vec3(.556, .745, .368); uniform vec4 hazesun = vec4(1., .86, .66, .6); uniform vec3 etint = vec3(1.);
void sky() {
	vec3 n = EYEDIR; float u = atan(n.z, n.x) / 6.2831853 + .5;
	if (AT_CUBEMAP_PASS) { vec2 uv = vec2(u, acos(clamp(n.y, -1., 1.)) / 3.1415927); vec3 s = mix(textureLod(ea, uv + vec2(ta, 0.), 0.).rgb, textureLod(eb, uv + vec2(tb, 0.), 0.).rgb, k); COLOR = mix(s, textureLod(ec, uv, 0.).rgb * etint, w); }
	else { vec2 uv = vec2(u, 1. - asin(clamp(n.y, 0., .9999)) / 1.5707963); float g = pow(max(dot(n, sun), 0.), 5.); vec3 s = mix(textureLod(a, uv + vec2(ta, 0.), 0.).rgb, textureLod(b, uv + vec2(tb, 0.), 0.).rgb, k); s = mix(s, textureLod(c, uv, 0.).rgb * tint, w);
		COLOR = mix(mix(haze, hazesun.rgb, g * hazesun.a), s * 1.12 * dim + lit * pow(g, 3.), smoothstep(.015, .16, n.y)); }
}
