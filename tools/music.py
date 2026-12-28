"""Original instrumentals in Kurdish styles for the car radio. Every melody and every sound is made here.
   python tools/music.py [track ...]   ->  game/radio/*.mp3
   Notes are written  degree.length[ornament]  in the track's own scale (0 = tonic, 7 = octave); r = rest.
   Ornaments: g grace from above, m mordent, t trill, s slide up into the note, * tremolo picking."""
import sys, subprocess, os, numpy as np
from numba import njit
from scipy.signal import fftconvolve, lfilter, butter, sosfilt
SR = 44100; OUT = os.path.join(os.path.dirname(__file__), '..', 'game', 'radio')
SC = {  # cents above the tonic; bayati and rast use the neutral (quarter-tone) steps
 'kurd': [0, 100, 300, 500, 700, 800, 1000], 'bayati': [0, 150, 300, 500, 700, 860, 1000], 'huseyni': [0, 160, 300, 500, 700, 890, 1000],
 'hijaz': [0, 105, 390, 500, 700, 800, 1000], 'rast': [0, 200, 355, 500, 700, 900, 1055], 'nahawand': [0, 200, 300, 500, 700, 800, 1000]}
def hz(root, scale, deg):
    o, i = divmod(deg, 7); return root * 2 ** ((1200 * o + SC[scale][i]) / 1200)

# ------------------------------------------------------------------ instruments
@njit(cache=True)
def _ks(f, n, t60, S, exc):
    tot = SR / f; N = int(tot - S - .1); d = tot - S - N; C = (1 - d) / (1 + d); g = 10 ** (-3 / (f * t60)); buf = np.zeros(N); m = min(N, exc.size)
    buf[:m] = exc[:m]; out = np.zeros(n); x1 = 0.; a1 = 0.; y1 = 0.; k = 0
    for i in range(n):
        x = buf[k]; out[i] = x; l = g * ((1 - S) * x + S * x1); x1 = x; y = C * l + a1 - C * y1; a1 = l; y1 = y; buf[k] = y; k += 1
        if k >= N: k = 0
    return out
def pluck(R, f, dur, vel=1., t60=1.6, bright=.6, pick=.13, S=.32):
    N = int(SR / f) + 1; e = R.uniform(-1, 1, N); tri = np.concatenate([np.linspace(0, 1, max(1, int(N * pick))), np.linspace(1, 0, N - max(1, int(N * pick)))])[:N]
    e = e * .75 + (tri - tri.mean()) * 1.1; a = np.clip(bright * (.55 + .45 * vel), .05, .98); e = lfilter([a], [1, a - 1], e); p = max(1, int(N * pick)); e = e - .8 * np.roll(e, p); e -= e.mean()
    n = int(SR * min(dur + .35, t60 * 1.3)); y = _ks(f, n, t60, S, e); hold = int(SR * dur)
    if hold < n: y[hold:] *= np.exp(-np.arange(n - hold) / (SR * .07))
    c = int(.004 * SR); y[:c] += R.uniform(-1, 1, c) * np.linspace(.5, 0, c) * bright * .5
    return y * vel
def body(x, peaks):  # wooden bowl resonances
    y = x * .62
    for f, q, g in peaks:
        w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); b = np.array([al, 0, -al]) / (1 + al); a = np.array([1, -2 * np.cos(w) / (1 + al), (1 - al) / (1 + al)]); y = y + g * lfilter(b, a, x)
    return y
SAZ = [(210, 3, .5), (430, 4, .6), (900, 3, .55), (2100, 2.5, .5)]; OUD = [(120, 2.5, .9), (240, 3, .8), (520, 3, .4)]; SANT = [(320, 2, .4), (1500, 2, .5), (3600, 2, .4)]

