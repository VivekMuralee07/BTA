#!/usr/bin/env python3
"""squeeze.py in.apk out.apk: packs the pictures inside the app (Godot stores them unpacked). Same pictures, much smaller download."""
import sys, zipfile, zlib
from concurrent.futures import ThreadPoolExecutor
src = zipfile.ZipFile(sys.argv[1]); items = src.infolist(); data = [src.read(i) for i in items]
def small(k): return items[k].filename.endswith(('.ctex', '.scn')) and len(zlib.compress(data[k], 6)) < len(data[k]) * 0.96
with ThreadPoolExecutor(4) as pool: pack = list(pool.map(small, range(len(items))))
with zipfile.ZipFile(sys.argv[2], 'w', compresslevel=9) as out:
    for i, d, p in zip(items, data, pack):
        n = zipfile.ZipInfo(i.filename, i.date_time); n.external_attr = i.external_attr; n.compress_type = zipfile.ZIP_DEFLATED if p or i.compress_type else zipfile.ZIP_STORED; out.writestr(n, d)
print(sum(pack), 'pictures packed')
