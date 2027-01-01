# Chooses a room for the houses of the wider city, and where its front door goes. The rooms are those of the first neighbourhood (tools/interiors.py).
# Each house gets r = [[edge, cm along it from its left end to the middle of the room, which kind], ...]. Somebody has to be able to walk there from the road.
import math, random
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.geometry import Polygon
from shapely.strtree import STRtree
# name, width, depth, storeys, middle of the door from the middle of the front, half width of the door
BASE = {'home1': (5, 6, 1, -1.2, .57), 'home2': (7, 8.5, 1, -2.2, .57), 'duplex1': (6, 8, 2, 1.7, .57), 'duplex2': (8, 9.5, 2, -2.7, .57), 'kirana': (5, 6, 1, 0, 1.2), 'salon': (5, 6, 1, 1.4, .7), 'cafe': (7, 8.5, 1, 0, .8), 'boutique': (7, 8.5, 2, 0, .9), 'office': (8, 9.5, 1, -2.6, .7), 'gadgets': (5, 6, 1, -1.2, .7)}
# What else fits behind the same doorway, and how often
ALSO = {'kirana': [('pharmacy', .3)], 'gadgets': [('arcade', .22)], 'cafe': [('darshini', .36), ('jewels', .14)], 'boutique': [('gym', .2)], 'office': [('clinic', .16), ('police', .03)]}
KINDS = list(BASE) + [n for l in ALSO.values() for n, _ in l]; SAME = {n: b for b, l in ALSO.items() for n, _ in l}; HOMES, SHOPS = ['duplex2', 'duplex1', 'home2', 'home1'], ['boutique', 'office', 'cafe', 'kirana', 'salon', 'gadgets']; Q, STEP, RIM = 5, 40000, 6000

def frame(b, i, s):
    f = b['p']; n = len(f) // 2; j = (i + 1) % n; a = (f[2 * i] / 100, f[2 * i + 1] / 100); c = (f[2 * j] / 100, f[2 * j + 1] / 100); L = math.hypot(a[0] - c[0], a[1] - c[1]) or 1e-6; u = ((a[0] - c[0]) / L, (a[1] - c[1]) / L)
    return (c[0] + u[0] * s, c[1] + u[1] * s), u, (-u[1], u[0]), L
def standing(W, X, Z, solid):
    """Where somebody can stand, reached from a road, in one block with a rim: True/False every 20 cm"""
    N = (STEP + 2 * RIM) * Q // 100; x0, z0 = X - RIM, Z - RIM; im = Image.new('1', (N, N), 0); d = ImageDraw.Draw(im); g = lambda x, z: ((x - x0) * Q / 100, (z - z0) * Q / 100); near = lambda x, z: x0 - 900 < x < x0 + STEP + 2 * RIM + 900 and z0 - 900 < z < z0 + STEP + 2 * RIM + 900
    line = lambda l, half: d.line([g(l[k], l[k + 1]) for k in range(0, len(l) - 1, 2)], 1, round(2 * (half + .28) * Q))
    def disc(x, z, r): c = g(x, z); r = (r + .28) * Q; d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], 1)
    lo, hi = lambda v: v // 10000, lambda v: (v + STEP + 2 * RIM) // 10000; T = [W[i, j] for i in range(lo(x0) - 1, hi(x0) + 2) for j in range(lo(z0) - 1, hi(z0) + 2) if (i, j) in W]
    for t in T:
        for b in t['build']: d.polygon([g(b['p'][k], b['p'][k + 1]) for k in range(0, len(b['p']), 2)], 1); line([*b['p'], b['p'][0], b['p'][1]], 0)
        for r in t['water']: d.polygon([g(q[0], q[1]) for q in zip(r[0][::2], r[0][1::2])] if isinstance(r[0], list) else [g(q[0], q[1]) for q in zip(r[::2], r[1::2])], 1)
        for l in t['wall']: line(l[1:], .05)
        for l in t['fence'] + t.get('bank', []): line(l, .03)
        for x, z, s, _ in t['tree']: disc(x, z, .24 * s)
        for x, z, *_ in t['prop']: disc(x, z, .75)
        for x, z, *_ in t['park']: disc(x, z, .9)
    for x, z in solid['poles']:
        if near(x, z): disc(x, z, .14)
    for x, z in solid['posts']:
        if near(x, z): disc(x, z, 1)
    for l in solid['lines']:
        if any(near(l[k], l[k + 1]) for k in range(0, len(l) - 1, 2)): line(l, .1)
    lab, n = ndimage.label(~np.array(im)); start = {}
    for t in T:
        for l in t['kerb']:
            for k in range(0, len(l) - 1, 2):
                u, v = g(l[k], l[k + 1])
                if 0 <= u < N and 0 <= v < N: q = lab[int(v), int(u)]; start[q] = start.get(q, 0) + 1
    start.pop(0, None); return lab == max(start, key=start.get) if start else np.zeros((N, N), bool), x0, z0
