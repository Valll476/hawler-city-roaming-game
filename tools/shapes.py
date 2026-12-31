# Pulls the true outlines of the landmark buildings out of the open map data into game/js/shapes.js, and lays the
# bazaar's covered lanes out inside its real walls.  .venv/bin/python -W ignore tools/shapes.py
import math, json, re, os
import pyarrow.parquet as pq
import numpy as np, shapely
from shapely import affinity, STRtree
from shapely.geometry import Point, Polygon, LineString, box
from shapely.ops import unary_union, linemerge
D = os.path.join(os.path.dirname(__file__), '..')
KX, KZ = math.cos(math.radians(36.1912)) * 111320, 110950
T = lambda a: np.column_stack([(a[:, 0] - 44.0092) * KX, -(a[:, 1] - 36.1912) * KZ])
rows = []
for n in ('infrastructure', 'water', 'land_use', 'building'):
    t = pq.read_table(f'{D}/data/{n}.parquet')
    g = shapely.transform(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)), T); cl = t['class'].to_pylist(); nm = t['names'].to_pylist() if n != 'building' else [None] * len(g)
    rows += [(n, c, ((m or {}).get('primary') or '') + ' ' + ' '.join(v for _, v in ((m or {}).get('common') or [])), q) for c, m, q in zip(cl, nm, g)]
B = [r[3] for r in rows if r[0] == 'building' and r[3].geom_type == 'Polygon']; TR = STRtree(B)
near = lambda g: [B[i] for i in TR.query(g, predicate='intersects')]
r1 = lambda v: round(v, 1) + 0.0
def ring(g, tol=.25): # outline with the inside on the left as seen from above, which is how the game wants its walls
    g = g.simplify(tol); co = list(g.exterior.coords)[:-1]; a = sum(co[i][0] * co[(i + 1) % len(co)][1] - co[(i + 1) % len(co)][0] * co[i][1] for i in range(len(co)))
    return [[r1(x), r1(z)] for x, z in (co if a < 0 else co[::-1])]
def at(x, z, big=False): # the building standing on this spot
    c = near(Point(x, z)) or [B[TR.nearest(Point(x, z))]]
    return (max if big else min)(c, key=lambda g: g.area)
def mid(g): x0, z0, x1, z1 = g.bounds; return [r1((x0 + x1) / 2), r1((z0 + z1) / 2)]

