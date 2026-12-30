"""Turns a scanned tree of millions of leaves into something a phone can draw.
  python tree.py <scan.gltf> <out folder> <name> <clusters> <height in metres> [seed]
Writes <name>.json (trunk mesh, leaf cards) and pictures: sprays (real leaf
clusters seen from the side), their normals, and the whole tree from 8 sides."""
import bpy, sys, os, json, math, time
import numpy as np
from mathutils import Matrix, Vector
src, out, name, K, H = sys.argv[1:6]; K = int(K); H = float(H); rng = np.random.default_rng(int(sys.argv[6]) if len(sys.argv) > 6 else 1); os.makedirs(out, exist_ok=True); T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:.0f}s]', *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
obs = sorted([o for o in bpy.data.objects if o.type == 'MESH'], key=lambda o: -len(o.data.polygons)); src_o = obs[0]
for o in obs[1:]: bpy.data.objects.remove(o)
me = src_o.data; nv, nl, nf = len(me.vertices), len(me.loops), len(me.polygons)
co = np.empty(nv * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); M = np.array(src_o.matrix_world); co = co @ M[:3, :3].T + M[:3, 3]
li = np.empty(nl, 'i'); me.loops.foreach_get('vertex_index', li); mi = np.empty(nf, 'i'); me.polygons.foreach_get('material_index', mi); tot = np.empty(nf, 'i'); me.polygons.foreach_get('loop_total', tot); assert (tot == 3).all(); tri = li.reshape(-1, 3)
uv = np.empty(nl * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); mats = list(me.materials); leaf = next(i for i, m in enumerate(mats) if 'lea' in m.name.lower() or 'twig' in m.name.lower()); trunk = next(i for i, m in enumerate(mats) if 'lea' not in m.name.lower() and 'branch' not in m.name.lower())
co[:, 2] -= co[tri[mi == trunk]].reshape(-1, 3)[:, 2].min(); base = co[co[:, 2] < 0.4]; co[:, :2] -= base[:, :2].mean(0); F = H / co[:, 2].max(); co *= F
cen = co[tri].mean(1); log('read', nf, 'scale', round(F, 3), [m.name for m in mats], np.bincount(mi))

def mesh(sel, name):
    t = tri[sel]; u, inv = np.unique(t, return_inverse=True); m = bpy.data.meshes.new(name); m.vertices.add(len(u)); m.vertices.foreach_set('co', co[u].ravel().astype('f')); n = len(t); m.loops.add(n * 3); m.loops.foreach_set('vertex_index', inv.ravel().astype('i')); m.polygons.add(n); m.polygons.foreach_set('loop_start', np.arange(n, dtype='i') * 3)
    for x in mats: m.materials.append(x)
    m.polygons.foreach_set('material_index', mi[sel].astype('i')); l = m.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', uv[sel].ravel().astype('f')); m.update(); m.validate(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o

