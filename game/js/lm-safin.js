// The way to the mountain: the viewing place on the top of Safin and the welcome to Shaqlawa. The top itself and its height are real; what stands there is made up.
import { solid } from './world.js';
import { city, ground } from './city.js';
import { wild } from './wild.js';
import { C, PAL, TAU, STONE, GLOW, FLOOD, mul, rnd, oval } from './kit.js';
import { WHITE, WOOD, IRON, flag, board, lamp, bench, parasol, folk, awning, sub } from './lm-forms.js';
import { rock } from './lm-fun.js';

const ST = C('#cdbf9f'), PV = C('#d9cfb8'), DP = C('#a8967a'), GO = C('#e0a92a'), TURN = 1.041; // facing Hawler, 36 km to the south-west
function* top(k, s) {
  while (!wild.ready) yield; const [X, Y, H, R] = city.safin.plate, w = R - .7; k.at(X, H, -Y, TURN); k.lit = .3;
  // paving with the sun of the flag in it: 21 rays
  k.lid(oval(0, 0, R + .2, R + .2, 48), .1, PV); for (const [r, q, c] of [[14.6, 14.1, DP], [9.4, 9, DP]]) for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU, P = (t, e) => [Math.cos(t) * e, .125, Math.sin(t) * e]; k.face([P(a, q), P(b, q), P(b, r), P(a, r)], c); }
  { const P = []; for (let i = 0; i < 42; i++) { const a = -i / 42 * TAU, r = i % 2 ? 3.9 : 7.6; P.push([Math.cos(a) * r, Math.sin(a) * r]); } k.lid(P, .13, GO); k.lid(oval(0, 0, 3, 3, 28), .15, C('#f0c244')); }
  yield;
  // a low stone wall round the edge with a rail on it, open where the road comes in
  const A0 = .42, A1 = TAU - .62, n = 44, at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r]; for (let i = 0; i < n; i++) { const a = A0 + (A1 - A0) * (i + .5) / n, l = (A1 - A0) / n * w / 2 + .05, [u, v] = at(a, w); k.box(u, -1.6, v, l, .28, 2.4, ST, a + Math.PI / 2, { k: STONE, s: .4, H: 400, tc: mul(ST, 1.12) }); }
  const rail = (y, t) => k.tube(Array.from({ length: n + 1 }, (_, i) => { const [u, v] = at(A0 + (A1 - A0) * i / n, w); return [u, y, v]; }), t, IRON, 5); rail(1.18, .045); rail(1, .025); for (let i = 0; i <= n; i += 2) { const [u, v] = at(A0 + (A1 - A0) * i / n, w); k.box(u, .75, v, .035, .035, .43, IRON); }
  for (const a of [A0 - .04, A1 + .04]) { const [u, v] = at(a, w); k.box(u, -1.6, v, .55, .55, 3.1, ST, a, { k: STONE, s: .4, H: 400, tc: WHITE }); k.ball(u, 1.85, v, .3, .34, .3, [1, .84, .52], GLOW, 8); }
  yield;
  // the name of the place, the flag, and what lies where
  board(k, 'safin', -12.5, 1.6, 6.4, -1.38, ST, .7, 1); flag(k, s, 9.6, 9, 17, .85); k.turn(9.6, 0, 9, [[1.5, .1], [1.5, .5], [1, .5], [1, .9], [.4, .9]], ST, 10, FLOOD);
  k.turn(3.6, .1, 12.9, [[.09, 0], [.07, 3.6]], WOOD, 7); for (const [nm, y, a, c] of [['tohawler', 3.1, 0, WOOD], ['toshaq', 2.45, .16, WOOD]]) { k.box(3.6, y, 12.9, 1.3, .06, .56, c, a + Math.PI); k.sign(nm, 3.6 + .07 * Math.sin(a), y + .28, 12.9 - .07 * Math.cos(a), 2.24, a + Math.PI); }
  for (const u of [-5.4, 8]) { const v = Math.sqrt((w - 1) ** 2 - u * u); k.turn(u, .1, v, [[.3, 0], [.12, .15], [.1, 1.1], [.16, 1.2]], C('#2d5f86'), 8); k.box(u, 1.25, v, .24, .3, .26, C('#2d5f86'), Math.atan2(-u, v) * .9); k.box(u, 1.32, v + .3, .2, .08, .14, C('#11181d'), Math.atan2(-u, v) * .9); }
  for (const a of [1.15, 1.6, 2.3, 2.75]) { const [u, v] = at(a, w - 2.1); bench(k, u, v, a - Math.PI / 2 + Math.PI); } for (const a of [1.35, 2.5, 3.55, 4.35, 5.3]) { const [u, v] = at(a, w - .9); lamp(k, u, v, 3.4, .1); }
  yield;
  // tea on the mountain: a small stone hut, an awning, a samovar
  { const { x, y, z, r } = k, q = k.W(-9, 0, -9.4); k.at(q[0], q[1], q[2], r - .76); k.box(0, 0, -.6, 2.5, 1.5, 2.7, ST, 0, { k: STONE, s: .6, H: 400, tc: DP }); k.box(0, 2.7, -.6, 2.8, 1.8, .22, WOOD); k.box(0, 1.05, .92, 1.9, .03, 1.2, [1, .78, .42], 0, GLOW); k.box(0, .1, 1.35, 2, .4, .95, WOOD); awning(k, 0, .95, 2.3, 2.7, 1.7, C('#1d7f45'), 8); k.turn(-.8, 1.05, 1.35, [[.13, 0], [.2, .1], [.24, .35], [.16, .55], [.08, .62], [.1, .75]], C('#c9a13c'), 10); for (let i = 0; i < 6; i++) k.turn(.1 + i * .24, 1.05, 1.3 + (i % 2) * .15, [[.045, 0], [.03, .07], [.05, .15]], C('#b4491c'), 6); k.at(x, y, z, r); }
  for (const [u, v] of [[-3.4, -12], [-12, -4.4]]) { parasol(k, u, .1, v, C('#c1272d')); for (let i = 0; i < 3; i++) { const a = i * 2.1 + u; k.box(u + Math.cos(a) * 1.05, .1, v + Math.sin(a) * 1.05, .2, .2, .42, WOOD, a); } }
  // bare rock just outside
  const r = rnd(5); for (let i = 0; i < 16; i++) { const a = A0 + (A1 - A0) * r(), d = R + 1.4 + r() * 7, [u, v] = at(a, d), p = k.W(u, 0, v); sub(k, u, ground(p[0], p[2]) - H, v, 0, q => rock(q, 0, 0, .6 + r() * 1.3, .5 + r() * 1.1, .5 + r() * 1.2, i + 1, C('#a79c88'), { seg: 9, lev: 3 })); }
  yield; const P = [[-6.2, 11.2, 0], [-5, 11.8, .3], [1.2, 12.6, -.2], [-6.4, -7.6, 2.4], [-5.6, -8.6, 2.2], [-4.6, -10.9, 1.4], [-10.8, -5.4, 4.2], [6.3, -11.6, -2.6], [7.2, -11.1, -2.9]]; folk(s, P.map(([u, v, a], i) => { const p = k.W(u, 0, v); return [p[0], p[2], -TURN - a, i % 3 ? undefined : '#c1272d']; }), H);
  k.lit = 0;
}
// the welcome at the edge of Shaqlawa, beside the road from Hawler
function* shaqlawa(k, s) { while (!wild.ready) yield; const [x, z, r] = SH, y = Math.min(...[-4, 0, 4].map(d => ground(x + Math.cos(r) * d, z + Math.sin(r) * d))); k.at(x, y, z, r); k.lit = .4; board(k, 'shaqlawa', 0, 0, 8.4, 0, C('#e6dcc6'), 1.1, 1); for (const e of [-1, 1]) { k.box(e * 5.2, -1, 0, .5, .5, 5.2, C('#e6dcc6'), 0, { k: STONE, s: .5, H: 400, tc: WHITE }); k.ball(e * 5.2, 4.7, 0, .5, .5, .5, C('#b3202c'), 0, 9); k.turn(e * 5.2, 5.1, 0, [[.02, 0], [.2, .2], [.05, .24]], C('#b3202c'), 6); } k.lit = 0; } // pomegranates, for the orchards of the town
const SH = [26654.8, -24245.4, 1.98];
export default site => {
  const I = city.safin; if (!I) return; const [X, Y, , R] = I.plate; site(X, -Y, R + 6, top, 'Top of Mount Safin', 21); const w = R - .7; for (let i = 0; i < 12; i++) { const a = .42 + (TAU - 1.04) * i / 12, b = .42 + (TAU - 1.04) * (i + 1) / 12, q = (t, r) => { const u = Math.cos(t) * r, v = Math.sin(t) * r; return [X + u * Math.cos(TURN) - v * Math.sin(TURN), -Y + u * Math.sin(TURN) + v * Math.cos(TURN)]; }; solid([q(a, w - .3), q(b, w - .3), q(b, w + .35), q(a, w + .35)], 1.3); }
  site(SH[0], SH[1], 8, shaqlawa); solid([[-6, -1], [6, -1], [6, 1], [-6, 1]].map(([u, v]) => [SH[0] + u * Math.cos(SH[2]) - v * Math.sin(SH[2]), SH[1] + u * Math.sin(SH[2]) + v * Math.cos(SH[2])]), 5);
};