O = {'b': {}, 'hide': []}
for k, (x, z, *big) in dict(
    dm1=(-3870, -1096), dm2=(-3829, -1143), dm3=(-3823, -1196), nr1=(171, 413, 1), nr2=(340, 375), nr3=(341, 390),
    e1=(-260, 1814), e1p=(-285, 1830, 1), qa=(-575, -2770), qb=(-500, -2815), qc=(-450, -2750), qd=(-540, -2710), qm=(-515, -2750),
    la=(-2310, -1434), lb=(-2333, -1406), lc=(-2342, -1368), jus=(-2754, 1008), em1=(-3482, -868), em2=(-3512, -948), em3=(-3555, -849), em4=(-3451, -798), em5=(-3414, -901), mar=(-2990, -935),
    gm=(-1590, -2300, 1), g1=(-1531, -2322), g2=(-1465, -2352), gx=(-1430, -2352), par=(-1179, -221), pfr=(-1188, -198), hot=(201, 1103),
    fam=(3340, -2100), maj=(4960, -494), gmj=(6541, -6891), roy=(987, -1180), meg=(1569, -1815), tab=(386, 2169), ank=(-1753, -5586), clk=(178.3, 314.6), kno=(-1825, -4725),
    jal=(856, -1108, 1), jos=(-1514, -4014), jol=(-1500, -3997, 1), qar=(1752, -2102, 1), div=(-2866, -643, 1), rot=(-3166, 392), air=(-4873, -4700, 1),
    gov=(-330, -110), nsh=(181, 517, 1), ham=(29, -23), ahm=(-11, -170), tex=(83, 111), d1=(444, 581, 1), d2=(391, 661, 1), d3=(438, 702, 1), d4=(541, 736, 1), d6=(278, 758, 1), d7=(629, 796, 1), d8=(235, 689, 1), d9=(711, 681, 1),
    geo=(-1879, -4688, 1), ge2=(-1906, -4685), ge3=(-1896, -4661), eli=(-1385, -4822), syr=(-1816, -4789), med=(362, 1237), me2=(358, 1264), ill=(-1046, -2922), cu1=(-19, -4094, 1), cu2=(-11, -4043, 1), hm1=(999, -800, 1), hm2=(1046, -829), hm3=(1012, -852),
    uk1=(-258, 1125), uk2=(-286, 966, 1), uk3=(-322, 1052, 1), su1=(1304, 5275, 1), su2=(1399, 5368, 1), su3=(1418, 5219, 1), su4=(1286, 5390, 1), knw=(2121, 9536, 1), po1=(701, 5174, 1), po2=(738, 5163), po3=(722, 5325, 1), po4=(642, 5290, 1), ti1=(-4762, 2613), ti2=(-4668, 2594),
    ci1=(-3928, 2002, 1), ci2=(-3840, 2149), ci3=(-3862, 2192), ci4=(-3895, 2213), ci5=(-3924, 2136), ci6=(-3884, 2132), lf1=(-4878, 2438), lf2=(-4817, 2426), lf3=(-4974, 2271), lf4=(-4940, 2259), lf5=(-4914, 2251), lf6=(-4888, 2244), lf7=(-4863, 2234),
    pal=(2588, -3681, 1), hw1=(90, -1290), hw2=(85, -1266), rz1=(2777, 23, 1), rz2=(2782, 137), rz3=(2700, -40, 1), ra1=(2356, -3030, 1), ra2=(2364, -3079, 1), ra3=(2320, -3025, 1), na1=(171, 2991), ter=(3468, -1602), bag=(277, 3701), kir=(9777, 3907, 1), la1=(4545, 1171), la2=(4517, 1302), la3=(4571, 1054), sky=(55, -3683),
    eq1=(8465, -10169), eq2=(8479, -10101), eq3=(8495, -10085), eq4=(8512, -10115), eq5=(8583, -10171), eq6=(8563, -10136), eq7=(8475, -10048), eq8=(8438, -9985), fa1=(-2223, 445), fa2=(-2204, 438), fa3=(-2186, 431), fa4=(-2166, 424), fa5=(-2141, 427), fa6=(-2118, 419),
    ea1=(68, -4679), ea2=(77, -4570), ea3=(211, -4775), ea4=(149, -4673), ea5=(150, -4581), ea6=(216, -4658), ea7=(207, -4704), ea8=(194, -4570), ea9=(220, -4574), eaa=(223, -4609), eab=(198, -4633), eac=(198, -4606), fa7=(-2196, 511, 1), fa8=(-2172, 495), fa9=(-2144, 487), faa=(-2138, 506), fab=(-2123, 524), fac=(-2102, 498), la4=(4558, 1117), la5=(4531, 1227),
    # Empire's blocks, row and pavilions, the towers beside London Towers, the round building at Divan
    cr1=(-3700,-1186),cr2=(-3644,-1212),cr3=(-3614,-1162),cr4=(-3670,-1142),cr5=(-3738,-1121),cr6=(-3772,-1067),cs1=(-3533,-1186),cs2=(-3482,-1173),cs3=(-3428,-1138),cs4=(-3462,-1088),cs5=(-3512,-1053),cs6=(-3560,-1038),cs7=(-3612,-1027),cs8=(-3670,-1021),cs9=(-3726,-1030),
    ro1=(-3894,-994),ro2=(-3934,-954),ro3=(-3945,-899),ro4=(-3947,-844),ro5=(-3965,-794),ro6=(-3985,-745),ro7=(-4004,-696),pv1=(-3448,-1035),pv2=(-3391,-1010),tw1=(-2288,-1470),wv1=(-2231,-1608),wv2=(-2205,-1578),dvr=(-2866,-584)).items():
    g = at(x, z, *big); O['b'][k] = ring(g); O['hide'].append(mid(g))
