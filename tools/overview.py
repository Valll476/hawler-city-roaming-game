import pyarrow.parquet as pq, numpy as np, shapely, math
from PIL import Image, ImageDraw
lon0,lat0=44.0092,36.1912; kx=math.cos(math.radians(lat0))*111320; ky=110950
S=14 # m per px
W,Hh=1960,1920
def P(c): return [(W/2+(x-lon0)*kx/S, Hh/2-(y-lat0)*ky/S) for x,y in c]
im=Image.new('RGB',(W,Hh),'#e8dcc4'); d=ImageDraw.Draw(im)
b=pq.read_table('data/building.parquet',columns=['geometry','sources']).to_pydict(); g=shapely.centroid(shapely.from_wkb(b['geometry']))
for p,s in zip(g,b['sources']):
    x,y=P([(p.x,p.y)])[0]; im.putpixel((min(W-1,max(0,int(x))),min(Hh-1,max(0,int(y)))),(176,140,100) if s[0]['dataset']=='OpenStreetMap' else (120,150,190))
r=pq.read_table('data/segment.parquet',columns=['geometry','class','level_rules']).to_pylist()
col={'motorway':('#c00',4),'trunk':('#c00',3),'primary':('#e60',3),'secondary':('#e90',2),'tertiary':('#555',1)}
for x in r:
    if x['class'] in col:
        c,w=col[x['class']]; d.line(P(shapely.from_wkb(x['geometry']).coords),fill=c,width=w)
for x in r:
    if x['level_rules'] and x['class'] in col:
        l=x['level_rules'][0]['value']; d.line(P(shapely.from_wkb(x['geometry']).coords),fill='#00f' if l<0 else '#0a0',width=5)
im.save('data/overview.png')
