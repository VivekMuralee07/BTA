"""The six big places of the campaign: a palace, a private army's base, a dock, a hill hotel, a laboratory and an old fort.
All invented. Each is two files: the buildings with their baked light (name) and the grounds in plain sunlight (name_out).
Used by venue.py. x to the right and y inwards as seen from the gate, metres."""
import math, plan, rooms, rooms2
from rooms import WOOD, DARK, CREAM, STEEL, BLACK, BRASS
from plan import room, door, stairs2, pt, yard, build, info, z, PTS, solidl, fencel, roundl, P, TREES, CAMS, CARS, rects
BIG = ('palace', 'base', 'port', 'hotel', 'lab', 'fort')
def setup(g):
    plan.setup(vars(rooms)); globals().update({k: v for k, v in list(vars(rooms2).items()) + list(vars(rooms).items()) + list(g.items()) if not k.startswith('__') and k not in globals()})
def start(L, **k): plan.clear(); P.clear(); P.update(L=L, **k); rooms.UP = L; rooms2.UP = L
# --- Furniture that knows its storey
def M(name, x, y, face=0, lv=0, r=0, h=0.9, up=0.0, **k):
    model(name, x, y, z(lv) + up, face, **k)
    if r: roundl(x, y, r, h, lv)
def at(x, y, face, zz, fn): moved(fn, x, y, zz, face)
def foot(x, y, face, w, d, h, lv):  # what is solid: w across, d deep
    c = abs(math.cos(math.radians(face))) > 0.7; dx, dy = (w / 2, d / 2) if c else (d / 2, w / 2); solidl(x - dx, y - dy, x + dx, y + dy, h, lv)
def sofas(x, y, face=0, lv=0, table=True):
    a = math.radians(face); s, c = math.sin(a), math.cos(a); M('Sofa_01', x, y, face, lv); foot(x, y, face, 2.1, 0.9, 0.8, lv)
    if table: tx, ty = x + s * 1.35, y - c * 1.35; M('modern_coffee_table_01', tx, ty, face, lv); foot(tx, ty, face, 1.1, 0.6, 0.45, lv)
    spot('sit', x + s * 0.1, y - c * 0.1, face, lv=lv)
def diner(w=(0.3, 0.17, 0.1), c=(0.62, 0.5, 0.36)):  # a dining chair that costs little: it looks towards -y
    [pbox(a * 0.2 - 0.018, b * 0.2 - 0.018, 0, a * 0.2 + 0.018, b * 0.2 + 0.018, 0.44 if b < 0 else 0.98, w) for a in (-1, 1) for b in (-1, 1)]; pbox(-0.225, -0.225, 0.4, 0.225, 0.225, 0.45, w); pbox(-0.2, -0.21, 0.45, 0.2, 0.18, 0.49, c); pbox(-0.19, 0.185, 0.6, 0.19, 0.215, 0.9, c); pbox(-0.22, 0.18, 0.92, 0.22, 0.222, 1.0, w)
def chair(x, y, face, lv=0, n=None): M(n, x, y, face, lv) if n else at(x, y, face, z(lv), diner); spot('sit', x, y, face, lv=lv)
def bottles(x, y, zz):  # five bottles in a row
    for i in range(5): h = 0.2 + 0.03 * (i % 3); c = ((0.1, 0.22, 0.1), (0.36, 0.17, 0.06), (0.14, 0.05, 0.05), (0.5, 0.42, 0.22), (0.08, 0.14, 0.2))[(i + int(x * 7)) % 5]; pcyl(x - 0.24 + i * 0.12, y, zz, zz + h, 0.036, c, 7); pcyl(x - 0.24 + i * 0.12, y, zz + h, zz + h + 0.1, 0.014, c, 5)
def dining_(x, y, n, lv=0, col=(0.35, 0.2, 0.12), cloth=True):  # a long table along y
    l = n * 0.75; pbox(x - 0.55, y - l / 2, z(lv) + 0.72, x + 0.55, y + l / 2, z(lv) + 0.77, (0.93, 0.9, 0.85) if cloth else col); [pbox(x + a * 0.45 - 0.04, y + b * (l / 2 - 0.15) - 0.04, z(lv), x + a * 0.45 + 0.04, y + b * (l / 2 - 0.15) + 0.04, z(lv) + 0.72, col) for a in (-1, 1) for b in (-1, 1)]
    for i in range(n): yy = y - l / 2 + (i + 0.5) * 0.75; [chair(x + s * 0.85, yy, -90 * s, lv) for s in (-1, 1)]; [pcyl(x + s * 0.33, yy, z(lv) + 0.77, z(lv) + 0.785, 0.12, (0.96, 0.96, 0.94), 12) for s in (-1, 1)]
    solidl(x - 0.75, y - l / 2, x + 0.75, y + l / 2, 0.8, lv)