def wind(R, notes, total, kind):
    """one breath of a reed or flute: a continuous pitch line, so notes slide and shake into each other"""
    n = int(total * SR); f = np.zeros(n); amp = np.zeros(n); last = None
    for t, d, fr, orn, up, v in notes:
        a, b = max(0, int(t * SR)), min(n, int((t + d) * SR)); L = b - a
        if L < 10: continue
        q = np.zeros(L); x = np.arange(L) / SR; U = 1200 * np.log2(up / fr)
        if orn == 'g': q += U * (x < .06)
        if orn == 'm': q += U * ((x > .05) & (x < .11))
        if orn == 't': q += U * (.5 + .5 * np.sign(np.sin(2 * np.pi * 8.5 * x))) * (x < min(d * .75, .9))
        if orn == 's': q += -190 * np.exp(-x / .05)
        vib = {'zurna': 26, 'shimshal': 17, 'balaban': 30}[kind]; q += vib * np.sin(2 * np.pi * (5.6 * x) + R.uniform(0, 6)) * np.clip((x - .16) / .35, 0, 1)
        f[a:b] = fr * 2 ** (q / 1200); e = np.ones(L); at = int(SR * {'zurna': .012, 'shimshal': .045, 'balaban': .035}[kind]); gap = min(L // 3, int(SR * .035))
        joined = last is not None and abs(last - t) < .02
        e[:min(at, L)] = np.linspace(.55 if joined else 0, 1, at)[:L]; e[-gap:] *= np.linspace(1, .5, gap); amp[a:b] = e * v * (1 - .12 * np.clip(x / 2.5, 0, 1)); last = t + d
    z = f == 0
    if z.all(): return np.zeros(n)
    ix = np.where(~z, np.arange(n), 0); np.maximum.accumulate(ix, out=ix); f = f[ix]; f[f == 0] = f[f > 0][0]
    w = int(SR * .014); k = np.hanning(w); k /= k.sum(); f = fftconvolve(np.pad(f, w, mode='edge'), k, 'same')[w:-w]; w = int(SR * .009); k = np.hanning(w); k /= k.sum(); amp = np.clip(fftconvolve(amp, k, 'same'), 0, None)
    ph = 2 * np.pi * np.cumsum(f * (1 + .0012 * lfilter([.002], [1, -.998], R.normal(0, 1, n)) * 20)) / SR; y = np.zeros(n)
    fo = {'zurna': [(1150, 380, 1.), (2700, 700, .75), (600, 300, .45)], 'balaban': [(420, 260, 1.), (980, 320, .5), (2100, 500, .14)], 'shimshal': [(700, 900, 1.)]}[kind]
    for h in range(1, {'zurna': 22, 'balaban': 16, 'shimshal': 6}[kind]):
        fh = f * h; g = sum(a * np.exp(-((fh - c) / b) ** 2) for c, b, a in fo) + .06 / h
        if kind == 'balaban': g = g * (1. if h % 2 else .38)
        if kind == 'shimshal': g = [1, .32, .16, .05, .03][h - 1]
        y += np.sin(h * ph + h * h * .7) * g * (fh < 15000) * (amp ** (1 + .12 * h))
    nz = R.normal(0, 1, n)
    if kind == 'shimshal': y = y * .8 + lfilter(*butter(2, [900 / (SR / 2), 5200 / (SR / 2)], 'band'), nz) * amp * .16
    if kind == 'zurna': y = np.tanh(y * 1.3) * .6 + lfilter(*butter(2, 3500 / (SR / 2), 'high'), nz) * amp * .015
    if kind == 'balaban': y = np.tanh(y * 1.1) * .8 + lfilter(*butter(2, [600 / (SR / 2), 2600 / (SR / 2)], 'band'), nz) * amp * .035
    return y

def env(n, d): return np.exp(-np.arange(n) / (SR * d))
def bp(x, lo, hi): return lfilter(*butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band'), x)
def drum(R, k, v=1.):
    if k == 'D':   # dehol, the thick stick
        n = int(.55 * SR); t = np.arange(n) / SR; f = 56 + 48 * np.exp(-t / .035); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .16) + .35 * np.sin(2 * np.pi * np.cumsum(f * 1.6) / SR) * env(n, .07) + bp(R.normal(0, 1, n), 150, 900) * env(n, .012) * .8; return np.tanh(y * 1.7) * .85 * v
    if k in 'Tt':  # dehol, the thin switch
        n = int(.16 * SR); t = np.arange(n) / SR; y = bp(R.normal(0, 1, n), 1300, 4200) * env(n, .022) * 1.5 + np.sin(2 * np.pi * 330 * t) * env(n, .03) * .4; return y * v * (.8 if k == 'T' else .4)
    if k == 'd':   # daf, open
        n = int(.5 * SR); t = np.arange(n) / SR; f = 88 + 40 * np.exp(-t / .03); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .13) + .4 * np.sin(2 * np.pi * np.cumsum(f * 1.59) / SR) * env(n, .08) + .22 * np.sin(2 * np.pi * np.cumsum(f * 2.14) / SR) * env(n, .06); return (y * .8 + rings(R, n, .11) * .28) * v
    if k == 'k':   # daf, rim
        n = int(.3 * SR); t = np.arange(n) / SR; y = np.sin(2 * np.pi * 410 * t) * env(n, .035) * .5 + bp(R.normal(0, 1, n), 700, 3200) * env(n, .025); return (y * .8 + rings(R, n, .07) * .35) * v
    if k == 'j': n = int(.22 * SR); return rings(R, n, .06) * .4 * v
    if k == 'c':   # hands
        n = int(.3 * SR); y = np.zeros(n)
        for q in range(6): a = int(R.uniform(0, .026) * SR); m = n - a; y[a:] += bp(R.normal(0, 1, m), 900, 2600) * env(m, .03) * R.uniform(.4, 1)
        return y * .55 * v
    if k == 'K': n = int(.4 * SR); t = np.arange(n) / SR; return np.tanh(2 * np.sin(2 * np.pi * np.cumsum(47 + 110 * np.exp(-t / .022)) / SR) * env(n, .14)) * .9 * v
    if k == 'S': n = int(.35 * SR); t = np.arange(n) / SR; return (bp(R.normal(0, 1, n), 1200, 7500) * env(n, .075) * .9 + np.sin(2 * np.pi * 190 * t) * env(n, .05) * .5) * v
    if k == 'h': n = int(.09 * SR); return lfilter(*butter(2, 7500 / (SR / 2), 'high'), R.normal(0, 1, n)) * env(n, .018) * .5 * v
    if k == 'H': n = int(.3 * SR); return lfilter(*butter(2, 7000 / (SR / 2), 'high'), R.normal(0, 1, n)) * env(n, .08) * .4 * v
def rings(R, n, d):  # the iron rings inside a daf: many tiny strikes
    y = np.zeros(n)
    for q in range(26): a = int(min(n - 60, R.exponential(d * .55) * SR)); m = min(n - a, 1400); y[a:a + m] += np.sin(2 * np.pi * R.uniform(5200, 10500) * np.arange(m) / SR + R.uniform(0, 6)) * env(m, .006) * R.uniform(.2, 1) * np.exp(-a / (SR * d))
    return y * .5
def saw(f, n, ph=0., lim=9000):
    t = np.arange(n) / SR; y = np.zeros(n)
    for h in range(1, int(min(28, lim / f)) + 1): y += np.sin(2 * np.pi * f * h * t + ph * h) / h
    return y * .55

