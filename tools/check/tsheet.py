# tools/check/tsheet.py sheet.png from to cols width : puts tour pictures (out/tour/t00.jpg ...) on one sheet, saved in out/lm/; "to" is not included
import os, sys
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'out'); o, a, b, c, w = sys.argv[1], *map(int, sys.argv[2:6]); F = [f'{R}/tour/t{i:02d}.jpg' for i in range(a, b)]; I = [Image.open(f).convert('RGB') for f in F if os.path.exists(f)]; h = int(I[0].height * w / I[0].width); S = Image.new('RGB', (w * c, h * ((len(I) + c - 1) // c)))
for i, p in enumerate(I): S.paste(p.resize((w, h), Image.LANCZOS), ((i % c) * w, (i // c) * h))
S.save(f'{R}/lm/{o}')
