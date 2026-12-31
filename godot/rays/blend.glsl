#[compute]
#version 460
// Lays the mirrored light over the picture
layout(local_size_x = 8, local_size_y = 8) in;
layout(set = 0, binding = 0) uniform sampler2D depth; layout(set = 0, binding = 1) uniform sampler2D normrough; layout(set = 0, binding = 2) uniform sampler2D mirror; layout(set = 0, binding = 3) uniform sampler2D shade; layout(set = 0, binding = 4, rgba16f) uniform restrict image2D colour;
layout(push_constant, std430) uniform P { float near, shades, limit, bias, fx, fy, pad, pad2; };
void main() {
	ivec2 at = ivec2(gl_GlobalInvocationID.xy), size = imageSize(colour); if (any(greaterThanEqual(at, size))) return; float d = texelFetch(depth, at, 0).r; if (d < 1e-6) return; vec4 nr = texelFetch(normrough, at, 0); float r = (nr.w > .5 ? 1. - nr.w : nr.w) * 2., z = near / d; if (pad < .5 && r >= limit && (shades <= 0. || z > 28.)) return;
	vec2 half_ = vec2(textureSize(mirror, 0)), uv = (vec2(at) + .5) / vec2(size), f = uv * half_ - .5, b = floor(f); f -= b; vec4 m = vec4(0.); float s = 0., w = 0.;
	for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1), q = (b + o + .5) / half_; float g = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y) * exp2(-min(abs(textureLod(depth, q, 0.).r - d) * 36. / d, 30.)); m += textureLod(mirror, q, 0.) * g; s += textureLod(shade, q, 0.).r * g; w += g; } if (w > 1e-3) { m /= w; s /= w; } else { m = vec4(0.); s = 1.; } // nothing near it on the smaller picture
	vec3 n = normalize(nr.xyz * 2. - 1.), v = normalize(vec3((uv.x * 2. - 1.) * fx, (1. - uv.y * 2.) * fy, -1.)); float c = clamp(-dot(n, v), 0., 1.), F = (.05 + bias + .6 * pow(1. - c, 4.)) * (1. - r * .8); vec4 col = imageLoad(colour, at); if (shades > 0.) col.rgb *= s; if (m.a > .001) col.rgb = mix(col.rgb, m.rgb / m.a, clamp(F, 0., 1.) * m.a); if (pad > .5) col.rgb = pad > 1.5 ? vec3(s) : m.rgb; imageStore(colour, at, col);
}
