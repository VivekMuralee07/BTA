"""Turn data/raw.json.gz into public/map/indiranagar.json, the file the game loads.
Units in the output are centimetres; x east, z south, origin at the 100 Feet Road
and 12th Main junction. Needs: pip install shapely. Run again after editing."""
import gzip, heapq, json, math, os, random
from collections import defaultdict
from pathlib import Path
import shapely
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import substring, unary_union

ROOT = Path(__file__).parent.parent
RAW = json.loads(gzip.decompress((ROOT / 'data/raw.json.gz').read_bytes()))
LON, LAT = 77.64129, 12.97022
KX = 111320 * math.cos(math.radians(LAT)); KZ = 110620
TILE, RADIUS, CORRIDOR, WALL_AREA, MARGIN = 100, 500, 140, 190, 45

# Typical widths in metres for one road, where the map does not say.
WIDTH = {'primary': 8.4, 'secondary': 8.4, 'tertiary': 8.0, 'residential': 6.4, 'living_street': 5.0, 'unclassified': 6.0, 'service': 3.8}
ONEWAY = {'primary': 8.4, 'secondary': 8.0, 'tertiary': 5.8, 'residential': 5.4}
FOOT = {'primary': 3.2, 'secondary': 2.8, 'tertiary': 2.4, 'residential': 1.5, 'living_street': 0.9, 'unclassified': 1.2, 'service': 0.6}

def geom(r):
    return shapely.transform(shapely.from_wkt(r['wkt']), lambda a: (a - [LON, LAT]) * [KX, -KZ])
def parts(g, kind):
    if g.is_empty: return []
    if g.geom_type == kind: return [g]
    return [x for p in getattr(g, 'geoms', []) for x in parts(p, kind)]
polys = lambda g: parts(g, 'Polygon')
lines = lambda g: parts(g, 'LineString')
flat = lambda cs: [round(v * 100) for c in cs for v in c[:2]]

# --- Roads -------------------------------------------------------------------
roads = []
for r in RAW['segment']:
    if r.get('class') not in WIDTH: continue
    g = geom(r)
    if g.geom_type != 'LineString' or g.length < 0.5: continue
    one = any(a.get('access_type') == 'denied' and (a.get('when') or {}).get('heading') for a in r.get('access_restrictions') or [])
    ban = next((a['when']['heading'] for a in r.get('access_restrictions') or [] if a.get('access_type') == 'denied' and (a.get('when') or {}).get('heading')), None)
    roads.append(dict(name=r['name'] or '', cls=r['class'], g=g, one=one, ban=ban))

# Shortest legal drive from the junction to the Freedom Wall, which runs along
# the hospital's compound on 5th Cross up to 80 Feet Road.
hospital = next(geom(r) for r in RAW['building'] if (r['name'] or '').startswith('Sir CV Raman'))
wall_road = min((r for r in roads if r['name'].startswith('5th Cross')), key=lambda r: r['g'].distance(hospital))
graph = defaultdict(list); key = lambda c: (round(c[0], 1), round(c[1], 1))
for r in roads:
    cs = list(r['g'].coords)
    for a, b in zip(cs, cs[1:]):
        d = math.dist(a, b)
        if r['ban'] != 'forward': graph[key(a)].append((key(b), d))
        if r['ban'] != 'backward': graph[key(b)].append((key(a), d))
# Start on the northbound (western) carriageway, south of the junction.
north = min((r for r in roads if r['name'] == '100 Feet Road' and r['g'].coords[0][1] > r['g'].coords[-1][1] + 60), key=lambda r: abs(r['g'].coords[-1][1]))
start = key(north['g'].coords[0])
goal = key(wall_road['g'].interpolate(0.5, normalized=True).coords[0])
goal = min(graph, key=lambda c: math.dist(c, goal))
dist, back, heap = {start: 0}, {}, [(0, start)]
while heap:
    d, n = heapq.heappop(heap)
    if d > dist[n]: continue
    for m, w in graph[n]:
        if d + w < dist.get(m, 1e9): dist[m] = d + w; back[m] = n; heapq.heappush(heap, (d + w, m))
route = [goal]
while route[-1] != start: route.append(back[route[-1]])
route = LineString(route[::-1])
route = substring(route, max(0, north['g'].length - 75), route.length)
print('route to wall', round(route.length), 'm')

