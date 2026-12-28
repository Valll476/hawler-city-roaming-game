"""Turn data/*.parquet into the compact text files the game loads (game/data/)."""
import collections, heapq, json, math, os, re, shutil
import numpy as np, pyarrow.parquet as pq, shapely, shapely.ops
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box

LON0, LAT0 = 44.0092, 36.1912
KX, KY = math.cos(math.radians(LAT0)) * 111320, 110950
OUT = "game/data"; shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT + "/b")
def load(n, cols=None): return pq.read_table(f"data/{n}.parquet", columns=cols).to_pylist()
def proj(g): return shapely.transform(g, lambda c: np.column_stack(((c[:, 0] - LON0) * KX, (c[:, 1] - LAT0) * KY)))
def geo(x): return proj(shapely.from_wkb(x["geometry"]))
def dm(v): return int(round(v * 10))

# ---------- names -------------------------------------------------------------
def names_of(x):
    n = x.get("names")
    if not n: return None
    c = dict(n["common"] or []); p = (n["primary"] or "").strip()
    latin = lambda s: bool(s) and bool(re.search(r"[A-Za-z]", s)) and not re.search(r"[\u0600-\u06ff]", s)
    en = next((s for s in (c.get("en"), c.get("ku-Latn"), c.get("ku"), p) if latin(s)), "")
    ku = c.get("ckb") or ("" if latin(p) else p) or ""
    if latin(ku): ku = ""
    en = re.sub(r"\bStr?\.$", "Street", en.strip()); en = re.sub(r"\s+", " ", en)
    return (ku.strip(), en) if (ku or en) else None

# ---------- roads -------------------------------------------------------------
CLS = ["motorway","trunk","primary","secondary","tertiary","unclassified","residential","living_street","service","track","pedestrian","link"]
#            half width: one-way, two-way
HW = {"motorway":(6.6,7.5),"trunk":(6.2,7.5),"primary":(5.6,6.8),"secondary":(5.2,6.2),"tertiary":(4.4,5.2),"unclassified":(3.6,4.4),
      "residential":(3.6,4.2),"living_street":(2.8,3.2),"service":(2.8,3.0),"track":(2.0,2.0),"pedestrian":(2.4,2.4),"link":(3.6,4.2)}
BOX = box((43.862 - LON0) * KX, (36.072 - LAT0) * KY, (44.158 - LON0) * KX, (36.308 - LAT0) * KY)
segs = []
for x in load("segment", ["id","subtype","class","subclass","names","connectors","level_rules","access_restrictions","geometry","routes"]):
    if x["subtype"] != "road" or x["class"] in ("footway","path","steps","cycleway","unknown","bridleway"): continue
    g = geo(x)
    if g.length < 1: continue
    g = g.intersection(BOX) if not BOX.contains(g) else g      # clip to the playable box
    if g.geom_type != "LineString" or g.length < 1: continue
    x["g"] = g; segs.append(x)
use = collections.Counter(c["connector_id"] for x in segs for c in x["connectors"])
names, name_ix = [], {}
def nid(n):
    if not n: return -1
    if n not in name_ix: name_ix[n] = len(names); names.append(n)
    return name_ix[n]
# one street often carries several spellings: prefer the variant with an English name for the same Kurdish name
best = {}
for x in segs:
    n = names_of(x); x["n"] = n
    if n and n[0] and n[1]: best.setdefault(n[0], collections.Counter())[n[1]] += 1
for x in segs:
    n = x["n"]
    if n and n[0] in best: x["n"] = (n[0], best[n[0]].most_common(1)[0][0])

node_ix, node_xy = {}, []
def node(key, p):
    if key not in node_ix: node_ix[key] = len(node_xy); node_xy.append(p)
    return node_ix[key]
