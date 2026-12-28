import os; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
# for each landmark number: the building under the pin and the biggest ones near it
import rows as MAP, sys,json
from shapely.geometry import Point
R=[r for r in MAP.load() if r['t']=='building' and r['g'].geom_type=='Polygon']; P=[p for p in json.load(open(D + '/game/data/places.json')) if p['t']=='landmark']
for i in map(int,sys.argv[1:]):
    p=P[i]; q=Point(p['x'],-p['y']); L=[(r['g'].distance(q),r) for r in R if abs(r['g'].centroid.x-q.x)<170 and abs(r['g'].centroid.y-q.y)<170]; print('##',i,p.get('en'),round(q.x),round(q.y)); L=[l for l in L if l[0]<110 and l[1]['g'].area>140]; L.sort(key=lambda t:(t[0]>1,-t[1]['g'].area)); 
    for d,r in L[:5]:
        g=r['g']; m=g.minimum_rotated_rectangle.exterior.coords[:4]; import math; a=math.dist(m[0],m[1]); b=math.dist(m[1],m[2]); print('  ',round(d),'m',r.get('n') or '-',r.get('e') or '-',r.get('c'),round(g.area),'m2 c',round(g.centroid.x,1),round(g.centroid.y,1),'box',round(a),'x',round(b),'pts',len(g.exterior.coords)-1,'fl',r.get('fl'),'h',r.get('h'))
