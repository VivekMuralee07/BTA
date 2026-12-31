#[compute]
#version 460
#extension GL_EXT_ray_query : require
// Live light: what a shiny surface mirrors, and how much sky or room each spot sees. Half the picture's size, one mirror ray and two short ones for each dot.
layout(local_size_x = 8, local_size_y = 8) in;
layout(set = 0, binding = 0) uniform accelerationStructureEXT still; // what stands
layout(set = 0, binding = 1) uniform accelerationStructureEXT moving; // people and vehicles
struct Shape { uint v, i, kind, light; vec4 rect, tint; }; struct Copy { uint shape, paint; };
layout(set = 0, binding = 2, std430) readonly buffer Sh { Shape shape[]; }; layout(set = 0, binding = 3, std430) readonly buffer Co { Copy copy_[]; };
layout(set = 0, binding = 4, std430) readonly buffer Ve { uvec4 vert[]; }; layout(set = 0, binding = 5, std430) readonly buffer Ix { uint index[]; };
layout(set = 0, binding = 6) uniform sampler2D mini; layout(set = 0, binding = 7) uniform sampler2D lamp;
layout(set = 1, binding = 0) uniform sampler2D depth; layout(set = 1, binding = 1) uniform sampler2D normrough; layout(set = 1, binding = 2) uniform sampler2D colour;
layout(set = 1, binding = 3, rgba16f) uniform restrict writeonly image2D mirror; layout(set = 1, binding = 4, r8) uniform restrict writeonly image2D shade;
layout(set = 1, binding = 5, std140) uniform U { mat4 inv, cam, seen; vec4 sun, sunc, sky, set_, room; }; // set_: shades, limit of roughness, frame, inside; room: which light map, its strength, size of the picture
float hash(uvec2 p) { uint h = p.x * 1973u + p.y * 9277u + uint(set_.z) * 26699u; h = (h << 13u) ^ h; h = h * (h * h * 15731u + 789221u) + 1376312589u; return float(h & 0xffffffu) / 16777215.; }
vec3 oct(uint u) { vec2 e = unpackSnorm2x16(u); vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1.); return normalize(v); }
vec4 pic(vec4 r, vec2 uv) { return textureLod(mini, r.xy + r.zw * clamp(fract(uv), .02, .98), 0.); }
struct Hit { float t; uint copy_, prim; vec2 b; mat3 turn; bool any; };
uvec3 corner(Shape s, uint p) { return uvec3(index[s.i + p * 3u], index[s.i + p * 3u + 1u], index[s.i + p * 3u + 2u]) + s.v; }
bool holds(uint c, uint p, vec2 b) { Shape s = shape[copy_[c].shape]; if ((s.kind & 8u) == 0u) return true; uvec3 k = corner(s, p); vec2 uv = unpackHalf2x16(vert[k.x].x) * (1. - b.x - b.y) + unpackHalf2x16(vert[k.y].x) * b.x + unpackHalf2x16(vert[k.z].x) * b.y; return pic(s.rect, uv).a > .4; }
#define WALK(q, scene, flags, o, d, far) rayQueryInitializeEXT(q, scene, flags, 0xff, o, .02, d, far); for (int n = 0; n < 24 && rayQueryProceedEXT(q); n++) if (rayQueryGetIntersectionTypeEXT(q, false) == gl_RayQueryCandidateIntersectionTriangleEXT && holds(rayQueryGetIntersectionInstanceCustomIndexEXT(q, false), rayQueryGetIntersectionPrimitiveIndexEXT(q, false), rayQueryGetIntersectionBarycentricsEXT(q, false))) rayQueryConfirmIntersectionEXT(q);
#define GOT(q) (rayQueryGetIntersectionTypeEXT(q, true) == gl_RayQueryCommittedIntersectionTriangleEXT)
#define TAKE(q) h.any = true; h.t = rayQueryGetIntersectionTEXT(q, true); h.copy_ = rayQueryGetIntersectionInstanceCustomIndexEXT(q, true); h.prim = rayQueryGetIntersectionPrimitiveIndexEXT(q, true); h.b = rayQueryGetIntersectionBarycentricsEXT(q, true); h.turn = mat3(rayQueryGetIntersectionObjectToWorldEXT(q, true));
Hit shoot(vec3 o, vec3 d, float far) { Hit h; h.any = false; h.t = far; rayQueryEXT q; WALK(q, still, gl_RayFlagsNoneEXT, o, d, far) if (GOT(q)) { TAKE(q) } rayQueryEXT m; WALK(m, moving, gl_RayFlagsNoneEXT, o, d, h.t) if (GOT(m)) { TAKE(m) } return h; }
bool blocked(vec3 o, vec3 d, float far) { rayQueryEXT q; WALK(q, still, gl_RayFlagsTerminateOnFirstHitEXT, o, d, far) if (GOT(q)) return true; rayQueryEXT m; WALK(m, moving, gl_RayFlagsTerminateOnFirstHitEXT, o, d, far) return GOT(m); }
vec3 look(Hit h, vec3 o, vec3 d) {
	vec3 p = o + d * h.t; vec4 c = seen * vec4(p, 1.); vec2 uv = c.xy / c.w * vec2(.5, -.5) + .5; // already in the picture? Then take it from there
	if (c.w > .1 && all(greaterThan(uv, vec2(.01))) && all(lessThan(uv, vec2(.99)))) { float z = 1. - 2. * textureLod(depth, uv, 0.).r; vec4 v = inv * vec4(uv.x * 2. - 1., 1. - uv.y * 2., z, 1.); vec3 e = v.xyz / v.w; vec4 w = cam * vec4(e, 1.); if (distance(w.xyz, p) < .12 + .012 * c.w) return min(textureLod(colour, uv, 0.).rgb, vec3(12.)); }
	Copy k = copy_[h.copy_]; Shape s = shape[k.shape]; uvec3 q = corner(s, h.prim); vec3 b = vec3(1. - h.b.x - h.b.y, h.b); uvec4 A = vert[q.x], B = vert[q.y], C = vert[q.z];
	vec2 tu = unpackHalf2x16(A.x) * b.x + unpackHalf2x16(B.x) * b.y + unpackHalf2x16(C.x) * b.z; vec4 full = pic(s.rect, tu); vec3 tex = full.rgb; if ((s.kind & 8u) != 0u) tex = (tex + pic(s.rect, tu + vec2(.13, .07)).rgb + pic(s.rect, tu + vec2(.31, .43)).rgb + pic(s.rect, tu + vec2(.57, .21)).rgb) * .25; // leaves blur together
	vec3  own = unpackUnorm4x8(A.z).rgb * b.x + unpackUnorm4x8(B.z).rgb * b.y + unpackUnorm4x8(C.z).rgb * b.z, paint = unpackUnorm4x8(k.paint).rgb; uint kind = s.kind & 7u;
	if (kind == 2u) return tex * own * own * s.tint.rgb * s.tint.w; // furniture carries its light
	vec3 coat = paint * paint * own * own; if ((s.kind & 8u) == 0u) coat = mix(vec3(1.), coat, clamp((full.a - .25) / .75, 0., 1.)); vec3 alb = tex * s.tint.rgb * coat; if (kind == 1u) { vec2 l = unpackUnorm2x16(A.w) * b.x + unpackUnorm2x16(B.w) * b.y + unpackUnorm2x16(C.w) * b.z; return alb * s.tint.w * (s.light == uint(room.x) ? textureLod(lamp, l, 0.).rgb : vec3(.4)); }
	vec3 n = normalize(h.turn * (oct(A.y) * b.x + oct(B.y) * b.y + oct(C.y) * b.z)); if (dot(n, d) > 0.) n = -n; if (set_.w > .5) return alb * room.y; float l = max(0., dot(n, sun.xyz)); if (l > 0. && sun.w > .05 && blocked(p + n * .03, sun.xyz, 40.)) l = 0.; return alb * (sunc.rgb * l + sky.rgb * (.65 + .35 * n.y));
}
void main() {
	ivec2 at = ivec2(gl_GlobalInvocationID.xy), size = imageSize(mirror); if (any(greaterThanEqual(at, size))) return; vec2 uv = (vec2(at) + .5) / vec2(size); float z = textureLod(depth, uv, 0.).r; vec4 out_ = vec4(0.); float open = 1.;
	if (z > 0.) {
		vec4 v = inv * vec4(uv.x * 2. - 1., 1. - uv.y * 2., 1. - 2. * z, 1.); vec3 e = v.xyz / v.w; float D = -e.z; vec4 nr = textureLod(normrough, uv, 0.); vec3 n = normalize(mat3(cam) * (nr.xyz * 2. - 1.)); float r = nr.w > .5 ? 1. - nr.w : nr.w; r /= 127. / 255.;
		vec3 P = (cam * vec4(e, 1.)).xyz, V = normalize(P - cam[3].xyz), o = P + n * (.012 + D * .0015);
		if (r < set_.y && D < 70.) { vec3 f = n.y > .8 ? normalize(mix(n, vec3(0., 1., 0.), .8)) : n; vec3 d = reflect(V, f); int w4 = (at.x & 3) + (at.y & 3) * 4; float a = float(w4) * 2.39996 + .4, k = sqrt((float(w4 * 7 % 16) + .5) / 16.) * r * r * .8; // sixteen directions that repeat, so that a 4 x 4 average holds them all
			 vec3 t = normalize(cross(d, abs(d.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))); d = normalize(d + (t * cos(a) + cross(d, t) * sin(a)) * k); if (dot(d, n) < .01) d = normalize(d + n * (.02 - dot(d, n))); Hit h = shoot(o, d, 60.); if (h.any) out_ = vec4(look(h, o, d), 1.) * smoothstep(set_.y, set_.y * .6, r) * smoothstep(70., 50., D); }
		if (set_.x > 0. && D < 28.) { float s = 0.; for (int i = 0; i < 2; i++) { uvec2 k = uvec2(at & 3) + uint(i) * 17u; float a = (float(((at.x & 3) + (at.y & 3) * 4) * 7 % 16) + float(i) * .5) / 16. * 6.2832 + float(i) * 2.4, q = hash(k + 5u); vec3 t = normalize(cross(n, abs(n.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), d = normalize(n * sqrt(1. - q * .96) + (t * cos(a) + cross(n, t) * sin(a)) * sqrt(q * .96)); float far = set_.w > .5 ? 1.1 : 1.8; rayQueryEXT m; if (set_.w < .5) { rayQueryEXT w; WALK(w, still, gl_RayFlagsNoneEXT, o, d, far) if (GOT(w)) { s += 1. - rayQueryGetIntersectionTEXT(w, true) / far; continue; } } WALK(m, moving, gl_RayFlagsNoneEXT, o, d, far) if (GOT(m)) s += 1.2 * (1. - rayQueryGetIntersectionTEXT(m, true) / far); } open = 1. - s * .5 * set_.x * smoothstep(28., 20., D); }
	}
	imageStore(mirror, at, out_); imageStore(shade, at, vec4(max(open, 0.)));
}
