"""Rooms for the ordinary buildings: homes, duplex homes, shops, an office and the bank.
Used by venue.py. Same rules as there: x to the right and y inwards as seen from the street, metres."""
import math
def setup(g): globals().update({k: v for k, v in g.items() if not k.startswith('__') and k not in globals()})
UP = 3.2; DOOR = 2.43  # height of an upper floor; of a front door
_c = lambda c: tuple(round(v ** 1.9, 3) for v in c)  # colours below are written as the eye sees them
def pbox(*a): return box(*a[:6], mat(f'p{_c(a[6])}{a[7] if len(a) > 7 else None}', col=_c(a[6]), rough=0.5, emit=a[7] if len(a) > 7 else None))
def pcyl(x, y, z0, z1, r, col, seg=16, r2=None, emit=None, axis='z'): return cyl(x, y, z0, z1, r, mat(f'p{_c(col)}{emit}', col=_c(col), rough=0.5, emit=emit), seg, r2, axis)
WOOD, DARK, CREAM, STEEL, BLACK, BRASS = (0.42, 0.27, 0.16), (0.16, 0.1, 0.07), (0.86, 0.82, 0.74), (0.55, 0.57, 0.58), (0.03, 0.03, 0.035), (0.78, 0.58, 0.2)
LITTLE = dict(Sofa_01=1800, sofa_02=2200, sofa_03=1800, modern_coffee_table_01=500, modern_wooden_cabinet=900, painted_wooden_nightstand=500, ClassicNightstand_01=700, classic_laptop=700, metal_office_desk=900, desk_lamp_arm_01=700, BarberShopChair_01=3000, ornate_mirror_01=1500, wall_clock=300, electric_stove=1400, vintage_microwave=500, wicker_basket_01=700, throw_pillows_01=600, brass_diya_lantern=700, brass_pot_01=400, hanging_picture_frame_01=160, hanging_picture_frame_02=160, hanging_picture_frame_03=160, fancy_picture_frame_01=700, wooden_bookshelf_worn=900, Chandelier_03=2600, security_camera_01=300, drawer_cabinet=500, modern_arm_chair_01=1200, carved_wooden_elephant=900, standing_picture_frame_01=300, side_table_01=400, Camera_01=500, gaming_console=500, painted_wooden_shelves=700, coffee_table_round_01=500, chinese_cabinet=1400, Television_01=500, vintage_electric_kettle=400, Rockingchair_01=1500, mantel_clock_01=500, wooden_table_02=500, dining_table=600, dining_chair_02=700, potted_plant_01=2200, potted_plant_02=1600, potted_plant_04=300, pachira_aquatica_01=3500, calathea_orbifolia_01=1800, television_02=500, book_encyclopedia_set_01=300, ceramic_vase_01=200, ceramic_vase_02=200, ceramic_vase_03=200, ceiling_fan=700, hanging_industrial_lamp=600, modern_ceiling_lamp_01=600, CoffeeCart_01=3500, CashRegister_01=900, cardboard_box_01=120, vintage_suitcase=400, wooden_display_shelves_01=600, steel_frame_shelves_01=500, steel_frame_shelves_03=600, ArmChair_01=1600, Ottoman_01=500, GreenChair_01=1500, mid_century_lounge_chair=1600, round_wooden_table_01=700, round_wooden_table_02=800, bar_chair_round_01=900, wine_bottles_01=300, boombox=420, brass_vase_01=250, pot_enamel_01=250, exterior_aircon_unit=900, plastic_monobloc_chair_01=700, planter_box_02=600, wicker_basket_02=700, wooden_stool_01=400, vintage_wooden_drawer_01=500)

def solid(x0, y0, x1, y1, h=2.0, lv=None): SOLID.append(['p', [[x0, -y0], [x1, -y0], [x1, -y1], [x0, -y1]], h, *([] if lv is None else [lv])])
def fence(x0, y0, x1, y1, h=2.0, lv=None): SOLID.append(['p', [[x0, -y0], [x1, -y1]], h, *([] if lv is None else [lv])])
def round_(x, y, r, h=1.0, lv=0): SOLID.append(['c', x, -y, r, h, lv])
def put(name, x, y, face=0, z=0, want=None, solid=0, h=0.8, lv=None, size=1.0, part=None):
    o = model(name, x, y, z, face, want=want, size=size, part=part); lv = (1 if z >= UP else 0) if lv is None else lv
    if solid: round_(x, y, solid, h, lv)
    return o
def reveal(u0, u1, z0, z1, name, W, y1=0.2):  # the thickness of the wall round an opening
    a, b = -W / 2 + u0, -W / 2 + u1; quad([(a, 0, z0), (a, y1, z0), (a, y1, z1), (a, 0, z1)][::-1], name); quad([(b, 0, z0), (b, y1, z0), (b, y1, z1), (b, 0, z1)], name); quad([(a, 0, z1), (b, 0, z1), (b, y1, z1), (a, y1, z1)][::-1], name)
    quad([(a, 0, z0), (b, 0, z0), (b, y1, z0), (a, y1, z0)], 'floor' if z0 == 0 else name)
def shell(W, D, H, wall, holes, dado=None, back=None, ceil='ceil'):
    """Floor, walls and ceiling. holes: openings in the front, metres from the left [from, to, bottom, top]"""
    holes = sorted(holes); w = W / 2 - 0.06; quad([(-w, 0.2, 0), (w, 0.2, 0), (w, D, 0), (-w, D, 0)], 'floor'); quad([(-w, D, H), (w, D, H), (w, 0.2, H), (-w, 0.2, H)], ceil)
    k = 1.1 if dado else 0; hs = [[a - 0.06, b - 0.06, c, d] for a, b, c, d in holes]
    if dado: wallrun(-w, 0.2, w, 0.2, 0, k, dado, [[h[0], h[1], h[2], min(h[3], k)] for h in hs if h[2] < k]); wallrun(w, 0.2, w, D, 0, k, dado); wallrun(w, D, -w, D, 0, k, dado); wallrun(-w, D, -w, 0.2, 0, k, dado)
    wallrun(-w, 0.2, w, 0.2, k, H, wall, [[a, b, max(c, k), d] for a, b, c, d in hs]); wallrun(w, 0.2, w, D, k, H, wall); wallrun(w, D, -w, D, k, H, back or wall); wallrun(-w, D, -w, 0.2, k, H, wall)
    for h in holes: reveal(*h, wall, W)
    at = -W / 2  # the front is solid but for the way in
    for a, b, c, d in sorted(holes):
        if c < 0.1: solid(at, 0, -W / 2 + a, 0.2, 6); at = -W / 2 + b
    solid(at, 0, W / 2, 0.2, 6); solid(-W / 2, 0, -w, D, 6.4); solid(w, 0, W / 2, D, 6.4); solid(-W / 2, D - 0.02, W / 2, D + 0.1, 6.4)
def skirt(W, D, name='skirt', gaps=()):
    w = W / 2 - 0.06; [slab(x0, y0, 0, x1, y1, 0.09, name, 'd') for x0, y0, x1, y1 in ((-w, D - 0.02, w, D), (-w, 0.2, -w + 0.02, D), (w - 0.02, 0.2, w, D))]
def window(x0, x1, z0, z1, D, col=(0.7, 0.45, 0.3), watts=70, side=0, w=0):
    """Daylight and curtains. side: 0 in the back wall, -1 left wall, 1 right wall (then x runs along the depth and D is the wall)"""
    n0 = set(bpy.data.objects); pbox(x0, -0.03, z0, x1, -0.01, z1, (0.86, 0.94, 1.0), 2.6)
    for x in (x0, (x0 + x1) / 2, x1): pbox(x - 0.03, -0.07, z0, x + 0.03, -0.02, z1, (0.9, 0.9, 0.88))
    for z in (z0, z1): pbox(x0 - 0.05, -0.1, z - 0.03, x1 + 0.05, -0.02, z + 0.03, (0.9, 0.9, 0.88))
    q = (x1 - x0) * 0.27; common.curtain(x0 - 0.12, x0 + q, z0 - 0.18, z1 + 0.14, -0.13, col, 9); common.curtain(x1 - q, x1 + 0.12, z0 - 0.18, z1 + 0.14, -0.13, col, 9); pcyl(-0.13, z1 + 0.16, x0 - 0.2, x1 + 0.2, 0.014, DARK, 8, axis='x')
    l = lamp((x0 + x1) / 2, -0.3, (z0 + z1) / 2, watts, 1.1, (0.86, 0.93, 1)); l.rotation_euler = (-math.pi / 2, 0, 0)
    M = Matrix.Translation((0, D, 0)) if side == 0 else Matrix.Translation((D, 0, 0)) @ Matrix(((0, side, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    for o in bpy.data.objects:
        if o not in n0: o.matrix_basis = M @ o.matrix_basis
def lit(x, y, z, watts=60, size=0.5, col=(1, 0.86, 0.68), disc=0.16): pcyl(x, y, z - 0.03, z, disc, (1, 0.94, 0.82), 20, emit=5); lamp(x, y, z - 0.06, watts, size, col)
def tube(x0, y0, x1, y1, z, watts=90): pbox(min(x0, x1) - 0.03, min(y0, y1) - 0.03, z - 0.05, max(x0, x1) + 0.03, max(y0, y1) + 0.03, z - 0.015, (0.94, 0.97, 1), 6); lamp((x0 + x1) / 2, (y0 + y1) / 2, z - 0.1, watts, 1.0, (0.93, 0.97, 1))
ART = [((0.12, 0.32, 0.42), (0.9, 0.62, 0.2), (0.75, 0.25, 0.15)), ((0.85, 0.75, 0.55), (0.2, 0.4, 0.3), (0.55, 0.15, 0.2)), ((0.7, 0.3, 0.25), (0.95, 0.85, 0.6), (0.15, 0.2, 0.35))]
BIG = False
def picture_(n, x, y, z, face, want=0.5):
    """A framed print: hills under a sun, in three colour schemes"""
    e = (-0.012, -0.024, -0.036, -0.048, -0.06) if BIG else (-0.004, -0.007, -0.0095, -0.0105, -0.0125) # the big places are stored in coarser steps
    n0 = set(bpy.data.objects); a, b, c = ART[n - 1]; h = want / 2; w = h * (0.78 if n != 3 else 1.35); pbox(-w - 0.03, 0.0, -h - 0.03, w + 0.03, 0.03, h + 0.03, DARK); pbox(-w, e[0], -h, w, 0.0, h, (0.93, 0.9, 0.82)); q = 0.82; pbox(-w * q, e[1], -h * q, w * q, e[0], h * q, a); d = pcyl(w * 0.2, -h * 0.25, e[2], e[1], w * 0.3, b, 20); d.matrix_basis = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))) @ d.matrix_basis
    for k, (m, t) in enumerate(((c, 0.1), (tuple(v * 0.55 for v in c), -0.25))): mesh('art', [(-w * q, e[3 + k], -h * q), (w * q, e[3 + k], -h * q), (w * q, e[3 + k], h * (t - 0.2 + k * 0.35)), (w * 0.1, e[3 + k], h * (t - 0.35)), (-w * 0.45, e[3 + k], h * (t + 0.12 - k * 0.3)), (-w * q, e[3 + k], h * (t - 0.15))], [(0, 1, 2, 3, 4, 5)], mat(f'p{_c(m)}None', col=_c(m), rough=0.5))
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(face), 4, 'Z'); [setattr(o, 'matrix_basis', M @ o.matrix_basis) for o in bpy.data.objects if o not in n0]
def bed(x, y, z, face, col=(0.55, 0.16, 0.14), w=1.5):
    """Head against the wall behind; face is the way the feet point"""
    n0 = set(bpy.data.objects); k = w / 2; pbox(-k - 0.05, -1.05, 0.12, k + 0.05, 1.0, 0.34, WOOD); pbox(-k - 0.08, 1.0, 0, k + 0.08, 1.07, 1.05, DARK); [pbox(sx * k - 0.04, yy - 0.04, 0, sx * k + 0.04, yy + 0.04, 0.14, DARK) for sx in (-1, 1) for yy in (-0.98, 0.9)]
    def pad(x0, y0, z0, x1, y1, z1, c, r=0.07): c = _c(c); o = box(x0, y0, z0, x1, y1, z1, mat(f'p{c}None', col=c, rough=0.9)); m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 3; [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
    pad(-k, -1.02, 0.32, k, 0.98, 0.56, (0.9, 0.88, 0.84)); pad(-k - 0.03, -1.05, 0.42, k + 0.03, 0.3, 0.6, col); pad(-k - 0.035, 0.1, 0.44, k + 0.035, 0.34, 0.615, tuple(min(1, c * 1.3 + 0.2) for c in col))
    [pad(s * k * 0.5 - 0.32, 0.5, 0.55, s * k * 0.5 + 0.32, 0.93, 0.72, (0.94, 0.92, 0.88)) for s in ((-1, 1) if w > 1.2 else (0,))]
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(face), 4, 'Z')
    for o in bpy.data.objects:
        if o not in n0: o.matrix_basis = M @ o.matrix_basis
    c, s = math.cos(math.radians(face)), math.sin(math.radians(face)); lv = 1 if z >= UP else 0; dx, dy = (k, 1.05) if abs(c) > 0.5 else (1.05, k); solid(x - dx, y - dy, x + dx, y + dy, 0.7, lv)
    spot('lie', x + c * k * 0.45, y + s * k * 0.45, face, lv=lv)
