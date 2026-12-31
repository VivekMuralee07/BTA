"""The land under and round the wider city, for the app only, and everything of tools/godot/wide.py packed small.
Reads godot/data/wide.json, map.json and ground.bin.gz. Writes godot/data/wide.bin.gz and assets/godot_tex/west.webp
(the light of the new streets seen from above, 2 m a pixel: red lamps, green shops, blue how much sky).
Needs: pip install shapely numpy pillow mapbox_earcut"""
import gzip, json, math, random, struct, sys, time
from collections import defaultdict
from pathlib import Path
import numpy as np, shapely, mapbox_earcut as earcut
from PIL import Image, ImageDraw
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
ROOT = Path(__file__).resolve().parents[2]; G = ROOT / 'godot/data'; T0 = time.time()
def say(*a): print(f'{time.time() - T0:5.0f}s', *a, flush=True)
W = json.loads((G / 'wide.json').read_text()); OLD = json.loads((G / 'map.json').read_text())
raw = gzip.decompress((G / 'ground.bin.gz').read_bytes()); n = struct.unpack('<I', raw[:4])[0]; GH = json.loads(raw[4:4 + n]); body = raw[4 + n:]
SEA, CELL, X0, Z0, NX, NZ = -2, 10, -7300, -3200, 921, 531; OX0, ONX = -1300, 321
oH = np.frombuffer(body, np.float32, ONX * NZ, GH['H']).reshape(NZ, ONX); oD = np.frombuffer(body, np.float32, ONX * NZ, GH['D']).reshape(NZ, ONX)
def ease(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hash_(i, j):
    h = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffffffff) / 4294967296
def noise(x, z):
    i, j = np.floor(x), np.floor(z); u, v = x - i, z - j; a, b = u * u * (3 - 2 * u), v * v * (3 - 2 * v); return (hash_(i, j) * (1 - a) + hash_(i + 1, j) * a) * (1 - b) + (hash_(i, j + 1) * (1 - a) + hash_(i + 1, j + 1) * a) * b
def layers(x, z, n, ridge):
    s, k = 0, .5
    for _ in range(n):
        q = noise(x, z); s = s + k * ((1 - np.abs(q * 2 - 1) ** 1.5) if ridge else q); x, z = x * 1.62 + z * 1.22 + (5.3 if ridge else 17.1), z * 1.62 - x * 1.22 + (31.7 if ridge else 9.7); k *= .42 if ridge else .5
    return s
fbm = lambda x, z, n: layers(x, z, n, False)
shore = lambda x: 1420 + 38 * np.sin(x / 260) + 22 * np.sin(x / 97 + 1) - 30 * np.exp(-(((x - 146) / 150) ** 2))
gx, gz = np.meshgrid(X0 + np.arange(NX) * CELL, Z0 + np.arange(NZ) * CELL); gx, gz = gx.astype(float), gz.astype(float)
# --- How far out of town
poly = lambda l: shapely.transform(Polygon(list(zip(l[::2], l[1::2]))), lambda a: a / 100)
old_outer = poly(OLD['bounds']).buffer(45); city = unary_union([old_outer, poly(W['bounds']).buffer(1)]).buffer(6).buffer(-6); inner = max(getattr(city.buffer(-45), 'geoms', [city.buffer(-45)]), key=lambda p: p.area); edge = inner.exterior; shapely.prepare(inner); shapely.prepare(edge)
D = np.full((NZ, NX), 300.); m = (gx > -6400) & (gx < 1000) & (gz > -2500) & (gz < 1000); pts = shapely.points(gx[m], gz[m]); d = shapely.distance(edge, pts); D[m] = np.where(shapely.contains(inner, pts), -d, d); i0 = (OX0 - X0) // CELL; cut_ = (-300 - X0) // CELL; D[:, cut_:i0 + ONX] = oD[:, cut_ - i0:]; D = np.clip(D, -300, 300)
# --- Hills, coast, sea: as in src/world/plan.js, with the western hills moved out beyond the new streets
s = gz - shore(gx); away = ease(60, 240, D) * ease(-140, -420, s); u, v = gx + (fbm(gx / 420, gz / 420, 3) - .44) * 620, gz + (fbm(gx / 420 + 40, gz / 420 + 9, 3) - .44) * 620
H = .1 + away * (fbm(gx / 170, gz / 170, 3) * 3 - .6 + np.maximum(0, fbm(gx / 330 + 3, gz / 330, 4) - .36) * 62 * ease(130, 460, np.hypot(gx - 125, gz - 628)))
north = ease(-1560, -2180, v) * ease(-420, 160, u); west = ease(-6250, -6800, u); east = ease(1290, 1720, u); top = ease(-2300, -2850, v); rng_ = 1 - (1 - north) * (1 - west * .9) * (1 - east * .8) * (1 - top)
H = H + rng_ * ease(60, 330, D) * ease(-60, -420, s) * (.62 + .38 * ease(-1700, -2350, v)) * (18 + 205 * (.35 + .75 * layers(gx / 430 + 7, gz / 430, 5, True)) * (.45 + .8 * fbm(gx / 700 + 5, gz / 700 + 2, 2)))
b = s > -112; deep = np.where(s < 0, SEA + 2.1 * np.abs(np.minimum(s, 0) / -112) ** 1.15, np.maximum(SEA - 11, SEA - s * .036 - (s / 90) ** 2)); H = np.where(b, H + deep - .1 + ease(-112, -70, s) * ease(0, -30, s) * (noise(gx / 9, gz / 9) - .4) * .35, H)
wild = H.copy()
def grid(A, x, z):
    u, v = min(max((x - X0) / CELL, 0), NX - 1.001), min(max((z - Z0) / CELL, 0), NZ - 1.001); i, j = int(u), int(v); a, b = u - i, v - j; return A[j, i] + (A[j, i + 1] - A[j, i]) * a + (A[j + 1, i] - A[j, i]) * b if a + b < 1 else A[j + 1, i + 1] + (A[j + 1, i] - A[j + 1, i + 1]) * (1 - a) + (A[j, i + 1] - A[j + 1, i + 1]) * (1 - b)