def books(x0, x1, y, face=0, lv=0, h=2.6, wood=DARK):  # shelves of books against a wall; x0..x1 along it
    w = x1 - x0; cx, cy = (x0 + x1) / 2, y
    def f():
        pbox(-w / 2, 0.02, 0, w / 2, 0.04, h, wood); [pbox(-w / 2 + i * w / max(1, round(w / 1.1)) - 0.02, -0.28, 0, -w / 2 + i * w / max(1, round(w / 1.1)) + 0.02, 0.02, h, wood) for i in range(max(1, round(w / 1.1)) + 1)]; rows = int(h / 0.42)
        for k in range(rows + 1):
            zz = k * h / rows; pbox(-w / 2, -0.28, zz - 0.015, w / 2, 0.02, zz + 0.015, wood)
            if k < rows:
                u = -w / 2 + 0.05
                while u < w / 2 - 0.3: q = R.uniform(0.25, 0.6); hh = R.uniform(0.24, 0.33); pbox(u, -0.22, zz + 0.015, min(u + q, w / 2 - 0.04), 0.0, zz + hh, R.choice(((0.45, 0.15, 0.1), (0.15, 0.25, 0.35), (0.5, 0.38, 0.18), (0.2, 0.32, 0.2), (0.6, 0.55, 0.45)))); u += q + R.uniform(0.02, 0.15)
    at(cx, cy, face, z(lv), f); a = math.radians(face); foot(cx + math.sin(a) * 0.12, cy - math.cos(a) * 0.12, face, w, 0.36, 2, lv)
def shelf(cx, cy, w, face=0, lv=0, h=2.1):  # steel shelves with boxes
    def f():
        for k in range(4): zz = 0.15 + k * 0.6; pbox(-w / 2, -0.28, zz - 0.02, w / 2, 0.28, zz, STEEL); u = -w / 2 + 0.1; [None for _ in ()]; n = int(w / 0.6); [pbox(-w / 2 + i * w / n + 0.05, -0.2, zz, -w / 2 + i * w / n + 0.05 + R.uniform(0.25, 0.42), 0.18, zz + R.uniform(0.2, 0.42), R.choice(((0.6, 0.45, 0.28), (0.5, 0.36, 0.22), (0.3, 0.4, 0.5), (0.75, 0.72, 0.65)))) for i in range(n) if k < 3 or R.random() < 0.6]
        [pbox(a * w / 2 - 0.025, b * 0.27 - 0.025, 0, a * w / 2 + 0.025, b * 0.27 + 0.025, h, STEEL) for a in (-1, 1) for b in (-1, 1)]
    at(cx, cy, face, z(lv), f); foot(cx, cy, face, w, 0.6, 2, lv)
