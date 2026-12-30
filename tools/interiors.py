"""Chooses a room for every building it fits in, and where its front door goes. Run after build_map.py:
   python tools/interiors.py
Writes into public/map/indiranagar.json, per building: r = [[edge, cm along it from the left end to the
middle of the room's front, which room], ...]. A person must be able to walk there from the road."""
import json, math, os, random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.geometry import Polygon
from shapely.strtree import STRtree
PATH = Path(__file__).resolve().parent.parent / ('godot/data/map.json' if os.environ.get('BIG') else 'public/map/indiranagar.json'); data = json.loads(PATH.read_text())
# name, width, depth, storeys, middle of the door from the middle of the front, half width of the door
ROOMS = [('home1', 5.0, 6.0, 1, -1.2, .57), ('home2', 7.0, 8.5, 1, -2.2, .57), ('duplex1', 6.0, 8.0, 2, 1.7, .57), ('duplex2', 8.0, 9.5, 2, -2.7, .57),
         ('kirana', 5.0, 6.0, 1, 0, 1.2), ('salon', 5.0, 6.0, 1, 1.4, .7), ('cafe', 7.0, 8.5, 1, 0, .8), ('boutique', 7.0, 8.5, 2, 0, .9), ('office', 8.0, 9.5, 1, -2.6, .7), ('gadgets', 5.0, 6.0, 1, -1.2, .7), ('bank', 14.0, 14.0, 2, 0, 1.2)]
HOMES, SHOPS = [3, 2, 1, 0], [7, 8, 6, 4, 5, 9]; BANK = 10

def frame(b, i, s):
    """Middle of the front, along to the right as seen from outside, and outwards"""
    f = b['p']; n = len(f) // 2; a = (f[2 * i] / 100, f[2 * i + 1] / 100); j = (i + 1) % n; c = (f[2 * j] / 100, f[2 * j + 1] / 100); L = math.hypot(a[0] - c[0], a[1] - c[1]); u = ((a[0] - c[0]) / L, (a[1] - c[1]) / L)
    return (c[0] + u[0] * s, c[1] + u[1] * s), u, (-u[1], u[0]), L
def rect(m, u, o, W, D): w = W / 2; return Polygon([(m[0] + u[0] * x - o[0] * y, m[1] + u[1] * x - o[1] * y) for x, y in ((-w, 0), (w, 0), (w, D), (-w, D))])

# Where somebody can stand: everything reachable on foot from the roads, on a grid of 20 cm
Q = 5; bx = data['bounds'][::2]; bz = data['bounds'][1::2]; X0, Z0 = min(bx) / 100 - 20, min(bz) / 100 - 20; NX, NZ = int((max(bx) / 100 + 20 - X0) * Q), int((max(bz) / 100 + 20 - Z0) * Q)
im = Image.new('1', (NX, NZ), 0); dr = ImageDraw.Draw(im); g = lambda x, z: ((x / 100 - X0) * Q, (z / 100 - Z0) * Q)
def line(l, half): p = [g(l[k], l[k + 1]) for k in range(0, len(l), 2)]; dr.line(p, 1, round(2 * (half + .28) * Q))
def disc(x, z, r): c = g(x, z); r = (r + .28) * Q; dr.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], 1)
for t in data['tiles']:
    for b in t['build']: p = [g(b['p'][k], b['p'][k + 1]) for k in range(0, len(b['p']), 2)]; dr.polygon(p, 1); line([*b['p'], b['p'][0], b['p'][1]], 0)
    for l in t['wall']: line(l[1:], .05)
    for l in t['fence']: line(l, .03)
    for x, z, s, _ in t['tree']: disc(x, z, .24 * s)
    for x, z, *_ in t['prop']: disc(x, z, .75)