# --- New country roads: the coast road carries on west, side roads come down to it, and one climbs the hills in the north
def curve(p, gap):
    out = []; q = lambda a, b, c, d, t: .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
    for i in range(len(p) - 1): a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]; out += [[q(a[e], b[e], c[e], d[e], k / 24) for e in (0, 1)] for k in range(24)]
    l = LineString(out + [p[-1]]); n = max(2, round(l.length / gap)); return [list(l.interpolate(l.length * k / n).coords[0]) for k in range(n + 1)]
tips = defaultdict(list) # where the city's bigger roads reach the edge: node, place, whether you can drive out and in there
for a, b, cls, f, r, l in W['roads']:
    for node, q, out_, in_ in ((a, l[:2], r, f), (b, l[-2:], f, r)):
        if cls > 1 and (q[1] >= 59990 or q[1] <= -205990): tips[q[1] > 0].append((node, q[0] / 100, q[1] / 100, bool(out_), bool(in_), cls))
R = []; fixed = {}
def exits(x, south, reach=16): return [t for t in tips[south] if abs(t[1] - x) < reach]
def leave(x, south, name): # one two-way road, or two carriageways that come together a little way out
    z = 600 if south else -2060; e = 1 if south else -1; q = exits(x, south); both = [t for t in q if t[3] and t[4]]
    if both: return both[0][0], (both[0][1], both[0][2])
    m = (sum(t[1] for t in q) / len(q), z + e * 46); fixed[name] = 0
    for t in q: p = [(t[1], t[2]), ((t[1] + m[0]) / 2, z + e * 24), m]; R.append((t[0], name, 3, [-150, 170], [], 3.6, p) if t[3] else (name, t[0], 3, [-150, 170], [], 3.6, p[::-1]))
    return name, m
COASTZ = lambda x: float(shore(np.float64(x))) - 178
print('tips', {k: [(round(t[1]), t[3], t[4], t[5]) for t in v] for k, v in tips.items()})
J = {}
for k, x in (('K1', -1690), ('K2', -2543), ('K3', -3744), ('K4', -4808), ('K5', -5824)):
    q = exits(x, True, 40)
    if q: J[k] = leave(q[0][1], True, k + 'a')
