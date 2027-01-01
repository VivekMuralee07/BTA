# Picks the plots on which the tall towers stand: big shop and office buildings of the real plan that have room for a tower on their roof.
# The building itself stays as it is, with its shops and doors, and becomes the base. Run after country.py. Writes godot/data/towers.json
import json, gzip, struct, math, random, pathlib
import numpy as np
from shapely.geometry import Polygon, Point, box
from shapely import affinity
R = pathlib.Path(__file__).resolve().parents[2]; G = R / 'godot' / 'data'
raw = gzip.decompress((G / 'wide.bin.gz').read_bytes()); n = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + n]); raw = raw[4 + n:]
ta, tn = head['tiles']; sa, sn = head['stream']; tab = np.frombuffer(raw, '<i4', tn * 4, ta).reshape(-1, 4); S = np.frombuffer(raw, '<i2', sn, sa).tolist(); houses = []
for i, j, at, _ in tab.tolist(): # the same order as Wide.Read in the game
    def N():
        global at_; at_ += 1; return S[at_ - 1]
    at_ = at; skip = lambda k: globals().__setitem__('at_', at_ + k)
    for c in range(6):
        for _ in range(N()):
            for k in range(N()): skip(N() * 2)
            skip(N() * 3)
    for c in range(6):
        for _ in range(N()): skip(N() * 2)
    for _ in range(N()): N(); skip(N() * 2)
    for b in range(N()):
        m = N(); f = N(); k = N(); s = N() | N() << 10; p = [(i * 100 + S[at_ + q * 2] / 100, j * 100 + S[at_ + q * 2 + 1] / 100) for q in range(m)]; skip(m * 2); skip(m); skip(N() * 3); skip(N() * 3); houses.append((i, j, b, f, k, s, p))
print(len(houses), 'houses in the wider city')
old = json.load(open(R / 'public' / 'map' / 'indiranagar.json'))
for t in old['tiles']:
    for b in t['build']: q = b['p']; houses.append((0, 0, -1, b['f'], b['k'], b['s'], [(q[a] / 100, q[a + 1] / 100) for a in range(0, len(q), 2)]))
# not beside the old seats of power, nor on the places that have a building of their own
KEEP = [(-5493, -1050, 330), (-5340, -930, 420), (-5390, -905, 420), (-4640, -1060, 190), (62, 628, 90), (23, 37, 30), (0, -169, 40), (-3995, -500, 60)]
for m in head['marks']: p = m[3] if isinstance(m[3], list) else None; KEEP.append((m[1], m[2], 90))
def room(P):
    best = None; r = P.minimum_rotated_rectangle; c = list(r.exterior.coords); e = max(zip(c, c[1:]), key=lambda q: math.dist(*q)); a = math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]); Q = affinity.rotate(P, -a, origin=(0, 0), use_radians=True).buffer(-1.2)
    if Q.is_empty: return None
    x0, y0, x1, y1 = Q.bounds
    for u in np.linspace(.2, .8, 7):
        for v in np.linspace(.2, .8, 7):
            x, y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * v; w = h = 0
            if not Q.contains(Point(x, y)): continue
            go = [True, True]
            while any(go):
                for k in (0, 1):
                    if not go[k]: continue
                    W, H = w + (k == 0), h + (k == 1)
                    if W > 19 or H > 19 or not Q.contains(box(x - W, y - H, x + W, y + H)): go[k] = False
                    else: w, h = W, H
            if min(w, h) >= 8 and (best is None or min(w, h) * 3 + max(w, h) > best[0]): best = (min(w, h) * 3 + max(w, h), x, y, w, h)
    if not best: return None
    _, x, y, w, h = best; c, s = math.cos(a), math.sin(a); return x * c - y * s, x * s + y * c, -a, w, h
# where towers gather: the business streets; elsewhere one now and then
HUBS = [(-3750, -650, 750), (-4500, -450, 500), (-2450, -500, 380), (-5250, 300, 450), (-3300, 250, 350), (-1250, -900, 420), (0, 300, 500), (-5250, -1750, 400), (-2300, -1900, 400)]; C = []
for i, j, b, f, k, s, p in houses:
    P = Polygon(p).buffer(0)
    if P.geom_type != 'Polygon' or P.area < 480 or (k == 0 and P.area < 800) or b < 0 and f > 7: continue
    x, z = P.centroid.coords[0]
    if any(math.hypot(x - a, z - c) < r for a, c, r in KEEP): continue
    q = room(P)
    if q: C.append((i, j, b, f, k, s, q, min(math.hypot(x - a, z - c) / r for a, c, r in HUBS)))
print(len(C), 'plots with room'); C.sort(key=lambda c: (c[7] > 1, -min(c[6][3:]) * 3 - max(c[6][3:]) + c[7] * 6)); done = []
for i, j, b, f, k, s, (x, z, yaw, w, d), hub in C:
    near = min([math.hypot(x - t[0], z - t[1]) for t in done], default=1e9)
    if near < (84 if hub < 1 else 420) or len([t for t in done if math.hypot(x - t[0], z - t[1]) < 300]) > 6: continue
    r = random.Random(s * 7 + 3); m = min(w, d); base = f if b < 0 else max(3, min(5, f)); top = r.uniform(20, 30) + (m - 8) * 1.6 + (1 - min(1, hub)) * 14; floors = int(max(18, min(54, min(top, m * 4.2)))); style = r.choice([0, 0, 1, 2, 3, 3] if k else [2, 2, 1]); done.append((x, z, yaw, w, d, base, floors, style, s % 100000, i, j, b))
json.dump(dict(towers=[[round(v, 3) if isinstance(v, float) else int(v) for v in t] for t in done]), open(G / 'towers.json', 'w'), separators=(',', ':'))
print(len(done), 'towers;', 'floors', sorted((t[6] for t in done), reverse=True)[:12], 'styles', [sum(t[7] == q for t in done) for q in range(4)], 'in the old town', [(round(t[0]), round(t[1]), t[6]) for t in done if t[11] < 0], 'some', [(round(t[0]), round(t[1]), t[6], t[7]) for t in done[:14]])
