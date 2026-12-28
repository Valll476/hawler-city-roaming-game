# tools/bridges.py : the footbridges over the streets, game/js/spans.js
# Where they stand, how long they are, which have a roof and where their stairs go down: OpenStreetMap by way of Overture (ODbL).
import os, sys, re, math, json
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); sys.path.insert(0, D + '/tools/map')
import numpy as np, pyarrow.parquet as pq, shapely, rows as MAP
from shapely.geometry import Point, LineString
from shapely.ops import substring
from shapely.strtree import STRtree
q = pq.read_table(D + '/data/segment.parquet', columns=['class', 'subtype', 'road_flags', 'geometry']); C, SB, FL = (q[k].to_pylist() for k in ('class', 'subtype', 'road_flags'))
G = shapely.transform(shapely.from_wkb(q['geometry'].to_numpy(zero_copy_only=False)), lambda a: np.column_stack([(a[:, 0] - 44.0092) * MAP.KX, -(a[:, 1] - 36.1912) * MAP.KZ]))
walk = [i for i, (c, b) in enumerate(zip(C, SB)) if b == 'road' and c in ('footway', 'path', 'steps', 'cycleway', 'pedestrian')]; WT = STRtree([G[i] for i in walk])
SMALL = (8, 9, 10); R = [] # service, track, pedestrian
for r in open(D + '/game/data/roads.csv', encoding='utf-8').read().split('\n')[1:]:
    f = r.split(',', 7); p, _, h = f[7].partition('|'); n = [int(v) for v in p.split()]; x = y = 0; P = []
    for i in range(0, len(n), 2): x += n[i]; y += n[i + 1]; P.append((x / 10, -y / 10))
    if len(P) > 1: R.append((LineString(P), int(f[0]), int(f[2]) / 10, [int(v.rstrip('o')) / 10 for v in h.split()] if h else None))
RT = STRtree([r[0] for r in R])
def road_y(r, p):
    if not r[3]: return 0
    s = r[0].project(p); c = r[0].coords; t = 0
    for i in range(1, len(c)):
        l = math.dist(c[i - 1], c[i])
        if t + l >= s: f = (s - t) / (l or 1); return r[3][i - 1] * (1 - f) + r[3][i] * f
        t += l
    return r[3][-1]
out = []
for i in walk:
    for f in FL[i] or []:
        if 'is_bridge' not in f['values']: continue
        g = G[i]; a, b = f.get('between') or (0, 1); L = substring(g, a * g.length, b * g.length)
        if max(abs(v) for v in L.bounds) > 13800 or L.length < 25: continue
        X = [R[j] for j in RT.query(L) if R[j][0].intersects(L)]
        if all(r[1] in SMALL for r in X): continue
        # stretches of the deck with a street below, and how high that street is there
        cut = []; top = 0
        for r in X:
            p = r[0].intersection(L); p = p if p.geom_type == 'Point' else p.representative_point(); s = L.project(p); top = max(top, road_y(r, p)); e = r[0].interpolate(r[0].project(p) + 1); e0 = r[0].interpolate(r[0].project(p) - 1); m = L.interpolate(s + 1); m0 = L.interpolate(s - 1)
            sn = abs((e.x - e0.x) * (m.y - m0.y) - (e.y - e0.y) * (m.x - m0.x)) / (math.dist((e.x, e.y), (e0.x, e0.y)) * math.dist((m.x, m.y), (m0.x, m0.y)) or 1); w = (r[2] + .5) / max(.35, sn); cut.append([s - w, s + w])
        if top > 3: continue # the road below is a bridge itself: the game has this one already
        cut.sort(); J = [cut[0]]; [J.append(c) if c[0] > J[-1][1] else J[-1].__setitem__(1, max(J[-1][1], c[1])) for c in cut[1:]]
        P = [np.array(p) for p in L.simplify(.15).coords]; lead = max(0, 1.6 - J[0][0]); tail = max(0, J[-1][1] + 1.6 - L.length) # the deck reaches past the kerb
        u = (P[0] - P[1]) / np.linalg.norm(P[0] - P[1]); v = (P[-1] - P[-2]) / np.linalg.norm(P[-1] - P[-2]); H = round(5.8 + top, 1); stairs = []
        for e, (end, d, fr) in enumerate(((P[0], u, a), (P[-1], v, 1 - b))):
            S = []; side = np.array([-d[1], d[0]])
            for j in WT.query(Point(end).buffer(1.2)):
                k = walk[j]; c = [np.array(t) for t in G[k].coords]
                if k == i or C[k] != 'steps': continue
                if math.dist(c[-1], end) < 1.2: c = c[::-1]
                if math.dist(c[0], end) < 1.2 and G[k].length > 4: S.append(c)
            if not S and fr * g.length > 9: t = substring(g, 0, a * g.length) if not e else substring(g, b * g.length, g.length); c = [np.array(q) for q in t.coords]; S.append(c[::-1] if not e else c)
            if not S: S.append([end, end + side * 14]) # nothing on the map: down along the street
            for c in S[:2]: # the run, no steeper and no longer than a stair can be
                l = LineString(c); run = min(max(l.length, H * 1.75), H * 3.4); w = l.interpolate(min(l.length, 3)); w = np.array([w.x, w.y]) - c[0]; w = w / np.linalg.norm(w); t = [np.array(p) for p in substring(l, 0, min(run, l.length)).simplify(.3).coords]
                if l.length < run: z = (t[-1] - t[-2]) / np.linalg.norm(t[-1] - t[-2]); t[-1] = t[-1] + z * (run - l.length)
                push = (d * (lead if not e else tail)); stairs.append([e] + [round(float(n), 1) for p in t for n in p + push])
        P[0] = P[0] + u * lead; P[-1] = P[-1] + v * tail; J = [[c + lead for c in q] for q in J]; T = sum(math.dist(p, q) for p, q in zip(P, P[1:])); gaps = [(p[1], q[0]) for p, q in zip(J, J[1:])]
        piers = [.7] + [round((p + q) / 2, 1) for p, q in gaps if q - p > 1.2] + [round(T - .7, 1)]
        c = L.centroid
        if any(math.dist((c.x, c.y), o[-1]) < 16 for o in out): continue
        out.append([H, 'is_covered' in f['values'], [round(float(n), 1) for p in P for n in p], piers, stairs, (c.x, c.y)])
out = [o[:-1] for o in out]; js = lambda v: json.dumps(v, separators=(',', ':'))
open(D + '/game/js/spans.js', 'w').write('// Footbridges over the streets, from OpenStreetMap by way of Overture (ODbL), written by tools/bridges.py\n// [height of the deck, 1 with a roof, deck x z ..., posts in metres along it, stairs [which end, x z ... on the way down]]\nexport const SPANS = [\n' + ',\n'.join(js([o[0], int(o[1]), *o[2:]]) for o in out) + '\n];\n')
print(len(out), 'footbridges,', sum(len(o[4]) for o in out), 'stairs,', sum(o[1] for o in out), 'with a roof')
