"""The land north-east of the city: the main road through the Masif (Pirmam) tunnel to Shaqlawa and the road up Mount Safin.
Reads data/safin (tools/fetch_safin.py gets it) and writes game/data/safin and a few house tiles in game/data/b. Run after tools/build.py.
Roads and houses: Overture Maps / OpenStreetMap. Heights: Copernicus DEM. Trees: ESA WorldCover. Picture of the ground: Copernicus Sentinel-2."""
import collections, heapq, json, math, os, re, sys, warnings
import numpy as np, pyarrow.parquet as pq, shapely, shapely.ops
from scipy import sparse, spatial, ndimage
from scipy.sparse.linalg import spsolve
from PIL import Image
warnings.filterwarnings("ignore")
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); D, OUT = ROOT + "/data/safin/", ROOT + "/game/data/safin/"
os.makedirs(OUT, exist_ok=True)
LON0, LAT0 = 44.0092, 36.1912; KX, KY = math.cos(math.radians(LAT0)) * 111320, 110950
CLS = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "track", "pedestrian", "link"]
BOX = json.load(open(ROOT + "/game/data/manifest.json"))["box"]     # the city itself: flat, and left exactly as it is
REF, RISE = 412.0, 4500.0                                            # height of the city plain; over this distance the land grows from the flat city to its real height
FAR = (-16000, -20000, 512, 125.0)                                   # x0, y0, cells, step: the wide view
FIN = (9000, 11500, 832, 592, 31.25)                                 # x0, y0, nx, ny, step: where you can drive

# ---------------------------------------------------------------- heights
def dem():
    import tifffile
    a, b = (tifffile.imread(D + "height/" + f).astype(np.float32) for f in ("w.tif", "cop.tif")); return np.hstack([a, b])   # 43..45 E, 36..37 N, one arc second
DEM = dem(); SM = ndimage.spline_filter(DEM[:, 2700:], order=3).astype(np.float32)
def real(x, y): return ndimage.map_coordinates(SM, [(37 - (LAT0 + np.asarray(y) / KY)) * 3600 - .5, (LON0 + np.asarray(x) / KX - 43) * 3600 - 2700 - .5], order=3, prefilter=False, mode="nearest")
def out(x, y): return np.hypot(np.maximum(0, np.maximum(BOX[0] - np.asarray(x), np.asarray(x) - BOX[2])), np.maximum(0, np.maximum(BOX[1] - np.asarray(y), np.asarray(y) - BOX[3])))
def grow(x, y): t = np.clip(out(x, y) / RISE, 0, 1); return (t * t * (3 - 2 * t)) ** .75
def lake():  # the lake behind the Bastora dam lies where the land is still growing: keep it level
    for x in pq.read_table(D + "water.parquet").to_pylist():
        if x["class"] == "lake" and "بەستۆرە" in ((x["names"] or {}).get("primary") or ""): g = shapely.transform(shapely.from_wkb(x["geometry"]), lambda c: np.column_stack(((c[:, 0] - LON0) * KX, (c[:, 1] - LAT0) * KY))); return max(getattr(g, "geoms", [g]), key=lambda k: k.area)
LAKE = lake(); shapely.prepare(LAKE); _r = LAKE.representative_point(); LZ = float(np.median(real(*np.array(LAKE.simplify(5).exterior.coords).T))); LH = float(grow(LAKE.centroid.x, LAKE.centroid.y) * (LZ - REF)) - 3
def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); g = grow(x, y); h = g * (real(x, y) - REF); f = (np.abs(x - LAKE.centroid.x) < 1500) & (np.abs(y - LAKE.centroid.y) < 1500)
    if f.any(): d = shapely.distance(LAKE, shapely.points(x[f], y[f])); t = np.clip(1 - d / 450, 0, 1); h = np.array(h); h[f] += (LH - g[f] * (LZ - REF)) * t * t * (3 - 2 * t); h[f] = np.where(d <= 0, np.minimum(h[f], LH - 1.5), h[f])
    return h

# ---------------------------------------------------------------- the roads that are wanted, found as shortest ways through the real network
G = collections.defaultdict(list); P = {}; SEG = []
for x in pq.read_table(D + "segment.parquet").to_pylist():
    if x["subtype"] != "road" or x["class"] in ("footway", "path", "steps", "cycleway", "pedestrian"): continue
    L = shapely.transform(shapely.from_wkb(x["geometry"]), lambda c: np.column_stack(((c[:, 0] - LON0) * KX, (c[:, 1] - LAT0) * KY)))
    den = [a["when"]["heading"] for a in x["access_restrictions"] or [] if a["access_type"] == "denied" and (a["when"] or {}).get("heading")]
    n = len(SEG); SEG.append(dict(cls=x["class"], names=x["names"], L=L, one=bool(den), flags=[(set(r["values"]), r["between"] or [0, 1]) for r in x["road_flags"] or []]))
    cs = sorted(x["connectors"], key=lambda q: q["at"])
    for a, b in zip(cs, cs[1:]):
        k = {"trunk": 1, "primary": 1, "secondary": 1.02}.get(x["class"], 1.3) * (b["at"] - a["at"]) * L.length
        if "forward" not in den: G[a["connector_id"]].append((b["connector_id"], k, n, a["at"], b["at"]))
        if "backward" not in den: G[b["connector_id"]].append((a["connector_id"], k, n, b["at"], a["at"]))
        for c in (a, b): P[c["connector_id"]] = L.interpolate(c["at"], normalized=True).coords[0]
