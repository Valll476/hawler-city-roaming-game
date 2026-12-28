# tools/check/sheet.py sheet.png cols height name name ... : puts pictures from out/lm/ on one sheet, saved there too
import os, sys
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'out', 'lm', ''); o, c, h, *N = sys.argv[1:]; c, h = int(c), int(h); I = [Image.open(D + n + '.png').convert('RGB') for n in N]; w = int(I[0].width * h / I[0].height); S = Image.new('RGB', (w * c, h * ((len(I) + c - 1) // c)))
for i, p in enumerate(I): S.paste(p.resize((w, h), Image.LANCZOS), ((i % c) * w, (i // c) * h))
S.save(D + o)
