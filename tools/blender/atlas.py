"""Joins the rendered bays into the three facade pictures.  python atlas.py <render folder>"""
import sys; from PIL import Image
SRC, C = sys.argv[1], 512; out = __file__.rsplit('/', 3)[0] + '/public/tex/'
for kind, name, q in (('c', 'facade', 82), ('n', 'facade_n', 84), ('o', 'facade_o', 80)):
    im = Image.new('RGB', (C * 4, C * 5))
    for i in range(20): im.paste(Image.open(f'{SRC}/{i}_{kind}.png').convert('RGB'), (i % 4 * C, i // 4 * C))
    im.save(f'{out}{name}.webp', quality=q, method=6)
