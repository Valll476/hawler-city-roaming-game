"""Download what tools/safin.py needs for the mountain side into data/safin/: streets and houses (Overture Maps), heights (Copernicus DEM GLO-30), colours (Copernicus Sentinel-2) and land cover (ESA WorldCover).
Only the needed windows of the pictures are fetched. All four are open data on public buckets. Names as arguments fetch only those parts: streets heights colours cover."""
import concurrent.futures as cf, math, os, sys, time, urllib.request
import numpy as np

LON0, LAT0 = 44.0092, 36.1912; KX = math.cos(math.radians(LAT0)) * 111320; KY = 110950
D = os.environ.get("SAFIN", "data/safin") + "/"; REL = "2026-12-16.0"; W, S, E, N = 44.02, 36.20, 44.50, 36.48
DEM = "https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif"
SCENE = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/38/S/MF/2026/4/S2A_38SMF_20260417_1_L2A/TCI.tif"  # 17 April 2026, no clouds
COVER = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36E042_Map.tif"


def streets():
    import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
    for name, th in dict(segment="transportation", place="places", land_use="base", water="base", land="base", infrastructure="base", division="divisions", building="buildings").items():
        t = time.time(); d = ds.dataset(f"overturemaps-us-west-2/release/{REL}/theme={th}/type={name}/", filesystem=s3, format="parquet")
        f = (pc.field("bbox", "xmax") > W) & (pc.field("bbox", "xmin") < E) & (pc.field("bbox", "ymax") > S) & (pc.field("bbox", "ymin") < N)
        tb = d.to_table(filter=f); pq.write_table(tb, D + name + ".parquet"); print(name, tb.num_rows, f"{time.time() - t:.0f}s", flush=True)


def heights():
    for name, lon in (("w", 43), ("cop", 44)):
        urllib.request.urlretrieve(DEM.format(f"Copernicus_DSM_COG_10_N36_00_E{lon:03d}_00_DEM"), D + f"height/{name}.tif"); print("heights", name, os.path.getsize(D + f"height/{name}.tif") // 1000, "kB", flush=True)


def rng(u, a, b):
    for t in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={"Range": f"bytes={a}-{b - 1}"}), timeout=60).read()
        except Exception as e: err = e
    raise err


class Far:  # a file on the web that is read piece by piece
    def __init__(s, u): s.u = u; s.p = 0; s.n = int(urllib.request.urlopen(urllib.request.Request(u, method="HEAD"), timeout=40).headers["content-length"]); s.b = {}; s.closed = False
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.n + o; return s.p
    def tell(s): return s.p
    def close(s): pass
    def read(s, n=-1):
        n = s.n - s.p if n < 0 else min(n, s.n - s.p); o = b""
        while len(o) < n:
            k = (s.p + len(o)) >> 18
            if k not in s.b: s.b[k] = rng(s.u, k << 18, min(s.n, (k + 1) << 18))
            a = (s.p + len(o)) - (k << 18); o += s.b[k][a:a + n - len(o)]
        s.p += n; return o


def window(u, lv, x0, y0, x1, y1):  # a window of pixels out of one size of the picture
    import tifffile
    p = tifffile.TiffFile(Far(u)).series[0].levels[lv].pages[0]; tw, tl = p.tilewidth, p.tilelength; row = math.ceil(p.imagewidth / tw); out = np.zeros((y1 - y0, x1 - x0) + ((p.samplesperpixel,) if p.samplesperpixel > 1 else ()), p.dtype)
    jobs = [(j * row + i, i, j) for j in range(y0 // tl, (y1 - 1) // tl + 1) for i in range(x0 // tw, (x1 - 1) // tw + 1) if j * tl < p.imagelength and i * tw < p.imagewidth]
    def one(a):
        o, n = p.dataoffsets[a[0]], p.databytecounts[a[0]]; return a, p.decode(rng(u, o, o + n), a[0])[0] if n else None
    with cf.ThreadPoolExecutor(16) as ex:
        for (q, i, j), d in ex.map(one, jobs):
            if d is None: continue
            d = np.asarray(d).reshape((-1, tw) + out.shape[2:]) if d.ndim != out.ndim else d; ax, ay = i * tw, j * tl; X0, Y0, X1, Y1 = max(ax, x0), max(ay, y0), min(ax + tw, x1), min(ay + d.shape[0], y1)
            if X1 > X0 and Y1 > Y0: out[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0] = d[Y0 - ay:Y1 - ay, X0 - ax:X1 - ax]
    return out


def fwd(lat, lon, lon0=45.):  # WGS84 to UTM zone 38N, the grid of the satellite picture
    a = 6378137.; f = 1 / 298.257223563; k0 = .9996; e2 = f * (2 - f); ep = e2 / (1 - e2); p = np.radians(lat); l = np.radians(np.asarray(lon) - lon0)
    N = a / np.sqrt(1 - e2 * np.sin(p) ** 2); T = np.tan(p) ** 2; C = ep * np.cos(p) ** 2; A = np.cos(p) * l
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * np.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * np.sin(4 * p) - (35 * e2 ** 3 / 3072) * np.sin(6 * p))
    return k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120) + 500000, k0 * (M + N * np.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720))


def colours():  # the land near the road in full (10 m), the land around it at a quarter
    ox, oy = 399960, 4100040
    for name, lv, x0, y0, x1, y1 in (("near", 0, 8500, 11000, 36500, 30500), ("far", 2, -16500, -20500, 48500, 44500)):
        c = [fwd(LAT0 + y / KY, LON0 + x / KX) for x in (x0, x1) for y in (y0, y1)]; e = [float(q[0]) for q in c]; n = [float(q[1]) for q in c]; r = 10 * 2 ** lv; m = 10980 // 2 ** lv + (1 if lv > 2 else 0)
        a = [max(0, int((min(e) - ox) // r) - 2), max(0, int((oy - max(n)) // r) - 2), min(m, int((max(e) - ox) // r) + 3), min(m, int((oy - min(n)) // r) + 3)]
        im = window(SCENE, lv, *a); np.savez(D + "sat/" + name, img=im, e0=ox + a[0] * r, n0=oy - a[1] * r, r=r); print("colours", name, im.shape, flush=True)


def cover():
    import tifffile
    s = tifffile.TiffFile(Far(COVER)).pages[0].tags["ModelPixelScaleTag"].value[0]; lon = lambda x: LON0 + x / KX; lat = lambda y: LAT0 + y / KY
    x0, x1 = int((lon(8900) - 42) / s), int((lon(35200) - 42) / s); y0, y1 = int((39 - lat(30100)) / s), int((39 - lat(11400)) / s)
    im = window(COVER, 0, x0, y0, x1, y1); np.savez(D + "sat/cover", img=im, lon0=42 + x0 * s, lat0=39 - y0 * s, s=s); print("cover", im.shape, flush=True)


for d in ("height", "sat"): os.makedirs(D + d, exist_ok=True)
for name in sys.argv[1:] or ("streets", "heights", "colours", "cover"): dict(streets=streets, heights=heights, colours=colours, cover=cover)[name]()
