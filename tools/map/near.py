# what lies inside a box: near.py x0 z0 x1 z1 [minarea]
import rows as MAP, sys
R=MAP.load(); x0,z0,x1,z1=map(float,sys.argv[1:5]); m=float(sys.argv[5]) if len(sys.argv)>5 else 0
from shapely.geometry import box
B=box(x0,z0,x1,z1)
for r in R:
    g=r['g']
    if g.intersects(B) and (g.geom_type in('Point','LineString') or g.area>=m) and g.area<2e6:
        b=g.bounds if not g.is_empty else (0,0,0,0); print(r['t'],r['c'],r['n'],r['e'],g.geom_type,round(g.area),[round(v) for v in b],r.get('h'),r.get('fl'))