def kitchen(x0, x1, D, z=0, top='counter', stove=None):
    """A counter along the back wall with cupboards over it, stove, sink, steel vessels"""
    slab(x0, D - 0.62, z, x1, D, z + 0.84, 'cupboard', 'db'); slab(x0 - 0.02, D - 0.66, z + 0.84, x1 + 0.02, D, z + 0.89, top, 'b'); solid(x0, D - 0.66, x1, D, 1, 1 if z else 0); n = max(2, round((x1 - x0) / 0.55)); st = (x1 - x0) / n
    [(pbox(x0 + k * st + 0.012, D - 0.635, z + 0.1, x0 + (k + 1) * st - 0.012, D - 0.62, z + 0.8, (0.56, 0.24, 0.17)), pbox(x0 + (k + 0.5) * st - 0.05, D - 0.65, z + 0.7, x0 + (k + 0.5) * st + 0.05, D - 0.635, z + 0.72, STEEL)) for k in range(n)]
    slab(x0, D - 0.36, z + 1.55, x1, D, z + 2.2, 'cupboard', 'b'); [pbox(x0 + k * st + 0.012, D - 0.375, z + 1.57, x0 + (k + 1) * st - 0.012, D - 0.36, z + 2.18, (0.56, 0.24, 0.17)) for k in range(n)]
    s = stove if stove is not None else x0 + 0.7; pbox(s - 0.33, D - 0.52, z + 0.89, s + 0.33, D - 0.14, z + 0.95, (0.08, 0.08, 0.09)); [(pcyl(s + q * 0.16, D - 0.33, z + 0.95, z + 0.975, 0.09, STEEL, 16), pcyl(s + q * 0.16, D - 0.53, z + 0.9, z + 0.93, 0.02, STEEL, 8)) for q in (-1, 1)]; pcyl(s - 0.16, D - 0.33, z + 0.975, z + 1.15, 0.115, STEEL, 20); pcyl(s - 0.16, D - 0.33, z + 1.15, z + 1.17, 0.12, (0.4, 0.42, 0.43), 20)
    e = x1 - 0.55; pbox(e - 0.27, D - 0.52, z + 0.885, e + 0.27, D - 0.14, z + 0.893, (0.3, 0.32, 0.33)); pcyl(e, D - 0.1, z + 0.89, z + 1.18, 0.014, STEEL, 8); pbox(e - 0.014, D - 0.28, z + 1.16, e + 0.014, D - 0.1, z + 1.185, STEEL)
    [pcyl(x0 + 1.25 + k * 0.17, D - 0.14, z + 0.89, z + 1.02 + (k % 3) * 0.05, 0.065, c, 12) for k, c in enumerate(((0.75, 0.2, 0.1), STEEL, (0.8, 0.62, 0.15), STEEL)[:max(0, int((x1 - x0 - 2) / 0.17))])]
def fridge(x, y, face=0, c=(0.62, 0.1, 0.1)): n0 = set(bpy.data.objects); pbox(-0.31, -0.32, 0.03, 0.31, 0.32, 1.62, c); pbox(-0.312, -0.345, 0.06, 0.312, -0.325, 1.08, c); pbox(-0.312, -0.345, 1.1, 0.312, -0.325, 1.6, c); [pbox(-0.27, -0.375, a, -0.245, -0.345, b, STEEL) for a, b in ((0.7, 1.02), (1.16, 1.4))]; M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(face), 4, 'Z'); [setattr(o, 'matrix_basis', M @ o.matrix_basis) for o in bpy.data.objects if o not in n0]; solid(x - 0.33, y - 0.35, x + 0.33, y + 0.35, 1.7, 0)
def tv(x, y, face, z=0.55, w=1.25, stand=True, lv=0):
    """A flat screen, on a low unit"""
    n0 = set(bpy.data.objects); h = w * 0.57
    if stand: pbox(-w * 0.62, -0.2, 0.08, w * 0.62, 0.2, 0.44, WOOD); pbox(-w * 0.63, -0.21, 0.44, w * 0.63, 0.21, 0.47, DARK); [pbox(a - 0.004, -0.205, 0.1, a + 0.004, -0.2, 0.42, DARK) for a in (-w * 0.2, w * 0.2)]
    pbox(-w / 2, 0.08, z, w / 2, 0.12, z + h, BLACK); mesh('scr', [(-w / 2 + 0.02, 0.078, z + 0.03), (w / 2 - 0.02, 0.078, z + 0.03), (w / 2 - 0.02, 0.078, z + h - 0.02), (-w / 2 + 0.02, 0.078, z + h - 0.02)], [(0, 1, 2, 3)], mat('p(0.12, 0.3, 0.5)1.2', col=(0.12, 0.3, 0.5), emit=1.2)); pbox(-w * 0.3, 0.076, z + h * 0.3, w * 0.1, 0.077, z + h * 0.62, (0.95, 0.75, 0.3), 1.4)
    M = Matrix.Translation((x, y, UP * lv)) @ Matrix.Rotation(math.radians(face), 4, 'Z'); [setattr(o, 'matrix_basis', M @ o.matrix_basis) for o in bpy.data.objects if o not in n0]
    c = abs(math.cos(math.radians(face))) > 0.5; dx, dy = (w * 0.62, 0.22) if c else (0.22, w * 0.62); stand and solid(x - dx, y - dy, x + dx, y + dy, 0.6, lv)
def pooja(x, y, z, face): n0 = set(bpy.data.objects); pbox(-0.32, -0.02, 0, 0.32, 0.24, 0.04, WOOD); pbox(-0.32, 0.2, 0.04, 0.32, 0.24, 0.62, (0.75, 0.45, 0.12)); [pbox(s * 0.3 - 0.02, 0, 0.04, s * 0.3 + 0.02, 0.04, 0.62, WOOD) for s in (-1, 1)]; pbox(-0.36, -0.04, 0.62, 0.36, 0.26, 0.68, WOOD); [pcyl(q, 0.06, 0.04, 0.07, 0.03, BRASS, 10) for q in (-0.2, 0.2)]; [pcyl(q, 0.06, 0.07, 0.1, 0.008, (1, 0.6, 0.15), 6, emit=9) for q in (-0.2, 0.2)]; pcyl(0, 0.12, 0.04, 0.3, 0.06, BRASS, 12, 0.02); [pcyl(-0.24 + k * 0.08, 0.0, 0.52 - abs(k - 3) * -0.02, 0.6, 0.028, (0.95, 0.55, 0.05) if k % 2 else (0.95, 0.85, 0.3), 8) for k in range(7)]; M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(face), 4, 'Z'); [setattr(o, 'matrix_basis', M @ o.matrix_basis) for o in bpy.data.objects if o not in n0]; lamp(x, y - 0.2, z + 0.4, 4, 0.1, (1, 0.6, 0.25))
def flat(x0, y0, x1, y1, c, e=(0.85, 0.78, 0.6), z=0.0):  # a rug: border, field, a paler band and a darker middle
    big = min(x1 - x0, y1 - y0) > 5; m = (c[0] + c[1] + c[2]) / 3; c = tuple((v * 0.7 + m * 0.3) * 0.72 + 0.012 for v in c) if big else c; e = tuple(v * 0.75 for v in e) if big else e; d = tuple(v * 0.72 for v in c)
    q = min(x1 - x0, y1 - y0) * 0.14; [pbox(x0 + a, y0 + a, z if k == 0 else z + 0.007 * k, x1 - a, y1 - a, z + 0.007 * (k + 1), p) for k, (a, p) in enumerate(((0, e), (0.08, c), *(((0.45, d), (0.95, c)) if big else ()), (q + (0.5 if big else 0), e), (q + (0.56 if big else 0.05), d if big else c)))]
def stairs(x0, x1, y0, y1, wall, tread='tread', rail_=1, glassy=False):
    """Up from y0 to y1 between x0 and x1. wall: the side against a wall, -1 or 1. Returns what the game needs to know"""
    n = 16; s = (y1 - y0) / n; up = 1 if y1 > y0 else -1
    for k in range(n):
        a, b = sorted((y0 + k * s, y0 + (k + 1) * s)); z = (k + 1) * UP / n; slab(x0, a - (0.03 if up > 0 else 0), z - 0.05, x1, b + (0.03 if up < 0 else 0), z, tread); slab(x0 + 0.02, a, max(0, z - 0.34), x1 - 0.02, b, z - 0.05, 'white', 'u' + ('b' if up > 0 else 'f'))
    e = x1 if wall < 0 else x0; top = UP + 0.95
    for k in range(0, n + 1, 1): y = y0 + k * s; z = k * UP / n; pcyl(e, y, z, z + 0.9, 0.011, STEEL if glassy else DARK, 6) if k % 1 == 0 else None
    L = math.hypot(y1 - y0, UP); o = pbox(-0.025, -L / 2, -0.025, 0.025, L / 2, 0.025, WOOD); o.location = (e, (y0 + y1) / 2, UP / 2 + 0.92); o.rotation_euler = (math.atan2(UP, abs(y1 - y0)) * up, 0, 0)
    fence(e, y0, e, y1, 6.4); lo, hi = min(y0, y1), max(y0, y1); fence(x0, y1, x1, y1, 2.9, 0); return [x0, x1, y0, y1]
