"""Side views of scanned grass clumps: python clumps.py <scan.gltf> <out folder> <name> [how many]"""
import bpy, sys, os
from mathutils import Matrix, Vector
src, out, name = sys.argv[1:4]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 6
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc = bpy.context.scene
obs = [o for o in bpy.data.objects if o.type == 'MESH']; size = lambda o: max((o.matrix_world @ Vector(c)).z for c in o.bound_box) - min((o.matrix_world @ Vector(c)).z for c in o.bound_box)
obs = sorted(obs, key=size)[::-1][:N]
for m in {s.material for o in obs for s in o.material_slots}:
    t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); d = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and '_diff' in n.image.filepath); t.links.new(d.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.8
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.resolution_x = sc.render.resolution_y = 256; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam
for i, o in enumerate(obs):
    for q in bpy.data.objects:
        if q.type == 'MESH': q.hide_render = q is not o
    k = [o.matrix_world @ Vector(c) for c in o.bound_box]; lo = Vector([min(v[a] for v in k) for a in range(3)]); hi = Vector([max(v[a] for v in k) for a in range(3)]); W = max(hi.x - lo.x, hi.z - lo.z) * 1.02
    cam.data.ortho_scale = W; cam.matrix_world = Matrix.Translation(((lo.x + hi.x) / 2, lo.y - 5, lo.z + W / 2)) @ Matrix.Rotation(1.5707963, 4, 'X'); sc.render.filepath = f'{out}/{name}{i}.png'; bpy.ops.render.render(write_still=True); print('CLUMP', o.name, [round(v, 2) for v in hi - lo], round(W, 2), len(o.data.polygons))
