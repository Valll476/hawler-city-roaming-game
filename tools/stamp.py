"""Gives the game a version, so a browser that still keeps old scripts notices an update at once (GitHub Pages lets it keep them for ten minutes).
Run after a change in game/js or game/index.html:  python3 tools/stamp.py      only look:  python3 tools/stamp.py check"""
import hashlib, pathlib, sys
G = pathlib.Path(__file__).resolve().parent.parent / 'game'; J = sorted(p for p in (G / 'js').glob('*.js') if p.name != 'version.js')
h = hashlib.sha256()
for p in [G / 'index.html', *J]: h.update(p.name.encode() + b'\0' + p.read_bytes() + b'\0')
v = h.hexdigest()[:10]; want = {G / 'js/version.js': f"export const VERSION = '{v}'; // made by tools/stamp.py\n", G / 'version.txt': '\n'.join([v, 'js/version.js', *(f'js/{p.name}' for p in J)]) + '\n'}
old = [p.name for p, t in want.items() if not p.exists() or p.read_text() != t]
if sys.argv[1:] == ['check']: sys.exit('stamp: run tools/stamp.py, out of date: ' + ', '.join(old) if old else 0)
for p, t in want.items(): p.write_text(t)
print(v)