stops = sorted(((k, a, p) for k, (a, p) in J.items()), key=lambda t: -t[2][0]); at = 'W1'; frm = (-790, 1190)
for k, a, p in stops: # the coast road from junction to junction, and the road up from each
    jx = p[0]; jz = COASTZ(jx); w = frm[0] - jx; mids = [(frm[0] - w * t, COASTZ(frm[0] - w * t) + 9 * math.sin(t * 9 + jx)) for t in np.linspace(0, 1, max(3, int(w / 220)))[1:-1]]; pts = [frm, *mids, (jx, jz)]
    if at == 'W1': pts = [frm, (-900, 1216), *[m for m in mids if m[0] < -1000], (jx, jz)]
    R.append((at, k, 2, [190], [-190], 4.4, pts)); R.append((a, k, 2, [190], [-190], 4.4, [p, (p[0] + 3, p[1] + 60), *[(jx + 26 * math.sin(t * 6.28), p[1] + (jz - p[1]) * t) for t in (.35, .6)], (jx, jz)])); fixed[k] = .12; at, frm = k, (jx, jz)
q = [t for t in tips[False] if t[3] and t[4] and -3700 < t[1] < -2900]; print('north', q); a = q[-1]; R.append((a[0], 'V1', 2, [190], [-190], 4.2, [(a[1], a[2]), (a[1] - 4, -2160), (-3010, -2250), (-2800, -2290), (-2640, -2330), (-2600, -2392), (-2700, -2440), (-2900, -2448), (-3100, -2470), (-3190, -2530), (-3110, -2592), (-2900, -2606), (-2700, -2640), (-2640, -2715), (-2740, -2782), (-2890, -2800)])); HILL = len(R) - 1
lines_ = [dict(a=r[0], b=r[1], cls=r[2], f=r[3], r=r[4], half=r[5], line=curve(r[6], 4)) for r in R]
for i, l in enumerate(lines_):
    c = np.array(l['line']); y = np.array([max(.1, grid(H, *p)) for p in c]); n = len(y); k = 11
    for _ in range(3): y = np.convolve(np.pad(y, k, mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), 'valid')
    end = lambda e: 0 if isinstance(e, int) else fixed.get(e, .12 if e == 'W1' else None); h0, h1 = end(l['a']), end(l['b']); y[0] = h0 if h0 is not None else y[0]; g = .088 * 4
    if h1 is not None: y[-1] = h1
    for _ in range(60):
        for q in range(1, n - (h1 is not None)): y[q] = min(max(y[q], y[q - 1] - g), y[q - 1] + g)
        for q in range(n - 2, 0, -1): y[q] = min(max(y[q], y[q + 1] - g), y[q + 1] + g)
    for _ in range(40): y[1:-1] = (y[:-2] + y[1:-1] * 2 + y[2:]) / 4
    l['y'] = [round(float(q), 3) for q in y]
top_ = lines_[HILL]['line'][-1]; view = dict(name='view2', x0=top_[0] - 58, z0=top_[1] - 8, x1=top_[0] + 4, z1=top_[1] + 20, y=lines_[HILL]['y'][-1]); say('hill road ends at', [round(v) for v in top_], 'height', view['y'], 'length', len(lines_[HILL]['line']) * 4)
strips = [dict(half=l['half'], line=l['line'], y=l['y']) for l in lines_] + [dict(half=q['half'], line=[q['line'][i:i + 2] for i in range(0, len(q['line']), 2)], y=q['y']) for q in GH['strips']]
wt, sm, near, nh = np.zeros_like(H), np.zeros_like(H), np.full_like(H, 1e9), np.zeros_like(H); RR = 62
for q in strips:
    for i in range(len(q['line']) - 1):
        (ax, az), (bx, bz) = q['line'][i], q['line'][i + 1]; ex, ez = bx - ax, bz - az; L2 = ex * ex + ez * ez or 1; a, b = max(0, math.ceil((min(ax, bx) - RR - X0) / CELL)), min(NX - 1, int((max(ax, bx) + RR - X0) / CELL)); c, d = max(0, math.ceil((min(az, bz) - RR - Z0) / CELL)), min(NZ - 1, int((max(az, bz) + RR - Z0) / CELL)); S = np.s_[c:d + 1, a:b + 1]
        t = np.clip(((gx[S] - ax) * ex + (gz[S] - az) * ez) / L2, 0, 1); e = np.maximum(0, np.hypot(gx[S] - ax - ex * t, gz[S] - az - ez * t) - q['half']); h = q['y'][i] + (q['y'][i + 1] - q['y'][i]) * t; w = 1 / (e ** 3 + 20); wt[S] += w; sm[S] += w * h; k = e < near[S]; near[S] = np.where(k, e, near[S]); nh[S] = np.where(k, h, nh[S])
