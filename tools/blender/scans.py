"""Small tiles of the scanned surfaces used by the places:  python scans.py <scans/tex> <places folder> <output folder>"""
import sys, json, struct, gzip, os, glob
from PIL import Image
SRC, VEN, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); need = {}
for f in glob.glob(f'{VEN}/*.bin'):
    b = gzip.open(f).read(); h = json.loads(b[4:4 + struct.unpack('<I', b[:4])[0]])
    for g in h['arch'] + h['ext']: need.setdefault(g['tex'] + ('_g' if g['grey'] else ''), (g['tex'], g['grey'], False)); g['ext'] and need.setdefault(g['tex'] + '_n', (g['tex'], 0, True))
for out, (t, grey, nrm) in need.items():
    im = Image.open(f"{SRC}/{t}_{'n' if nrm else 'd'}.jpg").convert('RGB').resize((512, 512), Image.LANCZOS)
    if grey: im = Image.blend(im, im.convert('L').convert('RGB'), grey)
    im.save(f'{OUT}/{out}.webp', quality=74, method=6)
print(len(need), 'pictures', sum(os.path.getsize(f'{OUT}/{o}.webp') for o in need) // 1000, 'kB')
