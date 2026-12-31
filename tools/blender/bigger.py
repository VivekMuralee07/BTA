"""Makes the six big places bigger. Walls, lawns, hedges, stairs and yards are stretched K times; furniture keeps its true
size and its distance from the wall it stands against; the spots where people stand go with the thing they stand at.
sites.py hands wrapped versions of its helpers to the plans, so these can go on using the old, smaller numbers."""
import math, functools
K = 1.4; ON, DEEP, OUTDOOR = False, 0, False; GROUPS, NAMED, SHEDS = [], [], []
RIGID = 'sofas chair dining_ books shelf hide lockers desk_ screens racks bunk labbench plant pillar bar boxes drum bath basin kitchen bed rail fridge picture_ M model at foot lounger deskset together'.split(); SOLO = 'light_ pond hut dome tower tent box40 generator lamp'.split()
def setup(g): globals().update({k: v for k, v in g.items() if not k.startswith('__') and k not in globals()})
def counts(): return [len(scene().objects), len(ARCH), len(SOLID), len(SPOTS), len(SIGNS), len(CAMS)]
def scene(): return bpy.context.scene.collection
def wrap(fn, kind):
    @functools.wraps(fn)
    def w(*a, **k):
        global DEEP
        if not ON or DEEP: return fn(*a, **k)
        DEEP += 1; n = counts()
        try: r = fn(*a, **k)
        finally: DEEP -= 1
        m = counts(); obs = list(scene().objects)[n[0]:m[0]] if m[0] > n[0] else []
        G = dict(kind=kind, obs=[o for o in obs if not o.name.startswith('arch')], arch=list(range(n[1], m[1])), solid=list(range(n[2], m[2])), spots=list(range(n[3], m[3])), signs=list(range(n[4], m[4])), cams=list(range(n[5], m[5])))
        if kind == 'any': G['kind'] = 'wall' if G['arch'] and SURF[ARCH[G['arch'][0]][1]]['ext'] else 'rigid'
        GROUPS.append(G); return r
    return w
def together(fn): return fn()  # several things that belong to each other
def install(*mods):
    """Puts the wrapped helpers into the modules that hold the plans"""
    import plan; s = mods[0]; globals().update({k: getattr(plan, k) for k in ("ROOMS", "PTS", "TREES", "DOORS", "CAMS", "CARS", "SIDES", "z")})
    for name in RIGID + SOLO:
        for m in mods:
            if name in vars(m): vars(m)[name] = wrap(vars(m)[name], 'solo' if name in SOLO else 'rigid')
    for m in mods + (plan,):
        for name, kind in dict(slab='any', quad='full', up='full', down='full', pbox='rigid', pcyl='rigid', solidl='solid', fencel='solid', roundl='rigid', sign='solo', cam='solo', spot='rigid', flat='rug', rug='rug', mesh='rigid').items():
            if name in vars(m): vars(m)[name] = wrap(vars(m)[name], kind)
    plan0 = {n: vars(plan)[n] for n in ('room', 'door', 'stairs2', 'yard', 'pt', 'build', 'info')}
    def room(id, name, lv, x0, y0, x1, y1, *a, **k): plan0['room'](id, name, lv, x0 * K, y0 * K, x1 * K, y1 * K, *a, **k)
    def door(a, b, at, w=1.6, *r, **k): plan0['door'](a, b, at * K, w * (1.2 if w > 2.2 else 1), *r, **k)
    def stairs2(x0, y0, x1, y1, *a, **k): plan0['stairs2'](x0 * K, y0 * K, x1 * K, y1 * K, *a, **k)
    def yard(n, z_, *q): plan0['yard'](n, z_, *[v * K for v in q])
    def pt(name, *a, **k): plan0['pt'](name, *a, **k); NAMED.append(name) if ON else None
    def shed(x0, y0, x1, y1, *a, **k): SHEDS.append((x0 + 0.2, y0 + 0.2, x1 - 0.2, y1 - 0.2)); SHED(x0, y0, x1, y1, *a, **k)
    SHED = s.shed
    def build(*a, **k): globals().update(ON=False); plan0['build'](*a, **k); globals().update(ON=True)
    def start(*a, **k): globals().update(ON=NAME.endswith('_out'), OUTDOOR=NAME.endswith('_out')); START(*a, **k)
    START = s.start
    def info(W, D, eye, px=8, size=3072, **k): globals().update(ON=False); move(); globals().update(SIZE=((W - 4) * K, (D - 4) * K)); s.dress() if not OUTDOOR else s.fill(); return plan0['info'](W * K, D * K, tuple(v * (K if i < 2 else 1) for i, v in enumerate(eye)), px=30, size=2560, big=K, **k)
    for m in mods: vars(m).update(room=room, door=door, stairs2=stairs2, yard=yard, pt=pt, shed=shed, build=build, start=start, info=info)
