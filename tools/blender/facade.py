"""Photographs of the 20 wall bays (3.2 m by 3.2 m) used on every building.
  python facade.py <output folder> <bay numbers>
Writes N_c (colour), N_n (normals) and N_o (red: wall paint 1, glass .5; green: roughness; blue: metal)."""
import sys; from common import *
OUT, IDS = sys.argv[1], [int(a) for a in sys.argv[2:]]; W = 3.2

def setup(i):
    global WALL, TRIM, STEEL, IRON, ALU, WOOD, CONC, CLAD, GLASS, PLINTH, DARK, STONE; reset(); R.seed(i * 31 + 5)
    WALL = mat('wall', 'plastered_wall_04', 2.2, rough=0.92, mask=1, grey=1, lift=1.9, bump=0.8); PLINTH = mat('plinth', 'granite_tile_03', 1.6, rough=0.6, col=(0.8, 0.74, 0.68))
    TRIM = mat('trim', 'white_plaster_02', 1.2, col=(0.9, 0.88, 0.84), rough=0.8); STEEL = mat('steel', col=(0.42, 0.44, 0.46), rough=0.4, metal=0.8); IRON = mat('iron', col=(0.035, 0.037, 0.04), rough=0.55, metal=0.4); ALU = mat('alu', col=(0.6, 0.62, 0.64), rough=0.35, metal=0.7)
    WOOD = mat('wood', 'dark_paneled_wood', 1.3, rough=0.55); CONC = mat('conc', 'concrete_wall_008', 2.5, rough=0.9); CLAD = mat('clad', 'granite_tile_03', 1.9, col=(1.15, 1.1, 1.02), rough=0.45); DARK = mat('dark', col=(0.02, 0.02, 0.022), rough=0.6); STONE = mat('stone', 'marble_01', 1.5, rough=0.3)
    GLASS = mat('glass', col=(1, 1, 1), rough=0.06, mask=0.5); n = GLASS.node_tree; t = n.nodes.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (0.86, 0.92, 0.93, 1); n.links.new(t.outputs[0], n.nodes['Material Output'].inputs[0])

def wall(holes, m=None, depth=0.24):
    """The wall with openings [x, z, w, h]; the reveals are plastered too"""
    m = m or WALL; xs = sorted({-0.4, W + 0.4, *[h[0] for h in holes], *[h[0] + h[2] for h in holes]}); zs = sorted({-0.4, W + 0.4, *[h[1] for h in holes], *[h[1] + h[3] for h in holes]})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            if not any(h[0] < (a + b) / 2 < h[0] + h[2] and h[1] < (c + d) / 2 < h[1] + h[3] for h in holes): box(a, 0, c, b, depth, d, m)

def room(x0, x1, z0, z1, deep, wallm, floor, ceil=None, light=0, warm=(1, 0.85, 0.65)):
    ceil = ceil or TRIM; box(x0, deep, z0, x1, deep + 0.1, z1, wallm); box(x0 - 0.1, 0.2, z0, x0, deep, z1, wallm); box(x1, 0.2, z0, x1 + 0.1, deep, z1, wallm); box(x0, 0.2, z0 - 0.1, x1, deep, z0, floor); box(x0, 0.2, z1, x1, deep, z1 + 0.1, ceil)
    if light: lamp((x0 + x1) / 2, deep * 0.45, z1 - 0.06, light, 0.9, warm)

def frame(x, z, w, h, m, t=0.055, y=0.1, bars=(0.5,), cross=()):
    e = 0.004  # nothing may lie exactly on something else: that renders black
    for a in (0, 1): box(x + e + a * (w - t - 2 * e), y, z + e, x + e + a * (w - t - 2 * e) + t, y + 0.07, z + h - e, m); box(x + t, y + 0.003, z + e + a * (h - t - 2 * e), x + w - t, y + 0.068, z + e + a * (h - t - 2 * e) + t, m)
    for b in bars: box(x + w * b - t / 2, y + 0.006, z + t, x + w * b + t / 2, y + 0.064, z + h - t, m)
    for b in cross: box(x + t, y + 0.009, z + h * b - t / 2, x + w - t, y + 0.061, z + h * b + t / 2, m)
    mesh('glass', [(x, y + 0.035, z), (x + w, y + 0.035, z), (x + w, y + 0.035, z + h), (x, y + 0.035, z + h)], [(0, 1, 2, 3)], GLASS)

