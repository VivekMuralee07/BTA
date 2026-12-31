"""Shared helpers for the Blender scripts. Scans come from Poly Haven (CC0);
SRC is the folder they were downloaded to (see get_assets.py)."""
import bpy, os, math, random
from mathutils import Vector as V, Matrix
SRC = os.environ.get('SCANS', 'scans')
R = random.Random(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); CACHE.clear(); MODELS.clear()
CACHE, MODELS = {}, {}; FINE, WELD = True, False
def link(o): bpy.context.scene.collection.objects.link(o); return o

def mat(name, tex=None, scale=1.0, col=(1, 1, 1), rough=0.7, metal=0.0, mask=0.0, grey=0.0, lift=1.0, emit=None, bump=1.0):
    """Principled material from a scan (box mapped in metres) or a plain colour. mask: 1 wall paint, .5 glass, 0 the rest"""
    if name in CACHE: return CACHE[name]
    m = CACHE[name] = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    m['mask'], m['rough'], m['metal'] = mask, rough, metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0; b.inputs['Base Color'].default_value = (*col, 1)
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if tex:
        tc, mp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'); l.new(tc.outputs['Object' if tex[0] != '!' else 'UV'], mp.inputs[0]); tex = tex.strip('!'); mp.inputs['Scale'].default_value = (1 / scale,) * 3
        def img(kind, data):
            p = f'{SRC}/tex/{tex}_{kind}.jpg'
            if not os.path.exists(p): return None
            i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(p, check_existing=True); i.projection = 'BOX'; i.projection_blend = 0.2
            if data: i.image.colorspace_settings.name = 'Non-Color'
            l.new(mp.outputs[0], i.inputs[0]); return i
        d = img('d', False)
        if d:
            hs = n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 1 - grey; hs.inputs['Value'].default_value = lift; l.new(d.outputs[0], hs.inputs['Color'])
            mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; l.new(hs.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*col, 1); l.new(mx.outputs[2], b.inputs['Base Color'])
        q = img('n', True)
        if q: nm = n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump; l.new(q.outputs[0], nm.inputs['Color']); l.new(nm.outputs[0], b.inputs['Normal'])
    return m

def mesh(name, verts, faces, m, uvs=None):
    d = bpy.data.meshes.new(name); d.from_pydata(verts, [], faces); d.update()
    if uvs: u = d.uv_layers.new(name='UVMap'); [setattr(u.data[i], 'uv', uvs[i]) for i in range(len(uvs))]
    if m: d.materials.append(m)
    return link(bpy.data.objects.new(name, d))

def box(x0, y0, z0, x1, y1, z1, m, bevel=0.0, name='box'):
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    o = mesh(name, v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], m)
    if bevel and FINE: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
    return o

def cyl(x, y, z0, z1, r, m, seg=24, r2=None, axis='z', name='cyl'):
    q = r if r2 is None else r2; h = (z1 - z0) / 2; c = [(math.cos(i * 6.283185 / seg), math.sin(i * 6.283185 / seg)) for i in range(seg)]
    o = mesh(name, [(a * r, b * r, -h) for a, b in c] + [(a * q, b * q, h) for a, b in c], [(i, (i + 1) % seg, (i + 1) % seg + seg, i + seg) for i in range(seg)] + [tuple(range(seg))[::-1], tuple(range(seg, seg * 2))], m)
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    if axis == 'z': o.location = (x, y, (z0 + z1) / 2)
    elif axis == 'y': o.rotation_euler = (math.pi / 2, 0, 0); o.location = (x, (z0 + z1) / 2, y)  # y is then the height
    else: o.rotation_euler = (0, math.pi / 2, 0); o.location = ((z0 + z1) / 2, x, y)
    return o

