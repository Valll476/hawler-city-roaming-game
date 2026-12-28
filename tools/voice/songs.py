# step 4: the sung songs of the radio.  Tunes in Kurdish scales, the words in lyrics.py, the singer in sing.py, the band in tools/music.py
#   python tools/voice/songs.py [song ...]   ->  game/radio/*.mp3 and game/radio/words.json (which line is sung when)
#   DRY=1 only checks that every line has as many notes as syllables, and writes words.json;  KEEP=1 also saves the bare voice, line by line, for check.py
import sys, os, json, numpy as np, soundfile as sf; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import music as MU
from music import Song, SR as FS, butter, sosfilt, fftconvolve
from scipy.signal import resample_poly
from sing import Voice, syllables, V as VOWELS
from g2p import phones
from lyrics import ALL, SAY
DATA = os.environ.get('VOICE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'voice')
say = lambda l: [list(SAY[w]) if w in SAY else phones(w)[0] for w in (l[1] if isinstance(l, tuple) else l).split()]
DRY = 'DRY' in os.environ; BAD = []
if DRY:
    for k in ('melody', 'beat', 'bass', 'pad', 'finish'): setattr(Song, k, lambda *a, **b: None)
NOTES = {}  # what was sung, for checking
def vocal(s, bar, line, tune, V, bus='voice', g=1., o=0, pan=0., late=0.):
    """one line of a song: tune as in music.py, one note a syllable; ~ after a note carries the syllable on"""
    W = say(line); N = []; st = 0
    for w in tune.replace('|', ' ').split():
        a, b = w.split('.'); tie = '~' in b; b = b.replace('~', ''); orn = b[-1] if not b[-1].isdigit() else ''; L = int(b.rstrip('gmts*'))
        if a != 'r': d = int(a); c = lambda d: 1200 * np.log2(s.f(d, o) / 440); N.append((s.T(bar, st) + late, L * s.step, c(d), orn, c(d + 1), tie))
        st += L
    assert st % s.bar == 0, (s.name, tune, st)
    NOTES.setdefault(s.name, []).append((line, N))
    if DRY:
        n, m = len(syllables(W)), sum(not x[5] or not i for i, x in enumerate(N)); BAD.append((s.name, line, n, m, tune, ' '.join(''.join(a + [v] + c) for a, v, c, _ in syllables(W)))) if n != m else None; return
    y, t = V.sing(W, N);
    if bus == 'voice' and os.environ.get('KEEP'): k = len(NOTES[s.name]); sf.write(f'{DATA}/dry/{s.name}-{k:02d}.wav', y / (np.abs(y).max() + 1e-9) * .8, 22050); open(f'{DATA}/dry/{s.name}-{k:02d}.txt', 'w').write(' '.join(''.join(w) for w in W))
    y = resample_poly(y, 2, 1); y = level(y); s.m.add(bus, y, t, g, pan); return st // s.bar
def level(y, thr=.22, ratio=3.2):  # evens out loud and soft, like a sound desk does with a singer
    y = sosfilt(butter(2, 130, 'high', fs=FS, output='sos'), y); k = int(.012 * FS); e = np.sqrt(np.convolve(y ** 2, np.ones(k) / k, 'same') + 1e-9); a = e > np.percentile(e, 60); y = y / (np.sqrt((y[a] ** 2).mean()) + 1e-9) * .2; e = np.sqrt(np.convolve(y ** 2, np.ones(k) / k, 'same') + 1e-9); G = np.where(e > thr, (e / thr) ** (1 / ratio - 1), 1.); r = int(.03 * FS); G = np.convolve(G, np.ones(r) / r, 'same'); return np.tanh(y * G * 1.6) / 1.6
def crowd(s, bar, line, tune, n=5, g=.5, o=0, seed=0, men=.6, up=1):  # the people of the dance answer
    for i in range(n):
        m = (i + .5) / n < men; V = Voice((.84 if m else 1.) + (i * .37 % 1 - .5) * .07, 100 + seed * 7 + i, 1., .5, 1.1, 1.3); vocal(s, bar, line, tune, V, 'group', g, o - (up if m else 0), (i / (n - 1) * 2 - 1) * .8, (i * .61 % 1) * .035 - .01)
def out(s, chain, voice=2.5, group=.5, wet=.2, rt=1.3, echo=0):
    """the desk: instruments step back while somebody sings, and the singers sit a set number of dB above the band"""
    if DRY: return
    act = {}; n = int(.12 * FS); ker = np.hanning(n) / np.hanning(n).sum()
    for k in ('voice', 'group'):
        if k in s.m.b: e = np.abs(s.m.b[k]).max(0); act[k] = np.convolve(np.convolve(e, np.ones(4410) / 4410, 'same') > .008, ker, 'same')
    duck = np.maximum.reduce(list(act.values())); band = 0
    for k in s.m.b:
        if k in act: continue
        if k not in ('drums', 'daf', 'bass'): s.m.b[k] = s.m.b[k] * (1 - .32 * duck)
        B = s.m.b[k]; band = band + (chain[k][0] * (.11 if k in ('drums', 'daf', 'hat') else .09) / (np.sqrt((B ** 2).mean()) + 1e-9)) ** 2 * (B ** 2).mean(0)
    for k, db in (('voice', voice), ('group', group)):
        if k in act: a = act[k] > .5; B = s.m.b[k]; t = np.sqrt(band[a].mean()) * 10 ** (db / 20); chain[k] = (t / np.sqrt((B[:, a] ** 2).mean()) * np.sqrt((B ** 2).mean()) / .09, rt, wet if k == 'voice' else wet * 1.5, echo); print(k, f'sings {a.mean():.0%} of the time, {db:+} dB over the band')
    s.finish(chain)
def hewler():  # three-step line dance: one man sings, the line answers; bayati
    L = ALL['hewler']; s = Song('hewler', 174.61, 'bayati', 114, 4, 8, 126, 211); A = Voice(.85, 5, 2.2, .9); b = 0
    v = ['4.2 4.2 5.2 4.2 | 3.2 4.2 4.4', '4.2 5.2 4.2 3.2 | 2.2 3.2 3.4', '3.2 3.2 4.2g 3.2 | 2.2 3.2 2.4', '2.2 3.2 2.2 1.2 | 1.2g 0.2 0.4']; c1 = '7.2 6.2 7.4 | 5.2 6.2 4.4', '4.2 5.2 4.4 | 3.2 2.2 1.4'; c2 = '7.2 6.2 7.4 | 5.2 6.2 4.4', '3.2 4.2 2.4 | 2.2 1.2 0.4'
    R = c1[0] + ' | ' + c1[1] + ' | ' + c2[0] + ' | ' + c2[1]; bb = '0.2 0.2 0.2 0.2 | 3.2 r.2 3.2 3.2 | 2.2 r.2 2.2 2.2 | 0.2 r.2 0.2 -1.2'; dr = 'D..tD.T. / ..j...j.'; dr2 = 'D.ttD.TtD..tD.TT / ..c...c...c...c.'
    s.beat(0, 4, 'D..tD.T.'); b = 4; s.beat(4, 104, dr); s.melody(b, R, 'zurna', .85, 1, -.1); s.bass(b, bb + '|' + bb, .9); b += 8
    for n, q in enumerate(L['v']):
        for i in (0, 2):
            vocal(s, b, q[i], v[i], A); vocal(s, b + 2, q[i + 1], v[i + 1], A); crowd(s, b + 4, q[i], v[i], 4, seed=n * 9 + i, up=0); crowd(s, b + 6, q[i + 1], v[i + 1], 4, seed=n * 9 + i + 1, up=0); s.bass(b, bb + '|' + bb, .9); s.melody(b + 4, v[i] + '|' + v[i + 1], 'saz', .5, 0, .3); n and s.melody(b, v[i] + '|' + v[i + 1], 'keys', .3, 0, .4, .1); b += 8
        for k in range(2):
            for c in (c1, c2): crowd(s, b, L['c'][0], c[0], 5, seed=60 + n + k, up=0); vocal(s, b, L['c'][0], c[0], A, g=.9); crowd(s, b + 2, L['c'][1], c[1], 5, seed=80 + n + k, up=0); vocal(s, b + 2, L['c'][1], c[1], A, g=.9); s.melody(b, c[0] + '|' + c[1], 'keys', .5, 0, .35, .1); s.bass(b, bb, .95); b += 4
        if n < 2: s.beat(b, 8, dr2, .6); s.melody(b, R, 'zurna', .9, 1, -.1); s.bass(b, bb + '|' + bb, .9); b += 8
    s.melody(b, '1.1 2.1 1.1 -1.1 0.4 | 0.8', 'zurna', .8, 1); s.beat(b, 1, 'D..tD.T.'); s.beat(b + 1, 1, 'D.......'); s.bass(b, '0.2 0.2 0.2 0.2 | 0.8'); print('bars', b + 2, 'of', s.bars)
    out(s, {'zurna': (.5, 1.1, .3, 0), 'keys': (.42, .9, .2, 0), 'saz': (.42, .9, .2, 0), 'drums': (.72, .7, .16, 0), 'bass': (.46, .4, 0, 0)}, 2.5, .8, .15, 1.2)
def baran():  # rain: a woman alone with santur and flute; maqam kurd, slow
    L = ALL['baran']; s = Song('barane', 220., 'kurd', 76, 4, 16, 44, 223); A = Voice(1.02, 8, 1.5, 1.15, 1.2, 1.1); ch = [[0, 2, 4], [3, 5, 7], [1, 3, 5], [0, 2, 4]]
    v = ['4.4 4.4 5.4g 4.4 | 3.4 4.2 3.2 2.8', '3.4 3.4 4.4 3.4 | 2.4 3.2 2.2 1.8', '2.4 2.4 3.4 4.4 | 5.4g 4.2 3.2 4.8', '3.4 2.4 3.4g 2.4 | 1.4 2.2 1.2 0.8']; c = ['7.6 7.2 7.4 6.4 | 5.4 6.2 5.2 4.8', '6.6 6.2 5.4 4.4 | 3.4g 4.2 3.2 2.8', '5.6 5.2 4.4 3.4 | 4.4 5.2 4.2 3.8', '3.4 2.4 3.4g 2.4 | 1.4 2.2 1.2 0.8']
    for b in range(0, 44):
        k = ch[(b // 2) % 4]; 
        if b % 2 == 0: s.pad(b, 2, [k[0] - 7, k[1] - 7, k[2] - 7], .5, 0, 800)
        q = [k[0], k[2], k[1] + 7, k[2], k[0] + 7, k[2], k[1], k[2]]; s.melody(b, ' '.join(f'{d}.2' for d in q), 'santur', .5, 0, .3 * (-1) ** b, 0)
        if b >= 6: s.bass(b, f'{k[0]}.10 {k[0]}.6', .7)
    s.melody(0, '4.8 5.4 4.4 | 3.4 2.4 3.8 | 2.4 3.4 2.4 1.4 | 0.16t', 'shimshal', 1., 1, -.1); b = 6; s.beat(14, 28, 'd.....k.d..k..k. / j.j.j.j.j.j.j.j.', .7, 'daf', .007)
    for n, q in enumerate(L['v']):
        for i in range(4): vocal(s, b, q[i], v[i], A); b += 2
        for i in range(4): vocal(s, b, L['c'][i % 2], c[i], A); b += 2
        if n == 0: s.melody(b, '7.6 6.2 5.4 4.4 | 5.4 4.4 3.8 | 2.4 3.4 4.4 3.4 | 2.4 1.4 0.8', 'shimshal', 1., 1, -.1); b += 4
    s.melody(b, '3.4 2.4 3.4 2.4 | 1.4 -1.4 0.8t', 'shimshal', .9, 1, -.1); print('bars', b + 2, 'of', s.bars)
    out(s, {'shimshal': (.55, 2.8, .45, 0), 'santur': (.55, 2.4, .38, 3), 'daf': (.42, 1.4, .28, 0), 'pad': (.42, 2., .4, 0), 'bass': (.5, .4, 0, 0)}, 3., 0, .26, 2.2, 3)
def ajo():  # driving song: a man sings, women answer; nahawand, a modern beat
    L = ALL['ajo']; s = Song('ajo', 164.81, 'nahawand', 104, 4, 16, 50, 227); A = Voice(.86, 11, 2.2, .8, .9); B = Voice(1.03, 12, 1.5, .9, .9); ch = [0, 5, 2, 6]
    v = ['r.2 0.2 0.2 2.2 3.2 4.2 3.2 2.2 | 2.8 r.8', 'r.2 2.2 2.2 3.2 4.2 5.2 4.2 3.2 | 4.8 r.8', 'r.2 4.2 4.2 5.2 6.2 5.2 4.2 3.2 | 4.8g r.8', 'r.2 4.2 3.2 4.2 3.2 2.2 1.2 2.2 | 0.8 r.8']; c = ['7.4 6.4 7.4 4.4 | 5.2 5.2 6.4 5.4 4.4', '5.4 4.4 5.4 3.4 | 3.2 3.2 4.4 3.4 2.4', '7.4 6.4 7.4 8.4g | 7.2 6.2 5.4 6.4 4.4', '5.4 4.4 3.4 2.4 | 1.2 2.2 3.4 1.4 0.4']
    H = '7.2 7.2 6.2 7.2 4.4 5.2 4.2 | 3.4 4.2 3.2 2.8 | 4.2 4.2 5.2 4.2 2.4 3.2 2.2 | 1.4 2.2 1.2 0.8'; K1 = 'K.....K.K....... / ....S.......S... / h.h.h.h.h.h.h.hh'; K2 = 'K..K..K.K..K..K. / ....S.......S..S / hhHhhhHhhhHhhhHh / ....c.......c...'
    form = [('i', 0), ('v', 0), ('c', 0), ('i', 1), ('v', 1), ('c', 1), ('c', 2)]; b = 0
    for w, n in form:
        for r in range(4 if w == 'i' else 8):
            k = ch[r % 4]; s.pad(b + r, 1, [k - 7, k - 5, k - 3], .6, 0, 1900 if w == 'c' else 1200); (b + r) > 1 and s.bass(b + r, f'{k}.3 {k}.3 {k}.2 {k}.3 {k}.3 {k}.2' if w != 'v' else f'{k}.6 {k}.2 {k}.8', .9)
        if w == 'i': s.melody(b, H, 'saz', 1., 1, .1, .1, False); s.beat(b + 2 * (n == 0), 4 - 2 * (n == 0), K1); b += 4
        elif w == 'v':
            s.beat(b, 8, K1); s.beat(b, 8, 'd..kd.k.d.kkd.k. / j.j.j.j.j.j.j.j.', .5, 'daf')
            for i in range(4): vocal(s, b, L['v'][n][i], v[i], A); s.melody(b, 'r.16 | r.8 ' + ['4.2 3.2 2.4', '7.2 6.2 5.4', '7.2 6.2 5.4', '0.2 1.2 2.4'][i], 'saz', .6, 1, .35, .1, False); b += 2
        else:
            s.beat(b, 8, K2); s.beat(b, 8, 'd..kd.k.d.kkd.k. / j.j.j.j.j.j.j.j.', .5, 'daf'); s.melody(b, ' | '.join(c), 'keys', .5, 1, -.4, .1)
            for i in range(4): vocal(s, b, L['c'][i % 2], c[i], A); vocal(s, b, L['c'][i % 2], c[i], B, 'group', .55, 0, .35, .012); n and crowd(s, b, L['c'][i % 2], c[i], 3, .3, seed=300 + n * 5 + i, up=0); b += 2
    s.melody(b, '0.16 | r.16', 'saz', .9, 1); s.beat(b, 1, 'K...............'); print('bars', b + 2, 'of', s.bars)
    out(s, {'saz': (.6, 1., .2, 3), 'keys': (.3, 1.2, .24, 3), 'drums': (.86, .6, .1, 0), 'daf': (.4, .8, .16, 0), 'pad': (.42, 1.6, .3, 0), 'bass': (.6, .3, 0, 0)}, 3., -1., .15, 1.2, 3)
def shew():  # night on the Citadel: a turning dance in 6/8, a woman sings, hijaz
    L = ALL['shew']; s = Song('shewqala', 220., 'hijaz', 132, 2, 6, 106, 229); A = Voice(1., 15, 1.5, 1.1, 1.1); df = 'd.kd.k / j.jj.j'; dr = 'D.tD.T / j.jj.j'
    v = ['4.2 4.1 5.2g 4.1 | 3.2 4.1 3.2 2.1', '3.2 3.1 4.2 3.1 | 2.2 3.1 2.3', '2.2 2.1 3.2 4.1 | 5.2g 4.1 3.2 4.1', '3.2 2.1 3.2 2.1 | 1.2 2.1 0.3']; v1b = '3.2 3.1 4.2 3.1 | 2.2 3.1 2.2 1.1'; v3b = '3.2 2.1 3.2 2.1 | 1.2 2.1 1.2 0.1'
    c = ['7.2 7.1 6.2 7.1 | 5.2 6.1 5.2 4.1', '4.2 5.1 4.2 3.1 | 4.2 3.1 2.2 3.1', '7.2 7.1 6.2 7.1 | 5.2 6.1 5.2 4.1', '3.2 4.1 3.2 2.1 | 1.2 2.1 1.2 0.1']; O = '0.3 0.2 4.1 | 3.3 2.3 | 1.3 1.2 2.1 | 0.6'; ba = '0.3 0.2 0.1 | 3.3 3.2 3.1 | 1.3 1.2 1.1 | 0.3 0.3'
    s.pad(0, 40, [0, 4], .6, -1, 700); s.pad(40, 40, [0, 4], .7, -1, 900); s.pad(80, 36, [0, 4], .7, -1, 900); s.melody(0, O + '|' + O, 'oud', 1., 0, .2); s.beat(4, 20, df, 1., 'daf'); s.beat(24, 92, dr, .9); b = 8
    for n, q in enumerate(L['v'] + [L['v'][0]]):
        for r in range(2 if n < 2 else 1):
            for i in range(4): vocal(s, b, q[i], [v[0], v1b, v[2], v3b][i], A); s.melody(b, '|'.join([v[0], v1b, v[2], v3b][i].split('|')), 'oud', .5, 0, .3, .1); b += 2
        for r in range(2):
            for i in range(4): vocal(s, b, L['c'][i % 2], c[i], A, g=.95); crowd(s, b, L['c'][i % 2], c[i], 4, .4, seed=500 + n * 9 + i + r * 3, men=.5); b += 2
        if n < 2: s.melody(b, '7.2 7.1 6.2 5.1 | 6.1 5.1 4.1 5.3 | 4.2 5.1 4.2 3.1 | 2.1 1.1 2.1 0.3', 'balaban', .9, 1, -.12, .3); b += 4
    for q in range(8, b, 4): s.bass(q, ba, .8)
    s.melody(b, '1.1 2.1 1.1 0.3 | 0.6', 'oud', 1.); print('bars', b + 2, 'of', s.bars)
    out(s, {'balaban': (.62, 2., .4, 0), 'oud': (.6, 1.2, .25, 0), 'daf': (.6, 1.2, .24, 0), 'drums': (.62, .8, .15, 0), 'pad': (.26, 2., .4, 0), 'bass': (.5, .4, 0, 0)}, 3., .5, .23, 1.8, 3)
def newroz():  # Newroz: quick line dance, man and woman in turn, everybody answers; huseyni
    L = ALL['newroz']; s = Song('newroz', 174.61, 'huseyni', 126, 4, 8, 114, 233); M = Voice(.86, 21, 2.2, .8); F = Voice(1.02, 22, 1.5, .9); dr = 'D.ttDtT. / ..c...c.'; dr2 = 'DttTDtTtD.ttDtTt / ..c...c...c..cc. / j.j.j.j.'
    v = ['0.2 2.2 3.2 4.2 | 4.2 5.2 4.4', '5.2 4.2 5.2 6.2 | 5.2 4.2 4.4', '4.2 5.2 4.2 3.2 | 3.2g 4.2 3.4', '3.2 2.2 3.2 2.2 | 1.2 2.2 0.4']; ca = '7.2 7.2 8.2g 7.2 | 6.2 7.2 8.2 7.2', '5.2 5.2 6.2 5.2 | 4.2 3.2 4.2 4.2'; ca2 = '7.2 7.2 8.2g 7.2 | 6.2 7.2 8.2 7.2', '5.2 4.2 3.2 2.2 | 1.2 2.2 0.2 0.2'
    ba = '0.2 0.2 0.2 0.2 | 3.2 3.2 3.2 3.2 | 1.2 1.2 1.2 1.2 | 0.2 -1.2 0.4'; R = '7.1 7.1 8.1 7.1 6.2 5.2 | 6.2 5.1 4.1 5.4 | 4.1 5.1 4.1 3.1 4.2 3.2 | 2.1 3.1 2.1 1.1 0.4'
    s.beat(0, 4, 'D.ttDtT. / ........'); s.beat(4, 110, dr); b = 4; s.melody(b, R + '|' + R, 'zurna', .85, 1, -.15); s.bass(b, ba + '|' + ba, .9); b += 8
    for n in range(4):
        q = L['v'][n % 2]; X = [M, F][n % 2]
        for i in (0, 2):
            for r in range(2):
                if r == 0: vocal(s, b, q[i], v[i], X, o=0); vocal(s, b + 2, q[i + 1], v[i + 1], X, o=0)
                else: crowd(s, b, q[i], v[i], 4, seed=700 + n * 9 + i, men=.5, up=0); crowd(s, b + 2, q[i + 1], v[i + 1], 4, seed=750 + n * 9 + i, men=.5, up=0); s.melody(b, v[i] + '|' + v[i + 1], 'saz', .5, 0, .3, .1)
                s.bass(b, ba, .9); b += 4
        for k in (ca, ca2): crowd(s, b, L['c'][0], k[0], 5, seed=800 + n, men=.5, up=0); vocal(s, b, L['c'][0], k[0], X, o=0, g=.9); crowd(s, b + 2, L['c'][1], k[1], 5, seed=820 + n, men=.5, up=0); vocal(s, b + 2, L['c'][1], k[1], X, o=0, g=.9); s.melody(b, k[0] + '|' + k[1], 'keys', .5, 0, .35, .1); s.bass(b, ba, .9); b += 4
        if n == 1: s.beat(b, 4, dr2, .5); s.melody(b, R, 'zurna', .9, 1, -.15); s.bass(b, ba, .9); b += 4
    s.melody(b, '1.1 0.1 -1.1 1.1 0.4 | 0.8', 'zurna', .85, 1); s.beat(b, 1, 'D.D.D.T.'); s.beat(b + 1, 1, 'D.......'); print('bars', b + 2, 'of', s.bars)
    out(s, {'zurna': (.48, 1.1, .28, 0), 'saz': (.42, .9, .2, 0), 'keys': (.4, .9, .2, 0), 'drums': (.7, .7, .15, 0), 'bass': (.44, .4, 0, 0)}, 2.5, 1., .15, 1.2)
TUNES = dict(hewler=hewler, baran=baran, ajo=ajo, shew=shew, newroz=newroz)
def words(L):  # when each line is sung, for the radio sign
    W = []
    for line, N in sorted(L, key=lambda t: t[1][0][0]):
        if not W or N[0][0] > W[-1][0] + .4: W.append([round(N[0][0], 2), round(N[-1][0] + N[-1][1], 2), line[0] if isinstance(line, tuple) else line])
    for a, b in zip(W, W[1:]): a[1] = b[0] if b[0] - a[1] < 1.5 else a[1] + .3
    return W
if __name__ == '__main__':
    f = MU.OUT + '/words.json'
    if os.environ.get('KEEP'): os.makedirs(DATA + '/dry', exist_ok=True)
    for n in sys.argv[1:] or TUNES:
        TUNES[n](); k = list(NOTES)[-1]; A = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}; A[k] = words(NOTES[k]); json.dump(A, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    [print('WRONG COUNT', *b, sep=' | ') for b in dict.fromkeys(BAD)]
