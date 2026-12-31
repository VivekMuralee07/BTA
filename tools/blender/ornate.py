"""What makes the six big places look built rather than drawn: stonework, balconies, pipes and lamps outside, mouldings,
beams and curtains inside, and small things along bare walls. Called by plan.py and sites.py; numbers are final metres."""
import math
def setup(g): globals().update({k: v for k, v in g.items() if not k.startswith('__') and k not in globals()})
WINS = []
def clear(): WINS.clear()
def box_(ax, c, o, u0, u1, d0, d1, z0, z1, m, skip=''):  # d: how far out from the wall face on line c, which looks towards o
    a, b = sorted((c + o * d0, c + o * d1)); back = {('y', -1): 'b', ('y', 1): 'f', ('x', -1): 'r', ('x', 1): 'l'}[(ax, o)]; slab(*((u0, a, z0, u1, b, z1) if ax == 'y' else (a, u0, z0, b, u1, z1)), m, skip + (back if d0 <= 0 else ''))
def outside(ax, c, o, u0, u1, Z, lv, zt, doors, wins, above, H, L):
    S = P.get('style', 'plain'); B = lambda *a, **k: box_(ax, c, o, *a, **k); wins = sorted(wins); gaps = plan_cut(u0, u1, [(h[0] - 0.1, h[1] + 0.1) for h in doors + wins]); mids = [(a + b) / 2 for a, b in gaps if b - a > 0.95]
    ends = [u for u in (u0 + 0.28, u1 - 0.28) if not any(h[0] - 0.4 < u < h[1] + 0.4 for h in doors + wins)]
    if S in ('palace', 'hotel'):
        if lv == 0: [B(a, b, 0, 0.1, -0.3, 0.55, 'xtrim', 'd') for a, b in plan_cut(u0, u1, [(h[0] - 0.12, h[1] + 0.12) for h in doors])]
        B(u0, u1, 0, 0.12, Z + L - 0.36, Z + L - 0.2, 'xtrim'); B(u0, u1, 0, 0.18, Z + L - 0.2, Z + L - 0.1, 'xtrim')
        if not above or lv == 1: n = max(1, int((u1 - u0) / 0.62)); [B(u0 + (i + 0.5) * (u1 - u0) / n - 0.09, u0 + (i + 0.5) * (u1 - u0) / n + 0.09, 0.11, 0.3, zt - 0.24, zt - 0.02, 'xtrim', 'u') for i in range(n)]
        for u in ends + [m for m in mids if u0 + 1.2 < m < u1 - 1.2]:
            B(u - 0.24, u + 0.24, 0, 0.13, Z + (0.55 if lv == 0 else 0), Z + L - 0.36, 'xtrim', 'ud'); B(u - 0.3, u + 0.3, 0, 0.19, Z + L - 0.62, Z + L - 0.36, 'xtrim', 'u'); B(u - 0.3, u + 0.3, 0, 0.18, Z + (0.55 if lv == 0 else 0), Z + (0.85 if lv == 0 else 0.3), 'xtrim', 'd')
            if not above or lv == 1: B(u - 0.2, u + 0.2, -0.28, 0.1, zt + 0.12, zt + 0.62, 'xtrim', 'd'); B(u - 0.12, u + 0.12, -0.2, 0.02, zt + 0.62, zt + 0.95, 'xtrim', 'd')
        for k, h in enumerate(wins):
            a, b, w0, w1 = h; [B(q - 0.17, q, 0, 0.08, w0, w1, 'xtrim', 'ud') if q == a else B(q, q + 0.17, 0, 0.08, w0, w1, 'xtrim', 'ud') for q in (a, b)]; B(a - 0.24, b + 0.24, 0, 0.1, w1, w1 + 0.2, 'xtrim'); B(a - 0.34, b + 0.34, 0, 0.26, w1 + 0.2, w1 + 0.3, 'xtrim'); m = (a + b) / 2
            if S == 'palace':  # a little gable over each window
                q = [(a - 0.3, w1 + 0.3), (b + 0.3, w1 + 0.3), (m, w1 + 0.72), (m, w1 + 0.72)]; d = c + o * 0.16; at_ = (lambda u, zz, dd=d: (u, dd, zz)) if ax == 'y' else (lambda u, zz, dd=d: (dd, u, zz)); f = [at_(*p) for p in q]; quad(f if (ax == 'y') == (o < 0) else [f[1], f[0], f[2], f[3]], 'xtrim')
                for p, r in ((q[0], q[2]), (q[2], q[1])): g = [at_(*p), at_(*r), at_(*r, c), at_(*p, c)]; quad(g if (ax == 'y') == (o < 0) else g[::-1], 'xtrim')
            else: B(m - 0.12, m + 0.12, 0, 0.14, w1 + 0.02, w1 + 0.2, 'xtrim')
            [B(q - 0.06, q + 0.06, 0, 0.16, w0 - 0.36, w0 - 0.12, 'xtrim', 'u') for q in (a + 0.1, b - 0.1)]
            if lv == 1 and (S == 'hotel' or k % 2 == 0) and b - a > 1.3: balcony(ax, c, o, a - 0.5, b + 0.5, Z - 0.02)
    elif S == 'glass':
        for zz in ((Z + 0.55, Z + 0.67), (Z + 2.85, Z + 2.97)): [B(a, b, 0, 0.42, *zz, 'xtrim') for a, b in plan_cut(u0, u1, [(h[0] - 0.1, h[1] + 0.1) for h in doors if h[3] > zz[0]])]
        [B(u - 0.05, u + 0.05, 0, 0.36, Z + 0.67, Z + 2.85, 'xrail', 'ud') for u in ends + mids]; B(u0, u1, 0, 0.1, Z + L - 0.2, Z + L - 0.05, 'xrail')
    elif S == 'works':
        [B(u - 0.2, u + 0.2, 0, 0.16, Z - (0.3 if lv == 0 else 0), Z + L - 0.1, 'xwall', 'ud') for u in ends + mids]; B(u0, u1, 0, 0.14, Z + L - 0.3, Z + L - 0.1, 'xtrim')
        for k, h in enumerate(wins):
            a, b, w0, w1 = h; B(a - 0.15, b + 0.15, 0, 0.5, w1 + 0.1, w1 + 0.18, 'xtrim')
            if k % 3 == 1 and lv == 1: B(a + 0.1, a + 1.0, 0.05, 0.4, w0 - 0.72, w0 - 0.12, 'xtrim'); B(a + 0.18, a + 0.72, 0.4, 0.42, w0 - 0.66, w0 - 0.18, 'xrail')
        if mids: u = mids[0] + 0.34; B(u - 0.06, u + 0.06, 0.04, 0.16, Z - 0.3 if lv == 0 else Z, Z + L, 'xrail', 'ud')
    elif S == 'fort':
        [B(u - 0.55, u + 0.55, 0, 0.3, Z - 0.4 if lv == 0 else Z, Z + (L - 0.3 if lv == 0 else 1.2), 'xwall', 'd') for u in ends + mids[::2]]; B(u0, u1, 0, 0.14, Z + L - 0.28, Z + L - 0.05, 'xstone')
        if not above or lv == 1: n = max(1, int((u1 - u0) / 1.5)); [B(u0 + (i + 0.2) * (u1 - u0) / n, u0 + (i + 0.8) * (u1 - u0) / n, -0.3, 0, zt, zt + 0.55, 'xwall', 'd') for i in range(n)]
        for h in wins: a, b, w0, w1 = h; B(a - 0.2, b + 0.2, 0, 0.1, w1, w1 + 0.25, 'xstone'); B(a - 0.2, b + 0.2, 0, 0.14, w0 - 0.18, w0, 'xstone'); [B(*q, 0, 0.08, w0, w1, 'xstone', 'ud') for q in ((a - 0.2, a), (b, b + 0.2))]
    for h in doors:  # a frame, a roof over it and a lamp
        a, b, w0, w1 = h
        if S != 'plain': [B(*q, 0, 0.12, w0, w1, 'xtrim' if S != 'fort' else 'xstone', 'ud') for q in ((a - 0.18, a), (b, b + 0.18))]; B(a - 0.26, b + 0.26, 0, 0.16, w1, w1 + 0.22, 'xtrim' if S != 'fort' else 'xstone')
        if S in ('works', 'glass', 'hotel') and b - a < 2.6: B(a - 0.4, b + 0.4, 0, 1.1, w1 + 0.24, w1 + 0.34, 'xtrim')
        d = c + o * 0.1; x, y = (b + 0.55, d) if ax == 'y' else (d, b + 0.55); pbox(x - 0.09, y - 0.09, w0 + 2.0, x + 0.09, y + 0.09, w0 + 2.3, (1, 0.9, 0.68), 3)
