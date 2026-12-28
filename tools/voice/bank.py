# step 3: every sound of the recordings with its place, pitch, loudness and colour  (bank.pkl)
import warnings; warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf, pyworld as pw, glob, os, re, pickle, sys
from multiprocessing import Pool
os.chdir(os.environ.get('VOICE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'voice'))
FP = 5.; SR = 22050; HOP = SR * FP / 1000; M = {'aa':'A','ih':'I','uu':'U','ch':'C','jh':'J','sh':'S','zh':'Z','ll':'L','rr':'R','hh':'H','ain':'E','gh':'G','gs':'?'}
def grid(f):
    t = open(f, encoding='utf-8').read(); out = {}
    for m in re.finditer(r'name = "(.*?)".*?intervals: size = \d+(.*?)(?=item \[|\Z)', t, re.S): out[m[1]] = [(float(a), float(b), c) for a, b, c in re.findall(r'xmin = ([\d.]+)\s+xmax = ([\d.]+)\s+text = "(.*?)"', m[2])]
    return out
def melfb(n=40, N=1024, lo=60, hi=10500):
    m = lambda f: 2595 * np.log10(1 + f / 700); im = lambda q: 700 * (10 ** (q / 2595) - 1); p = im(np.linspace(m(lo), m(hi), n + 2)); fq = np.fft.rfftfreq(N, 1 / SR); return np.stack([np.clip(np.minimum((fq - p[i]) / (p[i + 1] - p[i]), (p[i + 2] - fq) / (p[i + 2] - p[i + 1])), 0, None) for i in range(n)])
FB = melfb()
def one(f):
    b = os.path.basename(f)[:-9]; x, _ = sf.read(f'corpus/sab/{b}.wav'); x = x.astype(float); x = x / (np.abs(x).max() + 1e-9) * .7; g = grid(f); n = int(len(x) / HOP) + 1
    f0, t = pw.dio(x, SR, f0_floor=100, f0_ceil=480, frame_period=FP); f0 = pw.stonemask(x, f0, t, SR); w = np.hanning(512); X = np.pad(x, 512); idx = (np.arange(n) * HOP).astype(int) + 512; fr = np.stack([X[i - 256:i + 256] for i in idx]) * w; S = np.abs(np.fft.rfft(fr, 1024)) ** 2; me = np.log(S @ FB.T + 1e-7).astype(np.float32); en = 10 * np.log10((fr ** 2).mean(1) + 1e-10).astype(np.float32)
    P = []; words = [w for w in g['words'] if w[2]]; wi = 0
    for a, c, p in g['phones']:
        q = M.get(p, p) if p and p not in ('spn', 'sil', 'sp') else '-'; w = next((k for k, v in enumerate(words) if v[0] - 1e-4 <= a and c <= v[1] + 1e-4), -1); P.append((q, a, c, w))
    return b, P, words, f0[:n].astype(np.float32), me, en
if __name__ == '__main__':
    F = sorted(glob.glob('aligned/**/*.TextGrid', recursive=True)); print(len(F), 'aligned')
    with Pool(4) as p: R = p.map(one, F, chunksize=8)
    pickle.dump(R, open('bank.pkl', 'wb')); print(sum(len(r[1]) for r in R), 'phones', os.path.getsize('bank.pkl') // 2**20, 'MB')
    import collections; D = collections.defaultdict(list); [D[p[0]].append(p[2] - p[1]) for r in R for p in r[1]]; print({k: (len(v), round(float(np.median(v)) * 1000)) for k, v in sorted(D.items(), key=lambda z: -len(z[1]))})
