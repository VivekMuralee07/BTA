"""Packs what tree.py and clumps.py made into public/tex.
  python pack_trees.py <their folder> <jacaranda textures> <island tree textures> <public/tex>"""
import sys, json
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
src, jt, it, out = sys.argv[1:5]; KIND = ['jac', 'isl']
def bleed(im): # spread leaf colour under the see-through parts, so edges do not turn dark or light
    a = np.asarray(im).astype('f') / 255; rgb, al = a[..., :3] * a[..., 3:], a[..., 3:]; acc, w = rgb.copy(), al.copy(); lev = [(rgb, al)]
    while min(lev[-1][0].shape[:2]) > 2: c, d = lev[-1]; h, k = c.shape[0] // 2 * 2, c.shape[1] // 2 * 2; lev.append(tuple((x[:h:2, :k:2] + x[1:h:2, :k:2] + x[:h:2, 1:k:2] + x[1:h:2, 1:k:2]) / 4 for x in (c, d)))
    fill = lev[-1][0] / np.maximum(lev[-1][1], 1e-4)
    for c, d in lev[-2::-1]:
        up = np.repeat(np.repeat(fill, 2, 0), 2, 1); up = np.pad(up, ((0, max(0, c.shape[0] - up.shape[0])), (0, max(0, c.shape[1] - up.shape[1])), (0, 0)), 'edge')[:c.shape[0], :c.shape[1]]; m = np.minimum(1, d * 4); fill = c / np.maximum(d, 1e-4) * m + up * (1 - m)
    return Image.fromarray((np.clip(np.concatenate([fill, al], 2), 0, 1) * 255).astype('uint8'), 'RGBA')
atlas = Image.new('RGBA', (2048, 1536)); nat = Image.new('RGBA', (2048, 1536)); data = {}
for k, n in enumerate(KIND):
    j = json.load(open(f'{src}/{n}.json')); W, H = j['side']; h = round(256 * H / W)
    for i in range(8):
        for im, suf in ((atlas, ''), (nat, '_n')):
            if i < 4: s = Image.open(f'{src}/{n}_spray{i}{suf}.png').convert('RGBA').resize((500, 500), Image.LANCZOS); c = Image.new('RGBA', (512, 512)); c.paste(s, (6, 6)); im.paste(bleed(c), (i * 512, k * 512))
            s = Image.open(f'{src}/{n}_side{i}{suf}.png').convert('RGBA').resize((256, h), Image.LANCZOS); c = Image.new('RGBA', (256, 256)); c.paste(s, (0, 256 - h)); im.paste(bleed(c), (i * 256, 1024 + k * 256))
    u = k * 0.5; j['trunk'] = [[*v[:6], round(u + min(.996, max(.004, v[6])) / 2, 4), round(v[7], 4)] for v in j['trunk']]; data[n] = j
atlas.save(f'{out}/trees.webp', quality=82, alpha_quality=90, method=6); nat.convert('RGB').resize((1024, 768), Image.LANCZOS).save(f'{out}/trees_n.webp', quality=78, method=6)
for suf, a, b in (('', f'{jt}/jacaranda_tree_trunk_diff_2k.jpg', f'{it}/island_tree_02_diff_1k.jpg'), ('_n', f'{jt}/jacaranda_tree_trunk_nor_gl_2k.jpg', f'{it}/island_tree_02_nor_gl_1k.jpg')):
    t = Image.new('RGB', (1024, 512)); [t.paste(Image.open(p).convert('RGB').resize((512, 512), Image.LANCZOS), (x, 0)) for p, x in ((a, 0), (b, 512))]; t.save(f'{out}/trunk{suf}.webp', quality=80, method=6)
json.dump(data, open(f'{out}/trees.json', 'w'), separators=(',', ':'))
# A strip of grass from single clumps
g = Image.new('RGBA', (512, 256)); r = np.random.default_rng(4)
for i in range(15):
    c = Image.open(f'{src}/grass{[5, 6, 7, 6][i % 4]}.png').convert('RGBA'); z = r.uniform(.55, 1.0); w = int(256 * z); c = c.resize((w, int(w * r.uniform(1.3, 2.1))), Image.LANCZOS); c = c if r.random() < .5 else c.transpose(Image.FLIP_LEFT_RIGHT); c = c.crop(c.getbbox()); c = c.crop((0, 0, c.width, min(c.height, 250))); c = ImageEnhance.Brightness(c).enhance(.7 + i / 30); x = int(r.uniform(-20, 512 - c.width + 20)); L = Image.new('RGBA', g.size); L.paste(c, (x, 256 - c.height)); g = Image.alpha_composite(g, L)
bleed(g).save(f'{out}/blades.webp', quality=80, alpha_quality=90, method=6); print({k: len(v['trunk']) for k, v in data.items()})
