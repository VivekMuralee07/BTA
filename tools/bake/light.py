"""Bakes the light of the town into public/tex:
  grid.webp   seen from above, 1 m a pixel. Red: street lamps. Green: light from shops. Blue: how much sky the ground sees.
  sky_*.webp, env_*.webp   evening, night and rain, from Poly Haven skies (CC0)
Usage: python3 -I tools/bake/light.py <folder with the 2k .hdr files>      Needs: numpy, pillow"""
import json, os, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(Path(__file__).resolve().parent))
from hdr import read
BIG = os.environ.get('BIG'); TEX = ROOT / ('assets/godot_tex' if BIG else 'public/tex'); D = json.loads((ROOT / ('godot/data/map.json' if BIG else 'public/map/indiranagar.json')).read_text())

def grid():
    X0, Z0, W, H = -620, -1720, 1440, 2340; high = Image.new('F', (W, H)); g = ImageDraw.Draw(high); trees = np.zeros((H, W), np.float32); shop = np.zeros((H, W), np.float32)
    P = lambda l: [(l[i] / 100 - X0, l[i + 1] / 100 - Z0) for i in range(0, len(l), 2)]
    for t in D['tiles']:
        for b in t['build']: g.polygon(P(b['p']), fill=b['f'] * 3.2 + 1)
        for c, *l in t['wall']: g.line(P(l), fill=1.6, width=1)
    A = np.asarray(high, np.float32)
    def splat(to, x, z, r, f):
        i0, i1, j0, j1 = int(max(0, x - r)), int(min(W, x + r + 1)), int(max(0, z - r)), int(min(H, z + r + 1))
        if i1 <= i0 or j1 <= j0: return None
        jj, ii = np.mgrid[j0:j1, i0:i1]; d = np.hypot(ii + .5 - x, jj + .5 - z); v = f(d); open_ = np.ones_like(d, bool)
        for k in np.linspace(.12, .94, 11): open_ &= A[np.clip((z + (jj + .5 - z) * k).astype(int), 0, H - 1), np.clip((x + (ii + .5 - x) * k).astype(int), 0, W - 1)] < 3
        to[j0:j1, i0:i1] += v * open_
    for t in D['tiles']:
        for x, z, s, *_ in t['tree']:
            x, z = x / 100 - X0, z / 100 - Z0; r = 4.5 * s; i0, i1, j0, j1 = int(max(0, x - r)), int(min(W, x + r + 1)), int(max(0, z - r)), int(min(H, z + r + 1))
            if i1 > i0 and j1 > j0: jj, ii = np.mgrid[j0:j1, i0:i1]; trees[j0:j1, i0:i1] = np.maximum(trees[j0:j1, i0:i1], np.clip(1 - np.hypot(ii - x, jj - z) / r, 0, 1) ** .7 * .42)
    # Sky: in sixteen directions, how high the roofs reach above the horizon
    seen = np.zeros((H, W), np.float32)
    for a in np.arange(16) / 16 * 2 * np.pi:
        top = np.zeros((H, W), np.float32)
        for d in (1, 2, 3, 4.5, 6.5, 9, 13, 18, 26, 38):
            dx, dz = int(round(np.cos(a) * d)), int(round(np.sin(a) * d)); q = np.zeros_like(A); q[max(0, dz):H + min(0, dz), max(0, dx):W + min(0, dx)] = A[max(0, -dz):H + min(0, -dz), max(0, -dx):W + min(0, -dx)]; top = np.maximum(top, q / d)
        seen += 1 / (1 + top ** 2) / 16
    seen *= 1 - trees
    lamp = np.zeros((H, W), np.float32)
    for _, *run in D['poles']:
        for x, z, yaw in run: splat(lamp, x / 100 + np.sin(yaw) * 1.95 - X0, z / 100 + np.cos(yaw) * 1.95 - Z0, 26, lambda d: (36 / (36 + d * d)) ** 1.5)
    for t in D['tiles']:
        for b in t['build']:
            if not b['k']: continue
            p = P(b['p']); n = len(p)
            for i in range(n):
                if b['e'][i] != 1: continue
                (ax, az), (bx, bz) = p[i], p[(i + 1) % n]; L = np.hypot(bx - ax, bz - az)
                if L < 2: continue
                nx, nz = (bz - az) / L, -(bx - ax) / L
                for k in range(max(1, round(L / 3.2))): f = (k + .5) / max(1, round(L / 3.2)); splat(shop, ax + (bx - ax) * f + nx * 1.6, az + (bz - az) * f + nz * 1.6, 11, lambda d: .55 * np.exp(-(d / 4.2) ** 2))
    out = np.dstack([np.clip(lamp, 0, 1), np.clip(shop, 0, 1), np.clip(seen, 0, 1)]); inside = A > 2.5
    # Under the houses: carry the values of the street in, so that walls do not pick up black
    def blur(a, r):
        for ax in (0, 1): c = np.cumsum(np.pad(a.astype(np.float64), [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)], mode='edge'), ax); n = 2 * r + 1; a = (np.take(c, range(n, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - n), ax)) / n
        return a.astype(np.float32)
    w = (~inside).astype(np.float32)
    for r in (1, 3, 9, 30):
        k = blur(w, r); fill = np.dstack([blur(out[..., c] * w, r) / np.maximum(k, 1e-4) for c in range(3)]); new = inside & (w == 0) & (k > .02); out[new] = fill[new]; w[new] = 1
    out[w == 0] = (0, 0, .9); out = np.dstack([blur(out[..., c].astype(np.float32), 1) for c in range(3)]); out[:2] = out[-2:] = (0, 0, 1); out[:, :2] = out[:, -2:] = (0, 0, 1)
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(TEX / 'grid.webp', quality=88, method=6); print('grid', X0, Z0, W, H, 'kB', (TEX / 'grid.webp').stat().st_size // 1000, 'mean sky', out[~inside][:, 2].mean())

def sky(name, file, u, size, gain, grade=(1, 1, 1), ground=(.16, .14, .11)):
    a = read(Path(sys.argv[1]) / f'{file}_2k.hdr'); H, W = a.shape[:2]; l = a[:H // 2].max(-1); at = int(np.unravel_index(l.argmax(), l.shape)[1]); a = np.roll(a, int(u * W) - at, 1) * gain * np.array(grade, np.float32)
    enc = lambda x: Image.fromarray((np.clip(np.where(x > .7, .7 + .3 * (1 - np.exp(-(x - .7) / .3)), x), 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8))
    up = a[:H // 2]; enc(up).resize(size, Image.LANCZOS).save(TEX / f'sky_{name}.webp', quality=82, method=6)
    e = a.copy(); e[H // 2:] = np.array(ground, np.float32) * e[:H // 2].mean((0, 1)) / .3; enc(e).resize((256, 128), Image.BOX).save(TEX / f'env_{name}.webp', quality=88, method=6); m = np.clip(up, 0, 1).mean((0, 1)); print(name, 'sun at', at / W, 'mean', m, 'kB', (TEX / f'sky_{name}.webp').stat().st_size // 1000)

if __name__ == '__main__':
    grid()
    if BIG: sys.exit()
    az = lambda x, z: (np.arctan2(z, x) / 2 / np.pi + .5) % 1
    sky('evening', 'belfast_sunset_puresky', az(-.45, .89), (3072, 768), .3, (1.12, .92, .86))
    sky('night', 'qwantani_moonrise_puresky', az(.62, -.78), (2048, 512), .42, (.8, .95, 1.25))
    sky('rain', 'overcast_soil_puresky', az(.556, .368), (2048, 512), .3, (.94, 1, 1.07))