# ------------------------------------------------------------------ mixing desk
class Mix:
    def __init__(s, secs, seed): s.n = int(secs * SR); s.R = np.random.default_rng(seed); s.b = {}
    def bus(s, k): return s.b.setdefault(k, np.zeros((2, s.n)))
    def add(s, k, y, t, g=1., pan=0.):
        i = int(max(0, t) * SR); m = min(len(y), s.n - i)
        if m <= 0: return
        B = s.bus(k); B[0, i:i + m] += y[:m] * g * np.cos((pan + 1) * np.pi / 4) * 1.414; B[1, i:i + m] += y[:m] * g * np.sin((pan + 1) * np.pi / 4) * 1.414
    def room(s, x, rt, mix, dark=5000, pre=.018):
        n = int(rt * 1.3 * SR); e = 10 ** (-3 * np.arange(n) / SR / rt); o = []
        for c in (0, 1): ir = s.R.normal(0, 1, n) * e; ir = lfilter(*butter(1, dark / (SR / 2)), ir); ir = lfilter(*butter(1, 180 / (SR / 2), 'high'), ir); ir /= np.sqrt((ir ** 2).sum()); p = int(pre * SR); o.append(fftconvolve(np.pad(x[c], (p, 0))[:s.n], ir)[:s.n] * .55)
        return x * (1 - mix * .35) + np.array(o) * mix
    def echo(s, x, t, fb=.35, mix=.25):
        y = x.copy(); d = int(t * SR); g = mix
        for i in range(1, 6): 
            if d * i >= s.n: break
            z = np.zeros_like(x); z[:, d * i:] = x[::(-1 if i % 2 else 1), :-d * i]; y += z * g; g *= fb
        return y

def parse(s):
    o = []
    for w in s.replace('|', ' ').split():
        a, b = w.split('.'); orn = b[-1] if not b[-1].isdigit() else ''; b = b.rstrip('gmts*'); o.append((None if a == 'r' else int(a), int(b), orn))
    return o