def upper(W, y0, D, hole, name='floor2'):
    """The slab of the upper floor from y0 to the back wall, less the stair hole [x0, x1, y0, y1]"""
    w = W / 2 - 0.06; a, b, c, d = hole; c, d = sorted((c, d)); parts = [(-w, max(y0, d), w, D)] if d < D - 0.05 else []; lo, hi = max(y0, min(c, D)), min(d, D)
    if lo > y0 + 0.01: parts.append((-w, y0, w, lo))
    if a > -w + 0.1: parts.append((-w, lo, a, hi))
    if b < w - 0.1: parts.append((b, lo, w, hi))
    for x0, q0, x1, q1 in parts: quad([(x0, q0, UP), (x1, q0, UP), (x1, q1, UP), (x0, q1, UP)], name); quad([(x0, q1, UP - 0.2), (x1, q1, UP - 0.2), (x1, q0, UP - 0.2), (x0, q0, UP - 0.2)], 'ceil')
    e0, e1 = (b, w) if a < 0 else (-w, a)
    if c > y0: e0, e1 = -w, w
    quad([(e0, y0, UP - 0.2), (e1, y0, UP - 0.2), (e1, y0, UP), (e0, y0, UP)], 'white')
    f = b if a < 0 else a; q = [(f, lo, UP - 0.2), (f, hi, UP - 0.2), (f, hi, UP), (f, lo, UP)]; quad(q if a >= 0 else q[::-1], 'white')
    return e0, e1
def rail2(x0, x1, y, glassy=False):
    """The railing where the upper floor looks down on the lower room"""
    pbox(x0, y - 0.03, UP + 0.92, x1, y + 0.03, UP + 0.98, WOOD); n = max(2, round((x1 - x0) / (0.9 if glassy else 0.13)))
    for k in range(n + 1): pcyl(x0 + (x1 - x0) * k / n, y, UP, UP + 0.93, 0.02 if glassy else 0.011, STEEL if glassy else DARK, 6)
    if glassy: glass(x0, y, UP + 0.08, x1, y, UP + 0.9)
    fence(x0, y, x1, y, 2.0, 1)
def front(W, holes, name='xstone', frame='xframe', top=3.16):
    """A shop front. holes: [from, to, bottom, top, 'g' glass or 'o' open]"""
    wallrun(W / 2, 0, -W / 2, 0, -0.17, top, name, [[W - b, W - a, c if c > 0.01 else -0.17, d] for a, b, c, d, _ in sorted(holes)[::-1]])
    for a, b, c, d, k in holes:
        x0, x1 = a - W / 2, b - W / 2; [slab(u - 0.04, -0.03, max(c, -0.17), u + 0.04, 0.12, d, frame, 'ud') for u in (x0, x1)]; slab(x0 - 0.04, -0.03, d - 0.04, x1 + 0.04, 0.12, d + 0.04, frame)
        if k == 'g':
            glass(x0, 0.06, c, x1, 0.06, d); slab(x0, -0.05, c - 0.05, x1, 0.14, c + 0.03, frame); n = max(1, round((x1 - x0) / 1.3)); [slab(x0 + (x1 - x0) * i / n - 0.025, 0.02, c, x0 + (x1 - x0) * i / n + 0.025, 0.1, d, frame, 'ud') for i in range(1, n)]
        else: slab(x0, -0.35, -0.17, x1, 0.02, -0.01, name, 'd')
def common_surfaces(floor=('large_floor_tiles_02', 2.4, (1.05, 1.0, 0.92), 0.4), wall=(0.95, 0.9, 0.8)):
    surf('floor', floor[0], floor[1], floor[2], shine=floor[3], lift=1.7, grey=0.35); surf('ceil', 'plastered_wall_02', 4, (0.98, 0.98, 0.96), lift=1.95, grey=0.7); surf('wall', 'plastered_wall_02', 3, wall, lift=1.75, grey=0.5); surf('white', 'plastered_wall_02', 3, (0.98, 0.97, 0.94), lift=1.9, grey=0.6); surf('skirt', 'wood_table_001', 1.6, (0.5, 0.38, 0.3))
def kitchen_surfaces(tile=(0.95, 1.0, 0.95)): surf('cupboard', 'wood_table_001', 1.4, (0.55, 0.42, 0.34)); surf('counter', 'granite_tile_03', 2.2, (0.28, 0.28, 0.3), shine=0.5); surf('tiles', 'interior_tiles', 1.3, tile, shine=0.3)
def spots_(x, y, face, seats=(-0.45, 0.45), taken=(), lv=0, back=0.12, up=0.0):  # places on a sofa
    c, s = math.cos(math.radians(face)), math.sin(math.radians(face))
    for k, q in enumerate(seats):
        a, b = x + c * q - s * back, y + s * q + c * back
        if k in taken: folk(R.choice(('men', 'women')), 'sit2', a, b, face, lv=lv, up=up)
        else: spot('sit', a, b, face, lv=lv, up=up)

def home1():
    W, D, H = 5.0, 6.0, 3.0; common_surfaces(wall=(0.72, 0.86, 0.86)); kitchen_surfaces()
    shell(W, D, H, 'wall', [[0.73, 1.87, 0, DOOR]], back='tiles'); skirt(W, D); kitchen(-2.4, 0.6, D, stove=-1.6); fridge(1.0, 5.6)
    window(3.2, 4.4, 1.0, 2.2, 2.44, (0.85, 0.5, 0.15), 60, side=1); flat(-0.2, 1.0, 1.7, 2.9, (0.5, 0.12, 0.1)); put('Sofa_01', 1.95, 1.9, 270, want=0.85); solid(1.45, 0.95, 2.44, 2.85, 0.8, 0); spots_(1.95, 1.9, 270, (-0.4, 0.4))
    put('modern_coffee_table_01', 0.85, 1.9, 90, want=0.4, solid=0.38, h=0.4); tv(-2.2, 2.4, 90, w=1.05); bed(1.72, 4.05, 0, 270, (0.1, 0.3, 0.42), 1.0); put('ceiling_fan', 0, 2.6, 0, z=2.45, want=0.5); lit(-1.0, 4.4, 2.98, 45); lit(1.0, 2.0, 2.98, 40)
    put('wall_clock', -2.42, 3.6, 90, z=1.9, want=0.3); pooja(-0.6, 5.7, 1.55 + 0.7, 0) if False else pooja(2.2, 5.55, 1.35, 270); picture_(1, 2.42, 1.5, 1.6, 270, 0.55); picture_(2, -2.42, 1.5, 1.55, 90, 0.5); put('potted_plant_02', 2.1, 0.55, 20, want=0.9, solid=0.25)
    folk('women', 'idle', -0.9, 5.0, 200, chance=0.5); spot('eat', 0.0, 5.05, 180); return dict(w=W / 2, d=D, h=H, eye=(0, 2.8, 1.6), px=44, size=1024, light=0.5, music='')

def home2():
    W, D, H = 7.0, 8.5, 3.0; common_surfaces(('marble_01', 1.8, (0.95, 0.9, 0.84), 0.6), (0.96, 0.84, 0.62)); kitchen_surfaces((0.9, 0.97, 1)); surf('blue', 'plastered_wall_02', 3, (0.55, 0.7, 0.85), lift=1.75, grey=0.5); Y = 4.7
    shell(W, D, H, 'wall', [[0.73, 1.87, 0, DOOR]]); skirt(W, D)
    # Two rooms at the back: kitchen on the left, bedroom on the right
    for x0, x1, a, b, n in ((-3.44, 0.0, 1.9, 2.85, 'wall'), (0.12, 3.44, 0.4, 1.35, 'wall')):
        u = x0; wallrun(x1, Y, x0, Y, 0, H, 'wall', [[x1 - x0 - b, x1 - x0 - a, 0, 2.15]]); wallrun(x0, Y + 0.12, x1, Y + 0.12, 0, H, 'white' if x0 < 0 else 'blue', [[a, b, 0, 2.15]]); [quad([(x0 + q, Y, 0), (x0 + q, Y + 0.12, 0), (x0 + q, Y + 0.12, 2.15), (x0 + q, Y, 2.15)][::(-1 if q == a else 1)], 'skirt') for q in (a, b)]; quad([(x0 + a, Y + 0.12, 2.15), (x0 + b, Y + 0.12, 2.15), (x0 + b, Y, 2.15), (x0 + a, Y, 2.15)], 'skirt')
        solid(x0, Y, x0 + a, Y + 0.12, 3, 0); solid(x0 + b, Y, x1, Y + 0.12, 3, 0); [slab(x0 + q - 0.05, Y - 0.02, 0, x0 + q + 0.05, Y + 0.14, 2.2, 'skirt', 'ud') for q in (a, b)]
    slab(0.0, Y, 0, 0.12, D, H, 'white', 'udlr'); wallrun(0.0, Y + 0.12, 0.0, D, 0, H, 'tiles'); wallrun(0.12, D, 0.12, Y + 0.12, 0, H, 'blue'); solid(0, Y, 0.12, D, 3, 0); wallrun(3.435, Y + 0.12, 3.435, D - 0.005, 0, H, 'blue'); wallrun(3.435, D - 0.005, 0.12, D - 0.005, 0, H, 'blue'); wallrun(0.0, D - 0.005, -3.44, D - 0.005, 0, 2.2, 'tiles')
    kitchen(-3.4, -0.1, D, stove=-2.6); fridge(-3.05, 5.3, 90, (0.55, 0.57, 0.6)); window(-1.6, -0.6, 0, 0, D) if False else None; tube(-2.2, 6.6, -1.2, 6.6, H, 70); put('dining_table', -1.2, 6.55, 90, want=0.74) if False else None
    bed(2.35, 7.35, 0, 0, (0.45, 0.1, 0.2), 1.5); put('painted_wooden_nightstand', 1.25, 8.2, 0, want=0.5, solid=0.25, h=0.5); put('modern_wooden_cabinet', 3.0, 5.4, 270, want=1.0, solid=0.4); window(5.9, 7.1, 1.1, 2.2, 3.42, (0.3, 0.42, 0.6), 60, side=1); lit(1.8, 6.4, 2.98, 45); picture_(3, 2.35, 8.47, 1.55, 0, 0.6)
    flat(-1.0, 1.3, 1.9, 3.6, (0.12, 0.25, 0.4)); put('sofa_02', 2.9, 2.4, 270, want=0.82); solid(2.35, 1.35, 3.44, 3.45, 0.8, 0); spots_(2.85, 2.4, 270, (-0.6, 0.0, 0.6), (2,)); put('modern_coffee_table_01', 1.5, 2.4, 90, want=0.42, solid=0.4, h=0.45); put('potted_plant_04', 1.5, 2.4, 0, z=0.42, want=0.25); tv(-3.2, 2.9, 90, w=1.3); put('ArmChair_01', 1.0, 4.1, 0, want=0.95) if False else put('modern_arm_chair_01', 0.7, 0.85, 150, want=0.8, solid=0.4); picture_(1, 3.42, 1.5, 1.55, 270, 0.6); picture_(2, 3.42, 3.2, 1.6, 270, 0.55); pooja(-0.35, 4.6, 1.3, 0)
    put('ceiling_fan', 0.2, 2.4, 0, z=2.45, want=0.5); lit(-1.6, 2.4, 2.98, 55); lit(1.9, 2.4, 2.98, 55); put('pachira_aquatica_01', 3.05, 0.65, 0, want=1.5, solid=0.25); put('wooden_bookshelf_worn', -1.2, 0.0, 0) if False else None; put('wall_clock', 0.06, 4.68, 0, z=2.35, want=0.3)
    folk('women', 'idle', -1.6, 7.35, 190, chance=0.6); spot('eat', -2.0, 7.4, 180); return dict(w=W / 2, d=D, h=H, eye=(0, 2.4, 1.6), px=36, size=1024, light=0.5, music='')

