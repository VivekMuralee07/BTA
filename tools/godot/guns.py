# The weapons and what lies about to be picked up, in one file for the Godot game. Pistol, rifle and box are
# Poly Haven models (CC0); the rest is put together here from boxes and tubes.
# Usage: python3 -I tools/godot/guns.py <folder with the downloaded models>
import json, sys, os, struct, gzip, math
import numpy as np
from PIL import Image
src = os.path.abspath(sys.argv[1]); out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'godot_guns'); blob = bytearray(); shapes = []
def add(a): 
    at = len(blob); blob.extend(np.ascontiguousarray(a).tobytes()); blob.extend(b'\0' * (-len(blob) % 4)); return at
def put(name, tex, V, N, U, C, I): shapes.append(dict(name=name, tex=tex, n=len(V), ni=len(I), pos=add(V.astype('<f4')), nor=add(N.astype('<f4')), uv=add(U.astype('<f4')), col=add(C.astype('u1')), idx=add(I.astype('<u4'))))
def turn(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def model(name, want, origin=None, along=True, scale=1):
    j = json.load(open(f'{src}/{name}/{name}.gltf')); data = open(f'{src}/{name}/{os.path.basename(j["buffers"][0]["uri"])}', 'rb').read(); T = {5126: ('<f4', 4), 5123: ('<u2', 2), 5125: ('<u4', 4), 5121: ('u1', 1)}; K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t, s = T[a['componentType']]; k = K[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride', s * k) == s * k; return np.frombuffer(data, t, a['count'] * k, o).reshape(-1, k)
    got = {}; at = None
    for n in j['nodes']:
        if 'mesh' not in n: continue
        R = turn(n.get('rotation', [0, 0, 0, 1])); t = np.array(n.get('translation', [0, 0, 0]))
        for p in j['meshes'][n['mesh']]['primitives']:
            A = p['attributes']; V = acc(A['POSITION']) @ R.T + t; N = acc(A['NORMAL']) @ R.T
            if origin and n['name'] == origin: at = (V.min(0) + V.max(0)) / 2
            if want(n['name']): got.setdefault(j['materials'][p['material']]['name'], []).append((V, N, acc(A['TEXCOORD_0']), acc(p['indices']).ravel()))
    at = np.zeros(3) if at is None else at
    for m, l in got.items():
        if 'glass' in m: continue
        o = 0; I = []; 
        for V, N, U, i in l: I.append(i.astype(np.int64) + o); o += len(V)
        V = (np.concatenate([q[0] for q in l]) - at) * scale; N = np.concatenate([q[1] for q in l]); U = np.concatenate([q[2] for q in l])
        if along: V = np.stack([-V[:, 2], V[:, 1], V[:, 0]], 1); N = np.stack([-N[:, 2], N[:, 1], N[:, 0]], 1) # the barrel along +z
        put(name, m, V, N, U, np.full((len(V), 4), 255), np.concatenate(I))
        img = [u['uri'] for u in j['images']]; d = next(u for u in img if os.path.basename(u).startswith(m + '_diff')); a = next(u for u in img if os.path.basename(u).startswith(m + '_arm')); Image.open(f'{src}/{name}/{d}').convert('RGB').resize((512, 512), 3).save(f'{out}/{m}.webp', quality=88); Image.open(f'{src}/{name}/{a}').convert('RGB').resize((256, 256), 3).save(f'{out}/{m}_arm.webp', quality=85)
        print(name, m, len(V), len(np.concatenate(I)) // 3, V.min(0).round(3), V.max(0).round(3))
class Kit: # boxes with softened edges, and tubes
    def __init__(s): s.V, s.N, s.C, s.I = [], [], [], []
    def face(s, P, c, n=None):
        P = np.array(P, float); n = np.cross(P[1] - P[0], P[2] - P[0]) if n is None else n; n = np.array(n, float); n = n / np.linalg.norm(n); o = len(s.V); s.V += list(P); s.N += [n] * len(P) if np.ndim(n) == 1 else list(n); s.C += [c] * len(P); s.I += [i for k in range(1, len(P) - 1) for i in (o, o + k, o + k + 1)]
    def box(s, a, b, c, bev=0.004, tilt=0):
        a, b = np.array(a, float), np.array(b, float); m, h = (a + b) / 2, (b - a) / 2; bev = min(bev, h.min() * 0.6); ct, st = math.cos(tilt), math.sin(tilt); R = lambda p: m + np.array([p[0], p[1] * ct - p[2] * st, p[1] * st + p[2] * ct])
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            for sg in (1, -1):
                q = []
                for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)): e = np.zeros(3); e[ax] = sg * h[ax]; e[u] = su * (h[u] - bev); e[v] = sv * (h[v] - bev); q.append(R(e))
                s.face(q if sg > 0 else q[::-1], c)
                for su in (1, -1): # the slanted strip between two faces
                    e = np.zeros((4, 3)); e[:, ax] = [sg * h[ax], sg * h[ax], sg * (h[ax] - bev), sg * (h[ax] - bev)]; e[:, u] = [su * (h[u] - bev), su * (h[u] - bev), su * h[u], su * h[u]]; e[:, v] = [-(h[v] - bev), h[v] - bev, h[v] - bev, -(h[v] - bev)]; q = [R(x) for x in e]; nn = np.cross(q[1] - q[0], q[2] - q[0]); s.face(q if nn @ (sum(q) / 4 - m) > 0 else q[::-1], tuple(min(255, int(x * 1.25)) for x in c[:3]) + (c[3],))
    def tube(s, p, q, r0, r1, c, k=14, cap=True):
        p, q = np.array(p, float), np.array(q, float); d = q - p; d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); o = len(s.V)
        for i in range(k + 1): a = i / k * 2 * math.pi; n = u * math.cos(a) + v * math.sin(a); s.V += [p + n * r0, q + n * r1]; s.N += [n, n]; s.C += [c, c]
        for i in range(k): a = o + i * 2; s.I += [a, a + 1, a + 3, a, a + 3, a + 2]
        if cap: 
            for e, r, w in ((p, r0, -1), (q, r1, 1)): s.face([e + r * (u * math.cos(w * i / k * 2 * math.pi) + v * math.sin(w * i / k * 2 * math.pi)) for i in range(k)], c, d * w)
    def done(s, name):
        V, N, I = np.array(s.V), np.array(s.N), np.array(s.I).reshape(-1, 3); g = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); bad = (g * N[I[:, 0]]).sum(1) < 0; I[bad] = I[bad][:, [0, 2, 1]]; put(name, '', V, N, np.zeros((len(V), 2)), np.array(s.C), I.ravel()); print(name, len(V), len(I))
