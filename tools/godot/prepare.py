# Copies pictures from the browser game into the Godot project and writes how each is to be imported.
import os, shutil, sys, glob, gzip
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); g = os.path.join(root, 'godot'); src = sys.argv[1]
for d in ('tex', 'people', 'data', 'fonts', 'rooms', 'faces', 'guns'): os.makedirs(os.path.join(g, d), exist_ok=True)
PEOPLE = {}
def put(f, to, normal=0, mode=2, mips=True, hq=True, most=0):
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
process/size_limit={most}
detect_3d/compress_to=0
'''
    p = to + '.import'
    if not os.path.exists(p): open(p, 'w').write(imp)
WIDE = {'sand', 'hill', 'rock', 'dirt', 'grass'} # broad ground seen mostly from afar: half the memory
own = {os.path.basename(f) for f in glob.glob(f'{root}/assets/godot_tex/*.webp')}
for f in [f for f in glob.glob(f'{root}/public/tex/*.webp') if os.path.basename(f) not in own] + glob.glob(f'{root}/assets/godot_tex/*.webp') + glob.glob(f'{src}/tex/*.png'):
    if os.path.basename(f).startswith('pavers'): continue # only the browser version lays these
    n = os.path.basename(f); flat = n.startswith(('sky', 'env', 'grid', 'west')); put(f, f'{g}/tex/{n}', normal=1 if n[:-5].endswith('_n') else 2, mode=0 if flat else 2, mips=not flat, hq=n[:-5] not in WIDE | {'yard'}, most=1536 if n[:-5] in WIDE | {'rock_n'} else 0)
for f in glob.glob(f'{root}/assets/godot_people/*.webp') + glob.glob(f'{root}/public/people/[CD]*_[DBG]*_01.webp'): # the people, then the cow and the dog
    put(f, f'{g}/people/{os.path.basename(f)}', normal=2)
for f in glob.glob(f'{root}/public/venues/*.webp'): # the rooms behind the doors
    n = os.path.basename(f)
    if not n.endswith('_pano.webp'): put(f, f'{g}/rooms/{n}', normal=1 if n[:-5].endswith('_n') else 2, mips=not n[:-5].endswith('_light'))
for f in glob.glob(f'{root}/assets/godot_rooms/*.webp'): put(f, f'{g}/rooms/{os.path.basename(f)}', normal=2, mode=1 if f.endswith('_pano.webp') else 2, mips=not f.endswith('_light.webp'), most=0 if os.path.basename(f).split('_')[0] in ('palace', 'base', 'port', 'hotel', 'lab', 'fort') else 1024) # rooms only the app has
for f in glob.glob(f'{root}/public/venues/*.bin') + glob.glob(f'{root}/assets/godot_rooms/*.bin'):
    b = open(f, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b
    open(f'{g}/data/room_{os.path.basename(f)}.gz', 'wb').write(gzip.compress(b, 9))
for f in glob.glob(f'{root}/public/story/*.webp') + glob.glob(f'{root}/assets/godot_faces/*.webp'): put(f, f'{g}/faces/{os.path.basename(f)}', normal=2, mode=0, mips=False)
for f in glob.glob(f'{root}/assets/godot_guns/*'):
    if f.endswith('.webp'): put(f, f'{g}/guns/{os.path.basename(f)}', normal=2)
    else: shutil.copy2(f, f'{g}/data/')
put(f'{root}/assets/godot_metro/signs.webp', f'{g}/tex/metro_signs.webp', normal=2); shutil.copy2(f'{root}/assets/godot_metro/signs.json', f'{g}/data/metro_signs.json') # the signs of the metro
put(f'{root}/assets/godot_future/signs.webp', f'{g}/tex/future_signs.webp', normal=2) # the light pictures of the future city
if os.path.exists(f'{root}/assets/godot_voices/voices.bin'): shutil.copy2(f'{root}/assets/godot_voices/voices.bin', f'{g}/data/')
for f in glob.glob(f'{src}/*.bin.gz'): shutil.copy2(f, f'{g}/data/')
# Everybody shares the same movements, megabytes apart: a packer that remembers that far back makes a sixth of it (pip install brotli)
f = f'{g}/data/people.bin.gz'
if os.path.exists(f):
    import brotli, gzip, struct # slow, about two minutes, so only when the people have changed
    if not os.path.exists(f[:-3] + '.br') or os.path.getmtime(f[:-3] + '.br') < os.path.getmtime(f): b = gzip.open(f).read(); open(f[:-3] + '.br', 'wb').write(struct.pack('<I', len(b)) + brotli.compress(b, quality=11, lgwin=24))
    os.remove(f)
print(len(os.listdir(f'{g}/tex')), len(os.listdir(f'{g}/people')))
import subprocess; subprocess.run([sys.executable, os.path.join(root, 'tools/godot/sites.py')], check=True)