E = []   # dict per edge
for x in segs:
    g = x["g"]; L = g.length
    cuts = {0.0: None, 1.0: None}
    for c in x["connectors"]:
        if use[c["connector_id"]] > 1 or c["at"] in (0.0, 1.0): cuts[c["at"]] = c["connector_id"]
    for r in x["level_rules"] or []:
        for t in r["between"] or []:
            if not any(abs(t - k) * L < 1.5 for k in cuts): cuts[t] = f"{x['id']}@{t}"
    ts = sorted(cuts)
    one = 0
    for a in x["access_restrictions"] or []:
        w = a["when"] or {}
        if a["access_type"] == "denied" and w.get("heading") and not w.get("mode") and not w.get("vehicle") and not w.get("using"):
            one = 1 if w["heading"] == "backward" else -1
    cls = "link" if x["subclass"] == "link" else x["class"]
    for a, b in zip(ts, ts[1:]):
        if (b - a) * L < 0.3: continue
        s = shapely.ops.substring(g, a, b, normalized=True) if (a, b) != (0.0, 1.0) else g
        if s.geom_type != "LineString" or s.length < 0.3: continue
        co = list(s.coords); mid = (a + b) / 2; lev = 0
        for r in x["level_rules"] or []:
            t = r["between"] or [0, 1]
            if t[0] <= mid <= t[1]: lev = r["value"] or 0
        na = node(cuts[a] or f"{x['id']}@{a}", co[0]); nb = node(cuts[b] or f"{x['id']}@{b}", co[-1])
        if one == -1: co.reverse(); na, nb = nb, na
        # long roads are cut into ~180 m pieces so they stream with the city
        whole = LineString(co); k = max(1, math.ceil((whole.length - 60) / 180)); prev = na
        for j in range(k):
            sub = shapely.ops.substring(whole, j * 180, whole.length if j == k - 1 else (j + 1) * 180) if k > 1 else whole
            nxt = nb if j == k - 1 else node(f"{x['id']}@{a}+{j}", sub.coords[-1])
            E.append(dict(c=cls, one=1 if one else 0, lev=lev, n=nid(x["n"]), a=prev, b=nxt, g=sub)); prev = nxt
print("edges", len(E), "nodes", len(node_xy), "names", len(names), "km", round(sum(e["g"].length for e in E) / 1000))

# ---------- citadel mound -----------------------------------------------------
infra = load("infrastructure", ["names","geometry","class","subtype"])
cit = next(geo(x) for x in infra if x["class"] == "wall" and x["names"] and "قەڵای هەولێر" in x["names"]["primary"])
cit = Polygon(cit.exterior).simplify(1.5) if cit.geom_type == "Polygon" else Polygon(cit.coords).simplify(1.5)
MH, MR = 24.0, 46.0
def mound(x, y):
    d = cit.distance(Point(x, y)) if abs(x) < 400 and abs(y) < 400 else 1e9
    if d >= MR: return 0.0
    t = 1 - d / MR; return MH * t * t * (3 - 2 * t)
print("citadel r", [round(v) for v in cit.bounds], "area", round(cit.area))

# ---------- grade separation --------------------------------------------------
HL = {2: 11.5, 1: 6.2, 0: 0.0, -1: -5.6, -2: -10.5, 3: 16}
adj = collections.defaultdict(list)
for i, e in enumerate(E): adj[e["a"]].append((e["b"], i)); adj[e["b"]].append((e["a"], i))
tree = STRtree([e["g"] for e in E])
flat, ramp = 11.0, 105.0
def prof(d): t = min(1, max(0, (d - flat) / ramp)); return 1 - t * t * (3 - 2 * t)
anch = {+1: collections.defaultdict(list), -1: collections.defaultdict(list)}  # edge -> [(s, H)]
spans = collections.defaultdict(list)                                          # edge -> [(s, half)]
def w_of(e): return HW[e["c"]][0 if e["one"] else 1]
nx = 0
for i, e in enumerate(E):
    if not e["lev"]: continue
    for j in tree.query(e["g"], predicate="intersects"):
        f = E[j]
        if j == i or f["lev"] == e["lev"] or f["c"] == "pedestrian" or {e["a"], e["b"]} & {f["a"], f["b"]}: continue
        if f["lev"] and j < i: continue
        q = e["g"].intersection(f["g"])
        for p in ([q] if q.geom_type == "Point" else [k for k in getattr(q, "geoms", []) if k.geom_type == "Point"]):
            nx += 1
            for k, o in ((i, f), (j, e)):
                k_e = E[k]; s = k_e["g"].project(p); H = HL.get(k_e["lev"], 0)
                if H: anch[1 if H > 0 else -1][k].append((s, H))
                if k_e["lev"] > o["lev"]: spans[k].append((s, w_of(o) + 5))
