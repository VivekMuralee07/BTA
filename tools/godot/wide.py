"""The rest of the city, for the app only: Ulsoor, MG Road, Cubbon Park and Vidhana Soudha, west of
Indiranagar, from data/wide.json.gz (OpenStreetMap and Google Open Buildings through Overture Maps).
Writes godot/data/wide.json in the shape of map.json. country.py turns that into what the app reads.
Roads carry on with the numbers the town already uses, so that traffic and the way-finder see one city.
Needs: pip install shapely numpy"""
import gzip, json, math, random, time
from collections import defaultdict
from pathlib import Path
import shapely, lanes
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union
ROOT = Path(__file__).resolve().parents[2]; RAW = json.loads(gzip.decompress((ROOT / 'data/wide.json.gz').read_bytes())); OLD = json.loads((ROOT / 'godot/data/map.json').read_text())
LON, LAT = 77.64129, 12.97022; KX = 111320 * math.cos(math.radians(LAT)); KZ = 110620; TILE = 100; T0 = time.time()
WIDTH = {'primary': 9.6, 'secondary': 8.8, 'tertiary': 8.0, 'residential': 6.4, 'living_street': 5.0, 'unclassified': 6.0, 'service': 3.8, 'trunk': 9.6}
ONEWAY = {'primary': 9.6, 'secondary': 8.4, 'tertiary': 6.6, 'residential': 5.4, 'trunk': 9.6}
FOOT = {'primary': 3.4, 'secondary': 3.0, 'tertiary': 2.4, 'residential': 1.5, 'living_street': 0.9, 'unclassified': 1.2, 'service': 0.6, 'trunk': 3.4}
BIG, MAIN = ('primary', 'secondary', 'trunk'), ('primary', 'secondary', 'tertiary', 'trunk')
def say(*a): print(f'{time.time() - T0:5.0f}s', *a, flush=True)
def geom(r): return shapely.transform(shapely.from_wkt(r['wkt']), lambda a: (a - [LON, LAT]) * [KX, -KZ])
def parts(g, kind): return [] if g is None or g.is_empty else [g] if g.geom_type == kind else [x for p in getattr(g, 'geoms', []) for x in parts(p, kind)]
polys = lambda g: parts(g, 'Polygon')
lines = lambda g: parts(g, 'LineString')
flat = lambda cs: [round(v * 100) for c in cs for v in c[:2]]
key = lambda c: (round(c[0], 1), round(c[1], 1))
rnd = random.Random(560001)
def cut(g, size=100):
    """A big shape in small squares, so that questions about it are quick."""
    x0, z0, x1, z1 = g.bounds; o = []
    def go(g, x0, z0, x1, z1):
        if g.is_empty: return
        if max(x1 - x0, z1 - z0) <= size: o.extend(p for p in polys(g) if p.area > 1e-4); return
        if x1 - x0 > z1 - z0: m = (x0 + x1) / 2; go(shapely.clip_by_rect(g, x0, z0, m, z1), x0, z0, m, z1); go(shapely.clip_by_rect(g, m, z0, x1, z1), m, z0, x1, z1)
        else: m = (z0 + z1) / 2; go(shapely.clip_by_rect(g, x0, z0, x1, m), x0, z0, x1, m); go(shapely.clip_by_rect(g, x0, m, x1, z1), x0, m, x1, z1)
    go(g, x0, z0, x1, z1); return o
class Fast:
    """A shape that can be asked about quickly."""
    def __init__(s, g): s.p = cut(g) if g is not None and not g.is_empty else []; s.t = STRtree(s.p)
    def hits(s, g): return len(s.t.query(g, 'intersects')) > 0
    def near(s, g): return [s.p[i] for i in s.t.query(g, 'intersects')]
    def dist(s, g): return s.p[s.t.nearest(g)].distance(g) if s.p else 1e9

old_region = Polygon(list(zip(OLD['bounds'][::2], OLD['bounds'][1::2]))); old_region = shapely.transform(old_region, lambda a: a / 100); old_outer = old_region.buffer(45)
W = box(-5950, -2060, -560, 600); land = max(polys(W.difference(old_outer)), key=lambda p: p.area); wide = land.buffer(1); say('new ground', round(land.area / 1e6, 2), 'km2')
# --- Roads
roads = []
for r in RAW['segment']:
    if r.get('class') not in WIDTH or r.get('subtype') != 'road': continue
    g = geom(r)
    if g.geom_type != 'LineString' or g.length < .5 or not g.intersects(W): continue
    acc = [a for a in r.get('access_restrictions') or [] if a.get('access_type') == 'denied' and (a.get('when') or {}).get('heading')]
    if any('is_tunnel' in (f.get('values') or []) for f in r.get('road_flags') or []) and r['class'] not in MAIN: continue
    roads.append(dict(name=r['name'] or '', cls=r['class'], g=g, one=bool(acc), ban=acc[0]['when']['heading'] if acc else None))