def balcony(ax, c, o, a, b, zz):
    B = lambda *q, **k: box_(ax, c, o, *q, **k); B(a, b, 0, 0.95, zz - 0.14, zz, 'xtrim'); [B(q - 0.08, q + 0.08, 0, 0.7, zz - 0.42, zz - 0.14, 'xtrim', 'u') for q in (a + 0.25, b - 0.25)]; n = max(4, int((b - a) / 0.2)); B(a, b, 0.88, 0.94, zz + 0.84, zz + 0.9, 'xrail'); B(a, b, 0.89, 0.93, zz + 0.06, zz + 0.1, 'xrail')
    [B(a + (b - a) * i / n - 0.012, a + (b - a) * i / n + 0.012, 0.9, 0.924, zz, zz + 0.86, 'xrail', 'ud') for i in range(n + 1)]; [(B(q, q + 0.05, 0, 0.94, zz + 0.84, zz + 0.9, 'xrail'), [B(q + 0.01, q + 0.035, d, d + 0.024, zz, zz + 0.86, 'xrail', 'ud') for d in (0.2, 0.4, 0.6)]) for q in (a, b - 0.05)]
def drape(ax, c, look, u0, u1, z0, z1, col):  # half a pair of curtains
    n = 14; v = []; f = []; m = mat(f'p{col}None', col=col, rough=0.9)
    for i in range(n + 1): t = i / n; d = c + look * (0.13 + 0.045 * math.cos(t * n * 1.571)); u = u0 + (u1 - u0) * t; v += [(u, d, z0), (u, d, z1)] if ax == 'y' else [(d, u, z0), (d, u, z1)]
    for i in range(n): f.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
    if (ax == 'y') != (look < 0): f = [q[::-1] for q in f]
    o = mesh('drape', v, f, m); [setattr(q, 'use_smooth', True) for q in getattr(o.data, 'polygons', [])]