KEYS = list(P); KT = spatial.cKDTree(np.array([P[k] for k in KEYS]))
def node(x, y): return KEYS[KT.query((x, y))[1]]
def way(a, b, ok=lambda s: True):
    H, dist, fr = [(0, a)], {a: 0}, {}
    while H:
        d, u = heapq.heappop(H)
        if u == b: break
        if d > dist[u]: continue
        for v, w, n, s, t in G[u]:
            if ok(SEG[n]) and d + w < dist.get(v, 1e18): dist[v] = d + w; fr[v] = (u, n, s, t); heapq.heappush(H, (d + w, v))
    o, u = [], b
    while u != a: q = fr[u]; o.append((q[0], q[1], q[2], q[3], u)); u = q[0]
    return o[::-1]
cityL = open(ROOT + "/game/data/roads.csv").read().split("\n"); NN = 1 + max(max(int(f[4]), int(f[5])) for f in (l.split(",", 6) for l in cityL[1:] if l))
def loose():  # where the Pirmam road is cut at the edge of the city
    deg = collections.Counter(); ends = {}
    for l in cityL[1:]:
        if not l: continue
        f = l.split(","); q = np.array(f[7].split("|")[0].split(" "), int).reshape(-1, 2).cumsum(0) / 10; a, b = int(f[4]), int(f[5]); deg[a] += 1; deg[b] += 1
        if f[0] == "1": ends[a] = (tuple(q[0]), "in"); ends[b] = (tuple(q[-1]), "out")
    return {w: (n, p) for n, (p, w) in ends.items() if deg[n] == 1 and p[1] > BOX[3] - 1 and p[0] > 9000}
CUT = loose(); print("joins the city at", CUT)
A, Z, FOOT, TOP, TOWN = node(10555, 12223), node(11158, 12950), node(24419, 25530), node(31458, 18189), node(28006, 23612)
prim = lambda s: s["cls"] == "primary"
ways = [way(A, FOOT), way(FOOT, Z), way(FOOT, TOP)]
ends = [k for k, p in P.items() if any(prim(SEG[e[2]]) for e in G[k]) and math.dist(p, P[FOOT]) < 160]
def best(f):
    o = []
    for k in ends:
        try: w = f(k); o.append((sum(abs(e[3] - e[2]) * SEG[e[1]]["L"].length for e in w) + 3 * math.dist(P[k], P[FOOT]), k, w))
        except KeyError: pass
    return min(o, key=lambda t: t[0])
o1, o2 = best(lambda k: way(k, TOWN, prim)), best(lambda k: way(TOWN, k, prim)); ways += [o1[2], o2[2]]
piece = {}
for w in ways:
    for u, n, s, t, v in w: piece[n, min(s, t), max(s, t)] = (u, v) if s < t else (v, u)

# ---------------------------------------------------------------- join the pieces into long lines between real junctions
E = []
def flagged(S, s, what): return any(what in f and a - 1e-6 <= s <= b + 1e-6 for f, (a, b) in S["flags"])
for (n, s, t), (u, v) in piece.items():
    S = SEG[n]; L = shapely.ops.substring(S["L"], s, t, normalized=True); c = list(L.coords); l = S["L"].length
    if len(c) < 2 or L.length < .5: continue
    E.append(dict(a=u, b=v, c=c, cls=S["cls"], one=S["one"], nm=S["names"], tun=[(max(s, p) * l - s * l, min(t, q) * l - s * l) for f, (p, q) in S["flags"] if "is_tunnel" in f and q > s and p < t], opn=[(max(s, p) * l - s * l, min(t, q) * l - s * l) for f, (p, q) in S["flags"] if "is_bridge" in f and q > s and p < t]))
for k in {o1[1], o2[1]}: E.append(dict(a=FOOT, b=k, c=[P[FOOT], P[k]], cls="tertiary", one=False, nm=None, tun=[], opn=[]))   # over to both sides of the main street
def cut_city():
    global E; keep = []
    from shapely.geometry import Point
    for e in E:
        L = shapely.LineString(e["c"]); hit = None
        for w, (nid, p) in CUT.items():
            if L.distance(Point(p)) < 1: hit = (w, nid, p, L.project(Point(p)))
        if not hit:
            if max(p[1] for p in e["c"]) > BOX[3]: keep.append(e)
            continue
        w, nid, p, s = hit
        if w == "out": c = [p] + [q for q in e["c"] if L.project(Point(q)) > s + 1]; off = s; e["a"] = nid
        else: c = [q for q in e["c"] if L.project(Point(q)) < s - 1] + [p]; off = 0; e["b"] = nid
        e["c"] = c; e["tun"] = [(a - off, b - off) for a, b in e["tun"]]; keep.append(e)
    E = keep
