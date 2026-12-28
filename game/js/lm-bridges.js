// Footbridges over the streets. Where they stand, how long they are, which have a roof and where the stairs go down is true (tools/bridges.py); the steelwork is guessed.
import * as T from '../lib/three.module.min.js';
import { clear, solid } from './world.js';
import { SPANS } from './spans.js';
import { C, mul, mix, STONE, GLOW, FLOOD, rnd } from './kit.js';
import { pools } from './lm-fun.js';
import { folk } from './lm-forms.js';

const W = 1.35, SW = 1.05, TONE = ['#2f6f9f', '#3f7f5a', '#c9ced2', '#b5452f', '#5a6b78', '#d09a35'].map(C), FLOOR = C('#b9b2a4'), CONC = C('#bfb7a6'), POLY = C('#a9cfe0'), YEL = C('#e2b21c'), DARK = C('#24262a');
const pairs = a => { const P = []; for (let i = 0; i < a.length; i += 2) P.push([a[i], a[i + 1]]); return P; };
// a path you can ask for the place and the direction at any distance
function path(P) { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { L: S.at(-1), at(s) { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const a = P[i - 1], b = P[i], l = S[i] - S[i - 1] || 1, f = (s - S[i - 1]) / l, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, ...d]; } }; }
const strip = (p, w) => { const n = Math.max(1, Math.ceil(p.L / 6)), A = [], B = []; for (let i = 0; i <= n; i++) { const [x, z, dx, dz] = p.at(p.L * i / n); A.push([x - dz * w, z + dx * w]); B.unshift([x + dz * w, z - dx * w]); } return [...A, ...B]; };

