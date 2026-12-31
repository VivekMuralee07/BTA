"""Packs each Rocketbox character's body, head and hair pictures into one file
in public/people/, and gives skin a South Indian range of tones.
  python3 tools/people/textures.py <rocketbox checkout>      Needs: pillow, numpy"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

APP = 'app' in sys.argv # for the Android game: more people, and the transparency of body and head says where skin is
SCALE = 2 if 'sharp' in sys.argv or APP else 1; TAIL = '_hd' if SCALE > 1 else ''; HERO = 'Male_Adult_08' # "sharp": the finer pictures and the relief used on High and Ultra
SRC = Path(sys.argv[1]) / 'Assets'; OUT = Path(__file__).parents[2] / ('assets/godot_people' if APP else 'public/people')
# name: how dark the skin becomes (1 = unchanged), tint for the clothes, size
CAST = {'Avatars/Adults/Male_Adult_08': (.76, None, 1024), 'Avatars/Professions/Wood_Male_01': (.85, None, 512), 'Avatars/Adults/Male_Adult_15': (.8, None, 512), 'Avatars/Adults/Male_Adult_14': (.78, None, 512),
        'Avatars/Adults/Male_Adult_07': (.76, None, 512), 'Avatars/Adults/Male_Adult_20': (.72, None, 512), 'Avatars/Adults/Female_Adult_05': (.8, (1.0, .74, .62), 512), 'Avatars/Adults/Female_Adult_02': (.76, (.98, .8, .55), 512),
        'Avatars/Adults/Female_Adult_06': (.75, (.75, .62, .95), 512), 'Avatars/Adults/Female_Adult_09': (.76, None, 512), 'Avatars/Professions/Business_Female_01': (.9, None, 512),
        'Avatars/Professions/Police_Male_01': (.82, 'khaki', 512), 'Avatars/Professions/Police_Male_05': (.74, 'legs', 512),
        'Animals/Cow_Brown_01': (1, None, 512), 'Animals/Dog_GermanShepard_01': (1, None, 256)}

if APP: CAST |= {'Avatars/Adults/Male_Adult_02': (.74, None, 512), 'Avatars/Adults/Male_Adult_10': (.8, None, 512), 'Avatars/Adults/Male_Adult_11': (.56, None, 512), 'Avatars/Adults/Male_Adult_12': (.95, None, 512), 'Avatars/Adults/Male_Adult_17': (.84, None, 512), 'Avatars/Professions/Business_Male_06': (.73, None, 512),
        'Avatars/Professions/Construction_Male_08': (.72, None, 512), 'Avatars/Professions/Security_Male_01': (.74, None, 512), 'Avatars/Adults/Female_Adult_03': (.76, None, 512), 'Avatars/Adults/Female_Adult_07': (.7, None, 512), 'Avatars/Adults/Female_Adult_08': (.62, None, 512), 'Avatars/Adults/Female_Adult_10': (.8, None, 512)}

LATER = {'Avatars/Professions/Military_Male_03': (.72, 'army', 512), 'Avatars/Professions/Military_Male_05': (.8, 'army', 512), 'Avatars/Professions/Business_Male_01': (.78, None, 512), 'Avatars/Professions/Business_Male_03': (.7, 'waiter', 512), 'Avatars/Professions/Medical_Male_01': (.78, None, 512),
         'Avatars/Professions/Medical_Female_01': (.8, None, 512), 'Avatars/Professions/Chef_Female_01': (.76, None, 512), 'Avatars/Professions/Pilot_Male_03': (.74, None, 512), 'Avatars/Professions/Gardener_Male_01': (.72, None, 512)}
if 'add' in sys.argv: CAST = LATER # only the characters who came with the big places

def skin_all(a, head): # skin without holes or hard edges: how likely by colour, then evened out
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; hi, lo = a.max(-1), a.min(-1); sat = (hi - lo) / np.maximum(hi, 1e-3); hue = np.where(hi > lo, (g - b) / np.maximum(hi - lo, 1e-3) * 60, 0); S = lambda x, p, q: np.clip((x - p) / (q - p), 0, 1)
    m = S(hue, -14, -4) * S(-hue, -46, -38) * S(sat, .08, .16) * S(hi, .16, .3) if head else S(hue, 2, 7) * S(-hue, -38, -31) * S(sat, .14, .22) * S(-sat, -.78, -.7) * S(hi, .34, .46)
    q = Image.fromarray((m * 255).astype(np.uint8)); w = a.shape[0] // 340 * 2 + 1; q = q.filter(ImageFilter.MedianFilter(w)).filter(ImageFilter.GaussianBlur(w * .6)); return np.asarray(q, np.float32)[..., None] / 255

def tone_all(im, k, head): # darker, warmer skin, with less of the painted-on red
    a = np.asarray(im.convert('RGB'), np.float32) / 255; m = skin_all(a, head); s = np.clip(a, 0, 1) ** (1 + (1 - k) * .45); l = s.mean(-1, keepdims=True); s = l + (s - l) * .86; return a * (1 - m) + s * np.array([k ** .7, k ** .95, k ** 1.15], np.float32) * m, m

def skin_mask(a, soft):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; hi, lo = a.max(-1), a.min(-1); sat = (hi - lo) / np.maximum(hi, 1e-3); hue = np.where(hi > lo, (g - b) / np.maximum(hi - lo, 1e-3) * 60, 0)
    m = ((r >= g) & (g >= b) & (hue > 4) & (hue < 38) & (sat > .16) & (sat < .72) & (hi > .3)).astype(np.float32)
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(soft)), np.float32)[..., None] / 255

def tone(im, k, soft):
    a = np.asarray(im.convert('RGB'), np.float32) / 255; m = skin_mask(a, soft)
    return a * (1 - m) + (a ** (1 + (1 - k) * .55)) * np.array([k ** .75, k ** 1.05, k ** 1.3], np.float32) * m, m

def khaki(a, every=False): # blue uniform cloth to the khaki of the Karnataka police; or dark trousers
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; m = ((b > r + .03) & (b >= g)) if not every else (a.max(-1) < .42) & (a.max(-1) > .09)
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)), np.float32)[..., None] / 255; l = a.mean(-1, keepdims=True)
    return a * (1 - m) + np.clip(l * np.array([1.2, .97, .62]) * (1.05 if not every else 1.9), 0, 1) * m

def relief(rel): # the bumps of cloth and skin, packed the same way, with how much each part shines in the blue channel
    tex = SRC / rel / 'Textures'; name = rel.split('/')[-1]; H = 1024 if name == HERO else 512; hh = round(H * .625); out = np.full((H, H * 2, 3), 128, np.float32); out[..., 2] = 40
    for part, box in (('body', (0, 0, H, H)), ('head', (H, 0, H, hh))):
        x, y, w, h = box; n = np.asarray(Image.open(next(f for f in tex.glob('*normal*.tga') if part in f.name and ' - ' not in f.name)).convert('RGB').resize((w, h), Image.LANCZOS), np.float32); g = np.asarray(Image.open(next(f for f in tex.glob('*specular*.tga') if part in f.name)).convert('L').resize((w, h), Image.LANCZOS), np.float32); out[y:y + h, x:x + w, :2] = n[..., :2]; out[y:y + h, x:x + w, 2] = g
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(OUT / f'{name}_n.webp', quality=86, method=6)

def pack(item):
    rel, (k, tint, H) = item; H *= SCALE; tex = SRC / rel / 'Textures'; name = rel.split('/')[-1]
    pick = lambda key: next((f for f in sorted(tex.glob('*color*.tga')) if key in f.name), None)
    if rel.startswith('Animals'):
        im = Image.open(next(tex.glob('*color*.tga'))).convert('RGB').resize((H, H), Image.LANCZOS)
        if 'Dog' in name: a = np.asarray(im, np.float32) / 255; g = a.mean(-1, keepdims=True); im = Image.fromarray((np.clip(np.power(g, .55) * [.86, .66, .44], 0, 1) * 255).astype(np.uint8))  # the usual tan street dog
        im.save(OUT / f'{name}.webp', quality=82, method=6); return name
    out = np.zeros((H, H * 2, 4), np.float32); out[..., 3] = 1; hh = round(H * .625)
    body = Image.open(pick('body')).resize((H, H), Image.LANCZOS); a, m = tone_all(body, k, False) if APP else tone(body, k, 1.2 * H / 512 if SCALE > 1 else 1.2)
    legs = np.asarray(body.convert('RGB'), np.float32) / 255
    if tint == 'khaki': a = khaki(a)
    elif tint == 'legs': a = khaki(a, True)
    elif tint and not isinstance(tint, str): a = a * m + a * np.array(tint) * (1 - m)
    q = H // 512
    if tint == 'khaki': # no real force's flag or badge on the sleeves
        for x0, y0, x1, y1 in ((54, 252, 94, 284), (415, 250, 456, 290)): x0, y0, x1, y1 = (c * q for c in (x0, y0, x1, y1)); a[y0:y1, x0:x1] = a[y1:y1 + (y1 - y0), x0:x1][::-1]
    if tint == 'legs': b = np.asarray(body.convert('RGB'), np.float32)[:225 * q] / 255; l = b.mean(-1, keepdims=True); keep = (np.arange(H) > 135 * q) & (np.arange(H) < 355 * q); a[:225 * q] = np.where(keep[None, :, None], a[:225 * q], np.clip((l * 1.5 + .16) * np.array([1.2, .97, .62]), 0, 1))
    if tint == 'army': # an invented private army: dark olive cloth, and nobody's flag, badge or rank
        u = H / 500; P = ((66, 246, 112, 304), (394, 242, 436, 306)) + (((192, 268, 224, 288), (242, 290, 262, 310), (296, 268, 324, 288)) if '05' in name else ())
        for x0, y0, x1, y1 in P: x0, y0, x1, y1 = (int(c * u) for c in (x0, y0, x1, y1)); h = y1 - y0; a[y0:y1, x0:x1] = a[y1:y1 + h, x0:x1][::-1]
        l = a.mean(-1, keepdims=True); a = a * m + np.clip(l ** 1.25 * np.array([.62, .66, .46]), 0, 1) * (1 - m)
    if tint == 'waiter': # a cream jacket over dark trousers
        u = H / 500; Y, X = np.mgrid[0:H, 0:H] / u; coat = ((X > 145) & (X < 356) & (Y < 424) & ~((abs(X - 249) < 26) & (Y > 218) & (Y < 312))) | ((Y > 219) & (Y < 413)); dark = a.max(-1) < .42; w = (coat & dark)[..., None]; l = a.mean(-1, keepdims=True); a = np.where(w, np.clip((l * 2.6 + .36), 0, 1) * np.array([1, .95, .84]), a)
    out[:, :H, :3] = a
    face = Image.open(pick('head')).resize((H, hh), Image.LANCZOS); fa, fm = tone_all(face, k, True) if APP else tone(face, k, 2 * SCALE); out[:hh, H:, :3] = fa
    if APP: out[:, :H, 3:] = .5 + .5 * m; out[:hh, H:, 3:] = .5 + .5 * fm
    if tint == 'khaki': out[:hh, H:, :3] = khaki(out[:hh, H:, :3])
    if tint == 'army': f = out[:hh, H:, :3]; out[:hh, H:, :3] = f * fm + np.clip(f.mean(-1, keepdims=True) ** 1.25 * np.array([.62, .66, .46]), 0, 1) * (1 - fm)
    if tint == 'legs': out[190 * q:235 * q, H + 60 * q:H + 125 * q, :3] = .06
    if pick('opacity'): op = np.asarray(Image.open(pick('opacity')).convert('RGBA').resize((H, H - hh), Image.LANCZOS), np.float32) / 255; out[hh:, H:] = op; out[hh:, H:, :3] *= .55 if k < .9 else 1
    if APP and not pick('opacity') and (pick('helmet') or pick('equipment')): out[hh:, H:, :3] = np.asarray(Image.open(pick('helmet') or pick('equipment')).convert('RGB').resize((H, H - hh), Image.LANCZOS), np.float32) / 255 * .8
    if tint == 'army' and pick('helmet'): out[hh:, H:, :3] = np.clip(out[hh:, H:, :3].mean(-1, keepdims=True) ** 1.2 * np.array([.7, .74, .52]), 0, 1)
    Image.fromarray((np.clip(out, 0, 1) * 255 + (.5 if APP else 0)).astype(np.uint8)).save(OUT / f'{name}{TAIL}.webp', quality=86 if APP else 80, method=6 if not APP else 5, exact=True); return name

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: people = {k: v for k, v in CAST.items() if SCALE == 1 or not k.startswith('Animals')}; print(*ex.map(pack, people.items())); SCALE > 1 and list(ex.map(relief, people))