cut_city()
def ln(c): return shapely.LineString(c).length
def flip(e): l = ln(e["c"]); return dict(e, a=e["b"], b=e["a"], c=e["c"][::-1], tun=[(l - q, l - p) for p, q in e["tun"]], opn=[(l - q, l - p) for p, q in e["opn"]])
def nmkey(e): return (e["nm"] or {}).get("primary")
while True:  # merge through nodes where nothing meets
    at = collections.defaultdict(list)
    for i, e in enumerate(E): at[e["a"]].append(i); at[e["b"]].append(i)
    for n, l in at.items():
        if len(l) != 2 or l[0] == l[1] or isinstance(n, int): continue
        p, q = E[l[0]], E[l[1]]
        if p["cls"] != q["cls"] or p["one"] != q["one"] or (nmkey(p) and nmkey(q) and nmkey(p) != nmkey(q)): continue
        if p["b"] != n: p = flip(p) if not p["one"] else p
        if p["b"] != n: p, q = q, p
        if p["b"] != n: continue
        if q["a"] != n:
            if q["one"]: continue
            q = flip(q)
        if p["a"] == q["b"]: continue
        o = ln(p["c"]); m = dict(p, b=q["b"], c=p["c"] + q["c"][1:], nm=p["nm"] if nmkey(p) else q["nm"], tun=p["tun"] + [(s + o, t + o) for s, t in q["tun"]], opn=p["opn"] + [(s + o, t + o) for s, t in q["opn"]])
        E = [e for i, e in enumerate(E) if i not in l] + [m]; break
    else: break
print(len(E), "lines,", round(sum(ln(e["c"]) for e in E) / 1000, 1), "km"); [print("  ", e["cls"], nmkey(e), "one" if e["one"] else "two", round(ln(e["c"])), "tunnel" if e["tun"] else "", "bridge" if e["opn"] else "") for e in E if ln(e["c"]) > 400]

# ---------------------------------------------------------------- round the corners, one point about every 9 m
HW = {"trunk": (6.2, 7.5), "primary": (5.6, 6.8), "secondary": (5.2, 6.2), "tertiary": (4.4, 5.2), "residential": (3.0, 3.6), "track": (2.8, 3.2)}
def smooth(c, step=3.0, it=2):  # corner cutting keeps the ends
    c = np.array(c, float); d = np.r_[True, np.hypot(*np.diff(c, axis=0).T) > .3]; d[-1] = True; c = c[d]
    if len(c) > 2 and np.hypot(*(c[-1] - c[-2])) < .3: c = np.delete(c, -2, 0)
    for _ in range(it):
        if len(c) < 3: break
        q = [c[0]]
        for a, b in zip(c[:-1], c[1:]):
            l = np.hypot(*(b - a)); f = min(.25, 14 / l); q += [a + (b - a) * f, b - (b - a) * f]
        q[1:2] = []; q[-1:] = []; c = np.array(q + [c[-1]])
    return c
for e in E:
    L0 = shapely.LineString(e["c"]); L = shapely.LineString(smooth(shapely.LineString(e["c"]).simplify(.5).coords)); k = L.length / L0.length; n = max(1, round(L.length / 9)); s = np.linspace(0, L.length, n + 1)
    e["p"] = np.array([L.interpolate(v).coords[0] for v in s]); e["s"] = s; e["w"] = HW[e["cls"]][0 if e["one"] else 1]
    e["t"] = np.zeros(n + 1, bool); e["o"] = np.zeros(n + 1, bool)
    for q, key in (("tun", "t"), ("opn", "o")):
        for a, b in e[q]: e[key] |= (s >= a * k - 4) & (s <= b * k + 4)
    # short gaps between two bridge or tunnel marks belong to it
# the way to the very top: the track stops just short of it, so a last bend is added by hand
yy, xx = np.mgrid[18180:18560:5, 31240:31560:5]; hh = real(xx, yy); q = np.unravel_index(hh.argmax(), hh.shape); PEAK = (float(xx[q]), float(yy[q]), float(hh[q])); print("top of Safin", PEAK)
for e in E:
    for a, b in ((e["a"], 0), (e["b"], -1)):
        if a == TOP: last = e, b
def tail():
    e, b = last; p = e["p"][b]; d = p - e["p"][1 if b == 0 else -2]; d /= np.hypot(*d); T = np.array(PEAK[:2]); W = np.vstack([p - d * 25, p, p + d * 27, T + np.array([[58., -127], [43, -97], [37, -66], [30, -42], [17, -22], [3, -9], [-7, 0], [-16, 8]])])  # up along the crest
    t = np.linspace(0, 1, 12)[:-1, None]; B = np.vstack([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * (b - c) + e - a) * t ** 3) for a, b, c, e in zip(W, W[1:], W[2:], W[3:])] + [W[-2:-1]]); L = shapely.LineString(B); n = round(L.length / 8); s = np.linspace(0, L.length, n + 1); q = np.array([L.interpolate(v).coords[0] for v in s])
    E.append(dict(a=TOP, b="SUMMIT", p=q, s=s, w=3.2, cls="track", one=False, nm=None, t=np.zeros(n + 1, bool), o=np.zeros(n + 1, bool))); print("last bend by hand", round(L.length), "m")
tail()

# ---------------------------------------------------------------- heights along the roads: follow the land, but smoothly, as an engineer would
idx = {}; N = 0
for e in E:
    ids = []
    for i in range(len(e["p"])):
        key = e["a"] if i == 0 else e["b"] if i == len(e["p"]) - 1 else None
        if key is not None and key in idx: ids.append(idx[key]); continue
        if key is not None: idx[key] = N
        ids.append(N); N += 1
    e["i"] = np.array(ids)