def duplex1():  # new and light: grey, white and oak
    W, D, H = 6.0, 8.0, 6.15; common_surfaces(('large_floor_tiles_02', 2.4, (1.15, 1.12, 1.08), 0.7), (0.93, 0.93, 0.91)); kitchen_surfaces((1, 1, 1)); surf('accent', 'concrete_wall_008', 3, (0.95, 0.95, 0.98), lift=1.35); surf('floor2', 'herringbone_parquet', 2.0, (0.95, 0.85, 0.75), shine=0.3, lift=1.2); surf('tread', 'wood_table_001', 1.6, (0.95, 0.8, 0.65), shine=0.2); surf('oak', 'wooden_panels', 1.8, (0.9, 0.78, 0.66)); Y = 4.0
    shell(W, D, H, 'wall', [[4.13, 5.27, 0, DOOR]]); skirt(W, D); wallrun(-2.93, 0.205, -2.93, 0.2, 0, 1, 'wall') if False else None; ST = stairs(-2.94, -1.98, 2.1, 6.3, -1, glassy=True); e0, e1 = upper(W, Y, D, ST); rail2(-1.98, 2.94, Y + 0.03, True); fence(-2.94, 6.3, -1.98, 6.3, 0.0, 1) if False else None
    wallrun(-2.93, 2.0, -2.93, 0.22, 0, H, 'accent')
    # Ground floor: sitting room two floors high, kitchen and table under the upper floor
    flat(-1.3, 0.9, 1.0, 3.2, (0.32, 0.34, 0.37), (0.8, 0.78, 0.74)); put('sofa_03', -0.2, 0.75, 180, want=0.9); solid(-1.4, 0.25, 1.0, 1.2, 0.8, 0); spots_(-0.2, 0.75, 180, (-0.6, 0.6), (1,)); put('coffee_table_round_01', -0.2, 2.1, 0, want=0.4, solid=0.42, h=0.4); tv(1.3, 3.55, 0, w=1.3) if False else tv(2.7, 2.9, 270, w=1.35)
    kitchen(-1.7, 2.1, D, stove=-0.9); fridge(2.55, 7.62, 0, (0.5, 0.52, 0.55)); put('dining_table', 0.7, 5.7, 90, want=0.74, solid=0.62); [put('dining_chair_02', x, y, f, want=0.85) for x, y, f in ((0.1, 5.0, 180), (1.3, 5.0, 180), (0.1, 6.45, 0), (1.3, 6.45, 0))]; spot('sit', 1.3, 6.45, 0); spot('sit', 0.1, 5.0, 180); put('hanging_industrial_lamp', 0.7, 5.7, 0, z=1.75, want=1.25); lamp(0.7, 5.7, 1.8, 26, 0.25, (1, 0.8, 0.55)); [lit(x, 7.1, UP - 0.21, 26, disc=0.09) for x in (-0.9, 1.6)]; put('pachira_aquatica_01', 2.55, 0.65, 0, want=1.9, solid=0.25); put('Chandelier_03', 0, 2.1, 0, z=4.3, want=1.5); lamp(0, 2.1, 4.2, 150, 0.5, (1, 0.88, 0.7))
    picture_(1, -2.92, 1.4, 1.5, 90, 0.8); picture_(3, 2.92, 1.7, 3.6, 270, 0.9); picture_(2, 2.92, 2.9, 3.7, 270, 0.7)
    # Up the stairs: bed, wardrobe, desk by the railing
    z = UP; flat(-0.6, 5.0, 1.7, 7.0, (0.5, 0.46, 0.4), z=z); bed(0.6, 6.85, z, 0, (0.18, 0.3, 0.34), 1.6); [put('ClassicNightstand_01', x, 7.7, 0, z=z, want=0.5, solid=0.2, h=0.5) for x in (-0.55, 1.75)]; put('desk_lamp_arm_01', 1.75, 7.7, 0, z=z + 0.5, want=0.42); slab(2.25, 5.6, z, 2.93, 7.95, z + 2.3, 'oak', 'dbr'); solid(2.25, 5.6, 2.94, 8, 2.4, 1); [pbox(2.235, 5.62 + k * 0.58, z + 0.05, 2.25, 6.18 + k * 0.58, z + 2.25, (0.75, 0.72, 0.66)) for k in range(4)]
    put('metal_office_desk', 2.35, 4.75, 270, z=z, want=0.74, solid=0.45); put('classic_laptop', 2.35, 4.75, 270, z=z + 0.74, want=0.24); put('modern_arm_chair_01', 1.55, 4.75, 90, z=z, want=0.78); spot('sit', 1.55, 4.75, 90, lv=1); window(-0.3, 1.5, z + 1.25, z + 2.35, D, (0.8, 0.8, 0.76), 110); [lit(x, 5.6, 6.13, 45) for x in (-0.8, 1.4)]; put('potted_plant_01', -1.4, 7.4, 0, z=z, want=1.1, solid=0.25); window(-2.0 + 3.4, 3.2, 1.2, 2.5, -2.92, (0.8, 0.8, 0.76), 60, side=-1) if False else None; put('wooden_bookshelf_worn', -2.2, 7.7, 0, z=z, want=1.7, solid=0.4, h=1.6)
    folk('men', 'idle', 0.4, 7.0, 185, chance=0.5); spot('eat', 1.0, 7.05, 180); return dict(w=W / 2, d=D, h=H, eye=(0.4, 2.4, 1.6), px=32, size=1024, light=0.55, music='', up=UP, stairs=ST, over=Y)

def duplex2():  # an older family house: red oxide floor, teak, brass, a swing
    W, D, H = 8.0, 9.5, 6.15; common_surfaces(('concrete_wall_008', 3.2, (0.62, 0.17, 0.11), 0.75), (0.98, 0.86, 0.6)); SURF['floor'].update(grey=0.0, lift=1.6); kitchen_surfaces((1, 0.95, 0.85)); surf('floor2', 'terracotta_floor_tiles', 2.0, (1, 0.9, 0.82), shine=0.25, lift=1.15); surf('tread', 'wood_table_001', 1.6, (0.6, 0.42, 0.3), shine=0.25); surf('teak', 'dark_paneled_wood', 1.4, (1.3, 0.95, 0.7)); surf('green', 'plastered_wall_02', 3, (0.55, 0.76, 0.6), lift=1.75, grey=0.5); surf('beam', 'wood_table_001', 1.6, (0.42, 0.28, 0.2)); Y = 4.6
    shell(W, D, H, 'wall', [[0.73, 1.87, 0, DOOR]], ceil='white'); skirt(W, D); ST = stairs(2.98, 3.94, 2.9, 7.3, 1); upper(W, Y, D, ST); rail2(-3.94, 2.98, Y + 0.03)
    [slab(-3.94, y - 0.08, UP - 0.38, 2.98 if y < 7.4 else 3.94, y + 0.08, UP - 0.2, 'beam', 'u') for y in (4.68, 6.3, 7.9)]; [slab(-3.94, y - 0.09, H - 0.24, 3.94, y + 0.09, H, 'beam', 'u') for y in (1.6, 3.2, 4.8, 6.4, 8.0)]
    for x in (-3.3, 0.0): pcyl(x, Y + 0.1, 0.35, UP - 0.4, 0.11, (0.4, 0.22, 0.12), 20, 0.09); pbox(x - 0.17, Y - 0.07, 0, x + 0.17, Y + 0.27, 0.35, (0.5, 0.48, 0.45)); pbox(x - 0.17, Y - 0.07, UP - 0.52, x + 0.17, Y + 0.27, UP - 0.38, (0.4, 0.22, 0.12)); round_(x, Y + 0.1, 0.17, 3)
    # The wooden swing on brass chains
    sx, sy = -0.4, 2.7; pbox(sx - 0.8, sy - 0.28, 0.44, sx + 0.8, sy + 0.28, 0.5, WOOD); [pcyl(sx + a * 0.74, sy + b * 0.24, 0.5, 5.9, 0.014, BRASS, 6) for a in (-1, 1) for b in (-1, 1)]; pbox(sx - 0.78, sy - 0.26, 0.5, sx + 0.78, sy + 0.26, 0.56, (0.7, 0.12, 0.08)); solid(sx - 0.8, sy - 0.28, sx + 0.8, sy + 0.28, 0.6, 0); spot('sit', sx - 0.4, sy, 0, up=0.05); folk('women', 'sit2', sx + 0.4, sy, 0, up=0.05, chance=0.7)
    flat(-1.5, 0.7, 0.9, 2.0, (0.55, 0.1, 0.08), (0.85, 0.65, 0.25)); put('Sofa_01', 2.3, 0.85, 180, want=0.88); solid(1.35, 0.3, 3.2, 1.35, 0.8, 0); spots_(2.3, 0.85, 180, (-0.4, 0.4)); put('Rockingchair_01', -3.2, 3.6, 60, want=1.0, solid=0.4); put('mid_century_lounge_chair', 1.7, 2.7, 270, want=0.8) if False else None; tv(-0.6, 4.35, 0) if False else None; put('chinese_cabinet', 3.6, 1.95, 270, want=1.3, solid=0.35) if False else None
    put('brass_pot_01', -3.6, 0.7, 0, want=0.45, solid=0.2, h=0.5); put('brass_diya_lantern', -3.6, 4.0, 0, want=0.8) if False else None; put('carved_wooden_elephant', 0.0, 0.5, 0) if False else None; [picture_(1 + k % 3, -3.92, 1.0 + k * 0.85, 1.55 + (k % 2) * 0.08, 90, 0.5) for k in range(4)]; put('Chandelier_03', -0.4, 1.7, 0, z=4.2, want=1.3); lamp(-0.4, 1.7, 4.1, 190, 0.5, (1, 0.82, 0.58)); put('wall_clock', -1.6, 4.55, 0, z=3.55, want=0.34) if False else None
    # Dining under the gallery, kitchen behind, prayer corner
    put('dining_table', -1.7, 6.3, 0, want=0.75); solid(-2.7, 5.85, -0.7, 6.75, 0.8, 0); [put('dining_chair_02', x, y, f, want=0.88) for x, y, f in ((-2.2, 5.5, 180), (-1.2, 5.5, 180), (-2.2, 7.1, 0), (-1.2, 7.1, 0))]; spot('sit', -1.2, 5.5, 180); folk('men', 'sit2', -2.2, 7.1, 0, chance=0.6); put('hanging_industrial_lamp', -1.7, 6.3, 0, z=1.8, want=1.15); lamp(-1.7, 6.3, 1.85, 34, 0.25, (1, 0.72, 0.42)); wallrun(1.6, D - 0.006, -3.94, D - 0.006, 0.85, 2.2, 'tiles'); kitchen(-3.9, 1.4, D, stove=-2.4); fridge(1.85, 9.1, 0, (0.12, 0.25, 0.42)); lit(-1.5, 8.4, UP - 0.21, 55); lit(1.4, 5.8, UP - 0.21, 40); pooja(2.6, 9.2, 1.1, 0); put('modern_wooden_cabinet', 1.7, 7.35, 270, want=1.05) if False else None
    # Upstairs: bedroom at the back, a quiet corner over the hall
    z = UP; bed(-1.6, 8.35, z, 0, (0.6, 0.25, 0.08), 1.7); put('painted_wooden_nightstand', -0.35, 9.1, 0, z=z, want=0.55, solid=0.25, h=0.5); put('painted_wooden_nightstand', -2.85, 9.1, 0, z=z, want=0.55, solid=0.25, h=0.5); flat(-3.0, 5.6, -0.3, 7.0, (0.15, 0.3, 0.22), (0.85, 0.65, 0.25), z=z); slab(-3.93, 5.3, z, -3.3, 7.6, z + 2.2, 'teak', 'dbl'); solid(-3.94, 5.3, -3.3, 7.6, 2.3, 1); put('chinese_cabinet', 1.2, 9.15, 0, z=z, want=1.5, solid=0.5); put('mid_century_lounge_chair', 1.9, 5.6, 200, z=z, want=0.85, solid=0.0); solid(1.55, 5.3, 2.3, 6.0, 0.5, 1); spot('sit', 1.9, 5.6, 200, lv=1); put('side_table_01', 1.1, 5.4, 0, z=z, want=0.55, solid=0.25, h=0.5); put('potted_plant_01', 2.5, 7.0, 0, z=z, want=1.0, solid=0.2) ; window(-2.6, -0.6, z + 1.2, z + 2.3, D, (0.75, 0.35, 0.12), 120); [lit(x, 6.8, 5.88, 55) for x in (-1.8, 1.4)]; put('Ottoman_01', -1.6, 6.3, 0, z=z, want=0.4, solid=0.4, h=0.4)
    put('ceiling_fan', -0.4, 6.8, 0, z=5.4, want=0.5); folk('women', 'idle', -0.6, 8.6, 180, chance=0.5); spot('eat', 0.4, 8.5, 180); return dict(w=W / 2, d=D, h=H, eye=(-0.4, 2.0, 1.6), px=28, size=1024, light=0.5, music='', up=UP, stairs=ST, over=Y)