O['hide'].append(mid(at(-1396, -4831))) # the bell tower of Mar Elia
O['hide'] += [[42.1, 184.2], [175.6, 1103.2], [-1870.1, -4861.2], [-1885.2, -4861], [173.6, 259.8], [-886.4, 234.6]] # the tea house, a block behind the arcade, Haji Hussein mosque, the hotel's stone wing, Mart Shmoni: built by hand
# the little kiosks of Erbil Avenue: middle, turn, half sizes
def turned(g):
    q = list(g.minimum_rotated_rectangle.exterior.coords); a, b, c = q[0], q[1], q[2]; l, m = math.dist(a, b), math.dist(b, c)
    if l < m: a, b, l, m = b, c, m, l
    t = math.atan2(b[1] - a[1], b[0] - a[0]); t += math.pi if t <= -math.pi / 2 else -math.pi if t > math.pi / 2 else 0
    return [r1(g.centroid.x), r1(g.centroid.y), round(t, 2), r1(l / 2), r1(m / 2)]
ave = box(15, -4800, 262, -4540); kiosks = [g for g in near(ave) if ave.contains(g) and g.area < 75]; O['kio'] = [turned(g) for g in kiosks]; O['hide'] += [mid(g) for g in kiosks]
O['race'] = ring(max((r[3] for r in rows if r[1] == 'track' and r[3].geom_type == 'Polygon' and r[3].centroid.distance(Point(8200, -9880)) < 300), key=lambda g: g.area), 1.5)
# housing towns with a look of their own: name and border
town = lambda name: ring(max((r[3] for r in rows if r[1] == 'residential' and name in r[2] and r[3].geom_type == 'Polygon'), key=lambda g: g.area), 1)
O['zone'] = [['naz', town('Naz City')], ['leb', town('Lebanese Village')], ['zan', town('گوندی زانکۆ')], ['eng', ring(Polygon([(-3722, -530), (-2975, -225), (-3040, 120), (-3120, 104), (-3790, -186)]))],
    ['ita', ring(Polygon([(-4150, 242), (-3474, 88), (-3232, 85), (-3300, 516), (-4150, 676)]))], ['drm', ring(Polygon([(-3108, -1912), (-2352, -1564), (-2492, -1236), (-3270, -1580)]))], ['lal', ring(box(1120, -11500, 1480, -10960))]]
O['open'] = [mid(at(-11, -170)), mid(at(90, -1290)), mid(at(2550, -3664))]; O['hide'].append(O['open'][2]) # drawn by hand with their own walls, and cars pass through: a gate over a street, the car wash with its open bays
O['b']['cas'] = ring(next(r[3] for r in rows if r[1] == 'theme_park' and 'Virtual Castle' in r[2]), .4)
# a mall drawn as one outline often has its towers drawn on top: leave those out of the hidden list only when they are not ours

# the brick arcades round the square: a thin strip of piers with a corridor behind it
def arcade(px, pz):
    a, b = sorted((g for g in near(Point(px, pz).buffer(6)) if 200 < g.area < 2500 and g.length > 250), key=lambda g: g.area)[:2]
    for g in (a, b): O['hide'].append(mid(g))
    f = shapely.boundary(a).difference(b.buffer(.35)); f = linemerge(f) if f.geom_type != 'LineString' else f; L = max([f] if f.geom_type == 'LineString' else f.geoms, key=lambda l: l.length).simplify(.35)
    c = list(L.coords); w = unary_union([a.buffer(.1), b.buffer(.1)]).buffer(-.1); w = max(w.geoms, key=lambda q: q.area) if w.geom_type == 'MultiPolygon' else w
    i = len(c) // 2; (x0, z0), (x1, z1) = c[i - 1], c[i]; l = math.hypot(x1 - x0, z1 - z0); nx, nz = -(z1 - z0) / l, (x1 - x0) / l
    if w.contains(Point((x0 + x1) / 2 + nx * 1.2, (z0 + z1) / 2 + nz * 1.2)): c = c[::-1] # the open side lies to the walls' outside
    return {'f': [[r1(x), r1(z)] for x, z in c], 'r': [ring(w, .4)] + [ring(Polygon(h), .4) for h in w.interiors if Polygon(h).area > 20]}