def inside_(ax, c, look, u0, u1, r, z0, Z, H, holes, wins, area):
    """One face of a room's wall: skirting, cornice, curtains, half pillars and a rail for pictures"""
    w = r['wall']; soft = w in ('cream', 'panel'); B = lambda *a, **k: box_(ax, c, look, *a, **k)
    if w in ('tiles', 'block') or u1 - u0 < 0.5: return
    base = 'panel' if soft or w == 'white' and P.get('style') != 'works' else 'frame'; top_ = 'white' if w != 'stone' else 'stone'; doors = [h for h in holes if h[2] <= z0 + 0.35]
    if not r.get('void'): [B(a, b, 0, 0.035, z0, z0 + (0.16 if soft else 0.1), base, 'd') for a, b in plan_cut(u0, u1, [(h[0] - 0.13, h[1] + 0.13) for h in doors]) if b - a > 0.15]
    if not (r.get('tall') and not r.get('void')) and w != 'conc': B(u0, u1, 0, 0.13, Z + H - 0.13, Z + H, top_, 'u'); soft and B(u0, u1, 0, 0.06, Z + H - 0.22, Z + H - 0.13, top_, 'u')
    for h in doors: [B(*q, 0, 0.05, h[2], h[3], 'frame', 'd') for q in ((h[0] - 0.12, h[0]), (h[1], h[1] + 0.12))]; B(h[0] - 0.16, h[1] + 0.16, 0, 0.07, h[3], h[3] + 0.14, 'frame')
    for h in wins:
        a, b, w0, w1 = h
        if soft and not r.get('void'):
            g = 0.32 * (b - a) / 1.5; col = P.get('cloth', (0.45, 0.12, 0.1)); [drape(ax, c, look, *q, max(z0 + 0.03, w0 - 0.7), w1 + 0.1, col) for q in ((a - 0.28, a + g), (b - g, b + 0.28))]; e = c + look * 0.13; pbox(*((a - 0.4, e - 0.02, w1 + 0.1, b + 0.4, e + 0.02, w1 + 0.14) if ax == 'y' else (e - 0.02, a - 0.4, w1 + 0.1, e + 0.02, b + 0.4, w1 + 0.14)), (0.62, 0.45, 0.18))
        else: B(a - 0.08, b + 0.08, 0, 0.1, w0 - 0.05, w0, 'frame')
    if soft and area > 110 and u1 - u0 > 4:  # the grand rooms
        n = max(1, round((u1 - u0) / 4.2))
        for i in range(1, n):
            u = u0 + (u1 - u0) * i / n
            if any(h[0] - 0.75 < u < h[1] + 0.75 for h in holes + wins): continue
            B(u - 0.22, u + 0.22, 0, 0.1, z0, Z + H - 0.13, w if w == 'panel' else 'white', 'ud'); B(u - 0.28, u + 0.28, 0, 0.15, Z + H - 0.42, Z + H - 0.13, 'white', 'u')