def grille(x, z, w, h, y=0.03):
    n = round(w / 0.115)
    for i in range(n + 1): cyl(x + w * i / n, y, z, z + h, 0.008, IRON, 8)
    for i in range(4): box(x, y - 0.012, z + h * (i + 0.35) / 4, x + w, y + 0.006, z + h * (i + 0.35) / 4 + 0.022, IRON)
    for i in range(0, n, 2): bpy.ops.mesh.primitive_torus_add(major_radius=w / n * 0.85, minor_radius=0.006, major_segments=20, minor_segments=6, location=(x + w * (i + 1) / n, y, z + h * 0.52), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(IRON)

CUR = [(0.75, 0.62, 0.42), (0.5, 0.3, 0.24), (0.42, 0.52, 0.47), (0.8, 0.76, 0.68), (0.36, 0.42, 0.56)]
def window(x, z, w, h, bars=(0.5,), cross=(), g=False, m=None, shade=True, lit=0):
    c = R.choice(CUR); k = R.uniform(0.2, 0.42); room(x - 0.3, x + w + 0.3, z - 0.6, z + h + 0.35, 2.6, mat('in', col=(0.62, 0.58, 0.5)), WOOD, light=lit or 5); curtain(x - 0.05, x + w * k, z - 0.1, z + h + 0.08, 0.28, c); curtain(x + w * (1 - k * R.uniform(0.7, 1.1)), x + w + 0.05, z - 0.1, z + h + 0.08, 0.28, c)
    model('potted_plant_04', x + w * 0.55, 0.3, z + 0.02, want=0.3); model('steel_frame_shelves_03', x + w * 0.5, 2.3, z - 0.6, want=1.9)
    frame(x, z, w, h, m or TRIM, 0.055, 0.1, bars, cross); box(x - 0.09, -0.09, z - 0.07, x + w + 0.09, 0.12, z, TRIM, 0.01)
    if g: grille(x, z, w, h)
    if shade: box(x - 0.2, -0.5, z + h + 0.1, x + w + 0.2, 0.1, z + h + 0.19, WALL, 0.01)

def door(x, z, w, h, m=None):
    box(x, 0.08, z, x + w, 0.13, z + h, m or WOOD)
    for a, b in ((0.06, 0.46), (0.54, 0.94)):
        for s in (0.1, 0.54): box(x + w * s, 0.055, z + h * a, x + w * (s + 0.36), 0.085, z + h * b, m or WOOD, 0.02)
    for a in (-0.07, w): box(x + a, -0.018, z + 0.003, x + a + 0.07, 0.14, z + h, WOOD)
    box(x - 0.07, -0.02, z + h + 0.001, x + w + 0.07, 0.138, z + h + 0.075, WOOD); cyl(x + w * 0.9, 1.02 + z, -0.0, 0.08, 0.028, mat('brass', col=(0.75, 0.5, 0.18), rough=0.3, metal=0.9), 16, axis='y')

def pipe(x):
    m = mat('pvc', col=(0.66, 0.65, 0.6), rough=0.5); cyl(x, -0.08, -0.4, W + 0.4, 0.052, m, 20)
    for z in (0.55, 2.15): cyl(x, -0.08, z - 0.05, z + 0.05, 0.062, m, 20); box(x - 0.09, -0.1, z - 0.012, x + 0.09, 0.02, z + 0.012, STEEL)
def band(z=0): box(-0.4, -0.06, z - 0.09, W + 0.4, 0.1, z + 0.09, WALL, 0.01)
def plinth(h=0.5): box(-0.4, -0.05, -0.4, W + 0.4, 0.1, h, PLINTH, 0.01)

def shutter(x0, x1, z0, z1, y=0.08):
    m = mat('shut', 'painted_metal_shutter', 1.6, rough=0.5, metal=0.3); n = round((z1 - z0) / 0.075); v = []; f = []
    for i in range(n * 6 + 1): t = i / 6; q = t % 1; v += [(x0, y - 0.022 * math.sin(q * math.pi), z0 + t * 0.075), (x1, y - 0.022 * math.sin(q * math.pi), z0 + t * 0.075)]
    for i in range(n * 6): f.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
    mesh('shutter', v, f, m); box(x0 - 0.06, -0.02, z0, x0 + 0.02, 0.2, z1, STEEL); box(x1 - 0.02, -0.02, z0, x1 + 0.06, 0.2, z1, STEEL); box(x0, 0.0, z0, x1, 0.1, z0 + 0.09, STEEL, 0.006)


def bay(i):
    if i == 0: wall([(0.85, 0.95, 1.5, 1.35)]); window(0.85, 0.95, 1.5, 1.35, g=True); band()
    if i == 1: wall([(0.5, 0.85, 2.2, 1.45)]); window(0.5, 0.85, 2.2, 1.45, (1 / 3, 2 / 3), m=ALU); band()
    if i == 2:
        wall([(0.45, 0.13, 0.95, 2.12), (1.8, 1.0, 0.95, 1.25)]); door(0.45, 0.13, 0.95, 2.12); window(1.8, 1.0, 0.95, 1.25, shade=False); box(0.2, -0.5, 2.38, 2.95, 0.1, 2.47, WALL, 0.01); band()
        for q in range(33): cyl(q * 0.1, -0.2, 0.05, 0.98, 0.008, IRON, 8)
        box(-0.4, -0.23, 0.98, W + 0.4, -0.17, 1.03, STEEL, 0.01)
    if i == 3: wall([]); pipe(2.75); band()
    if i == 4:
        wall([(0.45, 0.85, 0.85, 1.45), (1.9, 0.85, 0.85, 1.45)]); window(0.45, 0.85, 0.85, 1.45, g=True); window(1.9, 0.85, 0.85, 1.45, g=True); band()
    if i == 5: wall([(0.42, 0.95, 1.3, 1.3)]); window(0.42, 0.95, 1.3, 1.3, m=ALU); model('exterior_aircon_unit', 2.32, -0.2, 0.82, 0, part=0, want=0.68); pipe(2.98); band()
    if i == 6: # office glass
        room(-0.3, W + 0.3, 0.05, 2.75, 4, mat('off', col=(0.7, 0.72, 0.72)), mat('carp', col=(0.16, 0.18, 0.2)), light=60, warm=(0.92, 0.97, 1)); box(-0.4, 0.05, -0.4, W + 0.4, 0.3, 0.62, mat('span', col=(0.09, 0.15, 0.18), rough=0.1, mask=0.5)); frame(0, 0.62, W, W - 0.62, ALU, 0.07, 0.04, (0.5,), (0.62,)); frame(0, 0, W, 0.64, ALU, 0.07, 0.04, (0.5,)); model('dining_chair_02', 0.9, 1.3, 0.05, 160); box(0.4, 1.5, 0.75, 1.5, 2.1, 0.8, WOOD); model('television_02', 0.95, 1.8, 0.8, 20); box(2.0, 1.5, 0.75, 3, 2.1, 0.8, WOOD); model('dining_chair_02', 2.5, 1.3, 0.05, 200); model('potted_plant_02', 1.7, 1.2, 0.05, want=1.2); model('steel_frame_shelves_01', 2.6, 3.6, 0.05, want=2.2)
    if i == 7: wall([(0.32, 0.62, 2.56, 1.8)]); window(0.32, 0.62, 2.56, 1.8, (1 / 3, 2 / 3), m=IRON, shade=False, lit=14); [box(x, -0.07, -0.4, x + 0.24, 0.1, W + 0.4, PLINTH, 0.01) for x in (-0.08, W - 0.16)]; box(-0.4, -0.05, 0, W + 0.4, 0.1, 0.24, WALL, 0.01)
    if i == 8: # shop window
        wall([(0.16, 0.3, 2.9, 2.15)], PLINTH); room(-0.2, W + 0.2, 0.05, 2.7, 3, mat('sh', col=(0.8, 0.76, 0.66)), mat('t', 'interior_tiles', 1.2), light=75, warm=(1, 0.93, 0.8)); shelves(0.2, 3.0, 0.4, 2.45, 1.0, 4, WOOD); frame(0.16, 0.3, 2.9, 2.15, ALU, 0.06, 0.06, (0.33, 0.67)); lamp(1.6, 0.4, 2.55, 22, 0.8, (1, 0.93, 0.8))
    if i == 9: wall([(0.2, 0.12, 2.8, 2.4)]); shutter(0.2, 3.0, 0.12, 2.52); box(-0.4, -0.12, -0.4, W + 0.4, 0.1, 0.12, CONC, 0.01); box(0.1, -0.1, 2.5, 3.1, 0.12, 2.66, STEEL, 0.02)
    if i == 10: # open shop
        wall([(0.12, 0.1, 2.96, 2.42)]); room(0, W, 0.08, 2.75, 2.6, mat('sh', col=(0.7, 0.72, 0.6)), mat('t', 'interior_tiles', 1.2), light=65, warm=(1, 0.95, 0.85)); shelves(0.15, 3.05, 1.05, 2.5, 1.6, 4, mat('pw', 'wooden_panels', 1.2)); box(0.12, 0.18, 0.08, 2.1, 0.6, 1.0, mat('ct', 'wooden_panels', 1.4, col=(0.9, 0.7, 0.5))); box(0.08, 0.12, 1.0, 2.14, 0.66, 1.04, STONE, 0.01); shelves(0.2, 1.4, 1.06, 1.4, 0.36, 1, ALU); model('CashRegister_01', 1.75, 0.42, 1.04, 0, want=0.42, tris=6000)
        for q in range(12): c = R.choice(PACK); [box(0.2 + q * 0.24, 0.1, 2.42 - k * 0.13, 0.31 + q * 0.24, 0.11, 2.53 - k * 0.13, mat(f'p{c}', col=c, rough=0.3)) for k in range(R.choice((2, 3, 4)))]
        for z0, x in ((0.08, 2.45), (0.08, 2.8)): model('cardboard_box_01', x, 0.55, z0, R.uniform(-15, 15), tris=2000); model('cardboard_box_01', x, 0.56, z0 + 0.34, R.uniform(-15, 15), tris=2000)
    if i == 11: # folding gate, passage behind
        wall([(0.25, 0.05, 2.7, 2.5)]); room(0.1, W - 0.1, 0.05, 2.7, 4, mat('pas', 'plastered_wall_02', 2, grey=0.6), CONC, light=16); model('cardboard_box_01', 0.8, 2.6, 0.05, 20); model('metal_trash_can', 2.3, 2.6, 0.05)
        for q in range(19): x = 0.27 + q * 0.148; box(x, 0.02, 0.05, x + 0.022, 0.05, 2.5, STEEL)
        for q in range(18):
            for z in (0.5, 1.2, 1.9):
                for s in (-1, 1): b = box(-0.09, -0.004, -0.008, 0.09, 0.004, 0.008, IRON); b.location = (0.355 + q * 0.148, 0.012, z); b.rotation_euler = (0, s * 0.7, 0)
        box(0.2, -0.015, 2.48, 3.0, 0.12, 2.56, STEEL)
    if i == 12: wall([(0.4, 0.3, 1.0, 2.15), (1.85, 1.0, 1.0, 1.2)]); door(0.4, 0.3, 1.0, 2.15); window(1.85, 1.0, 1.0, 1.2, g=True, shade=False); box(0.15, -0.5, 2.58, 3.05, 0.1, 2.67, WALL, 0.01); plinth(0.3); box(0.25, -0.45, -0.4, 1.55, 0, 0.15, STONE, 0.01); box(0.32, -0.25, 0.15, 1.48, 0, 0.3, STONE, 0.01)
    if i == 13: wall([(0.7, 0.98, 1.8, 1.32)]); window(0.7, 0.98, 1.8, 1.32, (1 / 3, 2 / 3), g=True); plinth()
    if i == 14: # cafe
        wall([(0.12, 0.12, 2.96, 2.4)], WOOD); room(-0.2, W + 0.2, 0.05, 2.75, 4, mat('cb', 'brick_wall_12', 1.7), mat('wf', 'wood_floor', 1.6), WOOD, light=22, warm=(1, 0.7, 0.4)); frame(0.12, 0.12, 2.96, 2.4, WOOD, 0.07, 0.06, (0.33, 0.67), (0.78,))
        for x in (0.75, 2.4): model('round_wooden_table_01', x, 1.35, 0.05, want=0.76); [model('dining_chair_02', x + s * 0.62, 1.4, 0.05, s * 90 + 10, tris=4000) for s in (-1, 1)]; model('hanging_industrial_lamp', x, 1.35, 1.75, want=1.0); lamp(x, 1.35, 1.85, 24, 0.2, (1, 0.66, 0.34))
        model('potted_plant_02', 1.58, 0.55, 0.05, want=0.95); model('steel_frame_shelves_03', 1.6, 3.7, 0.05, want=2.2); model('wine_bottles_01', 1.4, 3.6, 1.2)
    if i == 15: wall([]); pipe(2.75); plinth(); [box(x, -0.16, 1.2, x + 0.42, 0, 1.75, mat('meter', col=(0.4, 0.43, 0.42), rough=0.5), 0.02) for x in (0.55, 1.05)]; [cyl(x, -0.05, 1.75, W + 0.4, 0.012, IRON, 8) for x in (0.76, 1.26)]
    if i in (16, 17): # boutique
        wall([(0.2, 0.35, 2.8, 2.3)] if i == 16 else [(0.2, 0.25, 2.8, 2.25)], CLAD); room(-0.2, W + 0.2, 0.1, 2.95, 3.4, mat('bt', col=(0.72, 0.6, 0.46)), mat('wf', 'wood_floor', 1.6), light=90, warm=(1, 0.84, 0.62)); frame(0.2, 0.35 if i == 16 else 0.25, 2.8, 2.3 if i == 16 else 2.25, IRON, 0.045, 0.07, (0.5,))
        cs = [(0.55, 0.06, 0.05), (0.8, 0.74, 0.62), (0.05, 0.08, 0.18)] if i == 17 else [(0.62, 0.45, 0.2), (0.1, 0.24, 0.2), (0.75, 0.68, 0.62)]
        for x, c in zip((0.62, 1.35, 2.5), cs): dress(x, 0.75 + R.random() * 0.3, 0.2, c, 1.72 + R.random() * 0.1); lamp(x, 0.45, 2.8, 14, 0.12, (1, 0.88, 0.68))
        box(-0.2, 0.3, 0.1, W + 0.2, 1.3, 0.2, WOOD); rail(0.3, 2.9, 1.75, 2.7); model('GreenChair_01', 1.95, 1.7, 0.1, -20)
    if i == 18: wall([], CLAD); [box(-0.4, -0.004, z - 0.004, W + 0.4, 0.0, z + 0.004, DARK) for z in (0.0, 0.8, 1.6, 2.4)]; [box(x - 0.004, -0.004, -0.4, x + 0.004, 0, W + 0.4, DARK) for x in (0, 1.6)]
    if i == 19: room(-0.3, W + 0.3, -0.1, 3.0, 4, mat('off', col=(0.45, 0.48, 0.5)), mat('carp', col=(0.12, 0.13, 0.15)), light=26, warm=(0.92, 0.97, 1)); frame(0, 0, W, W, ALU, 0.06, 0.04, (0.5,), (0.5,)); curtain(0, 1.2, 0, W, 0.5, (0.8, 0.8, 0.78), 9); model('potted_plant_02', 2.3, 1.2, -0.1, want=1.4); model('sofa_02', 1.9, 2.6, -0.1)

def flat_pass(kind):
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        n = m.node_tree; out = next((q for q in n.nodes if q.type == 'OUTPUT_MATERIAL'), None)
        if not out: continue
        e = n.nodes.new('ShaderNodeEmission'); b = next((q for q in n.nodes if q.type == 'BSDF_PRINCIPLED'), None)
        if kind == 'o': e.inputs[0].default_value = (m.get('mask', 0), m.get('rough', 0.7), m.get('metal', 0), 1)
        else:
            g = n.nodes.new('ShaderNodeNewGeometry'); s = n.nodes.new('ShaderNodeSeparateXYZ'); c = n.nodes.new('ShaderNodeCombineXYZ'); src = b.inputs['Normal'].links[0].from_socket if b and b.inputs['Normal'].links else g.outputs['Normal']; n.links.new(src, s.inputs[0])
            for j, (a, k) in enumerate((('X', 0.5), ('Z', 0.5), ('Y', -0.5))): q = n.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = k; q.inputs[2].default_value = 0.5; n.links.new(s.outputs[a], q.inputs[0]); n.links.new(q.outputs[0], c.inputs[j])
            if m.name.startswith('glass'): e.inputs[0].default_value = (0.5, 0.5, 1, 1)
            else: n.links.new(c.outputs[0], e.inputs[0])
        n.links.new(e.outputs[0], out.inputs[0])

for i in IDS:
    setup(i); bay(i); world(1.0); s = cycles(int(__import__('os').environ.get('SPP', 64)), 512, 512); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; o = link(bpy.data.objects.new('c', cam)); o.location = (W / 2, -6, W / 2); o.rotation_euler = (math.pi / 2, 0, 0); s.camera = o
    s.render.filepath = f'{OUT}/{i}_c.png'; bpy.ops.render.render(write_still=True)
    s.cycles.samples = 12; s.cycles.use_denoising = False; s.view_settings.view_transform = 'Raw'
    for k in 'on':
        for m in bpy.data.materials: pass
        flat_pass(k); s.render.filepath = f'{OUT}/{i}_{k}.png'; bpy.ops.render.render(write_still=True)
    print('bay', i, flush=True)
