# step 1: the recordings and their text, ready for the aligner  (corpus/, dict.txt)
import re, os, shutil, collections
os.chdir(os.environ.get('VOICE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'voice'))
from g2p import phones
R = 'TTS-Speech-Corpus-Central-Kurdish/'; O = 'corpus/sab/'; NAME = {'A': 'aa', 'I': 'ih', 'U': 'uu', 'C': 'ch', 'J': 'jh', 'S': 'sh', 'Z': 'zh', 'L': 'll', 'R': 'rr', 'H': 'hh', 'E': 'ain', 'G': 'gh', '?': 'gs'}; os.makedirs(O, exist_ok=True); D = {}
for l in open(R + 'Filelist.txt', encoding='utf-8-sig').read().splitlines():
    f, t = l.split('|', 1); t = t.replace('ئە و ', 'ئەو ').replace('ى', 'ی'); W = re.findall('[\u0621-\u064a\u066e-\u06d3\u06d5ـ\u200c]+', t); W = [w for w in (re.sub('[ـ\u200c]', '', w) for w in W) if w]; b = os.path.basename(f)[:-4]
    if not os.path.exists(R + f): print('missing', f); continue
    for w in W:
        if w not in D: D[w] = phones(w)
    W = [w for w in W if D[w]]; shutil.copy(R + f, O + b + '.wav'); open(O + b + '.lab', 'w', encoding='utf-8').write(' '.join(W))
with open('dict.txt', 'w', encoding='utf-8') as g:
    for w, P in sorted(D.items()):
        for p in P: g.write(w + '\t' + ' '.join(NAME.get(q, q) for q in p) + '\n')
c = collections.Counter(q for P in D.values() for p in P for q in p); print(len(D), 'words', c)