def model(name, x, y, z, turn=0, size=1.0, part=None, tris=None, tint=None, want=None):
    """Place a scanned model with its base at z. part: index of one object in the file. tris: thin it out"""
    key = (name, part, tris, tint)
    if key not in MODELS:
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in old]; ms = sorted([o for o in new if o.type == 'MESH'], key=lambda o: o.name)
        if part is not None: ms = [ms[part]]
        out = []
        for o in ms:
            d = o.data.copy(); d.transform(o.matrix_world); d.calc_loop_triangles(); out.append(d)
        lo = V([min(v.co[i] for d in out for v in d.vertices) for i in range(3)]); hi = V([max(v.co[i] for d in out for v in d.vertices) for i in range(3)]); c = V(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)); total = sum(len(d.loop_triangles) for d in out)
        for d in out: d.transform(Matrix.Translation(-c))
        for o in new: bpy.data.objects.remove(o)
        if tris and total > tris:
            for i, d in enumerate(out):
                t = link(bpy.data.objects.new('t', d)); e = WELD and t.modifiers.new('w', 'WELD'); k = t.modifiers.new('d', 'DECIMATE'); k.ratio = tris / total; bpy.context.view_layer.update(); nd = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); out[i] = nd
        MODELS[key] = (out, hi - lo)
    ds, dim = MODELS[key]; obs = []
    k = size if want is None else want / dim.z
    for d in ds: o = link(bpy.data.objects.new(name, d)); o.location = (x, y, z); o.rotation_euler = (0, 0, math.radians(turn)); o.scale = (k,) * 3; obs.append(o)
    return obs

if os.environ.get('PLAN'):  # only the plan is wanted: nothing is really made
    class Nothing:
        def __init__(s): s.__dict__.update(location=V((0, 0, 0)), rotation_euler=V((0, 0, 0)), scale=V((1, 1, 1)), matrix_basis=Matrix(), data=s, polygons=[], modifiers=s, materials=[])
        def __getattr__(s, k): return lambda *a, **q: Nothing()
    mesh = lambda *a, **k: Nothing(); model = lambda *a, **k: [Nothing()]
def lamp(x, y, z, watts, size=0.3, col=(1, 0.82, 0.6)):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = watts; d.size = size; d.color = col; o = link(bpy.data.objects.new('l', d)); o.location = (x, y, z); return o

def world(level, col=(1, 1, 1)):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = level

def cycles(samples, w, h, threads=1, bounces=5):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = bounces; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.threads_mode = 'FIXED'; s.render.threads = threads; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; return s

# --- Goods, clothes and curtains, for shop windows and rooms
def curtain(x0, x1, z0, z1, y, col, folds=16):
    m = mat(f'cur{col}', 'fabric_pattern_05', 0.4, col=col, rough=0.95, grey=1, lift=1.8); n = 90; v = []; f = []; p = R.random() * 6
    for i in range(n + 1): t = i / n; x = x0 + (x1 - x0) * t; q = math.sin(t * folds * 6.283 * (x1 - x0) + p) * 0.035 + math.sin(t * 9 + p) * 0.02; v += [(x, y + q * 1.3, z0), (x, y + q, z1)]
    for i in range(n): f.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
    o = mesh('curtain', v, f, m); [setattr(q, 'use_smooth', True) for q in o.data.polygons]

PACK = [(0.8, 0.12, 0.08), (0.95, 0.72, 0.1), (0.1, 0.32, 0.62), (0.12, 0.45, 0.22), (0.9, 0.88, 0.8), (0.85, 0.36, 0.1), (0.5, 0.12, 0.35), (0.15, 0.55, 0.6)]
def goods(x0, x1, z, y, hmax):
    x = x0 + 0.03
    while x < x1 - 0.1:
        k = R.random() * (1 if FINE else 2.6); w = R.uniform(0.09, 0.2); h = min(hmax, R.uniform(0.14, 0.32)); c = R.choice(PACK)
        if k < 0.12: model('ceramic_vase_01', x + 0.1, y, z, want=min(hmax, 0.32)); w = 0.2
        elif k < 0.2: model('brass_vase_01', x + 0.08, y, z, want=min(hmax, 0.36)); w = 0.16
        elif k < 0.26: model('boombox', x + 0.24, y, z, want=min(hmax, 0.3), tris=6000); w = 0.48
        else:
            for q in range(R.choice((1, 2, 3))):
                if x + w > x1: break
                box(x, y - 0.1, z, x + w, y + 0.08, z + h, mat(f'p{c}', col=c, rough=0.45), 0.004); d = R.choice(PACK); box(x + 0.012, y - 0.103, z + h * 0.52, x + w - 0.012, y - 0.099, z + h * 0.8, mat(f'p{d}', col=d, rough=0.45)); x += w + 0.008
            w = 0
        x += w + 0.02