def hide(kind, x, y, face=0, lv=0):  # something big enough for a person to vanish in
    def f():
        if kind == 'wardrobe': pbox(-0.75, -0.32, 0.05, 0.75, 0.32, 2.15, WOOD); [pbox(s * 0.37 - 0.35, -0.34, 0.12, s * 0.37 + 0.35, -0.32, 2.08, (0.5, 0.33, 0.2)) for s in (-1, 1)]; [pbox(s * 0.06 - 0.015, -0.37, 1.0, s * 0.06 + 0.015, -0.34, 1.25, BRASS) for s in (-1, 1)]; pbox(-0.8, -0.37, 2.15, 0.8, 0.35, 2.23, DARK)
        elif kind == 'crate': pbox(-0.8, -0.5, 0.06, 0.8, 0.5, 0.86, (0.36, 0.4, 0.26)); pbox(-0.83, -0.53, 0.86, 0.83, 0.53, 0.95, (0.3, 0.34, 0.22)); [pbox(s * 0.55 - 0.05, -0.53, 0.05, s * 0.55 + 0.05, 0.53, 0.97, (0.22, 0.24, 0.17)) for s in (-1, 1)]
        elif kind == 'hamper': pbox(-0.6, -0.42, 0.12, 0.6, 0.42, 0.95, (0.88, 0.86, 0.8)); pbox(-0.64, -0.46, 0.9, 0.64, 0.46, 0.98, STEEL); [pcyl(a * 0.5, b * 0.34, 0, 0.12, 0.06, BLACK, 10) for a in (-1, 1) for b in (-1, 1)]; pbox(-0.5, -0.32, 0.95, 0.4, 0.3, 1.04, (0.95, 0.94, 0.92))
        elif kind == 'freezer': pbox(-0.85, -0.4, 0.05, 0.85, 0.4, 0.88, (0.9, 0.92, 0.94)); pbox(-0.87, -0.42, 0.88, 0.87, 0.42, 0.96, (0.75, 0.8, 0.84)); pbox(-0.2, -0.45, 0.82, 0.2, -0.42, 0.86, STEEL)
        else: pbox(-0.8, -0.5, 0.1, 0.8, 0.5, 1.1, (0.12, 0.32, 0.2)); pbox(-0.84, -0.54, 1.1, 0.84, 0.54, 1.2, (0.08, 0.2, 0.13))
    d = dict(wardrobe=0.66).get(kind, 0.95); at(x, y, face, z(lv), f); foot(x, y, face, 1.7, d, 1.0 if kind != 'wardrobe' else 2.2, lv); spot('hide', x, y, face, lv=lv, box=kind)
def lockers(x, y, n, face=0, lv=0, c=(0.35, 0.42, 0.45)):
    w = n * 0.45; at(x, y, face, z(lv), lambda: (pbox(-w / 2, -0.24, 0.05, w / 2, 0.24, 1.95, c), [pbox(-w / 2 + i * 0.45 + 0.02, -0.255, 0.1, -w / 2 + (i + 1) * 0.45 - 0.02, -0.24, 1.9, tuple(v * 1.15 for v in c)) for i in range(n)], [pbox(-w / 2 + i * 0.45 + 0.34, -0.27, 0.95, -w / 2 + i * 0.45 + 0.37, -0.255, 1.1, BLACK) for i in range(n)])); foot(x, y, face, w, 0.5, 2.2, lv)
def desk_(x, y, face=0, lv=0, wood=True):  # you sit behind it, looking the way it faces
    a = math.radians(face); s, c = math.sin(a), math.cos(a); m = DARK if wood else (0.6, 0.62, 0.64)
    def f(): pbox(-0.95, -0.42, 0.74, 0.95, 0.42, 0.79, m if wood else (0.8, 0.8, 0.78)); [pbox(q * 0.7 - 0.22, -0.36, 0, q * 0.7 + 0.22, 0.38, 0.74, m) for q in (-1, 1)]; pbox(-0.5, -0.38, 0.25, 0.5, -0.34, 0.74, m); pbox(0.15, -0.1, 0.79, 0.6, 0.2, 0.8, (0.93, 0.92, 0.88)); pcyl(-0.7, -0.15, 0.79, 0.81, 0.09, BRASS, 12); pcyl(-0.7, -0.15, 0.81, 1.12, 0.012, BRASS, 8); pcyl(-0.7, -0.15, 1.08, 1.24, 0.13, (0.15, 0.4, 0.25), 14, 0.07)
    at(x, y, face, z(lv), f); M('classic_laptop', x, y, face + 180, lv, up=0.79); foot(x, y, face, 1.9, 0.84, 0.8, lv); chair(x - s * 0.75, y + c * 0.75, face, lv, 'modern_arm_chair_01')
def screens(x, y, n, face=0, lv=0, c=(0.12, 0.4, 0.5)):  # a control desk: a row of screens; you stand in front looking at them
    w = n * 0.8
    def f(): pbox(-w / 2, -0.35, 0, w / 2, 0.35, 0.78, (0.2, 0.22, 0.25)); [(pbox(-w / 2 + i * 0.8 + 0.06, 0.16, 0.9, -w / 2 + i * 0.8 + 0.74, 0.2, 1.32, BLACK), pbox(-w / 2 + i * 0.8 + 0.09, 0.15, 0.93, -w / 2 + i * 0.8 + 0.71, 0.16, 1.29, tuple(v * (0.7 + 0.3 * (i * 7 % 3)) for v in c), 1.6), pbox(-w / 2 + i * 0.8 + 0.2, -0.2, 0.78, -w / 2 + i * 0.8 + 0.6, 0, 0.8, (0.1, 0.1, 0.11))) for i in range(n)]
    at(x, y, face, z(lv), f); foot(x, y, face, w, 0.72, 1.2, lv)
