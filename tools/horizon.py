"""The mountains as they stand around Hawler: game/js/ridge.js, made from open elevation data (SRTM, public domain, through the Terrain Tiles on AWS)."""
import gzip, math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
LAT, LON, EYE = 36.1912, 44.0092, 430. # the Citadel, a little above its roofs
D = "data/height"; os.makedirs(D, exist_ok=True)
def tile(k):
    p = f"{D}/N{k[0]}E{k[1]:03d}.npy"
    if not os.path.exists(p):
        b = gzip.decompress(urllib.request.urlopen(f"https://elevation-tiles-prod.s3.amazonaws.com/skadi/N{k[0]}/N{k[0]}E{k[1]:03d}.hgt.gz", timeout=60).read())
        n = int(math.sqrt(len(b) / 2)); np.save(p, np.frombuffer(b, ">i2").reshape(n, n)[::3, ::3].astype("i2")) # 90 m is plenty from this far
    return k, np.load(p)
with ThreadPoolExecutor(6) as ex: T = dict(ex.map(tile, [(a, o) for a in (35, 36, 37) for o in (42, 43, 44, 45)]))
def height(lat, lon):
    out = np.zeros(lat.shape); 
    for (a, o), t in T.items():
        m = (np.floor(lat) == a) & (np.floor(lon) == o); n = t.shape[0] - 1
        out[m] = t[np.rint((a + 1 - lat[m]) * n).astype(int), np.rint((lon[m] - o) * n).astype(int)]
    return out
N = 720; A = np.arange(N) * 2 * np.pi / N; layers = []
for d0, d1 in ((7, 24), (24, 52), (52, 105)): # near hills, the ridges of Pirmam and Safeen, the high mountains behind them
    d = np.arange(d0 * 1000, d1 * 1000, 90.)[:, None]; x, z = np.sin(A) * d, np.cos(A) * d # the game's axes: x east, z south
    h = height(LAT - z / 111120, LON + x / (111320 * math.cos(math.radians(LAT)))); drop = d * d / (2 * 6371000) * .87 # the earth curves away, the air bends the light a little
    a = np.degrees(np.arctan((h - EYE - drop) / d)); best = a.max(0); layers.append(np.clip(best, 0, None)); i = int(best.argmax()); print(f"{d0}-{d1} km: up to {best.max():.2f} degrees, looking {(180 - i * 360 / N) % 360:.0f} (compass), peak {h[a[:, i].argmax(), i]:.0f} m at {d[a[:, i].argmax(), 0] / 1000:.0f} km")
C = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_"
enc = lambda a: "".join(C[min(4095, round(v * 1000)) >> 6] + C[min(4095, round(v * 1000)) & 63] for v in a)
open("game/js/ridge.js", "w").write("// The skyline of the real mountains seen from the Citadel, made by tools/horizon.py from open elevation data (SRTM). Three rows from near to far, 720 angles from south turning east, thousandths of a degree.\nexport const RIDGE = " + repr([enc(l) for l in layers]).replace("'", "`").replace("`", "'") + ";\n"); print(os.path.getsize("game/js/ridge.js"), "bytes")