O['arc'] = [arcade(149, 244), arcade(97, 285)]

# the bazaar: lanes under long metal vaults between blocks of small shops
soq = next(r[3] for r in rows if r[0] == 'land_use' and r[1] == 'commercial' and 'Qaysari' in r[2])
inn = soq.difference(unary_union([g.buffer(.9) for g in near(soq) if g.area > 60 or g.distance(soq.exterior) < 14])).buffer(-.4).buffer(.4); inn = max(inn.geoms, key=lambda q: q.area) if inn.geom_type == 'MultiPolygon' else inn; inn = inn.simplify(.6)
small = [g for g in near(inn) if inn.buffer(1).contains(g)]; O['hide'] += [mid(g) for g in small]
c = inn.centroid; A = 3.0; up = affinity.rotate(inn, -A, origin=c); x0, z0, x1, z1 = up.bounds; lanes = []
xs = [x0 + (x1 - x0) * (i + .5) / 8 for i in range(8)]; zs = [z0 + (z1 - z0) * (i + .5) / 8 for i in range(8)]
for i, x in enumerate(xs): lanes.append((LineString([(x, z0 - 5), (x, z1 + 5)]), 2.5 if i in (3, 4) else 1.9))
for i, z in enumerate(zs): lanes.append((LineString([(x0 - 5, z), (x1 + 5, z)]), 2.5 if i in (2, 5) else 1.9))
solid = up.difference(unary_union([l.buffer(w, cap_style=2) for l, w in lanes])); blocks = [g for g in (solid.geoms if solid.geom_type == 'MultiPolygon' else [solid]) if g.area > 14]
back = lambda g: affinity.rotate(g, A, origin=c)
V = []
for l, w in lanes:
    s = l.intersection(up.buffer(-.6))
    for q in ([s] if s.geom_type == 'LineString' else s.geoms):
        if q.length > 5: a, b = back(q).coords[0], back(q).coords[-1]; V.append([r1(a[0]), r1(a[1]), r1(b[0]), r1(b[1]), w])
# every block is a cluster of shops, each with its own roof
import random; rs = random.Random(4); shops = []
for g in blocks:
    x0_, z0_, x1_, z1_ = g.bounds; nx_, nz_ = max(1, round((x1_ - x0_) / 6.4)), max(1, round((z1_ - z0_) / 7.5)); xs_ = [x0_ + (x1_ - x0_) * i / nx_ + (rs.uniform(-1, 1) if 0 < i < nx_ else 0) for i in range(nx_ + 1)]; zs_ = [z0_ + (z1_ - z0_) * i / nz_ + (rs.uniform(-1, 1) if 0 < i < nz_ else 0) for i in range(nz_ + 1)]
    for i in range(nx_):
        for j in range(nz_):
            q = g.intersection(box(xs_[i], zs_[j], xs_[i + 1], zs_[j + 1]))
            for h in (q.geoms if hasattr(q, 'geoms') else [q]):
                if h.geom_type == 'Polygon' and h.area > 5: shops.append(ring(back(h), .3))
O['baz'] = {'in': ring(inn, .6), 'b': [ring(back(g), .4) for g in blocks], 's': shops, 'v': V}

