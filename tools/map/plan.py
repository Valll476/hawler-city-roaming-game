import os; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
# plan.py out.png R cols "x z title" ... : plans of the map data round given spots, north up; every building over 60 m2 numbered with area and centre
import rows as MAP, sys, math
from shapely.geometry import box, Point
from PIL import Image, ImageDraw, ImageFont
out, R, cols, *Q = sys.argv[1:]; R = float(R); cols = int(cols); N = int(__import__("os").environ.get("PX", "620")); rows = MAP.load(); 
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11); S = Image.new('RGB', (N * cols, N * -(-len(Q) // cols)), 'white')
import csv, json
RD = []
for l in csv.reader(open(D + '/game/data/roads.csv')):
    if l[0] == 'class': continue
    v = list(map(int, l[7].split('|')[0].split())); px, py = v[0], v[1]; c = [(px / 10, -py / 10)]
    for j in range(2, len(v), 2): px += v[j]; py += v[j + 1]; c.append((px / 10, -py / 10))
    RD.append((int(l[0]), int(l[2]) / 10, c, min(p[0] for p in c), max(p[0] for p in c), min(p[1] for p in c), max(p[1] for p in c)))
for i, q in enumerate(Q):
    x, z, *t = q.split(); x = float(x); z = float(z); b = box(x - R, z - R, x + R, z + R); im = Image.new('RGB', (N, N), '#f4f0e6'); d = ImageDraw.Draw(im); P = lambda c: [((p[0] - x + R) / 2 / R * N, (p[1] - z + R) / 2 / R * N) for p in c]; print('##', t, round(x), round(z)); k = 0
    for r in rows:
        g = r['g']; gx = g.bounds
        if not gx or gx[0] > x + R or gx[2] < x - R or gx[1] > z + R or gx[3] < z - R: continue
        if r['t'] != 'building':
            for h in (g.geoms if hasattr(g, 'geoms') else [g]):
                if h.geom_type == 'Polygon' and h.area < 4e6: d.polygon(P(h.exterior.coords), outline='#88a868'); 
                elif h.geom_type == 'LineString': d.line(P(h.coords), fill='#b0b0b0', width=2)
                elif h.geom_type == 'Point': c = P([(h.x, h.y)])[0]; d.ellipse([c[0] - 3, c[1] - 3, c[0] + 3, c[1] + 3], fill='#30a030')
    for cl, hw, c, x0, x1, z0, z1 in RD:
        if x1 < x - R or x0 > x + R or z1 < z - R or z0 > z + R: continue
        d.line(P(c), fill='#8a8a92' if cl < 7 else '#c4bfb2', width=max(2, round(hw / R * N)))
    for r in rows:
        g = r['g']
        if r['t'] != 'building' or g.geom_type != 'Polygon' or not g.intersects(b): continue
        d.polygon(P(g.exterior.coords), fill='#d8c09a', outline='#604020')
        if g.area > 60: c = P([(g.centroid.x, g.centroid.y)])[0]; d.text((c[0] - 8, c[1] - 6), str(k), fill='#c00000', font=F); m = g.minimum_rotated_rectangle.exterior.coords; a = max((math.dist(m[j], m[j + 1]), math.atan2(m[j + 1][1] - m[j][1], m[j + 1][0] - m[j][0])) for j in range(4)); s = min(math.dist(m[j], m[j + 1]) for j in range(4)); print(f"  {k}: {g.area:.0f} m2 at {g.centroid.x:.0f},{g.centroid.y:.0f} {a[0]:.0f}x{s:.0f} long side {math.degrees(a[1]) % 180:.0f}° {r.get('n') or ''} {r.get('c') or ''} pts {len(g.exterior.coords) - 1}"); k += 1
    c = P([(x, z)])[0]; d.line([c[0] - 9, c[1], c[0] + 9, c[1]], fill='blue', width=2); d.line([c[0], c[1] - 9, c[0], c[1] + 9], fill='blue', width=2); d.text((6, 6), ' '.join(t) + f'  {x:.0f},{z:.0f}  ±{R:.0f} m', fill='black', font=F); S.paste(im, ((i % cols) * N, (i // cols) * N))
S.save(out)
