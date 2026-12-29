"""Compress the baked PNGs to WebP: python3 tools/bake/pack.py <bake folder>. Needs pillow, numpy."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
src, out = Path(sys.argv[1]), Path(__file__).parent.parent.parent / 'public/tex'
for n, q in (('facade', 86), ('facade_n', 90), ('facade_o', 88), ('signs', 86), ('mural', 88)):
    Image.open(src / f'{n}.png').convert('RGB').save(out / f'{n}.webp', quality=q, method=6)
for n, fill in (('leaves', (58, 74, 34)), ('blossom', (214, 150, 186)), ('litter', (130, 115, 70))):
    a = np.asarray(Image.open(src / f'{n}.png').convert('RGBA')).copy()
    a[a[..., 3] < 8, :3] = fill  # no dark halo round the edges
    Image.fromarray(a).save(out / f'{n}.webp', quality=88, method=6, exact=True)