def shelves(x0, x1, z0, z1, y, n, m):
    for i in range(n): z = z0 + (z1 - z0) * i / n; box(x0, y - 0.14, z - 0.03, x1, y + 0.16, z, m); goods(x0, x1, z, y, (z1 - z0) / n - 0.06)
    for x in (x0, (x0 + x1) / 2, x1): box(x - 0.015, y - 0.14, z0 - 0.03, x + 0.015, y + 0.16, z1, m)

def dress(x, y, z, col, h=1.72):
    """A shop dummy in a dress or kurta: turned shapes with cloth folds"""
    skin = mat('dummy', col=(0.72, 0.62, 0.52), rough=0.35); cl = mat(f'cl{col}', 'fabric_pattern_05', 0.35, col=col, rough=0.9, grey=1, lift=2); k = h / 1.72
    prof = [(0.0, 1.72, 0), (0.06, 1.70, 0), (0.082, 1.62, 0), (0.075, 1.54, 0), (0.05, 1.49, 0), (0.05, 1.44, 0)]; body = [(0.09, 1.43), (0.175, 1.38), (0.17, 1.22), (0.13, 1.06), (0.16, 0.9), (0.21, 0.72), (0.25, 0.5), (0.28, 0.38)]
    for pr, m, fold in (([(a, b) for a, b, _ in prof], skin, 0), (body, cl, 1)):
        v = []; f = []; n = 48 if FINE else 28
        for i, (r, zz) in enumerate(pr):
            for j in range(n): a = j / n * 6.2832; q = r * (1 + fold * max(0, 1.0 - zz) * 0.16 * math.sin(a * 11 + i * 0.3)); v.append((x + math.cos(a) * q, y + math.sin(a) * q * (0.68 if fold else 0.9), z + zz * k))
        for i in range(len(pr) - 1):
            for j in range(n): f.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
        o = mesh('dress', v, f, m); sub = FINE and o.modifiers.new('s', 'SUBSURF');
        if sub: sub.levels = sub.render_levels = 1
        [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    for s in (-1, 1): a = cyl(x + s * 0.21, y, z + 0.86 * k, z + 1.4 * k, 0.03, cl if R.random() < 0.6 else skin, 14, 0.042); a.rotation_euler = (0, s * -0.1, 0); cyl(x + s * 0.07, y, z, z + 0.42 * k, 0.028, skin, 12, 0.04)
def rail(x0, x1, z, y):
    cyl(y, z, x0, x1, 0.012, mat('steel', col=(0.42, 0.44, 0.46), rough=0.4, metal=0.8), 10, axis='x'); x = x0 + 0.05
    while x < x1 - 0.05: c = R.choice([(0.75, 0.7, 0.62), (0.08, 0.09, 0.12), (0.5, 0.08, 0.07), (0.65, 0.5, 0.26), (0.18, 0.26, 0.2), (0.2, 0.28, 0.45), (0.85, 0.82, 0.78)]); box(x, y - 0.2, z - R.uniform(0.75, 1.05), x + 0.035, y + 0.2, z - 0.05, mat(f'cl{c}', 'fabric_pattern_05', 0.35, col=c, rough=0.9, grey=1, lift=2), 0.012); x += R.uniform(0.05, 0.085)