def bounds(G):
    P = [p for i in G['arch'] for p in ARCH[i][0]]
    for o in G['obs']: P += [o.matrix_basis @ V(c) for c in o.bound_box] if o.type == 'MESH' else [o.location]
    lv = None
    for i in G['solid']:
        q = SOLID[i]; h = 0.0
        if q[0] == 'p': c = q[1]; lv = q[3] if len(q) > 3 else 0; P += [(x, -y, z(lv) + d) for x, y in c for d in (0.05, 0.3)]
        else: lv = q[5] if len(q) > 5 else 0; P += [(q[1] + a * q[3], -q[2] + b * q[3], z(lv) + d) for a in (-1, 1) for b in (-1, 1) for d in (0.05, 0.3)]
    if not P: P = [(SPOTS[i]['x'], -SPOTS[i]['z'], z(SPOTS[i].get('lv', 0)) + 0.1) for i in G['spots']] + [(SIGNS[i]['x'], -SIGNS[i]['z'], SIGNS[i]['y']) for i in G['signs']] + [(CAMS[i][0], -CAMS[i][1], CAMS[i][2]) for i in G['cams']]
    return [min(p[i] for p in P) for i in range(3)] + [max(p[i] for p in P) for i in range(3)], lv
def rooms_(lv): return [(r['x0'] / K, r['y0'] / K, r['x1'] / K, r['y1'] / K) for r in ROOMS.values() if r['lv'] == lv] + (SHEDS if lv == 0 else [])
def lay(c0, c1, a, b, near=0.9):  # how far to move something from c0 to c1 along a room from a to b
    if a is None: return (c0 + c1) / 2 * (K - 1)
    l, r = c0 - a, b - c1
    if min(l, r) < near: return a * (K - 1) if l <= r else b * (K - 1)
    return (c0 + c1) / 2 * (K - 1)
def where(x, y, lv):
    q = [r for r in rooms_(lv) if r[0] - 0.05 <= x <= r[2] + 0.05 and r[1] - 0.05 <= y <= r[3] + 0.05]; return min(q, key=lambda r: (r[2] - r[0]) * (r[3] - r[1])) if q else (None,) * 4
def shift(G, f):
    """Moves everything in a group by a function of x and y"""
    for i in G['arch']: p, n = ARCH[i]; ARCH[i] = ([(*f(q[0], q[1]), q[2]) for q in p], n)
    for o in G['obs']:
        if G.get('stretch') and o.type == 'MESH': x, y, zz = o.location; X, Y = f(x, y); o.matrix_basis = Matrix.Translation((X, Y, 0)) @ Matrix.Diagonal((K, K, 1, 1)) @ Matrix.Translation((-x, -y, 0)) @ o.matrix_basis
        else: X, Y = f(o.location[0], o.location[1]); o.location = (X, Y, o.location[2])
    for i in G['solid']:
        q = SOLID[i]
        if q[0] == 'p': q[1] = [[a, -b] for a, b in (f(x, -y) for x, y in q[1])]
        else: x, y = f(q[1], -q[2]); q[1], q[2] = x, -y; q[3] *= K if G.get('stretch') else 1
    for i in G['spots']: s = SPOTS[i]; x, y = f(s['x'], -s['z']); s['x'], s['z'] = x, -y
    for i in G['signs']: s = SIGNS[i]; x, y = f(s['x'], -s['z']); s['x'], s['z'] = x, -y; s['w'] *= 1.15; s['h'] *= 1.15
    for i in G['cams']: c = CAMS[i]; x, y = f(c[0], -c[1]); c[0], c[1] = round(x, 2), round(-y, 2)