def total(s): return sum(d for _, d, _ in parse(s))
class Song:
    def __init__(s, name, root, scale, bpm, unit, bar, bars, seed):  # unit: steps per beat
        s.name, s.root, s.scale, s.step, s.bar = name, root, scale, 60 / bpm / unit, bar; s.m = Mix(bars * bar * s.step + 4.5, seed); s.R = s.m.R; s.bars = bars
    def T(s, bar, st=0): return .12 + (bar * s.bar + st) * s.step
    def f(s, d, o=0): return hz(s.root, s.scale, d) * 2 ** o
    def melody(s, bar, txt, inst, g=1., o=0, pan=0., vary=.25, dr=True):
        P = parse(txt); assert total(txt) % s.bar == 0, (s.name, txt, total(txt), s.bar); st = 0; notes = []
        for d, L, orn in P:
            if d is not None:
                if not orn and L >= 2 and s.R.random() < vary: orn = s.R.choice(['g', 'm', 'g'])
                notes.append((st, L, d, orn))
            st += L
        if inst in ('zurna', 'balaban', 'shimshal'):
            t0 = s.T(bar); y = wind(s.R, [(a * s.step + s.R.normal(0, .004), L * s.step, s.f(d, o), q, s.f(d + 1, o), (.88 + .12 * (a % s.bar == 0)) * s.R.uniform(.92, 1)) for a, L, d, q in notes], st * s.step + .1, inst); s.m.add(inst, y, t0, g, pan); return st // s.bar
        for a, L, d, q in notes:
            t = s.T(bar, a) + abs(s.R.normal(0, .005)); f = s.f(d, o); v = s.R.uniform(.78, 1) * (1. if a % s.bar == 0 else .86); D = L * s.step
            hit = lambda t, f, v, D: s.string(inst, t, f, v, D, g, pan)
            if q == '*': 
                k = max(2, round(D / .085)); [hit(t + i * D / k, f, v * (.62 + .3 * (i % 2 == 0)) * (.8 + .3 * i / k), D / k * 1.6) for i in range(k)]
            elif q == 't': k = max(3, round(min(D * .8, .8) / .075)); [hit(t + i * .075, s.f(d + i % 2, o), v * (.9 if i % 2 == 0 else .5), .09) for i in range(k)]; hit(t + k * .075, f, v * .7, max(.05, D - k * .075))
            elif q == 'm': hit(t, f, v, .05); hit(t + .05, s.f(d + 1, o), v * .55, .05); hit(t + .1, f, v * .7, D - .1)
            elif q == 'g': hit(t - .045, s.f(d + 1, o), v * .5, .05); hit(t, f, v, D)
            else: hit(t, f, v, D)
            if dr and inst == 'saz' and a % 4 == 0 and L >= 2:  # the open strings ring under the tune
                for i, (x, w) in enumerate([(s.root * 2 ** (o - 1), .34), (s.root * 2 ** (o - 1) * 1.4983, .2)]): s.m.add('saz', pluck(s.R, x, .9, .7, 1.5, .5, .2), t + .008 * (i + 1), g * w, pan - .25)
        return st // s.bar
    def string(s, inst, t, f, v, D, g, pan):
        R = s.R
        if inst == 'saz':
            for c, p, a in ((-3.5, -.12, .6), (3.5, .12, .55)): s.m.add('saz', pluck(R, f * 2 ** (c / 1200), D * 1.15, v, 1.5, .62, .11, .3), t + R.uniform(0, .003), g * a, pan + p)
        elif inst == 'oud': s.m.add('oud', pluck(R, f, D * 1.2, v, 1.25, .3, .22, .42), t, g, pan); s.m.add('oud', pluck(R, f * 1.0015, D * 1.2, v, 1.25, .28, .2, .42), t + .002, g * .6, pan)
        elif inst == 'santur':
            for c in (-4, 0, 4): s.m.add('santur', pluck(R, f * 2 ** (c / 1200), max(D, .9), v, 2.6, .9, .09, .12), t + R.uniform(0, .002), g * .4, pan + c * .05)
        elif inst == 'keys':   # the bright stage keyboard of every wedding
            n = int((D + .12) * SR); e = np.minimum(1, np.arange(n) / 200) * np.exp(-np.arange(n) / (SR * .9)); e[int(D * SR):] *= env(n - int(D * SR), .03); x = saw(f * 1.003, n) + saw(f * .997, n, 1.) + .5 * saw(f * 2, n, 2.); a = np.exp(-2 * np.pi * 3400 / SR); s.m.add('keys', lfilter([1 - a], [1, -a], x) * e * v * .5, t, g, pan)
    def beat(s, bar, bars, pat, g=1., bus='drums', hum=.004, acc=None):
        """pat: one character a step for each voice, '.' rest"""
        for b in range(bars):
            for voice in pat.split('/'):
                voice = voice.strip(); assert len(voice) % s.bar == 0, (s.name, voice); L = len(voice) // s.bar; row = voice[(b % L) * s.bar:(b % L + 1) * s.bar]
                for i, ch in enumerate(row):
                    if ch != '.': s.m.add(bus, drum(s.R, ch, s.R.uniform(.84, 1) * (1. if i == 0 else .9)), s.T(bar + b, i) + abs(s.R.normal(0, hum)), g, {'t': .35, 'T': .2, 'k': -.25, 'j': .3, 'h': .25, 'H': .25, 'c': -.15}.get(ch, 0))
    def bass(s, bar, seq, g=1., kind='pluck', o=-2):
        st = 0
        for d, L, _ in parse(seq):
            if d is not None:
                f = s.f(d, o); 
                while f > 88: f /= 2
                while f < 41: f *= 2
                D = L * s.step * .92; n = int((D + .08) * SR); t = np.arange(n) / SR; e = np.minimum(1, t / .006) * (np.exp(-t / .5) if kind == 'pluck' else 1.); e[int(D * SR):] *= env(n - int(D * SR), .02); y = np.sin(2 * np.pi * f * t) + .45 * np.sin(4 * np.pi * f * t) * np.exp(-t / .2) + .2 * np.sin(6 * np.pi * f * t) * np.exp(-t / .12); s.m.add('bass', np.tanh(y * 1.4) * e * .7, s.T(bar, st), g)
            st += L
    def pad(s, bar, bars, degs, g=1., o=-1, cut=1100):
        n = int((bars * s.bar * s.step + 1.2) * SR); t = np.arange(n) / SR; e = np.minimum(1, t / .7); r = int(1.1 * SR); e[-r:] *= np.linspace(1, 0, r) ** 1.5
        for i, d in enumerate(degs):
            for c in (-1, 1): x = saw(s.f(d, o) * 2 ** (c * 6 / 1200), n, i + c, 5000); a = np.exp(-2 * np.pi * cut / SR); s.m.add('pad', lfilter([(1 - a) ** 2], [1, -2 * a, a * a], x) * e * (1 + .15 * np.sin(2 * np.pi * .3 * t + i)), s.T(bar), g * .5, c * .6)
    def finish(s, chain):
        x = np.zeros((2, s.m.n))
        for k, B in s.m.b.items():
            g, rt, mx, ec = chain.get(k, (1, 1., .1, 0)); B = np.array([body(c, {'saz': SAZ, 'oud': OUD, 'santur': SANT}[k]) for c in B]) if k in ('saz', 'oud', 'santur') else B; r = np.sqrt((B ** 2).mean()) + 1e-9
            if ec: B = s.m.echo(B, ec * s.step, .4, .24)
            x += s.m.room(B, rt, mx) * g * (.09 / r if k not in ('drums', 'daf', 'hat') else .11 / r)
        x = sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), x, axis=1); pk = np.percentile(np.abs(x), 99.9); x = np.tanh(x / pk * 1.05) * .82; f = int(3.2 * SR); x[:, -f:] *= np.linspace(1, 0, f) ** 1.4; raw = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes(); os.makedirs(OUT, exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', os.path.join(OUT, s.name + '.mp3')], input=raw, check=True); print(s.name, round(s.m.n / SR, 1), 's', flush=True)

# ------------------------------------------------------------------ the tunes
def sepe():      # three-step line dance, 2/4, bayati, zurna and dehol with keyboard answering
    s = Song('sepe', 220., 'bayati', 116, 4, 8, 104, 11); dr = 'D..tD.T. / ..j...j.'; dr2 = 'D.ttD.TtD..tD.TT / ..c...c...c...c.'
    A = '4.2 4.1 5.1 4.2 3.2 | 4.2 3.1 2.1 3.4 | 3.2 3.1 4.1 3.2 2.2 | 2.1 1.1 2.1 1.1 0.4'; B = '0.1 1.1 2.2 2.2 2.2 | 3.1 2.1 1.2 2.4 | 1.1 2.1 3.2 2.1 1.1 0.2 | 1.1 0.1 -1.2 0.4'
    C = '7.4 6.1 7.1 6.2 | 5.2 4.2 5.4 | 6.2 5.1 4.1 5.2 4.2 | 4.1 3.1 2.2 3.4'; D = '4.1 5.1 4.1 3.1 4.2 4.2 | 3.1 4.1 3.1 2.1 3.2 3.2 | 2.1 3.1 2.1 1.1 2.2 2.2 | 1.1 2.1 1.1 -1.1 0.4'
    b1 = '0.2 r.2 0.2 0.2 | 3.2 r.2 3.2 3.2 | 2.2 r.2 2.2 2.2 | 0.2 r.2 0.2 -1.2'; b2 = '0.2 0.2 0.2 0.2 | 0.2 0.2 -1.2 -1.2 | 0.2 0.2 0.2 0.2 | -1.2 -1.2 0.4'
    s.beat(0, 4, 'D..tD.T.'); s.beat(4, 44, dr); s.beat(48, 8, 'D.t.D.TtD.ttDtTt', 1.05); s.beat(56, 46, dr2); s.beat(102, 1, 'D..tD.T.'); s.beat(103, 1, 'D.......')
    form = [(4, A, 'z'), (8, A, 'z'), (12, B, 'k'), (16, B, 'k'), (20, A, 'z'), (24, C, 'z'), (28, C, 'z'), (32, D, 'k'), (36, D, 'k'), (40, B, 'z'), (44, B, 'z'), (56, A, 'b'), (60, A, 'b'), (64, C, 'b'), (68, D, 'b'), (72, B, 'k'), (76, B, 'k'), (80, C, 'b'), (84, C, 'b'), (88, D, 'b'), (92, D, 'b'), (96, A, 'b')]
    for b, m, w in form:
        if w in 'zb': s.melody(b, m, 'zurna', .9 if w == 'z' else .8, 1, -.1)
        if w in 'kb': s.melody(b, m, 'keys', 1. if w == 'k' else .55, 1 if w == 'k' else 0, .3)
        s.bass(b, b1 if m in (A, C) else b2, .9)
    s.melody(100, '1.1 2.1 1.1 -1.1 0.4 | 1.1 2.1 1.1 -1.1 0.4 | 0.8 | r.8', 'zurna', .8, 1); s.bass(100, '0.2 0.2 0.2 0.2 | 0.2 0.2 0.2 0.2 | 0.8 | r.8')
    s.finish({'zurna': (.72, 1.1, .3, 0), 'keys': (.72, .9, .2, 0), 'drums': (.9, .7, .16, 0), 'bass': (.55, .4, 0, 0)})
def geryan():    # turning dance in 6/8, huseyni, tembur over daf and dehol
    s = Song('geryan', 196., 'huseyni', 138, 2, 6, 120, 23); dr = 'D.tD.T / j.jj.j'; dr2 = 'D.tDtTD.tD.T / ...c.....c.. / j.jj.jj.jjjj'
    A = '4.2 4.1 4.2 5.1 | 4.1 3.1 4.1 2.3 | 3.2 3.1 3.2 4.1 | 3.1 2.1 1.1 2.3'; A2 = '4.2 4.1 5.2 6.1 | 5.1 4.1 3.1 4.3 | 3.1 4.1 3.1 2.1 3.1 2.1 | 1.1 2.1 1.1 0.3'
    B = '7.2 7.1 6.2 5.1 | 6.1 5.1 4.1 5.3 | 5.2 5.1 4.2 3.1 | 4.1 3.1 2.1 3.3'; C = '0.1 2.1 3.1 4.3 | 4.1 3.1 2.1 3.3 | 1.1 2.1 3.1 2.1 1.1 2.1 | 1.1 0.1 -1.1 0.3'
    ba = '0.3 0.2 0.1 | 0.3 -1.2 -1.1 | -1.3 -1.2 0.1 | 0.3 0.3'; bb = '3.3 3.2 3.1 | 3.3 2.2 2.1 | 1.3 1.2 1.1 | 0.3 0.3'
    s.beat(0, 4, 'd.kd.k / j.jj.j', 1., 'daf'); s.beat(4, 52, dr); s.beat(56, 8, 'd.kdkkd.kd.k / jjjjjj', 1.2, 'daf'); s.beat(64, 54, dr2); s.beat(118, 1, 'D.TD.T'); s.beat(119, 1, 'D.....')
    b = 4
    for m, w in [(A, 's'), (A2, 's'), (A, 's'), (A2, 's'), (C, 's'), (C, 'b'), (B, 'z'), (A2, 'z'), (B, 'b'), (A2, 'b'), (C, 's'), (C, 's'), (A2, 's')]:
        if w in 'sb': s.melody(b, m, 'saz', 1., 0, .15)
        if w in 'zb': s.melody(b, m, 'balaban', .8, 0, -.2)
        s.bass(b, bb if m is B else ba, .9); b += 4
    s.melody(56, '0.3* -1.3* | 0.6* | 2.3* 1.3* | 0.6* | 3.3* 2.3* | 4.6* | 3.1 2.1 1.1 2.1 1.1 0.1 | 0.6*', 'saz', 1., 0, .1); b = 64
    for m, w in [(B, 'b'), (B, 'b'), (A2, 'b'), (C, 's'), (C, 'b'), (A, 'k'), (A2, 'k'), (B, 'k'), (A2, 'b'), (C, 'b'), (C, 'b'), (A, 'b'), (A2, 'b')]:
        if w in 'sbk': s.melody(b, m, 'saz', 1., 0, .15)
        if w == 'b': s.melody(b, m, 'balaban', .8, 0, -.2)
        if w == 'k': s.melody(b, m, 'keys', .7, 1, -.3)
        s.bass(b, bb if m is B else ba, .95); b += 4
    s.melody(116, '1.1 2.1 1.1 0.3 | 1.1 2.1 1.1 0.3 | 0.6 | r.6', 'saz', 1.)
    s.finish({'saz': (.95, 1., .22, 0), 'balaban': (.62, 1.3, .3, 0), 'keys': (.4, 1., .25, 0), 'drums': (.8, .7, .16, 0), 'daf': (.85, .9, .2, 0), 'bass': (.52, .4, 0, 0)})
def chopi():     # quick line dance, 2/4, hijaz, zurna and tembur trading
    s = Song('chopi', 233.08, 'hijaz', 132, 4, 8, 120, 37); dr = 'D.ttDtT. / ..c...c.'; dr2 = 'DttTDtTtD.ttDtTt / ..c...c...c..cc. / j.j.j.j.'
    A = '0.1 1.1 2.1 1.1 2.2 3.2 | 4.2 3.1 2.1 3.2 2.2 | 1.1 2.1 3.1 2.1 1.2 0.2 | 1.1 0.1 -1.1 1.1 0.4'; B = '4.2 4.2 5.1 4.1 3.1 4.1 | 5.2 4.1 3.1 4.4 | 3.2 3.2 4.1 3.1 2.1 3.1 | 2.1 1.1 2.1 1.1 0.4'
    C = '7.2 7.1 8.1 7.2 6.2 | 5.1 6.1 5.1 4.1 5.4 | 4.1 5.1 4.1 3.1 4.2 3.2 | 2.1 3.1 2.1 1.1 0.4'; D = '0.1 0.1 2.1 2.1 3.1 3.1 4.2 | 3.1 3.1 2.1 2.1 1.2 2.2 | 0.1 0.1 2.1 2.1 3.1 3.1 4.2 | 3.1 2.1 1.1 2.1 0.4'
    ba = '0.2 0.2 0.2 0.2 | 3.2 3.2 1.2 1.2 | 1.2 1.2 0.2 0.2 | 1.2 -1.2 0.4'
    s.beat(0, 8, 'D.ttDtT. / ........c.c.c.c.'); s.beat(8, 48, dr); s.beat(56, 8, 'DtDtTtTtD.DtT.Tt', 1.1); s.beat(64, 54, dr2); s.beat(118, 1, 'D.D.D.T.'); s.beat(119, 1, 'D.......'); b = 8
    for m, w in [(A, 's'), (A, 'z'), (B, 's'), (B, 'z'), (D, 's'), (D, 'z'), (C, 'z'), (C, 'b'), (A, 's'), (A, 'z'), (B, 'b'), (D, 'b')]:
        if w in 'sb': s.melody(b, m, 'saz', 1., 0, .2, .15)
        if w in 'zb': s.melody(b, m, 'zurna', .85, 1, -.15)
        s.bass(b, ba, .9); b += 4
    b = 64
    for m, w in [(C, 'b'), (C, 'b'), (B, 'z'), (B, 'k'), (D, 'k'), (D, 'b'), (A, 'k'), (A, 'b'), (C, 'b'), (C, 'b'), (D, 'b'), (D, 'b'), (A, 'b')]:
        if w in 'sb': s.melody(b, m, 'saz', 1., 0, .2, .15)
        if w in 'zb': s.melody(b, m, 'zurna', .85, 1, -.15)
        if w == 'k': s.melody(b, m, 'keys', .9, 1, .3)
        s.bass(b, ba, .95); b += 4
    s.melody(116, '1.1 0.1 -1.1 1.1 0.4 | 1.1 0.1 -1.1 1.1 0.4 | 0.8 | r.8', 'zurna', .85, 1)
    s.finish({'zurna': (.68, 1.1, .28, 0), 'saz': (.85, .9, .2, 0), 'keys': (.65, .9, .2, 0), 'drums': (.88, .7, .15, 0), 'bass': (.52, .4, 0, 0)})
def shaqlawa():  # road song for tembur and daf, 4/4, maqam kurd
    s = Song('shaqlawa', 146.83, 'kurd', 92, 4, 16, 46, 41); df = 'd..kd.k.d.kkd.k. / j.j.j.j.j.j.j.j.'
    A = '0.2 0.2 1.2 0.2 2.4 1.2 0.2 | 3.2 2.2 1.2 2.2 1.4 0.4 | 0.2 0.2 1.2 0.2 2.4 3.2 4.2 | 3.2 2.2 1.1 2.1 1.2 0.8'; B = '4.4 4.2 5.2 4.2 3.2 4.4 | 3.4 3.2 4.2 3.2 2.2 3.4 | 2.4 2.2 3.2 2.2 1.2 2.4 | 1.2 2.2 1.2 -1.2 0.8*'
    C = '7.6* 6.2 5.2 6.2 7.4 | 6.4* 5.2 4.2 5.8 | 5.2 6.2 5.2 4.2 3.2 4.2 5.4 | 4.2 3.2 2.2 1.2 0.8*'
    s.melody(0, '0.8* 2.4 1.4 | 0.16* | 3.4 2.4 1.4 2.4 | 0.16*', 'saz', 1., 0, 0, .1); s.beat(4, 38, df, 1., 'daf'); b = 4
    for m, w in [(A, 's'), (A, 's'), (B, 's'), (A, 's'), (C, 's'), (B, 'f'), (A, 'f'), (C, 'f'), (B, 'f')]:
        s.melody(b, m, 'saz', 1., 0, .05, .2); w == 'f' and s.melody(b, m, 'shimshal', .75, 2, -.25); s.bass(b, '0.8 0.4 0.4 | -1.8 -1.4 0.4 | 0.8 0.4 0.4 | -1.8 0.8', .6, 'pluck'); b += 4
    s.melody(40, A, 'saz', 1.); s.melody(44, '1.4 -1.4 0.8* | r.16', 'saz', 1.)
    s.finish({'saz': (1.25, 1.3, .26, 0), 'shimshal': (.55, 2.2, .42, 0), 'daf': (.82, 1.1, .22, 0), 'bass': (.45, .4, 0, 0)})
def qalat():     # the Citadel at first light: shimshal over tembur, rast, slow
    s = Song('qalat', 146.83, 'rast', 72, 4, 16, 36, 53); s.pad(0, 36, [0, 4], .8, -1, 600)
    s.melody(0, 'r.8 4.8 | 5.4 4.4 3.8t | 2.8 3.4 4.4 | 4.16', 'shimshal', 1., 2, -.1); s.melody(4, 'r.4 7.8 6.4 | 5.4 6.4 5.4 4.4 | 3.6 4.2 3.4 2.4 | 2.4 1.4 0.8', 'shimshal', 1., 2, -.1); s.beat(8, 26, 'd.....k.d...k.k. / j...j...j...j...', .8, 'daf', .008)
    A = '0.4 1.2 2.2 2.4 3.2 2.2 | 1.4 2.2 1.2 0.8 | 2.4 3.2 4.2 4.4 5.2 4.2 | 3.2 4.2 3.2 2.2 2.8'; B = '4.4 5.2 6.2 7.8t | 6.4 5.2 4.2 5.8 | 4.4 3.2 4.2 3.4 2.4 | 1.2 2.2 1.2 0.2 0.8'
    for b, m, w in [(8, A, 's'), (12, B, 's'), (16, A, 'f'), (20, B, 'f'), (24, B, 'f'), (28, A, 'f')]:
        s.melody(b, m, 'saz', 1., 0, .1, .2); w == 'f' and s.melody(b, m, 'shimshal', .9, 2, -.2, .3); s.bass(b, '0.16 | 4.16 | 0.16 | 4.8 0.8', .5)
    s.melody(32, '2.4 1.4 0.8* | r.16 | r.16 | r.16', 'saz', .9); s.melody(32, 'r.8 4.8 | 2.4 1.4 0.16 | r.8 r.16', 'shimshal', .9, 2)
    s.finish({'saz': (.9, 1.8, .34, 0), 'shimshal': (.8, 3., .5, 0), 'daf': (.6, 1.6, .3, 0), 'pad': (.32, 2., .4, 0), 'bass': (.4, .5, 0, 0)})
def shew():      # Hawler by night: jurjina 10/8, hijaz, balaban and oud
    s = Song('shew', 146.83, 'hijaz', 176, 2, 10, 72, 61); df = 'd.k.kd.k.k / j.j..j.j..'
    A = '4.4 3.1 4.3 3.2 | 2.2 3.3 2.2 1.3 | 1.2 2.3 3.2 2.3 | 1.2 0.8'; B = '0.2 2.3 3.2 4.3 | 4.2 5.1 4.2 3.2 4.3 | 3.2 4.1 3.2 2.2 1.3 | 2.2 1.3 0.5'; C = '7.5 6.2 7.3 | 5.2 6.3 5.2 4.3 | 4.2 5.1 4.2 3.2 2.3 | 3.2 2.1 1.2 0.5'; O = '0.2 0.3 4.2 3.3 | 2.2 1.3 0.5 | 0.2 0.3 2.2 3.3 | 1.2 2.3 0.5'
    s.pad(0, 24, [0, 4], .6, -1, 700); s.pad(24, 24, [0, 4], .7, -1, 900); s.pad(48, 24, [0, 4], .7, -1, 900); s.melody(0, O, 'oud', 1., 0, .2); s.beat(4, 60, df, 1., 'daf'); s.beat(24, 40, 'D....D....', .8); b = 4
    for m, w in [(O, 'o'), (A, 'b'), (A, 'b'), (B, 'b'), (B, 'x'), (C, 'x'), (A, 'x'), (O, 'o'), (O, 's'), (C, 'x'), (C, 'x'), (B, 'x'), (A, 'x'), (A, 'x'), (O, 'o')]:
        s.melody(b, m if w in 'os' else O, 'oud', 1. if w in 'os' else .6, 0, .25, .2); w in 'bx' and s.melody(b, m, 'balaban', 1., 1, -.12, .3); w in 'xs' and s.melody(b, m if w == 's' else O, 'santur', .4, 1, .45, .1)
        s.bass(b, '0.5 0.5 | 0.5 -1.5 | 0.5 0.5 | 1.5 0.5', .8); b += 4
    s.melody(64, A, 'balaban', .9, 1, -.12); s.melody(68, '1.2 0.8 | r.10 | r.10 | r.10', 'oud', .9)
    s.finish({'balaban': (.95, 2., .4, 0), 'oud': (.85, 1.2, .25, 0), 'santur': (.45, 2.2, .4, 0), 'daf': (.85, 1.2, .24, 0), 'drums': (.6, .8, .15, 0), 'pad': (.32, 2., .4, 0), 'bass': (.62, .4, 0, 0)})
def baran():     # rain: santur figures and a flute, nahawand
    s = Song('baran', 220., 'nahawand', 84, 4, 16, 44, 71); ch = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]]
    for b in range(0, 42):
        c = ch[(b // 2) % 4]; s.pad(b, 2, [c[0] - 7, c[1] - 7, c[2] - 7], .5, 0, 800) if b % 2 == 0 else None
        if b >= 2: q = [c[0], c[2], c[1] + 7, c[2], c[0] + 7, c[2], c[1], c[2]]; s.melody(b, ' '.join(f'{d}.2' for d in q), 'santur', .55, 0, .3 * (-1) ** b, 0)
        if b >= 10: s.bass(b, f'{c[0]}.10 {c[0]}.6', .7)
    s.beat(10, 32, 'd.....k.d..k..k. / j.j.j.j.j.j.j.j.', .7, 'daf', .007); s.beat(26, 16, 'K.........K..... / ....S.......S...', .6)
    A = '4.6 3.2 2.4 3.4 | 4.12 r.4 | 5.6 4.2 3.4 2.4 | 3.12 r.4 | 3.6 4.2 5.4 3.4 | 5.4 4.4 3.8 | 2.4 1.4 2.4 3.4 | 1.12 r.4'; B = '7.6 6.2 5.4 4.4 | 4.12t r.4 | 9.6 8.2 7.4 5.4 | 7.12 r.4 | 7.4 5.4 3.8 | 5.4 3.4 2.8 | 1.4 2.4 3.4 4.4 | 0.12 r.4'
    s.melody(10, A, 'shimshal', 1., 1, -.1); s.melody(18, B, 'shimshal', 1., 1, -.1); s.melody(26, A, 'shimshal', 1., 1, -.1); s.melody(34, B, 'shimshal', 1., 1, -.1); s.melody(26, A, 'saz', .6, 0, .3, .1, False); s.melody(34, B, 'saz', .6, 0, .3, .1, False)
    s.finish({'shimshal': (.85, 2.8, .45, 0), 'santur': (.75, 2.4, .38, 3), 'saz': (.5, 1.6, .3, 0), 'daf': (.55, 1.4, .28, 0), 'drums': (.6, 1., .18, 0), 'pad': (.5, 2., .4, 0), 'bass': (.6, .4, 0, 0)})
def pop():       # Hawler pop: a tembur hook over a modern beat
    s = Song('pop', 220., 'nahawand', 102, 4, 16, 58, 83); ch = [0, 5, 2, 6]; V = '0.1 0.1 2.2 3.2 4.2 3.2 2.2 3.2 2.2 | 0.2 r.2 0.2 2.2 1.2 0.2 -1.4 | 2.1 2.1 4.2 5.2 4.2 3.2 2.2 3.4 | 1.2 2.2 1.2 -1.2 1.8'
    H = '7.4 6.2 7.2 4.4 5.2 4.2 | 3.4 4.2 3.2 2.8 | 4.4 5.2 4.2 2.4 3.2 2.2 | 1.4 2.2 1.2 -1.2 1.2 4.4'; H2 = '7.2 7.2 8.2 7.2 6.2 5.2 4.4 | 5.2 5.2 4.2 3.2 2.8 | 4.2 4.2 5.2 4.2 3.2 2.2 4.4 | 6.2 5.2 4.2 3.2 1.4 4.4'
    K1 = 'K.....K.K....... / ....S.......S... / h.h.h.h.h.h.h.hh'; K2 = 'K..K..K.K..K..K. / ....S.......S..S / hhHhhhHhhhHhhhHh / ....c.......c...'
    for b in range(0, 56, 4):
        for i, c in enumerate(ch): s.pad(b + i, 1, [c - 7, c - 5, c - 3], .7 if b < 8 or b >= 20 else .5, 0, 1200 if b < 20 else 1900); b >= 4 and s.bass(b + i, f'{c}.3 {c}.3 {c}.2 {c}.3 {c}.3 {c}.2' if b >= 20 and not 36 <= b < 40 else f'{c}.6 {c}.2 {c}.8', .9, 'pluck')
    s.beat(4, 16, K1, 1.); s.beat(20, 16, K2, 1.); s.beat(40, 14, K2, 1.); s.beat(54, 1, 'K...............', 1.); s.beat(8, 46, 'd..kd.k.d.kkd.k. / j.j.j.j.j.j.j.j.', .55, 'daf')
    s.melody(0, V, 'saz', .8, 0, .15, .1, False)
    for b, m, w in [(4, V, 's'), (8, V, 's'), (12, V, 'n'), (16, V, 'n'), (20, H, 'h'), (24, H2, 'h'), (28, H, 'h'), (32, H2, 'h'), (36, V, 's'), (40, H, 'a'), (44, H2, 'a'), (48, H, 'a'), (52, V, 's')]:
        if w in 'sna': s.melody(b, m, 'saz', 1., 0, .12, .15, False)
        if w in 'nha': s.melody(b, m, 'shimshal' if w == 'n' else 'keys', .8, 1, -.15, .25)
        if w in 'ha': s.melody(b, m, 'saz', .7, 0 if w == 'h' else 1, .35, .1, False)
    s.finish({'saz': (.85, 1., .2, 3), 'keys': (.6, 1.2, .24, 3), 'shimshal': (.55, 2., .38, 0), 'drums': (1., .6, .1, 0), 'daf': (.5, .8, .16, 0), 'pad': (.55, 1.6, .3, 0), 'bass': (.68, .3, 0, 0)})
def ring():      # 120 Metre Street after midnight: balaban over a heavy half-time beat, maqam kurd
    s = Song('ring', 185., 'kurd', 140, 4, 16, 72, 97); ch = [0, 0, 1, 6]; A = '4.8 3.4 2.4 | 3.4 2.4 1.8 | 2.8 1.4 0.4 | 1.4 -1.4 0.8'; B = '7.8 6.4 5.4 | 5.4 4.4 5.8t | 4.8 3.4 2.4 | 1.4 2.4 0.8'; O = '0.2 r.2 0.2 1.2 r.2 0.2 r.4 | 2.2 r.2 1.2 0.2 r.8 | 0.2 r.2 0.2 1.2 r.2 2.2 r.4 | 1.2 0.2 -1.2 0.2 r.8'
    T = 'K.......K.K.....K..K......K..... / ........S.......  / h.h.hhh.h.h.hhhhh.hhh.h.hhhhh.h.'; T2 = 'K..K....K.K...K.K..K..K...K..K.. / ........S....... / hhh.hhh.h.hhhhhhh.hhh.h.hhhhhhhh / ......H.......H.'
    for b in range(0, 68, 4):
        s.pad(b, 4, [-7, -3], .7, 0, 700 if b < 24 else 1100)
        if b >= 8 and not 40 <= b < 48: [s.bass(b + i, f'{c}.8 {c}.2 r.2 {c}.4' if i % 2 == 0 else f'{c}.6 r.4 {c}.6', 1., 'sub') for i, c in enumerate(ch)]
    s.melody(0, O, 'oud', 1., 0, .2, .1); s.melody(4, O, 'oud', 1., 0, .2, .1); s.beat(8, 32, T.replace('  ', ' '), 1.); s.beat(40, 8, 'd.....k.d...k.k.', .9, 'daf'); s.beat(48, 20, T2, 1.); s.beat(24, 16, 'd..kd.k.d.kkd.k. / j.j.j.j.j.j.j.j.', .5, 'daf')
    for b, m, w in [(8, O, 'o'), (12, O, 'o'), (16, A, 'b'), (20, A, 'b'), (24, B, 'b'), (28, B, 'b'), (32, A, 'x'), (36, A, 'x'), (40, B, 'f'), (44, A, 'f'), (48, B, 'x'), (52, B, 'x'), (56, A, 'x'), (60, A, 'x'), (64, O, 'o')]:
        s.melody(b, O, 'oud', 1. if w == 'o' else .55, 0, .25, .1); w in 'bx' and s.melody(b, m, 'balaban', 1., 1, -.1, .3); w in 'f' and s.melody(b, m, 'shimshal', .9, 2, -.1, .3); w == 'x' and s.melody(b, m, 'keys', .3, 1, .4, .1)
    s.melody(68, '0.16 | r.16 | r.16 | r.16', 'balaban', .7, 1)
    s.finish({'balaban': (.85, 2., .38, 3), 'oud': (.75, 1.2, .26, 3), 'keys': (.28, 1.6, .3, 0), 'shimshal': (.7, 2.6, .45, 0), 'drums': (1.15, .5, .08, 0), 'daf': (.5, 1., .2, 0), 'pad': (.42, 1.8, .3, 0), 'bass': (1., .3, 0, 0)})
ALL = {f.__name__: f for f in (sepe, geryan, chopi, shaqlawa, qalat, shew, baran, pop, ring)}
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: ALL[n]()
