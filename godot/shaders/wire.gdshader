shader_type spatial;
// Overhead wires: ribbons that face the camera and never get thinner than a pixel; far away they fade instead of breaking into dots
render_mode cull_disabled, shadows_disabled, depth_draw_never, specular_disabled;
#include "street.gdshaderinc"
varying float thin;
void vertex() {
	vec3 p = VERTEX, to = CAMERA_POSITION_WORLD - (MODEL_MATRIX * vec4(p, 1.)).xyz; float d = max(length(to), .1), px = d * 1.1 / (PROJECTION_MATRIX[1][1] * VIEWPORT_SIZE.y); if (px < 0.) px = -px;
	float w = max(.012, px); thin = min(1., .012 / w * 1.6) * smoothstep(260., 120., d); VERTEX = g_future > .5 ? vec3(0.) : p + normalize(cross(NORMAL, to)) * w * UV.x; /* in the future the wires are gone */
}
void fragment() { ALBEDO = vec3(.012); ROUGHNESS = .8; ALPHA = thin; FOG = vec4(haze_at(normalize((INV_VIEW_MATRIX * vec4(VERTEX, 0.)).xyz)), haze_k(-VERTEX.z)); }
