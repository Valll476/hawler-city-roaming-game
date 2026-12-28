"""Packs every map file (game/data/….gz), a third of the size, for people who play on mobile data. Run it after any change in game/data.
python tools/pack.py          writes the packed files
python tools/pack.py check    only says whether they still match"""
import glob, gzip, os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "game", "data"); check = sys.argv[1:] == ["check"]
files = [f for f in glob.glob(D + "/**/*.*", recursive=True) if not f.endswith((".gz", ".webp"))]; a = b = 0; old = []
for f in files:
    raw = open(f, "rb").read()
    if check:
        if not os.path.exists(f + ".gz") or gzip.decompress(open(f + ".gz", "rb").read()) != raw: old.append(os.path.relpath(f, D))
    else: open(f + ".gz", "wb").write(gzip.compress(raw, 9, mtime=0))
    a += len(raw)
for g in glob.glob(D + "/**/*.gz", recursive=True):
    if g[:-3] not in files: old.append(os.path.relpath(g, D)) if check else os.remove(g)
    else: b += os.path.getsize(g)
if old: print("packed files are out of date, run python tools/pack.py:", ", ".join(old[:8])); sys.exit(1)
print(f"{len(files)} map files, {a / 1e6:.1f} MB, packed {b / 1e6:.1f} MB")