XY = np.zeros((N, 2)); tunl = np.zeros(N, bool); opn = np.zeros(N, bool); big = np.zeros(N, bool); owner = np.zeros(N, int)
for j, e in enumerate(E): XY[e["i"]] = e["p"]; tunl[e["i"]] |= e["t"]; opn[e["i"]] |= e["o"]; big[e["i"]] |= e["cls"] in ("trunk", "primary"); owner[e["i"]] = j
T0 = land(XY[:, 0], XY[:, 1]); wd = np.where(tunl | opn, 0, 1.0)
for e in E:  # close to a tunnel's mouth the height model sees the hill above it, close to a bridge the slope of its ramp
    for key, r in (("t", 45), ("o", 25)):
        f = np.flatnonzero(e[key])
        if len(f): d = np.abs(e["s"][:, None] - e["s"][f]).min(1); wd[e["i"][(d < r)]] = 0
r, c, v, b = [], [], [], []; row = 0
def eq(cols, vals, rhs):
    global row; r.extend([row] * len(cols)); c.extend(cols); v.extend(vals); b.append(rhs); row += 1
nbr = collections.defaultdict(list)
for e in E:
    I = e["i"]; ds = np.diff(e["s"])
    for k in range(1, len(I) - 1):
        lam = (900 if big[I[k]] else 260); a1, a2 = ds[k - 1], ds[k]; w = lam / ((a1 + a2) / 2) ; eq([I[k - 1], I[k], I[k + 1]], [w / a1, -w / a1 - w / a2, w / a2], 0)
    nbr[I[0]].append((I[1], e["p"][1] - e["p"][0], big[I[1]])); nbr[I[-1]].append((I[-2], e["p"][-2] - e["p"][-1], big[I[-2]]))
for n, l in nbr.items():  # carry the slope on through a junction
    for i in range(len(l)):
        for j in range(i):
            a, da, ba = l[i]; q, dq, bq = l[j]; la, lq = np.hypot(*da), np.hypot(*dq)
            if da @ dq / la / lq < -.7: w = (900 if ba and bq else 260) / ((la + lq) / 2); eq([a, n, q], [w / la, -w / la - w / lq, w / lq], 0)
PLATE = [PEAK[0] - 8, PEAK[1] + 2, PEAK[2] - REF - .8, 16.]   # the viewing place on the very top: levelled, a round of 16 m
for k in range(N):
    if np.hypot(*(XY[k] - PLATE[:2])) < PLATE[3] + 2: eq([k], [90], 90 * PLATE[2])
    elif wd[k]: eq([k], [wd[k]], wd[k] * T0[k])
tree = spatial.cKDTree(XY)
for j, e in enumerate(E):  # the two directions of the main road lie side by side at one height
    if not e["one"]: continue
    for k in e["i"]:
        for q in tree.query_ball_point(XY[k], 34):
            if owner[q] != j and big[q] and E[owner[q]]["one"] and np.hypot(*(XY[q] - XY[k])) < 26: eq([k, q], [1.2, -1.2], 0)
for w, (nid, p) in CUT.items():
    d = np.hypot(*(XY - np.array(p)).T); eq([idx[nid]], [500], 0)
    for k in np.flatnonzero((d < 45) & (XY[:, 1] > BOX[3] - 1)): eq([k], [60], 0)
LIM = {"trunk": .075, "primary": .08, "secondary": .09, "tertiary": .10, "residential": .145, "track": .17}
for go in range(14):  # solve, and lean on every stretch that is still too steep
    M = sparse.csr_matrix((v, (r, c)), (row, N)); H = spsolve((M.T @ M).tocsc(), M.T @ np.array(b)); bad = 0
    for e in E:
        g = np.diff(H[e["i"]]) / np.diff(e["s"]); m = LIM[e["cls"]]
        for k in np.flatnonzero(np.abs(g) > m * 1.02): bad += 1; eq([e["i"][k], e["i"][k + 1]], [-6, 6], 6 * float(np.sign(g[k])) * m * .97 * float(e["s"][k + 1] - e["s"][k]))
    if not bad: break
print("too steep after", go, "rounds:", bad); print("points", N, "road minus land: mean", round(float(np.abs(H - T0)[wd > 0].mean()), 1), "worst", round(float(np.abs(H - T0)[wd > 0].max()), 1))
worst = []
for e in E:
    e["h"] = H[e["i"]]; g = np.abs(np.diff(e["h"]) / np.diff(e["s"])); worst.append((round(float(g.max()) * 100, 1), e["cls"], nmkey(e)))
print("steepest %", sorted(worst, key=lambda q: -q[0])[:6])
for e in E:
    if e["t"].any():
        f = np.flatnonzero(e["t"]); c = real(*e["p"][f].T) - REF; hh = land(*e["p"][f].T) - e["h"][f]; print("tunnel", nmkey(e), round(e["s"][f[-1]] - e["s"][f[0]]), "m, from", np.round(e["p"][f[0]]), "to", np.round(e["p"][f[-1]]), "road height", round(e["h"][f[0]]), round(e["h"][f[-1]]), "rock above: ends", np.round(hh[[0, 1, 2, 3, 4, 5, 6]], 1), np.round(hh[-7:], 1), "most", round(hh.max()))