# colour, and in the last place how shiny (metal)
STEEL, DARK, GRIP, WOOD, BRASS = (62, 64, 68, 210), (34, 35, 38, 170), (24, 24, 26, 40), (104, 60, 32, 90), (190, 150, 70, 230)
model('service_pistol', lambda n: n.endswith('_a') or n.endswith('loaded') and False, 'service_pistol_trigger_a'); model('bolt_action_rifle_7_62', lambda n: not any(k in n for k in ('bullet', 'bolt_b', 'wrap')), 'bolt_action_rifle_7_62_trigger'); model('ammo_box', lambda n: True, along=False)
k = Kit(); k.box((-0.021, 0.02, -0.14), (0.021, 0.085, 0.17), DARK); k.box((-0.016, 0.083, -0.1), (0.016, 0.094, 0.14), STEEL); k.tube((0, 0.052, 0.17), (0, 0.052, 0.3), 0.012, 0.012, STEEL); k.tube((0, 0.052, 0.27), (0, 0.052, 0.33), 0.017, 0.017, DARK); k.box((-0.015, -0.1, -0.05), (0.015, 0.025, -0.01), GRIP, 0.006, 0.25); k.box((-0.012, -0.16, 0.055), (0.012, 0.03, 0.09), STEEL, 0.003, -0.12); k.box((-0.019, 0.005, 0.17), (0.019, 0.045, 0.24), GRIP, 0.007); k.box((-0.004, 0.05, -0.33), (0.004, 0.06, -0.14), STEEL, 0.002); k.box((-0.01, -0.03, -0.35), (0.01, 0.075, -0.33), DARK, 0.004); k.tube((-0.022, 0.075, 0.08), (-0.045, 0.075, 0.08), 0.006, 0.007, STEEL, 8); k.box((-0.004, 0.094, 0.12), (0.004, 0.108, 0.135), STEEL, 0.001); k.box((-0.01, 0.094, -0.09), (0.01, 0.106, -0.075), STEEL, 0.001); k.done('smg')
k = Kit(); k.tube((0, 0.055, 0.02), (0, 0.055, 0.62), 0.0125, 0.0115, STEEL, 16); k.tube((0, 0.026, 0.05), (0, 0.026, 0.55), 0.0125, 0.0125, STEEL, 16); k.box((-0.021, 0.008, -0.1), (0.021, 0.075, 0.1), DARK, 0.007); k.tube((0, 0.026, 0.26), (0, 0.026, 0.42), 0.024, 0.024, WOOD, 16); k.box((-0.017, -0.055, -0.21), (0.017, 0.03, -0.08), WOOD, 0.012, 0.35); k.box((-0.018, -0.095, -0.45), (0.018, 0.03, -0.18), WOOD, 0.013, 0.12); k.box((-0.019, -0.115, -0.465), (0.019, 0.02, -0.445), GRIP, 0.004); k.box((-0.003, -0.03, -0.03), (0.003, -0.026, 0.05), STEEL, 0.001); k.tube((0, 0.066, 0.6), (0, 0.074, 0.6), 0.003, 0.003, BRASS, 8); k.done('shotgun')
k = Kit(); G, B = (84, 120, 88, 0), (214, 196, 150, 0)
for i, (x, y, a) in enumerate([(-0.045, 0, 1), (0.045, 0, 1), (0, 0.045, 1)]): k.box((x - 0.04, y, -0.08), (x + 0.04, y + 0.042, 0.08), G, 0.003); k.box((x - 0.0415, y - 0.0005, -0.018), (x + 0.0415, y + 0.0435, 0.018), B, 0.002)
k.done('cash')
k = Kit(); W, R = (232, 232, 228, 30), (190, 24, 24, 30); k.box((-0.15, 0, -0.1), (0.15, 0.2, 0.1), W, 0.02); k.box((-0.05, 0.08, -0.103), (0.05, 0.115, 0.103), R, 0.002); k.box((-0.0175, 0.047, -0.104), (0.0175, 0.147, 0.104), R, 0.002); k.tube((-0.05, 0.2, 0), (-0.05, 0.23, 0), 0.006, 0.006, DARK, 8); k.tube((0.05, 0.2, 0), (0.05, 0.23, 0), 0.006, 0.006, DARK, 8); k.box((-0.055, 0.225, -0.008), (0.055, 0.24, 0.008), DARK, 0.003); k.done('medkit')
k = Kit(); T, D, S = (150, 112, 70, 0), (110, 78, 46, 0), (70, 72, 74, 200)
k.box((-0.55, 0.02, -0.32), (0.55, 0.52, 0.32), T, 0.01)
for y in (0.1, 0.27, 0.44): k.box((-0.57, y - 0.012, -0.335), (0.57, y - 0.004, 0.335), D, 0.002)
for x in (-0.42, 0.42): k.box((x - 0.05, 0, -0.35), (x + 0.05, 0.56, 0.35), D, 0.006); k.box((x - 0.02, 0.2, -0.355), (x + 0.02, 0.25, 0.355), S, 0.002)
k.box((-0.05, 0.36, 0.335), (0.05, 0.47, 0.36), S, 0.004); k.done('crate')
k = Kit(); N1, N2 = (28, 32, 30, 20), (60, 64, 60, 60); k.tube((-0.28, 0.14, 0), (0.28, 0.14, 0), 0.14, 0.14, N1, 18); k.box((-0.2, 0.275, -0.02), (0.2, 0.29, 0.02), N2, 0.003); k.tube((-0.12, 0.27, 0.06), (-0.07, 0.36, 0.02), 0.01, 0.01, N2, 8); k.tube((0.12, 0.27, 0.06), (0.07, 0.36, 0.02), 0.01, 0.01, N2, 8); k.tube((-0.07, 0.36, 0.02), (0.07, 0.36, 0.02), 0.011, 0.011, N2, 8); k.done('bag')
head = json.dumps(dict(shapes=shapes)).encode(); head += b' ' * (-len(head) % 4); raw = struct.pack('<I', len(head)) + head + bytes(blob); gzip.GzipFile(f'{out}/guns.bin.gz', 'wb', 9, mtime=0).write(raw); print(len(raw))
