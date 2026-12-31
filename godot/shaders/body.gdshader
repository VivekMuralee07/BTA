shader_type spatial;
#include "street.gdshaderinc"
#include "cabin.gdshaderinc"
#define FOGK haze_k(D)
uniform sampler2D map : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D guide : filter_linear_mipmap_anisotropic; // guide: r paint, g glass, b lamps
instance uniform vec4 paint : source_color = vec4(1.); instance uniform vec4 trim : source_color = vec4(0.); instance uniform vec4 lamps = vec4(.35, 0., 0., 0.); uniform float many = 1.; varying vec3 tint; varying float brake; varying float bent; varying vec3 opos; varying vec3 oeye; varying flat vec2 aboard; // somebody at the wheel, and a number of its own
uniform int dents = 0; uniform vec4 dent_at[10]; uniform vec4 dent_by[10]; // where and how wide; which way (left, ahead) and how deep
vec3 bend(vec3 p) {
	vec3 o = vec3(0.), b0 = p * 7.; float r = .5 + .27 * sin(b0.x * 1.3 + b0.y * 2.1) * sin(b0.z * 1.7 + 1.) + .23 * sin(b0.x * 3.1 - b0.z * 2.3 + b0.y * 1.9);
	for (int i = 0; i < dents; i++) { vec4 a = dent_at[i], b = dent_by[i]; vec3 q = p - a.xyz; q.y *= .7; float k = 1. - length(q) / a.w; if (k <= 0.) continue; float m = b.z * k * k * (3. - 2. * k) * (.65 + .7 * r); o += vec3(b.x * m, (r - .45) * m * .5, b.y * m); }
	float l = length(o); return l > .5 ? o * .5 / l : o;
}
void vertex() {
	tint = COLOR.rgb * COLOR.rgb; brake = lamps.y; aboard = vec2(lamps.w, .37); opos = VERTEX; oeye = transpose(mat3(MODEL_MATRIX)) * (CAMERA_POSITION_WORLD - MODEL_MATRIX[3].xyz);
	if (many > .5) { tint *= INSTANCE_CUSTOM.rgb; brake = step(1.5, mod(INSTANCE_CUSTOM.a, 4.)); aboard = vec2(step(3.5, INSTANCE_CUSTOM.a), fract(INSTANCE_CUSTOM.r * 91. + INSTANCE_CUSTOM.b * 57. + INSTANCE_CUSTOM.g * 23.)); float roll = fract(INSTANCE_CUSTOM.a) * 6.2831853; if (CUSTOM0.z > .5) { float s = sin(roll), c = cos(roll); vec2 w = VERTEX.yz - CUSTOM0.xy; VERTEX.yz = CUSTOM0.xy + vec2(w.x * c - w.y * s, w.x * s + w.y * c); NORMAL.yz = vec2(NORMAL.y * c - NORMAL.z * s, NORMAL.y * s + NORMAL.z * c); } } else { tint *= paint.rgb; if (lamps.z > 0. && CUSTOM0.z > .5) { float roll = lamps.z * 6.2831853, s = sin(roll), c = cos(roll); vec2 w = VERTEX.yz - CUSTOM0.xy; VERTEX.yz = CUSTOM0.xy + vec2(w.x * c - w.y * s, w.x * s + w.y * c); } }
	bent = 0.; if (dents > 0 && CUSTOM0.z < .5) { vec3 p = VERTEX, o = bend(p), n = normalize(NORMAL), t = normalize(abs(n.y) < .8 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), u = cross(n, t); const float e = .03;
		vec3 m = cross(t * e + bend(p + t * e) - o, u * e + bend(p + u * e) - o); if (length(m) > 1e-7) { m = normalize(m); NORMAL = dot(m, n) < 0. ? -m : m; } bent = min(1., length(o) * 4.5); VERTEX += o; VERTEX.y = max(VERTEX.y, .06); }
}
void fragment() {
	vec3 P = (INV_VIEW_MATRIX * vec4(VERTEX, 1.)).xyz, N0 = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), N = N0, C, glow = vec3(0.); float D = -VERTEX.z, R = .9;
	vec3 gd = T(guide, UV).rgb; C = T(map, UV).rgb * mix(vec3(1.), tint, gd.r); if (trim.a > .5) { float ax = abs(opos.x); C = mix(C, T(map, UV).rgb * trim.rgb, smoothstep(.085, .1, ax) * smoothstep(.31, .295, ax) * smoothstep(.75, .9, gd.r)); } float gl = gd.g * (1. - gd.r); R = mix(mix(.78, .34, gd.r), .04, gl); METALLIC = mix(.25 * gd.r, .35, gl);
	vec3 V = normalize(P - CAMERA_POSITION_WORLD), rd = reflect(V, N0); float fr = pow(1. - clamp(-dot(V, N0), 0., 1.), 5.), sp = street_power(); vec3 inside = vec3(0.);
	float lens = gl * smoothstep(.3, .45, gd.b) * (1. - smoothstep(.62, .75, gd.b)); if (lens > .01) { vec3 rib = vec3(sin(UV.x * 420.), sin(UV.y * 260.), sin(UV.x * 150.)) * .3; C = mix(C, vec3(.34, .36, .38), lens); inside = street_at(normalize(rd + rib), 2.) * sp * .75 * lens + smoothstep(.75, 1., rib.x * rib.y * 20.) * sp * .3 * lens; }
	if (g_wet > .05 && g_rich > .5 && D < 14.) { vec2 dp = (abs(N0.y) > .6 ? opos.xz : vec2(opos.z + opos.x, opos.y)) * 42.; vec2 ci = floor(dp), cf = fract(dp) - .5; float ch = hash(ci + 3.), cr = .16 + .22 * fract(ch * 17.); vec2 cc = cf - (vec2(fract(ch * 7.), fract(ch * 13.)) - .5) * .5; float inn = smoothstep(cr, cr * .6, length(cc)) * step(.45, ch) * smoothstep(.05, .5, g_wet) * smoothstep(14., 7., D); vec3 tx = abs(N0.y) > .6 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), N0)); N = normalize(N + (tx * cc.x + cross(N0, tx) * cc.y) / cr * .75 * inn); rd = normalize(mix(rd, reflect(V, N), inn)); } // standing drops
	if (gl > .5 && gd.b < .2 && cabw > 0. && D < 8. + 52. * g_rich) { C = mix(C, vec3(0.), gl); inside = cabin(opos, normalize(opos - oeye), V, aboard.x, aboard.y) * vec3(.62, .7, .68) * sp * gl; METALLIC = 0.; } // tinted glass
	if (bent > .02) { vec3 f = normalize(cross(dFdy(P), dFdx(P))); if (dot(f, N0) < 0.) f = -f; N = normalize(mix(N, f, min(.18, bent * .3))); vec2 cr = UV * 90.; float n = noise(cr) * .6 + noise(cr * 3.1) * .4, scrape = smoothstep(.62 - bent * .3, .8 - bent * .3, n) * bent; C = mix(C, vec3(.09, .09, .095), scrape * .8); R = mix(R, .6, bent * .7 + scrape * .3); if (gl > .4) { float w = smoothstep(.75, 1., 1. - abs(noise(UV * 160.) - .5) * 4.); C = mix(C, vec3(.55, .6, .62), w * bent); R = mix(R, .5, bent); } }
	CLEARCOAT = gd.r * .9 * (1. - bent * .8); CLEARCOAT_ROUGHNESS = .06; glow = C * (gd.b > .8 ? brake * 3.2 + g_night * .9 : gd.b > .3 && gd.b < .7 && fwidth(gd.b) < .08 ? mix(lamps.x, g_night * 5.5, step(.5, aboard.x)) * (.16 + 1.7 * exp(-55. * dot(vec2(abs(opos.x) - .58, opos.y - .7), vec2(abs(opos.x) - .58, opos.y - .7)))) : 0.);
	glow += inside * (1. - bent * .7) * (1. - fr); float low = smoothstep(.62, .3, rd.y); glow += street_at(rd, 1. + R * 5.) * sp * low * (gl * (.05 + .8 * fr) + gd.r * (.06 + .8 * fr)) * (1. - bent * .6);
#include "end.gdshaderinc"
}