def racks(x, y, n, face=0, lv=0):  # computers in cupboards, with little lights
    w = n * 0.7
    def f(): pbox(-w / 2, -0.45, 0, w / 2, 0.45, 2.1, (0.09, 0.1, 0.12)); [pbox(-w / 2 + i * 0.7 + 0.05, -0.46, 0.1, -w / 2 + i * 0.7 + 0.65, -0.45, 2.02, (0.05, 0.055, 0.07)) for i in range(n)]; [pbox(-w / 2 + i * 0.7 + 0.1 + 0.09 * j, -0.468, 0.3 + k * 0.28, -w / 2 + i * 0.7 + 0.13 + 0.09 * j, -0.46, 0.33 + k * 0.28, R.choice(((0.1, 1, 0.4), (0.2, 0.6, 1), (1, 0.6, 0.1))), 6) for i in range(n) for k in range(6) for j in range(3)]
    at(x, y, face, z(lv), f); foot(x, y, face, w, 0.92, 2.2, lv)
def bunk(x, y, face=0, lv=0, c=(0.3, 0.35, 0.24)):
    def f(): [pbox(a * 0.45 - 0.03, b * 0.97 - 0.03, 0, a * 0.45 + 0.03, b * 0.97 + 0.03, 1.8, STEEL) for a in (-1, 1) for b in (-1, 1)]; [(pbox(-0.45, -0.97, q, 0.45, 0.97, q + 0.16, c), pbox(-0.35, 0.6, q + 0.16, 0.35, 0.93, q + 0.26, (0.85, 0.84, 0.78))) for q in (0.35, 1.3)]
    at(x, y, face, z(lv), f); foot(x, y, face, 0.96, 2.0, 1.5, lv); spot('hide', x, y, face, lv=lv, box='bed') if False else None
def labbench(x, y, w, face=0, lv=0):
    def f():
        pbox(-w / 2, -0.4, 0, w / 2, 0.4, 0.86, (0.82, 0.85, 0.87)); pbox(-w / 2 - 0.03, -0.43, 0.86, w / 2 + 0.03, 0.43, 0.9, (0.2, 0.22, 0.24)); u = -w / 2 + 0.25
        while u < w / 2 - 0.2: c = R.choice(((0.2, 0.6, 0.75), (0.85, 0.5, 0.15), (0.35, 0.7, 0.35), (0.85, 0.87, 0.9))); hh = R.uniform(0.12, 0.34); pcyl(u, R.uniform(-0.2, 0.2), 0.9, 0.9 + hh, R.uniform(0.04, 0.08), c, 12, 0.03); u += R.uniform(0.2, 0.5)
    at(x, y, face, z(lv), f); foot(x, y, face, w, 0.86, 0.95, lv)
def plant(x, y, lv=0, want=1.7, n='potted_plant_02'): M(n, x, y, 37 * x, lv, 0.35, 1, want=want)
def pillar(x, y, h, r=0.32, lv=0, c=(0.88, 0.84, 0.74)): pcyl(x, y, z(lv), z(lv) + 0.25, r * 1.4, c, 20); pcyl(x, y, z(lv) + 0.25, z(lv) + h - 0.35, r, c, 20, r * 0.88); pcyl(x, y, z(lv) + h - 0.35, z(lv) + h, r * 0.95, c, 20, r * 1.5); roundl(x, y, r * 1.2, 5, lv)
def bar(x0, x1, y, lv=0, front=1):  # a drinks bar along x; the barman stands behind (further in when front is 1)
    pbox(x0, y - 0.3, z(lv), x1, y + 0.3, z(lv) + 1.05, WOOD); pbox(x0 - 0.06, y - 0.38, z(lv) + 1.05, x1 + 0.06, y + 0.36, z(lv) + 1.11, DARK); solidl(x0, y - 0.35, x1, y + 0.35, 1.1, lv); b = y + 1.55 * front; pbox(x0, b - 0.18, z(lv), x1, b + 0.18, z(lv) + 0.95, WOOD); [pbox(x0, b - 0.15, z(lv) + q, x1, b + 0.15, z(lv) + q + 0.03, DARK) for q in (1.4, 1.85)]; solidl(x0, b - 0.2, x1, b + 0.2, 2, lv)
    for k in range(int((x1 - x0) / 0.62)): [bottles(x0 + 0.35 + k * 0.62, b, z(lv) + q) for q in (0.95, 1.43)]
    [M('bar_chair_round_01', x0 + 0.5 + i * 1.05, y - 0.85 * front, 0, lv, 0.2, 0.7) for i in range(int((x1 - x0) / 1.05))]
