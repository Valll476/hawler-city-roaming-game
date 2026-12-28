# tools/paths.py : the walks of the city, game/data/paths.csv
# True footpaths come from OpenStreetMap by way of Overture (ODbL).  A park the map leaves empty gets made-up walks and a garden in the middle, so that no green stays a bare lawn.
# rows: kind,half width in dm,points in dm (first point, then steps)   0 paved walk in a green, 1 paved walk elsewhere, 2 dirt path, 3 steps, 4 cycle path, 5 made-up walk
#       10.. a made-up garden spot: kind,radius in dm,x z turn   10 fountain 11 pond 12 pavilion 13 star of hedges 14 playground 15 tea garden
import os, sys, re, glob, math, random, json
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); sys.path.insert(0, D + '/tools/map')
import numpy as np, pyarrow.parquet as pq, shapely, rows as MAP
from shapely.geometry import Point, LineString, Polygon
from shapely.ops import polylabel, unary_union
from shapely.strtree import STRtree
q = pq.read_table(D + '/data/segment.parquet'); C, SB, SC, FL, WR = (q[k].to_pylist() for k in ('class', 'subtype', 'subclass', 'road_flags', 'width_rules'))
G = shapely.transform(shapely.from_wkb(q['geometry'].to_numpy(zero_copy_only=False)), lambda a: np.column_stack([(a[:, 0] - 44.0092) * MAP.KX, -(a[:, 1] - 36.1912) * MAP.KZ]))
R = MAP.load(); poly = lambda t, *c: [r['g'].buffer(0) for r in R if r['t'] == t and (not c or r['c'] in c) and r['g'].geom_type in ('Polygon', 'MultiPolygon')]
inside = lambda g: max(abs(v) for v in g.bounds) < 13800
greens = [g for g in poly('land_use', 'park', 'garden', 'grass', 'recreation_ground', 'theme_park') if g.area > 1500 and inside(g)]; GT = STRtree(greens)
out = []; walks = []
def add(k, w, P): x = y = 0; s = []; P = [(round(a * 10), round(b * 10)) for a, b in P]; P = [p for i, p in enumerate(P) if not i or p != P[i - 1]]; [s.extend((a - (P[i - 1][0] if i else 0), b - (P[i - 1][1] if i else 0))) for i, (a, b) in enumerate(P)]; out.append(f'{k},{round(w * 10)},' + ' '.join(map(str, s)))
ROADW = {'motorway': 8, 'trunk': 8, 'primary': 7, 'secondary': 6, 'tertiary': 5}; roads = [(g, ROADW.get(c, 3.5)) for c, b, g in zip(C, SB, G) if b == 'road' and c not in ('footway', 'path', 'steps', 'cycleway', 'unknown', 'bridleway')]; RT = STRtree([g for g, _ in roads])
for c, b, s, f, w, g in zip(C, SB, SC, FL, WR, G):
    if b == 'road' and s == 'sidewalk' and inside(g): # some park walks are marked as pavements: keep what runs through a green, away from the streets
        for i in GT.query(g):
            t = g.intersection(greens[i]).difference(unary_union([roads[j][0].buffer(roads[j][1] + 3) for j in RT.query(g.buffer(12))] or [Point(0, 0)]))
            for t in getattr(t, 'geoms', [t]):
                if t.geom_type == 'LineString' and t.length > 9: add(0, 1.25, t.simplify(.25).coords); walks.append(t)
        continue
    if b != 'road' or c not in ('footway', 'path', 'steps', 'cycleway') or s in ('sidewalk', 'crosswalk', 'cycle_crossing') or not inside(g) or g.length < 3 or 'bridge' in str(f) or 'tunnel' in str(f): continue
    m = re.search(r"'value': ([\d.]+)", str(w)); h = min(3.5, float(m[1]) / 2) if m else {'footway': 1.25, 'path': .7, 'steps': 1.3, 'cycleway': 1.3}[c]; p = g.interpolate(.5, normalized=True); green = any(greens[i].contains(p) for i in GT.query(p))
    add({'path': 2, 'steps': 3, 'cycleway': 4}.get(c, 0 if green else 1), h, g.simplify(.25).coords); walks.append(g)
