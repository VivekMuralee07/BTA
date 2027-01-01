# Finds which triangles of each vehicle hold glass, from the picture that says what is paint and what is glass. Run after prepare.py. Writes godot/data/glass.json
import json, gzip, struct, pathlib
import numpy as np
from PIL import Image
G = pathlib.Path(__file__).resolve().parents[2] / 'godot'; raw = gzip.decompress((G / 'data/vehicles.bin.gz').read_bytes()); n = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + n]); raw = raw[4 + n:]; out = {}
SILL = dict(car=.84, sedan=.83, suv=.97, police=.97, bus=1.1) # lower than this nothing is a window, though grilles look like one in the picture
LINE = dict(car=(.7, 1.54, 1.6, -2), sedan=(.7, 1.48, 1.6, -1.6), suv=(.85, 1.74, 1.6, -2.1), police=(.85, 1.74, 1.6, -2.1), bus=(.9, 3.05, 5.1, -5.1)) # the part of the body that is seen from inside: from, to, front, back
B = np.array([[a, b, 12 - a - b] for a in range(13) for b in range(13 - a)]) / 12.
for kind, k in head['kinds'].items():
    if k['mat'] == 'painted': continue
    im = np.asarray(Image.open(G / f'tex/guide_{kind}.png').convert('RGB')).astype(float) / 255; H, W = im.shape[:2]; out[kind] = {}
    for part in ('near', 'body'):
        g = head['geos'][k[part]]; N = g['n']
        def s16(q, d): return np.frombuffer(raw, '<u2', N * d, q[0]).reshape(N, d) * np.array(q[2][:d]) + np.array(q[1][:d])
        pos, uv = s16(g['pos'], 3), s16(g['uv'], 2); ix = np.frombuffer(raw, '<u4' if g['wide'] else '<u2', g['ni'], g['idx']).reshape(-1, 3); p = np.einsum('sk,tkd->tsd', B, uv[ix]); px = im[np.clip(((1 - p[..., 1] % 1) * H).astype(int), 0, H - 1), np.clip((p[..., 0] % 1 * W).astype(int), 0, W - 1)]
        at = np.einsum('sk,tkd->tsd', B, pos[ix]); glass = (px[..., 1] * (1 - px[..., 0]) > .35) & (px[..., 2] < .25) & (at[..., 1] > SILL[kind]) & (abs(at[..., 0]) < (1.3 if kind == 'bus' else .88)); t = np.flatnonzero(glass.any(1)); out[kind][part] = t.tolist(); mid = pos[ix].mean(1); hub = np.frombuffer(raw, '<f4', N * 3, g['hub']).reshape(-1, 3)[ix[:, 0], 2] > .5 if 'hub' in g else np.zeros(len(ix), bool); lo, hi, front, back = LINE[kind]; out[kind]['lining'] = np.flatnonzero(~hub & (pos[ix][..., 1].max(1) > lo) & (mid[:, 1] < hi) & (mid[:, 2] < front) & (mid[:, 2] > back)).tolist() if part == 'near' else out[kind]['lining']; q = at[glass]
        print(kind, part, len(ix), 'triangles,', len(t), 'with glass; from', q.min(0).round(2), 'to', q.max(0).round(2), 'all', pos.min(0).round(2), pos.max(0).round(2))
        if part == 'near':
            for y in np.arange(q[:, 1].min(), q[:, 1].max(), .12): r = q[abs(q[:, 1] - y) < .07]; len(r) and print('   y %.2f half %.2f z %.2f..%.2f' % (y, abs(r[:, 0]).max(), r[:, 2].min(), r[:, 2].max()))
(G / 'data/glass.json').write_text(json.dumps(out, separators=(',', ':')))