print("grade crossings", nx)
nodeh = {}
for sg in (1, -1):
    # Dijkstra per anchor (few hundred, short range); combine by max of |h|
    H = collections.defaultdict(float)
    for k, lst in anch[sg].items():
        for s, h in lst:
            e = E[k]; L = e["g"].length; D = {}; pq_ = [(s, e["a"]), (L - s, e["b"])]; heapq.heapify(pq_)
            while pq_:
                d, u = heapq.heappop(pq_)
                if u in D or d > flat + ramp: continue
                D[u] = d; H[u] = max(H[u], abs(h) * prof(d))
                for v, j in adj[u]:
                    if v not in D: heapq.heappush(pq_, (d + E[j]["g"].length, v))
    nodeh[sg] = H
def dist_node_h(sg, d, h0):  # continue a node's height along an edge: invert the profile numerically
    return 0
def edge_h(i, s, L, cache={}):
    """height at arclength s: max of own anchors and of anchors reached through either end"""
    h = 0
    for sg in (1, -1):
        best = 0
        for t, H in anch[sg].get(i, ()): best = max(best, abs(H) * prof(abs(s - t)))
        for u, du in ((E[i]["a"], s), (E[i]["b"], L - s)):
            hu = nodeh[sg].get(u, 0)
            if hu > 0.01:
                top = 6.2 if sg > 0 else 5.6
                if hu > top: top = hu if hu > 11 else 11.5
                r = min(1, hu / top)        # solve smoothstep for the distance at which the profile equals hu
                lo, hi = 0.0, 1.0
                for _ in range(24):
                    m = (lo + hi) / 2
                    if 1 - m * m * (3 - 2 * m) > r: lo = m
                    else: hi = m
                best = max(best, top * prof(flat + lo * ramp + du) if r < 1 else top * prof(du))
        h += sg * best
    return h

# ---------- widths: do not run over parallel carriageways or through houses ---
B = load("building", ["height","num_floors","class","subtype","names","sources","geometry"])
bg = shapely.from_wkb([b["geometry"] for b in B]); bg = proj(bg)
btree = STRtree(bg)
def heading(g, s):
    p, q = g.interpolate(max(0, s - 2)), g.interpolate(min(g.length, s + 2)); return math.atan2(q.y - p.y, q.x - p.x)