# ---------------------------------------------------------------- the land, with the road cut into it
def dense():
    q = []
    for j, e in enumerate(E):
        for k in range(len(e["p"]) - 1):
            if e["t"][k] or e["t"][k + 1] or (e["o"][k] and e["o"][k + 1]): continue
            n = max(1, int((e["s"][k + 1] - e["s"][k]) // 4)); t = np.arange(n)[:, None] / n
            q.append(np.hstack([e["p"][k] + (e["p"][k + 1] - e["p"][k]) * t, e["h"][k] + (e["h"][k + 1] - e["h"][k]) * t, np.full((n, 1), e["w"]), np.full((n, 1), j), e["s"][k] + (e["s"][k + 1] - e["s"][k]) * t]))
    return np.vstack(q)
RD = dense(); RT = spatial.cKDTree(RD[:, :2]); CUTS, FILL = .95, .62
def carve(x, y, h, pad):
    lo, hi = np.full(h.shape, -1e9), np.full(h.shape, 1e9); pts = np.column_stack([x.ravel(), y.ravel()]); d, i = RT.query(pts, k=24, distance_upper_bound=120); f = np.isfinite(d); R = np.vstack([RD, np.zeros(6)])[i]; d0 = np.maximum(0, d - R[..., 3] - pad)
    hr = R[..., 2] - .12; lo = np.where(f, hr - FILL * d0, -1e9).max(1); hi = np.where(f, hr + CUTS * d0, 1e9).min(1); g = h.ravel(); return np.where(lo <= hi, np.clip(g, lo, hi), (lo + hi) / 2).reshape(h.shape)
def lattice(x0, y0, nx, ny, s): return np.meshgrid(x0 + np.arange(nx + 1) * s, y0 + np.arange(ny + 1) * s)
X, Y = lattice(*FAR[:2], FAR[2], FAR[2], FAR[3]); C = np.round(land(X, Y) / 2).astype(np.int16)
def bil(C, fx, fy):
    i, j = np.clip(fx.astype(int), 0, C.shape[1] - 2), np.clip(fy.astype(int), 0, C.shape[0] - 2); a, b = fx - i, fy - j
    return (C[j, i] * (1 - a) + C[j, i + 1] * a) * (1 - b) + (C[j + 1, i] * (1 - a) + C[j + 1, i + 1] * a) * b
x, y = lattice(*FIN); base = bil(C * 2.0, (x - FAR[0]) / FAR[3], (y - FAR[1]) / FAR[3]); fine = carve(x, y, land(x, y), 9)
edge = np.minimum.reduce([x - FIN[0], FIN[0] + FIN[2] * FIN[4] - x, y - FIN[1], FIN[1] + FIN[3] * FIN[4] - y]); res = (fine - base) * np.clip(edge / 600, 0, 1)
res[out(x, y) <= 0] = -base[out(x, y) <= 0]; q = np.round(res * 2); print("fine part: beyond +-63 m", int((np.abs(q) > 127).sum())); R8 = np.clip(q, -127, 127).astype(np.int8)
def pred(a):  # what the neighbours do not already tell
    a = a.astype(np.int32); p = np.zeros_like(a); p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]; w, n, nw = a[1:, :-1], a[:-1, 1:], a[:-1, :-1]; p[1:, 1:] = np.where(nw >= np.maximum(w, n), np.minimum(w, n), np.where(nw <= np.minimum(w, n), np.maximum(w, n), w + n - nw)); return a - p

# ---------------------------------------------------------------- trees: how much of every 31 m square is woodland
cv = np.load(D + "sat/cover.npz"); cx, cy = np.meshgrid(FIN[0] + (np.arange(FIN[2] * 3) + .5) * FIN[4] / 3, FIN[1] + (np.arange(FIN[3] * 3) + .5) * FIN[4] / 3)
ii = ((LON0 + cx / KX - cv["lon0"]) / cv["s"]).astype(int); jj = ((cv["lat0"] - (LAT0 + cy / KY)) / cv["s"]).astype(int); W = cv["img"][jj, ii]
bl = lambda m: m.reshape(FIN[3], 3, FIN[2], 3).mean((1, 3)); wood = np.round(bl((W == 10) * 1. + (W == 20) * .4) * 3).astype(np.uint8); town = (bl((W == 50) * 1.) > .3).astype(np.uint8); COV = wood | town << 2
import gzip
b0 = pred(C).astype("<i2").tobytes(); p8 = (pred(R8) & 255).astype(np.uint8).tobytes(); blob = b0[0::2] + b0[1::2] + p8 + COV.tobytes()
open(OUT + "land.bin", "wb").write(blob); print("land.bin", len(blob), "packed", len(gzip.compress(blob, 9)))

# ---------------------------------------------------------------- the ground from above, its own shadows lightened, square to the game
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def utm(lat, lon, lon0=45.0):
    a = 6378137.0; f = 1 / 298.257223563; k0 = .9996; e2 = f * (2 - f); ep = e2 / (1 - e2); p = np.radians(lat); l = np.radians(np.asarray(lon) - lon0); n = a / np.sqrt(1 - e2 * np.sin(p) ** 2); t = np.tan(p) ** 2; c = ep * np.cos(p) ** 2; q = np.cos(p) * l
    m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * np.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * np.sin(4 * p) - 35 * e2 ** 3 / 3072 * np.sin(6 * p))
    return k0 * n * (q + (1 - t + c) * q ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep) * q ** 5 / 120) + 500000, k0 * (m + n * np.tan(p) * (q * q / 2 + (5 - t + 9 * c + 4 * c * c) * q ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep) * q ** 6 / 720))
