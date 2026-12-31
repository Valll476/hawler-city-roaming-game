// The garden spots of the city parks: fountains, ponds, pavilions, hedge stars, tea gardens and playgrounds.
// Where the map marks a playground, it stands in its true place. The others are made up for parks the map leaves empty (tools/paths.py).
import { clear } from './world.js';
import { walks } from './walks.js';
import { C, mul, mix, TAU, STONE, TILED, WATER, GLOW, FLOOD, PAL, oval, jets, rnd, BLOOM } from './kit.js';
import { part, pools, PAINT } from './lm-fun.js';
import { WHITE, WOOD, IRON, PAVE, sub, put, hedge, cypress, lamp, bench, parasol, awning, folk, mingle } from './lm-forms.js';

const PETAL = ['#d8342a', '#f2b51d', '#e88bb0', '#f3f0e6', '#b04aa0', '#e2702b'].map(C), SAND = C('#d9c7a2'), RED = C('#a65f45'), LEAF = C('#5b7a3a'), TILE = ['#2f8f9a', '#a3492f', '#3f7d5a', '#7a3a4c'].map(C);
const on = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
function disc(k, r0, r1, y, c, n = 32, a0 = 0, a1 = TAU) { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, P = (t, r) => [Math.cos(t) * r, y, Math.sin(t) * r]; k.face([P(a, r0), P(b, r0), P(b, r1), P(a, r1)], c); } }
function floor(k, R, c = PAVE) { disc(k, 0, R, .05, c, 36); disc(k, R - .45, R, .065, mul(c, .72), 36); }
// a bed of flowers between two circles
function wedge(k, r0, r1, a0, a1, seed) {
  const r = rnd(seed), n = Math.max(3, Math.round((a1 - a0) * r1 / 1.6)), R = []; for (let i = 0; i <= n; i++) R.push(on(a0 + (a1 - a0) * i / n, r1)); for (let i = n; i >= 0; i--) R.push(on(a0 + (a1 - a0) * i / n, r0));
  k.ring(R, 0, .32, mul(SAND, .92), {}); k.lid(R, .3, LEAF); const m = Math.min(26, Math.round((a1 - a0) * (r1 * r1 - r0 * r0) * .55)), c = (r() * 6) | 0; for (let i = 0; i < m; i++) { const f = (i + .5) / m, q = r0 + .35 + r() * (r1 - r0 - .7), [u, v] = on(a0 + (a1 - a0) * f, q); k.ball(u, .42, v, .40, .30, .40, PETAL[(c + (q > (r0 + r1) / 2 ? 1 : 0) * 2) % 6], BLOOM, 7); }
}
const lights = (k, s, R, n, a = 0) => { const L = []; for (let i = 0; i < n; i++) { const [u, v] = on(a + i / n * TAU, R); lamp(k, u, v, 3.4); L.push([...put(k, u * .92, v * .92), 7]); } pools(s, L); };
const seats = (k, R, n, a = 0) => { for (let i = 0; i < n; i++) { const t = a + i / n * TAU, [u, v] = on(t, R); bench(k, u, v, t + Math.PI / 2); } };

