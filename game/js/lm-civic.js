// The heart of the city: the governor's house, two bazaars, and three places up on the Citadel. True outlines; fronts and roofs partly guessed.
import { ground } from './city.js';
import { solid, clear } from './world.js';
import { C, PAL, mul, mix, TAU, BRICK, ORNATE, GLASS, STONE, PANELS, SHOPS, TILED, GLOW, FLOOD, grow, bounds, oval, inside, rnd } from './kit.js';
import { pools, palm, shades } from './lm-fun.js';
import { rect, local, sides, teeth, CROWN, ZIG, cupola, eyes, archLine } from './lm-grand.js';
import { machines } from './lm-towers.js';
import { B, WHITE, GRASS, WOOD, IRON, sub, put, dress, column, portico, iwan, vault, balustrade, onSide, kilim, hung, laid, tree, cypress, hedge, lawn, bed, pond, lamp, bench, flag, folk, mingle, awning } from './lm-forms.js';

// ---------------------------------------------------------------- the Governorate: a pale stone palace behind a columned porch
function* governorate(k, s) {
  const R = local(B.gov, -330.2, -108.5, .345), S = C('#e2d0a6'), W = C('#f6eeda'), RF = C('#a8573a'); k.at(-330.2, 0, -108.5, .345); k.lit = .42;
  dress(k, R, 13.4, { c: S, w: W, belts: [4.7], eave: .8, n: 6, seed: 5 }); balustrade(k, R, 13.4, W); yield;
  for (const [u, v] of [[-25.6, 14.6], [25.4, 15.2], [24.8, -17.4], [-25.4, -18]]) { const Q = rect(u - 3.6, u + 3.6, v - 3.6, v + 3.6); k.ring(Q, 12.6, 17.4, S, { k: STONE, s: .5, H: 5.4, y: -12.4, bay: 3.2 }); k.slabs(Q, 17, 17, 1, .5, .5, W, FLOOD); k.frus(u, 17.5, v, [[4.3, 0], [.1, 2.8]], RF); k.ball(u, 20.5, v, .28, .28, .28, PAL.gold); }
  const A = rect(-9, 9, -9, 6); k.ring(A, 12.6, 17.8, S, { k: STONE, s: .4, H: 5.6, y: -12.4, bay: 3 }).lid(A, 17.2, C('#b9ab90')); k.slabs(A, 17.4, 17.4, 1, .6, .55, W, FLOOD); balustrade(k, A, 17.95, W, .8); k.turn(-.3, 17.2, -1.5, [[.14, 0], [.07, 6.8]], C('#dfe2e3'), 7); k.ball(-.3, 24.1, -1.5, .18, .18, .18, PAL.gold); yield;
  portico(k, .4, 21.6, 8.6, 4, 10.8, 6, { ped: 3.7, c: W, rf: RF }); k.sign('gov', .4, 13.85, 27.45, 7.4); k.fill([-2.2, 21.75], [3, 21.75], 1.9, .9, 4.4, 2.2, 0, C('#5b3a1e')); archLine(k, 21.9, 2.1, .9, 4.4, 2.45, .16, W, .4); k.box(.4, .9, 21.85, .05, .06, 5.4, PAL.gold); for (const u of [-5.6, 6.4]) k.fill([u - 1.6, 21.75], [u + 1.6, 21.75], 1.05, 2, 5, 1.3, 0, [1, .8, .48], GLOW);
  k.slabs(rect(-34, 34, 18, 32.6), .05, .05, 1, 0, .02, C('#d9cfb8')); k.lid(rect(-33, 32, 17, 32.2), .09, C('#ddd2ba')); for (const e of [-1, 1]) { const L = rect(e > 0 ? 12.5 : -31, e > 0 ? 31 : -11.6, 20.4, 30.6); lawn(k, L, .16); hedge(k, [L[0], L[1]], .7, .35); hedge(k, [L[0], L[3]], .7, .35); hedge(k, [L[1], L[2]], .7, .35); bed(k, oval(e * 21.6, 26, 5, 2.1, 18), 4 + e); palm(k, e * 14.4, .1, 27.6, 7.6, 3 + e); palm(k, e * 29, .1, 27.6, 7, 8 + e); cypress(k, e * 18, 21.6, 6); cypress(k, e * 25, 21.6, 6); flag(k, s, e * 11, 31.4, 12, .24); lamp(k, e * 9.8, 30.4, 3.6); } yield;
  folk(s, mingle(k, 9, -7, 8, 28, 32, 4)); pools(s, [[...put(k, 0, 30), 15], [...put(k, -24, 24), 11], [...put(k, 24, 24), 11]]);
}

