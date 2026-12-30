"""Keeps the houses out of the streets: a wall that reaches into the road is taken back to the kerb. Changes game/data/b in place; a second run finds next to nothing to do.
Run after tools/build.py and tools/safin.py, then tools/pack.py.      python tools/clear.py [check]"""
import glob, os, re, sys
from multiprocessing import Pool
import numpy as np, shapely
from shapely import LineString, Polygon, STRtree
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "game"); GAP, TILE = .30, 20000  # metres left beside the kerb; tile size in dm
S = open(D + "/js/shapes.js").read(); SKIP = set()
for name in ("hide", "open"):  # found again by where they stand: these must not move
    m = re.search(name + r'"?\s*:\s*(\[\[.*?\]\])', S)
    for x, z in re.findall(r"\[(-?[\d.]+),\s*(-?[\d.]+)", m.group(1)) if m else []: SKIP.add((round(float(x)), round(float(z))))
def streets():
    out = []
    for l in open(D + "/data/roads.csv").read().split("\n")[1:]:
        f = l.split(",")
        if len(f) < 8 or f[0] in ("9", "10"): continue
        g, _, h = f[7].partition("|")
        if h and max(abs(float(re.sub("[a-z]", "", t))) for t in h.split(" ")) > 15: continue  # bridges and underpasses
        q = np.array(g.split(" "), float).reshape(-1, 2).cumsum(0)
        if len(q) > 1: out.append(LineString(q).buffer(float(f[2]) + GAP * 10, cap_style="flat", quad_segs=3))
    return out
ROADS = TREE = None
def tile(path):
    global ROADS, TREE
    if TREE is None: ROADS = streets(); TREE = STRtree(ROADS)
    tx, ty = map(int, os.path.basename(path)[:-4].split("_")); L = open(path).read().split("\n"); n = [0, 0, 0]; o = np.array([tx * TILE, ty * TILE], float)
    rows = [(i, l.split(",", 2)) for i, l in enumerate(L) if i and l.count(",") == 2]; P = []; I = []
    for i, r in rows:
        q = np.array(r[2].split(" "), float).reshape(-1, 2).cumsum(0) + o
        if len(q) < 3: continue
        a, b = q.min(0), q.max(0); cx, cz = (a[0] + b[0]) / 20, -(a[1] + b[1]) / 20
        if any((round(cx) + u, round(cz) + v) in SKIP for u in (-1, 0, 1) for v in (-1, 0, 1)): continue
        p = Polygon(q); P.append(p if p.is_valid else p.buffer(0)); I.append((i, r, p.exterior.is_ccw))
    hit = {}
    for a, b in zip(*TREE.query(P, predicate="intersects")): hit.setdefault(a, []).append(ROADS[b])
    for a, near in hit.items():
        p = P[a]; i, r, ccw = I[a]; w = shapely.union_all(near); lost = p.intersection(w).area
        if lost < 60: continue  # less than .6 square metres
        q = p.difference(w); q = max(q.geoms, key=lambda g: g.area) if hasattr(q, "geoms") and len(q.geoms) else q
        if q.is_empty or q.area < max(1400, p.area * .22): n[1] += 1; continue  # nothing sensible would be left: the street, not the house, is wrong here
        for t in (2.5, .8, 0):
            e = Polygon(q.exterior).simplify(t); c = np.round(np.array(e.exterior.coords)[:-1] - o).astype(int)
            if len(c) > 2 and Polygon(c).is_valid and Polygon(c + o).intersection(w).area < 50: break
        if len(c) < 3 or not Polygon(c).is_valid: n[2] += 1; continue
        if Polygon(c).exterior.is_ccw != ccw: c = c[::-1]
        d = np.vstack([c[:1], np.diff(c, axis=0)]); L[i] = f"{r[0]},{r[1]}," + " ".join(map(str, d.ravel())); n[0] += 1
    if n[0] and sys.argv[1:] != ["check"]: open(path, "w").write("\n".join(L))
    return n + [len(P)]
if __name__ == "__main__":
    with Pool(4) as p: r = np.array(p.map(tile, sorted(glob.glob(D + "/data/b/*.csv")), chunksize=6)).sum(0)
    print(f"{r[3]} houses, {r[0]} taken back to the kerb, {r[1]} left because too little would remain, {r[2]} left because of their shape"); sys.exit(1 if sys.argv[1:] == ["check"] and r[0] > 400 else 0)