# Plain materials: colour picture, and the cut-out from alpha.png if the scan has one
ALPHA = os.path.join(os.path.dirname(src), 'textures', 'alpha.png')
for i, m in enumerate(mats):
    t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); d = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and '_diff' in n.image.filepath); t.links.new(d.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.8
    if i == leaf and os.path.exists(ALPHA): a = t.nodes.new('ShaderNodeTexImage'); a.image = bpy.data.images.load(ALPHA); a.image.colorspace_settings.name = 'Non-Color'; t.links.new(a.outputs[0], b.inputs['Alpha'])
    elif i == leaf: t.links.new(d.outputs[1], b.inputs['Alpha'])

# Which faces make up one leaf or twig, its middle, and a lucky number for thinning out
lo, hi = tri.min(1), np.maximum.accumulate(tri.max(1)); piece = np.cumsum(np.r_[True, lo[1:] > hi[:-1]]) - 1; np_ = piece[-1] + 1; pc = np.stack([np.bincount(piece, cen[:, a]) for a in range(3)], 1) / np.bincount(piece)[:, None]; whole = pc[piece]; luck = rng.random(np_)[piece]; KEEP = float(os.environ.get('KEEP', 1)); log('pieces', np_)
# Groups of leaves that hang together
L = np.where(mi == leaf)[0]; P = cen[L]; sub = P[rng.choice(len(P), min(24000, len(P)), replace=False)]; C = sub[rng.choice(len(sub), K, replace=False)].copy()
near = lambda pts: np.concatenate([((pts[i:i + 4000, None] - C[None]) ** 2).sum(2).argmin(1) for i in range(0, len(pts), 4000)])
for _ in range(14):
    a = near(sub); C = np.array([sub[a == k].mean(0) if (a == k).any() else C[k] for k in range(K)])
a = near(P); size = np.array([np.percentile(np.linalg.norm(P[a == k] - C[k], axis=1), 88) if (a == k).sum() > 30 else 0 for k in range(K)]); count = np.bincount(a, minlength=K); log('clusters', K, 'radius', np.percentile(size, [5, 50, 95]).round(2))
crown = P.mean(0); low = np.percentile(P[:, 2], 1); log('crown', crown.round(2), 'lowest leaves', round(low, 2), 'width', np.ptp(P[:, 0]).round(1), np.ptp(P[:, 1]).round(1))

# --- Pictures ---------------------------------------------------------------
bpy.data.objects.remove(src_o); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 24; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 2))
w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.clip_end = 500; sc.collection.objects.link(cam); sc.camera = cam
nrm = bpy.data.materials.new('normal'); nrm.use_nodes = True; N = nrm.node_tree; N.nodes.clear()
def normal_of(m): # the same cut-out leaves, painted with their direction as the camera sees it
    m = m.copy(); t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); al = b.inputs['Alpha'].links[0].from_socket if b.inputs['Alpha'].links else None
    g, v, x, e = (t.nodes.new(k) for k in ('ShaderNodeNewGeometry', 'ShaderNodeVectorTransform', 'ShaderNodeVectorMath', 'ShaderNodeEmission')); v.vector_type = 'NORMAL'; v.convert_from = 'WORLD'; v.convert_to = 'CAMERA'; t.links.new(g.outputs['Normal'], v.inputs[0]); x.operation = 'MULTIPLY_ADD'; x.inputs[1].default_value = (.5, .5, -.5); x.inputs[2].default_value = (.5, .5, .5); t.links.new(v.outputs[0], x.inputs[0]); t.links.new(x.outputs[0], e.inputs[0]); s = e.outputs[0]
    if al: tr, mx = t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeMixShader'); t.links.new(al, mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(s, mx.inputs[2]); s = mx.outputs[0]
    t.links.new(s, o.inputs['Surface']); return m
nmats = [normal_of(m) for m in mats]
def shoot(o, at, right, up, w, h, px, path):
    z = Vector(right).cross(Vector(up)); m = Matrix((right, up, z)).transposed().to_4x4(); m.translation = Vector(at) + z * 60; cam.matrix_world = m; cam.data.ortho_scale = max(w, h); sc.render.resolution_x = int(px * w / max(w, h)); sc.render.resolution_y = int(px * h / max(w, h)); sc.render.filepath = path + '.png'; sc.view_settings.view_transform = 'Standard'; bpy.ops.render.render(write_still=True)
    for i, x in enumerate(nmats): o.data.materials[i] = x
    s = sc.cycles.samples; sc.cycles.samples = 8; sc.view_settings.view_transform = 'Raw'; sc.render.filepath = path + '_n.png'; bpy.ops.render.render(write_still=True); sc.cycles.samples = s
    for i, x in enumerate(mats): o.data.materials[i] = x

out_dir = C - np.array([0, 0, crown[2] * 0.75]); out_dir /= np.linalg.norm(out_dir, axis=1)[:, None]; good = np.argsort(-(count * (size > 0) / np.maximum(size, .2) ** 2) + 1e9 * (size > np.percentile(size, 80)))
pick = []; # four that differ in place
for k in good:
    if all(np.linalg.norm(C[k] - C[j]) > H * 0.16 for j in pick): pick.append(int(k))
    if len(pick) == 4: break
