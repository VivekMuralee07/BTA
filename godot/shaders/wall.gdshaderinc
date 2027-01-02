uniform sampler2D plaster : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D walls : filter_linear_mipmap_anisotropic; uniform sampler2D walls_n : hint_normal, filter_linear_mipmap_anisotropic; // walls: r painted plaster, g plaster laid bare, b how rough
// Paint on plaster that has stood in sun and rain for years. Some streets are freshly painted, others are not
vec3 weathered(vec3 paint, vec3 P, vec3 N0, float D, out vec3 N, out float R) {
	float wu = abs(N0.x) > abs(N0.z) ? P.z : P.x, up = abs(N0.y); vec2 q = up > .7 ? P.xz : vec2(wu, P.y);
	if (g_future > .5) { // smooth panels with thin joints, in white, pearl, graphite and a breath of the old colour
		float id = hash(floor(paint.rg * 61.) + floor(paint.b * 47.)), lum = dot(paint, vec3(.3, .6, .1)); vec3 base = id < .6 ? vec3(.84, .88, .92) : id < .76 ? vec3(.42, .5, .58) : id < .88 ? vec3(.1, .125, .16) : vec3(.8, .7, .58); base = mix(base, paint, .14) * (.9 + .2 * lum);
		vec2 s = vec2(1.6, 1.0667), f = abs(fract((q - vec2(0., .13)) / s) - .5) * s, fw = fwidth(q) + .002; float gap = max(smoothstep(s.x * .5 - .012 - fw.x, s.x * .5 - .004, f.x) * min(1., .02 / fw.x), smoothstep(s.y * .5 - .012 - fw.y, s.y * .5 - .004, f.y) * min(1., .02 / fw.y)), tone = hash(floor((q - vec2(0., .13)) / s) + id * 9.);
		N = N0; R = mix(.34, .46, tone); vec3 o = base * (.92 + .13 * tone) * (1. - .6 * gap);
		// The panels have hung there for years: dust on them, rain marks below every joint, a darker foot, and a grain when one stands close
		float broad = 1., streak = 1.; if (D < 160.) { broad = T(plaster, q / 6.1).g / .36; if (up < .5) streak = T(plaster, vec2(wu * .47, P.y * .03)).g / .36; } float below = fract((P.y - .13) / 3.2), foot = smoothstep(1.3, -.1, P.y + .5 * (broad - 1.)); o *= mix(1., broad, .3) * (1. - (up < .5 ? .3 * smoothstep(.45, 1., below) * smoothstep(.85, 1.3, streak) : 0.) * smoothstep(160., 120., D)); o = mix(o, o * vec3(.56, .5, .43), .75 * foot); R = clamp(R + .22 * (broad - 1.) + .3 * foot, .3, .9);
		if (D < 12. + 22. * g_rich) { float in_ = smoothstep(12. + 22. * g_rich, 5. + 9. * g_rich, D); vec3 w = T(walls, q / 2.3).rgb; o *= mix(1., w.r * 2., .34 * in_); R = clamp(R + (w.b - .5) * .45 * in_, .25, .95); N = relief(N0, T(walls_n, q / 2.3).xyz, .38 * in_); }
		return o; }
	float wp = T(plaster, q / 4.3).g / .36, ws = T(plaster, vec2(wu * .31, P.y * .021)).g / .36, old = smoothstep(.3, .75, noise(P.xz * .035 + 3.7)); bool close = D < 40. + 60. * g_rich; vec3 near = vec3(.5); float bare = .5; if (close) { near = mix(T(walls, q / 2.3).rgb, near, smoothstep(.75, 1., D / (40. + 60. * g_rich))); bare = T(walls, q / 3.1 + .37).g; } // far off, only the broad stains
	vec3 wall = paint * mix(1., wp * wp, .4) * mix(1., ws * ws * ws, .4) * mix(1., near.r * 2., .85) * mix(vec3(.6, .54, .48), vec3(1.), smoothstep(-.2, 1.5, P.y));
	float fy = (P.y - .13) / 3.2, ff = fract(fy), run = T(plaster, vec2(wu * .83 + 3.1, .37 + floor(fy) * .23)).g / .36; // soot and rain marks under every ledge
	wall *= 1. - (up < .5 ? .34 * smoothstep(.55, 1., ff) * smoothstep(.75, 1.25, run) + .2 * smoothstep(.93, 1., ff) : 0.); wall = mix(wall, vec3(dot(wall, vec3(.33))) * vec3(.8, .86, .72), .3 * smoothstep(1.02, 1.35, run) * smoothstep(1.6, 0., P.y));
	float worn = noise(q * vec2(.9, .55) + 11.) * .6 + noise(q * 3.7) * .25 + bare * .3, k = up < .5 ? smoothstep(.0, .035, worn - mix(.93, .74, old) + .16 * smoothstep(1.4, 0., P.y) - .13 * smoothstep(1.6, 3.2, P.y)) : 0.; // where the paint has come away
	wall = mix(wall, vec3(.36, .33, .285) * bare * 2., k * .85); R = clamp(mix(.62 + near.b * .5, .95, k), .5, 1.); N = N0; if (D < 60.) N = relief(N0, T(walls_n, q / 2.3).xyz, .9 * smoothstep(60., 20., D) * (1. + k)); return wall;
}