k = near < 60; sm = np.where(k, sm / np.maximum(wt, 1e-9), 0); nr = np.where(near < 9, nh, sm); bl = nr + (nh - nr) * (1 - ease(6, 16, near)); H = np.where(k, H + (bl - np.where(near < 8, .4, .05) - H) * (1 - ease(12, 58, near)), H)
for p in [view]: d = np.hypot(np.maximum(np.maximum(p['x0'] - gx, 0), gx - p['x1']), np.maximum(np.maximum(p['z0'] - gz, 0), gz - p['z1'])); H = np.where((d < 45) & ~(near < 9), H + (p['y'] - np.where(d < 11, .35, .05) - H) * (1 - ease(12, 45, d)), H)
H = np.where(D < 90, np.where(D < 44, -.15, np.minimum(H, .02 + (D - 44) * .09)), H)
for p in W['water']: q = poly(p[0]).buffer(12); a, b, c, d = q.bounds; k = (gx > a) & (gx < c) & (gz > b) & (gz < d); H[k] = np.where(shapely.contains(q, shapely.points(gx[k], gz[k])), -1.7, H[k]) # the bed of the lakes
t = ease(-640, -400, gx[:, i0:i0 + ONX]); t = np.where(D[:, i0:i0 + ONX] < 90, ease(-330, -300, gx[:, i0:i0 + ONX]), t); H[:, i0:i0 + ONX] = H[:, i0:i0 + ONX] * (1 - t) + oH * t; say('land', round(float(H.max())), 'm high')
# What the ground is made of: sand, rock, bare earth
dx = np.zeros_like(H); dz = np.zeros_like(H); dx[:, 1:-1] = (H[:, 2:] - H[:, :-2]) / 20; dz[1:-1] = (H[2:] - H[:-2]) / 20; g = np.hypot(dx, dz); s = gz - shore(gx); kind = np.stack([np.clip((s + 124) / 24, 0, 1), np.clip((g - .32) * 1.7, 0, 1) + np.clip((H - 90) / 260, 0, .3), np.where(near < 2.2, .75, np.clip(1 - (D - 30) / 60, 0, .7))], -1)
# --- What grows out there
r = random.Random(77); plants = []; pads = [view, *GH['pads']]; ST = STRtree([LineString(q['line']).buffer(q['half']) for q in strips]); NOISE = noise(gx / 130, gz / 130)
def free(x, z, m): return grid(D, x, z) > 48 and not len(ST.query(Point(x, z).buffer(m), 'intersects')) and not any(p['x0'] - m - 1 < x < p['x1'] + m + 1 and p['z0'] - m - 1 < z < p['z1'] + m + 1 for p in pads)
def put(x, z, k, s): plants.append((x, z, k, s, r.random() * 6.28, grid(H, x, z)))
for z in range(Z0 + 60, 1420, 100):
    for x in range(X0 + 60, -1240, 100):
        if grid(D, x + 50, z + 50) < -80: continue
        for k in range(22):
            px, pz, q = x + r.random() * 100, z + r.random() * 100, r.random(); s = pz - float(shore(np.float64(px)))
            if s > -118 or not free(px, pz, 2.4): continue
            h = grid(H, px, pz); g = math.hypot(grid(H, px + 4, pz) - h, grid(H, px, pz + 4) - h) / 4; wood = grid(NOISE, px, pz) + (.18 if h > 14 else 0)
            if q < .34 and wood > .52 and g < .75: put(px, pz, k % 3, .75 + r.random() * .6)
            elif q < .6 and g < .9: put(px, pz, 3, .6 + r.random() * 1.1)
            elif q > .92 and (h > 16 or r.random() < .12): put(px, pz, 6, .6 + r.random() ** 2 * 2.6)
x = -6900.
while x < -700:
    x += 8 + r.random() * 9; z = float(shore(np.float64(x))) - 104 - r.random() * 26
    if free(x, z, 1.5): put(x, z, 4 + (int(x) & 1), .85 + r.random() * .35)
for l in lines_:
    if l['half'] < 4: continue
    for i in range(2, len(l['line']) - 1, 5):
        (ax, az), (bx, bz) = l['line'][i - 1], l['line'][i + 1]; L = math.hypot(bx - ax, bz - az); e = 1 if i % 10 < 5 else -1; o = l['half'] + 4.5 + r.random() * 2; x, z = l['line'][i][0] + (bz - az) / L * o * e, l['line'][i][1] - (bx - ax) / L * o * e
        if z - float(shore(np.float64(x))) < -112 and free(x, z, 1.6): put(x, z, i % 3, .85 + r.random() * .4)
