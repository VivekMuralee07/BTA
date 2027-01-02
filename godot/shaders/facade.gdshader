shader_type spatial;
#include "street.gdshaderinc"
#include "wall.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic; uniform sampler2D orm : filter_linear_mipmap_anisotropic;
void vertex() { COLOR.rgb *= COLOR.rgb; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	float lit = COLOR.a; vec3 wn; float wr; vec3 wall = weathered(COLOR.rgb, P, N0, D, wn, wr), fm = T(orm, UV).rgb; C = T(map, UV).rgb;
	float glass = smoothstep(.3, .14, fm.g) * smoothstep(.2, .4, fm.r) * (1. - smoothstep(.62, .8, fm.r)); vec2 cl = floor(UV * vec2(4., 5.)); float fid = (4. - cl.y) * 4. + cl.x;
	if (glass > .01 && D < 90.) { // the room behind the glass shifts as you pass
		vec3 wv = normalize(P - CAMERA_POSITION_WORLD); float sx = abs(N0.x) > abs(N0.z) ? -wv.z * sign(N0.x) : wv.x * sign(N0.z), face = max(.25, -dot(wv, N0)); vec2 q = UV + clamp(vec2(sx, wv.y) / face, -1.3, 1.3) * .42 / 3.2 * vec2(.25, .2); vec3 qm = T(orm, q).rgb;
		float in_ = (floor(q * vec2(4., 5.)) == cl ? 1. : 0.) * smoothstep(.3, .14, qm.g) * step(qm.r, .7); C = mix(C, T(map, q).rgb * .92, glass * in_ * .8); }
	float shade = 0., curtain = 0.; vec2 cell = UV * vec2(4., 5.); if (glass > .01 && D < 42.) { float near_ = smoothstep(42., 26., D); vec3 rt = normalize(cross(vec3(0., 1., 0.), N0)); float toward = dot(g_sun, N0); vec2 lean = toward > .02 ? clamp(vec2(dot(g_sun, rt), g_sun.y) / toward, -2.5, 2.5) : vec2(0.); vec2 s = UV + lean * .16 / 3.2 * vec2(.25, .2); vec3 sm = T(orm, s).rgb; float open_ = smoothstep(.3, .14, sm.g) * step(sm.r, .72) * (floor(s * vec2(4., 5.)) == cl ? 1. : 0.); shade = step(.02, toward) * (1. - open_) * near_;
		vec3 soft_ = textureLod(orm, vec2(UV.x, -UV.y), 4.5).rgb; shade = max(shade, near_ * .7 * smoothstep(.28, .6, soft_.g)); }
	float shop = fid == 8. || fid == 14. || fid == 16. || fid == 17. ? glass : fid == 10. ? 1. - smoothstep(.3, .7, fm.r) : 0.; vec3 room = C * (shop * 1.9 + glass * (1. - shop) * 1.5) * lit;
	if (shop < .1) room = mix(room, vec3(dot(room, vec3(.4))) + .03 * glass * lit, .4) * mix(vec3(1.25, .85, .5), vec3(.85, .97, 1.1), step(.72, fract(lit * 37.)));
	if (shop < .1 && glass > .01 && D < 55.) { float h = hash(floor(vec2(P.x + P.z, P.x - P.z) / 3.2) + floor(P.y / 3.2) * 7. + lit * 53.), h2 = fract(h * 31.7); vec2 f = fract(cell); float from = h2 < .5 ? f.x : 1. - f.x, far = .22 + .3 * fract(h * 57.); curtain = smoothstep(55., 40., D) * step(.45, h) * smoothstep(far + .012, far, from) * glass; vec3 dye = h2 < .2 ? vec3(.5, .16, .12) : h2 < .4 ? vec3(.62, .5, .3) : h2 < .6 ? vec3(.2, .3, .36) : h2 < .8 ? vec3(.66, .63, .56) : vec3(.3, .36, .2); float fold = .72 + .28 * sin(f.x * 95. + 2. * sin(f.x * 23.)); C = mix(C, dye * fold, curtain * .85); room = mix(room, dye * fold * lit * vec3(1., .75, .5), curtain * .8); }
	C *= 1. - .6 * shade * glass;
	C *= mix(vec3(1.), wall, mix(fm.r, fm.r * .4, glass)); C *= mix(vec3(1.), vec3(.42, .47, .5), glass * step(shop, .1)); glow = room * (.12 * step(.5, shop) + g_night * 1.05);
	float pw = fm.r * (1. - glass); R = max(.04, mix(fm.g, wr, pw * step(.5, fm.g))); METALLIC = fm.b; if (g_future > .5) { glow += strips(P, N0, D, COLOR.rgb) * (1. - glass * step(shop, .1)); C = mix(C, C * vec3(.55, .85, 1.1) + vec3(.004, .012, .018), glass * step(shop, .1)); METALLIC = max(METALLIC, .12 * pw); R = mix(R, .3, pw * step(.5, fm.g) * .5); }
	if (N0.y > .9) { float m_ = METALLIC; rooftop(P, N0, COLOR.rgb, C, R, m_, glow); METALLIC = m_; } 
	if (g_future > .5 && shop > .05) { // shop fronts of tomorrow: clear glass from edge to edge in a thin frame of light, and a tidy bright room behind
		vec2 f = fract(cell), e = min(f, 1. - f); float in_ = smoothstep(.05, .06, e.x) * smoothstep(.04, .05, e.y), line = smoothstep(.022, .03, min(e.x, e.y * .9)) * (1. - smoothstep(.038, .046, min(e.x, e.y * .9))), g = dot(room, vec3(.3, .6, .1)); vec3 tone = neon(fid * .23 + lit * 3.7);
		vec3 tidy = mix(vec3(g), room, .55) * vec3(.9, 1.02, 1.1); float shelf = smoothstep(.46, .5, abs(fract(f.y * 3.) - .5)) * step(.18, f.y) * step(f.y, .85); C = mix(C, C * .45 + vec3(.02, .028, .034), .8 * shop); R = mix(R, .05, shop); glow = mix(glow, tidy * (.3 + .8 * g_night) + vec3(.16, .19, .21) * shelf * shine() * in_, shop) + tone * line * shop * shine() * 1.2; }
	N = normalize(relief(N0, T(nor, UV).xyz, 1.) + (wn - N0) * pw);
#include "end.gdshaderinc"
}
