shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
#include "street.gdshaderinc"
// Light thrown on the road from under a vehicle, and the search light of a drone (UV2.x above 0)
varying vec4 c;
void vertex() { c = INSTANCE_CUSTOM; }
void fragment() { vec2 q = abs(UV - .5) * 2.; float k = smoothstep(1., .55, q.x) * smoothstep(1., .72, q.y); ALBEDO = c.rgb * k * (.1 + .34 * g_night) * (1. - haze_k(-VERTEX.z)); ALPHA = 1.; }