def rug(x0, y0, x1, y1, lv=0, c=(0.5, 0.1, 0.09)): flat(x0, y0, x1, y1, c, z=z(lv) + 0.012)
def boxes(x, y, n=4, lv=0):
    for i in range(n): M('cardboard_box_01', x + R.uniform(-0.35, 0.35) + (i % 2) * 0.5, y + (i // 2 % 2) * 0.5, R.uniform(0, 90), lv, up=(i // 4) * 0.38)
    solidl(x - 0.5, y - 0.4, x + 1.0, y + 0.9, 0.7, lv)
def drum(x, y, lv=0, c=(0.7, 0.16, 0.1)): pcyl(x, y, z(lv), z(lv) + 0.9, 0.3, c, 18); [pcyl(x, y, z(lv) + q, z(lv) + q + 0.03, 0.315, c, 18) for q in (0.28, 0.58)]; roundl(x, y, 0.32, 0.95, lv)
def cam(x, y, zz, face, lv=0): CAMS.append([x, -y, round(z(lv) + zz, 2), round(math.radians(face), 3), lv])
def bath(x, y, face, lv): at(x, y, face, z(lv), lambda: (pbox(-0.42, -0.9, 0, 0.42, 0.9, 0.55, (0.93, 0.93, 0.92)), pbox(-0.33, -0.8, 0.4, 0.33, 0.8, 0.565, (0.55, 0.75, 0.8)), pcyl(0, 0.82, 0.55, 0.85, 0.02, STEEL, 8))); foot(x, y, face, 0.86, 1.8, 0.6, lv)
def basin(x, y, face, lv): at(x, y, face, z(lv), lambda: (pbox(-0.6, -0.25, 0.75, 0.6, 0.27, 0.87, (0.93, 0.93, 0.92)), pbox(-0.55, -0.2, 0, 0.55, 0.25, 0.75, WOOD), pcyl(0, 0, 0.872, 0.88, 0.17, (0.7, 0.75, 0.78), 16), pbox(-0.5, 0.24, 1.15, 0.5, 0.26, 2.0, (0.75, 0.82, 0.86)))); foot(x, y, face, 1.2, 0.55, 0.9, lv)
def common_surfs(wall=(0.93, 0.9, 0.84), out=(0.95, 0.9, 0.78), outtex='white_plaster_02', lift=1.35):
    surf('white', 'white_plaster_02', 4, (0.93, 0.92, 0.89), lift=1.7, grey=0.6); surf('ceil', 'white_plaster_02', 5, (0.95, 0.94, 0.91), lift=1.75, grey=0.6); surf('cream', 'white_plaster_02', 4, wall, lift=1.6, grey=0.5); surf('frame', 'wood_table_001', 1.2, (0.75, 0.6, 0.5), shine=0.1); surf('tread', 'marble_01', 1.4, (0.95, 0.9, 0.84), shine=0.4, lift=1.4, grey=0.3)
    surf('marble', 'marble_01', 1.8, (1.0, 0.97, 0.92), shine=0.8, lift=1.5, grey=0.3); surf('check', 'large_floor_tiles_02', 2.2, (0.95, 0.9, 0.85), shine=0.6, lift=1.3); surf('wood', 'herringbone_parquet', 1.8, (1.1, 0.95, 0.8), shine=0.3); surf('tiles', 'interior_tiles', 1.4, (1, 1, 1), shine=0.4); surf('conc', 'concrete_floor_worn_02', 3.2, (1.1, 1.1, 1.08), shine=0.08); surf('cupboard', 'white_plaster_02', 3, (0.82, 0.8, 0.74), lift=1.5, grey=0.5); surf('counter', 'marble_01', 1.4, (0.55, 0.54, 0.52), shine=0.4); surf('panel', 'wooden_panels', 1.8, (0.85, 0.7, 0.55), shine=0.1)
    surf('xwall', outtex, 3.2, out, ext=True, lift=lift, grey=0.4); surf('xtrim', 'white_plaster_02', 3, (1.0, 0.93, 0.8), ext=True, lift=2.3, grey=0.5); surf('xroof', 'terracotta_floor_tiles', 2.4, (0.95, 0.85, 0.75), ext=True); surf('xpave', 'concrete_pavement', 3, (1.05, 1.0, 0.92), ext=True); surf('xstone', 'plastered_wall_04', 3, (1, 1, 1), ext=True); surf('xrail', 'white_plaster_02', 3, (0.07, 0.075, 0.08), ext=True, lift=2, grey=1)
def ground_surfs(): surf('grass', 'aerial_grass_rock', 7, (0.62, 0.82, 0.42), ext=True, lift=1.3); surf('gravel', 'concrete_pavement', 3.4, (1.05, 0.98, 0.86), ext=True, lift=1.2); surf('asph', 'asphalt_02', 5, (0.9, 0.9, 0.92), ext=True); surf('gwall', 'plastered_wall_02', 3, (1.0, 0.94, 0.8), ext=True, lift=1.2); surf('gtrim', 'white_plaster_02', 3, (0.95, 0.93, 0.86), ext=True, lift=1.4, grey=0.5); surf('hedge', 'aerial_grass_rock', 1.6, (0.3, 0.55, 0.2), ext=True, lift=1.15); surf('gconc', 'concrete_wall_008', 3, (0.95, 0.95, 0.94), ext=True, lift=1.2); surf('gwood', 'roof_planks', 2, (1.1, 0.95, 0.8), ext=True); surf('groof', 'terracotta_floor_tiles', 2, (0.95, 0.85, 0.75), ext=True)
def lawn(x0, y0, x1, y1, m='grass', zz=0.05, holes=()):
    for q in rects((x0, y0, x1, y1), holes): plan.up(q, zz, m)
def wallline(x0, y0, x1, y1, h=2.8, m='gwall', t=0.18, cap='gtrim'):
    a, b, c, d = min(x0, x1) - t, min(y0, y1) - t, max(x0, x1) + t, max(y0, y1) + t; slab(a, b, -0.6, c, d, h, m, 'ud'); slab(a - 0.06, b - 0.06, h, c + 0.06, d + 0.06, h + 0.12, cap); solidl(a, b, c, d, h, 0)
def hedge(x0, y0, x1, y1, h=1.25): slab(x0, y0, 0, x1, y1, h, 'hedge', 'd'); solidl(x0, y0, x1, y1, h, 0)
def hut(x, y, w=2.6, d=2.6, face=0): slab(x - w / 2, y - d / 2, 0, x + w / 2, y + d / 2, 1.0, 'gwall', 'd'); [slab(x + a * (w / 2 - 0.1) - 0.1, y + b * (d / 2 - 0.1) - 0.1, 1.0, x + a * (w / 2 - 0.1) + 0.1, y + b * (d / 2 - 0.1) + 0.1, 2.4, 'gtrim', 'ud') for a in (-1, 1) for b in (-1, 1)]; slab(x - w / 2 - 0.3, y - d / 2 - 0.3, 2.4, x + w / 2 + 0.3, y + d / 2 + 0.3, 2.6, 'groof'); solidl(x - w / 2, y - d / 2, x + w / 2, y + d / 2, 2.6, 0)
def shed(x0, y0, x1, y1, h=2.7, side='s', m='gwall', gap=1.8, roof='groof'):  # a small open building with one doorway
    t = 0.2; mx, my = (x0 + x1) / 2, (y0 + y1) / 2; plan.up((x0, y0, x1, y1), 0.07, 'gravel')
    for k, (a, b, c, d) in dict(s=(x0, y0, x1, y0 + t), n=(x0, y1 - t, x1, y1), w=(x0, y0, x0 + t, y1), e=(x1 - t, y0, x1, y1)).items():
        L_ = [(a, b, c, d)] if k != side else ([(a, b, mx - gap / 2, d), (mx + gap / 2, b, c, d)] if k in 'ns' else [(a, b, c, my - gap / 2), (a, my + gap / 2, c, d)])
        for q in L_: slab(q[0], q[1], 0, q[2], q[3], h, m, 'ud'); solidl(*q, h, 0)
    slab(x0 - 0.35, y0 - 0.35, h, x1 + 0.35, y1 + 0.35, h + 0.18, roof)
def compound(W, D, gates, h=2.8, m='gwall', house=(), drive='gravel', front=12):
    """The wall all round with its openings: (side, middle, width)"""
    HOUSE[:] = house; lawn(-W - 3, -2, W + 3, D + 3, holes=house); lawn(-3.6, -front - 1.5, 3.6, -2, drive, 0.055)
    for side, c, u0, u1, ax in (('s', 0, -W, W, 'x'), ('n', D, -W, W, 'x'), ('w', -W, 0, D, 'y'), ('e', W, 0, D, 'y')):
        for a, b in plan.cut(u0, u1, [(g[1] - g[2] / 2, g[1] + g[2] / 2) for g in gates if g[0] == side]): wallline(*((a, c, b, c) if ax == 'x' else (c, a, c, b)), h, m)
        for g in gates:
            if g[0] == side: [slab(*(((q - 0.35, c - 0.35, 0, q + 0.35, c + 0.35, h + 0.7)) if ax == 'x' else ((c - 0.35, q - 0.35, 0, c + 0.35, q + 0.35, h + 0.7))), m, 'd') for q in (g[1] - g[2] / 2 - 0.2, g[1] + g[2] / 2 + 0.2)]
def pond(x, y, r, tiers=2, col=(0.8, 0.77, 0.7)):
    pcyl(x, y, 0, 0.55, r, col, 32); pcyl(x, y, 0.55, 0.57, r - 0.3, (0.2, 0.42, 0.45), 32); [(pcyl(x, y, 0.5 + k * 0.7, 1.2 + k * 0.7, 0.22 - k * 0.05, col, 14), pcyl(x, y, 1.15 + k * 0.7, 1.3 + k * 0.7, 0.4, col, 20, r * 0.42 / (k + 1))) for k in range(tiers)]; roundl(x, y, r + 0.05, 0.8, 0)
def light_(x, y, h=3.4): pcyl(x, y, 0, h, 0.05, (0.12, 0.13, 0.14), 8); pcyl(x, y, h, h + 0.35, 0.16, (1, 0.93, 0.75), 10, emit=2); roundl(x, y, 0.08, 2, 0)
def generator(x, y, face=0): at(x, y, face, 0, lambda: (pbox(-1.3, -0.6, 0.15, 1.3, 0.6, 1.5, (0.75, 0.6, 0.12)), pbox(-1.35, -0.65, 0, 1.35, 0.65, 0.15, BLACK), [pbox(-1.1 + i * 0.25, -0.62, 0.5, -0.95 + i * 0.25, -0.6, 1.2, (0.2, 0.2, 0.2)) for i in range(6)], pcyl(0.9, 0, 1.5, 2.0, 0.06, STEEL, 10), pbox(0.65, -0.64, 0.6, 1.15, -0.6, 1.2, (0.3, 0.32, 0.34)))); foot(x, y, face, 2.7, 1.3, 1.6, 0)
def dome(x, y, zz, r, m='xroof', n=12):
    prof = [(1.0, 0), (1.08, 0.3), (0.95, 0.65), (0.6, 1.0), (0.2, 1.25), (0.05, 1.7)]
    for (a, h), (b, g) in zip(prof, prof[1:]):
        for i in range(n): t, u = i * 6.2832 / n, (i + 1) * 6.2832 / n; q = lambda k, r_, hh: (x + math.cos(k) * r * r_, y + math.sin(k) * r * r_, zz + r * hh); quad([q(t, a, h), q(u, a, h), q(u, b, g), q(t, b, g)], m)
def trees(*L): TREES.extend([[x, -y, s, k] for x, y, s, k in L])

def dress(): ornate.dress(plan.ROOMS, PTS, bigger.inside)
def fill(): ornate.fill(*bigger.SIZE, PTS, CARS, bigger.inside, [tuple(v * bigger.K for v in h) for h in HOUSE], NAME.split('_')[0] in ('palace', 'hotel', 'lab'))
HOUSE = []
import sites1, sites2, bigger, ornate
def all_(g):
    setup(g); [m.setup(globals()) for m in (sites1, sites2)]; bigger.setup({**vars(plan), **globals()}); ornate.setup({**vars(plan), **globals(), 'plan_cut': plan.cut}); globals()['together'] = sites1.together = sites2.together = bigger.together; import sites; bigger.install(sites, sites1, sites2); return {**sites1.SITES, **sites2.SITES}
