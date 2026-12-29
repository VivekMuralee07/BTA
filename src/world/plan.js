// The country round the city: where the hills, the coast and the roads are.
// Indiranagar itself is real; everything here is invented (Bengaluru has no
// sea). Pure numbers, no drawing, so it can be checked on its own.
// Metres; x east, z south, y up. The city is level at y = 0.
export const SEA = -2, CELL = 10, X0 = -1300, Z0 = -3200, NX = 321, NZ = 531; // height grid
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }
const fbm = (x, z, n) => { let s = 0, k = 0.5; for (let i = 0; i < n; i++) { s += k * noise(x, z); [x, z] = [x * 1.62 + z * 1.22 + 17.1, z * 1.62 - x * 1.22 + 9.7]; k *= 0.5; } return s; };
const ridge = (x, z, n) => { let s = 0, k = 0.5; for (let i = 0; i < n; i++) { s += k * (1 - Math.abs(noise(x, z) * 2 - 1) ** 1.5); [x, z] = [x * 1.62 + z * 1.22 + 5.3, z * 1.62 - x * 1.22 + 31.7]; k *= 0.42; } return s; };
export const shore = (x) => 1420 + 38 * Math.sin(x / 260) + 22 * Math.sin(x / 97 + 1) - 30 * Math.exp(-(((x - 146) / 150) ** 2)); // z of the waterline

// Roads: [from, to, class, lanes left, lanes right, half width, points]. S and N are
// the two ends of 100 Feet Road and Old Madras Road on the real map.
const COAST = [[60, 1262], [260, 1262], [520, 1250], [760, 1215], [960, 1110], [1070, 940], [1090, 700], [1060, 420], [1075, 120], [1110, -200], [1090, -540], [1040, -860], [1060, -1160], [1100, -1420]];
const CLIMB = [[1100, -1420], [1070, -1600], [960, -1690], [790, -1712], [680, -1735], [636, -1785], [690, -1826], [840, -1832], [970, -1842], [1046, -1880], [1040, -1938], [950, -1958], [800, -1955], [690, -1972], [648, -2022], [700, -2070], [850, -2075], [950, -2100], [975, -2165], [900, -2215], [840, -2222]];
const DESCENT = [[840, -2222], [740, -2210], [570, -2240], [410, -2190], [300, -2080], [320, -1975], [430, -1945], [540, -1925], [560, -1865], [480, -1822], [370, -1815], [310, -1755], [370, -1690], [470, -1660], [516, -1590], [508, -1490], [482, -1400]];
export const ROADS = [
  ['183', 'S0', 3, [-150, 170], [], 3.6, [[26.62, 457.37], [27.5, 480], [27, 505], [24.5, 535]]], ['S0', '181', 3, [-150, 170], [], 3.6, [[24.5, 535], [18.5, 512], [18.83, 487.24]]],
  ['S0', 'J1', 3, [180, 500], [-180, -500], 7.6, [[24.5, 535], [28, 580], [36, 640], [44, 700]]], ['J1', 'J2', 3, [180, 500], [-180, -500], 7.6, [[44, 700], [54, 790], [40, 900], [22, 1010], [30, 1130], [60, 1262]]],
  ['J2', 'W1', 2, [190], [-190], 4.4, [[60, 1262], [-140, 1266], [-360, 1262], [-600, 1235], [-790, 1190]]], ['W1', 'W2', 2, [190], [-190], 4.4, [[-790, 1190], [-880, 1080], [-880, 880], [-800, 700], [-640, 640], [-420, 700], [-180, 712], [44, 700]], 'J1'],
  ['J2', 'E1', 2, [190], [-190], 4.4, COAST], ['E1', 'H1', 2, [190], [-190], 4.2, CLIMB], ['H1', 'N0', 2, [190], [-190], 4.2, DESCENT],
  ['41', 'N0', 3, [-150, 170], [], 3.6, [[485.19, -1348.65], [480, -1375], [482, -1400]]], ['N0', '38', 3, [-150, 170], [], 3.6, [[482, -1400], [489, -1380], [490.82, -1356.23]]],
].map(([a, b, cls, f, r, half, pts, end]) => ({ a, b: end || b, cls, f, r, half, pts }));
// Level places: [name, x0, z0, x1, z1, surface]
export const PADS = [['mall', 64, 566, 186, 690, 'paving'], ['shack', 120, 1290, 172, 1330, 'boards'], ['view', 838, -2262, 900, -2234, 'paving'], ['lay', 200, 1270, 262, 1286, 'asphalt']];
export const PATHS = [[2, 1.9, [[-560, 1254], [-360, 1278], [-140, 1282], [60, 1280], [196, 1279]], 'S'], [2, 1.9, [[270, 1279], [520, 1267], [700, 1246]], 'S'], [2, 1.5, [[60, 572], [60, 684]], 'M']];