raw_b = []
GONE = {'Vidhana Soudha': 'soudha', 'Vikasa Soudha': 'soudha2', 'Karnataka High Court': 'court', 'Sree Kanteerava Outdoor Stadium': 'track', 'Sree Kanteerava Indoor Stadium': 'dome', 'CSI Holy Trinity Church': 'church', 'State Central Library': 'library'}
TALL = {'Public Utility Building': 24, 'Vishweshwariah Towers': 22}
marked = [('cricket', next(q for r in RAW['land_use'] if r['name'] == 'M Chinnaswamy Stadium' for q in polys(geom(r))))]; tower = unary_union([geom(r) for r in RAW['land_use'] if r['name'] == 'UB City'])
for r in RAW['building']:
    for g in polys(geom(r).buffer(0)):
        g = Polygon(g.exterior).simplify(.25)
        if g.area < 14 or not g.intersects(land) or not land.contains(g.centroid): continue
        if r['name'] in GONE: marked.append((GONE[r['name']], g)); continue
        raw_b.append((r, g))
for n, g in marked: q = g.minimum_rotated_rectangle.exterior.coords; e = max(((math.dist(a, b), math.atan2(b[0] - a[0], b[1] - a[1])) for a, b in zip(q, q[1:]))); say('landmark', n, [round(v) for v in g.bounds], round(g.area), 'long side', round(e[0]), 'turned', round(e[1], 3))
say(len(raw_b), 'buildings in the picture'); btree = STRtree([g for _, g in raw_b])
near = []
for r in roads:
    g = r['g'].intersection(W); g = max(lines(g), key=lambda l: l.length, default=None)
    if g is None: continue
    r['g'] = g; want = (ONEWAY if r['one'] else WIDTH).get(r['cls'], WIDTH[r['cls']]); n = max(3, int(g.length / 6)); room = sorted(btree.geometries[btree.nearest(p)].distance(p) for p in (g.interpolate((i + .5) / n, normalized=True) for i in range(n)))
    r['w'] = max(min(want, 7) if r['cls'] in BIG else 5.8 if r['cls'] == 'tertiary' else 3.4 if r['cls'] != 'service' else 2.8, min(want, 2 * room[len(room) // 6] - 1.4)); r['shape'] = g.buffer(r['w'] / 2, 5); near.append(r)
say('roads', len(near)); raw_a = unary_union([r['shape'] for r in near]); closed = raw_a.buffer(3.2, 3).buffer(-3.2, 3); medians, fill = [], []
major = Fast(unary_union([r['g'] for r in near if r['one'] and r['cls'] in MAIN]).buffer(6)); gaps = polys(closed.difference(raw_a))
for p in gaps:
    core = p.buffer(-.28, 2).buffer(.2, 2); medians += [q for q in polys(core) if q.area > 9 and q.length > 22 and major.hits(q)]; fill.append(p)
for p in polys(closed): fill += [Polygon(h) for h in p.interiors if Polygon(h).area < 40]
asphalt = unary_union([closed, *fill]).simplify(.08); medians = [q for m in medians for q in polys(m.simplify(.1).intersection(land))]; A = Fast(asphalt); say('asphalt', round(asphalt.area / 1e4), 'ha, medians', len(medians))
water = [p for r in RAW['water'] for p in polys(geom(r).buffer(0)) if r.get('class') not in ('sea', 'drain', 'stream') and 1500 < p.area < 1e7 and p.area > .9 * p.length ** 2 / 60 and land.contains(p.centroid)]
isles = [Polygon(h) for p in water for h in p.interiors if Polygon(h).area > 60]; water = [p.simplify(.6) for p in polys(unary_union(water).difference(asphalt.buffer(4)).buffer(-.5).buffer(.5)) if p.area > 1000]; lake = unary_union(water); say('water', [round(p.area) for p in water])
B = []; keep = Fast(asphalt.buffer(.5)); wet = Fast(lake.buffer(1.5)); landmarks = Fast(unary_union([g.buffer(3 if n == 'cricket' else 9) for n, g in marked]))
for r, g in raw_b:
    if wet.hits(g) or landmarks.hits(g): continue
    q = keep.near(g)
    if q:
        c = max(polys(g.difference(unary_union(q))), key=lambda p: p.area, default=None)
        if c is None or c.area < .45 * g.area or c.area < 14: continue
        g = Polygon(c.exterior).simplify(.25)
    if g.is_valid and g.geom_type == 'Polygon': B.append((r, shapely.orient_polygons(g)))
btree = STRtree([g for _, g in B]); all_b = unary_union([g for _, g in B]); HB = Fast(all_b); say('buildings', len(B))
foot = unary_union([r['g'].buffer(r['w'] / 2 + FOOT[r['cls']], 5) for r in near]).buffer(.8, 3).buffer(-.8, 3).difference(asphalt).difference(all_b.buffer(.05)).difference(lake.buffer(1)).buffer(-.15).buffer(.15, 2).simplify(.06); foot = foot.intersection(land); FT = Fast(foot.buffer(.3)); say('footpaths')
GREEN = {'park', 'pitch', 'playground', 'recreation_ground', 'garden', 'grass', 'cemetery', 'grave_yard', 'scrub', 'golf_course', 'wood', 'forest', 'meadow', 'military', 'orchard', 'nature_reserve', 'stadium'}
zones = [(r.get('class'), r['name'] or '', p) for k in ('land_use', 'land') for r in RAW[k] if r.get('class') in GREEN and 'POLYGON' in r['wkt'] for p in polys(geom(r).buffer(0)) if p.area < 4e6 and p.intersects(land)]
green = unary_union([p for _, _, p in zones]).intersection(land).difference(asphalt.buffer(.1)).difference(foot).difference(lake); plots = land.difference(asphalt).difference(foot).difference(green).difference(lake); 
# Open ground with nothing on it is not paved in this city: grass and rain trees. Forecourts of the famous buildings stay paved
wild = plots.intersection(land.buffer(-3)).difference(unary_union([all_b.buffer(7), asphalt.buffer(5.5), lake.buffer(2)] + [g.buffer(6 if n in ('cricket', 'track') else 16) for n, g in marked])).buffer(-5).buffer(4.5, 3).simplify(.4)
wild = [p for p in polys(wild) if p.area > 260]; zones += [('wild', '', p) for p in wild]; green = green.union(unary_union(wild)); plots = plots.difference(green); say('open ground', len(wild), 'pieces', round(sum(p.area for p in wild) / 1e4), 'ha; green', round(green.area / 1e4), 'ha')
# --- Buildings: which walls face a road, how many floors
main_g = [r['g'] for r in near if r['cls'] in MAIN]; mt = STRtree(main_g); ht = STRtree([r['g'] for r in near if r['cls'] in BIG]); out_b = []
def gap_to(t, g): return t.geometries[t.nearest(g)].distance(g)
for i, (r, g) in enumerate(B):
    dm, db, a = gap_to(mt, g), gap_to(ht, g), g.area; shop = dm < 15 or r.get('subtype') == 'commercial' or r.get('class') in ('retail', 'commercial', 'office', 'hotel'); big = db < 26; c = g.centroid; centre = c.x < -3000 and c.z if False else c.x < -2900
    if r['name'] in TALL: fl = TALL[r['name']] if a < 1500 or 'Vish' in r['name'] else 4
    elif a > 500 and tower.contains(c): fl = 17 + i % 5
    elif r.get('num_floors'): fl = min(24, int(r['num_floors']))
    elif r.get('height'): fl = max(1, min(24, round(r['height'] / 3.2)))
    elif a < 35: fl = 1
    elif big: fl = rnd.choice(([4, 5, 6, 7, 8, 10, 12] if centre and a > 420 else [3, 4, 4, 5, 5, 6]) if a > 160 else [2, 3, 3, 4])
    elif shop: fl = rnd.choice([3, 4, 5, 6, 7] if centre and a > 400 else [2, 3, 3, 4, 4])
    else: fl = rnd.choice([1, 2, 2, 3, 3, 3, 4] if a < 260 else [2, 3, 4, 4, 5])
    if r.get('class') in ('house', 'roof', 'garage', 'shed'): fl = min(fl, 3)
    cs = list(g.exterior.coords)[:-1]; e = []
    for (x0, z0), (x1, z1) in zip(cs, cs[1:] + cs[:1]):
        L = math.hypot(x1 - x0, z1 - z0) or 1; nx, nz = (z1 - z0) / L, -(x1 - x0) / L; mx, mz = (x0 + x1) / 2, (z0 + z1) / 2; ray = LineString([(mx + nx * .2, mz + nz * .2), (mx + nx * 13, mz + nz * 13)]); m = Point(mx, mz)
        gap = min((btree.geometries[j].intersection(ray).distance(m) for j in btree.query(ray, 'intersects') if j != i), default=99); rd = min((p.intersection(ray).distance(m) for p in A.near(ray)), default=99); e.append(2 if gap < 1.1 else 1 if rd < gap else 0)
    out_b.append(dict(g=g, p=flat(cs), e=e, f=fl, k=2 if big and a > 120 else 1 if shop else 0, s=rnd.randrange(1 << 20)))
say('walls')
# --- Markings
stree = STRtree([r['shape'] for r in near])
def others(r, d, grow, service=False): return unary_union([near[j]['shape'] for j in stree.query(r['g'].buffer(d)) if near[j] is not r and near[j]['name'] != r['name'] and (service or near[j]['cls'] != 'service')] or [Point(1e6, 0)]).buffer(grow)
marks = dict(dash=[], solid=[], zebra=[])
for r in near:
    if r['cls'] == 'service' or r['w'] < 5.2: continue
    o = others(r, 14, 3); marks['dash'] += [l for l in lines(r['g'].difference(o)) if l.length > 7]
    if r['cls'] in MAIN: o = o.buffer(2); marks['solid'] += [l for s in (1, -1) for l in lines(r['g'].offset_curve(s * (r['w'] / 2 - .35)).difference(o)) if l.length > 6]
humps = []
for r in near:
    if r['cls'] in ('residential', 'living_street') and r['g'].length > 85: p, q = r['g'].interpolate(.45, normalized=True), r['g'].interpolate(.455, normalized=True); land.contains(p) and humps.append((p.x, p.y, math.atan2(q.x - p.x, q.y - p.y), r['w']))
carriage = [r for r in near if r['cls'] in MAIN]; ct = STRtree([r['g'] for r in carriage])
for r in RAW['infrastructure']:
    if r.get('class') != 'crossing' or not r['wkt'].startswith('POINT'): continue
    p = geom(r)
    if not land.contains(p): continue
    c = carriage[ct.nearest(p)]
    if c['g'].distance(p) > 3: continue
    s = c['g'].project(p); a, b, q = c['g'].interpolate(max(0, s - 1)), c['g'].interpolate(min(c['g'].length, s + 1)), c['g'].interpolate(s)
    if all(abs(q.x - z[0]) > 7 or abs(q.y - z[1]) > 7 for z in marks['zebra']): marks['zebra'].append((q.x, q.y, math.atan2(b.x - a.x, b.y - a.y), c['w']))
# --- Compound walls, park fences
edge = foot.union(asphalt.intersection(land)).buffer(.02).boundary; skip = unary_union([all_b.buffer(1.1), unary_union(main_g).buffer(11), green.buffer(1), lake.buffer(6), unary_union([g.buffer(30) for _, g in marked])]); walls, doors = [], []
for l in lines(edge.difference(skip).intersection(land.buffer(-2))):
    l = l.simplify(.1); at = 0
    if l.length < 3 or l.is_ring and l.length < 12: continue
    while at < l.length:
        n = rnd.uniform(6, 15); piece = substring(l, at, min(l.length, at + n)); at += n
        if rnd.random() < .6:
            if at + 3.6 < l.length and rnd.random() < .8: doors.append(substring(l, at, at + 3.6))
            at += 3.6
        if piece.length > 1.5 and rnd.random() < .85: walls.append((piece, rnd.randrange(8)))
fences = []
for l in lines(shapely.line_merge(green.boundary.intersection(foot.buffer(1.2)).intersection(land.buffer(-2)))): # railings round parks, with ways in
    l = l.simplify(.1); at = 0
    while at < l.length: n = rnd.uniform(38, 70); fences.append(substring(l, at, min(l.length, at + n))) if min(l.length, at + n) - at > 4 else None; at += n + 4
say('walls and railings', len(walls), len(fences))
# --- Trees
solid = Fast(unary_union([asphalt.buffer(.35), all_b.buffer(.7), lake.buffer(1.4), *[g.buffer(7) for _, g in marked]])); trees = []; grid = defaultdict(list); inner = land.buffer(-1); shapely.prepare(inner)
def plant(x, z, size, gap):
    p = Point(x, z); c = (int(x // 10), int(z // 10))
    if not inner.contains(p) or solid.hits(p) or any(math.dist((x, z), t) < gap for i in (-1, 0, 1) for j in (-1, 0, 1) for t in grid[c[0] + i, c[1] + j]): return
    grid[c].append((x, z)); trees.append((x, z, size))
for r in RAW['land']:
    if r.get('class') == 'tree' and r['wkt'].startswith('POINT'): p = geom(r); plant(p.x, p.y, rnd.uniform(.9, 1.35), 3)
mapped = len(trees)
for r in near:
    if r['cls'] == 'service': continue
    for s in (1, -1):
        l = r['g'].offset_curve(s * (r['w'] / 2 + .75)); d = rnd.uniform(3, 9)
        while d < l.length: p = l.interpolate(d); d += rnd.uniform(8, 15); rnd.random() < .8 and plant(p.x, p.y, rnd.uniform(.85, 1.4) if r['cls'] != 'living_street' else rnd.uniform(.6, .85), 7)
open_ = [p for c, n, p in zones if c in ('pitch', 'golf_course', 'stadium') or 'Parade' in n]; bare = Fast(unary_union(open_)) if open_ else Fast(Polygon())
for c, n, p in zones:
    if c == 'pitch' or 'Parade' in n: continue
    gap = 100 if c in ('park', 'garden', 'wood', 'forest') else 420 if c == 'golf_course' else 300 if c == 'wild' else 260; x0, z0, x1, z1 = p.bounds; shapely.prepare(p)
    for _ in range(int((x1 - x0) * (z1 - z0) / gap)):
        x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1)
        if p.contains(Point(x, z)) and rnd.random() < .65 and not (c != 'golf_course' and bare.hits(Point(x, z))): plant(x, z, rnd.uniform(.95, 1.7), 7)
for p in water:
    l = p.exterior.offset_curve(-3.2 if p.exterior.is_ccw else 3.2)
    for q in lines(l):
        for i in range(int(q.length / 9)): c = q.interpolate(i * 9 + rnd.uniform(0, 4)); rnd.random() < .7 and plant(c.x, c.y, rnd.uniform(.9, 1.4), 6)
say('trees', mapped, 'mapped', len(trees) - mapped, 'added')
tt = STRtree([Point(t[0], t[1]) for t in trees]); solid2 = Fast(unary_union([asphalt.buffer(.12), all_b.buffer(.15), lake.buffer(.5)])); runs = []; joined = defaultdict(list)
for r in near:
    if r['cls'] != 'service' and not (r['one'] and r['ban'] == 'forward' and r['cls'] not in BIG): joined[r['name'], r['cls'], r['ban']].append(r)
for (name, cls, ban), rs in joined.items():
    for whole in lines(shapely.line_merge(unary_union([q['g'] for q in rs]))):
        if whole.length < 24: continue
        w = max((q['w'] for q in rs if q['g'].distance(whole) < .01), default=5); l = whole.offset_curve((-1 if ban == 'backward' else 1) * (w / 2 + .4)); run = []; n = max(1, round(l.length / 27))
        if l.geom_type != 'LineString' or l.length < 5: continue
        for i in range(n + 1):
            for nudge in (0, 1.5, -1.5, 3, -3, 4.5, -4.5):
                p = l.interpolate(min(max(1, l.length * i / n + nudge), l.length - 1))
                if inner.contains(p) and not solid2.hits(p) and not len(tt.query(p.buffer(.7), 'intersects')): q = whole.interpolate(whole.project(p)); run.append((p.x, p.y, math.atan2(q.x - p.x, q.y - p.y))); break
        run = [p for i, p in enumerate(run) if i == 0 or math.dist(p[:2], run[i - 1][:2]) > 8]; far = [i for i in range(1, len(run)) if math.dist(run[i][:2], run[i - 1][:2]) > 46]; a = 0
        for b in [*far, len(run)]:
            if b - a > 1: runs.append((run[a:b], cls in MAIN))
            a = b
say('poles', sum(len(r) for r, _ in runs))
# --- Parked vehicles
PARK = 1.95
def side(r):
    if r['cls'] == 'service' or r['w'] < 5.2: return 0
    if r['one']: return 1 if r['ban'] == 'backward' else -1
    (x0, z0), (x1, z1) = r['g'].coords[0], r['g'].coords[-1]; s = 1 if (z1 - z0) - .3 * (x1 - x0) > 0 else -1; return s if sum(map(ord, r['name'])) % 2 else -s
parked = []; zt = STRtree([Point(z[0], z[1]).buffer(8) for z in marks['zebra']])
for r in near:
    s = r['side'] = side(r)
    if not s: continue
    o = others(r, 14, 6, True); shapely.prepare(o); chance = .3 if r['cls'] in BIG else .6; l = r['g'].offset_curve(-s * (r['w'] / 2 - .95)); d = rnd.uniform(4, 10)
    while d < l.length - 4:
        p, q = l.interpolate(d), l.interpolate(d + .5); kind = rnd.choices(['car', 'sedan', 'suv', 'auto', 'bike', 'moto'], [5, 3, 2.4, 1.5, 2, 2.4])[0]; d += 1.5 if kind in ('bike', 'moto') else rnd.uniform(4.9, 6.2)
        if rnd.random() > chance or o.contains(p) or len(zt.query(p, 'intersects')) or not inner.contains(p): continue
        parked.append((p.x, p.y, math.atan2(q.x - p.x, q.y - p.y) + (0 if s == 1 else math.pi), kind, rnd.randrange(8)))
# --- Lanes, joined to the town's own
nodes = {}; have = set(); nxt = 0
for e in OLD['roads'] + [[n[0], n[1], 0, [], [], n[3]] for n in OLD['narrow']]:
    for i, c in ((e[0], e[5][:2]), (e[1], e[5][-2:])): nodes[round(c[0] / 100, 1), round(c[1] / 100, 1)] = i; nxt = max(nxt, i + 1)
    have.add((e[0], e[1]))
def node(c):
    global nxt; k = key(c)
    if k in nodes: return nodes[k]
    for dx in (-.1, 0, .1):
        for dz in (-.1, 0, .1):
            q = (round(k[0] + dx, 1), round(k[1] + dz, 1))
            if q in nodes: return nodes[q]
    nodes[k] = nxt; nxt += 1; return nodes[k]
use = defaultdict(int); drive = [r for r in near if r['cls'] != 'service' and r['w'] >= 4.6]
for r in drive:
    cs = [key(c) for c in r['g'].coords]
    for c in set(cs): use[c] += 1
    use[cs[0]] += 1; use[cs[-1]] += 1
for k in list(nodes): use[k] += 1
edges, names_ = [], []
for r in drive:
    lo, hi = -r['w'] / 2 + (PARK if r['side'] == -1 else .35), r['w'] / 2 - (PARK if r['side'] == 1 else .35); at = lambda t: round((lo + (hi - lo) * t) * 100); two = hi - lo > 5.6
    if r['one']: L = [at(.25), at(.75)] if two else [at(.5)]; f, b = (L, []) if r['ban'] == 'backward' else ([], L)
    elif hi - lo < 3.9: continue
    else: f, b = [at(.75)], [at(.25)]
    cs = list(r['g'].coords); run = [cs[0]]
    for c in cs[1:]:
        run.append(c)
        if use[key(c)] > 1:
            l = LineString(run); run = [c]
            if l.length <= 1 or old_region.contains(l): continue
            a, e = node(l.coords[0]), node(l.coords[-1])
            if (a, e) in have: continue
            edges.append((a, e, {'primary': 3, 'secondary': 3, 'trunk': 3, 'tertiary': 2}.get(r['cls'], 1), f, b, flat(l.coords))); names_.append(r['name']); have.add((a, e))
narrow = []; ends = defaultdict(int)
for r in near:
    if r['cls'] != 'service': ends[key(r['g'].coords[0])] += 1; ends[key(r['g'].coords[-1])] += 1
for r in near:
    if r['w'] < 2.8 or r['cls'] == 'service': continue
    cs = list(r['g'].coords); run = [cs[0]]
    for i, c in enumerate(cs[1:]):
        run.append(c); mine = (key(c) == key(cs[0])) + (key(c) == key(cs[-1]))
        if use[key(c)] > 1 or i == len(cs) - 2 or ends[key(c)] > mine:
            l = LineString(run); run = [c]
            if l.length <= 1 or old_region.contains(l): continue
            e = (node(l.coords[0]), node(l.coords[-1]))
            if e not in have: narrow.append((*e, 0 if not r['one'] else 1 if r['ban'] == 'backward' else -1, flat(l.coords))); names_n = names_; have.add(e)
edges, names_, narrow = lanes.mend(OLD['roads'], edges, names_, narrow)
say('lanes', len(edges), 'narrow', len(narrow), 'parked', len(parked))
# --- Footpath routes and what stands there
blocked = unary_union([asphalt.buffer(.3), all_b.buffer(.4), lake.buffer(1.2), *[w.buffer(.35) for w, _ in walls]]); BL = Fast(blocked); posts = STRtree([Point(t[0], t[1]).buffer(.35) for t in trees] + [Point(p[0], p[1]).buffer(.3) for run, _ in runs for p in run]); NR, NH = Fast(asphalt.buffer(.2)), Fast(all_b.buffer(.8)); walks, props, placed = [], [], defaultdict(list)
def stand(x, z, yaw, kind, room):
    c = (int(x // 6), int(z // 6))
    if not inner.contains(Point(x, z)) or len(posts.query(Point(x, z).buffer(room), 'intersects')) or any(math.dist((x, z), q) < room + 1.6 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in placed[c[0] + i, c[1] + j]): return
    placed[c].append((x, z)); props.append((x, z, yaw, kind))
for r in near:
    if r['cls'] == 'service' or r['g'].length < 8: continue
    main = r['cls'] in MAIN
    for s in (1, -1):
        l = r['g'].offset_curve(s * (r['w'] / 2 + max(.75, FOOT[r['cls']] * .62))).intersection(land); b = BL.near(l) if not l.is_empty else []
        walks += [(q.simplify(.15), 2 if main else 1) for q in lines(l.difference(unary_union(b)) if b else l) if q.length > 7]
        k = r['g'].offset_curve(s * (r['w'] / 2 + (.85 if main else .6))); d = rnd.uniform(5, 16)
        while d < k.length - 3:
            a, b = k.interpolate(d), k.interpolate(d + .4); yaw = math.atan2(b.x - a.x, b.y - a.y) + (0 if s > 0 else math.pi); d += rnd.uniform(9, 26) if main else rnd.uniform(14, 40)
            if NR.hits(a) or NH.hits(a) or not FT.hits(a): continue
            kind = rnd.choices(['cart', 'stall', 'board', 'box', 'bin', 'bollard', 'pot', 'rubbish'], [3, 2.2, 3, 1.6, 2, 3, 2, 1] if main else [.5, .2, .1, .6, 1, 0, 5, 1.6])[0]; stand(a.x, a.y, yaw, kind, {'cart': 1.5, 'stall': 1.4}.get(kind, .5))
for p in water: # the walk round the lake
    for q in lines(p.exterior.offset_curve(-2.2 if p.exterior.is_ccw else 2.2)):
        b = BL.near(q); walks += [(k.simplify(.3), 2) for k in lines(q.difference(unary_union(b)) if b else q) if k.length > 12]
parks = [p for c, n, p in zones if c in ('park', 'garden') and p.area > 9000]
for p in parks: # paths of your own through the parks
    x0, z0, x1, z1 = p.bounds
    for _ in range(int(p.area / 7000)):
        a, b = (Point(rnd.uniform(x0, x1), rnd.uniform(z0, z1)) for _ in 'ab'); l = LineString([a, b]).intersection(p.buffer(-4))
        for q in lines(l):
            k = BL.near(q); walks += [(m, 1) for m in lines(q.difference(unary_union(k)) if k else q) if m.length > 25]
scars = []
for r in near:
    if r['cls'] == 'service': continue
    d = rnd.uniform(2, 30)
    while d < r['g'].length:
        a, b = r['g'].interpolate(d), r['g'].interpolate(d + .4); yaw = math.atan2(b.x - a.x, b.y - a.y); o = rnd.uniform(-.36, .36) * r['w']; inner.contains(a) and scars.append((a.x + math.cos(yaw) * o, a.y - math.sin(yaw) * o, yaw + rnd.uniform(-.05, .05), rnd.choices([0, 1, 2], [4, 2, 3])[0], rnd.uniform(.7, 1.5))); d += rnd.uniform(8, 34)
say('walks', len(walks), 'props', len(props))
# --- The overground metro, right through both halves of the city
metro = []
for r in RAW['segment']:
    if r.get('subtype') != 'rail' or r.get('class') != 'subway' or not r['name'] or 'ಮೆಟ್ರೋ' not in r['name']: continue
    g = geom(r); up = [f['between'] or [0, 1] for f in r.get('rail_flags') or [] if 'is_bridge' in f['values']]
    m = shapely.line_merge(unary_union([substring(g, a, b, normalized=True) for a, b in up]).intersection(box(-3830, -1325, 1000, 600)))
    metro.append([[flat(l.simplify(.4).coords), round(l.length)] for l in lines(m) if l.length > 100]); say('metro', [(l[1], l[0][:2], l[0][-2:]) for l in metro[-1]])
stations = [(r['name'], geom(r).centroid) for r in RAW['infrastructure'] if r.get('class') == 'subway_station']; stations = [(n, round(p.x), round(p.y)) for n, p in stations if W.buffer(1600).contains(p)]; say('stations', stations[:20])
# --- Tiles
tiles = {}
def tile(x, z):
    k = (math.floor(x / TILE), math.floor(z / TILE))
    if k not in tiles: tiles[k] = dict(i=k[0], j=k[1], **{n: [] for n in ('asphalt', 'foot', 'plot', 'green', 'median', 'water', 'bank', 'kerb', 'build', 'wall', 'door', 'fence', 'dash', 'solid', 'zebra', 'tree', 'park', 'hump', 'prop', 'scar')})
    return tiles[k]
rings = lambda p: [flat(list(r.coords)[:-1]) for r in (p.exterior, *p.interiors)]
def share(name, g, kind='p'):
    def go(g, i0, j0, i1, j1):
        if g.is_empty: return
        if i1 - i0 == 1 and j1 - j0 == 1:
            t = tile(i0 * TILE + 1, j0 * TILE + 1)
            if kind == 'p': t[name] += [rings(p) for p in polys(g) if p.area > .02]
            else: t[name] += [flat(l.coords) for l in lines(shapely.line_merge(g) if g.geom_type != 'LineString' else g) if l.length > .3]
            return
        if i1 - i0 >= j1 - j0: m = (i0 + i1) // 2; go(shapely.clip_by_rect(g, i0 * TILE, j0 * TILE, m * TILE, j1 * TILE), i0, j0, m, j1); go(shapely.clip_by_rect(g, m * TILE, j0 * TILE, i1 * TILE, j1 * TILE), m, j0, i1, j1)
        else: m = (j0 + j1) // 2; go(shapely.clip_by_rect(g, i0 * TILE, j0 * TILE, i1 * TILE, m * TILE), i0, j0, i1, m); go(shapely.clip_by_rect(g, i0 * TILE, m * TILE, i1 * TILE, j1 * TILE), i0, m, i1, j1)
    x0, z0, x1, z1 = land.bounds; go(g, math.floor(x0 / TILE), math.floor(z0 / TILE), math.ceil(x1 / TILE), math.ceil(z1 / TILE))
share('asphalt', asphalt.intersection(land)); share('foot', foot); share('plot', plots); share('green', green); share('water', lake.intersection(land))
for m in medians: c = m.centroid; tile(c.x, c.y)['median'].append(rings(m))
kerbs = asphalt.boundary.intersection(land.buffer(-.5)).difference(W.boundary.buffer(1.5)); share('kerb', kerbs, 'l'); share('bank', lake.boundary, 'l')
for n in ('dash', 'solid'): share(n, shapely.MultiLineString([l for l in marks[n]]).intersection(land), 'l')
R = lambda v: round(v * 100); Y = lambda v: round(v, 3)
for b in out_b: c = b['g'].centroid; tile(c.x, c.y)['build'].append({k: b[k] for k in 'pefks'})
for w, c in walls: tile(*w.centroid.coords[0])['wall'].append([c, *flat(w.coords)])
for d in doors: tile(*d.centroid.coords[0])['door'].append(flat(d.coords))
for f in fences: tile(*f.centroid.coords[0])['fence'].append(flat(f.coords))
for x, z, y, w in marks['zebra']: tile(x, z)['zebra'].append([R(x), R(z), Y(y), R(w)])
for x, z, y, w in humps: tile(x, z)['hump'].append([R(x), R(z), Y(y), R(w)])
for x, z, s in trees: tile(x, z)['tree'].append([R(x), R(z), round(s, 2), int(rnd.random() < .2)])
for x, z, y, k, c in parked: tile(x, z)['park'].append([R(x), R(z), Y(y), k, c])
for x, z, y, k in props: tile(x, z)['prop'].append([R(x), R(z), Y(y), k])
for x, z, y, k, s in scars: tile(x, z)['scar'].append([R(x), R(z), Y(y), k, round(s, 2)])
out = dict(bounds=flat(list(land.exterior.coords)[:-1]), tiles=[t for k, t in sorted(tiles.items())], roads=edges, names=names_, narrow=narrow, walks=[[b, *flat(w.coords)] for w, b in walks], poles=[[int(m), *[[R(x), R(z), Y(y)] for x, z, y in run]] for run, m in runs], metro=metro, stations=stations, marks=[[n, *[round(v, 1) for v in g.centroid.coords[0]], flat(g.exterior.coords)] for n, g in marked], water=[rings(p) for p in water])
(ROOT / 'godot/data/wide.json').write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False)); say('written', round((ROOT / 'godot/data/wide.json').stat().st_size / 1e6, 1), 'MB', len(tiles), 'tiles')
