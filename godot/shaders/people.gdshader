shader_type spatial;
render_mode cull_disabled;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : filter_linear_mipmap_anisotropic; uniform sampler2D bones : filter_nearest, repeat_disable; uniform sampler2D live : filter_nearest, repeat_disable; uniform float fine = 0.;
// INSTANCE_CUSTOM: first row, second row, mix between them
mat4 bone(int i, int row) { if (row < 0) { row = -1 - row; return transpose(mat4(texelFetch(live, ivec2(i * 3, row), 0), texelFetch(live, ivec2(i * 3 + 1, row), 0), texelFetch(live, ivec2(i * 3 + 2, row), 0), vec4(0., 0., 0., 1.))); } return transpose(mat4(texelFetch(bones, ivec2(i * 3, row), 0), texelFetch(bones, ivec2(i * 3 + 1, row), 0), texelFetch(bones, ivec2(i * 3 + 2, row), 0), vec4(0., 0., 0., 1.))); }
mat4 body(int row, vec4 ID, vec4 WE) { return bone(int(ID.x), row) * WE.x + bone(int(ID.y), row) * WE.y + bone(int(ID.z), row) * WE.z + bone(int(ID.w), row) * WE.w; }
varying vec3 tone;
void vertex() { tone = COLOR.rgb; mat4 a = body(int(floor(INSTANCE_CUSTOM.x + .5)), CUSTOM0, CUSTOM1); if (INSTANCE_CUSTOM.z > .001) { mat4 b = body(int(floor(INSTANCE_CUSTOM.y + .5)), CUSTOM0, CUSTOM1); a += (b - a) * INSTANCE_CUSTOM.z; } VERTEX = (a * vec4(VERTEX, 1.)).xyz; NORMAL = normalize((a * vec4(NORMAL, 0.)).xyz); }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	if (!FRONT_FACING) { N0 = -N0; N = N0; } vec4 m = T(map, UV); if (m.a < .5) discard; C = m.rgb * tone; R = .82;
	bool hair = UV.x > .5 && UV.y < .375;
	if (fine > .5 && !hair && D < 14.) { vec3 q = T(nor, UV).xyz; vec3 dp = dFdx(P), dq = dFdy(P); vec2 du = dFdx(UV), dv = dFdy(UV); vec3 t = cross(dq, N0) * du.x + cross(N0, dp) * dv.x, b = cross(dq, N0) * du.y + cross(N0, dp) * dv.y; float inv = inversesqrt(max(max(dot(t, t), dot(b, b)), 1e-12)); vec2 e = (q.xy * 2. - 1.) * smoothstep(14., 8., D); N = normalize(t * inv * e.x + b * inv * e.y + N0 * .9); R = mix(.85, .45, q.z); }
	SPECULAR = hair ? .15 : .35;
#include "end.gdshaderinc"
}