def shopshell(W, D, H, holes, wall='wall', back=None, stone='xstone', dado=None):
    surf('xstone', *(('granite_tile_03', 2.2, (1.2, 1.12, 1.02)) if stone == 'xstone' else ('wooden_panels', 1.6, (0.75, 0.62, 0.52)) if stone == 'xwood' else ('plastered_wall_02', 3, (0.95, 0.94, 0.9))), ext=True); surf('xframe', 'concrete_wall_008', 3, (0.16, 0.17, 0.18), ext=True); front(W, holes); shell(W, D, H, wall, [h[:4] for h in holes], dado=dado, back=back)
def stock(x0, x1, y, face, z0, z1, n, m=None, depth=0.3):
    """Shelves full of goods, standing at (their left end, y) and looking towards face"""
    n0 = set(bpy.data.objects); common.shelves(0, x1 - x0, z0, z1, 0, n, m or mat('shelfwhite', col=(0.8, 0.8, 0.78))); L = x1 - x0
    M = Matrix.Translation(((x0 + x1) / 2, y, 0) if face in (0, 180) else (y, (x0 + x1) / 2, 0)) @ Matrix.Rotation(math.radians(face), 4, 'Z') @ Matrix.Translation((-L / 2, 0, 0)); [setattr(o, 'matrix_basis', M @ o.matrix_basis) for o in bpy.data.objects if o not in n0]
    lv = 0 if z0 < UP else 1; solid(x0, y - depth / 2, x1, y + depth / 2, 2, lv) if face in (0, 180) else solid(y - depth / 2, x0, y + depth / 2, x1, 2, lv)
def till(x, y, z, face): model('CashRegister_01', x, y, z, face, want=0.36)

def kirana():
    W, D, H = 5.0, 6.0, 3.0; common_surfaces(wall=(0.9, 0.93, 0.8)); surf('wood', 'wood_table_001', 1.4, (0.65, 0.5, 0.4)); shopshell(W, D, H, [[1.3, 3.7, 0, 2.5, 'o'], [0.25, 1.1, 0.6, 2.4, 'g'], [3.9, 4.75, 0.6, 2.4, 'g']], stone='xplain')
    sw = mat('shelfwood', col=(0.36, 0.24, 0.15)); stock(1.0, 5.7, -2.24, 90, 0.35, 2.4, 5); stock(-2.2, 0.9, 5.76, 0, 0.35, 2.4, 5, sw); stock(3.3, 5.7, 2.24, 270, 0.35, 2.4, 5)
    slab(0.75, 1.5, 0, 1.35, 3.1, 0.95, 'wood', 'd'); slab(0.7, 1.45, 0.95, 1.4, 3.15, 1.0, 'wood'); solid(0.7, 1.45, 1.4, 3.15, 1, 0); till(1.05, 2.7, 1.0, 270); [(pcyl(1.05, 1.65 + k * 0.19, 1.0, 1.2, 0.072, c, 14), pcyl(1.05, 1.65 + k * 0.19, 1.2, 1.24, 0.06, (0.8, 0.12, 0.1), 14)) for k, c in enumerate(((0.85, 0.3, 0.1), (0.9, 0.75, 0.2), (0.5, 0.2, 0.1), (0.3, 0.5, 0.15)))]; folk('men', 'idle', 1.9, 2.2, 270, staff=1); spot('till', 0.35, 2.7, 90); spot('eat', 0.35, 1.9, 90)
    for k, (x, y, c) in enumerate(((-0.9, 4.3, (0.85, 0.78, 0.6)), (-0.3, 4.4, (0.8, 0.5, 0.2)), (0.3, 4.3, (0.9, 0.86, 0.75)), (-0.6, 3.75, (0.55, 0.3, 0.15)), (0.05, 3.8, (0.75, 0.65, 0.3)))): pcyl(x, y, 0, 0.42, 0.22, (0.75, 0.68, 0.55), 16, 0.25); pcyl(x, y, 0.42, 0.47, 0.22, c, 16, 0.1)
    solid(-1.15, 3.5, 0.55, 4.65, 0.5, 0); [model('cardboard_box_01', *q) for q in ((1.9, 4.0, 0, 20), (1.9, 0.6, 0, 10), (1.95, 0.6, 0.35, 40))]; [(pcyl(-1.2 + k * 0.3, 0.55, 2.62, 2.64, 0.005, STEEL, 5), [pbox(-1.27 + k * 0.3, 0.53, 2.45 - q * 0.17, -1.13 + k * 0.3, 0.56, 2.6 - q * 0.17, c) for q in range(3)]) for k, c in enumerate(common.PACK + common.PACK[:1])]; tube(-1.0, 1.6, 0.4, 1.6, H, 95); tube(-0.8, 4.2, 0.6, 4.2, H, 95); put('ceiling_fan', 0.6, 3.0, 0, z=2.5, want=0.45); put('wall_clock', 2.42, 2.2, 270, z=2.2, want=0.3)
    return dict(w=W / 2, d=D, h=H, eye=(0, 2.6, 1.6), px=42, size=1024, light=0.6, music='')

def salon():
    W, D, H = 5.0, 6.0, 3.0; common_surfaces(('marble_01', 1.4, (0.95, 0.95, 0.97), 0.7), (0.9, 0.78, 0.74)); surf('dark', 'dark_paneled_wood', 1.4, (0.9, 0.75, 0.65), shine=0.1); surf('mirror', 'plastered_wall_02', 6, (0.72, 0.8, 0.84), shine=1.0, lift=1.5, grey=1); shopshell(W, D, H, [[3.2, 4.6, 0, 2.5, 'o'], [0.35, 2.9, 0.35, 2.5, 'g']], back='dark')
    slab(-2.44, 1.2, 0.74, -2.06, 5.3, 0.8, 'dark'); solid(-2.44, 1.2, -2.06, 5.3, 1, 0)
    for y in (1.9, 3.25, 4.6): put('BarberShopChair_01', -1.35, y, 270 if False else 90 + 180, want=1.15, solid=0.4); quad([(-2.42, y + 0.45, 1.0), (-2.42, y - 0.45, 1.0), (-2.42, y - 0.45, 2.15), (-2.42, y + 0.45, 2.15)], 'mirror'); [pbox(-2.44, y + s * 0.5 - 0.03, 0.95, -2.4, y + s * 0.5 + 0.03, 2.2, (1, 0.93, 0.82), 3.5) for s in (-1, 1)]; [pcyl(-2.25, y - 0.3 + k * 0.11, 0.8, 0.98 + (k % 2) * 0.05, 0.03, c, 10) for k, c in enumerate(((0.7, 0.2, 0.3), (0.1, 0.3, 0.4), (0.85, 0.8, 0.7), (0.15, 0.15, 0.16)))]; lamp(-1.9, y, 2.2, 26, 0.4, (1, 0.9, 0.78))
    folk('women', 'sit2', -1.35, 3.25, 270, up=0.12); folk('women', 'idle', -0.62, 3.4, 265, staff=1); spot('trim', -0.75, 1.9, 270); spot('trim', -0.75, 4.6, 270); put('sofa_02', 1.95, 3.3, 270, want=0.8) if False else put('Sofa_01', 1.95, 3.6, 270, want=0.85); solid(1.45, 2.7, 2.44, 4.5, 0.8, 0); spots_(1.95, 3.6, 270, (-0.4, 0.4), (0,)); put('potted_plant_02', 2.0, 5.5, 0, want=1.1, solid=0.25); slab(0.9, 4.95, 0, 1.6, 5.5, 1.0, 'dark', 'd') if False else None
    stock(-2.0, 0.6, 5.78, 0, 1.1, 2.3, 3); slab(-0.2, 5.0, 0, 1.2, 5.45, 0.98, 'dark', 'd'); solid(-0.2, 5.0, 1.2, 5.45, 1, 0); till(0.9, 5.22, 0.98, 0); spot('till', 0.9, 4.65, 180); tube(0.2, 2, 0.2, 3.2, H, 60); tube(0.2, 4, 0.2, 5, H, 50); picture_(1, 2.42, 2.2, 1.5, 270, 0.6); picture_(3, 2.42, 3.6, 1.6, 270, 0.7); return dict(w=W / 2, d=D, h=H, eye=(0.3, 3, 1.6), px=42, size=1024, light=0.6, music='')

