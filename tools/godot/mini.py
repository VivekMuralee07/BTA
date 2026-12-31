"""Small copies of every picture in one: what the live mirrors look things up in. Writes godot/tex/mini.webp and godot/data/mini.json"""
import glob, json, os, sys; from PIL import Image
g = os.path.join(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')), 'godot'); W = 2048; L = []
SKIP = ('_n', '_o', '_light', 'mini', '_pano', 'wear', 'dust', 'scar', 'marks', 'litter', 'splat'); BIG = ('_props', 'facade', 'signs', 'trees', 'palmleaf', 'blades', 'boards', 'mural', 'fence', 'gate', 'skin_')
for f in sorted(glob.glob(f'{g}/tex/*') + glob.glob(f'{g}/rooms/*') + glob.glob(f'{g}/people/*') + glob.glob(f'{g}/guns/*')):
    n, e = os.path.splitext(os.path.basename(f))
    if e not in ('.webp', '.png') or n.endswith(SKIP) or n.startswith(('sky', 'env', 'grid', 'west', 'guide_', 'mini', 'street')) or n in SKIP: continue
    s = 192 if any(b in n for b in BIG) else 96 if '/people/' in f else 64; im = Image.open(f).convert('RGBA')
    if n == 'facade': im.putalpha(Image.open(f'{g}/tex/facade_o.webp').convert('RGB').getchannel(0).resize(im.size).point(lambda v: 64 + v * 191 // 255)) # where the wall's own paint goes; not on glass
    L.append((s, n, im.resize((s, s), Image.BOX if im.width > s * 2 else Image.LANCZOS)))
L.append((64, 'white', Image.new('RGBA', (64, 64), (255, 255, 255, 255)))); L.sort(key=lambda q: (-q[0], q[1])); x = y = row = 0; at = {}; P = []
for s, n, im in L:
    if x + s > W: x = 0; y += row; row = 0
    P.append((im, x, y)); at[n] = [x, y, s]; x += s; row = max(row, s)
H = (y + row + 3) // 4 * 4; o = Image.new('RGBA', (W, H)); [o.paste(im, (a, b)) for im, a, b in P]; o.save(f'{g}/tex/mini.webp', quality=88, method=6, exact=True); p = f'{g}/tex/mini.webp.import'; os.path.exists(p) or open(p, 'w').write('[remap]\nimporter="texture"\ntype="CompressedTexture2D"\n[deps]\nsource_file="res://tex/mini.webp"\n[params]\ncompress/mode=1\ncompress/lossy_quality=0.8\nmipmaps/generate=false\nprocess/fix_alpha_border=false\ndetect_3d/compress_to=0\n'); json.dump(dict(w=W, h=H, at=at), open(f'{g}/data/mini.json', 'w'), separators=(',', ':')); print('mini', len(L), 'pictures', W, H)
