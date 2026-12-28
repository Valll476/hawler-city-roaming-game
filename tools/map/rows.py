# tools/map/rows.py : gathers the map downloads (data/*.parquet) into one list the other map tools read, out/rows.pkl
# each row: t layer, c class, n name, e English name, g shape in metres east (x) and south (z) of the Citadel, h height, fl floors
import math, os, pickle
import numpy as np, pyarrow.parquet as pq, shapely
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); F = D + '/out/rows.pkl'; KX, KZ = math.cos(math.radians(36.1912)) * 111320, 110950
def load():
    if os.path.exists(F): return pickle.load(open(F, 'rb'))
    R = []
    for t in ('building', 'land_use', 'infrastructure', 'land', 'water'):
        q = pq.read_table(f'{D}/data/{t}.parquet'); has = q.column_names; L = lambda k: q[k].to_pylist() if k in has else [None] * q.num_rows
        g = shapely.transform(shapely.from_wkb(q['geometry'].to_numpy(zero_copy_only=False)), lambda a: np.column_stack([(a[:, 0] - 44.0092) * KX, -(a[:, 1] - 36.1912) * KZ]))
        for c, m, s, h, f in zip(L('class'), L('names'), g, L('height'), L('num_floors')): R.append(dict(t=t, c=c, n=(m or {}).get('primary'), e=dict((m or {}).get('common') or []).get('en'), g=s, h=h, fl=f))
    os.makedirs(D + '/out', exist_ok=True); pickle.dump(R, open(F, 'wb')); return R
if __name__ == '__main__': print(len(load()), 'rows')