function* fountain(k, s, R, n) {
  floor(k, R, SAND); disc(k, R * .52, R * .57, .066, RED, 36); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; wedge(k, R * .62, R * .86, a + .13, a + TAU / 8 - .13, n * 8 + i); } yield;
  const b = R * .36; k.turn(0, 0, 0, [[b + .14, 0], [b + .14, .1], [b, .14], [b - .02, .48], [b + .1, .54], [b + .1, .64], [b - .34, .66], [b - .36, .3]], WHITE, 36, FLOOD); k.lid(oval(0, 0, b - .3, b - .3, 36), .46, PAL.water, { k: WATER, s: .8, H: 400 });
  k.turn(0, .3, 0, [[.95, 0], [.6, .4], [.32, 1], [.3, 1.35], [b * .42, 1.7], [b * .43, 1.86], [.3, 1.8], [.2, 2.5], [.72, 2.8], [.75, 2.92], [.1, 2.86]], WHITE, 18, FLOOD);
  const J = [], [x, z] = put(k, 0, 0); J.push([x, 3.1, z, 1.5, 0, n % 7]); for (let i = 0; i < 10; i++) { const [u, v] = on(i / 10 * TAU, b * .74), w = put(k, u, v); J.push([w[0], .46, w[1], 1.5 + (i % 2) * .5, i * .4, n % 7]); } const j = jets(J); s.add(j); yield;
  seats(k, R * .94, 4, TAU / 16); lights(k, s, R * .96, 6, .2); folk(s, mingle(k, 7, -R * .9, R * .9, R * .42, R * .6, n));
}
function* pond(k, s, R, n) {
  const r = rnd(n * 13 + 5), p1 = r() * TAU, p2 = r() * TAU, S = a => R * (.74 + .1 * Math.sin(a * 2 + p1) + .06 * Math.sin(a * 3 + p2)), W = Array.from({ length: 34 }, (_, i) => on(-i / 34 * TAU, S(-i / 34 * TAU)));
  disc(k, R * .93, R + 1.3, .05, SAND, 40); disc(k, R + 1.05, R + 1.35, .065, mul(SAND, .72), 40); k.lid(W, .07, PAL.water, { k: WATER, s: .75, H: 400 }); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + r() * .1, [u, v] = on(a, S(a) + .1), q = .32 + r() * .34; k.ball(u, .08, v, q, q * .7, q * .9, mul(C('#a99d8a'), .8 + r() * .35), 0, 5); } yield;
  // the bridge over the narrow side
  const L = S(Math.PI / 2) + .8, M = S(-Math.PI / 2) + .8, N = 14, Y = f => .18 + 1.25 * Math.sin(f * Math.PI), V = f => -M + (L + M) * f; for (let i = 0; i < N; i++) { const f = i / N, g = (i + 1) / N; k.face([[-1.05, Y(f), V(f)], [-1.05, Y(g), V(g)], [1.05, Y(g), V(g)], [1.05, Y(f), V(f)]], i % 2 ? WOOD : mul(WOOD, 1.16)); for (const e of [-1, 1]) { const A = [[e * 1.06, Y(f) - .22, V(f)], [e * 1.06, Y(f) + .02, V(f)], [e * 1.06, Y(g) + .02, V(g)], [e * 1.06, Y(g) - .22, V(g)]]; k.face(e > 0 ? A : A.reverse(), mul(WOOD, .72)); k.bar([e * 1.05, Y(f) + .9, V(f)], [e * 1.05, Y(g) + .9, V(g)], .05, WHITE); if (i % 2 === 0) k.box(e * 1.05, Y(f), V(f), .05, .05, .92, WHITE); } } yield;
  for (let i = 0; i < 9; i++) { const a = r() * TAU, q = S(a) * (.3 + r() * .5), [u, v] = on(a, q); if (Math.abs(u) < 1.7) continue; k.lid(oval(u, v, .42, .42, 8), .09, C('#4d8a45')); if (i % 2) k.ball(u, .15, v, .14, .12, .14, PETAL[2], 0, 5); }
  for (let i = 0; i < 26; i++) { const a = p1 + (i % 3) * 2.1 + r() * .5, [u, v] = on(a, S(a) - .25 + r() * .3); k.bar([u, .05, v], [u + (r() - .5) * .3, 1 + r() * .8, v + (r() - .5) * .3], .035, mul(C('#6f8f3f'), .8 + r() * .5)); }
  const a = p2, D = []; for (let i = 0; i < 4; i++) D.push(part(s, 0, 0, 0, 0, q => { const w = i ? WHITE : C('#7a6a4c'); q.ball(0, .2, 0, .17, .15, .3, w, 0, 6); q.ball(0, .42, .24, .09, .1, .1, i ? WHITE : C('#2f6b4a'), 0, 5); q.box(0, .38, .35, .03, .06, .04, C('#e09a22')); }, false)); // ducks
  const [x, z] = put(k, 0, 0), h = put(k, R * .34, 0); s.add(jets([[h[0], .1, h[1], 2.6, 0, n % 7], [h[0] + .8, .1, h[1] + .5, 1.6, 1, n % 7], [h[0] - .6, .1, h[1] + .8, 1.6, 2, n % 7]]));
  s.tick = t => D.forEach((d, i) => { const b = t * .12 + a - i * .16, q = R * .4 + (i % 2) * .5; d.position.set(x + Math.cos(b) * q, .02 + Math.sin(t * 2 + i) * .012, z + Math.sin(b) * q); d.rotation.y = -b; });
  seats(k, R + .8, 4, .8); lights(k, s, R + 1.3, 5, .35); folk(s, [[...put(k, .3, 0), 1.6]], 1.42); folk(s, mingle(k, 3, -R * .5, R * .5, R * .95, R * 1.04, n));
}
function* pavilion(k, s, R, n) {
  floor(k, R); const c = TILE[n % 4], a = Math.min(4.2, R * .5), Q = i => on((i + .5) / 8 * TAU, a); k.turn(0, 0, 0, [[a + 1.1, 0], [a + 1.1, .22], [a + .7, .22], [a + .7, .44], [0, .45]], WHITE, 8, FLOOD, TAU / 16, TAU + TAU / 16); yield;
  for (let i = 0; i < 8; i++) { const [u, v] = Q(i), [p, q] = Q(i + 1); k.turn(u, .44, v, [[.24, 0], [.24, .2], [.15, .34], [.13, 2.8], [.24, 3], [.24, 3.15]], WHITE, 8, FLOOD); if (i % 2) for (const h of [.35, .85]) k.bar([u, .44 + h, v], [p, .44 + h, q], .05, WHITE); }
  k.turn(0, 3.55, 0, [[a + .35, 0], [a + .35, .3], [a + .9, .3], [a + .9, .42], [a * .62, 1.45], [a * .3, 2.35], [.24, 3.1]], c, 8, { k: TILED, s: .4, H: 400 }, TAU / 16, TAU + TAU / 16); k.ball(0, 6.85, 0, .26, .32, .26, PAL.gold, FLOOD, 8); k.ball(0, 3.2, 0, .28, .34, .28, [1, .84, .52], GLOW, 7); k.box(0, .45, 0, .9, .9, .4, mul(WOOD, .9)); k.turn(0, .85, 0, [[.16, 0], [.2, .25], [.1, .42]], PAL.gold, 8); yield;
  for (let i = 0; i < 8; i++) if (i % 2) wedge(k, a + 1.9, Math.max(a + 3, R * .88), i / 8 * TAU + .1, (i + 1) / 8 * TAU - .1, n * 9 + i); seats(k, R * .95, 4, .4); lights(k, s, R * .97, 4, TAU / 16); pools(s, [[...put(k, 0, 0), 9]]); folk(s, mingle(k, 4, -1.8, 1.8, -1.8, 1.8, n), .45); folk(s, mingle(k, 3, -R * .6, R * .6, R * .6, R * .9, n + 1));
}
function* star(k, s, R, n) {
  floor(k, R, C('#d8cbb0')); const P = i => on(i / 16 * TAU, i % 2 ? R * .46 : R * .84); for (let i = 0; i < 16; i += 2) { hedge(k, [P(i), P(i + 1)], .75, .3); hedge(k, [P(i + 1), P(i + 2)], .75, .3); } yield;
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = rnd(n * 5 + i); k.lid([on(a - .3, R * .5), on(a + .3, R * .5), on(a, R * .78)].reverse(), .09, LEAF); for (let j = 0; j < 9; j++) { const f = r(), [u, v] = on(a + (r() - .5) * .44 * (1 - f), R * (.5 + f * .24)); k.ball(u, .22, v, .38, .30, .38, PETAL[(i % 2 * 2 + n) % 6], BLOOM, 7); } } yield;
  k.turn(0, 0, 0, [[R * .3, 0], [R * .3, .4], [R * .3 - .3, .4], [R * .3 - .3, .28]], WHITE, 24, FLOOD); k.lid(oval(0, 0, R * .3 - .25, R * .3 - .25, 20), .3, LEAF); for (let i = 0; i < 16; i++) { const [u, v] = on(i / 16 * TAU, R * .24); k.ball(u, .42, v, .36, .28, .36, PETAL[(n + 1) % 6], BLOOM, 7); } cypress(k, 0, 0, 6.5, .2); for (let i = 0; i < 8; i++) { const [u, v] = on((i + .5) / 8 * TAU, R * .7); k.turn(u, 0, v, [[.34, 0], [.42, .5], [.36, .55]], C('#b5653a'), 8); k.ball(u, .95, v, .5, .5, .5, C('#4d7436'), 0, 7); }
  seats(k, R * .93, 4, TAU / 16); lights(k, s, R * .96, 6); folk(s, mingle(k, 6, -R * .8, R * .8, R * .8, R * .95, n));
}
// a tea house with tables under parasols and lights on strings
function* tea(k, s, R, n) {
  floor(k, R, C('#cdb892')); const c = C(PAINT[n % 4]), h = 2.7; k.at(k.x, 0, k.z, k.r); const v0 = -R * .62; k.box(0, 0, v0, 2.7, 1.7, h, C('#efe3c8'), 0, FLOOD); k.box(0, h, v0, 3.1, 2.1, .22, c, 0, FLOOD); k.box(0, 1, v0 + 1.72, 1.9, .05, 1.2, [1, .8, .46], 0, GLOW); k.box(0, .92, v0 + 1.95, 2.1, .34, .1, WOOD); awning(k, 0, v0 + 1.75, 2.5, 2.62, 1.5, c, 8); k.turn(1.2, 1.02, v0 + 1.95, [[.14, 0], [.2, .1], [.17, .35], [.08, .45], [.1, .6]], PAL.gold, 8); yield;
  const T = [], m = Math.max(4, Math.min(7, Math.round(R * .8))); for (let i = 0; i < m; i++) { const a = Math.PI * (-.12 + 1.24 * i / (m - 1)), q = R * (i % 2 ? .46 : .74), u = Math.cos(a) * q, v = Math.sin(a) * q * .92; T.push([u, v]); parasol(k, u, 0, v, C(PAINT[(n + i) % 7])); k.turn(u, 0, v, [[.05, 0], [.05, .68], [.62, .7], [.62, .75], [0, .76]], WHITE, 10); for (let j = 0; j < 3; j++) { const [p, w] = on(j * 2.1 + i, 1.05); k.box(u + p, 0, v + w, .2, .2, .42, WOOD, j); } } yield;
  const L = []; for (let i = 0; i < 6; i++) { const [u, v] = on(i / 6 * TAU + .3, R * .97), [p, q] = on((i + 1) / 6 * TAU + .3, R * .97); k.turn(u, 0, v, [[.08, 0], [.05, 3.6]], IRON, 5); for (let j = 1; j < 8; j++) { const f = j / 8, y = 3.55 - .7 * 4 * f * (1 - f) * .5; k.ball(u + (p - u) * f, y, v + (q - v) * f, .1, .11, .1, [1, .82, .48], GLOW, 5); } }
  pools(s, [[...put(k, 0, 0), R * 1.1], [...put(k, 0, v0 + 3), 6]]); folk(s, [[...put(k, .4, v0 + .4), 0], ...T.flatMap(([u, v], i) => [[...put(k, u + 1.05, v + .1), i * 2], [...put(k, u - .9, v + .5), i]])], 0, .96);
}
// swings, a slide, a seesaw and a roundabout on a soft coloured floor
function* play(k, s, R, n) {
  const Z = ['#2f7fc4', '#e2822b', '#4f9a4a', '#d9b13a'].map(h => mul(C(h), .82)), q = n % 4, G = Math.min(1, R / 9), P = PAINT.map(C); for (let i = 0; i < 4; i++) disc(k, 0, R, .055, Z[(i + q) % 4], 10, i / 4 * TAU, (i + 1) / 4 * TAU); disc(k, 0, R * .34, .07, C('#efe6d2'), 24); disc(k, R * .62, R * .66, .07, C('#efe6d2'), 32); disc(k, R - .3, R, .08, C('#b9ad95'), 36); yield;
  sub(k, -R * .42, 0, -R * .4, .5, b => { // the tower with its slide
    const w = .85, h = 1.55; for (const u of [-w, w]) for (const v of [-w, w]) b.box(u, 0, v, .08, .08, 3.1, P[(q + 1) % 8]); b.box(0, h, 0, w, w, .1, WOOD); for (const u of [-w, w]) b.box(u, h + .1, 0, .04, w, .7, P[1]); b.box(0, h + .1, -w, w, .04, .7, P[1]); const H = [[-1.15, 3.05, -1.15], [1.15, 3.05, -1.15], [1.15, 3.05, 1.15], [-1.15, 3.05, 1.15]]; for (let i = 0; i < 4; i++) b.face([H[(i + 1) % 4], H[i], [0, 4, 0]], P[q % 3 * 2]); const S = [[h + .1, w], [h - .1, w + .5], [.75, w + 1.7], [.32, w + 2.5], [.26, w + 3.1]];
    for (let i = 1; i < S.length; i++) { const [y0, v0] = S[i - 1], [y1, v1] = S[i]; b.face([[-.42, y0, v0], [-.42, y1, v1], [.42, y1, v1], [.42, y0, v0]], P[(q + 3) % 8]); for (const e of [-.42, .42]) b.bar([e, y0 + .12, v0], [e, y1 + .12, v1], .06, P[(q + 1) % 8]); } for (let i = 0; i < 5; i++) b.bar([-.5, .3 * (i + 1), -w - .5 + i * .1], [.5, .3 * (i + 1), -w - .5 + i * .1], .035, P[4]); for (const e of [-.5, .5]) b.bar([e, 0, -w - .6], [e, h + .7, -w], .045, P[2]); }); yield;
  const M = [], fr = (u, v, a, f) => { const w = put(k, u, v); return part(s, w[0], 0, w[1], k.r + a, f); }; // moving things
  sub(k, R * .42, 0, -R * .36, -.4, b => { for (const e of [-1.9, 1.9]) for (const f of [-1, 1]) b.bar([e, 0, f * .95], [e, 2.5, 0], .06, P[(q + 2) % 8]); b.bar([-1.95, 2.5, 0], [1.95, 2.5, 0], .07, P[(q + 2) % 8]); }); for (const e of [-.8, .8]) { const w0 = [R * .42 + Math.cos(-.4) * e, -R * .36 + Math.sin(-.4) * e], g = fr(w0[0], w0[1], -.4, b => { for (const u of [-.25, .25]) b.bar([u, 0, 0], [u, -2, 0], .018, IRON); b.box(0, -2.03, 0, .3, .14, .05, P[0]); b.ball(0, -1.65, 0, .16, .3, .13, P[(q + (e > 0 ? 5 : 1)) % 8], 0, 6); b.ball(0, -1.25, 0, .12, .13, .12, C('#b98461'), 0, 6); }); g.position.y = 2.5; M.push([g, 'x', .55, 1.75, e]); }
  { const g = fr(-R * .36, R * .42, .9, b => { b.box(0, .5, 0, .13, 1.75, .07, P[(q + 4) % 8]); for (const e of [-1, 1]) { b.ball(0, .85, e * 1.5, .15, .28, .14, P[(q + 2 + e) % 8], 0, 6); b.ball(0, 1.22, e * 1.5, .115, .125, .115, C('#b98461'), 0, 6); } }); sub(k, -R * .36, 0, R * .42, .9, b => b.frus(0, 0, 0, [[.3, 0], [.08, .5]], IRON)); M.push([g, 'x', .2, 1.3, 0]); }
  { const g = fr(R * .4, R * .4, 0, b => { b.turn(0, .22, 0, [[1.25, 0], [1.25, .1], [0, .11]], P[(q + 5) % 8], 14); for (let i = 0; i < 4; i++) { const [u, v] = on(i / 4 * TAU, 1.05); b.bar([0, .95, 0], [u, .95, v], .035, WHITE); b.bar([u, .3, v], [u, .95, v], .035, WHITE); } for (const a of [.7, 3.4]) { const [u, v] = on(a, .75); b.ball(u, .62, v, .15, .3, .15, P[a > 1 ? 0 : 2], 0, 6); b.ball(u, 1.02, v, .115, .125, .115, C('#b98461'), 0, 6); } }); M.push([g, 'y', 0, .8, 0]); }
  for (let i = 0; i < 2; i++) { const [u, v] = on(1.35 + i * .5, R * .74); k.turn(u, 0, v, [[.2, 0], [.09, .1], [.09, .42]], IRON, 6); k.ball(u, .68, v, .2, .24, .42, P[(q + i * 3) % 8], 0, 7); k.ball(u, .98, v + .36, .13, .16, .17, P[(q + i * 3) % 8], 0, 6); }
  s.tick = t => { for (const [g, a, m, w, p] of M) g.children[0].rotation[a] = a === 'y' ? t * w : Math.sin(t * w + p) * m; }; yield;
  if (R > 5.5) { seats(k, R + .5, 4, .8); lights(k, s, R + .4, 4, .1); } else lights(k, s, R, 2, .1); folk(s, mingle(k, 5, -R * .6, R * .6, -R * .15, R * .7, n), 0, .64); folk(s, mingle(k, 3, -R * .7, R * .7, R * .72, R * .85, n + 3));
}
const MAKE = { 10: fountain, 11: pond, 12: pavilion, 13: star, 14: play, 15: tea };
export default site => {
  walks.gardens.forEach(([kind, x, z, r, t], i) => { clear(oval(x, z, r + 1.6, r + 1.6, 14), 0); site(x, z, r + 8, function* (k, s) { k.lit = .3; k.at(x, 0, z, Math.atan2(-Math.cos(t), Math.sin(t))); yield* MAKE[kind](k, s, r, i); }); });
};