// ---------------------------------------------------------------- Nishtiman Bazaar: arcades of shops along the ring road, a long glass vault, a great blue dome at the corner
function* nishtiman(k, s) { // a long white block: red granite shops below, a band of crosses, rows of small square windows, open stair halls of grey frames between the wings
  const R = B.nsh, W = C('#fbfbf8'), W2 = C('#e6e8e8'), RG = C('#7d5347'), RD = C('#5c3a32'), GR = C('#9aa3a3'), DK = C('#1c2023'), MT = C('#8e9799'), H = 21.4, Y1 = 6.4, Y2 = 9.9; k.at(0, 0, 0); k.lit = .3;
  k.ring(R, 0, Y1, RG, { k: 11.15, s: .15, H: 400 }).ring(R, Y1, H, W, FLOOD).lid(R, H - .5, C('#a9adaa')); k.slabs(R, .5, .5, 1, .12, .5, RD); k.slabs(R, Y1 - .1, Y1 - .1, 1, .55, .45, W, FLOOD); k.slabs(R, Y2 - .35, Y2 - .35, 1, .5, .45, W, FLOOD); for (let y = 13.7; y < H - 1; y += 3.8) k.slabs(R, y, y, 1, .14, .16, W2, FLOOD); k.slabs(R, H - .3, H - .3, 1, .6, .45, W, FLOOD); yield;
  let c = 0; for (const e of sides(R)) {
    if (e.l < 5) continue; const n = Math.max(1, Math.round(e.l / 4.5)), w = e.l / n; let run = -1;
    for (let i = 0; i < n; i++) { const P = (t, d) => e.at((i + .5) / n + t / e.l, d), q = (a, b, y0, y1, d, col, o) => { const p = P(a, d), r = P(b, d); k.face([[p[0], y1, p[1]], [p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], y1, r[1]]], col, o); }, hall = n > 9 && i % 15 > 11; c++;
      if (hall) { // open stair hall: a grey frame with floors behind glass
        q(-w / 2, w / 2, Y1 + .4, H - .4, .16, mul(DK, 1.5), { k: GLASS, s: .2, H }); for (const t of [-w / 2, 0]) { const [x, z] = P(t, .3); k.box(x, Y1 + .3, z, .26, .3, H - Y1 - .6, GR, e.a); } for (let y = Y2; y < H; y += 3.8) { const [x, z] = P(0, .3); k.box(x, y - .3, z, w / 2, .36, .5, GR, e.a); k.box(x, y + 1.15, z, w / 2, .05, .08, MT, e.a); } if (run < 0) run = i; { const [x, z] = P(0, .8); k.box(x, 4.7, z, w / 2, 1.1, .3, MT, e.a); } q(-w / 2 + .4, w / 2 - .4, .2, 4.6, .1, DK, { k: GLASS, s: .4, H: 4.6 }); continue; }
      const p = P(-1.75, .1), r = P(1.75, .1); k.fill(p, r, 1.5, .3, 3.5, 1.0, -.02, W, FLOOD, 4); k.fill(P(-1.75, .14), P(1.75, .14), 1.24, .3, 3.4, .84, -.02, DK, { k: SHOPS, s: (c * .37) % 1, H: 4.3 }, 4); if (c % 3 === 0) q(-1.2, 1.2, 3.0, 3.6, .17, [C('#1d5fa8'), C('#c23a2c'), C('#d9a42c'), C('#2f7d4a')][(c / 3 | 0) % 4], FLOOD);
      if (c % 2) { q(-.72, .72, 7.35, 8.95, .06, DK, { k: GLASS, s: .1, H: 9 }); } else { q(-1.1, 1.1, 7.3, 9.0, .05, C('#a97f78')); for (const g of [-1, 1]) { const a = P(-g * 1.05, .12), b = P(g * 1.05, .12); k.bar([a[0], 7.35, a[1]], [b[0], 8.95, b[1]], .07, W, FLOOD); } } for (const t of [-1.9, -1.55, 1.55, 1.9]) { const [x, z] = P(t, .16); k.box(x, 6.75, z, .11, .16, 2.8, W, e.a, FLOOD); }
      for (let f = 0; f < 3; f++) { const y = 11.1 + f * 3.8; q(-1.45, 1.45, y - .12, y + 1.62, .05, W2, FLOOD); q(-.7, .7, y, y + 1.5, .09, DK, { k: GLASS, s: (c * .13 + f * .31) % 1, H: 30 }); }
    } yield;
  }
  // a long curved metal roof over the walk along the top
  for (const [L, w] of [[[[196, 466], [232, 448], [284, 423], [322, 421]], 5.4], [[[368, 425], [402, 429], [440, 438], [488, 455]], 4.6], [[[180, 552], [177, 520], [176, 488]], 5]]) for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, Q = (p, j) => { const t = j / 6 * 2 - 1; return [p[0] + nx * w * t, H + 1.4 + 1.7 * (1 - t * t), p[1] + nz * w * t]; }; for (let j = 0; j < 6; j++) { k.face([Q(a, j), Q(b, j), Q(b, j + 1), Q(a, j + 1)], MT, FLOOD).face([Q(a, j + 1), Q(b, j + 1), Q(b, j), Q(a, j)], mul(MT, .7)); } for (let g = 0; g <= l; g += 5) for (const j of [0, 6]) { const p = Q([a[0] + (b[0] - a[0]) * g / l, a[1] + (b[1] - a[1]) * g / l], j); k.box(p[0], H - .4, p[2], .1, .1, 1.8, MT); } } yield;
  machines(k, R, H - .5, 16, 11); for (const [x, z] of [[214, 452], [217, 451], [352, 421]]) { k.box(x, H - .4, z, .12, .12, 1.4, MT); k.ball(x, H + 1.6, z, 1.25, 1.25, .4, C('#b9bdb9'), 0, 12); }
  onSide(k, R, 187, 461, 1.7, q => { q.arch([-6, 2.4], [6, 2.4], 3.6, 0, 5.9, .5, 9.2, 3.2, RG, { k: 11.15, s: .15, H: 400 }, RD, 5); for (const e of [-1, 1]) q.box(e * 5.2, 0, 2.5, .5, .5, 8.8, RD); q.box(0, 9, .8, 6.6, 2.1, .7, W, 0, FLOOD); q.sign('nish', 0, 7.7, 2.6, 8); }, .5);
  folk(s, [[204, 446], [180, 459], [252, 427], [256, 424], [322, 408], [318, 409], [402, 416], [330, 410], [240, 432], [190, 452], [410, 418], [262, 421]].map(([x, z], i) => [x, z, i * 2.1])); pools(s, [[188, 454, 13], [251, 427, 12], [320, 409, 12], [405, 418, 11], [470, 440, 12]]);
}
// the market in front of it: tables under blue and red parasols, as on a holiday
function* market(k, s) {
  const R = B.nr1, r = rnd(5), CL = ['#2f63c4', '#2a56ae', '#3b78d0', '#d0454a', '#c93b50', '#e6e4de'].map(C), b = bounds(R), G = []; k.at(0, 0, 0); k.lit = .3; k.lid(R, .1, C('#9a8f80')); let n = 0;
  for (let x = b[0] - b[2] + 1.6; x < b[0] + b[2]; x += 3.7) for (let z = b[1] - b[3] + 1.6; z < b[1] + b[3]; z += 3.7) { const u = x + (r() - .5) * .8, v = z + (r() - .5) * .8; if (!inside(R, u, v)) continue; const c = CL[(r() * 6) | 0], y = 2.5 + r() * .5, w = 1.75 + r() * .3, a = r() * .5; k.at(u, 0, v, a); for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2, P = q => [Math.cos(t + q) * w * 1.35, y, Math.sin(t + q) * w * 1.35], p = P(-Math.PI / 4), e = P(Math.PI / 4), m = [0, y + .75, 0]; k.face([e, p, m], c).face([p, e, m], mul(c, .55)); k.face([p, e, [e[0], y - .25, e[2]], [p[0], y - .25, p[2]]], mul(c, .9)).face([e, p, [p[0], y - .25, p[2]], [e[0], y - .25, e[2]]], mul(c, .7)); } k.box(0, 0, 0, .04, .04, y + .7, C('#8a8a88')); k.box(0, .1, 0, 1.35, .75, .75, WOOD); const g = [C('#d8842a'), C('#7aa03a'), C('#b8332a'), C('#e8d9a8'), C('#4a6fa8'), C('#d88aa0')]; for (let i = -1; i < 2; i++) k.ball(i * .85, .95, 0, .4, .2, .6, g[(r() * 6) | 0], 0, 6); if (r() < .4) G.push([u + 1.6, v + 1.2, r() * 6]); k.at(0, 0, 0); if (++n % 12 === 0) yield; }
  folk(s, G);
}

