import subprocess, numpy as np, sys, glob, os, re
sys.path.insert(0, 'tools'); import music as M
src = open('tools/music.py').read()
from concurrent.futures import ProcessPoolExecutor
def one(p):
    n = os.path.basename(p)[:-4]; m = re.search(r"Song\('%s', ([\d.]+), '(\w+)'" % n, src); root, sc = float(m[1]), m[2]
    x = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-f', 'f32le', '-ar', '22050', '-ac', '2', '-'], capture_output=True).stdout, '<f4').reshape(-1, 2); mono = x.mean(1); N = 8192
    fr = np.lib.stride_tricks.sliding_window_view(mono, N)[::4096] * np.hanning(N); P = np.abs(np.fft.rfft(fr, axis=1)); f = np.fft.rfftfreq(N, 1 / 22050); tot = (P ** 2).sum()
    b = [round(100 * (P[:, (f >= a) & (f < c)] ** 2).sum() / tot) for a, c in ((20, 120), (120, 500), (500, 2000), (2000, 6000), (6000, 11025))]
    # spectral peaks between 180 and 1500 Hz, distance in cents to the nearest scale step
    dev = []; w = []
    for r in P:
        k = np.where((r[1:-1] > r[2:]) & (r[1:-1] >= r[:-2]))[0] + 1; k = k[(f[k] > 180) & (f[k] < 1500)]; k = k[np.argsort(-r[k])[:4]]
        for i in k:
            a, bb, c = np.log(r[i - 1:i + 2] + 1e-9); q = (i + .5 * (a - c) / (a - 2 * bb + c)) * 22050 / N; ct = 1200 * np.log2(q / root) % 1200; d = min(((ct - s + 600) % 1200 - 600 for s in M.SC[sc]), key=abs); dev.append(d); w.append(r[i])
    dev, w = np.array(dev), np.array(w); near = (w * (abs(dev) < 35)).sum() / w.sum(); rms = np.sqrt((fr ** 2).mean(1)); db = 20 * np.log10(rms / rms.max() + 1e-6); quiet = (db[:-20] < -35).sum() * 4096 / 22050
    L = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = re.findall(r'I:\s+(-?[\d.]+) LUFS', L)[-1]; LRA = re.findall(r'LRA:\s+([\d.]+)', L)[-1]; TP = re.findall(r'Peak:\s+(-?[\d.]+)', L)[-1]
    return f'{n:9s} {len(mono)/22050:5.0f}s  {I} LUFS range {LRA} peak {TP}  bands<120/500/2k/6k/up {b}  in-scale {near:.0%} median {np.median(dev):+.0f}c  quiet {quiet:.1f}s  L/R {20*np.log10(x[:,0].std()/x[:,1].std()):+.1f}dB'
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(one, sorted(glob.glob('game/radio/*.mp3'))): print(r)