R = float(np.median(size)) * 1.12; THIN = float(os.environ.get('THIN', 0.2)); R *= float(os.environ.get('ZOOM', 1))
if 'sprays' in os.environ.get('DO', 'sprays,sides'):
    for i, k in enumerate(pick):  # a thin slice of the crown, so that light shows through
        up = Vector(out_dir[k]).normalized(); right = up.cross(Vector((0.3, 0.2, 1))).normalized(); w = np.where((mi == leaf)[:, None], whole, cen) - C[k]; d = np.linalg.norm(w, axis=1); depth = w @ np.array(right.cross(up)); q = np.arctan2(w @ np.array(right), w @ np.array(up)); o = mesh((d < R * (0.72 + 0.14 * np.sin(q * 5 + i) * np.cos(q * 3 + i * 2))) & (np.abs(depth) < R * THIN) & (mi != trunk) & (luck < np.where(mi == leaf, KEEP, max(KEEP, .3 if KEEP < 1 else 1))), f's{i}'); shoot(o, C[k], right, up, 2 * R, 2 * R, 640, f'{out}/{name}_spray{i}'); bpy.data.objects.remove(o)
    log('sprays', R)
# --- Trunk and boughs -------------------------------------------------------
o = mesh(mi == trunk, 'trunk'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.004); bpy.ops.object.mode_set(mode='OBJECT'); n0 = len(o.data.polygons); mod = o.modifiers.new('d', 'DECIMATE'); mod.ratio = min(1, float(os.environ.get('TRUNK', 900)) / n0); bpy.ops.object.modifier_apply(modifier='d'); m = o.data; m.calc_loop_triangles(); u = m.uv_layers[0].data; tv, idx, seen = [], [], {}
for t in m.loop_triangles:
    for l, vi in zip(t.loops, t.vertices):
        n = m.vertices[vi].normal; key = (vi, round(u[l].uv.x, 3), round(u[l].uv.y, 3))
        if key not in seen: seen[key] = len(tv); c = m.vertices[vi].co; tv.append([round(c.x, 3), round(c.z, 3), round(-c.y, 3), round(n.x, 2), round(n.z, 2), round(-n.y, 2), round(u[l].uv.x, 3), round(u[l].uv.y, 3)])
        idx.append(seen[key])
log('trunk', n0, '->', len(idx) // 3, 'tris', len(tv), 'points'); bpy.data.objects.remove(o)
# Light reaching each group: how much leaf lies between it and the open sky
light = []
for k in range(K):
    v = C - C[k]; d = np.linalg.norm(v, axis=1); over = (v[:, 2] > 0.1) & (d > 0.01) & (d < H * 0.5) & (v[:, 2] / np.maximum(d, .01) > 0.35); light.append(float(np.exp(-0.16 * (size[over] ** 2).sum() / max(R * R, .01) * 0.55)))
cards = [[round(float(v), 3) for v in (C[k][0], C[k][2], -C[k][1], out_dir[k][0], out_dir[k][2], -out_dir[k][1], size[k], light[k])] for k in range(K) if size[k] > 0.05]
json.dump({'height': H, 'crown': [round(float(v), 2) for v in (crown[0], crown[2], -crown[1])], 'spray': R, 'cards': cards, 'trunk': tv, 'index': idx}, open(f'{out}/{name}.json', 'w'), separators=(',', ':'))
# --- The whole tree from eight sides ----------------------------------------
if 'sides' in os.environ.get('DO', 'sprays,sides'):
    o = mesh(np.ones(nf, bool), 'all'); W = float(max(abs(co[:, 0]).max(), abs(co[:, 1]).max())) * 2.04; sc.cycles.samples = 40; sc.cycles.transparent_max_bounces = 96
    for i in range(8):
        q = i * math.pi / 4; view = (math.cos(q), math.sin(q), 0); right = (-math.sin(q), math.cos(q), 0); shoot(o, (0, 0, H * 0.5), right, (0, 0, 1), W, H * 1.02, 384, f'{out}/{name}_side{i}')
    j = json.load(open(f'{out}/{name}.json')); j['side'] = [round(W, 3), round(H * 1.02, 3)]; json.dump(j, open(f'{out}/{name}.json', 'w'), separators=(',', ':')); log('sides', W)