say('plants in the country', len(plants))
# --- The metro: the middle of the two tracks, and pillars that keep off the lanes
def pl(l): return [(l[i] / 100, l[i + 1] / 100) for i in range(0, len(l), 2)]
A, B = (max((LineString(pl(q[0])) for q in m), key=lambda l: l.length) for m in W['metro'][:2])
mid = []; n = int(A.length / 4)
for i in range(n + 1): p = A.interpolate(A.length * i / n); q = B.interpolate(B.project(p)); mid.append(((p.x + q.x) / 2, (p.y + q.y) / 2))
for _ in range(6): mid = [mid[0]] + [((mid[i - 1][0] + 2 * mid[i][0] + mid[i + 1][0]) / 4, (mid[i - 1][1] + 2 * mid[i][1] + mid[i + 1][1]) / 4) for i in range(1, len(mid) - 1)] + [mid[-1]]
M = LineString(mid); lanes = []
for a, b, c, f, rr, l in OLD['roads'] + W['roads']:
    q = LineString(pl(l)); lanes += [k for o in [*f, *rr] for k in [q.offset_curve(o / 100)] if not k.is_empty and k.intersects(M.buffer(16))]
LT = STRtree(lanes); solid = STRtree([Polygon(pl(b['p'])).buffer(0) for T in (OLD, W) for t in T['tiles'] for b in t['build']]); clear = lambda x, z: (LT.geometries[LT.nearest(Point(x, z))].distance(Point(x, z)), solid.geometries[solid.nearest(Point(x, z))].distance(Point(x, z)))
pillars = []; d = 6.; last = 0
while d < M.length - 3:
    best = None
    for off in (0, 2, -2, 4, -4, 6, -6, 8, -8, 10):
        q = M.interpolate(d + off); e = M.interpolate(d + off + .5); yaw = math.atan2(e.x - q.x, e.y - q.y); a, b = clear(q.x, q.y)
        if a > 2.2 and b > 1.6: best = (1, q.x, q.y, yaw, 0, 0, off); break
        for w in (5, 6, 7, 8, 9.5, 11): # a gate over the road: one leg on each side
            for w2 in (w, w + 2, w - 1.5):
                l1, l2 = (q.x + math.cos(yaw) * w, q.y - math.sin(yaw) * w), (q.x - math.cos(yaw) * w2, q.y + math.sin(yaw) * w2); a1, b1 = clear(*l1); a2, b2 = clear(*l2)
                if min(a1, a2) > 1.7 and min(b1, b2) > .9 and (best is None or w + w2 < best[4] + best[5]): best = (2, q.x, q.y, yaw, w, w2, off)
        if best: break
    if best: pillars.append(best[:6]); d += best[6]
    d += 27
