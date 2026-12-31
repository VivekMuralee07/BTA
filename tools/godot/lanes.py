"""Mends the lanes of the wider city so that no vehicle is led into nothing: at an end a wide one-way road becomes two-way, a narrow one is
kept only for finding the way. The same for a knot of one-way streets that nobody could leave. wide.py calls it; run alone it mends godot/data/wide.json."""
import json, pathlib
from collections import defaultdict
def mend(old, edges, names, narrow):
    fixed = {n for r in old for n in r[:2]}; edges = [list(e) for e in edges]; names = list(names); narrow = [list(n) for n in narrow]; turned = dropped = 0
    def change(bad):
        nonlocal edges, names, turned, dropped; a, b = [], []
        for i, e in enumerate(edges):
            if i in bad:
                L = sorted(e[3] or e[4])
                if len(L) == 2: e = [*e[:3], [L[1]], [L[0]], e[5]]; turned += 1
                else: narrow.append([e[0], e[1], 1 if e[3] else -1, e[5]]); dropped += 1; continue
            a.append(e); b.append(names[i])
        edges, names = a, b
    def one(e): return not (e[3] and e[4])
    def leave(): # everything from which the town can be reached
        to = defaultdict(set)
        for e in [*old, *edges]:
            if e[3]: to[e[1]].add(e[0])
            if e[4]: to[e[0]].add(e[1])
        seen = set(fixed); todo = list(seen)
        while todo:
            for m in to[todo.pop()] - seen: seen.add(m); todo.append(m)
        return seen
    while True:
        go = {n for e in edges for n, l in ((e[0], e[3]), (e[1], e[4])) if l} | fixed
        dead = {i for i, e in enumerate(edges) if one(e) and (e[1] if e[3] else e[0]) not in go}
        if not dead:
            ok = leave(); dead = {i for i, e in enumerate(edges) if one(e) for u, v in [(e[0], e[1]) if e[3] else (e[1], e[0])] if u in ok and v not in ok}
        if not dead: break
        change(dead)
    print('  lanes: turned', turned, 'dropped', dropped, 'left', len(edges)); return edges, names, narrow
if __name__ == '__main__':
    G = pathlib.Path(__file__).resolve().parents[2] / 'godot/data'; w = json.loads((G / 'wide.json').read_text()); w['roads'], w['names'], w['narrow'] = mend(json.loads((G / 'map.json').read_text())['roads'], w['roads'], w['names'], w['narrow'])
    (G / 'wide.json').write_text(json.dumps(w, separators=(',', ':'), ensure_ascii=False))