def cafe():
    W, D, H = 7.0, 8.5, 3.0; common_surfaces(('herringbone_parquet', 2.0, (0.8, 0.68, 0.58), 0.35), (0.75, 0.8, 0.72)); surf('brick', 'brick_wall_12', 1.9, (1.1, 1.0, 0.95)); surf('wood', 'wood_table_001', 1.4, (0.75, 0.55, 0.42), shine=0.3); surf('panel', 'wooden_panels', 1.4, (0.7, 0.55, 0.45)); shopshell(W, D, H, [[2.7, 4.3, 0, 2.5, 'o'], [0.3, 2.45, 0.5, 2.5, 'g'], [4.55, 6.7, 0.5, 2.5, 'g']], back='brick', stone='xwood', dado='panel')
    slab(-2.6, 6.2, 0, 2.2, 6.8, 1.02, 'panel', 'd'); slab(-2.7, 6.1, 1.02, 2.3, 6.9, 1.07, 'wood'); solid(-2.7, 6.1, 2.3, 6.9, 1.1, 0); till(1.5, 6.5, 1.07, 180); put('vintage_electric_kettle', 0.6, 6.5, 200, z=1.07, want=0.28); n0 = set(bpy.data.objects)
    pbox(-1.9, 6.3, 1.07, -1.0, 6.75, 1.5, (0.62, 0.64, 0.66)); pbox(-1.95, 6.25, 1.5, -0.95, 6.8, 1.56, BLACK); [pcyl(q, 6.25, 1.2, 1.32, 0.035, BLACK, 12) for q in (-1.65, -1.25)]; [pcyl(-1.8 + k * 0.1, 6.5, 1.56, 1.64, 0.035, (0.92, 0.9, 0.85), 10, 0.042) for k in range(8)]
    glass(-0.7, 6.18, 1.07, 0.3, 6.18, 1.5); pbox(-0.7, 6.18, 1.5, 0.3, 6.7, 1.53, WOOD); [pcyl(-0.55 + k * 0.23, 6.42, 1.07, 1.16, 0.08, c, 14, 0.05) for k, c in enumerate(((0.75, 0.45, 0.18), (0.35, 0.18, 0.08), (0.85, 0.7, 0.4), (0.6, 0.15, 0.15)))]
    [slab(-3.0, 8.2, z - 0.04, 2.6, 8.5, z, 'wood', 'b') for z in (1.3, 1.75)]; [(R.random() < 0.75 and pcyl(-2.9 + k * 0.16, 8.34, z, z + 0.16 + R.random() * 0.1, 0.05, R.choice(((0.85, 0.82, 0.75), (0.3, 0.16, 0.08), (0.6, 0.3, 0.12), (0.2, 0.35, 0.3))), 10)) for z in (1.3, 1.75) for k in range(34)]; slab(-3.0, 7.95, 0, 2.6, 8.5, 0.9, 'panel', 'db'); solid(-3.0, 7.9, 2.6, 8.5, 1, 0); sign('FILTER KAAPI 40   DOSA 90   VADA 60   BUN 50', -0.2, 8.46, 2.4, 4.6, 0.42, style=5)
    folk('women', 'idle', -0.2, 7.4, 0, staff=1); folk('men', 'idle', 1.6, 7.35, 10, staff=1); spot('eat', -0.4, 5.75, 180); spot('drink', 0.6, 5.75, 180) if False else None; spot('till', 1.5, 5.75, 180)
    for x, y, n in ((-2.3, 1.7, 2), (2.3, 1.7, 2), (-2.3, 4.0, 3), (2.2, 4.0, 3)): model('round_wooden_table_01', x, y, 0, 0, want=0.74); round_(x, y, 0.5, 0.76); chairs(x, y, 0.82, n, turn=90 if n == 2 else 30, sit=0.45); [pcyl(x + math.cos(q) * 0.22, y + math.sin(q) * 0.22, 0.74, 0.82, 0.03, (0.92, 0.9, 0.85), 10, 0.04) for q in (0.6, 3.4)]; put('hanging_industrial_lamp', x, y, 0, z=1.9, want=1.1); lamp(x, y, 1.95, 60, 0.3, (1, 0.72, 0.44))
    [lamp(x, 7.3, 2.9, 80, 0.6, (1, 0.8, 0.55)) for x in (-1.5, 1.5)]; put('potted_plant_01', -3.1, 5.4, 0, want=1.4, solid=0.25); put('calathea_orbifolia_01', 3.1, 5.4, 0, want=0.9, solid=0.25); [picture_(1 + k, 3.41, 2.3 + k * 1.1, 1.6, 270, 0.55) for k in range(3)]; lamp(0, 3, 2.9, 110, 1.4, (1, 0.85, 0.65)); return dict(w=W / 2, d=D, h=H, eye=(0, 3, 1.6), px=34, size=1024, light=0.55, music='mall')

def boutique():
    W, D, H = 7.0, 8.5, 6.15; common_surfaces(('marble_01', 1.6, (1, 0.97, 0.94), 0.75), (0.95, 0.9, 0.84)); surf('floor2', 'herringbone_parquet', 2.0, (0.9, 0.78, 0.68), shine=0.3, lift=1.15); surf('tread', 'marble_01', 1.6, (1, 0.97, 0.94), lift=1.3, grey=0.4); surf('wood', 'wooden_panels', 1.8, (0.85, 0.72, 0.6), shine=0.1); surf('velvet', 'plastered_wall_02', 3, (0.42, 0.1, 0.14), lift=1.7, grey=0.5); Y = 4.4
    shopshell(W, D, H, [[2.6, 4.4, 0, 2.55, 'o'], [0.25, 2.35, 0.25, 2.55, 'g'], [4.65, 6.75, 0.25, 2.55, 'g']], back='wood'); ST = stairs(-3.44, -2.46, 2.4, 6.7, -1, glassy=True); upper(W, Y, D, ST); rail2(-2.46, 3.44, Y + 0.03, True); wallrun(3.43, 0.2, 3.43, D - 0.01, UP, H, 'velvet')
    for x, c in ((-2.9, (0.55, 0.06, 0.05)), (-2.1, (0.75, 0.6, 0.15)), (-1.45, (0.08, 0.2, 0.36)), (1.45, (0.85, 0.8, 0.72)), (2.1, (0.08, 0.32, 0.26)), (2.9, (0.6, 0.14, 0.34))): dress(x, 0.85, 0.12, c); pbox(x - 0.3, 0.55, 0, x + 0.3, 1.15, 0.12, (0.9, 0.88, 0.84)); round_(x, 0.85, 0.28, 1.6)
    def rack(x0, x1, y, z): rail(x0, x1, z + 1.5, y); [pcyl(q, y, z, z + 1.5, 0.018, STEEL, 8) for q in (x0, x1)]; solid(x0, y - 0.2, x1, y + 0.2, 1.4, 1 if z else 0)
    rack(0.9, 2.9, 2.6, 0); rack(0.9, 2.9, 4.0, 0); rack(-1.7, 0.1, 5.2, 0); stock(1.2, 3.3, 8.27, 0, 0.5, 2.6, 4) if False else None; slab(0.6, 6.4, 0, 2.6, 7.0, 1.0, 'wood', 'd'); slab(0.55, 6.35, 1.0, 2.65, 7.05, 1.04, 'white'); solid(0.55, 6.35, 2.65, 7.05, 1.1, 0); till(2.0, 6.7, 1.04, 180); folk('women', 'idle', 1.4, 7.6, 0, staff=1); spot('till', 2.0, 5.95, 180); spot('outfit', -0.7, 6.4, 180); put('ornate_mirror_01', -0.7, 8.35, 0, want=1.9); solid(-1.2, 8.1, -0.2, 8.5, 1.5, 0); [lit(x, y, UP - 0.21, 34, disc=0.09) for x in (-1.2, 1.6) for y in (5.4, 7.4)]; put('Chandelier_03', 0, 2.4, 0, z=4.2, want=1.5); lamp(0, 2.4, 4.1, 190, 0.5, (1, 0.9, 0.76)); [lamp(s * 2.2, 1.0, 2.9, 40, 0.5, (1, 0.9, 0.78)) for s in (-1, 1)]
    z = UP  # upstairs: folded silk along the wall, sofas for the family
    n0 = set(bpy.data.objects); [(pbox(-2.3, 8.05, z + 0.4 + k * 0.42, 3.3, 8.48, z + 0.43 + k * 0.42, WOOD), [pbox(-2.25 + q * 0.37, 8.08, z + 0.43 + k * 0.42 + e * 0.07, -1.92 + q * 0.37, 8.42, z + 0.495 + k * 0.42 + e * 0.07, R.choice(((0.6, 0.06, 0.08), (0.85, 0.6, 0.1), (0.08, 0.3, 0.2), (0.35, 0.08, 0.35), (0.08, 0.18, 0.45), (0.85, 0.35, 0.1), (0.8, 0.2, 0.4), (0.1, 0.42, 0.45)))) for q in range(15) for e in range(R.choice((3, 4, 5)))]) for k in range(5)]; solid(-2.35, 8.0, 3.35, 8.5, 2.4, 1)
    pbox(-1.2, 6.9, z, 2.2, 7.4, z + 0.85, WOOD); pbox(-1.25, 6.85, z + 0.85, 2.25, 7.45, z + 0.89, (0.9, 0.88, 0.84)); solid(-1.25, 6.85, 2.25, 7.45, 1, 1); [pbox(-1.0 + k * 0.7, 6.95, z + 0.89, -0.5 + k * 0.7, 7.35, z + 0.93, c) for k, c in enumerate(((0.75, 0.1, 0.12), (0.9, 0.65, 0.12), (0.1, 0.4, 0.3), (0.45, 0.1, 0.42)))]; folk('women', 'idle', 0.4, 7.72, 0, lv=1, staff=1)
    put('Sofa_01', 2.85, 5.5, 270, z=z, want=0.85); solid(2.4, 4.6, 3.44, 6.4, 0.8, 1); spots_(2.85, 5.5, 270, (-0.4, 0.4), (0,), lv=1); put('modern_arm_chair_01', 0.0, 5.0, 170, z=z, want=0.8, solid=0.35); put('coffee_table_round_01', 1.6, 5.6, 0, z=z, want=0.4, solid=0.4, h=0.4); [dress(-1.9, 5.2 + k * 0.8, z, c) or round_(-1.9, 5.2 + k * 0.8, 0.25, 1.5, 1) for k, c in enumerate(((0.7, 0.45, 0.1), (0.4, 0.05, 0.2)))]; [lit(x, 6.2, 6.13, 60) for x in (-0.8, 2.0)]; tube(0, 7.7, 1.4, 7.7, 6.13, 60); spot('outfit', 0.9, 6.35, 180, lv=1); return dict(w=W / 2, d=D, h=H, eye=(0, 2.4, 1.6), px=30, size=1024, light=0.6, music='mall', up=UP, stairs=ST, over=Y)

