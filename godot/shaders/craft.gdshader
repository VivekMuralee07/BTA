shader_type spatial;
#include "street.gdshaderinc"
#include "car.gdshaderinc"
#define FOGK haze_k(D)
// The vehicles of the future (Craft.cs). The last colour channel says what a part is: 0 paint, 1 glass, 2 dark trim, 3 and 4 light in front and behind, 5 a line of its own colour, 6 metal, 7 rubber, 8 the lights of the police, 9 a colour of its own
uniform float see = 0.; instance uniform vec4 paint : source_color = vec4(1.); instance uniform vec4 trim : source_color = vec4(0.); instance uniform vec4 lamps = vec4(.35, 0., 0., 0.); uniform float many = 1.; varying vec3 tint; varying float brake; varying float bent; varying vec3 opos; varying vec3 oeye; varying flat vec2 aboard; // somebody at the wheel, and a number of its own
varying float kind;
void vertex() {
	kind = COLOR.a; tint = COLOR.rgb * COLOR.rgb; bool coat = COLOR.a * 16. < 1.; brake = lamps.y; aboard = vec2(lamps.w, .37); opos = VERTEX; oeye = transpose(mat3(MODEL_MATRIX)) * (CAMERA_POSITION_WORLD - MODEL_MATRIX[3].xyz);
	if (many > .5) { if (coat) tint *= INSTANCE_CUSTOM.rgb; brake = step(1.5, mod(INSTANCE_CUSTOM.a, 4.)); aboard = vec2(step(3.5, INSTANCE_CUSTOM.a), fract(INSTANCE_CUSTOM.r * 91. + INSTANCE_CUSTOM.b * 57. + INSTANCE_CUSTOM.g * 23.)); float roll = fract(INSTANCE_CUSTOM.a) * 6.2831853; if (CUSTOM0.z > .5) { float s = sin(roll), c = cos(roll); vec2 w = VERTEX.yz - CUSTOM0.xy; VERTEX.yz = CUSTOM0.xy + vec2(w.x * c - w.y * s, w.x * s + w.y * c); NORMAL.yz = vec2(NORMAL.y * c - NORMAL.z * s, NORMAL.y * s + NORMAL.z * c); } } else { if (coat) tint *= paint.rgb; if (lamps.z > 0. && CUSTOM0.z > .5) { float roll = lamps.z * 6.2831853, s = sin(roll), c = cos(roll); vec2 w = VERTEX.yz - CUSTOM0.xy; VERTEX.yz = CUSTOM0.xy + vec2(w.x * c - w.y * s, w.x * s + w.y * c); } }
	bent = 0.; if (dents > 0 && CUSTOM0.z < .5) { vec3 p = VERTEX, o = bend(p), n = normalize(NORMAL), t = normalize(abs(n.y) < .8 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), u = cross(n, t); const float e = .03;
		vec3 m = cross(t * e + bend(p + t * e) - o, u * e + bend(p + u * e) - o); if (length(m) > 1e-7) { m = normalize(m); NORMAL = dot(m, n) < 0. ? -m : m; } bent = min(1., length(o) * 4.5); VERTEX += o; VERTEX.y = max(VERTEX.y, .06); }
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C = tint, glow = vec3(0.); float D = -VERTEX.z, R = .4; int k = int(kind * 16.); float coat = k == 0 || k == 9 ? 1. : 0., gl = k == 1 ? 1. : 0.;
	if (!IN_SHADOW_PASS && see > .5 && k == 1 && D < 28.) discard; // the glass is a layer of its own, with the cabin behind it
	if (coat > .5) { if (trim.a > .5 && k == 0) { float ax = abs(opos.x); C = mix(C, trim.rgb, smoothstep(.085, .1, ax) * smoothstep(.31, .295, ax) * smoothstep(.3, .6, N0.y)); } R = .3; METALLIC = .22; CLEARCOAT = .9 * (1. - bent * .8); CLEARCOAT_ROUGHNESS = .05; }
	else if (k == 1) { R = .04; METALLIC = .35; } else if (k == 2) { R = .5; METALLIC = .15; } else if (k == 6) { R = .34; METALLIC = .75; } else if (k == 7) R = .92;
	vec3 V = normalize(P - CAMERA_POSITION_WORLD), rd = reflect(V, N0); float fr = pow(1. - clamp(-dot(V, N0), 0., 1.), 5.), sp = street_power(), on = mix(.35, 1., aboard.x);
	if (bent > .02) { vec3 f = normalize(cross(dFdy(P), dFdx(P))); if (dot(f, N0) < 0.) f = -f; N = normalize(mix(N, f, min(.18, bent * .3))); float n = noise(opos.zy * 60.) * .6 + noise(opos.zx * 190.) * .4, scrape = smoothstep(.62 - bent * .3, .8 - bent * .3, n) * bent * coat; C = mix(C, vec3(.09, .09, .095), scrape * .8); R = mix(R, .6, bent * .7 + scrape * .3); }
	if (k == 3) { glow = vec3(.82, .95, 1.) * shine() * 2.2 * on; C *= .3; } else if (k == 4) { glow = vec3(1., .04, .03) * shine() * (.9 + brake * 2.6) * on; C = vec3(.2, .01, .01); } else if (k == 5) { glow = neon(aboard.y * 5.) * shine() * 1.5 * on; C = vec3(.05); }
	else if (k == 8) { vec3 c = opos.x > 0. ? vec3(1., .04, .03) : vec3(.05, .2, 1.); float q = fract(g_clock * 1.6 + step(0., opos.x) * .5), fl = step(q, .5) * step(.35, fract(q * 6.)); C = c * .25; glow = c * (.15 + fl * 5. * aboard.x) * shine(); }
	if (k < 3 || k == 9) { float low = smoothstep(.62, .3, rd.y); glow += street_at(rd, 1. + R * 5.) * sp * low * (gl * (.05 + .8 * fr) + coat * (.06 + .8 * fr)) * (1. - bent * .6); }
#include "end.gdshaderinc"
}
