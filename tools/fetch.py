"""Download the Erbil (Hawler) slice of Overture Maps from its public bucket into data/*.parquet."""
import sys, time
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
REL = "2026-12-16.0"
W, S, E, N = 43.86, 36.07, 44.16, 36.31
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
LAYERS = {
  "segment": ("transportation", "segment"),
  "place": ("places", "place"),
  "land_use": ("base", "land_use"),
  "water": ("base", "water"),
  "land": ("base", "land"),
  "infrastructure": ("base", "infrastructure"),
  "division": ("divisions", "division"),
  "division_area": ("divisions", "division_area"),
  "building": ("buildings", "building"),
}
for name in (sys.argv[1:] or LAYERS):
    th, ty = LAYERS[name]; t = time.time()
    d = ds.dataset(f"overturemaps-us-west-2/release/{REL}/theme={th}/type={ty}/", filesystem=s3, format="parquet")
    f = (pc.field("bbox", "xmax") > W) & (pc.field("bbox", "xmin") < E) & (pc.field("bbox", "ymax") > S) & (pc.field("bbox", "ymin") < N)
    tb = d.to_table(filter=f)
    pq.write_table(tb, f"data/{name}.parquet")
    print(name, tb.num_rows, f"{time.time()-t:.0f}s", flush=True)