def office():
    W, D, H = 8.0, 9.5, 3.0; common_surfaces(('concrete_floor_worn_02', 3, (0.95, 0.97, 1.0), 0.35), (0.94, 0.95, 0.95)); surf('blue', 'plastered_wall_02', 3, (0.2, 0.42, 0.62), lift=1.7, grey=0.5); surf('wood', 'wooden_panels', 1.8, (0.9, 0.78, 0.66), shine=0.1); shopshell(W, D, H, [[0.7, 2.1, 0, 2.5, 'o'], [2.4, 7.7, 0.3, 2.5, 'g']], back='blue')
    slab(-3.4, 2.2, 0, -1.6, 2.7, 1.05, 'wood', 'd'); solid(-3.4, 2.2, -1.6, 2.7, 1.1, 0); folk('women', 'idle', -2.5, 3.2, 0, staff=1); put('Sofa_01', 2.6, 0.85, 180, want=0.82); solid(1.7, 0.3, 3.5, 1.3, 0.8, 0); spots_(2.6, 0.85, 180, (-0.4, 0.4)); put('pachira_aquatica_01', 3.55, 1.8, 0, want=1.7, solid=0.25); sign('ADDA LABS', 1.3, 9.42, 2.1, 3.2, 0.6, style=1)
    for r, y in enumerate((4.0, 6.0)):  # benches of desks with screens
        for k, x in enumerate((-2.9, -1.4, 0.1)):
            pbox(x - 0.7, y - 0.35, 0.71, x + 0.7, y + 0.35, 0.74, (0.8, 0.68, 0.52)); [pbox(x + s * 0.66 - 0.02, y - 0.3, 0, x + s * 0.66 + 0.02, y + 0.3, 0.71, (0.85, 0.86, 0.87)) for s in (-1, 1)]; pbox(x - 0.32, y - 0.2, 0.9, x + 0.32, y - 0.17, 1.28, BLACK); mesh('scr', [(x + 0.3, y - 0.168, 0.92), (x - 0.3, y - 0.168, 0.92), (x - 0.3, y - 0.168, 1.26), (x + 0.3, y - 0.168, 1.26)], [(0, 1, 2, 3)], mat('p(0.3, 0.5, 0.65)1', col=(0.3, 0.5, 0.65), emit=1.0)); pbox(x - 0.03, y - 0.19, 0.74, x + 0.03, y - 0.16, 0.92, BLACK); pbox(x - 0.22, y + 0.02, 0.74, x + 0.22, y + 0.16, 0.755, (0.12, 0.12, 0.13)); solid(x - 0.7, y - 0.35, x + 0.7, y + 0.35, 0.8, 0)
            c = (0.1, 0.11, 0.12); Yc = y + 0.72; pbox(x - 0.23, Yc - 0.22, 0.43, x + 0.23, Yc + 0.22, 0.5, c); pbox(x - 0.21, Yc + 0.2, 0.52, x + 0.21, Yc + 0.26, 1.0, c); pcyl(x, Yc, 0.08, 0.43, 0.03, STEEL, 8); [pbox(x - 0.25 if a else x - 0.025, Yc - 0.025 if a else Yc - 0.25, 0.05, x + 0.25 if a else x + 0.025, Yc + 0.025 if a else Yc + 0.25, 0.08, c) for a in (0, 1)]
            folk(R.choice(('men', 'women')), 'sit2', x, Yc, 0) if (r + k) % 2 == 0 else spot('sit', x, Yc, 0)
    glass(1.5, 5.4, 0, 1.5, 9.4, 2.6); glass(1.5, 5.4, 0, 2.5, 5.4, 2.6); pbox(1.47, 5.37, 2.6, 3.94, 5.43, 2.66, BLACK); pbox(1.47, 5.4, 2.6, 1.53, 9.4, 2.66, BLACK); [pbox(1.47, y - 0.02, 0, 1.53, y + 0.02, 2.6, BLACK) for y in (5.4, 6.7, 8.0, 9.4)]; pbox(2.47, 5.38, 0, 2.53, 5.42, 2.6, BLACK); fence(1.5, 5.4, 1.5, 9.45, 3, 0); fence(1.5, 5.4, 2.5, 5.4, 3, 0)  # the meeting room
    pbox(2.0, 6.9, 0.71, 3.3, 8.5, 0.75, WOOD); pbox(2.5, 7.4, 0, 2.8, 8.0, 0.71, DARK); solid(2.0, 6.9, 3.3, 8.5, 0.8, 0); [put('modern_arm_chair_01', x, y, f, want=0.8) for x, y, f in ((1.85 + 0.8, 6.45, 180), (2.65, 8.95, 0))]; spot('sit', 2.65, 6.45, 180); put('classic_laptop', 2.65, 7.4, 0, z=0.75, want=0.24); pbox(3.9, 7.0, 1.0, 3.93, 8.4, 1.95, (0.95, 0.95, 0.95), 0.6)
    put('steel_frame_shelves_01', -2.9, 9.1, 0, want=1.8, solid=0.5, h=1.5); put('potted_plant_02', -1.3, 8.95, 0, want=0.9, solid=0.25); pcyl(-0.4, 9.1, 0.9, 1.25, 0.14, (0.35, 0.6, 0.85), 16); pbox(-0.57, 8.93, 0, -0.23, 9.27, 0.9, (0.9, 0.9, 0.9)); round_(-0.4, 9.1, 0.25, 1.2); spot('eat', -0.4, 8.4, 180); [tube(x, y, x + 1.4, y, H, 70) for x in (-2.6, 0.2) for y in (1.4, 4.4, 7.4)]; tube(2.4, 7.2, 2.4, 8.4, H, 60); return dict(w=W / 2, d=D, h=H, eye=(-0.4, 4.4, 1.6), px=30, size=1024, light=0.6, music='')

def gadgets():
    W, D, H = 5.0, 6.0, 3.0; common_surfaces(('large_floor_tiles_02', 2.4, (0.95, 0.97, 1.0), 0.7), (0.9, 0.92, 0.95)); surf('dark', 'concrete_wall_008', 3, (0.3, 0.32, 0.38)); surf('white2', 'plastered_wall_02', 4, (0.96, 0.96, 0.96), lift=1.5, grey=1, shine=0.3); shopshell(W, D, H, [[0.6, 2.0, 0, 2.5, 'o'], [2.3, 4.7, 0.25, 2.5, 'g']], back='dark')
    [tv(x, 5.7, 0, z=z, w=1.2, stand=False) for x in (-1.6, -0.1, 1.4) for z in (1.0, 1.95)]; slab(-2.3, 5.35, 0, 2.2, 5.98, 0.8, 'dark', 'db'); solid(-2.3, 5.3, 2.2, 6, 1, 0); [put('boombox', x, 5.6, 0, z=0.8, want=0.2) for x in (-2.0, 2.0)]
    for x, y in ((0.6, 1.9), (0.6, 3.6)):
        slab(x - 0.8, y - 0.4, 0.82, x + 0.8, y + 0.4, 0.88, 'white2'); [slab(x + a * 0.7 - 0.05, y - 0.35, 0, x + a * 0.7 + 0.05, y + 0.35, 0.82, 'white2', 'ud') for a in (-1, 1)]; solid(x - 0.8, y - 0.4, x + 0.8, y + 0.4, 0.9, 0)
        for k in range(3): (put('classic_laptop', x - 0.5 + k * 0.5, y, 10 - k * 10, z=0.88, want=0.22) if y < 3 else put(('Camera_01', 'gaming_console', 'Camera_01')[k], x - 0.5 + k * 0.5, y, 15 * k, z=0.88, want=0.13))
    for k in range(8): [(pbox(2.38, 1.3 + k * 0.42, z, 2.44, 1.38 + k * 0.42, z + 0.16, c), pbox(2.37, 1.31 + k * 0.42, z + 0.01, 2.38, 1.37 + k * 0.42, z + 0.15, (0.4, 0.6, 0.85), 1.2)) for z, c in ((1.1, BLACK), (1.5, (0.7, 0.7, 0.72)))]
    pbox(2.35, 1.0, 0.95, 2.44, 4.8, 1.0, (0.9, 0.9, 0.9)); stock(1.0, 4.6, -2.26, 90, 0.4, 2.3, 4); slab(-1.4, 4.2, 0, -0.4, 4.7, 0.98, 'dark', 'd') if False else None; till(1.75, 5.55, 0.8, 0); spot('till', 1.75, 4.9, 180); spot('music', 0.6, 4.4, 0); folk('men', 'idle', -0.9, 4.7, 20, staff=1); folk('women', 'idle', 0.4, 2.75, 180); [tube(x - 0.6, y, x + 0.6, y, H, 75) for x, y in ((0, 1.5), (0, 3.0), (0, 4.5))]; return dict(w=W / 2, d=D, h=H, eye=(0, 3, 1.6), px=42, size=1024, light=0.6, music='mall')