def move():
    L = z(1); bpy.context.view_layer.update()
    for G in GROUPS: G['b'], G['l'] = bounds(G)
    mov = [G for G in GROUPS if G['kind'] in ('rigid', 'solid')]; up = list(range(len(mov)))
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    big = lambda b: max(b[3] - b[0], b[4] - b[1]) > 14
    for i, A in enumerate(mov):  # things that touch belong together
        a = A['b']
        for j in range(i):
            b = mov[j]['b']
            if a[0] - 0.1 < b[3] and b[0] - 0.1 < a[3] and a[1] - 0.1 < b[4] and b[1] - 0.1 < a[4] and a[2] - 0.25 < b[5] and b[2] - 0.25 < a[5] and not (A['kind'] == 'solid' == mov[j]['kind']): up[root(i)] = root(j)
    sets = {}
    for i, G in enumerate(mov): sets.setdefault(root(i), []).append(G)
    keep = []  # where things were and how far they went, for the people beside them
    for S in list(sets.values()) + [[G] for G in GROUPS if G['kind'] not in ('rigid', 'solid')]:
        b = [min(G['b'][i] for G in S) for i in range(3)] + [max(G['b'][i] for G in S) for i in range(3, 6)]; k = S[0]['kind']; cx, cy = (b[0] + b[3]) / 2, (b[1] + b[4]) / 2; lone = all(G['kind'] == 'solid' for G in S); lv = next((G['l'] for G in S if G['l'] is not None), None)
        if lv is None: lv = 1 if b[2] > L - 0.6 and where(cx, cy, 1)[0] is not None else 0
        if k in ('full', 'rug'):
            for G in S: G['stretch'] = 1; shift(G, lambda x, y: (x * K, y * K))
            continue
        if k == 'wall' or lone:
            for G in S:
                b = G['b']; sx, sy = b[3] - b[0] > 1.6, b[4] - b[1] > 1.6; cx, cy = (b[0] + b[3]) / 2 * (K - 1), (b[1] + b[4]) / 2 * (K - 1); shift(G, lambda x, y: (x * K if sx else x + cx, y * K if sy else y + cy))
            continue
        if OUTDOOR and k != 'solo' and max(b[3] - b[0], b[4] - b[1]) > 9:
            for G in S: G['stretch'] = 1; shift(G, lambda x, y: (x * K, y * K))
            continue
        r = where(cx, cy, lv); dx, dy = lay(b[0], b[3], r[0], r[2]), lay(b[1], b[4], r[1], r[3])
        for G in S: shift(G, lambda x, y: (x + dx, y + dy))
        if b[5] - b[2] > 0.06 and not (len(S) == 1 and S[0]['obs'] and S[0]['obs'][0].type == 'LIGHT') and b[2] - z(lv) < 2.3: keep.append((b, lv, dx, dy))
    for c in CARS: s, q = abs(math.sin(c[3])), abs(math.cos(c[3])); w, d = 1.0 * q + 2.4 * s, 2.4 * q + 1.0 * s; dx, dy = c[1] * (K - 1), -c[2] * (K - 1); keep.append(([c[1] - w, -c[2] - d, 0, c[1] + w, -c[2] + d, 1.4], 0, dx, dy)); c[1] += dx; c[2] -= dy
    for n in dict.fromkeys(NAMED):
        q = PTS[n]; x, y, lv = q[0], -q[1], q[2]; best = min(((math.hypot(max(b[0] - x, 0, x - b[3]), max(b[1] - y, 0, y - b[4])), dx, dy) for b, l, dx, dy in keep if l == lv), default=(9, 0, 0)); r = where(x, y, lv)
        dx, dy = best[1:] if best[0] < 1.7 else (lay(x, x, r[0], r[2], 1.0), lay(y, y, r[1], r[3], 1.0)); q[0], q[1] = round(x + dx, 2), round(-(y + dy), 2)
    for t in TREES: t[0] = round(t[0] * K, 1); t[1] = round(t[1] * K, 1)
    check()
def inside(x, y, lv, m=0.0):  # is something solid here?
    for q in SOLID:
        l = q[-1] if len(q) > (3 if q[0] == 'p' else 5) else 0
        if l != lv: continue
        if q[0] == 'c': hit = math.hypot(x - q[1], y + q[2]) < q[3] + m
        else:
            c = q[1]
            if len(c) == 2: (a, b), (c_, d) = c; b, d = -b, -d; t = max(0, min(1, ((x - a) * (c_ - a) + (y - b) * (d - b)) / max(1e-6, (c_ - a) ** 2 + (d - b) ** 2))); hit = math.hypot(x - a - t * (c_ - a), y - b - t * (d - b)) < m
            else: X, Y = [p[0] for p in c], [-p[1] for p in c]; hit = math.hypot(max(min(X) - x, 0, x - max(X)), max(min(Y) - y, 0, y - max(Y))) <= m
        if hit: return q
def check():
    for n in dict.fromkeys(NAMED):
        x, y, lv, _ = PTS[n]; q = inside(x, -y, lv, 0.22)
        if q: print('CHECK point', n, (x, -y, lv), 'is in', q)
    for d in DOORS:
        r = ROOMS[d['a']]; s = next(((ax, c) for s, (ax, c, u0, u1, look) in ((s, f(r)) for s, f in SIDES.items()) if u0 < d['at'] < u1 and (s == d['b'] or d['b'] in ROOMS and any(abs(g(ROOMS[d['b']])[1] - c) < 1e-3 and g(ROOMS[d['b']])[0] == ax and g(ROOMS[d['b']])[4] != look for g in SIDES.values()))), None)
        if not s: continue
        for o in (-0.95, 0.95):
            x, y = (d['at'], s[1] + o) if s[0] == 'y' else (s[1] + o, d['at']); q = inside(x, y, r['lv'], 0.3)
            if q: print('CHECK door', d['id'], (round(x, 1), round(y, 1), r['lv']), 'blocked by', q)