print('pillars', sum(p[0] == 1 for p in pillars), 'gates', sum(p[0] == 2 for p in pillars), 'of', int(M.length / 27)); stops_ = [(n or 'Indiranagar', round(M.project(Point(x, z)), 1)) for n, x, z in W['stations'] if M.distance(Point(x, z)) < 60]; say('stations on the line', stops_, 'length', round(M.length))
# Trees and houses that would stand in the bridge go; the first neighbourhood's own trees are dealt with in Bake.cs and Ground.cs
for t in W['tiles']: t['tree'] = [q for q in t['tree'] if M.distance(Point(q[0] / 100, q[1] / 100)) > 7]; t['build'] = [b for b in t['build'] if b['f'] < 3 or M.distance(Polygon(pl(b['p'])).buffer(0)) > 5]
for name, x, z in (('Swami Vivekananda Road', -67, -1262), ('Indiranagar', -250, -898)): stops_.append((name, round(M.project(Point(x, z)), 1)))
stops_ = [({'Mahatma Gandhi Road': 'MG Road'}.get(n, n), d) for n, d in stops_]
# --- The light of the streets
def light():
    LX, LZ, w, h, K = -5960, -2080, 2700, 1350, 2; hi = Image.new('F', (w, h)); g = ImageDraw.Draw(hi); sh = Image.new('F', (w, h)); gs = ImageDraw.Draw(sh); tr = Image.new('F', (w, h)); gt = ImageDraw.Draw(tr); lm = np.zeros((h, w), np.float32); P = lambda l: [((l[i] / 100 - LX) / K, (l[i + 1] / 100 - LZ) / K) for i in range(0, len(l), 2)]
    for T in (W, OLD):
        for t in T['tiles']:
            if t['i'] > -5: continue
            for b in t['build']:
                p = P(b['p']); g.polygon(p, fill=b['f'] * 3.2 + 1)
                if b['k']:
                    for i, e in enumerate(b['e']):
                        if e == 1: (ax, az), (bx, bz) = p[i], p[(i + 1) % len(p)]; L = math.hypot(bx - ax, bz - az) or 1; nx, nz = (bz - az) / L * 1.2, -(bx - ax) / L * 1.2; gs.line([(ax + nx, az + nz), (bx + nx, bz + nz)], fill=1, width=2)
            for x, z, s, *_ in t['tree']: x, z = (x / 100 - LX) / K, (z / 100 - LZ) / K; q = 2.1 * s; gt.ellipse((x - q, z - q, x + q, z + q), fill=.42)
    A = np.asarray(hi, np.float32); jj, ii = np.mgrid[-14:15, -14:15]; blob = (36 / (36 + (jj ** 2 + ii ** 2) * K * K)) ** 1.5 * (np.hypot(ii, jj) <= 13.5)
    for T in (W, OLD):
        for _, *run in T['poles']:
            for x, z, y in run:
                i, j = int((x / 100 + math.sin(y) * 1.95 - LX) / K), int((z / 100 + math.cos(y) * 1.95 - LZ) / K)
                if 14 <= i < w - 15 and 14 <= j < h - 15: lm[j - 14:j + 15, i - 14:i + 15] += blob
    def blur(a, r):
        for ax in (0, 1): c = np.cumsum(np.pad(a.astype(np.float64), [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)], mode='edge'), ax); n = 2 * r + 1; a = (np.take(c, range(n, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - n), ax)) / n
        return a.astype(np.float32)
    seen = np.zeros((h, w), np.float32)
    for a in np.arange(16) / 16 * 2 * np.pi:
        tp = np.zeros((h, w), np.float32)
        for d in (1, 2, 3, 4.5, 6.5, 9, 13, 19): dx, dz = int(round(np.cos(a) * d)), int(round(np.sin(a) * d)); q = np.zeros_like(A); q[max(0, dz):h + min(0, dz), max(0, dx):w + min(0, dx)] = A[max(0, -dz):h + min(0, -dz), max(0, -dx):w + min(0, -dx)]; tp = np.maximum(tp, q / (d * K))
        seen += 1 / (1 + tp ** 2) / 16
    seen *= 1 - blur(np.asarray(tr, np.float32), 1); shop = np.clip(blur(blur(np.asarray(sh, np.float32), 1), 1) * 1.7, 0, 1); out = np.dstack([np.clip(lm, 0, 1), shop, seen]); inside = A > 2.5; k = (~inside).astype(np.float32)
    for r_ in (1, 3, 9, 30): q = blur(k, r_); f = np.dstack([blur(out[..., c] * k, r_) / np.maximum(q, 1e-4) for c in range(3)]); new = inside & (k == 0) & (q > .02); out[new] = f[new]; k[new] = 1
    out[k == 0] = (0, 0, .9); out[:2] = out[-2:] = (0, 0, 1); out[:, :2] = (0, 0, 1); Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(ROOT / 'assets/godot_tex/west.webp', quality=88, method=6); say('light', (ROOT / 'assets/godot_tex/west.webp').stat().st_size // 1000, 'kB')
light()
# --- Packed: whole numbers of centimetres from the corner of each square
KINDS = ['car', 'sedan', 'suv', 'auto', 'bike', 'moto']; PROPS = ['cart', 'stall', 'board', 'box', 'bin', 'bollard', 'pot', 'rubbish']; stream = []; table = []; near_ = lambda v: max(-32768, min(32767, int(round(v)))); country = defaultdict(list)
for p in plants: country[math.floor(p[0] / 100), math.floor(p[1] / 100)].append(p)
def tri(rs):
    v = np.array([q for r in rs for q in zip(r[::2], r[1::2])], np.float64); e = np.cumsum([len(r) // 2 for r in rs]).astype(np.uint32); t = earcut.triangulate_float64(v, e).reshape(-1, 3); o = []
    for a, b, c in t:
        A, B, C = v[a], v[b], v[c]; k = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
        if k: o += [int(a), int(b), int(c)] if k > 0 else [int(a), int(c), int(b)]
    return o
T = {(t['i'], t['j']): t for t in W['tiles']}
import rooms
rooms.choose(T, dict(poles=[(q[0], q[1]) for _, *l in W['poles'] for q in l], posts=[(p_[1] * 100, p_[2] * 100) for p_ in pillars], lines=[m[3] + m[3][:2] for m in W['marks']]), say)
blank = {k: [] for k in ('asphalt', 'foot', 'plot', 'green', 'water', 'median', 'kerb', 'bank', 'dash', 'solid', 'fence', 'door', 'wall', 'build', 'zebra', 'hump', 'tree', 'park', 'prop', 'scar')}
# A square can hold points up to 327 m from its corner. Long dividers are cut in halves until they fit
def halves(p_):
    x0, z0, x1, z1 = p_.bounds; i, j = math.floor(p_.centroid.x / 100), math.floor(p_.centroid.y / 100)
    if max(abs(x0 - i * 100), abs(x1 - i * 100), abs(z0 - j * 100), abs(z1 - j * 100)) < 300: return [((i, j), p_)]
    xm, zm = (x0 + x1) / 2, (z0 + z1) / 2; cut = [shapely.box(x0, z0, xm, z1), shapely.box(xm, z0, x1, z1)] if x1 - x0 > z1 - z0 else [shapely.box(x0, z0, x1, zm), shapely.box(x0, zm, x1, z1)]
    return [h for c_ in cut for q in polys_(p_.intersection(c_)) if q.area > 2 for h in halves(q)]
def polys_(g): return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and not p.is_empty]
long_ = [(k, m) for k, t in T.items() for m in t['median'] if max(abs(v - k[i % 2] * 10000) for i, v in enumerate(m[0])) > 32000]
for k, m in long_:
    T[k]['median'].remove(m); new = halves(Polygon(list(zip([v / 100 for v in m[0][::2]], [v / 100 for v in m[0][1::2]])), [list(zip([v / 100 for v in h[::2]], [v / 100 for v in h[1::2]])) for h in m[1:]]).buffer(0)); say('long divider cut into', len(new))
    for q, p_ in new: T.setdefault(q, {**{n: [] for n in blank}, 'i': q[0], 'j': q[1]})['median'].append([[round(v * 100) for c in r.coords[:-1] for v in c] for r in [p_.exterior, *p_.interiors]])
for k in sorted(set(T) | set(country)):
    t = {**blank, **T.get(k, {})}; s = []; ox, oz = k[0] * 10000, k[1] * 10000; xy = lambda l: [near_(v - (oz if i % 2 else ox)) for i, v in enumerate(l)]
    for name in ('asphalt', 'foot', 'plot', 'green', 'water', 'median'):
        s.append(len(t[name]))
        for rs in t[name]:
            rs = [r for r in rs if len(r) >= 6]; s.append(len(rs))
            for r_ in rs: s.append(len(r_) // 2); s += xy(r_)
            q = tri(rs) if rs else []; s.append(len(q) // 3); s += q
    for name in ('kerb', 'bank', 'dash', 'solid', 'fence', 'door'):
        s.append(len(t[name]))
        for l in t[name]: s.append(len(l) // 2); s += xy(l)
    s.append(len(t['wall']))
    for c, *l in t['wall']: s += [c, len(l) // 2, *xy(l)]
    s.append(len(t['build']))
    for b in t['build']: q = tri([b['p']]); s += [len(b['p']) // 2, b['f'], b['k'], b['s'] & 1023, b['s'] >> 10, *xy(b['p']), *b['e'], len(q) // 3, *q, len(b.get('r', [])), *[v for r_ in b.get('r', []) for v in r_]]
    for name, f in (('zebra', lambda q: [near_(q[2] * 1e4 % 62832 - 31416), q[3]]), ('hump', lambda q: [near_(q[2] * 1e4 % 62832 - 31416), q[3]]), ('tree', lambda q: [near_(q[2] * 100), q[3]]), ('park', lambda q: [near_(q[2] * 1e4 % 62832 - 31416), KINDS.index(q[3]) * 8 + q[4]]), ('prop', lambda q: [near_(q[2] * 1e4 % 62832 - 31416), PROPS.index(q[3])]), ('scar', lambda q: [near_(q[2] * 1e4 % 62832 - 31416), q[3] * 1000 + near_(q[4] * 100)])):
        s.append(len(t[name]))
        for q in t[name]: s += [*xy(q[:2]), *f(q)]
    s.append(len(country[k]))
    for x, z, kd, sz, a, y in country[k]: s += [*xy([x * 100, z * 100]), near_(y * 100), kd, near_(sz * 100), near_(a * 1e4 - 31416)]
    assert max(s) < 32768 and min(s) >= -32768; table.append([*k, len(stream), len(s)]); stream += s
parts = []; at_ = 0
def add(a):
    global at_; b = a.tobytes(); b += b'\0' * (-len(b) % 4); o = at_; parts.append(b); at_ += len(b); return o
flat = lambda l: [round(v, 2) for q in l for v in q]
runs = [[round(v / 100, 2) if i % 3 < 2 else v for i, v in enumerate(sum(run, []))] for _, *run in W['poles']]
walk = [w for w in W['walks'] if len(w) > 4]; wf = np.array([v for w in walk for v in w[1:]], np.int32)
border = [[X0 + 70, Z0 + 70], [X0 + 70, 1700]]
head = dict(rooms=[[n, *[round(v * 100) for v in rooms.BASE[rooms.SAME.get(n, n)][:2]], rooms.BASE[rooms.SAME.get(n, n)][2], *[round(v * 100) for v in rooms.BASE[rooms.SAME.get(n, n)][3:]], rooms.SAME.get(n, n)] for n in rooms.KINDS], X0=X0, Z0=Z0, NX=NX, NZ=NZ, H=add(np.clip(H * 100, -32768, 32767).round().astype(np.int16)), D=add((D * 100).round().astype(np.int16)), K=add((np.sqrt(np.clip(kind, 0, 1)) * 255).round().astype(np.uint8)), tiles=[add(np.array(table, np.int32)), len(table)], stream=[add(np.array(stream, np.int16)), len(stream)], strips=[dict(half=l['half'], line=flat(l['line']), y=l['y'], road=True, two=len(l['r']) > 0, wide=l['half'] > 6, hill=i == HILL, lanes=[*l['f'], *l['r']]) for i, l in enumerate(lines_)], pads=[view],
    roads=[[a, b, c, f, r_, l] for a, b, c, f, r_, l in W['roads']] + [[l['a'], l['b'], l['cls'], l['f'], l['r'], [round(v * 100) for q in l['line'] for v in q]] for l in lines_], names=W['names'] + ['Coast Road' if l['half'] == 4.4 else 'Hill Road' if i == HILL else '' for i, l in enumerate(lines_)], narrow=W['narrow'], walks=[[w[0], (len(w) - 1) // 2] for w in walk], walkpts=[add(wf), len(wf)], poles=runs,
    metro=dict(line=flat(mid), pillars=[[round(v, 3) for v in p] for p in pillars], stops=stops_), marks=W['marks'], water=[[r_ for r_ in p] for p in W['water']])
# What the big map shows: grass, water, the famous buildings, as whole metres
def rough(g, a, e): return [[round(v) for q in p.exterior.coords[:-1] for v in q] for p in polys_(shapely.simplify(g, e)) if p.area > a]
def polys_(g): return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and not p.is_empty]
def whole(k): return shapely.unary_union([Polygon(r[0], r[1:]).buffer(.3) for t in W['tiles'] for r in ring_sets(t[k])])
def ring_sets(l): return [[pl(r) for r in (g if isinstance(g[0], list) else [g])] for g in l if len(g)]
head['chart'] = dict(green=rough(whole('green').buffer(-3).buffer(3), 1500, 4), water=rough(whole('water'), 400, 3))
j = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); data = struct.pack('<I', len(j)) + j + b''.join(parts); (G / 'wide.bin.gz').write_bytes(gzip.compress(data, 9, mtime=0)); say('packed', round(len(data) / 1e6, 1), 'MB,', round((G / 'wide.bin.gz').stat().st_size / 1e6, 1), 'MB small')
if len(sys.argv) > 1: q = np.clip((H + 12) / 160, 0, 1) * 255; Image.fromarray(np.where(D < 45, 255, q).astype(np.uint8)).save(sys.argv[1])