function curve(p, gap) { // a smooth line through the points, cut into equal steps
  const out = [], q = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = 24; for (let k = 0; k < n; k++) out.push([0, 1].map((e) => q(a[e], b[e], c[e], d[e], k / n))); } out.push(p.at(-1));
  let L = 0; const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(L += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])); const n = Math.max(2, Math.round(L / gap)), line = []; let j = 1;
  for (let k = 0; k <= n; k++) { const s = L * k / n; while (j < cum.length - 1 && cum[j] < s) j++; const t = (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1); line.push([out[j - 1][0] + (out[j][0] - out[j - 1][0]) * t, out[j - 1][1] + (out[j][1] - out[j - 1][1]) * t]); } return line;
}

export function planLand(data) {
  const ring = []; for (let i = 0; i < data.bounds.length; i += 2) ring.push([data.bounds[i] / 100, data.bounds[i + 1] / 100]);
  const town = (x, z) => { // metres outside the edge of the real map; negative inside
    let c = false, m = 1e9; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); m = Math.min(m, (x - ax - ex * t) ** 2 + (z - az - ez * t) ** 2); if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c ? -Math.sqrt(m) : Math.sqrt(m);
  };
  const wild = (x, z, d) => { // height before roads are cut in
    const s = z - shore(x), away = ease(60, 240, d) * ease(-140, -420, s), n = fbm(x / 420, z / 420, 3) - 0.44, m = fbm(x / 420 + 40, z / 420 + 9, 3) - 0.44, u = x + n * 620, v = z + m * 620; // ragged outlines
    let h = 0.1 + away * (fbm(x / 170, z / 170, 3) * 3 - 0.6 + Math.max(0, fbm(x / 330 + 3, z / 330, 4) - 0.36) * 62 * ease(130, 460, Math.hypot(x - 125, z - 628)));
    const north = ease(-1560, -2180, v) * ease(-420, 160, u), west = ease(-800, -1230, u), east = ease(1290, 1720, u), top = ease(-2300, -2850, v), range = 1 - (1 - north) * (1 - west * 0.9) * (1 - east * 0.8) * (1 - top);
    h += range * ease(-60, -420, s) * (0.62 + 0.38 * ease(-1700, -2350, v)) * (18 + 205 * (0.35 + 0.75 * ridge(x / 430 + 7, z / 430, 5)) * (0.45 + 0.8 * fbm(x / 700 + 5, z / 700 + 2, 2)));
    const cap = 110 - Math.max(0, z + 2230) * 0.16; if (h > cap && z > -2250) h += (cap - h) * 0.92 * ease(590, 720, x) * (1 - ease(1050, 1190, x)) * ease(-2250, -2222, z); // an open view from the tea stall to the city
    if (s > -112) h += (s < 0 ? SEA + 2.1 * (s / -112) ** 1.15 : Math.max(SEA - 11, SEA - s * 0.036 - (s / 90) ** 2)) - 0.1 + ease(-112, -70, s) * ease(0, -30, s) * (noise(x / 9, z / 9) - 0.4) * 0.35 + 0; return h;
  };
  const H = new Float32Array(NX * NZ), D = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, k = j * NX + i, far = x < -800 || x > 1000 || z < -2000 || z > 900; D[k] = far ? 300 : town(x, z); H[k] = wild(x, z, D[k]); }
  const grid = (A, x, z) => { const u = clamp((x - X0) / CELL, 0, NX - 1.001), v = clamp((z - Z0) / CELL, 0, NZ - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NX + i; return a + b < 1 ? A[k] + (A[k + 1] - A[k]) * a + (A[k + NX] - A[k]) * b : A[k + NX + 1] + (A[k + NX] - A[k + NX + 1]) * (1 - a) + (A[k + 1] - A[k + NX + 1]) * (1 - b); };

  // Road levels: follow the ground, smoothed, never steeper than 9 in 100
  const GAP = 4, lines = ROADS.map((r) => ({ ...r, line: curve(r.pts, GAP) })), fixed = { 183: 0, 181: 0, 41: 0, 38: 0, S0: 0, N0: 0.1, J1: 0.12, J2: 0.12, W1: null, E1: null, H1: null };
  const chain = (names) => { const idx = names.map((n) => lines.findIndex((l) => l.a === n[0] && l.b === n[1])); const all = []; idx.forEach((q, k) => lines[q].line.forEach((p, i) => { if (!k || i) all.push([q, i, p]); })); return all; };
  const level = (names, h0, h1) => {
    const c = chain(names), n = c.length, y = c.map(([, , p]) => Math.max(0.1, grid(H, ...p))); let a = y.slice();
    for (let pass = 0; pass < 3; pass++) { const w = 11, b = a.slice(); let s = 0; for (let i = -w; i < n + w; i++) { s += a[clamp(i + w, 0, n - 1)]; if (i - w - 1 >= -w) s -= a[clamp(i - w - 1, 0, n - 1)]; if (i >= 0 && i < n) b[i] = s / Math.min(2 * w + 1, i + 2 * w + 1); } a = b; }
    const G = 0.088 * GAP; a[0] = h0; a[n - 1] = h1; for (let k = 0; k < 60; k++) { for (let i = 1; i < n - 1; i++) a[i] = clamp(a[i], a[i - 1] - G, a[i - 1] + G); for (let i = n - 2; i > 0; i--) a[i] = clamp(a[i], a[i + 1] - G, a[i + 1] + G); }
    for (let k = 0; k < 40; k++) for (let i = 1; i < n - 1; i++) a[i] = (a[i - 1] + a[i] * 2 + a[i + 1]) / 4;
    c.forEach(([q, i], k) => { (lines[q].y ??= [])[i] = a[k]; if (k && i === 1 && lines[q].y[0] === undefined) lines[q].y[0] = a[k - 1]; });
  };
  level([['183', 'S0']], 0, 0); level([['S0', '181']], 0, 0); level([['S0', 'J1']], 0, 0.12); level([['J1', 'J2']], 0.12, 0.12); level([['J2', 'W1'], ['W1', 'J1']], 0.12, 0.12); level([['J2', 'E1'], ['E1', 'H1'], ['H1', 'N0']], 0.12, 0.1); level([['41', 'N0']], 0, 0.1); level([['N0', '38']], 0.1, 0);
  const strips = lines.map((l) => ({ line: l.line, y: l.y, half: l.half, road: true, l })); const pads = PADS.map(([name, x0, z0, x1, z1, kind]) => ({ name, x0, z0, x1, z1, kind, y: name === 'view' ? grid(H, 869, -2230) : 0.12 }));
  const view = lines.find((l) => l.b === 'H1'); pads.find((p) => p.name === 'view').y = view.y.at(-1);
  const paths = PATHS.map(([busy, half, pts]) => { const line = curve(pts, GAP); return { line, y: line.map(() => 0.25), half, road: false, busy }; }); strips.push(...paths);

  // Cut the roads and level places into the ground
  const W = new Float32Array(NX * NZ), S = new Float32Array(NX * NZ), M = new Float32Array(NX * NZ).fill(1e9), N = new Float32Array(NX * NZ);
  for (const s of strips) for (let i = 0; i + 1 < s.line.length; i++) { const [ax, az] = s.line[i], [bx, bz] = s.line[i + 1], ex = bx - ax, ez = bz - az, LL = ex * ex + ez * ez || 1, R = 62; for (let j = Math.ceil((Math.min(az, bz) - R - Z0) / CELL); j <= (Math.max(az, bz) + R - Z0) / CELL; j++) for (let q = Math.ceil((Math.min(ax, bx) - R - X0) / CELL); q <= (Math.max(ax, bx) + R - X0) / CELL; q++) { if (q < 0 || j < 0 || q >= NX || j >= NZ) continue; const x = X0 + q * CELL, z = Z0 + j * CELL, t = clamp(((x - ax) * ex + (z - az) * ez) / LL, 0, 1), d = Math.max(0, Math.hypot(x - ax - ex * t, z - az - ez * t) - s.half), h = s.y[i] + (s.y[i + 1] - s.y[i]) * t, w = 1 / (d * d * d + 20), k = j * NX + q; W[k] += w; S[k] += w * h; if (d < M[k]) { M[k] = d; N[k] = h; } } }
  for (let k = 0; k < H.length; k++) if (M[k] < 60) { const d = M[k], near = d < 9 ? N[k] : S[k] / W[k], blend = near + (N[k] - near) * (1 - ease(6, 16, d)); H[k] = H[k] + (blend - (d < 8 ? 0.4 : 0.05) - H[k]) * (1 - ease(12, 58, d)); }
  for (const p of pads) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, d = Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.z0 - z, 0, z - p.z1)); if (d < 45 && !(M[j * NX + i] < 9)) { const k = j * NX + i; H[k] += (p.y - (d < 11 ? 0.35 : 0.05) - H[k]) * (1 - ease(12, 45, d)); } }
  // Under the real map the ground drops out of sight
