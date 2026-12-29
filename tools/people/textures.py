"""Packs each Rocketbox character's body, head and hair pictures into one file
in public/people/, and gives skin a South Indian range of tones.
  python3 tools/people/textures.py <rocketbox checkout>      Needs: pillow, numpy"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1]) / 'Assets'; OUT = Path(__file__).parents[2] / 'public/people'
# name: how dark the skin becomes (1 = unchanged), tint for the clothes, size
CAST = {'Avatars/Adults/Male_Adult_08': (.76, None, 1024), 'Avatars/Professions/Wood_Male_01': (.85, None, 512), 'Avatars/Adults/Male_Adult_15': (.8, None, 512), 'Avatars/Adults/Male_Adult_14': (.78, None, 512),
        'Avatars/Adults/Male_Adult_07': (.76, None, 512), 'Avatars/Adults/Male_Adult_20': (.72, None, 512), 'Avatars/Adults/Female_Adult_05': (.8, (1.0, .74, .62), 512), 'Avatars/Adults/Female_Adult_02': (.76, (.98, .8, .55), 512),
        'Avatars/Adults/Female_Adult_06': (.75, (.75, .62, .95), 512), 'Avatars/Adults/Female_Adult_09': (.76, None, 512), 'Avatars/Professions/Business_Female_01': (.9, None, 512),
        'Animals/Cow_Brown_01': (1, None, 512), 'Animals/Dog_GermanShepard_01': (1, None, 256)}

def skin_mask(a, soft):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; hi, lo = a.max(-1), a.min(-1); sat = (hi - lo) / np.maximum(hi, 1e-3); hue = np.where(hi > lo, (g - b) / np.maximum(hi - lo, 1e-3) * 60, 0)
    m = ((r >= g) & (g >= b) & (hue > 4) & (hue < 38) & (sat > .16) & (sat < .72) & (hi > .3)).astype(np.float32)
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(soft)), np.float32)[..., None] / 255

def tone(im, k, soft):
    a = np.asarray(im.convert('RGB'), np.float32) / 255; m = skin_mask(a, soft)
    return a * (1 - m) + (a ** (1 + (1 - k) * .55)) * np.array([k ** .75, k ** 1.05, k ** 1.3], np.float32) * m, m

def pack(item):
    rel, (k, tint, H) = item; tex = SRC / rel / 'Textures'; name = rel.split('/')[-1]
    pick = lambda key: next((f for f in sorted(tex.glob('*color*.tga')) if key in f.name), None)
    if rel.startswith('Animals'):
        im = Image.open(next(tex.glob('*color*.tga'))).convert('RGB').resize((H, H), Image.LANCZOS)
        if 'Dog' in name: a = np.asarray(im, np.float32) / 255; g = a.mean(-1, keepdims=True); im = Image.fromarray((np.clip(np.power(g, .55) * [.86, .66, .44], 0, 1) * 255).astype(np.uint8))  # the usual tan street dog
        im.save(OUT / f'{name}.webp', quality=82, method=6); return name
    out = np.zeros((H, H * 2, 4), np.float32); out[..., 3] = 1; hh = round(H * .625)
    body = Image.open(pick('body')).resize((H, H), Image.LANCZOS); a, m = tone(body, k, 1.2)
    legs = np.asarray(body.convert('RGB'), np.float32) / 255
    if tint: a = a * m + a * np.array(tint) * (1 - m)
    out[:, :H, :3] = a
    out[:hh, H:, :3] = tone(Image.open(pick('head')).resize((H, hh), Image.LANCZOS), k, 2)[0]
    if pick('opacity'): op = np.asarray(Image.open(pick('opacity')).convert('RGBA').resize((H, H - hh), Image.LANCZOS), np.float32) / 255; out[hh:, H:] = op; out[hh:, H:, :3] *= .55 if k < .9 else 1
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(OUT / f'{name}.webp', quality=84, method=6, exact=True); return name

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: print(*ex.map(pack, CAST.items()))