def beams(r, z1):  # a ceiling of timber or plaster beams in the better rooms
    x0, y0, x1, y1 = r['x0'], r['y0'], r['x1'], r['y1']
    if r['wall'] not in ('cream', 'panel', 'stone') or (x1 - x0) * (y1 - y0) < 90: return
    m = 'panel' if r['wall'] != 'cream' else 'white'; n = max(2, round((y1 - y0) / 3.6)); [slab(x0 + T_, y0 + (y1 - y0) * i / n - 0.12, z1 - 0.2, x1 - T_, y0 + (y1 - y0) * i / n + 0.12, z1, m, 'ulr') for i in range(1, n)]
    n = max(2, round((x1 - x0) / 5.4)); [slab(x0 + (x1 - x0) * i / n - 0.09, y0 + T_, z1 - 0.14, x0 + (x1 - x0) * i / n + 0.09, y1 - T_, z1, m, 'ufb') for i in range(1, n)]
T_ = 0.12

# --- Things along bare walls, so that the larger rooms do not look empty
def console(col, k):
    pbox(-0.7, -0.4, 0.74, 0.7, -0.03, 0.79, DARK); [pbox(a * 0.62 - 0.03, b, 0, a * 0.62 + 0.03, b + 0.06, 0.74, DARK) for a in (-1, 1) for b in (-0.37, -0.12)]; pbox(-0.62, -0.36, 0.6, 0.62, -0.06, 0.74, WOOD)
    if k % 2: pcyl(0.35, -0.21, 0.79, 0.82, 0.08, BRASS, 12); pcyl(0.35, -0.21, 0.82, 1.1, 0.014, BRASS, 6); pcyl(0.35, -0.21, 1.08, 1.32, 0.17, (0.95, 0.85, 0.62), 14, 0.1, 1.2)
    else: pcyl(0.3, -0.21, 0.79, 1.12, 0.1, (0.2, 0.36, 0.45), 14, 0.07); pcyl(0.3, -0.21, 1.12, 1.2, 0.07, (0.2, 0.36, 0.45), 14, 0.1)
    pbox(-0.45, -0.3, 0.79, -0.15, -0.12, 0.86, (0.4, 0.14, 0.1)); pbox(-0.42, -0.29, 0.86, -0.18, -0.13, 0.91, (0.15, 0.25, 0.35))