P = lambda f: [[r1(r[3].centroid.x), r1(r[3].centroid.y)] for r in rows if f(r)]
O['bust'] = [p for p in P(lambda r: r[1] == 'artwork' and r[3].geom_type == 'Point' and -832 < r[3].x < -797 and 425 < r[3].y < 550)]
O['pyl'] = sorted(P(lambda r: r[1] == 'pylon'), key=lambda p: p[0])
O['sta'] = [ring(r[3]) for r in rows if r[1] == 'aerialway_station' and r[3].geom_type == 'Polygon']
O['mast'] = [p for p in P(lambda r: r[1] == 'communication_tower') if max(map(abs, p)) < 13000]
tk = [p for p in P(lambda r: r[1] == 'water_tower') if max(map(abs, p)) < 13000 and math.hypot(p[0] - 1712, p[1] + 107) > 30]; O['tank'] = [p for i, p in enumerate(tk) if all(math.hypot(p[0] - q[0], p[1] - q[1]) > 14 for q in tk[:i])]
# water with room for a show: jets stand on a ring just inside the rim
O['jet'] = []
for g in {r[3].wkt: r[3] for r in rows if r[1] == 'fountain' and r[3].geom_type == 'Polygon' and r[3].area > 90}.values():
    if max(map(abs, g.bounds)) > 13000: continue
    i = g.buffer(-1.8); i = max(i.geoms, key=lambda q: q.area) if i.geom_type == 'MultiPolygon' else i
    if i.is_empty: continue
    n = max(5, min(30, round(i.exterior.length / 4.6))); q = [i.exterior.interpolate(k / n, normalized=True) for k in range(n)]
    O['jet'].append({'c': [r1(g.centroid.x), r1(g.centroid.y)], 'a': round(g.area), 'r': ring(g, .35), 'p': [[r1(p.x), r1(p.y)] for p in q]})
O['hide'] += [mid(g) for r in rows if r[1] == 'aerialway_station' for g in near(r[3].centroid.buffer(4))] + [mid(g) for g in near(Point(-852.6, 410.5).buffer(3)) + near(box(205, 2160, 232, 2185)) + near(Point(163, 2099)) + near(Point(287, 2060))]
# buildings on the map that are really something else: the dinosaur garden, slide towers standing in the pools, tanks and masts
O['b']['dino'] = ring(at(11627, -2228), .4); O['b']['aqa'] = ring(at(-818, 1265), .4); O['b']['aqb'] = ring(at(-870, 1303), .4)
O['hide'] += [mid(at(11627, -2228)), mid(at(-818, 1265)), mid(at(-870, 1303))] + [mid(g) for p in O['tank'] + O['mast'] + [[1712, -107]] for g in near(Point(*p).buffer(3)) if g.area < 420]
# the pools of the water park
O['pool'] = [ring(r[3], .5) for r in rows if r[1] == 'swimming_pool' and r[3].geom_type == 'Polygon' and r[3].centroid.distance(Point(-845, 1290)) < 60]
# lakes with boats on them
wat = [r[3] for r in rows if r[0] == 'water' and r[3].geom_type == 'Polygon']; L = [max((g for g in wat if g.distance(Point(x, z)) < 25 and g.area < 2e5), key=lambda g: g.area) for x, z in ((-1880, -180), (-1910, -50), (-606, 1030))]; big = lambda g: max(g.geoms, key=lambda q: q.area) if g.geom_type == 'MultiPolygon' else g; O['lake'] = [ring(big(g.buffer(-d - 4).buffer(4)), 1.5) for g, d in zip(L, (13, 11, 6))] # the way the boats go, well inside the shore
s = '// True outlines of landmark buildings, in metres east and south of the Citadel. Written by tools/shapes.py from OpenStreetMap and Overture data (ODbL).\nexport default ' + json.dumps(O, separators=(',', ':')).replace('.0,', ',').replace('.0]', ']') + ';\n'
open(f'{D}/game/js/shapes.js', 'w').write(s)
print(len(s), 'bytes;', {k: len(v) for k, v in O.items()}, 'arcades', [(len(a['f']), len(a['r'])) for a in O['arc']], 'bazaar', len(O['baz']['b']), 'blocks', len(V), 'lanes', round(inn.area), 'm2; jets', sum(len(j['p']) for j in O['jet']), 'pylons', O['pyl'])
print('minaret', [(round(g.area), [round(v, 1) for v in g.bounds], len(g.exterior.coords)) for g in near(Point(-852.6, 410.5).buffer(8))], 'shops', len(shops))