def choose(W, solid, say=print):
    """W: the squares by (i, j). solid: poles and lines (cm) that nobody walks through"""
    every = [b for k in sorted(W) for b in W[k]['build']]; polys = [Polygon(list(zip(*[iter(v / 100 for v in b['p'])] * 2))).buffer(0) for b in every]; tree = STRtree(polys); wide = [p.buffer(.12) for p in polys]; blocks = {}
    for q, b in enumerate(every): b.pop('r', None); blocks.setdefault((b['p'][0] // STEP, b['p'][1] // STEP), []).append(q)
    count = dict.fromkeys(KINDS, 0); full = shops = 0; last = [None] * 3
    for (I, J), mine in sorted(blocks.items()):
        ok, x0, z0 = standing(W, I * STEP, J * STEP, solid)
        def free(x, z): i, j = int((x * 100 - x0) * Q / 100), int((z * 100 - z0) * Q / 100); return 0 <= i < ok.shape[1] and 0 <= j < ok.shape[0] and ok[j, i]
        def fits(b, k, i, s, room):
            w, dp, F, dx, hw = BASE[room]
            if b['f'] < F: return None
            m, u, o, L = frame(b, i, s)
            if s < w / 2 - .01 or s > L - w / 2 + .01: return None
            d = (m[0] + u[0] * dx, m[1] + u[1] * dx)
            if not all(free(d[0] + o[0] * e, d[1] + o[1] * e) for e in (.6, 1.0)): return None
            R = Polygon([(m[0] + u[0] * x - o[0] * y, m[1] + u[1] * x - o[1] * y) for x, y in ((-w / 2, 0), (w / 2, 0), (w / 2, dp), (-w / 2, dp))])
            return R if wide[k].contains(R) and not any(q != k and polys[q].intersection(R).area > .3 for q in tree.query(R)) else None
        for k in mine:
            b = every[k]; rnd = random.Random(b['s'] * 7 + 3); out, used = [], []; faces = [i for i, e in enumerate(b['e']) if e == 1] or ([] if b['k'] else [i for i, e in enumerate(b['e']) if e == 0]); shops += b['k'] > 0
            # A home whose street side is too narrow or blocked has its door at the side
            for i in faces + ([] if b['k'] else [i for i, e in enumerate(b['e']) if e == 0 and i not in faces]):
                if out and i not in faces: break
                L = frame(b, i, 0)[3]; at = 0.0
                while at < L - 4.9 and len(out) < (4 if b['k'] else 1):
                    order = list(SHOPS if b['k'] else HOMES)
                    if b['k']: rnd.shuffle(order); order.sort(key=lambda r: r in last)
                    elif rnd.random() < .45: order = ['home2', 'home1', 'duplex2', 'duplex1']
                    elif rnd.random() < .5: order = ['duplex1', 'duplex2', 'home2', 'home1']
                    hit = None
                    for r in order:
                        w = BASE[r][0]; spots = [at + w / 2, at + w / 2 + .25, L / 2, L - w / 2, *np.arange(at + w / 2, L - w / 2, .8)] if b['k'] else [L / 2, *np.arange(w / 2, L - w / 2 + .01, .4)]
                        for s in spots:
                            if s < at + w / 2 - .001: continue
                            R = fits(b, k, i, float(s), r)
                            if R and not any(R.intersection(q).area > .1 for q in used): hit = (r, float(s), R); break
                        if hit: break
                    if not hit: break
                    r = hit[0]; x = rnd.random(); name = r
                    for n, share in ALSO.get(r, []):
                        if x < share: name = n; break
                        x -= share
                    out.append([i, round(hit[1] * 100), KINDS.index(name)]); used.append(hit[2]); at = hit[1] + BASE[r][0] / 2; count[name] += 1
                    if b['k']: last = [r, *last[:2]]
            if out: b['r'] = sorted(out); full += 1
    say('houses with rooms', full, 'of', len(every), count); return count