true_ = len(out); WT = STRtree(walks)
# ---- parks without walks
block = [g for g in poly('building') ] + poly('water') + poly('land_use', 'pitch', 'playground', 'track', 'cemetery') + poly('infrastructure', 'parking', 'fountain'); BT = STRtree(block)
sites = [tuple(map(float, m)) for f in glob.glob(D + '/game/js/lm-*.js') for m in re.findall(r'\b(?:site|at)\((-?[\d.]+), (-?[\d.]+), (\d+), ', open(f, encoding='utf-8').read())]
bare = made = 0; rs = random.Random(9); order = 0
for g in sorted(poly('land_use', 'park', 'garden', 'recreation_ground'), key=lambda g: -g.area):
    if g.geom_type != 'Polygon': g = max(g.geoms, key=lambda p: p.area)
    if not 3000 < g.area < 2.2e5 or not inside(g) or sum(walks[i].intersection(g).length for i in WT.query(g)) > 60 or sum(roads[i][0].intersection(g.buffer(-4)).length for i in RT.query(g)) > g.area / 55: continue
    c = g.representative_point()
    if any(g.buffer(4).contains(Point(x, z)) or math.hypot(c.x - x, c.y - z) < r * .9 for x, z, r in sites): continue
    free = g.buffer(-1.5).difference(unary_union([block[i].buffer(2.5) for i in BT.query(g)] + [roads[i][0].buffer(roads[i][1] + 2) for i in RT.query(g)] or [Point(0, 0)])).buffer(-1).buffer(1)
    if free.is_empty: continue
    free = max(free.geoms, key=lambda p: p.area) if free.geom_type != 'Polygon' else free; o = polylabel(free, 1); deep = o.distance(free.boundary)
    if deep < 11: continue
    bare += 1; r = max(4.5, min(14, deep * .48)); new = []; ring = free.buffer(-4.5).buffer(-4).buffer(4)
    ring = max(ring.geoms, key=lambda p: p.area) if ring.geom_type == 'MultiPolygon' else ring; W = [math.degrees(0)]
    if not ring.is_empty and ring.area > 900 and deep > 17: new.append(LineString(ring.exterior.simplify(.35).coords))
    # ways in: where a street passes closest, spread round the edge
    B = g.exterior; n = max(12, int(B.length / 7)); E = []
    for i in range(n):
        p = B.interpolate(i / n, normalized=True); d = min((roads[j][0].distance(p) - roads[j][1] for j in RT.query(p.buffer(22))), default=99)
        if d < 14: E.append((d, p))
    E = E or [(0, B.interpolate(i / 4, normalized=True)) for i in range(4)]; gate = [min(E, key=lambda t: t[0])[1]]
    while len(gate) < min(5, 2 + int(g.area / 7000)):
        d, p = max((min(p.distance(t) for t in gate), k) for k, (_, p) in enumerate(E)); p = E[p][1]
        if d < 26: break
        gate.append(p)
    for i, p in enumerate(gate):
        a = math.atan2(p.y - o.y, p.x - o.x); s = Point(o.x + math.cos(a) * r, o.y + math.sin(a) * r); L = p.distance(s)
        for bend in (.13 * (-1) ** i, -.13 * (-1) ** i, 0):
            m = ((p.x + s.x) / 2 - math.sin(a) * bend * L * 1.6, (p.y + s.y) / 2 + math.cos(a) * bend * L * 1.6); t = LineString([((1 - f) ** 2 * p.x + 2 * f * (1 - f) * m[0] + f * f * s.x, (1 - f) ** 2 * p.y + 2 * f * (1 - f) * m[1] + f * f * s.y) for f in np.linspace(0, 1, max(3, int(L / 6)) if bend else 2)])
            if t.difference(p.buffer(9)).within(free.buffer(.6)): new.append(t); break
    turn = math.atan2(gate[0].y - o.y, gate[0].x - o.x); spot = [(10 + order % 4, o, r, turn)]; order += 1
    rest = free.difference(unary_union([o.buffer(r + 5)] + [w.buffer(2.6) for w in new]))
    for k, need, big in ((14, 6.5, 6000), (15, 6.5, 14000), (12, 7, 30000)):
        if g.area < big or rest.is_empty: continue
        part = max(rest.geoms, key=lambda p: polylabel(p, 1.5).distance(p.boundary) if p.area > 60 else 0) if rest.geom_type == 'MultiPolygon' else rest; c = polylabel(part, 1); d = c.distance(part.boundary)
        if d < need: continue
        d = min(d, 11); w = min(new, key=lambda w: w.distance(c)) if new else None; f = w.interpolate(w.project(c)) if w else o; spot.append((k, c, d - .6, math.atan2(f.y - c.y, f.x - c.x))); rest = rest.difference(c.buffer(d + 4))
        if w and f.distance(c) > d: new.append(LineString([(f.x, f.y), (c.x + (f.x - c.x) / f.distance(c) * d * .9, c.y + (f.y - c.y) / f.distance(c) * d * .9)]))
    for w in new: add(5, 1.3, w.coords); made += w.length
    for k, c, d, t in spot: out.append(f'{k},{round(d * 10)},{round(c.x * 10)} {round(c.y * 10)} {round(t * 100)}')
# the playgrounds the map knows
real = 0
for g in poly('land_use', 'playground'):
    g = max(g.geoms, key=lambda p: p.area) if g.geom_type != 'Polygon' else g; c = polylabel(g, .5); d = min(11, c.distance(g.boundary) - .3)
    if d < 4.2 or not inside(g) or any(math.hypot(c.x - x, c.y - z) < min(r, 60) for x, z, r in sites): continue
    out.append(f'14,{round(d * 10)},{round(c.x * 10)} {round(c.y * 10)} 157'); real += 1
open(D + '/game/data/paths.csv', 'w').write('kind,half_dm,points_dm\n' + '\n'.join(out))
m = json.load(open(D + '/game/data/manifest.json')); m['sizes']['paths.csv'] = os.path.getsize(D + '/game/data/paths.csv'); json.dump(m, open(D + '/game/data/manifest.json', 'w'))
print(true_, 'true walks', round(sum(w.length for w in walks) / 1000), 'km;', bare, 'bare parks got', round(made / 1000, 1), 'km of made-up walks and', sum(int(l.split(',')[0]) >= 10 for l in out), 'garden spots,', real, 'of them true playgrounds;', os.path.getsize(D + '/game/data/paths.csv') // 1000, 'kB')
