// What the paint, the glass and the lining of a vehicle share: where its windows are, the street mirrored in it, and how blows bend it
uniform vec4 cab = vec4(.92, 1.5, 1.05, -1.6); // windows: sill, top, front, back
uniform sampler2D street : source_color, filter_linear_mipmap, repeat_enable; uniform sampler2D guide : filter_linear_mipmap_anisotropic; // guide: r paint, g glass, b lamps
bool window(vec3 g, vec3 o) { return g.g * (1. - g.r) > .5 && g.b < .2 && o.y > cab.x && o.y < cab.y && o.z < cab.z && o.z > cab.w; }
vec3 street_at(vec3 d, float blur) { vec2 u = vec2(atan(d.x, d.z) / 6.2831853 + .5, acos(clamp(d.y, -1., 1.)) / 3.1415927); return textureLod(street, u, blur).rgb; } // a real picture of 100 Feet Road, all the way round
float street_power() { return dot(g_haze, vec3(.33)) * 2.1; }
uniform int dents = 0; uniform vec4 dent_at[10]; uniform vec4 dent_by[10]; // where and how wide; which way (left, ahead) and how deep
vec3 bend(vec3 p) {
	vec3 o = vec3(0.), b0 = p * 7.; float r = .5 + .27 * sin(b0.x * 1.3 + b0.y * 2.1) * sin(b0.z * 1.7 + 1.) + .23 * sin(b0.x * 3.1 - b0.z * 2.3 + b0.y * 1.9);
	for (int i = 0; i < dents; i++) { vec4 a = dent_at[i], b = dent_by[i]; vec3 q = p - a.xyz; q.y *= .7; float k = 1. - length(q) / a.w; if (k <= 0.) continue; float m = b.z * k * k * (3. - 2. * k) * (.65 + .7 * r); o += vec3(b.x * m, (r - .45) * m * .5, b.y * m); }
	float l = length(o); return l > .5 ? o * .5 / l : o;
}