def settee(col): pbox(-0.75, -0.55, 0.32, 0.75, -0.08, 0.45, col); [pbox(a * 0.68 - 0.03, b, 0, a * 0.68 + 0.03, b + 0.06, 0.32, DARK) for a in (-1, 1) for b in (-0.53, -0.14)]; pbox(-0.75, -0.08, 0.32, 0.75, -0.03, 0.95, col); [pbox(a * 0.75 - 0.03, -0.55, 0.45, a * 0.75 + 0.03, -0.05, 0.62, DARK) for a in (-1, 1)]
def armour(): pbox(-0.25, -0.3, 0, 0.25, -0.05, 0.9, (0.8, 0.77, 0.7)); pbox(-0.3, -0.33, 0.9, 0.3, -0.02, 0.96, (0.86, 0.83, 0.76)); pcyl(0, -0.18, 0.96, 1.12, 0.09, BRASS, 12, 0.05); pcyl(0, -0.18, 1.12, 1.42, 0.05, BRASS, 14, 0.17)
def notice(k): c = ((0.2, 0.35, 0.5), (0.5, 0.3, 0.15), (0.2, 0.4, 0.28))[k % 3]; pbox(-0.7, -0.03, 1.25, 0.7, 0, 2.05, c); [pbox(-0.6 + i * 0.42, -0.036, 1.36 + (i * 7 % 3) * 0.05, -0.28 + i * 0.42, -0.03, 1.85, (0.93, 0.92, 0.87)) for i in range(3)]
def redbox(): pbox(-0.18, -0.16, 0.9, 0.18, -0.01, 1.5, (0.7, 0.08, 0.06)); pcyl(0.45, -0.12, 0.25, 0.75, 0.085, (0.72, 0.09, 0.06), 12); pcyl(0.45, -0.12, 0.75, 0.84, 0.03, BLACK, 8)
def cooler(): pbox(-0.17, -0.38, 0, 0.17, -0.04, 1.0, (0.88, 0.9, 0.92)); pcyl(0, -0.21, 1.0, 1.36, 0.14, (0.45, 0.7, 0.85), 14)
def bin_(c): pcyl(0, -0.25, 0, 0.62, 0.17, c, 14, 0.2)
def stack(): [pbox(-0.55 + (k % 2) * 0.12, -0.75, k * 0.44, 0.35 + (k % 2) * 0.12, -0.06, k * 0.44 + 0.42, ((0.45, 0.36, 0.22), (0.38, 0.42, 0.3), (0.5, 0.4, 0.26))[k]) for k in range(R.choice((2, 3)))]
def pipes(h): [pcyl(x, -0.1, 0, h, 0.045, c, 10) for x, c in ((-0.15, (0.6, 0.62, 0.64)), (0, (0.62, 0.3, 0.12)), (0.15, (0.6, 0.62, 0.64)))]; pcyl(0, 1.2, -0.24, -0.14, 0.12, (0.75, 0.1, 0.06), 14, axis='y')
def dress(ROOMS, PTS, inside):
    n = 0; H = P['L'] - 0.3
    for r in ROOMS.values():
        if r.get('open') or r['id'] == 'quay': continue
        lv = r['lv']; Z = z(lv); w = r['wall']; soft = w in ('cream', 'panel'); area = (r['x1'] - r['x0']) * (r['y1'] - r['y0']); want = min(14, int(area / 13)); spots_ = []
        for ax, c, a, b, look, turn in (('y', r['y0'], r['x0'], r['x1'], 1, 180), ('y', r['y1'], r['x0'], r['x1'], -1, 0), ('x', r['x0'], r['y0'], r['y1'], 1, 90), ('x', r['x1'], r['y0'], r['y1'], -1, -90)):
            k = max(1, int((b - a - 1.2) / 1.7)); spots_ += [(ax, c, a + 0.6 + (b - a - 1.2) * (i + 0.5) / k, look, turn) for i in range(k)]
        R.shuffle(spots_); used = []; k = 0
        for ax, c, u, look, turn in spots_:
            if k >= want: break
            f = c + look * T_; x, y = (u, f) if ax == 'y' else (f, u); X, Y = (u, f + look * 0.5) if ax == 'y' else (f + look * 0.5, u)
            if any(math.hypot(x - a, y - b) < 2.6 for a, b in used) or any(d_[0] == ax and abs(d_[1] - c) < 0.5 and d_[2] in (lv, 9) and d_[3] - 1.35 < u < d_[4] + 1.35 for d_ in WINS if d_[5]): continue
            win = any(d_[0] == ax and abs(d_[1] - c) < 0.5 and d_[2] == lv and d_[3] - 1.0 < u < d_[4] + 1.0 for d_ in WINS if not d_[5])
            if any(q[2] == lv and math.hypot(q[0] - X, -q[1] - Y) < 1.35 for q in PTS.values()) or any(s['x0'] - 1.2 < X < s['x1'] + 1.2 and s['y0'] - 1.2 < Y < s['y1'] + 1.2 for s in STAIRS if r['id'] in (s['a'], s['b'])): continue
            A_, B_ = (u, f + look * 0.95) if ax == 'y' else (f + look * 0.95, u); tight = inside(A_, B_, lv, 0.8) or inside(*((u - 0.75, f + look * 0.3) if ax == 'y' else (f + look * 0.3, u - 0.75)), lv, 0.12) or inside(*((u + 0.75, f + look * 0.3) if ax == 'y' else (f + look * 0.3, u + 0.75)), lv, 0.12)
            if tight:  # only something flat on the wall
                if not win and k < want and w not in ('tiles', 'panel') and not inside(X, Y, lv, 0.1): (picture_(1 + k % 3, x, y - 0 + (0.02 * look if ax == 'y' else 0), Z + 2.0, turn, 1.0) if soft or w == 'stone' else at(x, y, turn, Z, lambda: notice(k))); used.append((x, y)); k += 1
                continue
            def big(fn, d=0.45, ww=1.4): at(x, y, turn, Z, fn); fx, fy = (x, y + look * d / 2) if ax == 'y' else (x + look * d / 2, y); foot(fx, fy, turn, ww, d, 0.9, lv)
            j = R.random(); col = P.get('cloth', (0.45, 0.12, 0.1)); narrow = min(r['x1'] - r['x0'], r['y1'] - r['y0']) < 5
            if soft or w == 'stone':
                if narrow or win: big(armour, 0.35, 0.6) if j < 0.5 or narrow else M('potted_plant_02', X, Y, 40 * k, lv, 0.3, 1, want=1.4) if j < 0.75 else big(lambda: settee(col), 0.6, 1.5)
                elif j < 0.45: big(lambda: console(col, k), 0.45, 1.4); picture_(1 + k % 3, x, y, Z + 1.95, turn, 0.9)
                elif j < 0.75: big(lambda: settee(col), 0.6, 1.5); picture_(1 + k % 3, x, y, Z + 2.0, turn, 1.1)
                else: big(armour, 0.35, 0.6)
            elif w in ('tiles',): big(lambda: bin_((0.75, 0.77, 0.78)), 0.4, 0.4) if j < 0.5 else big(redbox, 0.25, 0.8)
            else:
                if narrow: at(x, y, turn, Z, (lambda: notice(k)) if not win and j < 0.5 else redbox)
                elif j < 0.3 and r['zone'] != 'public': big(stack, 0.7, 1.1)
                elif j < 0.5: big(lambda: settee((0.3, 0.38, 0.45)), 0.6, 1.5); None if win else at(x, y, turn, Z, lambda: notice(k))
                elif j < 0.65: big(cooler, 0.4, 0.4)
                elif j < 0.8 and not win: at(x, y, turn, Z, lambda: pipes(H if not (r.get('tall') and lv == 0) else H))
                else: big(lambda: bin_((0.2, 0.3, 0.26)), 0.4, 0.4)
            used.append((x, y)); k += 1; n += 1
        if soft and r['floor'] in ('wood', 'marble', 'check') and area > 45 and not any(q[1] == lv and r['x0'] < q[2] < r['x1'] and r['y0'] < q[3] < r['y1'] for q in RUGS):
            mx, my = (r['x0'] + r['x1']) / 2, (r['y0'] + r['y1']) / 2; wx, wy = (r['x1'] - r['x0']) * 0.3, (r['y1'] - r['y0']) * 0.3
            if not any(s['x0'] < mx + wx and s['x1'] > mx - wx and s['y0'] < my + wy and s['y1'] > my - wy for s in STAIRS if r['id'] in (s['a'], s['b'])): c = P.get('cloth', (0.45, 0.12, 0.1)); flat(mx - wx, my - wy, mx + wx, my + wy, tuple(v * 0.8 + 0.03 for v in c), z=Z + 0.012)
    print('dressed with', n)