// ---------------------------------------------------------------- Downtown Erbil: curved halls along a street under one long arc of glass
const ARC = [[257, 712.5], [313, 700], [351, 693], [390, 690.5], [428, 690.5], [469, 693.5], [515, 702], [549, 711], [576, 718], [616, 731]];
function* downtown(k, s) {
  k.at(0, 0, 0); k.lit = .34; const T1 = C('#e9e1d0'), T2 = C('#d8c6a2'), G = C('#86a9b8'), hall = function* (R, H, c, o = {}) {
    k.ring(R, 0, H, c, { k: o.k ?? PANELS, s: o.s ?? .4, H, bay: o.bay ?? 12 }).lid(R, H - .8, C('#cfcabf')); k.slabs(R, H - .4, H - .4, 1, 1.1, .4, WHITE, FLOOD); k.slabs(R, 5.1, 5.1, 1, 1.4, .3, WHITE, FLOOD); if (o.fins !== 0) k.ribs(R, 6, 5.4, H + .9, .13, .9, o.fc || WHITE, FLOOD); yield;
{ // roof gardens, pyramids of glass and sitting corners in a loose grid
      const I = grow(R, -(o.in || 6)), xs = I.map(p => p[0]), zs = I.map(p => p[1]), g = o.g || 13.5, a = o.a || 0, ca = Math.cos(a), sa = Math.sin(a), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, N = 16, y = H - .8, r = rnd((o.seed || 3) * 7);
      for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const u = cx + (i * ca - j * sa) * g, v = cz + (i * sa + j * ca) * g; if (![[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(q => inside(I, u + q[0], v + q[1]))) continue; const m = ((i + 2 * j) % 5 + 5) % 5; sub(k, u, y, v, a, q => { if (m === 0 || m === 3) { q.box(0, 0, 0, 3.7, 3.7, .7, WHITE); q.frus(0, .7, 0, [[3.4, 0], [.1, 2.7]], G, { k: GLASS, s: .3, H: 400 }); } else if (m === 1) { q.box(0, 0, 0, 5.4, 5.4, .5, C('#d9cfb8')); q.lid(rect(-5, 5, -5, 5), .56, C('#7c9c55')); for (let n = 0; n < 4; n++) tree(q, (n % 2 ? 1 : -1) * (2 + r()), (n > 1 ? 1 : -1) * (2 + r()), 3 + r() * 1.4, undefined, .5); } else if (m === 2) { q.lid(rect(-5.6, 5.6, -5.6, 5.6), .06, C('#c08a5c')); shades(q, [[-2.4, -2, .4], [2.6, 1.8, 1.9], [-2, 3, 2.6]], i * 7 + j + 40); } }); }
    } yield;
    machines(k, R, H - .8, o.n || 10, o.seed || 3); yield;
  };
  yield* hall(B.d1, 17, T1, { n: 14, seed: 4, a: .12 }); yield* hall(B.d2, 13.6, T2, { s: .7, n: 8, seed: 9, a: -.1 }); yield* hall(B.d6, 18.5, T1, { s: .2, n: 9, seed: 21, a: -.25 }); yield* hall(B.d4, 13.6, T1, { s: .55, n: 8, seed: 2 }); yield* hall(B.d8, 10.5, T2, { s: .3, n: 5, seed: 6 }); yield* hall(B.d9, 15.5, T1, { s: .62, n: 5, seed: 14, a: .35 }); yield* hall(B.d7, 27, G, { k: GLASS, s: .4, n: 5, seed: 8, fc: C('#c9d3d6'), a: .24 });
  const S = yield* vault(k, ARC, 12.4, 11.2, 8.6, { step: 4.2, gap: 8.4, t: .32, c: C('#9cc3d2'), m: 11 }); yield; const halls = [B.d1, B.d2, B.d4, B.d6, B.d7, B.d8, B.d9];
  for (let i = 0; i < S.length; i += 3) for (const e of [-1, 1]) { const u = S[i][0] + S[i][2] * 12.3 * e, v = S[i][1] + S[i][3] * 12.3 * e; if (halls.some(R => inside(R, u, v))) continue; k.turn(u, 0, v, [[.55, 0], [.42, .6], [.38, 11.2]], WHITE, 9, FLOOD); for (const d of [-1, 1]) k.bar([u, 7.2, v], [u + S[i][3] * d * 3.4, 11.1, v - S[i][2] * d * 3.4], .16, WHITE); } yield;
  for (const [i, e] of [[0, -1], [S.length - 1, 1]]) { const q = S[i], tx = q[3] * e, tz = -q[2] * e; sub(k, q[0], 0, q[1], Math.atan2(-tx, tz), f => { f.box(0, 9.6, .7, 8.4, .3, 3.2, C('#23343f')); f.sign('down', 0, 11.2, 1.05, 12); for (const u of [-10.6, 10.6]) { f.box(u, 0, .4, 1.1, 1.1, 13.4, WHITE, 0, FLOOD); f.box(u, 13.4, .4, 1.4, 1.4, .5, C('#23343f')); } }); }
  folk(s, Array.from({ length: 16 }, (_, i) => [[252, 716], [250, 709], [622, 728], [623, 736]][i % 4].map((v, j) => v + ((i * 7 + j * 5) % 9) - 4).concat(i))); pools(s, [[250, 714, 14], [624, 733, 14], [400, 720, 13], [330, 612, 14], [560, 640, 12]]);
}

// ---------------------------------------------------------------- up on the Citadel: the bath with its domes, the house of carpets, the north gate
function* hammam(k, s) {
  const X = 29.7, Z = -21.3, y = ground(X, Z), R = local(B.ham, X, Z, 0), S = C('#c9a06c'), L = C('#dcbf8e'); k.at(X, y - .2, Z, 0); k.lit = .4; k.ring(R, 0, 4.6, S, { k: 7, s: .3, H: 4.6 }).lid(R, 4.3, C('#c4a273')); k.slabs(R, 4.2, 4.2, 1, .22, .4, L, FLOOD);
  const dm = (u, v, r, h, n) => { k.turn(u, 4.2, v, [[r * 1.12, 0], [r * 1.12, h], [r * 1.02, h + .12]], L, n > 10 ? 16 : 10, FLOOD); k.dome(u, 4.3 + h, v, r, r * .82, S, FLOOD, 22, .15); for (let j = 0; j < 3; j++) { const e = .35 + j * .42, m = j < 2 ? n - j * 4 : 5; for (let i = 0; i < m; i++) { const a = (i + j * .5) / m * TAU, q = Math.cos(e) * r * 1.01; k.ball(u + Math.cos(a) * q, 4.3 + h + Math.sin(e) * r * .83, v + Math.sin(a) * q, .2, .15, .2, C('#9fd6df'), 0, 6); k.ball(u + Math.cos(a) * q, 4.35 + h + Math.sin(e) * r * .83, v + Math.sin(a) * q, .11, .11, .11, [1, .8, .5], GLOW, 5); } } k.turn(u, 4.3 + h + r * .82, v, [[r * .2, -.1], [r * .2, .35], [.02, .7]], L, 8); };
  dm(-.5, -1.8, 3.7, 1.2, 14); for (const [u, v, r] of [[-7, -7, 1.7], [6.8, -7.2, 1.7], [-7, -1, 1.5], [6.4, -1, 1.5], [-.3, -7.8, 1.5], [-.4, 5.2, 1.9]]) dm(u, v, r, .5, 9); yield;
  onSide(k, R, 5, 6, .35, q => iwan(q, 4.2, 6, 1.2, { c: L, w: WHITE, b: C('#2b8d96'), k: BRICK, sp: 1.9, in: C('#5b3a1e'), ink: FLOOD }), .5); k.box(9, 4.2, -9, .5, .5, 3.4, S, 0, { k: BRICK, s: .2, H: 400 }); k.box(9, 7.6, -9, .7, .7, .3, L); pools(s, [[X + 6, Z + 8, 8]]);
}
function* textile(k, s) {
  const X = 83.5, Z = 114.4, y = ground(X, Z), R = local(B.tex, X, Z, .609), S = C('#cda673'), L = C('#e2c795'); k.at(X, y - .3, Z, .609); k.lit = .4; k.ring(R, 0, 8.2, S, { k: 7, s: .5, H: 8.2 }).lid(R, 7.6, C('#c7a676')); k.slabs(R, 7.8, 7.8, 1, .3, .45, L, FLOOD); k.slabs(R, 4, 4, 1, .15, .25, L, FLOOD); teeth(k, R, 8.25, 1.4, [[.34, .4], [.18, .3]], .15, L, FLOOD); yield;
  // a wooden gallery hung with weaving
  onSide(k, R, 1, 4.5, 0, (q, e) => { const h = e.l / 2 - .6; q.box(0, 3.9, 1, h, 1, .22, WOOD, 0, FLOOD, 1); q.box(0, 7.1, 1.05, h + .3, 1.3, .22, WOOD, 0, FLOOD, 1); const n = 8; for (let i = 0; i <= n; i++) { const u = -h + .1 + (2 * h - .2) * i / n; q.turn(u, 4.1, 1.85, [[.13, 0], [.09, .3], [.09, 2.6], [.2, 3]], mul(WOOD, 1.2), 7); q.turn(u, 0, 1.85, [[.14, 0], [.12, 3.9]], WOOD, 6); if (i < n) { const m = u + (2 * h - .2) / n / 2; kilim(q, 1.75, i % 2 ? 2.9 : 2.4, i + 3, hung(m, i % 2 ? 2.05 : 2.5, 2.02)); q.box(m, 4.95, 1.9, h / n, .05, .07, WOOD); q.box(m, 5.1, .06, .42, .04, 1.5, [1, .74, .38], 0, GLOW); } } q.box(0, 0, .1, 1.1, .1, 2.6, C('#4a2f18')); q.sign('textile', 0, 9.2, .2, 7); q.box(0, 8.2, 0, 3.8, .12, 1.95, C('#6d2a1f')); }, .5); yield;
  onSide(k, R, -15, 0, .1, q => { kilim(q, 3.6, 5.6, 21, hung(0, 1.5, 0)); }, .5); onSide(k, R, 13, -4, .1, q => kilim(q, 3.2, 5.4, 34, hung(0, 1.6, 0)), .5); for (const [u, v, w, h, i] of [[-8.6, 5, 3, 5, 41], [-4.6, 4, 2.6, 5.4, 52], [-.8, 2, 3.2, 5, 63], [-10.4, -3, 4, 5.6, 74], [3.4, 0, 2.6, 4.6, 85], [8, -3.4, 3, 4.6, 96]]) kilim(k, w, h, i, laid(u, 7.66, v)); cupola(k, -4.2, 7.6, -6.6, 1.8, C('#2b8d96'), L, { drum: .8 }); k.box(6, 7.6, -7.4, 1, 1, 2.6, S, 0, { k: BRICK, s: .3, H: 400 }); k.box(6, 10.2, -7.4, 1.25, 1.25, .25, L); pools(s, [[...put(k, 2, 12), 10]]);
}
function* ahmadiya(k, s) {
  const X = -11, Z = -170, y = ground(X, Z), S = C('#c9a06c'), L = C('#e6cf9f'), BL = C('#2b6f96'); k.at(X, y - .4, Z, 2.78); k.lit = .46; const o = { c: S, w: L, b: S, open: 3.3, sp: 4.6, tip: 1.2, through: 1, deep: 2.1, s: .3 };
  sub(k, 0, 0, 2.1, 0, q => iwan(q, 11.4, 11.4, 2.1, o)); sub(k, 0, 0, -2.1, Math.PI, q => iwan(q, 11.4, 11.4, 2.1, o)); for (const e of [-1, 1]) { k.turn(e * 6.9, -1, 0, [[2.5, 0], [2.15, 9.6], [2.5, 10], [2.5, 11]], S, 14, { k: BRICK, s: .5, H: 400 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; k.box(e * 6.9 + Math.cos(a) * 2.25, 10, Math.sin(a) * 2.25, .4, .22, .75, L, a + Math.PI / 2, FLOOD); } k.lid(oval(e * 6.9, 0, 2.4, 2.4, 14), 10, C('#c4a273')); for (const v of [-2.35, 2.35]) k.ball(e * 4.3, 4.4, v, .26, .4, .26, [1, .78, .42], GLOW, 7); for (const v of [-1, 1]) for (let i = 0; i < 4; i++) k.fill([e * 4.55 - .7, v * 2.16], [e * 4.55 + .7, v * 2.16], .01, 0, 0, .01, 0, BL); } yield;
  pools(s, [[X, Z, 9]]);
}

// ---------------------------------------------------------------- rows of small shops across from Nishtiman, under pointed arches of brick
function* row(k, s, R, seed) {
  const H = 6, B0 = C('#c9a06c'), D = C('#a87f50'), r = rnd(seed), n = R.length, CL = ['#b8332a', '#2f7d4a', '#1f6fa8', '#c98a1c', '#7a3a6c'].map(C), G = []; k.lit = .4; k.at(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const p = R[i], q = R[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = l < 3.6 ? 0 : Math.max(1, Math.round(l / 4.4)), w = l / (m || 1), a = Math.atan2(q[1] - p[1], q[0] - p[0]); if (!m) { k.face([[p[0], H, p[1]], [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], H, q[1]]], B0, { k: BRICK, s: .3, H: 30 }); continue; }
    for (let j = 0; j < m; j++) { const at = f => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], A = at(j / m), E = at((j + 1) / m), M = at((j + .5) / m), o = Math.min(w / 2 - .5, 1.65);
      k.arch(A, E, o, 0, 2.6, 1.75, H, 1.1, B0, { k: BRICK, s: .3, H: 30, u: j * w }, mul(D, .82)); k.fill(A, E, o, 0, 2.6, 1.75, 1.1, mul(D, .8), { k: SHOPS, s: (seed * .17 + j * .23) % 1, H: 5.4 }); k.at(M[0], 0, M[1], a); if (r() < .62) { awning(k, 0, -.1, o * .98, 3.2, 1.9, CL[(r() * 5) | 0], 4); if (r() < .7) { const c = [C('#d8842a'), C('#7aa03a'), C('#b8332a'), C('#e8d9a8')]; for (let u = -1; u < 2; u++) { k.box(u * .85, 0, .75, .38, .5, .55, WOOD); k.ball(u * .85, .58, .75, .36, .2, .46, c[(r() * 4) | 0], 0, 6); } } } if (r() < .3) G.push([...put(k, (r() - .5) * 2, 2.2), a + Math.PI * r()]); k.at(0, 0, 0); }
    for (let f = .55; f < l - .3; f += 1.5) k.box(p[0] + (q[0] - p[0]) * f / l, H + .2, p[1] + (q[1] - p[1]) * f / l, .42, .2, .62, mul(B0, 1.06), a, FLOOD); yield;
  }
  k.slabs(R, H - .15, H - .15, 1, .22, .4, mul(B0, 1.12), FLOOD).lid(R, H - .5, C('#b9ab90')); machines(k, grow(R, -2), H - .5, 9, seed); if (G.length) folk(s, G);
}

export default site => {
  site(-330, -106, 44, governorate, 'Erbil Governorate', 27); site(310, 470, 175, nishtiman, 'Nishtiman Bazaar', 28); site(440, 690, 250, downtown, 'Downtown Erbil', 23); site(29.7, -21.3, 16, hammam, 'Citadel Hammam', 12); site(83.5, 114.4, 22, textile, 'Kurdish Textile Museum', 14); site(-11, -170, 14, ahmadiya, 'Ahmadiya Gate', 16);
  site(226, 405, 88, market); clear(grow(B.nr1, 2.2)); [['nr2', 341, 373, 26], ['nr3', 340, 388, 34]].forEach(([n, x, z, r], i) => { site(x, z, r, function* (k, s) { yield* row(k, s, B[n], i + 3); }); clear(grow(B[n], 2.2)); });
  clear(grow(B.gov, 13)); clear(grow(B.nsh, 5)); for (const d of [B.d1, B.d2, B.d3, B.d4, B.d6, B.d7, B.d8, B.d9]) clear(grow(d, 3)); clear(oval(-11, -170, 10, 7, 12)); for (const e of [-1, 1]) solid(oval(-11 + Math.cos(2.78) * 6.2 * e, -170 + Math.sin(2.78) * 6.2 * e, 2.3, 2.3, 8), 11);
};
