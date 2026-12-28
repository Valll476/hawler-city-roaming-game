# local.py "name x z front" ... : one building in its own frame. front = the way it faces: s w n e or an angle; u right, v towards you, centred on its box
# prints the turn r and centre for k.at(), the half sizes, and the outline from the front left corner
import rows as MAP, sys, math
from shapely.geometry import Point
from shapely import STRtree
R = [r for r in MAP.load() if r['t'] == 'building' and r['g'].geom_type == 'Polygon']; G = [r['g'] for r in R]; T = STRtree(G); W = dict(s=0, w=math.pi / 2, n=math.pi, e=-math.pi / 2, sw=math.pi / 4, nw=math.pi * .75, ne=-math.pi * .75, se=-math.pi / 4)
for q in sys.argv[1:]:
    n, x, z, f = q.split(); p = Point(float(x), float(z)); f = W[f] if f in W else float(f); c = [G[i] for i in T.query(p, predicate='intersects')] or [G[T.nearest(p)]]; g = max(c, key=lambda h: h.area).simplify(.35); m = list(g.minimum_rotated_rectangle.exterior.coords)[:4]; a = math.atan2(m[1][1] - m[0][1], m[1][0] - m[0][0])
    r = min((a + i * math.pi / 2 for i in range(-4, 5)), key=lambda t: abs(math.atan2(math.sin(t - f), math.cos(t - f)))); X = sum(v[0] for v in m) / 4; Z = sum(v[1] for v in m) / 4; co, si = math.cos(r), math.sin(r); P = [((a - X) * co + (b - Z) * si, (b - Z) * co - (a - X) * si) for a, b in list(g.exterior.coords)[:-1]]
    if sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))) > 0: P = P[::-1]
    k = max(range(len(P)), key=lambda i: P[i][1] - P[i][0]); P = P[k:] + P[:k]; print(f"{n}: r {r:.3f} at {X:.1f},{Z:.1f} half {max(abs(p[0]) for p in P):.1f} x {max(abs(p[1]) for p in P):.1f} area {g.area:.0f} n {len(P)}:", ' '.join(f'{u:.0f},{v:.0f}' for u, v in P[:44]))