SUN = np.array([math.sin(math.radians(133)) * math.cos(math.radians(58)), math.cos(math.radians(133)) * math.cos(math.radians(58)), math.sin(math.radians(58))])  # 17 April, about 11 in the morning
def photo(name, x0, y0, nx, ny, s, q, deshade):
    z = np.load(D + f"sat/{name}.npz"); X, Y = np.meshgrid(x0 + (np.arange(nx) + .5) * s, y0 + (np.arange(ny)[::-1] + .5) * s); e, n = utm(LAT0 + Y / KY, LON0 + X / KX); r = float(z["r"]); cc = [(float(z["n0"]) - n) / r - .5, (e - float(z["e0"])) / r - .5]
    I = np.stack([ndimage.map_coordinates(z["img"][..., k].astype(np.float32), cc, order=1, mode="reflect") for k in range(3)], -1) / 255
    lin = I ** 2.2; h = real(X, Y); gy, gx = np.gradient(h, -s, s); nl = np.sqrt(gx ** 2 + gy ** 2 + 1); ci = (-gx * SUN[0] - gy * SUN[1] + SUN[2]) / nl; k = (SUN[2] + deshade) / (np.maximum(ci, 0) + deshade); lin *= np.clip(k, .7, 1.9)[..., None]
    lum = lin @ np.array([.3, .59, .11]); lin = lin * .92 + lum[..., None] * .08; lin = lin / (1 + lin * .55) * 1.28; J = np.clip(lin, 0, 1) ** (1 / 2.2)
    return J, X, Y
J, X, Y = photo("near", FIN[0], FIN[1], 2600, 1850, 10., 60, .35)
def paint(J, s, x0, y0, keep):  # the road itself, so that it is there to see from far away
    from PIL import ImageDraw
    m = Image.new("L", (J.shape[1] * 3, J.shape[0] * 3)); d = ImageDraw.Draw(m); q = lambda p: ((p[0] - x0) / s * 3, (J.shape[0] - (p[1] - y0) / s) * 3)
    for e in E:
        for k in range(len(e["p"]) - 1):
            if not (e["t"][k] and e["t"][k + 1]): d.line([q(e["p"][k]), q(e["p"][k + 1])], fill=255, width=max(2, round(2 * e["w"] / s * 3)))
    a = np.asarray(m.resize((J.shape[1], J.shape[0]), Image.BOX), np.float32)[..., None] / 255 * keep; return J * (1 - a) + np.array([.47, .46, .45]) * a
