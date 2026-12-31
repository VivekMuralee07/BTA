"""Builds a big place from its floor plan: rooms as rectangles on two storeys, with doors, windows, stairs, galleries and
terraces. Used by sites.py through venue.py. x to the right and y inwards as seen from the gate, metres."""
import math, ornate
def setup(g): globals().update({k: v for k, v in g.items() if not k.startswith('__') and k not in globals()})
T, E = 0.12, 0.3; ROOMS, PTS, TREES, LOCKS, YARDS, STAIRS, CAMS, CARS = {}, {}, [], [], [], [], [], []; P = dict(L=4.0)
def z(lv): return P['L'] * lv
def pt(name, x, y, face=0, lv=0): PTS[name] = [round(x, 2), round(-y, 2), lv, round(math.radians(face), 3)]
def room(id, name, lv, x0, y0, x1, y1, floor='tile', wall='white', zone='public', **k): ROOMS[id] = dict(id=id, name=name, lv=lv, x0=x0, y0=y0, x1=x1, y1=y1, floor=floor, wall=wall, zone=zone, **k); pt(id, (x0 + x1) / 2, (y0 + y1) / 2, 0, lv)
def yard(name, zone, x0, y0, x1, y1): YARDS.append([name, zone, x0, -y1, x1, -y0])  # outside: what kind of ground this is; later ones win
def solidl(x0, y0, x1, y1, h=2.0, lv=0): SOLID.append(['p', [[x0, -y0], [x1, -y0], [x1, -y1], [x0, -y1]], h, lv])
def fencel(x0, y0, x1, y1, h=2.0, lv=0): SOLID.append(['p', [[x0, -y0], [x1, -y1]], h, lv])
def roundl(x, y, r, h=1.0, lv=0): SOLID.append(['c', x, -y, r, h, lv])
DOORS = []
def door(a, b, at, w=1.6, h=2.35, lock=None, id=None): DOORS.append(dict(a=a, b=b, at=at, w=w, h=h, lock=lock, id=id or f'{a}-{b}'))
def stairs2(x0, y0, x1, y1, way, a, b, rail=True, mat_='tread', side='white'):
    """A flight inside the rectangle, rising the given way: n, s, e or w. a: the room below, b: the one above"""
    STAIRS.append(dict(x0=x0, y0=y0, x1=x1, y1=y1, way=way, a=a, b=b, rail=rail, mat=mat_, side=side))
SIDES = dict(s=lambda r: ('y', r['y0'], r['x0'], r['x1'], 1), n=lambda r: ('y', r['y1'], r['x0'], r['x1'], -1), w=lambda r: ('x', r['x0'], r['y0'], r['y1'], 1), e=lambda r: ('x', r['x1'], r['y0'], r['y1'], -1))
def cut(a, b, holes):  # what is left of a to b
    out = [(a, b)]
    for p, q in holes: out = [s for u, v in out for s in ((u, min(v, p)), (max(u, q), v)) if s[1] - s[0] > 1e-3]
    return out
def rects(r, holes):  # a rectangle less some others
    xs = sorted({r[0], r[2], *[min(max(h[i], r[0]), r[2]) for h in holes for i in (0, 2)]}); ys = sorted({r[1], r[3], *[min(max(h[i], r[1]), r[3]) for h in holes for i in (1, 3)]}); out = []
    for c, d in zip(ys, ys[1:]):
        run = None
        for a, b in zip(xs, xs[1:]):
            if any(h[0] < (a + b) / 2 < h[2] and h[1] < (c + d) / 2 < h[3] for h in holes): run = None; continue
            if run: run[2] = b
            else: run = [a, c, b, d]; out.append(run)
    return out
def up(r, zz, m, step=8):  # a floor in pieces, so that its light is fine enough
    x0, y0, x1, y1 = r; quad([(x0, y0, zz), (x1, y0, zz), (x1, y1, zz), (x0, y1, zz)], m)