for i, e in enumerate(E):
    g = e["g"]; L = g.length; w = w_of(e); n = max(1, min(6, int(L // 25))); par, cl = [], []
    for k in range(n):
        s = L * (k + .5) / n; p = g.interpolate(s); h = heading(g, s)
        for j in tree.query(p.buffer(2 * w)):
            f = E[j]
            if j == i or f["lev"] != e["lev"] or f["c"] in ("track", "pedestrian"): continue
            d = f["g"].distance(p)
            if d < 0.5 or d > w + w_of(f): continue
            sj = f["g"].project(p)
            if 0.5 < sj < f["g"].length - 0.5 and abs(math.sin(heading(f["g"], sj) - h)) < 0.3 and not ({e["a"], e["b"]} & {f["a"], f["b"]}):
                par.append(d * w / (w + w_of(f)))
        if e["lev"] == 0 and e["c"] not in ("motorway", "trunk", "track"):
            bi = btree.query_nearest(p, max_distance=w + 1, all_matches=False)
            if len(bi): cl.append(max(0, bg[bi[0]].distance(p) - 0.7))
    if par: w = min(w, max(2.4, sorted(par)[len(par) // 2]))
    if cl: w = min(w, max(2.2, min(cl) if len(cl) < 3 else sorted(cl)[len(cl) // 4]))
    e["w"] = w

rows = ["class,oneway,halfwidth_dm,name,from,to,level,points"]
total = 0; EP = []
for i, e in enumerate(E):
    g = e["g"]; L = g.length
    hot = i in anch[1] or i in anch[-1] or any(nodeh[s].get(u, 0) > .02 for s in (1, -1) for u in (e["a"], e["b"]))
    nearcit = abs(g.centroid.x) < 420 and abs(g.centroid.y) < 420 and cit.distance(g) < MR + 2
    if hot or nearcit:
        st = 8 if hot else 5; ss = sorted({0, L, *np.linspace(0, L, max(2, int(L // st) + 1)).tolist(), *[g.project(Point(c)) for c in g.coords]})
        P = [g.interpolate(s) for s in ss]; hs = [edge_h(i, s, L) for s in ss] if hot else [0] * len(ss)
        op = [any(abs(s - t) < r for t, r in spans.get(i, ())) for s in ss]
        pts = [(p.x, p.y) for p in P]
    else:
        pts = list(g.simplify(0.35).coords); hs = None
    lx = ly = 0; out = []
    for k, (x, y) in enumerate(pts):
        X, Y = dm(x), dm(y); out.append(f"{X-lx} {Y-ly}"); lx, ly = X, Y
    s = " ".join(out)
    if hs and any(abs(h) > .02 for h in hs): s += "|" + " ".join(str(dm(h)) + ("o" if o else "") for h, o in zip(hs, op))
    rows.append(f"{CLS.index(e['c'])},{e['one']},{dm(e['w'])},{e['n']},{e['a']},{e['b']},{e['lev']},{s}")
open(f"{OUT}/roads.csv", "w").write("\n".join(rows))
json.dump([list(n) for n in names], open(f"{OUT}/names.json", "w"), ensure_ascii=False, separators=(",", ":"), indent=0)

# ---------- buildings ---------------------------------------------------------
KIND = dict(house=0, tower=1, shop=2, shed=3, mosque=4, civic=5, church=6, citadel=7, roof=8, green=9, mall=10)
drv = [e for e in E if e["c"] not in ("track", "pedestrian")]
dtree = STRtree([e["g"] for e in drv]); major = STRtree([e["g"] for e in E if e["c"] in ("primary", "secondary", "trunk", "tertiary")])
mosques_pl = [geo(p) for p in load("place", ["geometry", "basic_category", "confidence"]) if p["basic_category"] in ("muslim_place_of_worship", "mosque")]
rng = np.random.default_rng(7)
tiles = collections.defaultdict(list); T = 2000; drop = collections.Counter(); kinds = collections.Counter()
hit = set(btree.query([e["g"] for e in drv if e["lev"] == 0], predicate="intersects")[1].tolist())
mb = {k: major.geometries[k] for k in ()}
near_major = np.full(len(bg), 99.0); q = major.query_nearest(shapely.centroid(bg), max_distance=60, return_distance=True, all_matches=False)
near_major[q[0][0]] = q[1]
for i, (b, g) in enumerate(zip(B, bg)):
    if g.geom_type == "MultiPolygon": g = max(g.geoms, key=lambda k: k.area)
    A = g.area
    if A < 14: drop["tiny"] += 1; continue
    if i in hit and b["class"] != "mosque" and A < 3000: drop["on road"] += 1; continue
    g = Polygon(g.exterior).simplify(0.45)
    if g.is_empty or not g.is_valid or g.geom_type != "Polygon": drop["bad"] += 1; continue
    c = g.centroid; nm = names_of(b); s = " ".join(nm).lower() if nm else ""
    h, fl, cl, st = b["height"] or 0, b["num_floors"] or 0, b["class"], b["subtype"]
    if h >= 190 or (("villa" in s) and h > 14): h = 0
    k = None; r = float(rng.random())
    if cl == "mosque" or "مزگ" in s or "mosque" in s: k = "mosque"
    elif cl in ("church", "cathedral", "chapel") or "church" in s or "کەنیسە" in s or "كنيسة" in s: k = "church"
    elif cl in ("roof", "carport"): k = "roof"
    elif cl in ("greenhouse",): k = "green"
    elif "mall" in s or "مۆڵ" in s: k = "mall"
    elif cl in ("warehouse", "industrial", "hangar", "garage", "garages", "stable", "barn"): k = "shed"
    elif cl in ("school", "college", "hospital", "university", "kindergarten", "government", "civic", "public", "library") or st in ("education", "medical", "civic"): k = "civic"
    elif cit.contains(c): k = "citadel"
    elif cl in ("commercial", "retail", "office", "hotel"): k = "shop"
    if not h and fl: h = fl * 3.4 + 0.6
    if k is None:
        if h >= 20: k = "tower"
        elif A > 1400: k = "shed" if near_major[i] > 45 or r < .5 else "shop"
        elif near_major[i] < 24 and A > 60: k = "shop" if r < .75 else "house"
        else: k = "house"
    elif k == "shop" and h >= 24: k = "tower"
    if not h:
        if k == "house": h = 3.4 if A < 45 else 3.9 if r < .22 else 7.2 if r < .86 else 10.4
        elif k == "shop": h = 4.2 if r < .25 else 7.6 if r < .62 else 11 if r < .9 else 14.4
        elif k == "shed": h = 6.5 + 3 * r
        elif k == "mosque": h = 7.5
        elif k == "civic": h = 7.4 if r < .5 else 11
        elif k == "church": h = 9
        elif k == "citadel": h = 4.2 if r < .5 else 7
        elif k == "roof": h = 5
        elif k == "green": h = 3.2
        elif k == "mall": h = 15
        elif k == "tower": h = 34
        if k in ("house", "shop", "citadel"): h += float(rng.uniform(-.4, .5))
    if k == "mall": h = max(h, 14)
    h = max(2.6, min(h, 185))
    co = list(shapely.geometry.polygon.orient(g, 1).exterior.coords)[:-1]
    tx, ty = math.floor(c.x / T), math.floor(c.y / T); ox, oy = tx * T, ty * T
    lx = ly = 0; out = []
    for x, y in co:
        X, Y = dm(x - ox), dm(y - oy); out.append(f"{X-lx} {Y-ly}"); lx, ly = X, Y
    tiles[tx, ty].append(f"{KIND[k]},{dm(h)},{' '.join(out)}"); kinds[k] += 1
sz = []
for (tx, ty), l in tiles.items():
    f = f"{OUT}/b/{tx}_{ty}.csv"; open(f, "w").write("kind,height_dm,outline_dm\n" + "\n".join(l)); sz.append(os.path.getsize(f))
print("buildings", sum(kinds.values()), dict(kinds), dict(drop), "tiles", len(sz), "max kB", max(sz) // 1000, "total MB", sum(sz) / 1e6)
B = None

# ---------- ground areas ------------------------------------------------------
AK = {"farmland":0,"meadow":0,"orchard":1,"plant_nursery":1,"allotments":1,"industrial":2,"commercial":2,"retail":2,"construction":3,"brownfield":3,"quarry":3,
      "park":4,"garden":5,"grass":5,"grassland":6,"wood":7,"forest":7,"scrub":6,"shrubbery":7,"pitch":8,"track":9,"cemetery":10,"grave_yard":10,"plaza":11,"pedestrian":11,
      "playground":12,"stadium":13,"parking":14,"apron":17,"water":15,"theme_park":4,"zoo":4,"recreation_ground":4,"school":16,"university":16,"college":16,"hospital":16}
areas = []
for f in ("land_use", "land", "water", "infrastructure"):
    for x in load(f, ["class", "subtype", "geometry"]):
        k = AK.get(x["class"]);
        if f == "water": k = 15 if x["class"] not in ("stream", "drain", "ditch", "hot_spring", "waterfall", "wastewater") else None
        if k is None: continue
        g = geo(x)
        for p in ([g] if g.geom_type == "Polygon" else [q for q in getattr(g, "geoms", []) if q.geom_type == "Polygon"]):
            if p.area < 25: continue
            if cit.distance(p) < MR and k != 11: p = p.difference(cit.buffer(MR))
            if p.geom_type != "Polygon" or p.is_empty: continue
            p = p.simplify(0.6)
            if p.is_empty or p.area < 25: continue
            areas.append((k, p))
areas.sort(key=lambda t: -t[1].area)
def cut(L):  # a nature reserve can reach 100 km out: keep only what lies in and just around the city; further pieces go to the end
    a, b = [], []
    for k, p in L:
        x0, y0, x1, y1 = p.bounds; q = p if min(x0, y0) > -14800 and max(x1, y1) < 14800 else p.buffer(0).intersection(shapely.box(-14000, -14000, 14000, 14000)); q = sorted((g for g in getattr(q, "geoms", [q]) if g.geom_type == "Polygon" and g.area > 200), key=lambda g: -g.area)
        a += [(k, g) for g in q[:1]]; b += [(k, g) for g in q[1:]]
    return a + b
areas = cut(areas)
def ring(co):
    lx = ly = 0; out = []
    for x, y in list(co)[:-1]:
        X, Y = dm(x), dm(y); out.append(f"{X-lx} {Y-ly}"); lx, ly = X, Y
    return " ".join(out)
open(f"{OUT}/areas.csv", "w").write("kind,rings_dm\n" + "\n".join(f"{k}," + "|".join([ring(p.exterior.coords)] + [ring(h.coords) for h in p.interiors if Polygon(h).area > 20]) for k, p in areas))
print("areas", len(areas))

# ---------- points, lines, districts, landmarks -------------------------------
pts = []
def pt(t, x, y, **k): pts.append(dict(t=t, x=round(x, 1), y=round(y, 1), **k))
for x in load("land", ["class", "geometry"]):
    g = geo(x)
    if x["class"] == "tree" and g.geom_type == "Point": pt("tree", g.x, g.y)
    if x["class"] == "tree_row" and g.geom_type == "LineString":
        for s in np.arange(0, g.length, 9): p = g.interpolate(s); pt("tree", p.x, p.y)
for x in infra:
    g = geo(x)
    if x["class"] == "traffic_signals" and g.geom_type == "Point": pt("signal", g.x, g.y)
    if x["class"] == "minaret": c = g.centroid; pt("minaret", c.x, c.y)
    if x["class"] == "fountain": c = g.centroid; pt("fountain", c.x, c.y)
    if x["class"] == "aerialway_station": c = g.centroid; pt("cable", c.x, c.y)
    if x["class"] in ("runway", "taxiway") and g.geom_type == "LineString": pt(x["class"], *g.coords[0], l=[[round(a, 1), round(b, 1)] for a, b in g.simplify(1).coords])
    if x["class"] == "power_tower": pt("pylon", g.centroid.x, g.centroid.y)
for x in load("land_use", ["class", "geometry", "names"]):
    if x["class"] == "stadium":
        g = geo(x)
        if g.geom_type == "Polygon" and g.area > 14000:
            r = g.minimum_rotated_rectangle.exterior.coords; c = g.centroid
            a, b = LineString(r[:2]).length, LineString(r[1:3]).length; ang = math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0])
            if b > a: a, b, ang = b, a, ang + math.pi / 2
            pt("stadium", c.x, c.y, a=round(a / 2, 1), b=round(b / 2, 1), r=round(ang, 3)); print("stadium", names_of(x), round(c.x), round(c.y), round(a), round(b))
seen = {}
for x in load("division", ["subtype", "names", "geometry"]):
    n = names_of(x)
    if not n or x["subtype"] not in ("neighborhood", "locality", "macrohood", "microhood"): continue
    g = geo(x).centroid; key = n[1].lower() or n[0]
    if key in seen and math.dist(seen[key], (g.x, g.y)) < 900: continue
    seen[key] = (g.x, g.y); pt("district", g.x, g.y, ku=n[0], en=n[1], big=1 if x["subtype"] in ("locality", "macrohood") else 0)
pt("citadel", 0, 0, l=[[round(a, 1), round(b, 1)] for a, b in cit.exterior.coords[:-1]], h=MH, r=MR)
exec(open("tools/landmarks.py").read()); LM = LM  # then run tools/places.py for the rest
for en, ku, lo, la in LM: pt("landmark", (lo - LON0) * KX, (la - LAT0) * KY, en=en, ku=ku)
open(f"{OUT}/places.json", "w").write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in pts) + "\n]")
print(collections.Counter(p["t"] for p in pts))
for f in ("roads.csv", "names.json", "areas.csv", "places.json"): print(f, os.path.getsize(f"{OUT}/{f}") // 1000, "kB")

man = dict(tiles=sorted(f"{a}_{b}" for a, b in tiles), sizes={f: os.path.getsize(f"{OUT}/{f}") for f in ("roads.csv", "names.json", "areas.csv", "places.json")},
           buildings=sum(kinds.values()), box=[round(v) for v in BOX.bounds])
json.dump(man, open(f"{OUT}/manifest.json", "w"))
