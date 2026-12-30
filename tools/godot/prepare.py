# Copies pictures from the browser game into the Godot project and writes how each is to be imported.
import os, shutil, sys, glob
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); g = os.path.join(root, 'godot'); src = sys.argv[1]
for d in ('tex', 'people', 'data', 'fonts'): os.makedirs(os.path.join(g, d), exist_ok=True)
PEOPLE = {}
def put(f, to, normal=0, mode=2, mips=True, hq=True):
    if not os.path.exists(to) or os.path.getmtime(f) > os.path.getmtime(to): shutil.copy2(f, to)
    name = os.path.relpath(to, g); imp = f'''[remap]
importer="texture"
type="CompressedTexture2D"
[deps]
source_file="res://{name}"
[params]
compress/mode={mode}
compress/high_quality={'true' if hq else 'false'}
compress/lossy_quality=0.9
compress/normal_map={normal}
compress/channel_pack=0
mipmaps/generate={'true' if mips else 'false'}
mipmaps/limit=-1
roughness/mode=0
process/fix_alpha_border=true
process/premult_alpha=false
process/size_limit=0
detect_3d/compress_to=0
'''
    p = to + '.import'
    if not os.path.exists(p): open(p, 'w').write(imp)
for f in glob.glob(f'{root}/public/tex/*.webp') + glob.glob(f'{root}/assets/godot_tex/*.webp') + glob.glob(f'{src}/tex/*.png'):
    n = os.path.basename(f); flat = n.startswith(('sky', 'env', 'grid')); put(f, f'{g}/tex/{n}', normal=1 if n[:-5].endswith('_n') else 2, mode=0 if flat else 2, mips=not flat)
for f in glob.glob(f'{root}/public/people/*.webp'):
    if os.path.exists(f[:-5] + '_hd.webp'): continue # the finer one is used
    put(f, f'{g}/people/{os.path.basename(f)}', normal=2)
for f in glob.glob(f'{src}/*.bin.gz'): shutil.copy2(f, f'{g}/data/')
for n, to in (('indiranagar', 'map'), ('names', 'names')): shutil.copy2(f'{root}/public/map/{n}.json', f'{g}/data/{to}.json')
print(len(os.listdir(f'{g}/tex')), len(os.listdir(f'{g}/people')))