for (let k = 0; k < H.length; k++) if (D[k] < 90) H[k] = D[k] < 44 ? -0.15 : Math.min(H[k], 0.02 + (D[k] - 44) * 0.09);

  // Quick lookup of road pieces
  const cells = new Map(), key = (i, j) => i * 4001 + j, C = 16; strips.forEach((s, si) => { for (let i = 0; i + 1 < s.line.length; i++) { const [ax, az] = s.line[i], [bx, bz] = s.line[i + 1], r = s.half + 2.4; for (let p = Math.floor((Math.min(ax, bx) - r) / C); p <= (Math.max(ax, bx) + r) / C; p++) for (let q = Math.floor((Math.min(az, bz) - r) / C); q <= (Math.max(az, bz) + r) / C; q++) { const k = key(p, q); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([si, i]); } } });
  const strip = (x, z) => { // nearest road or path here: { d, h, s } with d from the middle
    const c = cells.get(key(Math.floor(x / C), Math.floor(z / C))); if (!c) return null; let best = null, bd = 1e9;
    for (const [si, i] of c) { const s = strips[si], [ax, az] = s.line[i], [bx, bz] = s.line[i + 1], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - ax - ex * t, z - az - ez * t), e = d - s.half; if (e < bd && e < 2.2) { bd = e; best = { d, e, h: s.y[i] + (s.y[i + 1] - s.y[i]) * t, s, i, t }; } } return best;
  };
  const pad = (x, z) => pads.find((p) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1);
  const ground = (x, z) => grid(H, x, z);
  const height = (x, z) => { const p = pad(x, z); if (p) return p.y; const s = strip(x, z); if (!s) return ground(x, z); if (s.e <= 0) return s.h; const g = ground(x, z); return s.h + (g - s.h) * clamp(s.e / 2.2, 0, 1); };
  const inTown = (x, z) => x > -800 && x < 1000 && z > -2000 && z < 900 && grid(D, x, z) < 45;
  // Anything of the real map standing where a new road or place goes has to make way
  const clear = (x, z, r = 0) => { if (z < 440 && z > -1370) return false; const s = strip(x, z); if (s && s.e < r) return true; if (r > 2) for (let a = 0; a < 6.28; a += 0.785) { const q = strip(x + Math.cos(a) * r, z + Math.sin(a) * r); if (q && q.e < 0) return true; } return pads.some((p) => x > p.x0 - r && x < p.x1 + r && z > p.z0 - r && z < p.z1 + r); };
  const roads = lines.map((l) => [isNaN(l.a) ? l.a : +l.a, isNaN(l.b) ? l.b : +l.b, l.cls, l.f, l.r, l.line.flatMap(([x, z]) => [Math.round(x * 100), Math.round(z * 100)])]);
  const walks = paths.map((p) => [p.busy, ...p.line.flatMap(([x, z]) => [Math.round(x * 100), Math.round(z * 100)])]);
  return { H, D, walks, lines, strips, paths, pads, strip, pad, ground, height, inTown, clear, roads, town: (x, z) => grid(D, x, z) };
}
