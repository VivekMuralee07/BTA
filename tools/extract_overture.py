"""Download the raw map once: OpenStreetMap-based roads, buildings and street
furniture for Indiranagar, from the Overture Maps public bucket, into data/raw.json.gz.
Needs: pip install pyarrow shapely. Not needed to build or run the game."""
import gzip, json, os
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, shapely
from pathlib import Path

RELEASE = '2026-12-16.0'
W, S, E, N = 77.6355, 12.9640, 77.6485, 12.9855
OUT = Path(__file__).parent.parent / 'data' / 'raw.json.gz'
KEEP = {
    'theme=transportation/type=segment': ['class', 'subclass', 'access_restrictions'],
    'theme=buildings/type=building': ['height', 'num_floors', 'class', 'subtype'],
    'theme=base/type=land_use': ['class', 'subtype'],
    'theme=base/type=land': ['class', 'subtype'],
    'theme=base/type=infrastructure': ['class', 'subtype'],
}

def main():
    kw = dict(anonymous=True, region='us-west-2')
    if os.environ.get('HTTPS_PROXY'): kw['proxy_options'] = os.environ['HTTPS_PROXY']
    if os.environ.get('SSL_CERT_FILE'): kw['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
    s3 = fs.S3FileSystem(**kw)
    f = pc.field
    box = (f('bbox', 'xmin') < E) & (f('bbox', 'xmax') > W) & (f('bbox', 'ymin') < N) & (f('bbox', 'ymax') > S)
    out = {}
    for path, props in KEEP.items():
        t = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/{path}', filesystem=s3, format='parquet')
        rows = t.to_table(filter=box, columns=['names', 'sources', 'geometry', *props]).to_pylist()
        name = path.split('type=')[1]
        out[name] = [{
            'name': (r['names'] or {}).get('primary'), 'source': r['sources'][0]['dataset'],
            **{p: r[p] for p in props if r[p] is not None},
            'wkt': shapely.to_wkt(shapely.from_wkb(r['geometry']), rounding_precision=7),
        } for r in rows]
        print(name, len(rows), flush=True)
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_bytes(gzip.compress(json.dumps(out, default=str).encode(), 9, mtime=0))

main()
