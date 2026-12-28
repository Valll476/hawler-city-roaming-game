import os; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
import rows as MAP, json, math
from shapely.geometry import Point
R = MAP.load(); P = [p for p in json.load(open(D + '/game/data/places.json')) if p['t']=='landmark']
L = [r for r in R if r['t'] != 'building' and r['g'].geom_type in ('Polygon','MultiPolygon')]
for i in [21,22,29,43,45,46,48,49,50,51,52,53,54,55,56,57,58,61,62,65,66,67,68,69,70,71,72,73,74,75]:
    q = Point(P[i]['x'], -P[i]['y']); H = sorted([(r['g'].distance(q), r) for r in L if r['g'].distance(q) < 45 and r['g'].area < 6e6], key=lambda t: (t[0] > 0, t[1]['g'].area))[:5]
    print('##', i, P[i]['en'], round(q.x), round(q.y)); [print('   ', round(d), 'm', r['t'], r['c'], r.get('n') or '', r.get('e') or '', round(r['g'].area), 'm2', [round(v) for v in r['g'].bounds]) for d, r in H]
print('named'); K = ['english','italian','dream city','naz','lebanese v','zanko v','empire','lalav','zagros','sky tower','equest','horse','rizgar','raparin','nanakal']
for r in L:
    n = ((r.get('n') or '') + ' ' + (r.get('e') or '')).lower()
    if any(k in n for k in K): print('  ', r['t'], r['c'], n, round(r['g'].area), [round(v) for v in r['g'].bounds])
