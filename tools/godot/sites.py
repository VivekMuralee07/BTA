"""The plans of the six great places, taken out of their room files into one small file the game reads at the start."""
import glob, gzip, json, os, struct, sys
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); out = {}; K = 1.4 # the plans are drawn smaller and built this much larger (tools/blender/bigger.py)
def head(f): b = open(f, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; return json.loads(b[4:4 + struct.unpack('<I', b[:4])[0]])
for f in sorted(glob.glob(f'{root}/assets/godot_rooms/*_out.bin')):
    n = os.path.basename(f)[:-8]; a, b = head(f'{root}/assets/godot_rooms/{n}.bin'), head(f); i, o = a['info'], b['info']
    out[n] = dict(W=o['w'] - 4 * K, D=min(o['d'] - 4 * K, 138.3) if n == 'port' else o['d'] - 4 * K, L=i['L'], rooms=i['rooms'], yards=o['yards'], ramps=i['ramps'], pts={**i['pts'], **o['pts']}, trees=o['trees'], locks=i['locks'], cams=i['cams'], cars=o['cars'],
        hides=[[round(s['x'], 2), round(s['z'], 2), s.get('lv', 0), round(s['yaw'], 3), s['box']] for q in (a, b) for s in q['spots'] if s['kind'] == 'hide'])
q = out['base']['pts']['motor.lift']; q[1] -= 1.75; q[3] = 3.142 # beside the jeep that stands on the lift, not inside it
json.dump(out, open(f'{root}/godot/data/sites.json', 'w'), separators=(',', ':')); print('sites', list(out))
