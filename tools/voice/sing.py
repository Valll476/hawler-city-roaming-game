# Makes a recorded speaking voice sing: picks every sound from the recordings (longest matching stretches first), then sets pitch and length from the tune.
import warnings; warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf, pyworld as pw, pickle, collections, os, functools
from scipy.ndimage import gaussian_filter1d
from g2p import phones as g2p
FP = 5.; SR = 22050; HOP = SR * FP / 1000; V = set('AaeoiUuI'); STOP = set('ptkqbdgCJ?'); FRIC = set('sSxHfh'); SONO = set('mnlLrRwyvzZGE'); HERE = os.environ.get('VOICE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'voice')
BANK = pickle.load(open(HERE + '/bank.pkl', 'rb')); fr = lambda t: t * 1000 / FP
# ---- index of neighbouring pairs of sounds, with what makes a pair good for singing
IDX = collections.defaultdict(list); INFO = []
G = np.concatenate([r[4][r[5] > np.percentile(r[5], 60)].mean(0)[None] for r in BANK]); GM = G.mean(0)
for u, (b, P, words, f0, me, en) in enumerate(BANK):
    top = np.percentile(en, 85); eq = G[u] - GM; off = float(np.sqrt(((eq - eq.mean()) ** 2).mean())); I = []
    for i, (q, a, c, w) in enumerate(P):
        s, e = int(fr(a)), max(int(fr(a)) + 1, int(fr(c))); f = f0[s:e]; v = f > 0; I.append((c - a, float(v.mean()) if len(v) else 0., float(np.median(f[v])) if v.any() else 0., float(en[s:e].max() - top) if e <= len(en) and s < len(en) else -40., off))
    INFO.append(I)
    for i in range(len(P) - 1): IDX[P[i][0], P[i + 1][0]].append((u, i))
def good(u, i, q):  # how well this one sound would sing: long, voiced, neither creaky nor faint
    d, vo, f, e, off = INFO[u][i]
    if q in V: return 1.1 * max(0, .095 - d) / .04 + 4 * max(0, .8 - vo) + 1.1 * abs(np.log2((f or 120) / 225)) + max(0, -7 - e) / 5
    if q == '-': return 0.
    return .5 * max(0, .035 - d) / .02 + max(0, d - .2) / .05
def feat(u, t): me = BANK[u][4]; j = min(len(me) - 1, max(0, int(round(fr(t))))); m = me[j] - (G[u] - GM); return m - m.mean(), m.mean()
mid = lambda u, i: (BANK[u][1][i][1] + BANK[u][1][i][2]) / 2
_sel = {}
def select(Q, W, top=70):
    k = (tuple(Q), tuple(W), top)
    if k not in _sel: _sel[k] = _select(Q, W, top)
    return _sel[k]
def _select(Q, W, top=70):  # Q sounds with '-' at both ends, W the word each belongs to
    layers = []; miss = []
    for j in range(len(Q) - 1):
        C = IDX.get((Q[j], Q[j + 1]), [])
        if not C: miss.append((Q[j], Q[j + 1])); C = [(u, i) for (a, b), l in IDX.items() if b == Q[j + 1] and (a in V) == (Q[j] in V) for u, i in l][:400] or [(u, i) for (a, b), l in IDX.items() if b == Q[j + 1] for u, i in l][:400]
        S = []
        for u, i in C:
            P = BANK[u][1]; c = .5 * (good(u, i, Q[j]) + good(u, i + 1, Q[j + 1])) + .7 * INFO[u][i][4]
            if j and i and P[i - 1][0] != Q[j - 1]: c += .7
            if j + 2 < len(Q) and i + 2 < len(P) and P[i + 2][0] != Q[j + 2]: c += .7
            if (W[j] == W[j + 1]) != (P[i][3] == P[i + 1][3]): c += .5
            S.append((c, u, i))
        S.sort(); keep = S[:top]
        if layers: prev = {(u, i + 1) for _, u, i in layers[-1]}; keep += [s for s in S[top:] if (s[1], s[2]) in prev]
        layers.append(keep)
    best = [c for c, _, _ in layers[0]]; back = []
    for j in range(1, len(layers)):
        A, B = layers[j - 1], layers[j]; q = Q[j]; FA = np.stack([feat(u, mid(u, i + 1))[0] for _, u, i in A]); FB = np.stack([feat(u, mid(u, i))[0] for _, u, i in B]); D = np.sqrt(((FA[:, None] - FB[None]) ** 2).mean(-1)); D = .9 + D * (2.2 if q in V else 1.5 if q in SONO else .7)
        if q == '-': D[:] = .1
        pa = {(u, i): k for k, (_, u, i) in enumerate(A)}
        for k, (_, u, i) in enumerate(B):
            if (u, i - 1) in pa: D[pa[u, i - 1], k] = 0
        T = np.array(best)[:, None] + D; bk = T.argmin(0); back.append(bk); best = [T[bk[k], k] + B[k][0] for k in range(len(B))]
    k = int(np.argmin(best)); cost = best[k]; path = [k]
    for bk in reversed(back): k = int(bk[k]); path.append(k)
    path.reverse(); return [layers[j][k][1:] for j, k in enumerate(path)], cost / len(Q), miss
# ---- the vocoder's view of a recording
@functools.lru_cache(maxsize=60)
def world(u):
    b = BANK[u][0]; x, _ = sf.read(f'{HERE}/corpus/sab/{b}.wav'); x = x.astype(float); x = x / (np.abs(x).max() + 1e-9) * .7; f0, t = pw.dio(x, SR, f0_floor=100, f0_ceil=480, frame_period=FP); f0 = pw.stonemask(x, f0, t, SR)
    sp = pw.cheaptrick(x, f0, t, SR, fft_size=1024); ap = pw.d4c(x, f0, t, SR, fft_size=1024); L = np.log(sp + 1e-12); fq = np.fft.rfftfreq(1024, 1 / SR); mel = 2595 * np.log10(1 + fq / 700); c = np.linspace(mel[3], 2595 * np.log10(1 + 10500 / 700), 40)
    L -= np.clip(np.interp(mel, c, gaussian_filter1d(G[u] - GM - (G[u] - GM).mean(), 1.5)), -.8, .8)  # every recording to one and the same tone
    lev = 10 * np.log10(np.exp(L).sum(1) + 1e-12); from scipy.ndimage import maximum_filter1d; loc = gaussian_filter1d(maximum_filter1d(lev, 61), 12); return f0, L.astype(np.float32), np.clip(ap, 1e-6, 1).astype(np.float32), loc
def at(M, j): j = np.clip(j, 0, len(M) - 1.001); i = j.astype(int); w = (j - i)[:, None].astype(np.float32) if M.ndim > 1 else j - i; return M[i] * (1 - w) + M[i + 1] * w
def syllables(words):  # -> [[sounds before the vowel], vowel, [sounds after], word index]
    S = []
    for wi, P in enumerate(words):
        vs = [i for i, q in enumerate(P) if q in V]; start = 0
        for n, i in enumerate(vs):
            nx = vs[n + 1] if n + 1 < len(vs) else len(P); run = P[i + 1:nx]; m = len(run) if n + 1 == len(vs) else 0 if len(run) == 1 else max(0, len(run) - 1); S.append([P[start:i], P[i], run[:m], wi]); start = i + 1 + m
    return S
NAT = {'1': .035, **dict.fromkeys('ptkqC', .085), **dict.fromkeys('bdgJ', .07), **dict.fromkeys('sSxHf', .1), **dict.fromkeys('zZvG', .075), **dict.fromkeys('mnlL', .062), **dict.fromkeys('rwyhE?', .05), 'R': .075}
class Voice:
    def __init__(s, formant=1., seed=1, bright=1.6, vib=1., slide=1., breath=1.): s.fs, s.R, s.br, s.vb, s.sl, s.ah = formant, np.random.default_rng(seed), bright, vib, slide, breath
    def sing(s, words, notes, end=.35):
        """words: lists of sounds; notes: [(start s, length s, cents above 440 Hz -> any reference, ornament, upper neighbour cents, tied?)] ; returns sound at 22050 Hz and the time it starts"""
        SY = syllables(words); groups = []
        for n in notes:
            if n[5] and groups: groups[-1].append(n)
            else: groups.append([n])
        assert len(SY) == len(groups), f'{len(SY)} syllables for {len(groups)} notes: ' + ' '.join(''.join(a + [v] + c) for a, v, c, _ in SY)
        Q, W, T = ['-'], [-1], []; dur = lambda q: NAT[q] * s.R.uniform(.92, 1.08); lay = []
        for k, (on, v, co, w) in enumerate(SY):
            t = groups[k][0][0]; e = groups[k][-1][0] + groups[k][-1][1]; nx = groups[k + 1][0][0] if k + 1 < len(SY) else e; gap = nx - e if k + 1 < len(SY) else 9; lay.append([t, min(e, nx), nx, gap])
        # sounds before a vowel sit before the beat, so the vowel lands on it
        spans = []; ONS = [[dur(q) for q in on] for on, v, co, w in SY]
        for k in range(1, len(SY)):  # a run of sounds may take at most a bit under half of the note before it
            L = lay[k][0] - lay[k - 1][0]; m = L * (.42 if not SY[k - 1][2] else .3)
            if sum(ONS[k]) > m: ONS[k] = [d * m / sum(ONS[k]) for d in ONS[k]]
        for k, (on, v, co, w) in enumerate(SY):
            t, e, nx, gap = lay[k]; dco = [dur(q) for q in co]; stop = e if gap > .12 else nx - (sum(ONS[k + 1]) if k + 1 < len(SY) else 0); mx = .42 * (stop - t)
            if sum(dco) > mx: dco = [d * mx / sum(dco) for d in dco]
            lay[k] += [ONS[k], dco, stop]
        for k, (on, v, co, w) in enumerate(SY):
            t, e, nx, gap, don, dco, stop = lay[k]; pe = lay[k - 1][6] if k else -9
            if k and lay[k - 1][3] <= .12: pe = lay[k - 1][6]
            x = t - sum(don)
            for q, d in zip(on, don): spans.append((q, x, x + d, w)); x += d
            ve = stop - sum(dco) if co else stop; spans.append((v, t, max(t + .04, ve), w)); x = max(t + .04, ve)
            for q, d in zip(co, dco): spans.append((q, x, x + d, w)); x += d
            if gap > .12: spans.append(('-', x, x + min(gap * .5, .12) if k + 1 < len(SY) else x + end, -1))
        Z = [('-', spans[0][1] - .06, spans[0][1], -1)]
        for sp in spans:
            if Z[-1][2] < sp[1] - 1e-4: Z.append(('-', Z[-1][2], sp[1], -1)) if Z[-1][0] != '-' else Z.__setitem__(-1, (*Z[-1][:2], sp[1], -1))
            Z.append((sp[0], max(sp[1], Z[-1][2] - 0), sp[2], sp[3]))
        Q = ['I' if z[0] == '1' else z[0] for z in Z]; W = [z[3] for z in Z]; U, cost, miss = select(Q, W); s.last = (Q, U, cost, miss, Z); t0 = Z[0][1]; n = int(fr(Z[-1][2] - t0)) + 1; tt = np.arange(n) * FP / 1000 + t0
        LS = np.full((n, 513), -26., np.float32); AP = np.ones((n, 513), np.float32); vo = np.zeros(n); lv = np.full(n, -60.)
        def put(j, q, a, c):  # sound j: its first half comes from the pair before, its second half from the pair after
            i0, i1 = int(np.ceil(fr(a - t0))), min(n, int(np.ceil(fr(c - t0)))); 
            if i1 <= i0: return
            x = (np.arange(i0, i1) - fr(a - t0)) * FP / 1000; D = c - a; L = U[j - 1] if j else None; R = U[j] if j < len(U) else None; L = (L[0], L[1] + 1) if L else None; L = L or R; R = R or L; src = []
            for (u, i), side in ((L, 0), (R, 1)):
                p = BANK[u][1][i]; d = p[2] - p[1]; m = (p[1] + p[2]) / 2
                if q in V:
                    h = d / 2; y = x if side == 0 else D - x; hold = .55 * h; k = np.minimum(y, hold) + np.where(y > hold, (h - hold) * (1 - np.exp(-(y - hold) / max(.02, h - hold))), 0) if D > d * .8 else y * d / D
                    wob = .012 * np.sin(2 * np.pi * (1.7 + .5 * side) * x + i) * np.clip((y - h) / .1, 0, 1) if d > .07 else 0; pos = (p[1] + k if side == 0 else p[2] - k) + wob
                else: pos = p[1] + x / D * d
                f0, S_, A_, loc = world(u); j_ = fr(pos); src.append((at(S_, j_), at(A_, j_), at(np.where(f0 > 0, 1., 0.), j_), at(loc, j_)))
            z = x / D; w = np.clip((z - .5) / (.5 if q in V else .3) + .5, 0, 1); w = w * w * (3 - 2 * w); w = w[:, None].astype(np.float32); same = L == R
            A, B_ = src; ga = -A[3], -B_[3]
            if same and q not in V: w[:] = 0
            LS[i0:i1] = (A[0] + (ga[0][:, None] * .2302585).astype(np.float32)) * (1 - w) + (B_[0] + (ga[1][:, None] * .2302585).astype(np.float32)) * w; AP[i0:i1] = A[1] * (1 - w) + B_[1] * w; vo[i0:i1] = 1 if q in V or q in 'mnlLwyrRvE1' else (A[2] * (1 - w[:, 0]) + B_[2] * w[:, 0] > .5)
        for j, (q, a, c, w) in enumerate(Z):
            if q == '-': continue
            put(j, q, a, c)
        # pitch: slides between notes, a scoop into the line, vibrato on held notes, the ornaments of the tune
        c = np.zeros(n); vib = np.zeros(n); pr = None; ph = 0.
        for g, (a, L, ct, orn, up, tied) in enumerate(notes):
            i0 = 0 if g == 0 else int(fr(a - t0 - .045 * s.sl)); i1 = n if g == len(notes) - 1 else int(fr(notes[g + 1][0] - t0 - .045 * s.sl)); i0 = max(0, i0); m = max(0, i1 - i0); x = np.arange(m) * FP / 1000; y = np.full(m, float(ct)); tr = (.085 if L > .16 else .05) * s.sl
            if orn == 'g': y += (up - ct) * np.clip(1 - np.abs(x - .06) / .055, 0, 1) ** .6
            elif orn == 'm': y += (up - ct) * np.clip(1 - np.abs(x - .13) / .05, 0, 1) ** .6
            elif orn == 't': y += (up - ct) * .5 * (1 - np.cos(2 * np.pi * np.clip(x - .08, 0, None) * 7.4)) * (x < L * .75)
            elif orn == 's': y -= 170 * np.exp(-x / .07)
            if pr is None: y -= 130 * np.exp(-np.maximum(0, x - fr(a - t0) * FP / 1000 + .05) / .055)
            else: k = np.clip(x / tr, 0, 1); k = k * k * (3 - 2 * k); y = pr * (1 - k) + y * k + np.sign(ct - pr) * min(14, abs(ct - pr) * .06) * np.exp(-((x - tr * 1.25) / .035) ** 2)
            hold = L if g + 1 == len(notes) or not notes[g + 1][5] else L
            if hold > .3: on = np.clip((x - .17) / .28, 0, 1) * np.clip((L + .04 - x) / .08, 0, 1); rate = 5.5 + s.R.uniform(-.25, .35); vib[i0:i1] = np.sin(2 * np.pi * rate * x + s.R.uniform(0, 1)) * on * (34 + 26 * min(1, hold)) * s.vb
            c[i0:i1] = y; pr = float(ct)
        nz = s.R.normal(0, 1, n + 200); slow = gaussian_filter1d(nz, 28)[100:100 + n]; slow *= 7 / (slow.std() + 1e-9); fast = gaussian_filter1d(s.R.normal(0, 1, n), 2.2); fast *= 2.4 / (fast.std() + 1e-9); f0 = 440 * 2 ** ((c + vib + slow + fast) / 1200)
        # loudness: swell on held notes, breath at line ends, a little shimmer with the vibrato
        dyn = np.zeros(n)
        for a, L, ct, orn, up, tied in notes: x = tt - a; m = (x >= -.05) & (x < L); dyn[m] += np.where(L > .5, 1.6 * np.sin(np.pi * np.clip(x[m] / L, 0, 1)), 0) - 2.2 * np.clip((x[m] - L * .75) / (L * .25), 0, 1) * (L > .3) + .9 * (ct + 900) / 600
        dyn = gaussian_filter1d(dyn, 8) + vib / 60 * .7 + (lambda z: z / (z.std() + 1e-9) * .8)(gaussian_filter1d(s.R.normal(0, 1, n + 200), 16)[100:100 + n]); fq = np.fft.rfftfreq(1024, 1 / SR)
        # nobody holds a vowel perfectly still: the mouth drifts a little, the tone opens and closes, and each vibrato swing colours it
        drift = lambda sig, amp: (lambda z: z / (z.std() + 1e-9) * amp)(gaussian_filter1d(s.R.normal(0, 1, n + 400), sig)[200:200 + n]); wp = s.fs * (1 + drift(38, .011) + drift(11, .005) + vib / 60 * .006)
        j = np.clip((fq[None] / wp[:, None] / (SR / 1024)).astype(np.float32), 0, 511.99); i = j.astype(np.int32); w = j - i; LS = np.take_along_axis(LS, i, 1) * (1 - w) + np.take_along_axis(LS, i + 1, 1) * w
        if s.fs != 1: AP = np.take_along_axis(AP, i, 1) * (1 - w) + np.take_along_axis(AP, i + 1, 1) * w
        LS += ((drift(30, 1.1) + vib / 60 * .8)[:, None] * np.clip(np.log2(np.maximum(fq, 60) / 700), -.5, 2.2)[None] * .2302585).astype(np.float32)
        rel = np.zeros(n)
        for j, z in enumerate(Z):
            if z[0] != '-' and (j + 1 == len(Z) or Z[j + 1][0] == '-'): x = tt - (z[2] - .11); m = (x > 0) & (tt < z[2] + .02); rel[m] -= 26 * np.clip(x[m] / .11, 0, 1) ** 2
        LS += (rel * .2302585)[:, None].astype(np.float32)
        tilt = s.br * np.clip(np.log2(np.maximum(fq, 60) / 900), -1, 1.4) + 2.6 * np.exp(-((fq - 3000 * (.5 + .5 * s.fs)) / 520) ** 2) - 5.5 * np.clip((fq - 4600) / 3400, 0, 1.4); LS = gaussian_filter1d(LS, .8, axis=0) + ((dyn[:, None] + tilt[None] * vo[:, None]) * .2302585).astype(np.float32)
        air = .5 * np.clip((fq - 2400) / 6200, 0, 1) ** 1.2 * (1 + .5 * gaussian_filter1d(s.R.normal(0, 1, n), 3)[:, None] * .6); AP = np.where(vo[:, None] > 0, np.clip(np.maximum(AP * s.ah, air), 1e-5, 1), AP); y = pw.synthesize(np.where(vo > 0, f0, 0.), np.exp(LS.astype(np.float64)), AP.astype(np.float64).copy(order='C'), SR, FP); e = np.ones(len(y)); k = int(.03 * SR); e[:k] = np.linspace(0, 1, k); e[-k:] = np.linspace(1, 0, k); s.f0 = f0, vo, tt; return y * e, t0