region = unary_union([Point(0, 0).buffer(RADIUS, 48), route.buffer(CORRIDOR), wall_road['g'].buffer(WALL_AREA)]).buffer(60).buffer(-60)
if os.environ.get('BIG'):  # the Android game has the whole neighbourhood, not only a strip along the main roads
    region = unary_union([region, shapely.box(-590, -1300, 770, 425)]).buffer(40).buffer(-40)
region = Polygon(region.exterior).simplify(1.5)
outer = region.buffer(MARGIN)
print('area km2', round(region.area / 1e6, 2))

# --- Buildings, before road widths so roads can be fitted between them -------
raw_b = []
for r in RAW['building']:
    for g in polys(geom(r).buffer(0)):
        g = Polygon(g.exterior).simplify(0.25)
        if g.area > 14 and g.intersects(outer): raw_b.append((r, g))
btree = STRtree([g for _, g in raw_b])

near = [r for r in roads if r['g'].intersects(outer)]
for r in near:
    r['g'] = r['g'].intersection(outer)
    r['g'] = max(lines(r['g']), key=lambda l: l.length, default=None)
near = [r for r in near if r['g'] is not None]
for r in near:
    want = (ONEWAY if r['one'] else WIDTH).get(r['cls'], WIDTH[r['cls']])
    n = max(3, int(r['g'].length / 4))
    room = sorted(btree.geometries[btree.nearest(p)].distance(p) for p in (r['g'].interpolate((i + 0.5) / n, normalized=True) for i in range(n)))
    fit = 2 * room[len(room) // 6] - 1.4
    r['w'] = max(3.4 if r['cls'] != 'service' else 2.8, min(want, fit))
    r['shape'] = r['g'].buffer(r['w'] / 2, 6)

raw_asphalt = unary_union([r['shape'] for r in near])
closed = raw_asphalt.buffer(3.2, 4).buffer(-3.2, 4)
medians = []
fill = []
major = unary_union([r['g'] for r in near if r['one'] and r['cls'] in ('primary', 'secondary', 'tertiary')]).buffer(6)
for p in polys(closed.difference(raw_asphalt)):
    core = p.buffer(-0.28, 2).buffer(0.2, 2)
    long = [q for q in polys(core) if q.area > 9 and q.length > 22 and q.within(major)]
    medians += long
    fill.append(p)
for p in polys(closed):  # tiny islands left inside junctions become road
    fill += [Polygon(h) for h in p.interiors if Polygon(h).area < 40]
asphalt = unary_union([closed, *fill]).simplify(0.08)
medians = [m.simplify(0.1) for m in medians]
print('roads', len(near), 'medians', len(medians), round(sum(m.length / 2 for m in medians)), 'm')

keep_clear = asphalt.buffer(0.5)
shapely.prepare(keep_clear)
buildings = []
for r, g in raw_b:
    if keep_clear.intersects(g):
        cut = max(polys(g.difference(keep_clear)), key=lambda p: p.area, default=None)
        if cut is None or cut.area < 0.45 * g.area or cut.area < 14: continue
        g = Polygon(cut.exterior).simplify(0.25)
    buildings.append((r, shapely.orient_polygons(g)))  # counter-clockwise in x,z
btree = STRtree([g for _, g in buildings])
all_b = unary_union([g for _, g in buildings])
print('buildings', len(buildings), 'of', len(raw_b))

foot = unary_union([r['g'].buffer(r['w'] / 2 + FOOT[r['cls']], 6) for r in near]).buffer(0.8, 4).buffer(-0.8, 4)
foot = foot.difference(asphalt).difference(all_b.buffer(0.05)).buffer(-0.15).buffer(0.15, 2).simplify(0.06)

GREEN = {'park', 'pitch', 'playground', 'recreation_ground', 'garden', 'grass', 'cemetery', 'scrub'}
green = unary_union([geom(r).buffer(0) for k in ('land_use', 'land') for r in RAW[k] if r.get('class') in GREEN and 'POLYGON' in r['wkt']])
green = green.intersection(outer).difference(asphalt.buffer(0.1)).difference(foot)
plots = outer.difference(asphalt).difference(foot).difference(green)

# --- Building details ----------------------------------------------------------
rnd = random.Random(560038)
main_roads = unary_union([r['g'] for r in near if r['cls'] in ('primary', 'secondary', 'tertiary')])
hundred = unary_union([r['g'] for r in near if r['cls'] in ('primary', 'secondary')])
shapely.prepare(asphalt)
out_b = []
for i, (r, g) in enumerate(buildings):
    shop = g.distance(main_roads) < 15 or r.get('subtype') in ('commercial',)
    big = g.distance(hundred) < 24
    a = g.area
    if r.get('num_floors'): fl = min(14, int(r['num_floors']))
    elif a < 35: fl = 1
    elif big: fl = rnd.choice([3, 4, 4, 5, 5, 6] if a > 160 else [2, 3, 3, 4])
    elif shop: fl = rnd.choice([2, 3, 3, 4, 4])
    else: fl = rnd.choice([1, 2, 2, 3, 3, 3, 4] if a < 260 else [2, 3, 4, 4, 5])
    cs = list(g.exterior.coords)[:-1]; flags = []
    for (x0, z0), (x1, z1) in zip(cs, cs[1:] + cs[:1]):
        L = math.hypot(x1 - x0, z1 - z0) or 1
        nx, nz = (z1 - z0) / L, -(x1 - x0) / L
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        ray = LineString([(mx + nx * .2, mz + nz * .2), (mx + nx * 13, mz + nz * 13)])
        hits = [btree.geometries[j].intersection(ray) for j in btree.query(ray, 'intersects') if j != i]
        gap = min((h.distance(Point(mx, mz)) for h in hits), default=99)
        rd = asphalt.intersection(ray).distance(Point(mx, mz)) if asphalt.intersects(ray) else 99
        flags.append(2 if gap < 1.1 else 1 if rd < gap else 0)  # 1 faces a road, 2 is up against a neighbour
    out_b.append(dict(g=g, p=flat(cs), e=flags, f=fl, k=2 if big and a > 120 else 1 if shop else 0, s=rnd.randrange(1 << 20)))

# --- Markings ------------------------------------------------------------------
marks = dict(dash=[], solid=[], zebra=[])
for r in near:
    others = unary_union([o['shape'] for o in near if o is not r and o['name'] != r['name'] and o['cls'] != 'service' and o['g'].distance(r['g']) < 14] or [Point(1e6, 0)]).buffer(3)
    if r['cls'] == 'service' or r['w'] < 5.2: continue
    for l in lines(r['g'].difference(others)):
        if l.length > 7: marks['dash'].append(l)
    if r['cls'] in ('primary', 'secondary', 'tertiary'):
        for s in (1, -1):
            for l in lines(r['g'].offset_curve(s * (r['w'] / 2 - 0.35)).difference(others.buffer(2))):
                if l.length > 6: marks['solid'].append(l)
humps = []
for r in near:
    if r['cls'] in ('residential', 'living_street') and r['g'].length > 85:
        p, q = r['g'].interpolate(.45, normalized=True), r['g'].interpolate(.455, normalized=True)
        if region.contains(p): humps.append((p.x, p.y, math.atan2(q.x - p.x, q.y - p.y), r['w']))
carriage = [r for r in near if r['cls'] in ('primary', 'secondary', 'tertiary')]
for r in RAW['infrastructure']:
    if r.get('class') != 'crossing' or not r['wkt'].startswith('POINT'): continue
    p = geom(r)
    if not region.contains(p): continue
    c = min(carriage, key=lambda o: o['g'].distance(p))
    if c['g'].distance(p) > 3: continue
    s = c['g'].project(p); a, b = c['g'].interpolate(max(0, s - 1)), c['g'].interpolate(min(c['g'].length, s + 1))
    q = c['g'].interpolate(s)
    if all(math.dist((q.x, q.y), (z[0], z[1])) > 7 for z in marks['zebra']):
        marks['zebra'].append((q.x, q.y, math.atan2(b.x - a.x, b.y - a.y), c['w']))

# --- Compound walls along the back of footpaths ----------------------------------
edge = foot.union(asphalt).buffer(0.02).boundary
skip = unary_union([all_b.buffer(1.1), main_roads.buffer(11), green.buffer(1.0)])
walls, wall_gates = [], []
for l in lines(edge.difference(skip).intersection(region)):
    l = l.simplify(0.1); at = 0
    if l.length < 3 or l.is_ring and l.length < 12: continue
    while at < l.length:  # leave a gate now and then
        n = rnd.uniform(6, 15); piece = substring(l, at, min(l.length, at + n)); at += n
        if rnd.random() < .6:
            if at + 3.6 < l.length and rnd.random() < .8: wall_gates.append(substring(l, at, at + 3.6))
            at += 3.6
        if piece.length > 1.5 and rnd.random() < .85: walls.append((piece, rnd.randrange(8)))
fences = [l.simplify(.1) for l in lines(green.boundary.intersection(foot.buffer(1.2)).intersection(region)) if l.length > 4]

# The mural wall sits on the hospital side of 5th Cross.
wl = wall_road['g']; half = wall_road['w'] / 2 + FOOT[wall_road['cls']]
sides = [wl.offset_curve(s * (half + .25)) for s in (1, -1)]
mural = min(sides, key=lambda l: l.distance(hospital)).simplify(.2)
keep = lambda l: l.difference(mural.buffer(2.5))
mural_parts = [q for q in lines(mural.difference(asphalt.buffer(1.2))) if q.length > 4]
walls = [(q, c) for w, c in walls for q in lines(keep(w)) if q.length > 1.5]
free = [b for b in out_b if b['g'].distance(mural) > .6]; print('removed for mural', len(out_b) - len(free)); out_b = free

# --- Trees and street furniture --------------------------------------------------
solid = unary_union([asphalt.buffer(.35), all_b.buffer(.7), mural.buffer(1)]); shapely.prepare(solid)
trees = []
grid = defaultdict(list)
def plant(x, z, size, gap):
    p = Point(x, z)
    if solid.intersects(p) or not outer.contains(p): return
    c = (int(x // 10), int(z // 10))
    if any(math.dist((x, z), t) < gap for i in (-1, 0, 1) for j in (-1, 0, 1) for t in grid[c[0] + i, c[1] + j]): return
    grid[c].append((x, z)); trees.append((x, z, size))
for r in RAW['land']:
    if r.get('class') == 'tree' and r['wkt'].startswith('POINT'):
        p = geom(r); plant(p.x, p.y, rnd.uniform(.9, 1.35), 3)
mapped = len(trees)
back = 1 if mural.offset_curve(3).distance(hospital) < mural.offset_curve(-3).distance(hospital) else -1
for i in range(int(mural.length / 6)):
    p = mural.offset_curve(back * 2.6).interpolate(3 + i * 6); plant(p.x, p.y, rnd.uniform(.9, 1.25), 4)
for r in near:  # street trees between the mapped ones
    if r['cls'] == 'service': continue
    for s in (1, -1):
        l = r['g'].offset_curve(s * (r['w'] / 2 + .75)); d = rnd.uniform(3, 9)
        while d < l.length:
            p = l.interpolate(d); d += rnd.uniform(8, 15)
            if rnd.random() < .8: plant(p.x, p.y, rnd.uniform(.8, 1.3) if r['cls'] != 'living_street' else rnd.uniform(.6, .85), 7)
for p in polys(green):
    x0, z0, x1, z1 = p.bounds
    for _ in range(int(p.area / 110)):
        q = Point(rnd.uniform(x0, x1), rnd.uniform(z0, z1))
        if p.contains(q) and rnd.random() < .6: plant(q.x, q.y, rnd.uniform(.9, 1.5), 7)
print('trees', mapped, 'mapped,', len(trees) - mapped, 'added')

tree_pts = STRtree([Point(t[0], t[1]) for t in trees])
solid2 = unary_union([asphalt.buffer(.12), all_b.buffer(.15)]); shapely.prepare(solid2)
runs = []  # pole lines, one side of each road; wires join poles within a run
joined = defaultdict(list)  # the map splits streets into short pieces; join them first
for r in near:
    if r['cls'] != 'service' and not (r['one'] and r['ban'] == 'forward' and r['cls'] not in ('primary', 'secondary')): joined[r['name'], r['cls'], r['ban']].append(r)
for (name, cls, ban), rs in joined.items():
  for whole in lines(shapely.line_merge(unary_union([q['g'] for q in rs]))):
    if whole.length < 24: continue
    r = dict(g=whole, w=max(q['w'] for q in rs if q['g'].distance(whole) < .01), cls=cls)
    l = r['g'].offset_curve((-1 if ban == 'backward' else 1) * (r['w'] / 2 + .4)); run = []; n = max(1, round(l.length / 27))
    for i in range(n + 1):
        for nudge in (0, 1.5, -1.5, 3, -3, 4.5, -4.5):
            d = min(max(1, l.length * i / n + nudge), l.length - 1); p = l.interpolate(d)
            if not solid2.intersects(p) and not len(tree_pts.query(p.buffer(.7), 'intersects')):
                q = r['g'].interpolate(r['g'].project(p)); run.append((p.x, p.y, math.atan2(q.x - p.x, q.y - p.y))); break
    run = [p for i, p in enumerate(run) if i == 0 or math.dist(p[:2], run[i - 1][:2]) > 8]
    if len(run) > 1: runs.append((run, r['cls'] in ('primary', 'secondary', 'tertiary')))

# Parked vehicles line one side of the street, as in photos of the area, which
# leaves room for two-way traffic. +1 is the left of the line's direction.
PARK_ROOM = 1.95
def park_side(r):
    if r['cls'] == 'service' or r['w'] < 5.2: return 0
    if r['one']: return 1 if r['ban'] == 'backward' else -1
    (x0, z0), (x1, z1) = r['g'].coords[0], r['g'].coords[-1]
    s = 1 if (z1 - z0) - .3 * (x1 - x0) > 0 else -1
    return s if sum(map(ord, r['name'])) % 2 else -s
parked = []; taken = unary_union([Point(z[0], z[1]).buffer(8) for z in marks['zebra']] + [route.interpolate(0).buffer(12)])
for r in near:
    s = r['side'] = park_side(r)
    if not s: continue
    others = unary_union([o['shape'] for o in near if o is not r and o['name'] != r['name'] and o['g'].distance(r['g']) < 14] or [Point(1e6, 0)]).buffer(6)
    chance = .34 if r['cls'] == 'primary' else .68
    l = r['g'].offset_curve(-s * (r['w'] / 2 - .95)); d = rnd.uniform(4, 10)
    while d < l.length - 4:
        p, q = l.interpolate(d), l.interpolate(d + .5); kind = rnd.choices(['car', 'sedan', 'suv', 'auto', 'bike', 'moto'], [5, 3, 2.4, 1.5, 2, 2.4])[0]
        d += 1.5 if kind in ('bike', 'moto') else rnd.uniform(4.9, 6.2)
        if rnd.random() > chance or others.contains(p) or taken.contains(p) or not region.contains(p): continue
        yaw = math.atan2(q.x - p.x, q.y - p.y) + (0 if s == 1 else math.pi)
        parked.append((p.x, p.y, yaw, kind, rnd.randrange(8)))

# --- Lanes for moving traffic -------------------------------------------------------
# Streets are cut wherever two of them share a point. Each piece lists its lanes as
# distances to the left of its line: "f" run along the line, "r" run against it.
use = defaultdict(int)
drive = [r for r in near if r['cls'] != 'service' and r['w'] >= 4.6]
for r in drive:
    cs = [key(c) for c in r['g'].coords]
    for c in set(cs): use[c] += 1
    use[cs[0]] += 1; use[cs[-1]] += 1
nodes, edges = {}, []
for r in drive:
    lo, hi = -r['w'] / 2 + (PARK_ROOM if r['side'] == -1 else .35), r['w'] / 2 - (PARK_ROOM if r['side'] == 1 else .35)
    at = lambda t: round((lo + (hi - lo) * t) * 100)
    two = hi - lo > 5.6
    if r['one']: lanes = [at(.25), at(.75)] if two else [at(.5)]; f, b = (lanes, []) if r['ban'] == 'backward' else ([], lanes)
    elif hi - lo < 3.9: continue
    else: f, b = [at(.75)], [at(.25)]
    cs = list(r['g'].coords); run = [cs[0]]
    for c in cs[1:]:
        run.append(c)
        if use[key(c)] > 1:
            l = LineString(run)
            if l.length > 1 and region.contains(l): edges.append((nodes.setdefault(key(run[0]), len(nodes)), nodes.setdefault(key(run[-1]), len(nodes)), {'primary': 3, 'secondary': 3, 'tertiary': 2}.get(r['cls'], 1), f, b, flat(l.coords)))
            run = [c]
# Lanes too narrow for the traffic, which the way-finder may still use
narrow, known = [], {(e[0], e[1]) for e in edges}
for r in near:
    if r['w'] < 2.8 or r['cls'] == 'service': continue
    cs = list(r['g'].coords); run = [cs[0]]
    for i, c in enumerate(cs[1:]):
        run.append(c)
        if use[key(c)] > 1 or i == len(cs) - 2 or any(key(c) in (key(o['g'].coords[0]), key(o['g'].coords[-1])) for o in near if o is not r):
            l = LineString(run); e = (nodes.setdefault(key(run[0]), len(nodes)), nodes.setdefault(key(run[-1]), len(nodes)))
            if l.length > 1 and region.contains(l) and e not in known: narrow.append((*e, 0 if not r['one'] else 1 if r['ban'] == 'backward' else -1, flat(l.coords)))
            run = [c]
print('traffic pieces', len(edges), 'junction points', len(nodes), 'narrow lanes', len(narrow))
print('poles', sum(len(r) for r, _ in runs), 'parked', len(parked))

# --- Name boards at main junctions, and barricades where roads leave the map ------
boards = []
for r in near:
    if not r['name'] or r['g'].length < 14: continue
    for end in (0, 1):
        p = r['g'].interpolate(min(9, r['g'].length / 2) if end == 0 else r['g'].length - min(9, r['g'].length / 2))
        if any(b[3] == r['name'] and math.dist(b[:2], (p.x, p.y)) < 130 for b in boards): continue
        a = r['g'].interpolate(r['g'].project(p) + .5); yaw = math.atan2(a.x - p.x, a.y - p.y)
        side = r['w'] / 2 + .7; q = (p.x + math.cos(yaw) * side, p.y - math.sin(yaw) * side)
        if region.contains(Point(q)) and not solid2.intersects(Point(q)): boards.append((*q, yaw, r['name']))
gates = []
for r in near:
    x = r['g'].intersection(region.exterior)
    for p in ([x] if x.geom_type == 'Point' else getattr(x, 'geoms', [])):
        a = r['g'].interpolate(r['g'].project(p) + .5); b = r['g'].interpolate(r['g'].project(p) - .5)
        gates.append((p.x, p.y, math.atan2(a.x - b.x, a.y - b.y), r['w']))

# --- Where people walk, and what stands on the pavement ---------------------------
blocked = unary_union([asphalt.buffer(.3), all_b.buffer(.4), *[w.buffer(.35) for w, _ in walls], mural.buffer(.5)]); shapely.prepare(blocked)
walks, props = [], []
# Orchards (Sapota Park): grass with rows of fruit trees. They have dice of their
# own, so that the rest of the town stays as it is.
grove = unary_union([geom(r).buffer(0) for k in ('land_use', 'land') for r in RAW[k] if r.get('class') == 'orchard' and 'POLYGON' in r['wkt']]).intersection(outer).difference(asphalt.buffer(.1)).difference(foot)
if not grove.is_empty:
    green = green.union(grove); plots = plots.difference(grove); dice = random.Random(5); inner = grove.buffer(-3).difference(all_b.buffer(3)); x0, z0, x1, z1 = grove.bounds; n0 = len(trees)
    for a in range(int((x1 - x0) / 15) + 1):
        for b in range(int((z1 - z0) / 15) + 1):
            p = Point(x0 + a * 15 + dice.uniform(-2.5, 2.5), z0 + b * 15 + dice.uniform(-2.5, 2.5))
            if dice.random() < .8 and inner.contains(p) and all((p.x - t[0]) ** 2 + (p.y - t[1]) ** 2 > 36 for t in trees): trees.append((p.x, p.y, dice.uniform(.6, .95)))
    print('orchard', round(grove.area), 'm2', len(trees) - n0, 'trees')
posts = STRtree([Point(t[0], t[1]).buffer(.35) for t in trees] + [Point(p[0], p[1]).buffer(.3) for run, _ in runs for p in run] + [Point(b[0], b[1]).buffer(.9) for b in boards])
near_road, near_house, on_foot = asphalt.buffer(.2), all_b.buffer(.8), foot.buffer(.3)
for g in (near_road, near_house, on_foot): shapely.prepare(g)
placed = []
def stand(x, z, yaw, kind, room):
    p = Point(x, z)
    if not region.contains(p) or len(posts.query(p.buffer(room), 'intersects')) or any(math.dist((x, z), q) < room + 1.6 for q in placed): return
    placed.append((x, z)); props.append((x, z, yaw, kind))
for r in near:
    if r['cls'] == 'service' or r['g'].length < 8: continue
    main = r['cls'] in ('primary', 'secondary', 'tertiary')
    for s in (1, -1):
        l = r['g'].offset_curve(s * (r['w'] / 2 + max(.75, FOOT[r['cls']] * .62)))
        for q in lines(l.intersection(region).difference(blocked)):
            if q.length > 7: walks.append((q.simplify(.15), 2 if main else 1))
        k = r['g'].offset_curve(s * (r['w'] / 2 + (.85 if main else .6))); d = rnd.uniform(5, 16)
        while d < k.length - 3:
            a, b = k.interpolate(d), k.interpolate(d + .4); yaw = math.atan2(b.x - a.x, b.y - a.y) + (0 if s > 0 else math.pi)
            d += rnd.uniform(9, 26) if main else rnd.uniform(14, 40)
            if near_road.contains(a) or near_house.contains(a) or not on_foot.contains(a): continue
            kind = rnd.choices(['cart', 'stall', 'board', 'box', 'bin', 'bollard', 'pot', 'rubbish'], [3, 2.2, 3, 1.6, 2, 3, 2, 1] if main else [.5, .2, .1, .6, 1, 0, 5, 1.6])[0]
            stand(a.x, a.y, yaw, kind, {'cart': 1.5, 'stall': 1.4}.get(kind, .5))
for w, _ in walls:  # pots along house fronts
    if rnd.random() < .5:
        a, b = w.interpolate(.5, normalized=True), w.interpolate(.52, normalized=True)
        for s in (.42, -.42):
            p = w.offset_curve(s).interpolate(.5, normalized=True)
            if foot.contains(p): stand(p.x, p.y, math.atan2(b.x - a.x, b.y - a.y), 'pot', .3); break
scars = []  # patched tar and drain covers
for r in near:
    if r['cls'] == 'service': continue
    d = rnd.uniform(2, 30)
    while d < r['g'].length:
        a, b = r['g'].interpolate(d), r['g'].interpolate(d + .4); yaw = math.atan2(b.x - a.x, b.y - a.y); o = rnd.uniform(-.36, .36) * r['w']
        if region.contains(a): scars.append((a.x + math.cos(yaw) * o, a.y - math.sin(yaw) * o, yaw + rnd.uniform(-.05, .05), rnd.choices([0, 1, 2], [4, 2, 3])[0], rnd.uniform(.7, 1.5)))
        d += rnd.uniform(8, 34)
print('walks', len(walks), round(sum(w.length for w, _ in walks)), 'm, props', len(props), 'scars', len(scars))

# --- Cut into tiles --------------------------------------------------------------
tiles = {}
def tile(x, z):
    k = (math.floor(x / TILE), math.floor(z / TILE))
    if k not in tiles: tiles[k] = dict(i=k[0], j=k[1], **{n: [] for n in ('asphalt', 'foot', 'plot', 'green', 'median', 'kerb', 'build', 'wall', 'door', 'fence', 'dash', 'solid', 'zebra', 'tree', 'park', 'board', 'gate', 'hump', 'prop', 'scar')})
    return tiles[k]
x0, z0, x1, z1 = outer.bounds
cells = [(i, j, box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE)) for i in range(math.floor(x0 / TILE), math.ceil(x1 / TILE)) for j in range(math.floor(z0 / TILE), math.ceil(z1 / TILE))]
rings = lambda p: [flat(list(r.coords)[:-1]) for r in (p.exterior, *p.interiors)]
kerb_lines = asphalt.intersection(outer.buffer(-1)).boundary.difference(outer.buffer(-1.5).exterior.buffer(1.2))
for i, j, cell in cells:
    if not cell.intersects(outer): continue
    t = tile(i * TILE + 1, j * TILE + 1)
    for name, g in (('asphalt', asphalt.intersection(outer)), ('foot', foot), ('plot', plots), ('green', green), ('median', MultiPolygon(medians))):
        t[name] = [rings(p) for p in polys(g.intersection(cell)) if p.area > .02]
    for name, g in (('kerb', kerb_lines),):
        t[name] = [flat(l.coords) for l in lines(shapely.line_merge(g.intersection(cell)) if g.intersects(cell) else LineString())]
    for name in ('dash', 'solid'):
        t[name] = [flat(l.coords) for m in marks[name] for l in lines(m.intersection(cell)) if l.length > 1]
R = lambda v: round(v * 100); Y = lambda v: round(v, 3)
for b in out_b:
    c = b['g'].centroid; tile(c.x, c.y)['build'].append({k: b[k] for k in 'pefks'})
for w, c in walls: tile(*w.centroid.coords[0])['wall'].append([c, *flat(w.coords)])
for d in wall_gates:
    if d.distance(mural) > 2.5: tile(*d.centroid.coords[0])['door'].append(flat(d.coords))
for f in fences: tile(*f.centroid.coords[0])['fence'].append(flat(f.coords))
for x, z, y, w in marks['zebra']: tile(x, z)['zebra'].append([R(x), R(z), Y(y), R(w)])
for x, z, s in trees: tile(x, z)['tree'].append([R(x), R(z), round(s, 2), int(rnd.random() < .09)])
for x, z, y, k, c in parked: tile(x, z)['park'].append([R(x), R(z), Y(y), k, c])
for x, z, y, n in boards: tile(x, z)['board'].append([R(x), R(z), Y(y), n])
for x, z, y, w in gates: tile(x, z)['gate'].append([R(x), R(z), Y(y), R(w)])

for x, z, y, k in props: tile(x, z)['prop'].append([R(x), R(z), Y(y), k])
for x, z, y, k, c in scars: tile(x, z)['scar'].append([R(x), R(z), Y(y), k, round(c, 2)])
for x, z, y, w in humps: tile(x, z)['hump'].append([R(x), R(z), Y(y), R(w)])
print('speed breakers', len(humps))

s = route.interpolate(4); n = route.interpolate(8)
yaw = math.atan2(n.x - s.x, n.y - s.y)
data = dict(tileSize=TILE, bounds=flat(region.exterior.coords), tiles=list(tiles.values()), roads=edges, narrow=narrow, walks=[[n, *flat(w.coords)] for w, n in walks],
    poles=[[int(m), *[[R(x), R(z), Y(y)] for x, z, y in run]] for run, m in runs],
    mural=[flat(m.coords) for m in mural_parts], route=flat(route.simplify(.3).coords), spawn=[R(s.x + math.cos(yaw) * 1.6), R(s.y - math.sin(yaw) * 1.6), Y(yaw)])
(ROOT / 'public/map').mkdir(parents=True, exist_ok=True)
path = ROOT / ('godot/data/map.json' if os.environ.get('BIG') else 'public/map/indiranagar.json')
if os.environ.get('BIG'):  # the invented roads of the country are tied to these junctions, and the pub takes the place of one house
    want = {183: (26.62, 457.37), 181: (18.83, 487.24), 41: (485.19, -1348.65), 38: (490.82, -1356.23)}; ends = {}
    for e in edges: ends[e[0]] = e[-1][:2]; ends[e[1]] = e[-1][-2:]
    for e in narrow: ends[e[0]] = e[-1][:2]; ends[e[1]] = e[-1][-2:]
    swap = {}
    for number, (x, z) in want.items():
        got = min(ends, key=lambda k: math.dist((ends[k][0] / 100, ends[k][1] / 100), (x, z))); print('junction', number, 'was', got, 'off by', round(math.dist((ends[got][0] / 100, ends[got][1] / 100), (x, z)), 2)); swap[got] = number
    spare = max(ends) + 1
    for number in want:
        if number not in swap: swap[number] = spare; spare += 1
    data['roads'] = [(swap.get(e[0], e[0]), swap.get(e[1], e[1]), *e[2:]) for e in edges]; data['narrow'] = [(swap.get(e[0], e[0]), swap.get(e[1], e[1]), *e[2:]) for e in narrow]
    site = shapely.box(23.6, 28.5, 47.1, 45.8)
    for t in data['tiles']:
        for b in t['build']:
            q = Polygon([(b['p'][i] / 100, b['p'][i + 1] / 100) for i in range(0, len(b['p']), 2)]).buffer(0)
            if b['s'] == 29594: b['s'] += 1
            if q.intersection(site).area > 5: b['s'] = 29594; print('makes way for the pub', round(q.area), 'm2')
path.write_text(json.dumps(data, separators=(',', ':')))
print('tiles', len(tiles), 'size kB', path.stat().st_size // 1000, 'gz', len(gzip.compress(path.read_bytes())) // 1000)
