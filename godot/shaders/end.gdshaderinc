#ifndef INDOORS
	wetten(P, N0, D, METALLIC, N, C, R);
#endif
	vec3 ex; float open = town_light(P, N, ex);
	ALBEDO = C; ROUGHNESS = R; NORMAL = normalize((VIEW_MATRIX * vec4(N, 0.)).xyz); EMISSION = glow + C * (1. - METALLIC) * ex; AO = open; AO_LIGHT_AFFECT = 0.;
	FOG = vec4(haze_at(normalize(P - CAMERA_POSITION_WORLD)), FOGK);