J = paint(J, 10., FIN[0], FIN[1], .85); Image.fromarray((J * 255).round().astype(np.uint8)).save(OUT + "near.webp", quality=52, method=6)
K, X, Y = photo("far", FAR[0], FAR[1], 1600, 1600, 40., 60, .35); K = paint(K, 40., FAR[0], FAR[1], .6); Image.fromarray((K * 255).round().astype(np.uint8)).save(OUT + "far.webp", quality=48, method=6)
for f in ("near.webp", "far.webp"): print(f, os.path.getsize(OUT + f) // 1000, "kB")

# ---------------------------------------------------------------- write the roads: rails where the land falls away
def side(e, k, d):
    a, b = e["p"][max(0, k - 1)], e["p"][min(len(e["p"]) - 1, k + 1)]; t = (b - a) / np.hypot(*(b - a)); return e["p"][k] + np.array([t[1], -t[0]]) * d     # to the right
names, nid = [], {}
KU = re.compile("[\u0600-\u06ff]")
def nameof(e):
    n = e["nm"]
    if not n: return -1
    p = n["primary"]; en = next((v for k, v in (n["common"] or []) if k == "en"), "") if n["common"] else ""
    ku, la = (p, en) if KU.search(p) else ("", p); t = (ku.replace("شەقراوە", "شەقڵاوە").replace("رێگای", "ڕێگای"), la)
    if "بۆ هەولێر" in t[0]: t = ("ڕێگای پیرمام - شەقڵاوە", "")
    if t[1].startswith("Sarma"): t = ("شەقامی سەرمەیدان", "Sarmaidan Street")
    t = {"تونێلی پیرمام": ("تونێلی مەسیف (پیرمام)", "Masif (Pirmam) Tunnel"), "ڕێگای پیرمام": ("ڕێگای پیرمام", "Pirmam Road"), "ڕێگای شەقڵاوە": ("ڕێگای شەقڵاوە", "Shaqlawa Road"), "ڕێگای هەولێر - شەقڵاوە": ("ڕێگای هەولێر - شەقڵاوە", "Erbil - Shaqlawa Road"), "ڕێگای پیرمام - شەقڵاوە": ("ڕێگای پیرمام - شەقڵاوە", "Pirmam - Shaqlawa Road"), "ڕێگای شەقڵاوە - تەوسکە": ("ڕێگای شەقڵاوە - تەوسکە", "Shaqlawa - Tawska Road")}.get(t[0], t)
    if t[1].lower() == "sarkand road": t = ("ڕێگای سەرکەند", "Sarkand Road")
    if t not in nid: nid[t] = len(names); names.append(list(t))
    return nid[t]
SAF = ("ڕێگای چیای سەفین", "Safin Mountain Road"); rows = []; ids = {}; pts_n = 0; railm = 0
def nn(k):
    if isinstance(k, int): return k
    return ids.setdefault(k, NN + len(ids))
mid = [0]
for j, e in enumerate(E):
    up = e["cls"] in ("residential", "track"); n = nameof(e)
    if up:
        if SAF not in nid: nid[SAF] = len(names); names.append(list(SAF))
        n = nid[SAF]
    m = len(e["p"]); fl = np.zeros((m, 2), bool)
    if not e["t"].all():
        for sd in (0, 1):
            o = [side(e, k, (1 if sd else -1) * (e["w"] + 14)) for k in range(m)]; o = np.array(o); d = np.minimum.reduce([e["h"] - land(*np.array([side(e, k, (1 if sd else -1) * (e["w"] + q)) for k in range(m)]).T) for q in (14, 20)])
            f = (d > (4.5 if up else 5.5)) & ~e["t"] & ~e["o"]; f = ndimage.binary_opening(ndimage.binary_closing(f, iterations=3), iterations=2); jn = (e["s"] > 22) & (e["s"] < e["s"][-1] - 22); nb = np.zeros(m, bool)
            for k in range(m):  # no rail across another road
                q = side(e, k, (1 if sd else -1) * (e["w"] + .8)); dd, i = RT.query(q, k=14); nb[k] = any(dd[z] < RD[i[z], 3] + 1 and (RD[i[z], 4] != j or abs(RD[i[z], 5] - e["s"][k]) > 40) for z in range(14))
            fl[:, sd] = f & jn & ~nb; railm += fl[:, sd].sum() * 9
    parts = max(1, round(e["s"][-1] / 180)); cuts = np.unique(np.round(np.linspace(0, m - 1, parts + 1)).astype(int))
    for a, b in zip(cuts[:-1], cuts[1:]):
        na, nb = nn(e["a"]) if a == 0 else ("m", id(e), a), nn(e["b"]) if b == m - 1 else ("m", id(e), b); na, nb = (ids.setdefault(q, NN + len(ids)) if isinstance(q, tuple) else q for q in (na, nb))
        lx = ly = 0; c = []; h = []; lh = 0
        for k in range(a, b + 1):
            X, Y, Hh = round(e["p"][k][0] * 10), round(e["p"][k][1] * 10), round(e["h"][k] * 10); c.append(f"{X - lx} {Y - ly}"); lx, ly = X, Y; h.append(f"{Hh - lh}" + ("t" if e["t"][k] else "o" if e["o"][k] else "b" if fl[k].all() else "l" if fl[k, 0] else "r" if fl[k, 1] else "")); lh = Hh
        rows.append(f"{CLS.index('residential' if up else e['cls'])},{int(e['one'])},{round(e['w'] * 10)},{n},{na},{nb},{-1 if e['t'][a:b + 1].all() else 0},{' '.join(c)}|{' '.join(h)}"); pts_n += b - a + 1
open(OUT + "roads.csv", "w").write("\n".join(rows)); print("roads", len(rows), "pieces", pts_n, "points", os.path.getsize(OUT + "roads.csv") // 1000, "kB, rails", railm, "m", names)

# ---------------------------------------------------------------- the houses beside the road
KIND = dict(house=0, shop=2, shed=3, mosque=4, civic=5); B = [b for b in pq.read_table(D + "building.parquet").to_pylist()]
g = shapely.transform(shapely.from_wkb([b["geometry"] for b in B]), lambda c: np.column_stack(((c[:, 0] - LON0) * KX, (c[:, 1] - LAT0) * KY))); cen = shapely.centroid(g); cxy = np.column_stack([shapely.get_x(cen), shapely.get_y(cen)])
ALL = shapely.MultiLineString([e["p"][~(e["t"])] for e in E if (~e["t"]).sum() > 1]); LN = [(shapely.LineString(e["p"]), e["w"], e["t"].all()) for e in E]; dist = shapely.distance(ALL, cen); ok = np.flatnonzero((dist < 130) & (out(*cxy.T) > 0)); rng = np.random.default_rng(11); tiles = collections.defaultdict(list); cnt = collections.Counter(); T = 2000
have = set(json.load(open(ROOT + "/game/data/manifest.json"))["tiles"]); skipped = 0
for i in ok:
    q = g[i]; q = max(q.geoms, key=lambda k: k.area) if q.geom_type == "MultiPolygon" else q
    if q.area < 18 or dist[i] > 130: continue
    d = shapely.distance(ALL, q); w = next((w for L, w, _ in LN if shapely.distance(L, cen[i]) - dist[i] < .5), 6)
    if d < w + 1.2: cnt["on road"] += 1; continue
    q = shapely.Polygon(q.exterior).simplify(.45)
    if not q.is_valid or q.is_empty or q.geom_type != "Polygon": continue
    b = B[i]; r = float(rng.random()); s = ((b["names"] or {}).get("primary") or "").lower(); cl = b["class"]; hgt = b["height"] or (b["num_floors"] or 0) * 3.4
    k = "mosque" if cl == "mosque" or "مزگ" in s else "civic" if b["subtype"] in ("education", "medical", "civic") else "shed" if q.area > 1400 or cl in ("warehouse", "industrial") else "shop" if d < 22 and q.area > 60 and r < .7 else "house"
    if not hgt or hgt > 40: hgt = {"house": 3.6 if q.area < 55 or r < .3 else 6.9, "shop": 4.2 if r < .4 else 7.4, "shed": 6.5, "mosque": 7.5, "civic": 7.4}[k] + float(rng.uniform(-.3, .5))
    c = list(shapely.geometry.polygon.orient(q, 1).exterior.coords)[:-1]; tx, ty = math.floor(cxy[i][0] / T), math.floor(cxy[i][1] / T); lx = ly = 0; o = []
    for x, y in c: X, Y = round((x - tx * T) * 10), round((y - ty * T) * 10); o.append(f"{X - lx} {Y - ly}"); lx, ly = X, Y
    tiles[tx, ty].append(f"{KIND[k]},{round(hgt * 10)},{' '.join(o)}"); cnt[k] += 1
import glob
for f in glob.glob(OUT + "b/*"): os.remove(f)
os.makedirs(OUT + "b", exist_ok=True); size = 0
for (a, b), l in tiles.items(): f = OUT + f"b/{a}_{b}.csv"; open(f, "w").write("kind,height_dm,outline_dm\n" + "\n".join(l)); size += os.path.getsize(f)
print("houses", dict(cnt), "tiles", len(tiles), size // 1000, "kB; also a city tile:", [k for k in (f"{a}_{b}" for a, b in tiles) if k in have])

# ---------------------------------------------------------------- the lake behind the Bastora dam, tunnel mouths, places
rr = np.array(LAKE.simplify(4).exterior.coords)[:-1]; lakes = [[round(LH, 1), [round(v) for v in rr.ravel().tolist()]]]; print("lake", len(rr), "points at", round(LH, 1), "real height", round(LZ))
mouths = []
for e in E:
    f = e["t"].astype(int); d = np.diff(f)
    for k in np.flatnonzero(d): i, s = (k + 1, 1) if d[k] > 0 else (k, -1); q = e["p"][min(len(e["p"]) - 1, max(0, i + s))] - e["p"][i]; q /= np.hypot(*q); mouths.append([round(float(v), 2) for v in (*e["p"][i], e["h"][i], *q, e["w"])])     # where, how high, which way is in
for x0, y0, x1, y1, name in ((9000, 11500, 35000, 30000, "relief"),) if "look" in sys.argv else ():
    gy, gx = np.gradient(fine, FIN[4]); sh = np.clip((gx * .6 - gy * .6 + .9) / np.sqrt(gx ** 2 + gy ** 2 + 1) * 160, 0, 255)[::-1]; Image.fromarray(sh.astype(np.uint8)).resize((1664, 1184)).save(ROOT + "/out/relief.png")
mw = sorted(m for m in mouths if m[3] > 0); LM = [("Masif Tunnel", "تونێلی مەسیف", (mw[0][0] + mw[1][0]) / 2, (mw[0][1] + mw[1][1]) / 2, 12), ("Shaqlawa", "شەقڵاوە", 27990, 23614, 8), ("Top of Mount Safin", "لووتکەی چیای سەفین", PEAK[0], PEAK[1], 10)]
TOWNS = [("American Village", "گوندی ئەمریکی", 13629, 13673, 0), ("Okhsar", "ئۆخسەر", 14176, 14333, 0), ("Bastora", "بەستۆڕە", 13699, 16108, 1), ("Sewaka", "سێوەکە", 15218, 16638, 0), ("Khanzad", "خانزاد", 15635, 17778, 0), ("Banaman", "بانەمان", 15379, 18261, 0), ("Pirmam (Masif)", "پیرمام (مەسیف)", 17373, 21247, 1), ("Kore", "کۆڕێ", 20457, 23158, 1), ("Othman Bak", "عوسمان بەگ", 23141, 24531, 0), ("Sarmaidan", "سەرمەیدان", 27197, 24314, 0), ("Shaqlawa", "شەقڵاوە", 28700, 23330, 1), ("Mount Safin", "چیای سەفین", 28900, 20700, 1)]   # as in the map data's own list of towns and villages
places = [dict(t="landmark", x=round(x, 1), y=round(y, 1), en=e, ku=k, h=h) for e, k, x, y, h in LM] + [dict(t="district", x=x, y=y, ku=k, en=e, big=b, say="Mountain" if e.startswith("Mount") else "Town" if b else "Village") for e, k, x, y, b in TOWNS]
json.dump(dict(places=places, plate=[round(v, 2) for v in PLATE], far=FAR, fin=FIN, tiles=sorted(f"{a}_{b}" for a, b in tiles), names=names, first=NN, lakes=lakes, mouths=mouths, top=[round(PEAK[0], 1), round(PEAK[1], 1), round(PEAK[2] - REF, 1), round(PEAK[2])], size=dict(land=len(blob), near=os.path.getsize(OUT + "near.webp"), far=os.path.getsize(OUT + "far.webp"), roads=os.path.getsize(OUT + "roads.csv"))), open(OUT + "info.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("mouths", mouths)