def down(r, zz, m): x0, y0, x1, y1 = r; quad([(x0, y1, zz), (x1, y1, zz), (x1, y0, zz), (x0, y0, zz)], m)
def face(ax, c, u0, u1, look, z0, z1, m, holes=()):
    """A wall face on the line x=c or y=c, looking towards growing (1) or falling (-1) coordinates"""
    flip = (look < 0) if ax == 'y' else (look > 0); a, b = (u1, u0) if flip else (u0, u1); hs = [([u1 - h[1], u1 - h[0], h[2], h[3]] if flip else [h[0] - u0, h[1] - u0, h[2], h[3]]) for h in holes]
    (wallrun(a, c, b, c, z0, z1, m, hs) if ax == 'y' else wallrun(c, a, c, b, z0, z1, m, hs))
def jamb(ax, c0, c1, h, m, sill=True):
    """The inside of an opening between the lines c0 and c1"""
    u0, u1, z0, z1 = h; pt_ = (lambda u, c, zz: (u, c, zz)) if ax == 'y' else (lambda u, c, zz: (c, u, zz)); f = 1 if ax == 'y' else -1
    def q(p): quad(p if f > 0 else p[::-1], m)
    q([pt_(u0, c1, z0), pt_(u0, c0, z0), pt_(u0, c0, z1), pt_(u0, c1, z1)]); q([pt_(u1, c0, z0), pt_(u1, c1, z0), pt_(u1, c1, z1), pt_(u1, c0, z1)]); q([pt_(u0, c1, z1), pt_(u0, c0, z1), pt_(u1, c0, z1), pt_(u1, c1, z1)][::-1])
    if sill: q([pt_(u0, c0, z0), pt_(u1, c0, z0), pt_(u1, c1, z0), pt_(u0, c1, z0)])
def railing(ax, c, u0, u1, zz, col=(0.3, 0.2, 0.12), h=0.95):
    n = max(1, round((u1 - u0) / 0.9)); at = (lambda u: (u, c)) if ax == 'y' else (lambda u: (c, u))
    for i in range(n + 1): x, y = at(u0 + (u1 - u0) * i / n); pcyl(x, y, zz, zz + h, 0.03, col, 6)
    (x0, y0), (x1, y1) = at(u0), at(u1); pbox(min(x0, x1) - 0.035, min(y0, y1) - 0.035, zz + h, max(x0, x1) + 0.035, max(y0, y1) + 0.035, zz + h + 0.06, col); pbox(min(x0, x1) - 0.015, min(y0, y1) - 0.015, zz + h * 0.45, max(x0, x1) + 0.015, max(y0, y1) + 0.015, zz + h * 0.45 + 0.03, col)
