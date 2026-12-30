shader_type spatial;
render_mode unshaded;
// Walls and floors of a room carry their own light, worked out beforehand; furniture has it at the corners.
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic, repeat_enable; uniform sampler2D light : source_color, filter_linear, repeat_disable; uniform vec3 tint = vec3(1.); uniform float amount = 1.; uniform float props = 0.; uniform float shine = 0.; global uniform float g_room;
void fragment() { vec3 c = texture(map, UV).rgb; if (props > .5) c *= COLOR.rgb * COLOR.rgb * amount; else { vec3 l = texture(light, UV2).rgb; float f = pow(1. - clamp(dot(normalize(NORMAL), normalize(VIEW)), 0., 1.), 4.); c = (c * tint + shine * (.03 + .4 * f)) * l * amount; } ALBEDO = c * g_room; }
