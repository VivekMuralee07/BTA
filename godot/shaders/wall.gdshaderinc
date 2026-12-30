uniform sampler2D plaster : source_color, filter_linear_mipmap_anisotropic;
vec3 weathered(vec3 paint, vec3 P, vec3 N0) {
	float wu = abs(N0.x) > abs(N0.z) ? P.z : P.x, wp = T(plaster, vec2(wu, P.y) / 4.3).g / .36, ws = T(plaster, vec2(wu * .31, P.y * .021)).g / .36;
	vec3 wall = paint * mix(1., wp * wp, .55) * mix(1., ws * ws * ws, .5) * mix(vec3(.6, .54, .48), vec3(1.), smoothstep(-.2, 1.5, P.y));
	float fy = (P.y - .13) / 3.2, ff = fract(fy), run = T(plaster, vec2(wu * .83 + 3.1, .37 + floor(fy) * .23)).g / .36; // soot and rain marks under every ledge
	wall *= 1. - (abs(N0.y) < .5 ? .34 * smoothstep(.55, 1., ff) * smoothstep(.75, 1.25, run) + .2 * smoothstep(.93, 1., ff) : 0.); return mix(wall, vec3(dot(wall, vec3(.33))) * vec3(.8, .86, .72), .3 * smoothstep(1.02, 1.35, run) * smoothstep(1.6, 0., P.y));
}