RUGS = []
def topiary(k): pcyl(0, 0, 0, 0.42, 0.34, (0.62, 0.36, 0.24), 14, 0.42); [pcyl(0, 0, a, b, r_, (0.1, 0.24, 0.08), 14, r2) for a, b, r_, r2 in (((0.42, 1.9, 0.5, 0.06),) if k % 2 else ((0.42, 1.0, 0.5, 0.42), (1.0, 1.5, 0.36, 0.28), (1.5, 1.9, 0.22, 0.1)))]
def seat(): pbox(-0.9, -0.25, 0.42, 0.9, 0.22, 0.48, (0.5, 0.34, 0.2)); pbox(-0.9, 0.2, 0.55, 0.9, 0.25, 0.95, (0.5, 0.34, 0.2)); [pbox(a * 0.75 - 0.06, -0.22, 0, a * 0.75 + 0.06, 0.25, 0.42 if a else 0, (0.16, 0.17, 0.18)) for a in (-1, 1)]
def flowers(k): c = ((0.75, 0.12, 0.16), (0.85, 0.6, 0.1), (0.7, 0.3, 0.55))[k % 3]; pcyl(0, 0, 0, 0.28, 1.25, (0.72, 0.68, 0.6), 20); pcyl(0, 0, 0.28, 0.42, 1.1, (0.12, 0.26, 0.09), 20, 0.8); [pcyl(math.cos(a) * d, math.sin(a) * d, 0.36, 0.52, 0.1, c, 6, 0.05) for i in range(16) for a, d in ((i * 2.4, 0.2 + 0.055 * i),)]
def barrier(): pbox(-1.2, -0.28, 0, 1.2, 0.28, 0.25, (0.62, 0.62, 0.6)); pbox(-1.2, -0.12, 0.25, 1.2, 0.12, 0.95, (0.66, 0.66, 0.64)); [pbox(-1.0 + i * 0.7, -0.125, 0.6, -0.65 + i * 0.7, 0.125, 0.8, (0.75, 0.55, 0.08)) for i in range(3)]
def pile(): [pbox(a - 0.5, b - 0.4, q, a + 0.5, b + 0.4, q + 0.75, c) for a, b, q, c in ((-0.55, 0, 0, (0.42, 0.34, 0.2)), (0.55, 0.1, 0, (0.36, 0.38, 0.26)), (0, 0.05, 0.76, (0.46, 0.37, 0.22)))]
def jar(k): c = (0.55, 0.3, 0.18); pcyl(0, 0, 0, 0.45, 0.24, c, 14, 0.4); pcyl(0, 0, 0.45, 0.8, 0.4, c, 14, 0.2); pcyl(0, 0, 0.8, 0.92, 0.2, c, 14, 0.26)
def fill(W, D, PTS, CARS, inside, house, green):
    """Grounds: things to look at, and to hide behind"""
    name = NAME.split('_')[0]; n = 0; used = []; paths = [q for q, m in ARCH if m in ('gravel', 'asph') and abs(q[0][2] - q[2][2]) < 0.01 and q[0][2] < 0.2] if green else []
    for k in range(900):
        if n >= 46: break
        x, y = R.uniform(-W + 3, W - 3), R.uniform(9, D - 3)
        if abs(x) < 7.5 and y < D * 0.45 or any(math.hypot(x - a, y - b) < 6.5 for a, b in used) or any(q[2] == 0 and math.hypot(q[0] - x, -q[1] - y) < 3.2 for q in PTS.values()) or any(math.hypot(c[1] - x, -c[2] - y) < 5.5 for c in CARS) or any(a - 2.4 < x < c + 2.4 and b - 2.4 < y < d + 2.4 for a, b, c, d in house) or inside(x, y, 0, 2.1) or any(min(p[0] for p in q) - 1.2 < x < max(p[0] for p in q) + 1.2 and min(p[1] for p in q) - 1.2 < y < max(p[1] for p in q) + 1.2 for q in paths): continue
        used.append((x, y)); n += 1; j = R.random(); f = R.choice((0, 90, 180, 270))
        if name in ('palace', 'hotel', 'lab'):
            if j < 0.4: at(x, y, 0, 0, lambda: topiary(k)); roundl(x, y, 0.45, 1.6)
            elif j < 0.65: at(x, y, 0, 0, lambda: flowers(k)); roundl(x, y, 1.25, 0.5)
            elif j < 0.8: at(x, y, f, 0, seat); foot(x, y, f, 1.8, 0.55, 0.9, 0)
            else: TREES.append([round(x, 1), round(-y, 1), round(R.uniform(0.7, 1.0), 2), k % 2])
        elif name == 'fort':
            if j < 0.45: at(x, y, 0, 0, lambda: jar(k)); roundl(x, y, 0.42, 0.9)
            elif j < 0.75: at(x, y, f, 0, pile); foot(x, y, f, 2.1, 1.0, 1.4, 0)
            else: TREES.append([round(x, 1), round(-y, 1), 0.8, k % 2])
        elif j < 0.5: at(x, y, f, 0, pile); foot(x, y, f, 2.1, 1.0, 1.4, 0)
        elif j < 0.8: at(x, y, f, 0, barrier); foot(x, y, f, 2.4, 0.56, 1.0, 0)
        else: drum(x, y); drum(x + 0.7, y + 0.1, c=(0.12, 0.25, 0.45))
    print('grounds with', n)
