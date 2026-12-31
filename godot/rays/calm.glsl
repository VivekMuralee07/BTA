#[compute]
#version 460
// Smooths the grain away without crossing an edge
layout(local_size_x = 8, local_size_y = 8) in;
layout(set = 0, binding = 0) uniform sampler2D depth; layout(set = 0, binding = 1) uniform sampler2D normrough; layout(set = 0, binding = 2) uniform sampler2D mirror; layout(set = 0, binding = 3) uniform sampler2D shade;
layout(set = 0, binding = 4, rgba16f) uniform restrict writeonly image2D omirror; layout(set = 0, binding = 5, r8) uniform restrict writeonly image2D oshade;
layout(push_constant, std430) uniform P { float near, shades, limit, pad; };
float like(vec2 uv, float z, float k) { return exp2(-min(k * abs(textureLod(depth, uv, 0.).r - z) / z, 30.)); } // z: closeness, nought for the sky
void main() {
	ivec2 at = ivec2(gl_GlobalInvocationID.xy), size = imageSize(omirror); if (any(greaterThanEqual(at, size))) return; vec2 px = 1. / vec2(size), uv = (vec2(at) + .5) * px; float z = textureLod(depth, uv, 0.).r; if (z < 1e-6) { imageStore(omirror, at, vec4(0.)); imageStore(oshade, at, vec4(1.)); return; } vec4 nr = textureLod(normrough, uv, 0.); float r = (nr.w > .5 ? 1. - nr.w : nr.w) * 2.;
	vec4 m = texelFetch(mirror, at, 0); float s = 1.;
	if (r < limit && r > .02) { vec4 t = m * .01; float w = .01; vec2 step_ = px * vec2(1., r > .3 ? 1.75 : 1.) * (r < .07 ? .6 : 1.); for (int i = 0; i < 16; i++) { vec2 q = uv + (vec2(i & 3, i >> 2) - 1.5) * step_; vec4 k = textureLod(mirror, q, 0.); float g = like(q, z, 20.) * step(.6, dot(textureLod(normrough, q, 0.).xyz * 2. - 1., nr.xyz * 2. - 1.)); t += min(k, vec4(vec3(3.), 1.)) * g; w += g; } m = t / w; }
	if (shades > 0.) { float t = 0., w = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 q = uv + vec2(x, y) * px; float g = like(q, z, 43.) + 1e-4; t += textureLod(shade, q, 0.).r * g; w += g; } s = t / w; }
	imageStore(omirror, at, m); imageStore(oshade, at, vec4(s));
}
