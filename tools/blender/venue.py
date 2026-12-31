"""Builds a place the player can walk into, works out its light with Cycles, and writes a
small file for the game.   python venue.py <pub|mall|shack|stall> <output folder> [samples]
Local metres: x to the right and y inwards as seen from the front; the game turns y into -z.
Three kinds of surface: 'arch' (tiled scans with a light map), 'props' (scanned objects on one
picture, light stored per corner) and 'ext' (outside, lit by the game's own sun)."""
import time, sys, json, struct, gzip; import numpy as np; import common; from common import *; import denoise
NAME, OUT = sys.argv[1], sys.argv[2]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 96
reset(); common.FINE = False; common.WELD = NAME == 'mall'
SURF, ARCH, SOLID, SPOTS, FOLK, SIGNS, GLASS = {}, [], [], [], [], [], []

def surf(name, tex, scale, col=(1, 1, 1), shine=0.0, ext=False, lift=1.0, grey=0.0):
    SURF[name] = dict(tex=tex, scale=scale, col=col, shine=shine, ext=ext, lift=lift, grey=grey); return mat(name, tex, scale, col=col, rough=0.6, lift=lift, grey=grey, bump=0.5)
def quad(pts, name): ARCH.append((pts, name)); mesh('arch', pts, [(0, 1, 2, 3)], CACHE[name])
def slab(x0, y0, z0, x1, y1, z1, name, skip='', solid=0):
    f = dict(d=[(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], u=[(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], f=[(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], b=[(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], l=[(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], r=[(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)])
    for k, q in f.items():
        if k not in skip: quad(q, name)
    if solid: block(x0, y0, x1, y1, solid)
def block(x0, y0, x1, y1, h=2.0): SOLID.append(['p', [[x0, -y0], [x1, -y0], [x1, -y1], [x0, -y1]], h])
def post(x, y, r, h=1.0): SOLID.append(['c', x, -y, r, h])
def spot(kind, x, y, face, **k): SPOTS.append(dict(kind=kind, x=x, z=-y, yaw=math.radians(face), **k))  # face: 0 looks out of the front, 90 to the right
def folk(who, clip, x, y, face, **k): FOLK.append(dict(who=who, clip=clip, x=x, z=-y, yaw=math.radians(face), **k))
def sign(text, x, y, z, w, h, face=0, style=0): SIGNS.append(dict(text=text, x=x, y=z, z=-y, w=w, h=h, yaw=math.radians(face), style=style))
def glass(x0, y0, z0, x1, y1, z1): GLASS.append([(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)])
def pbox(x0, y0, z0, x1, y1, z1, col, emit=None): return box(x0, y0, z0, x1, y1, z1, mat(f'p{col}{emit}', col=col, rough=0.5, emit=emit))
def pcyl(x, y, z0, z1, r, col, seg=16, r2=None, emit=None, axis='z'): return cyl(x, y, z0, z1, r, mat(f'p{col}{emit}', col=col, rough=0.5, emit=emit), seg, r2, axis)
def wallrun(x0, y0, x1, y1, z0, z1, name, holes=(), thick=0.0):
    """A wall face from (x0,y0) to (x1,y1), seen from its left-hand side; holes [from, to, bottom, top] along it"""
    L = math.hypot(x1 - x0, y1 - y0); us = sorted({0, L, *[h[0] for h in holes], *[h[1] for h in holes]}); zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]}); at = lambda u, z: (x0 + (x1 - x0) * u / L, y0 + (y1 - y0) * u / L, z)
    for a, b in zip(us, us[1:]):
        for c, d in zip(zs, zs[1:]):
            if not any(h[0] < (a + b) / 2 < h[1] and h[2] < (c + d) / 2 < h[3] for h in holes): quad([at(b, c), at(a, c), at(a, d), at(b, d)], name)
LITE = dict(ceramic_vase_01=500, brass_vase_01=600, boombox=1200, wine_bottles_01=620, hanging_industrial_lamp=900, bar_chair_round_01=1500, dining_chair_02=1300, round_wooden_table_01=900, round_wooden_table_02=1400, potted_plant_02=5000, potted_plant_01=6000, potted_plant_04=1200, wine_barrel_01=900, sofa_03=3200, dartboard=1200, CashRegister_01=1800, ceiling_fan=1600, CoffeeCart_01=5000, modular_street_seating=2200, wooden_picnic_table=1400, cardboard_box_01=400, outdoor_table_chair_set_01=1800, lifebuoy=1200, shrub_02=3000, football=700, steel_frame_shelves_03=900, ArmChair_01=2200, pachira_aquatica_01=9000, mid_century_lounge_chair=2400, vintage_suitcase=900, planter_box_02=900, metal_trash_can=1500)
_model = common.model
SMALL = dict(boombox=420, ceramic_vase_01=140, brass_vase_01=170, potted_plant_01=1500, pachira_aquatica_01=3000, potted_plant_02=2600, potted_plant_04=200, television_02=500, CashRegister_01=700, CoffeeCart_01=2600, football=260, dining_chair_02=800)
if NAME == 'mall': LITE.update(SMALL)
def model(name, x, y, z=0, turn=0, **k): k['tris'] = LITE.get(name, k.get('tris')); return _model(name, x, y, z, turn, **k)
common.model = lambda name, x, y, z, turn=0, size=1.0, part=None, tris=None, tint=None, want=None: _model(name, x, y, z, turn, size, part, SMALL.get(name, 400), tint, want)  # the same things as stock on a shelf
def chairs(x, y, r, n, name='dining_chair_02', turn=0, sit=0.5, who=None):
    for i in range(n):
        a = math.radians(turn + i * 360 / n); cx, cy = x + math.sin(a) * r, y - math.cos(a) * r; model(name, cx, cy, 0, math.degrees(a) + 180 if name != 'dining_chair_02' else math.degrees(a) + 180); face = (180 - math.degrees(a) - 0) % 360; face = math.degrees(math.atan2(x - cx, -(y - cy)))
        if R.random() < sit: folk(who or R.choice(('men', 'women')), 'sit2', cx - math.sin(math.radians(face)) * -0.02, cy, face)
        elif who is None: spot('sit', cx, cy, face)

def pub():
    W, D, H = 8.0, 19.0, 4.4
    surf('floor', 'wood_floor', 1.8, (0.75, 0.62, 0.5), shine=0.35); surf('brick', 'brick_wall_12', 1.9); surf('panel', 'dark_paneled_wood', 1.25, (1.5, 1.2, 1.0), shine=0.1); surf('green', 'plastered_wall_04', 2.2, (0.16, 0.3, 0.24), lift=2.0, grey=1); surf('ceil', 'roof_planks', 2.0, (0.42, 0.36, 0.32)); surf('top', 'wood_table_001', 1.6, (0.8, 0.65, 0.55), shine=0.5); surf('dance', 'marble_01', 1.0, (0.5, 0.5, 0.55), shine=0.6)
    surf('xbrick', 'brick_wall_12', 1.9, ext=True); surf('xpanel', 'dark_paneled_wood', 1.25, (1.4, 1.15, 1.0), ext=True); surf('xroof', 'concrete_floor_worn_02', 3, ext=True)
    quad([(-W, 0, 0), (W, 0, 0), (W, D, 0), (-W, D, 0)], 'floor'); quad([(-W, D, H), (W, D, H), (W, 0, H), (-W, 0, H)], 'ceil')
    for y in range(2, 19, 3): slab(-W, y - 0.12, H - 0.32, W, y + 0.12, H, 'panel', 'ulr')
    door = [6.9, 9.1, 0, 2.6]; win = [[0.8, 5.9, 0.95, 3.1], [10.1, 15.2, 0.95, 3.1]]  # along the front, from the left
    wallrun(-W, 0.24, W, 0.24, 1.2, H, 'green', [[a, b, max(c, 1.2), d] for a, b, c, d in [door, *win]]); wallrun(-W, 0.24, W, 0.24, 0, 1.2, 'panel', [[*door[:3], 1.2], *[[a, b, c, 1.2] for a, b, c, d in win]])
    for x, y, X, Y, m in ((W, 0.24, W, D, 'brick'), (W, D, -W, D, 'brick'), (-W, D, -W, 0.24, 'green')): wallrun(x, y, X, Y, 1.2 if m == 'green' else 0, H, m)
    wallrun(-W, D, -W, 0.24, 0, 1.2, 'panel')
    # Outside: brick with timber round the windows, a cornice and the roof
    E = 0.3; wallrun(W + E, 0, -W - E, 0, 0, 5.4, 'xbrick', [[2 * W + E - b + 0, 2 * W + E - a + 0, c, d] for a, b, c, d in [door, *win]]); wallrun(W + E, D + E, W + E, 0, 0, 5.4, 'xbrick'); wallrun(-W - E, D + E, W + E, D + E, 0, 5.4, 'xbrick'); wallrun(-W - E, 0, -W - E, D + E, 0, 5.4, 'xbrick'); quad([(-W - E, 0, 5.0), (W + E, 0, 5.0), (W + E, D + E, 5.0), (-W - E, D + E, 5.0)], 'xroof')
    slab(-W - E - 0.05, -0.16, 3.35, W + E + 0.05, 0, 4.25, 'xpanel', 'b'); slab(-W - E, -0.12, 5.25, W + E, 0.2, 5.5, 'xpanel')
    for a, b, c, d in [door, *win]:
        for u in (a, b): slab(-W + u - 0.09, -0.07, c, -W + u + 0.09, 0.25, d, 'xpanel')
        slab(-W + a - 0.09, -0.07, d, -W + b + 0.09, 0.25, d + 0.12, 'xpanel')
        if c: slab(-W + a - 0.2, -0.14, c - 0.12, -W + b + 0.2, 0.3, c, 'xpanel'); glass(-W + a, 0.12, c, -W + b, 0.12, d); [slab(-W + a + (b - a) * k / 4 - 0.03, 0.08, c, -W + a + (b - a) * k / 4 + 0.03, 0.16, d, 'xpanel') for k in (1, 2, 3)]; slab(-W + a, 0.08, c + 1.45, -W + b, 0.16, c + 1.51, 'xpanel')
    sign('THE TIPSY BANYAN', 0, -0.18, 3.8, 7.2, 0.78, style=1); sign('OPEN', -1.6, -0.02, 2.2, 0.6, 0.26, style=2)
    for x in (-6, 6): model('planter_box_02', x, -0.5, 0, 0, tris=700); model('shrub_02', x, -0.5, 0.35, 0, part=0, want=0.7); post(x, -0.5, 0.45, 0.6)
    for a, b in ((-W - E, -W + door[0]), (-W + door[1], W + E)): block(a, 0.0, b, 0.24, 5)
    block(-W - E, 0, -W, D + E, 5); block(W, 0, W + E, D + E, 5); block(-W, D, W, D + E, 5)
    # The bar along the back
    slab(-6.6, 15.4, 0, 2.6, 16.0, 1.08, 'panel', 'du'); slab(-6.75, 15.2, 1.08, 2.75, 16.1, 1.15, 'top'); slab(2.0, 16.0, 0, 2.6, 18.2, 1.08, 'panel', 'du'); slab(1.9, 16.1, 1.08, 2.75, 18.2, 1.15, 'top'); block(-6.75, 15.2, 2.75, 16.1, 1.1); block(1.9, 16.1, 2.75, 19, 1.1)
    slab(-7.2, 18.55, 0, 1.4, 18.98, 1.0, 'panel', 'db'); slab(-7.25, 18.5, 1.0, 1.45, 18.98, 1.05, 'top', 'b')
    for z in (1.05, 1.62, 2.19, 2.76):
        if z > 1.1: slab(-7.2, 18.68, z - 0.04, 1.4, 18.98, z, 'top', 'b')
        for k in range(13 if z < 2.7 else 0): model('wine_bottles_01', -6.85 + k * 0.62, 18.82, z, R.choice((0, 180)), size=1.0)
        if z < 2.7: pbox(-7.15, 18.9, z + 0.53, 1.35, 18.94, z + 0.55, (1, 0.62, 0.28), 6)
    for z in (1.4, 2.0): lamp(-2.9, 18.6, z, 30, 6, (1, 0.6, 0.3)).data.shape = 'RECTANGLE'
    model('CashRegister_01', 1.2, 15.75, 1.15, 180, want=0.42); [pcyl(-2.2 + k * 0.32, 15.75, 1.15, 1.5, 0.028, (0.75, 0.5, 0.2)) for k in range(4)]; pbox(-2.4, 15.68, 1.42, -1.1, 15.82, 1.52, (0.7, 0.48, 0.2)); [pcyl(-2.2 + k * 0.32, 15.6, 1.52, 1.74, 0.022, c, 10, 0.032) for k, c in enumerate(((0.5, 0.05, 0.04), (0.05, 0.2, 0.4), (0.8, 0.6, 0.1), (0.05, 0.3, 0.12)))]
    for k, x in enumerate((-5.9, -4.7, -3.5, -1.0, 0.2, 1.6)):
        model('bar_chair_round_01', x, 14.75, 0, 180); post(x, 14.75, 0.2, 0.7)
        if k in (1, 4): folk('men' if k == 1 else 'women', 'sit2', x, 14.75, 180, up=0.3)
        else: spot('drink', x, 14.2, 180)
        for q in range(2): pcyl(x + 0.2 + q * 0.16, 15.4, 1.15, 1.29, 0.03, (0.75, 0.48, 0.12), 12, 0.036); pcyl(x + 0.2 + q * 0.16, 15.4, 1.29, 1.315, 0.036, (0.95, 0.93, 0.86), 12)
    folk('men', 'idle', -3.2, 17.3, 0, staff=1); folk('women', 'idle', -0.4, 17.4, 10, staff=1)
    # Tables, sofas, darts
    for x, y, n in ((3.0, 11.6, 3), (5.9, 9.4, 3), (3.2, 7.2, 4), (-1.2, 11.8, 3)): model('round_wooden_table_01', x, y, 0, 0, want=0.76); post(x, y, 0.62, 0.76); chairs(x, y, 0.95, n, turn=R.random() * 90, sit=0.55); [pcyl(x + math.cos(q) * 0.3, y + math.sin(q) * 0.3, 0.76, 0.9, 0.03, (0.75, 0.48, 0.12), 12, 0.036) for q in (0.5, 2.6, 4.4)[:n]]; model('hanging_industrial_lamp', x, y, 2.0, 0, want=2.4); lamp(x, y, 2.05, 55, 0.3, (1, 0.7, 0.42))
    for y in (3.0, 5.6): model('sofa_03', 7.2, y, 0, 90 + 180, want=0.95); block(6.75, y - 1.25, 7.95, y + 1.25, 0.8); model('round_wooden_table_02', 5.7, y, 0, 0, want=0.5); post(5.7, y, 0.4, 0.5); spot('sit', 7.0, y - 0.45, 270); folk(R.choice(('men', 'women')), 'sit2', 7.0, y + 0.5, 270)
    model('dartboard', 7.93, 16.2, 1.5, -90, want=0.45); pbox(7.9, 15.7, 1.25, 7.96, 16.7, 2.2, (0.05, 0.05, 0.05)); spot('darts', 5.5, 16.2, 90, tx=7.9, ty=1.73, tz=-16.2); lamp(6.9, 16.2, 3.2, 45, 0.2, (1, 0.9, 0.75)); [model('wine_barrel_01', 7.3, y, 0, 40) for y in (12.4, 13.3)]; post(7.3, 12.4, 0.4); post(7.3, 13.3, 0.4)
    # Dance floor with music and coloured lamps
    slab(-7.4, 3.2, 0, -2.2, 9.4, 0.03, 'dance', 'd'); [spot('dance', x, y, 90 + 40 * k) for k, (x, y) in enumerate(((-4.9, 6.3), (-3.6, 5.0), (-4.0, 7.9)))]; folk('women', 'dance', -5.9, 5.1, 60); folk('men', 'dance', -5.6, 7.3, 100); folk('women', 'dance', -3.0, 6.5, 270)
    slab(-7.5, 9.9, 0, -5.4, 10.6, 1.0, 'panel', 'd'); block(-7.5, 9.9, -5.4, 10.6, 1); model('boombox', -6.45, 10.25, 1.0, 0, want=0.36); folk('men', 'dance', -6.4, 11.2, 0, staff=1)
    for x, y in ((-7.55, 2.5), (-7.55, 9.0)): pbox(x - 0.32, y - 0.3, 0, x + 0.34, y + 0.3, 1.5, (0.03, 0.03, 0.035)); [pcyl(y, z, x + 0.34, x + 0.36, r, (0.12, 0.12, 0.13), 24, axis='x') for z, r in ((0.5, 0.24), (1.1, 0.15))]; post(x, y, 0.4, 1.4)
    for k, (c, x, y) in enumerate((((1, 0.1, 0.5), -6.5, 4), ((0.1, 0.4, 1), -3, 4.4), ((0.7, 0.15, 1), -4.8, 8.6), ((0.05, 0.9, 0.7), -6.4, 7))): lamp(x, y, 4.0, 90, 0.2, c); pcyl(x, y, 3.85, 4.1, 0.1, c, 14, emit=4)
    pcyl(0, -0.45, 0, 0.9, 0.09, (0.75, 0.6, 0.15)); post(0, -0.45, 0.12, 0.9)
    [lamp(x, 1.4, 3.9, 60, 0.4, (1, 0.72, 0.45)) for x in (-3, 3)]; pbox(3.2, 18.93, 2.0, 6.6, 18.98, 3.9, (0.02, 0.02, 0.02)); sign('LIVE CRICKET', 4.9, 18.92, 2.95, 3.2, 1.75, style=3); model('potted_plant_01', -7.3, 13.6, 0, 0, want=1.6); post(-7.3, 13.6, 0.35); lamp(0, 0.5, 2.6, 30, 1, (0.9, 0.95, 1))
    return dict(w=W, d=D, h=H, eye=(0, 9, 1.7), px=30, light=0.35, music='club')

UNITS = {}
def mall():
    W, D, H = 28.0, 42.0, 8.5
    surf('floor', 'marble_01', 1.6, (1.0, 0.98, 0.95), shine=0.8, lift=1.5, grey=0.3); surf('white', 'white_plaster_02', 5, (0.95, 0.94, 0.91), lift=1.75, grey=0.6); surf('stone', 'granite_tile_03', 2.2, (1.25, 1.18, 1.08), shine=0.25); surf('wood', 'wooden_panels', 1.8, (0.9, 0.8, 0.7), shine=0.15); surf('shop', 'wood_floor', 1.8, (1.15, 1.05, 0.95), shine=0.25); surf('tile', 'interior_tiles', 1.4, (1, 1, 1), shine=0.4); surf('dark', 'concrete_wall_008', 3, (0.35, 0.36, 0.4))
    surf('xclad', 'granite_tile_03', 2.4, (1.35, 1.28, 1.18), ext=True); surf('xwhite', 'white_plaster_02', 3, (0.95, 0.94, 0.9), ext=True, lift=1.4, grey=0.5); surf('xroof', 'concrete_floor_worn_02', 4, ext=True)
    S, U, F = 18.0, 8.0, 4.2  # hall half width, shop size along the wall, shop height
    quad([(-S, 0, 0), (S, 0, 0), (S, 32, 0), (-S, 32, 0)], 'floor')
    sky = [-7, 7, 5, 27]  # the glass roof
    for a, b, c, d in ((-W, -7, 0, D), (7, W, 0, D), (-7, 7, 0, 5), (-7, 7, 27, D)): quad([(a, d, H), (b, d, H), (b, c, H), (a, c, H)], 'white')
    for x in (-7, 7): slab(x - 0.2, 5, H - 0.5, x + 0.2, 27, H + 1.2, 'white', 'ufb')
    for y in range(5, 28, 2): slab(-7, y - 0.07, H, 7, y + 0.07, H + 0.16, 'dark', 'lr')
    # Front: glass, open in the middle
    glass(-S, 0.1, 0, -3.2, 0.1, 6.2); glass(3.2, 0.1, 0, S, 0.1, 6.2); glass(-3.2, 0.1, 2.9, 3.2, 0.1, 6.2); [slab(x - 0.06, 0, 0, x + 0.06, 0.2, 6.2, 'dark', 'd') for x in (-18, -15, -12, -9, -6, -3.2, 3.2, 6, 9, 12, 15, 18)]; [slab(-S, 0.02, z - 0.05, S, 0.18, z + 0.05, 'dark') for z in (2.95, 6.2)]
    wallrun(-W, 0.3, W, 0.3, 0, H, 'white', [[W - S, W + S, 0, 6.2]]); block(-W - 0.3, -0.3, -3.2, 0.3, 6); block(3.2, -0.3, W + 0.3, 0.3, 6)
    block(-W - 0.3, 0, -W, D, 8); block(W, 0, W + 0.3, D, 8); block(-W, D, W, D + 0.3, 8)
    E = 0.35; wallrun(W + E, -E, -W - E, -E, 0, 10, 'xclad', [[W + E - S, W + E + S, 0, 6.3]]); wallrun(W + E, D + E, W + E, -E, 0, 10, 'xwhite'); wallrun(-W - E, D + E, W + E, D + E, 0, 10, 'xwhite'); wallrun(-W - E, -E, -W - E, D + E, 0, 10, 'xwhite')
    for a, b, c, d in ((-W - E, -7, -E, D + E), (7, W + E, -E, D + E), (-7, 7, -E, 5), (-7, 7, 27, D + E)): quad([(a, c, 9.5), (b, c, 9.5), (b, d, 9.5), (a, d, 9.5)], 'xroof')
    glass(-7, 5, 9.5, 7, 5, 10.4); glass(-7, 27, 9.5, 7, 27, 10.4); slab(-S - 1, -3.4, 6.3, S + 1, -E, 6.6, 'xwhite'); [slab(x - 0.25, -3.1, 0, x + 0.25, -2.6, 6.3, 'xclad', 'ud', solid=6) for x in (-17, -9, 9, 17)]
    sign('NAMMA BAZAAR', 0, -E - 0.12, 8.2, 15, 2.0, style=4); sign('SHOPS  ·  FOOD  ·  HOME', 0, -3.45, 6.45, 9, 0.28, style=0)
    [(pcyl(x, -0.8, 0, 0.95, 0.09, (0.75, 0.72, 0.68)), post(x, -0.8, 0.12, 0.95)) for x in (-2.7, -1.35, 0, 1.35, 2.7)]
    # Shops down both sides and across the back
    shops = [('l', 0, 'VASTRA', 'clothes'), ('l', 1, 'PUSTAKA', 'books'), ('l', 2, 'SOUND BOX', 'sound'), ('l', 3, 'MANE', 'home'), ('r', 0, 'COFFEE ADDA', 'food'), ('r', 1, 'DOSA CORNER', 'food'), ('r', 2, 'JUICE JUNCTION', 'food'), ('r', 3, 'AATA', 'sport'), ('b', 0, 'DINASI MART', 'mart'), ('b', 1, 'MYSURU SILKS', 'silk'), ('b', 2, 'BHOOMI', 'plants')]
    for side, n, title, kind in shops:
        if side == 'b': x0, x1 = -18 + n * 12, -6 + n * 12; P = lambda u, v: (x0 + u * (x1 - x0) / 12 * 1.0, 32 + v); w, dep, face = 12.0, 10.0, 0; T = 0
        elif side == 'l': P = lambda u, v, n=n: (-18 - v, 0.3 + n * 7.9 + u); w, dep, face = 7.9, 10.0, 90
        else: P = lambda u, v, n=n: (18 + v, 0.3 + (n + 1) * 7.9 - u); w, dep, face = 7.9, 10.0, 270
        def B(u0, v0, z0, u1, v1, z1, name, skip='', solid=0): a, b = P(u0, v0), P(u1, v1); slab(min(a[0], b[0]), min(a[1], b[1]), z0, max(a[0], b[0]), max(a[1], b[1]), z1, name, skip, solid)
        def wall(u0, v0, u1, v1, z0, z1, name): a, b = P(u0, v0), P(u1, v1); wallrun(*a, *b, z0, z1, name)
        back = dict(clothes='wood', books='wood', sound='dark', home='white', food='tile', sport='white', mart='white', silk='wood', plants='white')[kind]
        q = [P(0, 0), P(w, 0), P(w, dep), P(0, dep)]; quad([(*a, 0.0) for a in q], 'tile' if kind in ('food', 'mart') else 'shop'); quad([(*a, F) for a in reversed(q)], 'white')
        wall(w, dep, 0, dep, 0, F, back) if False else wallrun(*P(w, dep), *P(0, dep), 0, F, back); wallrun(*P(0.06, dep), *P(0.06, 0.0), 0, F, 'white'); wallrun(*P(w - 0.06, 0.0), *P(w - 0.06, dep), 0, F, 'white')
        B(0, -0.12, F - 0.7, w, 0.06, F + 0.15, 'stone'); [B(u - 0.18, -0.12, 0, u + 0.18, 0.4, F - 0.7, 'stone', 'du', solid=4) for u in (0.18, w - 0.18)]; block(*map(float, (min(P(0, 0)[0], P(0.08, dep)[0]), min(P(0, 0)[1], P(0.08, dep)[1]), max(P(0, 0)[0], P(0.08, dep)[0]), max(P(0, 0)[1], P(0.08, dep)[1]))), 4)
        cx, cy = P(w / 2, -0.15); sign(title, cx, cy, F - 0.27, 4.6, 0.52, face, style=5)
        a = {0: 0, 90: 90, 270: 270}[face]  # what a thing standing at the back and looking out of the shop faces
        lx, ly = P(w / 2, dep * 0.45); lamp(lx, ly, F - 0.05, 430 if kind != 'sound' else 200, 3.5, (1, 0.93, 0.82)); g0 = P(w / 2 - 2, 2.2); [pbox(*[c for c in (lambda p, q: (min(p[0], q[0]), min(p[1], q[1]), F - 0.03, max(p[0], q[0]), max(p[1], q[1]), F))(P(u, v), P(u + 1.2, v + 0.3))], (1, 0.96, 0.88), 5) for u in (1.2, w / 2 - 0.6, w - 2.4) for v in (2.5, 6.5)]
        turn = {0: 0, 90: 90, 270: -90}[face]
        def put(fn, u, v, z=0.0, t=0, **k):  # models are placed by their middle
            x, y = P(u, v); return model(fn, x, y, z, turn + t, **k)
        def rack(u0, v, z0, z1, rows, fn, wd):  # stock along the wall: built flat, then turned into place
            old = set(bpy.data.objects); fn(0, wd, z0, z1, rows); x, y = P(u0, v); M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
            for o in bpy.data.objects:
                if o not in old: o.matrix_basis = M @ o.matrix_basis
        shelfwood = mat('shelfwood', col=(0.36, 0.24, 0.15)); shelfwhite = mat('shelfwhite', col=(0.8, 0.8, 0.78)); stock = lambda x0, x1, z0, z1, n: shelves(x0, x1, z0, z1, 0, n, shelfwhite)
        if kind != 'food':
            B(w - 2.6, 6.6, 0, w - 0.9, 7.2, 1.0, 'wood', 'd', solid=1); put('CashRegister_01', w - 1.4, 6.9, 1.0, 180, want=0.4); x, y = P(w - 1.7, 7.9); folk('women', 'idle', x, y, face, staff=1)
        if kind in ('clothes', 'silk'):
            for k, (u, c) in enumerate(((1.0, (0.55, 0.06, 0.05)), (1.9, (0.8, 0.74, 0.62)), (w - 1.2, (0.05, 0.12, 0.3)), *(((w - 2.2, (0.62, 0.42, 0.1)), (4.2, (0.1, 0.3, 0.24))) if kind == 'silk' else ()))): x, y = P(u, 0.75); dress(x, y, 0.12, c); post(x, y, 0.28, 1.6)
            for v in (3.2, 5.0): rack(1.0, v, 0, 0, 0, lambda a, b, *_: rail(0, 2.6, 1.5, 0), 2.6); block(*(lambda p, q: (min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])))(P(1.0, v - 0.2), P(3.6, v + 0.2)), 1.4)
            rack(0.4, dep - 0.35, 0.5, 2.6, 4, stock, w - 3.4); put('GreenChair_01', w - 1.2, 4.2, 0, 90) if kind == 'clothes' else put('Ottoman_01', w / 2, 4.6); x, y = P(w / 2, 6.0); spot('outfit', x, y, face + 180)
        if kind == 'books':
            for u in (0.35,): rack(0.3, dep - 0.35, 0.4, 3.0, 5, lambda a, b, z0, z1, n: [(box(a, -0.15, z0 + (z1 - z0) * i / n - 0.03, b, 0.18, z0 + (z1 - z0) * i / n, shelfwood), [box(a + 0.04 + k * 0.052, -0.1, z0 + (z1 - z0) * i / n, a + 0.085 + k * 0.052, 0.12, z0 + (z1 - z0) * i / n + R.uniform(0.2, 0.32), mat(f'p{c}', col=c)) for k in range(int((b - a) / 0.052) - 2) for c in [R.choice(PACK)]]) for i in range(n)], w - 0.6)
            for v in (2.4, 4.6): put('steel_frame_shelves_03', 2.4, v, 0, 0, want=1.5); x, y = P(2.4, v); post(x, y, 0.8, 1.4); rack(1.6, v, 0.62, 1.2, 1, lambda a, b, z0, z1, n: goods(0, 1.6, z0, 0, 0.3), 1.6)
            put('ArmChair_01', 5.6, 3.0, 0, 30); x, y = P(5.6, 3.0); spot('sit', x, y, face + 30); post(x, y, 0.45, 0.6)
        if kind == 'sound':
            for k in range(4): put('television_02', 1.2 + k * 1.3, dep - 0.6, 1.0, 0, want=0.7); put('boombox', 1.2 + k * 1.3, dep - 0.6, 2.0, 0, want=0.45)
            B(0.4, dep - 1.0, 0.0, 6.0, dep - 0.1, 1.0, 'wood', 'db'); B(0.4, dep - 0.9, 1.94, 6.0, dep - 0.1, 2.0, 'wood', 'b'); B(1.2, 3.0, 0, 5.0, 4.0, 0.9, 'white', 'd', solid=0.9); [put('boombox', 1.8 + k * 1.2, 3.5, 0.9, 20 * k, want=0.4) for k in range(3)]; x, y = P(3.2, 5.4); spot('music', x, y, face + 180)
        if kind == 'home':
            put('sofa_02', 2.0, 6.5, 0, 0); put('mid_century_lounge_chair', 4.4, 5.4, 0, -40); put('round_wooden_table_02', 2.2, 5.1, 0, 0, want=0.5); put('sofa_03', 3.0, 9.2, 0, 0); put('potted_plant_01', 0.7, 8.8, 0, 0, want=1.7); put('mid_century_lounge_chair', 1.2, 2.2, 0, 200); put('ArmChair_01', 3.6, 2.3, 0, 160); [post(*P(u, v), 0.5, 0.7) for u, v in ((1.5, 6.5), (2.6, 6.5), (4.4, 5.4), (2.2, 5.1), (2.4, 9.2), (3.6, 9.2), (1.2, 2.2), (3.6, 2.3))]; x, y = P(1.6, 6.35); spot('sit', x, y, face)
        if kind == 'food':
            B(0.4, 1.6, 0, w - 0.4, 2.4, 1.05, 'stone', 'd', solid=1.1); B(0.3, 1.5, 1.05, w - 0.3, 2.5, 1.1, 'wood'); put('CashRegister_01', 1.2, 2.0, 1.1, 180, want=0.4); put('CoffeeCart_01', w - 1.5, 5.6, 0, 0); rack(0.4, dep - 4.4, 1.0, 2.8, 3, stock, 3.6); B(0, dep - 4.2, 0, w, dep - 4.1, F, 'tile', 'du')
            for k in range(3): x, y = P(2.4 + k * 1.3, 1.95); pcyl(x, y, 1.1, 1.13, 0.2, (0.85, 0.85, 0.83), 20); [pcyl(x + R.uniform(-0.1, 0.1), y + R.uniform(-0.1, 0.1), 1.13, 1.18, 0.055, R.choice(((0.75, 0.42, 0.12), (0.85, 0.62, 0.25), (0.5, 0.25, 0.1))), 10, 0.045) for _ in range(5)]
            x, y = P(2.8, 3.3); folk(R.choice(('men', 'women')), 'idle', x, y, face, staff=1); x, y = P(2.8, 0.75); spot('eat', x, y, face + 180); x, y = P(w / 2, 2.55); sign(dict([('COFFEE ADDA', 'FILTER COFFEE   BUN   VADA'), ('DOSA CORNER', 'MASALA DOSA   IDLI   PONGAL'), ('JUICE JUNCTION', 'MOSAMBI   MANGO   SUGARCANE')])[title], x, y, 2.95, 5, 0.5, face, style=6)
        if kind == 'sport':
            rack(0.3, dep - 0.35, 0.5, 2.6, 4, stock, w - 0.6); [put('football', 1.5 + (k % 4) * 0.28, 3.6 + (k // 4) * 0.28, 0.62, 30 * k, part=0) for k in range(8)]; B(1.2, 3.3, 0, 2.7, 4.2, 0.62, 'wood', 'd', solid=0.7); [put('vintage_suitcase', 4.4, 2.6 + k * 0.7, 0, 60, part=k % 2) for k in range(2)]; [put('lifebuoy', 2 + k * 1.4, dep - 0.2, 3.0, 0, want=0.8) for k in range(3)]
        if kind == 'mart':
            for u in (2.0, 4.6, 7.2): 
                for s in (0, 180):
                    old = set(bpy.data.objects); shelves(0, 5.0, 0.18, 1.9, 0.17, 4, shelfwhite); x, y = P(u, 1.6); M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(90 if s else -90), 4, 'Z') @ Matrix.Translation((0 if s else -5.0, -0.36 if False else 0, 0))
                    for o in bpy.data.objects:
                        if o not in old: o.matrix_basis = M @ o.matrix_basis
                block(*(lambda p, q: (min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])))(P(u - 0.4, 1.5), P(u + 0.4, 6.7)), 1.9)
            rack(0.3, dep - 0.35, 0.4, 2.6, 4, stock, w - 4); x, y = P(5.9, 3.5); folk('women', 'phone', x, y, 40)
        if kind == 'plants':
            for k in range(9): u, v = 1.2 + (k % 3) * 1.7, 2.0 + (k // 3) * 1.9; put(('potted_plant_02', 'potted_plant_02', 'potted_plant_01' if k == 2 else 'potted_plant_04')[k % 3], u, v, 0, 50 * k, want=R.uniform(0.8, 1.7)); post(*P(u, v), 0.35, 0.8)
            rack(0.4, dep - 0.35, 0.6, 2.2, 3, lambda a, b, z0, z1, n: [(box(a, -0.2, z0 + 0.55 * i - 0.04, b, 0.2, z0 + 0.55 * i, shelfwood), [model('potted_plant_04', a + 0.3 + k * 0.5, 0, z0 + 0.55 * i, 40 * k, tris=700, want=0.3) for k in range(int((b - a) / 0.5))]) for i in range(n)], 7)
    [slab(-W, 31.9 + 0.12, F, W, 32.1, H, 'white', 'dub') if False else None]; wallrun(18, 32, -18, 32, F, H, 'white'); wallrun(-18, 32, -18, 0.3, F, H, 'white'); wallrun(18, 0.3, 18, 32, F, H, 'white'); [slab(s * 18 - 0.25, 0.3, F + 0.1, s * 18 + 0.25, 32, F + 0.32, 'wood') for s in (-1, 1)]; slab(-18, 31.75, F + 0.1, 18, 32.25, F + 0.32, 'wood')
    wallrun(-18, 31.9, -28, 31.9, 0, 0.01, 'white'); block(-W, 31.9, -18, D, 5); block(18, 31.9, W, D, 5); block(-5.95, 32, -5.85, D, 4)
    # The hall: pillars, trees, seats, food court tables, a stage for small shows
    for x in (-13, 13):
        for y in (6, 16, 26): slab(x - 0.4, y - 0.4, 0, x + 0.4, y + 0.4, H, 'stone', 'du', solid=8)
    for y in (9, 19):
        slab(-2.2, y - 1.2, 0, 2.2, y + 1.2, 0.45, 'stone', 'd', solid=0.6); quad([(-2, y - 1, 0.46), (2, y - 1, 0.46), (2, y + 1, 0.46), (-2, y + 1, 0.46)], 'dark')
        for k, x in enumerate((-1.3, 0, 1.3)): model('pachira_aquatica_01', x, y, 0.45, 70 * k, part=(5, 7, 6)[k] % 8, want=3.4 if k == 1 else 2.2)
        for s in (-1, 1): model('modular_street_seating', 0, y + s * 2.0, 0, 0 if s < 0 else 180, part=0, want=0.9) if False else None
        for s in (-1, 1): slab(-1.6, y + s * 1.85 - 0.25, 0, 1.6, y + s * 1.85 + 0.25, 0.45, 'wood', 'd'); spot('sit', -0.8, y + s * 1.85, 0 if s < 0 else 180); folk(R.choice(('men', 'women')), 'sit2', 0.8, y + s * 1.85, 0 if s < 0 else 180)
    for x, y in ((9.2, 4.2), (9.4, 8.6), (9.2, 12.8), (10, 20.5)): model('round_wooden_table_01', x, y, 0, 0, want=0.76); post(x, y, 0.62, 0.76); chairs(x, y, 0.98, 4, turn=20, sit=0.5)
    for x, y in ((-16.6, 1.6), (16.6, 1.6), (-16.4, 30.6), (16.4, 30.6), (-5, 1.8), (5, 1.8)): model('potted_plant_02', x, y, 0, 40 * x, want=1.9); post(x, y, 0.4, 1)
    for x, y, a, c in ((-8, 12, 80, 'phone'), (-10, 22, 200, 'idle'), (-7, 28.5, 180, 'idle'), (-6.4, 28.3, 250, 'idle'), (6, 25, 30, 'phone')): folk(R.choice(('men', 'women')), c, x, y, a)
    for x in (-10.5, 0, 10.5):
        for y in (3, 11, 19, 28): lamp(x, y, H - 0.1, 320 if x else 110, 1.6, (1, 0.95, 0.88))
    for x in (-10.5, 10.5): [pcyl(x, y, H - 0.06, H - 0.01, 0.5, (1, 0.97, 0.9), 20, emit=5) for y in (3, 11, 19, 28)]
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.angle = 0.03; sun.color = (1, 0.92, 0.8); o = link(bpy.data.objects.new('sun', sun)); o.rotation_euler = (0.35, 0.4, 0)
    for y in range(4): lamp(0, 8 + y * 5.4, H + 1.0, 420, 5.2, (0.82, 0.9, 1))
    return dict(w=W, d=D, h=H, eye=(0, 14, 1.9), px=14, light=0.8, music='mall')

def shack():
    surf('floor', 'roof_planks', 2.0, (1.5, 1.35, 1.2), shine=0.05, ext=True); surf('thatch', 'thatch_roof_angled', 2.2, (1.2, 1.1, 0.95), ext=True); surf('under', 'thatch_roof_angled', 2.2, (0.9, 0.75, 0.55), ext=True); surf('bamboo', 'wooden_panels', 1.2, (1.3, 1.05, 0.7), ext=True); surf('top', 'wood_table_001', 1.6, ext=True)
    # Bar hut in the middle, open all round, facing the sea
    X, Y0, Y1, EA, TOP = 6.0, 2.0, 11.0, 2.7, 5.6; m = (Y0 + Y1) / 2; o = 1.2
    for a, b in (((-X - o, Y0 - o), (X + o, Y0 - o)), ((X + o, Y1 + o), (-X - o, Y1 + o))): s = 1 if a[0] < 0 else -1; quad([(*a, EA - 0.35), (*b, EA - 0.35), (s * 2.5, m, TOP), (-s * 2.5, m, TOP)], 'thatch'); quad([(-s * 2.5, m, TOP - 0.16), (s * 2.5, m, TOP - 0.16), (*b, EA - 0.5), (*a, EA - 0.5)], 'under')
    for s in (-1, 1): a, b = (s * (X + o), Y0 - o), (s * (X + o), Y1 + o); a, b = (a, b) if s > 0 else (b, a); quad([(*a, EA - 0.35), (*b, EA - 0.35), (s * 2.5, m, TOP), (s * 2.5 - 0.001, m, TOP)], 'thatch'); quad([(s * 2.5, m, TOP - 0.16), (s * 2.5 - 0.001, m, TOP - 0.16), (*b, EA - 0.5), (*a, EA - 0.5)], 'under')
    for x in (-X, 0, X):
        for y in (Y0, Y1): pcyl(x, y, 0, EA + 0.4, 0.11, (0.3, 0.2, 0.12), 12); post(x, y, 0.14, 2.5)
    slab(-3.6, 5.4, 0, 3.6, 5.95, 1.05, 'bamboo', 'd', solid=1.1); slab(-3.8, 5.2, 1.05, 3.8, 6.05, 1.12, 'top'); slab(-3.6, 8.6, 0, 3.6, 9.1, 1.0, 'bamboo', 'd', solid=2); slab(-3.6, 8.7, 1.5, 3.6, 9.05, 1.55, 'top'); slab(-3.6, 9.1, 0, 3.6, 9.2, 2.5, 'bamboo', 'd'); [model('wine_bottles_01', -3.1 + k * 0.7, 8.88, z, 0) for k in range(10) for z in (1.0, 1.55)]
    for k, x in enumerate((-3, -1.8, -0.6, 0.6, 1.8, 3)):
        model('bar_chair_round_01', x, 4.75, 0, 180); post(x, 4.75, 0.2, 0.7)
        if k in (1, 4): folk(('men', 'women')[k // 4], 'sit2', x, 4.75, 180, up=0.3)
        else: spot('drink', x, 4.2, 180)
    folk('men', 'idle', -0.8, 7.2, 0, staff=1); folk('women', 'dance', 5.0, 3.4, 20); spot('dance', 4.4, 4.9, 60); model('boombox', 3.2, 5.6, 1.12, 0, want=0.36); lamp(0, 6, 3, 60, 0.4)
    for x, y in ((-11, 6), (-11, 11), (11, 6), (11, 11), (-17, 8), (17, 8)): model('wooden_picnic_table', x, y, 0, 0); block(x - 0.5, y - 1.0, x + 0.5, y + 1.0, 0.75); [folk(R.choice(('men', 'women')), 'sit2', x + s * 0.85, y - 0.3, -90 * s) if R.random() < 0.5 else spot('sit', x + s * 0.85, y - 0.3, -90 * s) for s in (-1, 1)]; pcyl(x, y, 0, 2.6, 0.03, (0.85, 0.85, 0.82), 8); umbrella(x, y, 2.6, 1.7, R.choice(((0.85, 0.2, 0.12), (0.95, 0.75, 0.2), (0.1, 0.42, 0.55))))
    model('lifebuoy', 0, Y0 - 0.16, 1.4, 0, want=0.75); sign('ALE & ALEGALU', 0, Y0 - o - 0.05, 2.75, 4.4, 0.62, style=7)
    # Loungers down on the sand
    for k in range(6): x = -15 + k * 6 + (0.8 if k % 2 else 0); lounger(x - 0.8, -13.5, -0.07); lounger(x + 0.8, -13.5, -0.07); pcyl(x, -13.2, -0.5, 2.1, 0.03, (0.85, 0.85, 0.82), 8); umbrella(x, -13.2, 2.1, 1.5, ((0.85, 0.2, 0.12), (0.95, 0.75, 0.2), (0.1, 0.42, 0.55))[k % 3]); spot('lie', x - 0.8, -13.5, 0, drop=1); (folk('women' if k % 4 else 'men', 'lie', x + 0.8, -13.5, 0, drop=1, up=0.42) if k % 2 == 0 else None)
    spot('ball', 6, -22, 0, drop=1)
    return dict(w=26, d=20, h=6, eye=(0, 4, 1.7), px=0, light=1, music='beach', open=1)
def umbrella(x, y, z, r, c):
    n = 10; v = [(x, y, z + 0.1)] + [(x + math.cos(i * 6.2832 / n) * r, y + math.sin(i * 6.2832 / n) * r, z - 0.42) for i in range(n)]; w = (0.93, 0.92, 0.88)
    for i in range(n): a, b = v[1 + i], v[1 + (i + 1) % n]; mm = mat(f'p{c if i % 2 else w}None', col=c if i % 2 else w); mesh('u', [v[0], a, b], [(0, 1, 2), (2, 1, 0)], mm)
def lounger(x, y, z):
    c = (0.62, 0.42, 0.24); [pbox(x - 0.32, y - 0.95 + k * 0.14, z + 0.3, x + 0.32, y - 0.84 + k * 0.14, z + 0.33, c) for k in range(9)]; [pbox(x + s * 0.33 - 0.03, y - 1.0, z + 0.22, x + s * 0.33 + 0.03, y + 0.95, z + 0.3, c) for s in (-1, 1)]; [pbox(x + s * 0.3 - 0.03, yy - 0.03, z - 0.3, x + s * 0.3 + 0.03, yy + 0.03, z + 0.24, c) for s in (-1, 1) for yy in (y - 0.8, y + 0.8)]
    mesh('back', [(x - 0.32, y + 0.4, z + 0.32), (x + 0.32, y + 0.4, z + 0.32), (x + 0.32, y + 0.98, z + 0.78), (x - 0.32, y + 0.98, z + 0.78)], [(0, 1, 2, 3), (3, 2, 1, 0)], mat('p(0.88, 0.86, 0.8)None', col=(0.88, 0.86, 0.8))); pbox(x - 0.3, y - 0.92, z + 0.33, x + 0.3, y + 0.4, z + 0.37, (0.88, 0.86, 0.8)); post(x, y - 0.4, 0.4, 0.4); post(x, y + 0.4, 0.4, 0.4)
def stall():
    surf('bamboo', 'wooden_panels', 1.2, (1.2, 0.95, 0.65), ext=True); surf('top', 'wood_table_001', 1.6, ext=True); surf('roof', 'worn_shutter', 1.6, (0.5, 0.75, 0.9), ext=True)
    slab(-1.6, 0, 0, 1.6, 0.6, 0.95, 'bamboo', 'd', solid=1); slab(-1.75, -0.1, 0.95, 1.75, 0.7, 1.0, 'top'); slab(-1.7, 2.4, 0, 1.7, 2.5, 2.3, 'bamboo', 'd', solid=2.4); quad([(-2.1, -0.9, 2.35), (2.1, -0.9, 2.35), (2.1, 2.8, 2.65), (-2.1, 2.8, 2.65)], 'roof'); quad([(-2.1, 2.8, 2.62), (2.1, 2.8, 2.62), (2.1, -0.9, 2.32), (-2.1, -0.9, 2.32)], 'roof'); [pcyl(s * 1.9, y, 0, 2.5, 0.04, (0.35, 0.24, 0.14), 8) for s in (-1, 1) for y in (-0.7, 2.6)]
    model('brass_vase_01', -1.1, 0.3, 1.0, 0, want=0.45); [pcyl(-0.6 + k * 0.13, 0.15, 1.0, 1.09, 0.03, (0.6, 0.35, 0.18), 10, 0.036) for k in range(7)]; rackz = mat('shelfwood', col=(0.36, 0.24, 0.15)); shelves(-1.5, 1.5, 1.0, 2.1, 2.2, 2, rackz); folk('men', 'idle', 0.2, 1.4, 0, staff=1); spot('eat', 0.2, -0.75, 180); sign('GUDDA CHAI', 0, -0.93, 2.5, 2.4, 0.4, style=7)
    for x, y in ((-6, -9), (6, -9), (13, -7)): model('modular_street_seating', x, y, 0, 0, part=0) if False else None; [outbench(x, y) for x, y in ((-9, -13), (0, -13), (9, -13))]; model('outdoor_table_chair_set_01', 4.4, 0.6, 0, 90, want=0.86); post(4.4, 0.6, 0.6, 0.7); model('metal_trash_can', -3.2, 0.6, 0, 0); post(-3.2, 0.6, 0.6, 0.8)
    return dict(w=6, d=4, h=3, eye=(0, -2, 1.7), px=0, light=1, music='', open=1)
def outbench(x, y): [slab(x - 1.0, y - 0.22 + k * 0.15, 0.42, x + 1.0, y - 0.1 + k * 0.15, 0.46, 'top') for k in range(3)]; [slab(x + s * 0.8 - 0.06, y - 0.2, 0, x + s * 0.8 + 0.06, y + 0.2, 0.42, 'bamboo', 'du') for s in (-1, 1)]; block(x - 1, y - 0.22, x + 1, y + 0.22, 0.45); spot('sit', x - 0.4, y, 0)

import rooms, rooms2
rooms.setup(globals()); rooms2.setup(globals()); rooms.ROOMS.update(rooms2.ROOMS)
import sites
rooms.BIG = NAME in sites.BIG
if NAME in sites.BIG: LITE.update(potted_plant_02=2200, potted_plant_01=2600, Lantern_01=700, wicker_basket_01=700)
if NAME.split('_')[0] in sites.BIG: rooms.ROOMS.update(sites.all_(globals()))
if NAME in rooms.ROOMS: common.WELD = True; LITE.update(rooms.LITTLE); SMALL.update({k: v for k, v in rooms.LITTLE.items() if k in ('boombox', 'ceramic_vase_01', 'brass_vase_01')})
info = dict(pub=pub, mall=mall, shack=shack, stall=stall, **rooms.ROOMS)[NAME]()
if os.environ.get("DRY"): print("faces", len(ARCH), "tris", sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("arch") for p in o.data.polygons)); sys.exit()
if os.environ.get('PLAN'): json.dump(dict(info=info, solid=SOLID, spots=SPOTS, arch=len(ARCH), glass=len(GLASS)), open(os.environ['PLAN'], 'w'), default=float); sys.exit()
world(info['light'] * (0.35 if not info.get('open') else 1), (0.8, 0.88, 1))

# --- Light map: every flat face gets its own patch at an even number of dots per metre
def pack(size, px):
    rects = []; x = y = row = 0; order = sorted([i for i, (_, n) in enumerate(ARCH) if not SURF[n]['ext']], key=lambda i: -min((V(ARCH[i][0][3]) - V(ARCH[i][0][0])).length, (V(ARCH[i][0][1]) - V(ARCH[i][0][0])).length))
    for i in order:
        p = ARCH[i][0]; a, b = (V(p[1]) - V(p[0])).length, (V(p[3]) - V(p[0])).length; flip = b > a; w, h = max(3, round((b if flip else a) * px)), max(3, round((a if flip else b) * px))
        if w + 4 > size: return None
        if x + w + 4 > size: x = 0; y += row; row = 0
        if y + h + 4 > size: return None
        rects.append((i, x + 2, y + 2, w, h, flip)); x += w + 4; row = max(row, h + 4)
    return rects
uv1, img, scale = {}, None, 1.0; sc = cycles(SPP, 256, 128, threads=4, bounces=4)
bpy.data.batch_remove([o for o in bpy.data.objects if o.name.startswith('arch')]) # one by one takes minutes
def archmesh(which, name):
    v, f, mi, names = [], [], [], []; uv = []
    for i in which:
        p, n = ARCH[i]; k = len(v); v += p; f.append((k, k + 1, k + 2, k + 3)); names.append(n) if n not in names else None; mi.append(names.index(n)); uv += uv1.get(i, [(0, 0)] * 4)
    o = mesh(name, v, f, None, uv); [o.data.materials.append(CACHE[n]) for n in names]; [setattr(q, 'material_index', m) for q, m in zip(o.data.polygons, mi)]; return o
inner = [i for i, (_, n) in enumerate(ARCH) if not SURF[n]['ext']]; outer = [i for i, (_, n) in enumerate(ARCH) if SURF[n]['ext']]
if inner:
    SIZE = info.get('size', 2048 if NAME == 'mall' else 1024); px = info['px']; rects = None
    while not rects: rects = pack(SIZE, px); px *= 0.96
    for i, x, y, w, h, flip in rects: c = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]; c = [c[0], c[3], c[2], c[1]] if flip else c; uv1[i] = [(a / SIZE, b / SIZE) for a, b in c]
    print('at', time.strftime('%T')); print('light map', SIZE, 'dots per metre', round(px / 0.96, 1), 'faces', len(rects), flush=True)
A = archmesh(inner, 'A') if inner else None; X = archmesh(outer, 'X') if outer else None
if A and A.data.uv_layers: A.data.uv_layers.active_index = 0

# --- Props: one mesh; which picture and colour each face uses is kept aside
COUNT = {}; dg = bpy.context.evaluated_depsgraph_get(); pics, P, N, UV, C, T, EM = [], [], [], [], [], [], []; at = 0
def picture(m):
    b = m.node_tree.nodes.get('Principled BSDF') if m and m.use_nodes else None
    if not b: return None, (1, 1, 1), 0
    s = b.inputs['Base Color']; e = b.inputs['Emission Strength'].default_value if m.name.startswith('p(') else 0; t = None; q = [l.from_node for l in s.links]
    while q:
        n = q.pop()
        if n.type == 'TEX_IMAGE' and n.image: t = n.image; break
        q += [l.from_node for i in n.inputs for l in i.links]
    return t, tuple(s.default_value[:3]) if not t else (1, 1, 1), e
for o in list(bpy.data.objects):
    if o.type != 'MESH' or o in (A, X): continue
    d = o.evaluated_get(dg).to_mesh(); d.calc_loop_triangles(); mw = o.matrix_world; nm = mw.to_3x3().inverted_safe().transposed(); u = d.uv_layers.active; mt = [picture(s.material) for s in o.material_slots] or [(None, (1, 1, 1), 0)]
    for t, _, _ in mt:
        if t and t not in pics: pics.append(t)
    COUNT[o.name.split('.')[0]] = COUNT.get(o.name.split('.')[0], 0) + len(d.loop_triangles); seen = {}; flip = mw.determinant() < 0
    for t in d.loop_triangles:
        im, col, em = mt[min(t.material_index, len(mt) - 1)]; tri = []
        for li, vi, nn in zip(t.loops, t.vertices, t.split_normals):
            q = u.data[li].uv if u and im else (0.5, 0.5); k = (vi, tuple(round(x, 2) for x in nn), round(q[0], 4), round(q[1], 4), t.material_index)
            if k not in seen: seen[k] = at; at += 1; w = mw @ d.vertices[vi].co; P.append(w); N.append((nm @ V(nn)).normalized()); UV.append((pics.index(im) if im else -1, q[0] % 1.00001, q[1] % 1.00001)); C.append(col); EM.append(em)
            tri.append(seen[k])
        T.append(tri[::-1] if flip else tri)
    o.evaluated_get(dg).to_mesh_clear()
bpy.data.batch_remove([o for o in bpy.data.objects if o.type == 'MESH' and o not in (A, X)])
print('props', len(T), 'triangles', len(P), 'corners', len(pics), 'pictures', sorted(COUNT.items(), key=lambda q: -q[1])[:22], flush=True)
if os.environ.get('COUNT'): sys.exit()
grid = math.ceil(math.sqrt(len(pics) + 1)); cell = 2048 // max(2, grid); atlas = np.ones((cell * max(2, grid), cell * max(2, grid), 3), np.float32); GW = max(2, grid)
from PIL import Image
for i, im in enumerate(pics):
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3]
    if im.is_float: a = np.where(a < 0.0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - 0.055)
    atlas[i // GW * cell:(i // GW + 1) * cell, i % GW * cell:(i % GW + 1) * cell] = np.asarray(Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255)).resize((cell, cell), Image.LANCZOS), np.float32) / 255
def cellv(i, u, v):
    if i < 0: i, u, v = len(pics), 0.5, 0.5
    e = 1.5 / cell; return ((i % GW + min(1 - e, max(e, u))) / GW, (i // GW + 1 - min(1 - e, max(e, v))) / GW)
puv = np.array([cellv(*q) for q in UV], np.float32) if UV else np.zeros((0, 2), np.float32)
# For the light, the props get their colours through one material reading corner colours and the joint picture
pm = bpy.data.materials.new('props'); pm.use_nodes = True; nt = pm.node_tree; ai = bpy.data.images.new('atlas', atlas.shape[1], atlas.shape[0]); ai.pixels.foreach_set(np.concatenate([atlas[::-1], np.ones(atlas.shape[:2] + (1,), np.float32)], 2).ravel()); ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = ai; ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'base'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(ti.outputs[0], mx.inputs[6]); nt.links.new(ca.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], nt.nodes['Principled BSDF'].inputs['Base Color'])
CELL = 12; PART = {}
for t in T: PART.setdefault((int(P[t[0]].x // CELL), int(P[t[0]].y // CELL)), []).append(t)  # so that only what is in view gets drawn
T = [t for k in sorted(PART) for t in PART[k]]; B = mesh('B', P, T, pm); L = B.data.uv_layers.new(name='UVMap'); idx = np.array(T, np.int32).ravel(); luv = puv[idx].copy(); luv[:, 1] = 1 - luv[:, 1]; L.data.foreach_set('uv', luv.ravel())
base = B.data.color_attributes.new('base', 'FLOAT_COLOR', 'POINT'); base.data.foreach_set('color', np.concatenate([np.array(C, np.float32), np.ones((len(C), 1), np.float32)], 1).ravel()); lit = B.data.color_attributes.new('lit', 'FLOAT_COLOR', 'POINT')

def select(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
QUICK = os.environ.get('QUICK') # no light worked out: only for trying the plan in the game
def strip(r):  # a thin strip is smoothed along its length
    ax = 0 if r.shape[0] > r.shape[1] else 1; n = min(17, r.shape[ax] // 2 * 2 - 1); m = n // 2; q = np.pad(r, [(m, m) if k == ax else (0, 0) for k in range(3)], 'edge'); c = np.cumsum(np.concatenate([np.zeros_like(np.take(q, [0], ax)), q], ax), ax); L_ = r.shape[ax]; r = (np.take(c, range(n, n + L_), ax) - np.take(c, range(0, L_), ax)) / n; return r * 0.5 + r.mean(1 - ax, keepdims=True) * 0.5
KEEP = os.environ.get('KEEP') and os.path.exists(f'{OUT}/{NAME}.bin')
light = None; S2 = 1.0; irr = np.ones((len(P), 3), np.float32)
if inner and not QUICK:
    img = bpy.data.images.new('lm', SIZE, SIZE, float_buffer=True)
    for s in A.material_slots: n = s.material.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = img; n.active = t
    if KEEP: # the light of the last time, with thin strips and everything else done again
        h_ = gzip.decompress(open(f'{OUT}/{NAME}.bin', 'rb').read()); h_ = json.loads(h_[4:4 + struct.unpack('<I', h_[:4])[0]]); a = np.asarray(Image.open(f'{OUT}/{NAME}_light.webp').convert('RGB'), np.float32)[::-1] / 255; a = np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4) * h_['light']; out = np.zeros_like(a)
    else: select(A); sc.render.bake.margin = 2; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); a = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(SIZE, SIZE, 4)[:, :, :3]; out = np.zeros_like(a); print('light map done', time.strftime('%T'), flush=True)
    for i, x, y, w, h, _ in rects:  # smooth away the noise inside each patch, so that nothing leaks across
        r = a[y:y + h, x:x + w]; k = np.array([1, 4, 6, 4, 1], np.float32) / 16; big = np.sort(r.reshape(-1, 3), 0)[int(len(r.reshape(-1, 3)) * 0.998)] if r.size > 60 else r.max((0, 1)); r = np.minimum(r, big + 1e-6); soft = min(w, h) >= 10 and SIZE >= 2048 and NAME in sites.BIG; r = denoise.clean(r) if soft and not KEEP else r; r = strip(r) if min(w, h) < 10 < max(w, h) and SIZE >= 2048 else r; e = np.pad(r, ((2, 2), (2, 2), (0, 0)), 'edge'); r = np.median(np.stack([e[2 + a:2 + a + h, 2 + b:2 + b + w] for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2) if abs(a) + abs(b) < 4]), 0) if min(w, h) > 8 and not soft and not KEEP else r; q = np.pad(r, ((2, 2), (2, 2), (0, 0)), 'edge'); q = sum(k[j] * q[j:j + h] for j in range(5)); q = sum(k[j] * q[:, j:j + w] for j in range(5)); out[y - 2:y + h + 2, x - 2:x + w + 2] = np.pad(q, ((2, 2), (2, 2), (0, 0)), 'edge')
    scale = float(np.quantile(out[out.max(2) > 0], 0.995)); enc = np.clip(out / scale, 0, 1); enc = np.where(enc < 0.0031308, enc * 12.92, 1.055 * np.maximum(enc, 1e-9) ** (1 / 2.4) - 0.055); Image.fromarray(np.uint8(enc[::-1] * 255 + 0.5)).save(f'{OUT}/{NAME}_light.webp', quality=88, method=6)
bake = (lambda **k: None) if QUICK else bpy.ops.object.bake
if QUICK: B.data.color_attributes['lit'].data.foreach_set('color', np.ones(len(P) * 4, np.float32))
if QUICK and inner: enc = np.full((8, 8, 3), 0.6, np.float32); Image.new('RGB', (64, 64), (150, 150, 150)).save(f'{OUT}/{NAME}_light.webp')
sc.render.bake.target = 'VERTEX_COLORS'; B.data.color_attributes.active_color = lit; select(B); sc.cycles.samples = max(48, SPP)
bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); a = np.empty(len(P) * 4, np.float32); B.data.color_attributes['lit'].data.foreach_get('color', a); irr = a.reshape(-1, 4)[:, :3]; print('props done', time.strftime('%T'), flush=True)
em = np.array(EM, np.float32); colr = np.array(C, np.float32) * irr; S2 = float(np.quantile(irr, 0.99)); colr = np.where(em[:, None] > 0, np.array(C, np.float32) * S2, colr) / S2
PANOS = []
if not info.get('open') and NAME in sites.BIG and not QUICK and not (KEEP and h_.get('panos')):  # what shiny floors mirror: a picture from the middle of each of the larger rooms, eight on one sheet
    import plan; shiny = [r for r in plan.ROOMS.values() if not r.get('open') and SURF.get(r['floor'], {}).get('shine', 0) > 0.2]; shiny = sorted(shiny, key=lambda r: -(r['x1'] - r['x0']) * (r['y1'] - r['y0']) * SURF[r['floor']]['shine'])[:8]; PW, PH = 768, 384; sheet = Image.new('RGB', (PW * 2, PH * 4)); sc.view_settings.exposure = -math.log2(scale); sc.render.resolution_x, sc.render.resolution_y = PW, PH; sc.cycles.samples = 12; sc.cycles.use_denoising = True
    cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; o = link(bpy.data.objects.new('c', cam)); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o
    for i, r in enumerate(shiny):
        zz = plan.z(r['lv']); e = ((r['x0'] + r['x1']) / 2, (r['y0'] + r['y1']) / 2, zz + 1.75); o.location = e; f = f'{OUT}/{NAME}_p.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); sheet.paste(Image.open(f).convert('RGB'), (i % 2 * PW, i // 2 * PH)); os.remove(f); h_ = zz + plan.P['L'] * (2 if r.get('tall') else 1) - 0.3; PANOS.append([round(v, 2) for v in (r['x0'], zz, -r['y1'], r['x1'], h_, -r['y0'], e[0], e[2], -e[1])])
    sheet.save(f'{OUT}/{NAME}_pano.webp', quality=84); print('mirrors', [r['id'] for r in shiny], flush=True)
elif KEEP and NAME in sites.BIG: PANOS = h_['panos']
elif not info.get('open') and not QUICK:  # what a shiny floor mirrors: the whole room seen from the middle
    cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; o = link(bpy.data.objects.new('c', cam)); o.location = info['eye']; o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o; sc.render.filepath = f'{OUT}/{NAME}_pano.png'; sc.cycles.samples = 64; bpy.ops.render.render(write_still=True); Image.open(f'{OUT}/{NAME}_pano.png').convert('RGB').save(f'{OUT}/{NAME}_pano.webp', quality=80); os.remove(f'{OUT}/{NAME}_pano.png')
Image.fromarray(np.uint8(np.clip(atlas, 0, 1) * 255)).save(f'{OUT}/{NAME}_props.webp', quality=78, method=6)

# --- The file: a line of JSON, then plain arrays
chunks, pos = [], 0
def put(a):
    global pos; b = a.tobytes(); pad = -len(b) % 4; chunks.append(b + b'\0' * pad); r = [pos, a.size]; pos += len(b) + pad; return r
three = lambda v: (v[0], v[2], -v[1]); UNIT = 180 if NAME.split('_')[0] in sites.BIG else 500  # steps in a metre: the big places need the reach
def flat(which):
    groups = []
    for n in dict.fromkeys(ARCH[i][1] for i in which):
        p, nn, u0, u1, ix = [], [], [], [], []; s = SURF[n]
        for i in which:
            if ARCH[i][1] != n: continue
            q = [V(a) for a in ARCH[i][0]]; m = (q[1] - q[0]).cross(q[2] - q[0]).normalized(); k = len(p); ax = max(range(3), key=lambda j: abs(m[j]))
            for j, a in enumerate(q): p.append(three(a)); nn.append(three(m)); uvw = (a.y, a.z) if ax == 0 else (a.x, a.z) if ax == 1 else (a.x, a.y); u0.append((uvw[0] / s['scale'], uvw[1] / s['scale'])); u1.append(uv1.get(i, [(0, 0)] * 4)[j])
            ix += [k, k + 1, k + 2, k, k + 2, k + 3]
        groups.append(dict(mat=n, **{k: s[k] for k in ('tex', 'col', 'shine', 'ext', 'lift', 'grey')}, pos=put(np.round(np.array(p) * UNIT).astype('<i2')), nor=put(np.round(np.array(nn) * 127).astype('i1')), uv=put(np.array(u0, '<f4')), uv1=put(np.round(np.array(u1) * 65535).astype('<u2')), idx=put(np.array(ix, '<u4' if len(p) > 65535 else '<u2')), big=len(p) > 65535))
    return groups
if NAME in sites.BIG and inner:  # the same brightness in all of the big places, whatever their lamps
    m = enc.max(2); m = np.where(m < 0.04045, m / 12.92, ((m + 0.055) / 1.055) ** 2.4) * scale; k = 0.7 / float(m[m > 0.01].mean()); print('light tuned by', round(k, 2)); scale *= k; S2 *= k
head = dict(name=NAME, unit=UNIT, info=info, arch=flat(inner), ext=flat(outer), light=scale, plight=S2, panos=PANOS)
if len(P): head['props'] = dict(parts=[len(PART[k]) * 3 for k in sorted(PART)], pos=put(np.round(np.array([three(q) for q in P]) * UNIT).astype('<i2')), nor=put(np.round(np.array([three(q) for q in N]) * 127).astype('i1')), uv=put(np.round(puv * 65535).astype('<u2')), col=put(np.round(np.sqrt(np.clip(colr, 0, 1)) * 255).astype('u1')), idx=put(np.diff(np.array(T, '<i4').ravel(), prepend=0).astype('<i4')))
g = [[three(a) for a in q] for q in GLASS]; head.update(glass=g, solid=SOLID, spots=SPOTS, folk=FOLK, signs=SIGNS); j = json.dumps(head, default=float, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
raw = gzip.compress(struct.pack('<I', len(j)) + j + b''.join(chunks), 9); open(f'{OUT}/{NAME}.bin', 'wb').write(raw); print('wrote', NAME, len(raw) // 1000, 'kB', 'light', round(scale, 2), round(S2, 2), flush=True)
if os.environ.get('LOOK'):  # test pictures
    cam = bpy.data.cameras.new('v'); cam.lens = 16; o = link(bpy.data.objects.new('v', cam)); sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = 640, 360; sc.cycles.samples = 24
    for k, (e, t) in enumerate(json.loads(os.environ['LOOK'])): o.location = e; o.rotation_euler = (V(t) - V(e)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/{NAME}_look{k}.png'; bpy.ops.render.render(write_still=True)