def build(xwall='xwall', xtrim='xtrim', xroof='xroof', frame='frame', bars=False, sun=3.0, top=0.8, cornice=True):
    L = P['L']; H = L - 0.3; full = dict(ROOMS)
    for r in list(ROOMS.values()):
        if r.get('tall'): full[r['id'] + '^'] = {**r, 'id': r['id'] + '^', 'lv': 1, 'void': 1}
    inv = lambda g: any(v.get('void') and v['x0'] - 1e-3 <= g['x0'] and v['x1'] + 1e-3 >= g['x1'] and v['y0'] - 1e-3 <= g['y0'] and v['y1'] + 1e-3 >= g['y1'] for v in full.values() if v is not g)
    for s in STAIRS: s['r'] = (s['x0'], s['y0'], s['x1'], s['y1'])
    open_ = lambda r: r.get('open')
    # --- every stretch of wall, with who is on either side of it
    for lv in (0, 1):
        here = [r for r in full.values() if r['lv'] == lv]; lines = {}
        for r in here:
            for s, f in SIDES.items(): ax, c, u0, u1, look = f(r); lines.setdefault((ax, round(c, 3)), []).append((u0, u1, look, r, s))
        for (ax, c), S in lines.items():
            cuts = sorted({round(u, 3) for a, b, *_ in S for u in (a, b)}); ds = []
            for d in DOORS:
                ra = full[d['a']]
                if ra['lv'] != lv: continue
                side = d['b'] if d['b'] in SIDES else next((s for s, f in SIDES.items() if d['b'] in full and any((lambda g: g[0] == f(ra)[0] and abs(g[1] - f(ra)[1]) < 1e-3 and g[4] != f(ra)[4] and g[2] < d['at'] < g[3])(h(full[d['b']])) for h in SIDES.values())), None)
                assert side, d
                if (SIDES[side](ra)[0], round(SIDES[side](ra)[1], 3)) == (ax, c): ds.append(d)
            for u0, u1 in zip(cuts, cuts[1:]):
                m = (u0 + u1) / 2; on = {1: [], -1: []}
                for a, b, look, r, s in S:
                    if a < m < b: on[look].append((r, s))
                pick = lambda q: sorted(q, key=lambda o: 1 if o[0].get('void') else 0)[0] if q else None
                A, B = pick(on[1]), pick(on[-1])  # A lies towards growing coordinates, B towards falling
                if not A and not B: continue
                R_ = [q for q in (A, B) if q and not open_(q[0])]; Op = [q for q in (A, B) if q and open_(q[0])]; my = [d for d in ds if u0 - 1e-3 <= d['at'] - d['w'] / 2 and d['at'] + d['w'] / 2 <= u1 + 1e-3]; Z = z(lv)
                if any(q and q[1] in q[0].get('rail', '') for q in (A, B)):  # the edge of a gallery
                    for a, b in cut(u0, u1, [(d['at'] - d['w'] / 2, d['at'] + d['w'] / 2) for d in my]): railing(ax, c, a, b, Z, P.get('railcol', (0.3, 0.2, 0.12))); fencel(*((a, c, b, c) if ax == 'y' else (c, a, c, b)), 1.0, lv)
                    face(ax, c, u0, u1, -1 if A and A[1] in A[0].get('rail', '') else 1, Z - 0.3, Z, 'white'); continue
                if not R_:  # a terrace against nothing, or two terraces
                    if len(Op) == 1:
                        q, s = Op[0]; look = 1 if q is (A and A[0]) else -1; hs = [[d['at'] - d['w'] / 2, d['at'] + d['w'] / 2, Z - 1, Z + 9] for d in my]
                        for a, b in cut(u0, u1, [(h[0], h[1]) for h in hs]): face(ax, c + look * 0.25, a, b, look, Z, Z + 0.95, xwall); face(ax, c, a, b, -look, Z, Z + 0.95, xwall); (up((a, min(c, c + look * 0.25), b, max(c, c + look * 0.25)), Z + 0.95, xtrim) if ax == 'y' else up((min(c, c + look * 0.25), a, max(c, c + look * 0.25), b), Z + 0.95, xtrim)); [jamb(ax, *sorted((c, c + look * 0.25)), [b, b + 0.001, Z, Z + 0.95], xwall, False) for b in ()]; k = c + look * 0.12; fencel(*((a, k, b, k) if ax == 'y' else (k, a, k, b)), 1.0, lv); q.get('base') is None or None
                        if q.get('base'): face(ax, c, u0, u1, -look, -0.4 if not q.get('hull') else -q['hull'], Z, q.get('mass', xwall)); [fencel(*((a, c, b, c) if ax == 'y' else (c, a, c, b)), 5, 0) for a, b in cut(u0, u1, [])]
                    continue
                outer = len(R_) == 1; holes = [[d['at'] - d['w'] / 2, d['at'] + d['w'] / 2, Z, Z + d['h']] for d in my]; wins = []
                if outer and R_[0][0].get('win', 1) and u1 - u0 > 2.2:
                    r = R_[0][0]; ww, w0, w1 = r.get('window', P.get('window', (1.5, 0.9, 2.75))); n = max(1, int((u1 - u0 - 0.6) / P.get('every', 3.2)))
                    for i in range(n):
                        g = u0 + (u1 - u0) * (i + 0.5) / n
                        if any(abs(g - d['at']) < d['w'] / 2 + ww / 2 + 0.35 for d in my) or any(st['b' if lv else 'a'] == r['id'].strip('^') and (st['x0'] if ax == 'y' else st['y0']) - 0.3 < g < (st['x1'] if ax == 'y' else st['y1']) + 0.3 and min(abs((st['y0'] if ax == 'y' else st['x0']) - c), abs((st['y1'] if ax == 'y' else st['x1']) - c)) < 1.2 for st in STAIRS): continue
                        wins.append([g - ww / 2, g + ww / 2, Z + w0, Z + min(w1, H - 0.2)])
                for q, look in ((A, 1), (B, -1)):
                    if q and not open_(q[0]): r = q[0]; ornate.inside_(ax, c + look * T, look, u0 + T, u1 - T, r, Z - 0.3 if r.get('void') else Z, Z, H, holes, wins, (r['x1'] - r['x0']) * (r['y1'] - r['y0']))
                ornate.WINS.extend([(ax, c, lv, h[0], h[1], h in holes) for h in holes + wins])
                look_out = -1 if A and not open_(A[0]) else 1  # where the outside is, for an outer wall
                for q, look in ((A, 1), (B, -1)):
                    if not q or open_(q[0]): continue
                    r = q[0]; z0 = Z - 0.3 if r.get('void') else Z; hs = [[h[0], h[1], (z0 if h in holes else h[2]), h[3]] for h in holes + wins]; a, b = u0, u1; k = 1.05 if r.get('dado') and not r.get('void') else 0
                    a0 = a + T if any(abs(x[0] - a) < 1e-3 and x[3] is r for x in S) else a; b0 = b - T if any(abs(x[1] - b) < 1e-3 and x[3] is r for x in S) else b
                    if k: face(ax, c + look * T, a0, b0, look, z0, z0 + k, r['dado'], [[h[0], h[1], h[2], min(h[3], z0 + k)] for h in hs if h[2] < z0 + k])
                    face(ax, c + look * T, a0, b0, look, z0 + k, Z + H, r['wall'], [[h[0], h[1], max(h[2], z0 + k), h[3]] for h in hs])
                    if r.get('tall') and not r.get('void'): pass
                if outer:
                    r = R_[0][0]; o = look_out; ends = [E if not any(abs(x[1] - u0) < 1e-3 and x[2] == -o and not open_(x[3]) for x in S) else 0, E if not any(abs(x[0] - u1) < 1e-3 and x[2] == -o and not open_(x[3]) for x in S) else 0]
                    above = lv == 1 or any(q['lv'] == 1 and not open_(q) and q['x0'] < (m if ax == 'y' else c - o * 0.5) < q['x1'] and q['y0'] < (c - o * 0.5 if ax == 'y' else m) < q['y1'] for q in full.values()); zt = Z + L + (0 if above and lv == 0 else top)
                    face(ax, c + o * E, u0 - ends[0], u1 + ends[1], o, Z - (0.4 if lv == 0 else 0), zt, r.get('xwall', xwall), holes + wins)
                    if not (above and lv == 0): face(ax, c, u0, u1, -o, Z + L, zt, r.get('xwall', xwall)); g = (u0 - ends[0], min(c, c + o * (E + 0.12)), u1 + ends[1], max(c, c + o * (E + 0.12))); g = g if ax == 'y' else (g[1], g[0], g[3], g[2]); slab(g[0], g[1], zt, g[2], g[3], zt + 0.12, xtrim) if cornice else up(g, zt, xtrim)
                    for h in holes + wins: jamb(ax, *sorted((c - o * T, c + o * E)), h, frame)
                    ornate.outside(ax, c + o * E, o, u0 - ends[0], u1 + ends[1], Z, lv, zt, holes, wins, above, H, L)
                    for h in wins:
                        y = c + o * 0.1; glass(*((h[0], y, h[2], h[1], y, h[3]) if ax == 'y' else (y, h[0], h[2], y, h[1], h[3]))); a, b = h[0], h[1]
                        for v in ([a + 0.03, (a + b) / 2, b - 0.03] if not bars else [a + (b - a) * i / 6 for i in range(7)]): (slab(v - 0.03, y - 0.03, h[2], v + 0.03, y + 0.03, h[3], xtrim, 'ud') if ax == 'y' else slab(y - 0.03, v - 0.03, h[2], y + 0.03, v + 0.03, h[3], xtrim, 'ud'))
                        if cornice: k0, k1 = sorted((c + o * E, c + o * (E + 0.12))); (slab(a - 0.15, k0, h[2] - 0.12, b + 0.15, k1, h[2], xtrim) if ax == 'y' else slab(k0, a - 0.15, h[2] - 0.12, k1, b + 0.15, h[2], xtrim))
                else:
                    for h in holes: jamb(ax, c - T, c + T, h, frame)
                for a, b in cut(u0, u1, [(h[0], h[1]) for h in holes]): 
                    w0, w1 = (c - T, c + T) if not outer else sorted((c - look_out * T, c + look_out * E)); part = [(g[0], g[1], g[2] - Z) for g in wins if a <= g[0] and g[1] <= b]
                    for g0, g1, hh in part + [(p_, q_, 6) for p_, q_ in cut(a, b, [(g[0], g[1]) for g in part])]: solidl(*((g0, w0, g1, w1) if ax == 'y' else (w0, g0, w1, g1)), hh, lv)  # you can see, and shoot, through a window
                for d in my:
                    if d['lock']: LOCKS.append(dict(id=d['id'], lock=d['lock'], ax=ax, c=c, u0=d['at'] - d['w'] / 2, u1=d['at'] + d['w'] / 2, h=d['h'], lv=lv, name=ROOMS[d['a']]['name']))
    # --- floors, ceilings, roofs, lamps
    for r in full.values():
        lv = r['lv']; Z = z(lv); box_ = (r['x0'], r['y0'], r['x1'], r['y1']); inn = box_ if open_(r) else tuple(v + s * T for v, s in zip(box_, (1, 1, -1, -1))); holes = [s['r'] for s in STAIRS if s['b'] == r['id']]; gal = lv == 1 and not r.get('void') and inv(r)
        if not r.get('void'):
            for q in rects(box_ if gal else inn, holes if lv else []): up(q, Z + (0.02 if open_(r) and lv == 0 else 0), r['floor'])
        for d in DOORS:
            if d['a'] == r['id'] and not r.get('void'):
                for ax, c, u0, u1, look in [f(r) for s, f in SIDES.items() if d['b'] == s or (d['b'] in full and any(abs(g(full[d['b']])[1] - f(r)[1]) < 1e-3 and g(full[d['b']])[0] == f(r)[0] and g(full[d['b']])[4] != f(r)[4] for g in SIDES.values()))]:
                    if not u0 < d['at'] < u1: continue
                    a, b = d['at'] - d['w'] / 2, d['at'] + d['w'] / 2; k = sorted((c + look * T, c - look * (T if d['b'] in full and not open_(full[d['b']]) else E))); up((a, k[0], b, k[1]) if ax == 'y' else (k[0], a, k[1], b), Z + 0.001, r['floor'])
        if gal: [down(q, Z - 0.3, 'ceil') for q in [box_]]
        if not open_(r) and not (r.get('tall') and lv == 0) and not gal: ornate.beams(r, Z + H); [down(q, Z + H, r.get('ceil', 'ceil')) for q in rects(inn, [s['r'] for s in STAIRS if s['a'] == r['id']] if lv == 0 else [])]
        if not open_(r) and (lv == 1 or not any(q['lv'] == 1 for q in full.values())) or (not open_(r) and lv == 0):
            for q in rects(box_, [(v['x0'], v['y0'], v['x1'], v['y1']) for v in full.values() if v['lv'] == 1] if lv == 0 else []): up(q, Z + L + 0.04, xroof)
        if not open_(r) and not gal and not (r.get('tall') and lv == 0):
            wx, wy = r['x1'] - r['x0'], r['y1'] - r['y0']; nx, ny = max(1, round(wx / 6)), max(1, round(wy / 6)); W = r.get('watts', P.get('watts', 9)) * wx * wy / (nx * ny) * (2.2 if r.get('void') else 1); col = r.get('light', P.get('light', (1, 0.88, 0.72)))
            for i in range(nx):
                for j in range(ny):
                    x, y = r['x0'] + wx * (i + 0.5) / nx, r['y0'] + wy * (j + 0.5) / ny
                    if any(s['x0'] - 0.3 < x < s['x1'] + 0.3 and s['y0'] - 0.3 < y < s['y1'] + 0.3 for s in STAIRS if s['b'] == r['id']) or r.get('dark'): continue
                    lamp(x, y, Z + H - 0.12, W, min(1.4, wx / nx * 0.4), col)
                    if not r.get('nolamp'): (pbox(x - 0.6, y - 0.09, Z + H - 0.05, x + 0.6, y + 0.09, Z + H - 0.01, (0.94, 0.97, 1), 6) if P.get('tubes') else pcyl(x, y, Z + H - 0.05, Z + H - 0.01, 0.2, (1, 0.94, 0.82), 16, emit=5))
    for s in STAIRS:
        x0, y0, x1, y1 = s['r']; ns = s['way'] in 'ns'; n = max(18, min(26, round(((y1 - y0) if ns else (x1 - x0)) / 0.36))); a, b = (y0, y1) if ns else (x0, x1); a, b = (a, b) if s['way'] in 'ne' else (b, a); st = (b - a) / n
        for k in range(n):
            u, v = sorted((a + k * st, a + (k + 1) * st)); zz = (k + 1) * L / n; f = s['way']; low = 's' if f == 'n' else 'n' if f == 's' else 'w' if f == 'e' else 'e'; key = dict(s='f', n='b', w='l', e='r')
            g = (x0, u, x1, v) if ns else (u, y0, v, y1); slab(g[0], g[1], max(0, zz - 0.4), g[2], g[3], zz, s['mat'], 'd' + ''.join(key[q] for q in key if q != low and q in ('ns' if ns else 'ew')))
        for c in ((x0, x1) if ns else (y0, y1)):
            for lv in (0, 1): fencel(*((c, y0, c, y1) if ns else (x0, c, x1, c)), 3, lv)
            if s['rail']:
                pts = 7; LL = math.hypot(b - a, L)
                for k in range(pts + 1): q = a + (b - a) * k / pts; x, y = (c, q) if ns else (q, c); pcyl(x, y, L * k / pts, L * k / pts + 0.95, 0.025, P.get('railcol', (0.3, 0.2, 0.12)), 6)
                o = pbox(-0.03, -LL / 2, -0.03, 0.03, LL / 2, 0.03, P.get('railcol', (0.3, 0.2, 0.12))); o.location = ((c, (a + b) / 2, L / 2 + 0.95) if ns else ((a + b) / 2, c, L / 2 + 0.95)); t = math.atan2(L, abs(b - a)); o.rotation_euler = (t if b > a else -t, 0, 0) if ns else (0, 0, 0)
                if not ns: o.rotation_euler = (Matrix.Rotation(-math.pi / 2 if b > a else math.pi / 2, 3, 'Z') @ Matrix.Rotation(t, 3, 'X')).to_euler()
                over = ROOMS[s['b']]
                if not any(v.get('void') and v['x0'] <= x0 and v['x1'] >= x1 and v['y0'] <= min(y0, y1) and v['y1'] >= min(y1, y0) + 1 and v['id'] != s['b'] for v in full.values()): railing('x' if ns else 'y', c, *sorted((a, b)), L, P.get('railcol', (0.3, 0.2, 0.12)))
        lo, hi = (a, b); g = lambda q: (x0, q, x1, q) if ns else (q, y0, q, y1); fencel(*g(hi), 3, 0); fencel(*g(lo), 3, 1); over = ROOMS[s['b']]
        if over['x0'] < (x0 + x1) / 2 < over['x1'] and over['y0'] < (y0 + y1) / 2 < over['y1']: railing('y' if ns else 'x', lo, *((x0, x1) if ns else (y0, y1)), L, P.get('railcol', (0.3, 0.2, 0.12)))
    if sun: o = bpy.data.lights.new('sun', 'SUN'); o.energy = sun; o.angle = 0.03; o.color = (1, 0.9, 0.76); q = link(bpy.data.objects.new('sun', o)); q.rotation_euler = (0.75, 0.35, 0)
def info(W, D, eye, **k):
    L = P['L']; ramps = [[s['x0'], -s['y1'], s['x1'], -s['y0'], 'nsew'.index(s['way'])] for s in STAIRS]
    return dict(w=W, d=D, h=2 * L, eye=eye, L=L, rooms=[[r['id'], r['name'], r['lv'], r['x0'], -r['y1'], r['x1'], -r['y0'], r['zone'], 1 if r.get('open') else 0, 1 if r.get('tall') else 0] for r in ROOMS.values()], yards=YARDS, ramps=ramps, pts=PTS, trees=TREES, locks=LOCKS, cams=CAMS, cars=CARS, **k)
def clear(): ornate.clear(); [q.clear() for q in (ROOMS, PTS, TREES, LOCKS, YARDS, STAIRS, DOORS, CAMS, CARS)]
