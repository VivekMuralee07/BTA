shader_type spatial;
#include "street.gdshaderinc"
#define INDOORS // everything here is under a roof
#define FOGK haze_k(D)
// Stations and trains. What a surface is made of comes with its colour: 1 paint, .9 brushed steel, .8 polished stone, .7 yellow tactile tiles, .6 a light, .5 moving stairs, .4 rubber, .3 plastic, .2 carriage floor
uniform float inner = .3; // how much light the lamps in the ceiling give
global uniform float g_room;
varying vec3 at; varying vec3 up_;
void vertex() { COLOR.rgb *= COLOR.rgb; at = VERTEX; up_ = NORMAL; }
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C = COLOR.rgb, glow = vec3(0.); float D = -VERTEX.z, R = .55, k = COLOR.a, near = (1. - smoothstep(12., 40., D)), lamp = inner * (.72 + .28 * up_.y);
	vec2 f = abs(up_.y) > .7 ? at.xz : vec2(abs(up_.x) > .7 ? at.z : at.x, at.y);
	if (k > .95) { R = .5; C *= .96 + .06 * noise(f * 3.); if (up_.y < -.9) { vec2 j = abs(fract(f / vec2(.6, 1.2)) - .5) * vec2(.6, 1.2); C *= 1. - .45 * near * max(smoothstep(.29, .296, j.x), smoothstep(.59, .596, j.y)); } } // ceilings are panels
	else if (k > .85) { METALLIC = .75; R = .34 + .1 * noise(f * vec2(3., 160.)) * near; C *= .94 + .08 * noise(f * vec2(1.5, 70.)); }
	else if (k > .75) { vec2 j = abs(fract(f / .9) - .5); float line = smoothstep(.491, .497, max(j.x, j.y)) * near; vec2 id = floor(f / .9); C *= .9 + .12 * hash(id) + (noise(f * 90.) - .5) * .5 * near + (noise(f * 31.) - .5) * .2; C = mix(C, C * .55, line); R = .16 + .25 * noise(f * 2.3) + line * .4; }
	else if (k > .65) { vec2 b = fract(f / .1) - .5; float h = (1. - smoothstep(.2, .34, length(b))) * near; C *= .85 + .3 * h; R = .7; }
	else if (k > .55) { glow = C * (1.25 + .9 * g_night); C *= .6; }
	else if (k > .45) { float s = fract(f.y / .4 + g_clock * 1.4), r = abs(fract(f.x / .04) - .5); C *= (.55 + .7 * step(.06, s)) * (.75 + .5 * r * near); C = mix(C, vec3(.75, .55, .05), 1. - smoothstep(.02, .05, s)); METALLIC = .6; R = .45; }
	else if (k > .35) { R = .85; }
	else if (k > .25) { R = .38; C *= .97 + .05 * noise(f * 40.); }
	else { C *= .85 + .45 * noise(f * 60.) * near + .1 * noise(f * 7.); R = .42; }
	if (k < .55 || k > .65) glow = C * lamp * g_room * mix(vec3(1.), vec3(1.06, 1., .9), .6) * (1. - METALLIC * .35);
#include "end.gdshaderinc"
}
