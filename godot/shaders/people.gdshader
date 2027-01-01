shader_type spatial;
render_mode cull_disabled;
#include "street.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : filter_linear_mipmap_anisotropic; uniform sampler2D bones : filter_nearest, repeat_disable; uniform sampler2D live : filter_nearest, repeat_disable; uniform float fine = 0.; uniform float beast = 0.; uniform float face = 0.; uniform float seed = 0.; uniform vec2 jaw;
// INSTANCE_CUSTOM: first row, second row, mix between them
mat4 bone(int i, int row) { if (row < 0) { row = -1 - row; return transpose(mat4(texelFetch(live, ivec2(i * 3, row), 0), texelFetch(live, ivec2(i * 3 + 1, row), 0), texelFetch(live, ivec2(i * 3 + 2, row), 0), vec4(0., 0., 0., 1.))); } return transpose(mat4(texelFetch(bones, ivec2(i * 3, row), 0), texelFetch(bones, ivec2(i * 3 + 1, row), 0), texelFetch(bones, ivec2(i * 3 + 2, row), 0), vec4(0., 0., 0., 1.))); }
mat4 body(int row, vec4 ID, vec4 WE) { return bone(int(ID.x), row) * WE.x + bone(int(ID.y), row) * WE.y + bone(int(ID.z), row) * WE.z + bone(int(ID.w), row) * WE.w; }
varying flat float eye; varying vec4 tone; varying float own; varying vec3 rest; // clothes: colour, and how much of their own colour they keep
void vertex() { tone = COLOR; rest = VERTEX; own = hash(vec2(floor(COLOR.r * 97.) + 3. + seed * 41., floor(COLOR.a * 911.))); eye = 0.;
	if (face > .5) { eye = step(.5, CUSTOM2.z); float t = TIME + own * 37., b = fract(t / (2.4 + own * 2.6)), shut = smoothstep(0., .018, b) * smoothstep(.065, .035, b), lid = CUSTOM2.x * 1.06, mouth = CUSTOM2.y * 1.06; // blinking, and talking
		float open = INSTANCE_CUSTOM.w * .15; if (eye > .5) { float g = floor(t * .9 + own * 9.); VERTEX.x += (hash(vec2(g, own * 50.)) - .5) * .0036 * smoothstep(0., .08, fract(t * .9 + own * 9.)); } VERTEX.x *= 1. - mouth * INSTANCE_CUSTOM.w * .1 * sin(t * 5.3); VERTEX.y -= lid * shut * .0105; VERTEX.z += abs(lid) * shut * .0012; vec2 q = VERTEX.yz - jaw; VERTEX.y -= mouth * open * q.y; VERTEX.z += mouth * open * q.x; }
	 mat4 a = body(int(floor(INSTANCE_CUSTOM.x + .5)), CUSTOM0, CUSTOM1); if (INSTANCE_CUSTOM.z > .001) { mat4 b = body(int(floor(INSTANCE_CUSTOM.y + .5)), CUSTOM0, CUSTOM1); a += (b - a) * INSTANCE_CUSTOM.z; } VERTEX = (a * vec4(VERTEX, 1.)).xyz; NORMAL = normalize((a * vec4(NORMAL, 0.)).xyz); }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	if (!FRONT_FACING) { N0 = -N0; N = N0; } vec4 m = T(map, UV); bool hair = UV.x > .5 && UV.y < .375; if (m.a < (face > .5 && !hair ? .1 : .5)) discard; C = m.rgb; R = .82;
	vec3 g = sqrt(max(C, vec3(0.))); float hi = max(g.r, max(g.g, g.b)), lo = min(g.r, min(g.g, g.b)), sat = (hi - lo) / max(hi, .001), hue = (g.g - g.b) / max(hi - lo, .001) * 60.;
	float skin = hair ? 0. : step(g.b, g.g) * step(g.g, g.r) * smoothstep(3., 7., hue) * smoothstep(38., 31., hue) * smoothstep(.16, .24, sat) * smoothstep(.76, .66, sat) * (UV.x > .5 ? smoothstep(.26, .36, hi) : smoothstep(.42, .54, hi)); if (beast > .5) skin = 0.; if (face > .5 && !hair) skin = clamp(m.a * 2. - 1., 0., 1.) * (1. - eye); // the picture says where skin is
	float lum = dot(C, vec3(.3, .6, .1)); vec3 cloth = mix(tone.rgb * (.03 + lum * 2.3), C, UV.x > .5 && !hair ? 1. : tone.a); // dyed cloth keeps its folds
	if (tone.a < .99 && UV.x < .5 && face > .5) { // shirts and kurtas: some plain, some striped, some checked, all woven
		float kind = fract(own * 7.31), wide = mix(.012, .034, fract(own * 3.7)), fw = max(fwidth(rest.x), fwidth(rest.y)) / wide, far = smoothstep(.9, .3, fw); float a = smoothstep(.3, .3 + max(fw, .06), abs(fract((rest.x + rest.z * .35) / wide) - .5) * 2.), b = smoothstep(.3, .3 + max(fw, .06), abs(fract(rest.y / wide) - .5) * 2.); float line = kind < .4 ? 0. : kind < .62 ? a : kind < .72 ? b : (a + b) * .5; cloth *= mix(1., mix(1.12, .55, line), far * step(.4, kind)); float h = smoothstep(2.5, 1., max(fwidth(UV.x), fwidth(UV.y)) * 1500.); cloth *= 1. + h * .13 * (sin(UV.x * 5200.) * .5 + sin(UV.y * 5200.) * .5); }
	vec3 flesh = mix(C, vec3(lum) * vec3(1.27, .96, .72), .5) * mix(.66, 1.12, own); C = hair ? C * 1.5 + .004 : mix(cloth, flesh, skin); R = mix(R, .52, skin); if (hair) R = .5; if (eye > .5) { C = C * 1.35 + .004; R = .1; }
	if (fine > .5 && !hair && eye < .5 && D < 14.) { vec3 q = T(nor, UV).xyz; vec3 dp = dFdx(P), dq = dFdy(P); vec2 du = dFdx(UV), dv = dFdy(UV); vec3 t = cross(dq, N0) * du.x + cross(N0, dp) * dv.x, b = cross(dq, N0) * du.y + cross(N0, dp) * dv.y; float inv = inversesqrt(max(max(dot(t, t), dot(b, b)), 1e-12)); vec2 e = (q.xy * 2. - 1.) * smoothstep(14., 8., D); N = normalize(t * inv * e.x + b * inv * e.y + N0 * .9); R = mix(mix(.88, .5, q.z), mix(.62, .4, q.z), skin); }
	SPECULAR = hair ? .3 : .35; glow = C * skin * vec3(.07, .055, .042) * (1. - g_night * .85); BACKLIGHT = C * skin * vec3(.4, .2, .13); // light goes a little way into skin
#include "end.gdshaderinc"
}