def bank():
    W, D, H = 14.0, 14.0, 5.6; common_surfaces(('marble_01', 1.8, (0.95, 0.94, 0.92), 0.85), (0.93, 0.91, 0.85)); surf('stone', 'granite_tile_03', 2.2, (1.25, 1.2, 1.12), shine=0.25); surf('wood', 'dark_paneled_wood', 1.5, (1.25, 1.0, 0.82), shine=0.1); surf('top', 'granite_tile_03', 2.2, (0.3, 0.32, 0.36), shine=0.6); surf('steel', 'concrete_wall_008', 3, (0.62, 0.66, 0.72)); surf('carpet', 'plastered_wall_02', 2, (0.1, 0.17, 0.32), lift=1.4, grey=1); surf('xstone', 'granite_tile_03', 2.4, (1.45, 1.38, 1.28), ext=True); surf('xframe', 'concrete_wall_008', 3, (0.16, 0.17, 0.18), ext=True); surf('xblue', 'plastered_wall_02', 3, (0.05, 0.16, 0.36), ext=True, grey=1)
    holes = [[5.8, 8.2, 0, 2.9, 'o'], [1.0, 2.6, 0.5, 4.4, 'g'], [3.3, 4.9, 0.5, 4.4, 'g'], [9.1, 10.7, 0.5, 4.4, 'g'], [11.4, 13.0, 0.5, 4.4, 'g']]; front(W, holes, top=6.36); shell(W, D, H, 'wall', [h[:4] for h in holes], dado='wood')
    for x in (-6.6, -1.75, 1.75, 6.6): slab(x - 0.3, -0.45, -0.17, x + 0.3, 0, 5.2, 'xstone', 'udb'); slab(x - 0.4, -0.55, -0.17, x + 0.4, 0, 0.25, 'xstone', 'db'); solid(x - 0.35, -0.5, x + 0.35, 0, 6)
    slab(-7, -0.6, 5.2, 7, 0, 6.2, 'xblue', 'b'); slab(-7, -0.7, 6.2, 7, 0, 6.36, 'xstone', 'b'); sign('NAMMA OORU BANK', 0, -0.62, 5.72, 9.0, 0.78, style=5); slab(-1.75, -1.1, 3.05, 1.75, 0, 3.2, 'xframe', 'b'); [slab(-1.9, -0.9 - k * 0.0, -0.17, 1.9, 0, -0.01, 'xstone', 'd') for k in (0,)]; pbox(-2.7, -0.3, 0.9, -2.0, -0.02, 2.2, (0.05, 0.16, 0.36)) if False else None
    # Hall: columns, queue ropes, chairs, forms desk
    for x in (-4.6, 0.2):
        for y in (3.6, ): pcyl(x, y, 0.3, H - 0.3, 0.24, (0.85, 0.83, 0.78), 28); slab(x - 0.33, y - 0.33, 0, x + 0.33, y + 0.33, 0.3, 'stone', 'd'); slab(x - 0.33, y - 0.33, H - 0.3, x + 0.33, y + 0.33, H, 'stone', 'u'); solid(x - 0.33, y - 0.33, x + 0.33, y + 0.33, 5)
    for x in (-5.0, -3.0, -1.0): [(pcyl(x, y, 0, 0.95, 0.035, BRASS, 12), pcyl(x, y, 0, 0.03, 0.16, BRASS, 18), round_(x, y, 0.1, 0.9)) for y in (5.6, 6.9)]; pbox(x - 0.025, 5.6, 0.82, x + 0.025, 6.9, 0.88, (0.45, 0.05, 0.08)); fence(x, 5.6, x, 6.9, 0.9, 0)
    for k in range(5): x, y = -6.5, 1.0 + k * 0.62; put('plastic_monobloc_chair_01', x, y, 90, want=0.82) if False else (pbox(-6.75, y - 0.26, 0.42, -6.25, y + 0.26, 0.46, STEEL), pbox(-6.85, y - 0.26, 0.5, -6.78, y + 0.26, 0.92, STEEL)); folk(R.choice(('men', 'women')), 'sit2', -6.48, y, 90) if k in (1, 3) else spot('sit', -6.48, y, 90)
    pbox(-6.6, 0.8, 0.3, -6.4, 3.7, 0.42, (0.3, 0.3, 0.31)); solid(-6.94, 0.7, -6.3, 3.8, 0.6, 0); flat(-1.4, 0.3, 1.4, 2.4, (0.1, 0.17, 0.32), (0.75, 0.6, 0.25)); pbox(-3.0, 1.5, 0.98, -1.9, 2.1, 1.02, WOOD); pbox(-2.5, 1.7, 0, -2.4, 1.9, 0.98, DARK); solid(-3.0, 1.5, -1.9, 2.1, 1.05, 0); folk('men', 'idle', -2.45, 2.55, 0); [put('potted_plant_01', x, y, 0, want=1.5, solid=0.3) for x, y in ((-6.4, 4.8), (3.2, 0.8))]
    # Counter with glass, five windows; staff behind
    slab(-6.94, 8.0, 0, 2.2, 8.7, 1.05, 'wood', 'dl'); slab(-6.94, 7.85, 1.05, 2.3, 8.8, 1.1, 'top', 'l'); solid(-6.94, 7.85, 2.3, 8.8, 1.2, 0)
    for k in range(5):
        x0 = -6.9 + k * 1.84; glass(x0 + 0.05, 8.3, 1.35, x0 + 1.79, 8.3, 2.4); pbox(x0 - 0.03, 8.27, 1.1, x0 + 0.03, 8.33, 2.45, BRASS); sign(str(k + 1), x0 + 0.92, 8.24, 2.62, 0.4, 0.3, style=6); pbox(x0 + 0.6, 8.45, 1.1, x0 + 0.95, 8.75, 1.4, (0.12, 0.12, 0.13)); 
        if k < 4: folk('women' if k % 2 else 'men', 'idle', x0 + 0.92, 9.25, 0, staff=1, teller=1)
        if k in (1, 2): folk('men' if k == 1 else 'women', 'idle', x0 + 0.92, 7.35, 180)
    pbox(-6.94, 8.27, 2.4, 2.3, 8.33, 2.5, BRASS); pbox(2.24, 8.27, 1.1, 2.3, 8.33, 2.45, BRASS); sign('CASH  ·  DEPOSITS  ·  LOANS', -2.3, 8.2, 3.05, 6.0, 0.42, style=1); spot('rob', 1.38, 7.4, 180)
    [(pbox(x - 0.7, 11.2, 0.71, x + 0.7, 11.9, 0.75, WOOD), pbox(x - 0.66, 11.25, 0, x + 0.66, 11.85, 0.71, (0.3, 0.2, 0.13)), pbox(x - 0.25, 11.6, 0.75, x + 0.25, 11.64, 1.15, BLACK), solid(x - 0.7, 11.2, x + 0.7, 11.9, 0.8, 0)) for x in (-5.4, -2.9, -0.4)]; [put('drawer_cabinet', x, 13.6, 0, want=1.2, solid=0.35, h=1.1) for x in (-6.2, -5.2, -4.2, -1.2)]; put('wall_clock', -2.6, 13.95, 0, z=3.4, want=0.7)
    # Manager's cabin, front right, behind glass
    for a, b in (((3.9, 2.0), (3.9, 6.4)), ((3.9, 6.4), (5.6, 6.4))): glass(*a, 0.9, *b, 2.7); (pbox(min(a[0], b[0]) - 0.05, min(a[1], b[1]) - 0.05, 0, max(a[0], b[0]) + 0.05, max(a[1], b[1]) + 0.05, 0.9, (0.35, 0.22, 0.14)), pbox(min(a[0], b[0]) - 0.05, min(a[1], b[1]) - 0.05, 2.7, max(a[0], b[0]) + 0.05, max(a[1], b[1]) + 0.05, 2.8, (0.35, 0.22, 0.14))); fence(*a, *b, 3, 0)
    pbox(3.85, 1.95, 0, 6.94, 2.05, 2.8, (0.35, 0.22, 0.14)); solid(3.85, 1.95, 7, 2.05, 3, 0); sign('MANAGER', 4.75, 6.47, 2.75, 1.1, 0.2, 180, style=5); put('metal_office_desk', 5.4, 4.0, 90, want=0.76); solid(5.0, 3.2, 5.8, 4.8, 0.8, 0); put('classic_laptop', 5.4, 4.0, 90, z=0.76, want=0.24); put('ArmChair_01', 6.35, 4.0, 270, want=1.1); folk('men', 'sit2', 6.35, 4.0, 270, staff=1, manager=1); [put('modern_arm_chair_01', 4.55, y, 90, want=0.8) for y in (3.4, 4.6)]; put('wooden_bookshelf_worn', 6.6, 2.5, 0, want=1.8) if False else None; put('potted_plant_02', 6.5, 5.9, 0, want=1.0, solid=0.25); picture_(1, 6.93, 4.0, 1.7, 270, 0.8); spot('key', 5.4, 5.15, 0)
    # The strong room, back right: thick walls and a round door
    V0, V1 = 10.4, 10.8
    wallrun(6.94, V0, 2.9, V0, 0, H, 'steel', [[6.94 - 5.85, 6.94 - 4.15, 0, 2.3]]); wallrun(2.9, V1, 6.94, V1, 0, 3.0, 'steel', [[4.15 - 2.9, 5.85 - 2.9, 0, 2.3]]); wallrun(2.9, D, 2.9, V0, 0, H, 'steel'); wallrun(3.2, V1, 3.2, D, 0, 3.0, 'steel') if False else quad([(3.1, V1, 0), (3.1, D, 0), (3.1, D, 3.0), (3.1, V1, 3.0)], 'steel'); wallrun(6.9, V1, 6.9, D, 0, 3.0, 'steel'); wallrun(6.94, D - 0.03, 3.1, D - 0.03, 0, 3.0, 'steel'); quad([(3.1, D, 3.0), (6.94, D, 3.0), (6.94, V1, 3.0), (3.1, V1, 3.0)], 'steel')
    for x in (4.15, 5.85): q = [(x, V0, 0), (x, V1, 0), (x, V1, 2.3), (x, V0, 2.3)]; quad(q if x > 5 else q[::-1], 'steel')
    quad([(4.15, V1, 2.3), (5.85, V1, 2.3), (5.85, V0, 2.3), (4.15, V0, 2.3)], 'steel'); solid(2.9, V0, 4.15, V1, 5, 0); solid(5.85, V0, 7, V1, 5, 0); solid(2.9, V0, 3.1, D, 5, 0); [pbox(x0, V0 - 0.05, z0, x1, V0, z1, (0.75, 0.6, 0.15)) for x0, z0, x1, z1 in ((4.0, 0, 4.15, 2.3), (5.85, 0, 6.0, 2.3), (4.0, 2.3, 6.0, 2.45))]; sign('STRONG ROOM', 5.0, V0 - 0.06, 2.8, 2.4, 0.36, style=5); spot('vault', 5.0, V0 - 0.75, 180)
    for k in range(6): [(pbox(3.12, V1 + 0.1 + k * 0.5, z, 3.2, V1 + 0.56 + k * 0.5, z + 0.36, (0.6, 0.55, 0.42)), pcyl(V1 + 0.33 + k * 0.5, z + 0.18, 3.2, 3.215, 0.03, BRASS, 10, axis='x')) for z in (0.3, 0.7, 1.1, 1.5, 1.9, 2.3)]
    [(pbox(x - 0.4, y - 0.3, 0.5, x + 0.4, y + 0.3, 0.54, STEEL), [pbox(x + a * 0.36 - 0.02, y + b * 0.26 - 0.02, 0, x + a * 0.36 + 0.02, y + b * 0.26 + 0.02, 0.5, STEEL) for a in (-1, 1) for b in (-1, 1)], solid(x - 0.4, y - 0.3, x + 0.4, y + 0.3, 0.7, 0)) for x, y in ((4.2, 12.1), (4.2, 13.4), (5.5, 13.4), (6.45, 12.1), (6.45, 13.4))]
    [spot('cash', x, y, f, tx=tx, ty=0.54, tz=-ty) for x, y, f, tx, ty in ((4.95, 12.1, 270, 4.2, 12.1), (4.2, 12.75, 180, 4.2, 13.4), (5.5, 12.7, 180, 5.5, 13.4), (5.7, 12.1, 90, 6.45, 12.1), (6.45, 12.75, 180, 6.45, 13.4))]
    lamp(5.0, 12.4, 2.9, 90, 1.2, (0.9, 0.95, 1)); pbox(4.4, 12.3, 2.96, 5.6, 12.5, 2.99, (0.95, 0.97, 1), 6)
    [(slab(x - 1.1, y - 0.6, H - 0.12, x + 1.1, y + 0.6, H, 'white', 'u'), pbox(x - 1.0, y - 0.5, H - 0.14, x + 1.0, y + 0.5, H - 0.12, (1, 0.96, 0.88), 3.5), lamp(x, y, H - 0.2, 130, 1.6, (1, 0.94, 0.84))) for x in (-4.4, 0.0, 4.6) for y in (2.6, 6.4, 10.0)]; lamp(5.4, 4.2, 2.6, 40, 0.8, (1, 0.9, 0.78)); [put('security_camera_01', x, y, f, z=4.2, want=0.25) for x, y, f in ((-6.85, 0.5, 60), (6.85, 7.2, 270), (2.95, 10.3, 0))]
    folk('men', 'idle', 1.6, 1.6, 300, guard=1); folk('men', 'idle', 3.4, 9.6, 0, guard=2); solid(2.3, 8.0, 2.4, 8.7, 1.2, 0)
    return dict(w=W / 2, d=D, h=H, eye=(-1, 5, 1.8), px=22, size=1024, light=0.55, music='mall', vault=[5.0, V0, 0.85, 2.3])
ROOMS = dict(home1=home1, home2=home2, duplex1=duplex1, duplex2=duplex2, kirana=kirana, salon=salon, cafe=cafe, boutique=boutique, office=office, gadgets=gadgets, bank=bank)
