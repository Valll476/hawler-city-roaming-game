# Sorani (Arabic script) to phones.  Vowels: A(ا) a(ە) e(ێ) o(ۆ) i(ی) U(وو) u(و) I(the short vowel nobody writes)
import re, itertools
CON = {'ب':'b','پ':'p','ت':'t','ج':'J','چ':'C','ح':'H','خ':'x','د':'d','ر':'r','ڕ':'R','ز':'z','ژ':'Z','س':'s','ش':'S','ع':'E','غ':'G','ف':'f','ڤ':'v','ق':'q','ک':'k','ك':'k','گ':'g','ل':'l','ڵ':'L','م':'m','ن':'n','ه':'h','ھ':'h'}
VOW = {'ا':'A','ە':'a','ێ':'e','ۆ':'o'}; V = set('AaeoiUuI')
SON = {**dict.fromkeys('ptkqbdgCJ', 1), **dict.fromkeys('fvszSZxGHEh', 2), **dict.fromkeys('mn', 3), **dict.fromkeys('lLrR', 4), **dict.fromkeys('wy', 5)}
def letters(w):
    w = re.sub('[ـ\u200c\u200d\u064b-\u0652]', '', w).replace('ى', 'ی').replace('ي', 'ی').replace('ة', 'ە'); w = re.sub('وو', 'W', w); P = []; n = len(w); i = 0
    isv = lambda c: c in VOW or c == 'W'
    while i < n:
        c = w[i]; nx = w[i + 1] if i + 1 < n else ''; pv = P[-1] if P else ''
        if c in CON: P.append(CON[c])
        elif c in VOW: P.append(VOW[c])
        elif c == 'W': P += ['w', 'U'] if pv in V else ['U']
        elif c == 'ئ': P += [] if not P else ['q0']
        elif c == 'و':
            if pv in V: P.append('w')
            elif isv(nx) or nx == 'ی' and i + 2 <= n and n > 2: P.append('w')
            elif not P: P.append('w' if n > 1 else 'u')
            else: P.append('u')
        elif c == 'ی':
            if pv in V: P.append('y')
            elif isv(nx): P.append('y' if (not P or nx != 'W') else 'i') if not P else P.append('y')
            else: P.append('i')
        i += 1
    return ['?' if p == 'q0' else p for p in P]
def split(cl, first, last):  # ways to place I in a run of consonants; first: starts the word, last: ends it
    n = len(cl); out = []
    for m in range(0, n + 1):
        for pos in itertools.combinations(range(1, n + 1 if not last else n), m):  # I goes before index p (after cl[p-1])
            seg = []; a = 0
            for p in pos: seg.append(cl[a:p]); a = p
            seg.append(cl[a:]); ok = True; cost = m * 2.
            for k, s in enumerate(seg):
                L = len(s); on = (k == 0 and first); en = (k == len(seg) - 1 and last)
                if on and not en: ok &= L == 1 or (L == 2 and s[1] in 'wy'); cost += .4 * (L == 2)          # onset only
                elif en and not on: 
                    if L == 0: ok &= False if m and k == len(seg) - 1 and False else True
                    if L == 2: ok &= SON.get(s[0], 0) > SON.get(s[1], 0) or (s[0] in 'sSxf' and s[1] in 'tk'); cost += .5
                    if L > 2: ok = False
                elif on and en: ok = False
                else:                                                                                       # coda + onset
                    if L == 0: ok = False
                    if L == 3: ok &= SON.get(s[0], 0) > SON.get(s[1], 0) or s[2] in 'wy' or (s[0] in 'sSx' and s[1] in 'tk'); cost += .8
                    if L > 3: ok = False
            if ok: out.append((cost + sum(pos) * .01, pos))
    return sorted(out) or [(9, ())]
def phones(w, k=3):
    P = letters(w); runs = []; i = 0
    if not P: return []
    while i < len(P):
        if P[i] in V: runs.append(('v', P[i])); i += 1
        else:
            j = i
            while j < len(P) and P[j] not in V: j += 1
            cl = P[i:j]; first = i == 0; last = j == len(P); ways = split(cl, first, last)[:2]; runs.append(('c', [(c, cl[:pos[0]] + sum([['I'] + cl[a:b] for a, b in zip(pos, list(pos[1:]) + [len(cl)])], []) if pos else cl) for c, pos in ways])); i = j
    outs = [(0, [])]
    for t, r in runs: outs = [(c, p + [r]) for c, p in outs] if t == 'v' else sorted([(c + d, p + q) for c, p in outs for d, q in r], key=lambda z: z[0])[:k]
    seen = []; [seen.append(p) for _, p in outs if p not in seen]; return seen
if __name__ == '__main__':
    import sys
    for w in sys.argv[1:] or 'هەولێر کوردستان دڵ گوڵ جوان ژیان خۆش شاری قەڵا کرد کردن بکات درەخت وەرزش باران دەبارێ ئەستێرە مانگ شەو نەورۆز ئۆتۆمبێل دروستبوونی پیاوەکە نییە یارییەکانی خۆشەویستی من تۆ وتی کوێ چاو بەهار سپی سوور شتێکی کەمکردنەوەی گوێ وڵات خوا'.split(): print(w, ' | '.join(''.join(p) for p in phones(w)))
