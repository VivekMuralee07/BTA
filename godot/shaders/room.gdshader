shader_type spatial;
render_mode unshaded;
// Walls and floors of a room carry their own light, worked out beforehand; furniture has it at the corners. Marble and polished wood mirror a picture taken in the middle of the room, bent to the room's shape.
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic, repeat_enable; uniform sampler2D light : source_color, filter_linear, repeat_disable; uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable; uniform sampler2D pano : source_color, filter_linear_mipmap, repeat_disable; uniform vec3 tint = vec3(1.); uniform float amount = 1.; uniform float props = 0.; uniform float shine = 0.; uniform float bumpy = 0.; uniform float punch = 0.; uniform float clean = 0.; global uniform float g_room; global uniform float g_rays;
uniform int panos = 0; uniform vec4 box_lo[8]; uniform vec4 box_hi[8]; uniform vec4 eyes[8];
varying vec3 at; varying vec3 up_; varying flat int which;
void vertex() { at = VERTEX; up_ = NORMAL; which = -1; if (shine > .05 && panos > 0) { vec3 p = VERTEX + NORMAL * .3; for (int i = 0; i < panos; i++) if (all(greaterThan(p, box_lo[i].xyz - .2)) && all(lessThan(p, box_hi[i].xyz + .2))) { which = i; break; } } }
vec3 mirrored(vec3 p, vec3 d, int i, float blur) { vec3 a = (box_lo[i].xyz - p) / d, b = (box_hi[i].xyz - p) / d, m = max(a, b); vec3 h = normalize(p + d * max(0., min(m.x, min(m.y, m.z))) - eyes[i].xyz); vec2 uv = vec2(atan(h.x, -h.z) / 6.28319 + .5, .5 - asin(clamp(h.y, -1., 1.)) / 3.14159); uv = clamp(uv, vec2(.004), vec2(.996)); return textureLod(pano, (vec2(float(i % 2), float(i / 2)) + uv) * vec2(.5, .25), blur).rgb; }
void fragment() {
	vec3 c = texture(map, UV).rgb; if (clean > 0.) c = mix(c, textureLod(map, UV, 12.).rgb, clean); /* well-kept plaster: the stains of the photograph fade */ float R = .95; if (props > .5) c *= COLOR.rgb * COLOR.rgb * amount;
	else {
		vec3 l = texture(light, UV2).rgb, N = normalize(up_), T0 = abs(N.y) > .9 ? vec3(1., 0., 0.) : normalize(vec3(N.z, 0., -N.x)), B0 = cross(N, T0), v = normalize((inverse(MODEL_MATRIX) * vec4(CAMERA_POSITION_WORLD, 1.)).xyz - at); vec2 q = bumpy > 0. ? (texture(nor, UV).xy * 2. - 1.) * bumpy : vec2(0.); q *= smoothstep(26., 10., -VERTEX.z); vec3 n = normalize(N + T0 * q.x * .5 + B0 * q.y * .5);
		l *= 1. + dot(q, abs(N.y) > .9 ? vec2(.35, .45) : vec2(.25, .8)); float g = dot(c, vec3(.3, .6, .1)), f = pow(1. - clamp(dot(n, v), 0., 1.), 5.); vec3 a = c * tint;
		c = a * l * amount; if (shine > .05) { float k = shine * (.045 + .8 * f) * (.75 + .5 * g); R = mix(.5, .1, min(1., shine * 1.2)); c = which >= 0 && g_rays < .5 ? mix(c, mirrored(at, reflect(-v, normalize(N + (T0 * q.x + B0 * q.y) * .12)), which, 2.2 - 1.6 * shine) * amount, min(k * 2.4, .7)) : c + k * .7 * l * amount * (1. - g_rays); }
	}
	c = c * (.92 + .04 * c) / (1. + .3 * c); // bright floors keep their pattern
	c = mix(c, c * c * (3. - 2. * min(c, vec3(1.))) * vec3(1.06, 1.02, .96), punch * step(max(c.r, max(c.g, c.b)), 1.)); ALBEDO = c * g_room; ROUGHNESS = R;
}