for _, *run in data['poles']: [disc(x, z, .14) for x, z, _ in run]
for l in data['mural']: line(l, .1)
lab, n = ndimage.label(~np.array(im)); start = {}
for r in data['roads']: p = r[5]; k = len(p) // 4 * 2; u, v = g(p[k], p[k + 1]); q = lab[int(v), int(u)]; start[q] = start.get(q, 0) + 1
home = max((v, k) for k, v in start.items() if k)[1]; ok = lab == home; print('pieces', n, 'reachable share', round(ok.mean(), 3))
def free(x, z): i, j = int((x - X0) * Q), int((z - Z0) * Q); return 0 <= i < NX and 0 <= j < NZ and ok[j, i]

every = [b for t in data['tiles'] for b in t['build']]; polys = [Polygon(list(zip(*[iter(v / 100 for v in b['p'])] * 2))).buffer(0) for b in every]; tree = STRtree(polys)
def fits(b, k, i, s, room):
    _, W, D, F, dx, hw = ROOMS[room]
    if b['f'] < F: return None
    m, u, o, L = frame(b, i, s)
    if s < W / 2 - .01 or s > L - W / 2 + .01: return None
    R = rect(m, u, o, W, D)
    if not polys[k].buffer(.12).contains(R) or any(q != k and polys[q].intersection(R).area > .3 for q in tree.query(R)): return None
    d = (m[0] + u[0] * dx, m[1] + u[1] * dx)
    return R if all(free(d[0] + o[0] * e, d[1] + o[1] * e) for e in (.6, 1.0)) else None

# The bank: a big building on 100 Feet Road, its door on the street
best = None
for k, b in enumerate(every):
    b.pop('r', None)
    if b['k'] < 1 or b['f'] < 3: continue
    for i, e in enumerate(b['e']):
        if e != 1: continue
        m, u, o, L = frame(b, i, 0)
        for s in np.arange(7, L - 6.9, .5) if L >= 14 else ():
            q, *_ = frame(b, i, s)
            if fits(b, k, i, s, BANK): d = math.hypot(q[0] + 4, (q[1] + 180) * .6) + abs(s - L / 2); best = min(best or (1e9,), (d, k, i, float(s)))
print('bank', best, every[best[1]]['p'], frame(every[best[1]], best[2], best[3])[0])
every[best[1]]['r'] = [[best[2], round(best[3] * 100), BANK]]; count = [0] * len(ROOMS); count[BANK] = 1; full = 0; last = [None] * 3
for k, b in enumerate(every):
    if 'r' in b: full += 1; continue
    rnd = random.Random(b['s'] * 7 + 3); out, used = [], []
    for i, e in enumerate(b['e']):
        if e != 1: continue
        L = frame(b, i, 0)[3]; at = 0.0
        while at < L - 4.9 and len(out) < (4 if b['k'] else 1):
            order = list(SHOPS if b['k'] else HOMES)
            if b['k']: rnd.shuffle(order); order.sort(key=lambda r: r in last)
            else:
                if rnd.random() < .45: order = [r for r in order if r not in (2, 3)] + [2, 3]
                elif rnd.random() < .5: order = [2, 3, 1, 0]
            hit = None
            for r in order:
                W = ROOMS[r][1]; spots = [at + W / 2, at + W / 2 + .25, L / 2, L - W / 2, *np.arange(at + W / 2, L - W / 2, .8)] if b['k'] else [L / 2, *np.arange(W / 2, L - W / 2 + .01, .4)]
                for s in spots:
                    if s < at + W / 2 - .001: continue
                    R = fits(b, k, i, float(s), r)
                    if R and not any(R.intersection(q).area > .1 for q in used): hit = (r, float(s), R); break
                if hit: break
            if not hit: break
            out.append([i, round(hit[1] * 100), hit[0]]); used.append(hit[2]); at = hit[1] + ROOMS[hit[0]][1] / 2; count[hit[0]] += 1
            if b['k']: last = [hit[0], *last[:2]]
    if out: b['r'] = out; full += 1
print('buildings with rooms', full, 'of', len(every), dict(zip([r[0] for r in ROOMS], count)))
data['rooms'] = [[r[0], *[round(v * 100) for v in (r[1], r[2])], r[3], round(r[4] * 100), round(r[5] * 100)] for r in ROOMS]
PATH.write_text(json.dumps(data, separators=(',', ':'))); print(PATH.stat().st_size // 1000, 'kB')