function* bridge(k, s, [H, roof, , posts], D, ST, seed) {
  const r = rnd(seed * 31 + 7), c = TONE[roof ? 0 : seed % 6], O = [s.x, s.z], p = path(D), end = e => p.at(e ? p.L : 0), G = []; k.lit = .35;
  const open = (e, side) => ST.some(q => { if (q.e !== e) return false; const [, , dx, dz] = end(e), [, , ux, uz] = q.p.at(1.5), out = (ux * dx + uz * dz) * (e ? 1 : -1), over = ux * -dz + uz * dx; return side ? Math.abs(over) > .7 && Math.sign(over) === side : out > .7; });
  // the deck, stretch by stretch, u along it
  let run = 0; for (let i = 1; i < D.length; i++) {
    const a = D[i - 1], b = D[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u0 = i === 1 ? -W : 0, u1 = L + (i === D.length - 1 ? W : 0), m = (u0 + u1) / 2, h = (u1 - u0) / 2; k.at(a[0], 0, a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
    k.box(m, H - .34, 0, h, W, .34, FLOOR, 0, FLOOD, 1); for (const e of [-1, 1]) k.box(m, H - .5, e * (W + .05), h, .06, .58, c, 0, FLOOD);
    for (const e of [-1, 1]) {
      const v0 = i === 1 && open(0, e) ? W : u0, v1 = i === D.length - 1 && open(1, e) ? L - W : u1, n = Math.max(1, Math.round((v1 - v0) / 2.1)), g = (v1 - v0) / n; k.box((v0 + v1) / 2, H + 1.12, e * W, (v1 - v0) / 2, .07, .11, c, 0, FLOOD); k.box((v0 + v1) / 2, H + .55, e * W, (v1 - v0) / 2, .03, .05, c, 0, FLOOD);
      for (let j = 0; j <= n; j++) { k.box(v0 + g * j, H, e * W, .05, .05, 1.14, c, 0, FLOOD); if (j < n) k.bar([v0 + g * (j + (j % 2)), H + .04, e * W], [v0 + g * (j + 1 - (j % 2)), H + 1.12, e * W], .035, c, FLOOD); if (j % 3 === 1) k.box(v0 + g * j, H + .98, e * (W - .09), .16, .04, .09, [1, .86, .56], 0, GLOW); }
    }
    for (const [e, u] of [[0, u0], [1, u1]]) if ((e ? i === D.length - 1 : i === 1) && !open(e, 0)) { k.box(u, H + 1.12, 0, .07, W, .11, c, 0, FLOOD); k.box(u, H + .55, 0, .03, W, .05, c, 0, FLOOD); }
    yield;
    if (roof) { // ribs of steel under a round skin
      const n = Math.max(2, Math.round((u1 - u0) / 3)), g = (u1 - u0) / n, Q = Array.from({ length: 8 }, (_, j) => { const a = Math.PI * (1 - j / 7); return [H + 2.15 + Math.sin(a) * .85, Math.cos(a) * (W + .12)]; });
      for (let j = 0; j <= n; j++) { const u = u0 + g * j; for (const e of [-1, 1]) k.box(u, H + 1.2, e * W, .06, .06, 1, c, 0, FLOOD); k.tube(Q.map(q => [u, q[0], q[1]]), .06, c, 4, { f: FLOOD }); }
      for (let j = 0; j < n; j++) for (let q = 1; q < 8; q++) { const a = Q[q - 1], b = Q[q], x = u0 + g * j, y = x + g, t = mul(POLY, .86 + (j % 2) * .14); k.face([[x, a[0], a[1]], [y, a[0], a[1]], [y, b[0], b[1]], [x, b[0], b[1]]], t, FLOOD); k.face([[x, b[0], b[1]], [y, b[0], b[1]], [y, a[0], a[1]], [x, a[0], a[1]]], mul(t, .7), FLOOD); }
      for (let u = u0 + 3; u < u1 - 2; u += 6) k.box(u, H + 2.85, 0, .7, .08, .05, [1, .9, .68], 0, GLOW); yield;
    }
    run += L;
  }
  // posts: at both ends, and on the strip between the lanes
  for (const q of posts) { const [x, z, dx, dz] = p.at(q); k.at(x, 0, z, Math.atan2(dz, dx)); k.box(0, H - .72, 0, .3, W * .92, .4, CONC, 0, { k: STONE, s: .3, H: 400 }); k.turn(0, 0, 0, [[.42, 0], [.36, .8], [.34, H - .7]], CONC, 9); k.box(0, 0, 0, .56, .56, .5, YEL); k.box(0, .18, 0, .575, .575, .14, DARK); }
  yield;
  // the stairs: a flat start on the landing, two flights with a rest between them
  for (const { p: q } of ST) {
    const n = 2 * Math.round(H / .36), s0 = W, rest = q.L > H * 2 ? 1.2 : 0, t = (q.L - s0 - rest) / n, y = H / n, at = (u, v) => { const [x, z, dx, dz] = q.at(u); return [x - dz * v - O[0], z + dx * v - O[1]]; }, pos = i => s0 + i * t + (i > n / 2 ? rest : 0); k.at(O[0], 0, O[1], 0);
    const quad = (u0, y0, u1, y1, a, b, col, f) => { const A = at(u0, a), B = at(u0, b), D = at(u1, b), E = at(u1, a); k.face([[A[0], y0, A[1]], [B[0], y0, B[1]], [D[0], y1, D[1]], [E[0], y1, E[1]]], col, f); };
    for (let i = 0; i < n; i++) { const a = pos(i) + (i === n / 2 ? rest : 0), b = pos(i + 1), h = H - y * (i + 1); if (i === n / 2 && rest) quad(a - rest, h + y, a, h + y, SW, -SW, FLOOR, FLOOD); quad(a, h, b, h, SW, -SW, i % 2 ? FLOOR : mul(FLOOR, .88), FLOOD); quad(b, h, b + .001, h - y, SW, -SW, mul(FLOOR, .66), FLOOD); }
    const line = [[s0, H], [pos(n / 2), H / 2], ...(rest ? [[pos(n / 2) + rest, H / 2]] : []), [q.L, 0]]; for (let i = 1; i < line.length; i++) { const [u0, y0] = line[i - 1], [u1, y1] = line[i], m = Math.max(1, Math.ceil((u1 - u0) / 3));
      for (let j = 0; j < m; j++) { const a = u0 + (u1 - u0) * j / m, b = u0 + (u1 - u0) * (j + 1) / m, ya = y0 + (y1 - y0) * j / m, yb = y0 + (y1 - y0) * (j + 1) / m; quad(b, Math.max(0, yb - .42), a, Math.max(0, ya - .42), SW, -SW, mul(CONC, .6)); for (const e of [-1, 1]) { const A = at(a, e * (SW + .04)), B = at(b, e * (SW + .04)), F = [[A[0], Math.max(0, ya - .42), A[1]], [B[0], Math.max(0, yb - .42), B[1]], [B[0], yb + .1, B[1]], [A[0], ya + .1, A[1]]]; k.face(e > 0 ? F : F.slice().reverse(), c, FLOOD); k.face((e > 0 ? F.slice().reverse() : F), mul(c, .7), FLOOD);
        k.bar([A[0], ya + 1, A[1]], [B[0], yb + 1, B[1]], .055, c, FLOOD); k.bar([A[0], ya + .55, A[1]], [B[0], yb + .55, B[1]], .03, c, FLOOD); k.bar([A[0], ya, A[1]], [A[0], ya + 1, A[1]], .045, c, FLOOD); } } }
    const mid = pos(n / 2) + rest / 2; for (const e of [-1, 1]) { const A = at(mid, e * SW * .8); k.turn(A[0], 0, A[1], [[.16, 0], [.13, H / 2 - .3]], CONC, 7); } const foot = q.at(q.L + .8); G.push([foot[0], foot[1], 6]); yield;
  }
  pools(s, G);
  // people on their way over
  const n = 3 + (seed % 3), men = Array.from({ length: n }, () => ({ v: (.95 + r() * .5) * (r() < .5 ? -1 : 1), s: r() * p.L, o: (r() - .5) * 1.3, w: r() * 6 })), m = folk(s, men.map(() => [0, 0])), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), one = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);
  s.tick = (t, dt) => { men.forEach((q, i) => { q.s += q.v * dt; if (q.s < 0 || q.s > p.L) { q.v = -q.v; q.s = Math.max(0, Math.min(p.L, q.s)); } const [x, z, dx, dz] = p.at(q.s), d = Math.sign(q.v); M.compose(V.set(x - dz * q.o, H + Math.abs(Math.sin(t * 5 + q.w)) * .035, z + dx * q.o), Q.setFromAxisAngle(UP, Math.atan2(dx * d, dz * d)), one); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; }; s.tick(0, 0); m.computeBoundingSphere(); m.frustumCulled = false;
}

export default site => SPANS.forEach((B, i) => {
  const D = pairs(B[2]), p = path(D), ST = B[4].map(([e, ...a]) => ({ e, p: path(pairs(a)) })), [x, z] = p.at(p.L / 2); clear(strip(p, 2.6), 0);
  for (const { p: q } of ST) { const R = strip(q, 1.7); clear(R, 0); const n = Math.ceil(q.L / 4), a = q.at(W + 2), b = q.at(q.L); solid([[a[0] - a[3] * 1.1, a[1] + a[2] * 1.1], [a[0] + a[3] * 1.1, a[1] - a[2] * 1.1], [b[0] + b[3] * 1.1, b[1] - b[2] * 1.1], [b[0] - b[3] * 1.1, b[1] + b[2] * 1.1]], 4); }
  for (const q of B[3]) { const [u, v] = p.at(q); solid([[u - .5, v - .5], [u + .5, v - .5], [u + .5, v + .5], [u - .5, v + .5]], 5); }
  site(x, z, p.L / 2 + 22, (k, s) => bridge(k, s, B, D, ST, i));
});
