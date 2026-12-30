"""Street names and parks for the in-game map: public/map/names.json. One name number
per road of indiranagar.json, then per narrow lane (0 = no name). Run after build_map.py. Needs: pip install shapely."""
import gzip, json, math, os
from pathlib import Path
import shapely
from shapely.geometry import LineString, Polygon
ROOT = Path(__file__).parent.parent
RAW = json.loads(gzip.decompress((ROOT / 'data/raw.json.gz').read_bytes())); MAP = json.loads((ROOT / ('godot/data/map.json' if os.environ.get('BIG') else 'public/map/indiranagar.json')).read_text())
LON, LAT = 77.64129, 12.97022; KX = 111320 * math.cos(math.radians(LAT)); KZ = 110620
geom = lambda r: shapely.transform(shapely.from_wkt(r['wkt']), lambda a: (a - [LON, LAT]) * [KX, -KZ])
segs = [(r['name'], geom(r)) for r in RAW['segment'] if r.get('class') in ('primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'service')]
names, out = [], []
for p in [e[-1] for e in MAP['roads'] + MAP['narrow']]:
    l = LineString([(p[i] / 100, p[i + 1] / 100) for i in range(0, len(p), 2)]); q = [l.interpolate(t, normalized=True) for t in (.25, .5, .75)]
    d, n = min(((sum(g.distance(x) for x in q), n or '') for n, g in segs), key=lambda e: e[0])
    n = n if d < 9 else ''
    if n and n not in names: names.append(n)
    out.append(names.index(n) + 1 if n else 0)
b = MAP['bounds']; region = Polygon([(b[i] / 100, b[i + 1] / 100) for i in range(0, len(b), 2)]); parks = []
for r in RAW['land_use']:
    if r.get('class') not in ('park', 'orchard', 'pitch', 'playground') or len(r['wkt']) > 200000: continue
    g = geom(r)
    if g.geom_type == 'Polygon' and 150 < g.area < 3e5 and region.buffer(30).contains(g.centroid): parks.append([r['name'] or '', [round(v) for c in g.simplify(1).exterior.coords for v in c[:2]]])
(ROOT / ('godot/data/names.json' if os.environ.get('BIG') else 'public/map/names.json')).write_text(json.dumps({'names': names, 'roads': out, 'parks': parks}, separators=(',', ':'), ensure_ascii=False))
print(len(names), 'names', out.count(0), 'roads without', len(parks), 'parks')
