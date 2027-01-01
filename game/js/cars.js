// Car shapes, the player's driving model, tyre marks and dust, and the city's traffic.
import * as T from '../lib/three.module.min.js';
import { city, surface, nearest, near, at, degree, ground, SPEED } from './city.js';
import { world, propGeo, pbox, lin, cyl, poolGeo, shadeGeo, buildingsNear, parkedNear, CARCOL } from './world.js';
import { propMat, poolMat, shadeMat, U } from './mats.js';
import { wild, roomFor, inWild } from './wild.js';
import { weather } from './weather.js';
import { flag } from './marks.js';

// ---------------------------------------------------------------- shapes (nose points to +z)
const DARK = [.02, .022, .026], RUB = [.016, .016, .018], CHR = [.55, .56, .58], W = [1, 1, 1];
function skin(G, R, c, P, cap = true) { // rows of points along z, smooth in both directions
  const n = R[0].length, v0 = G.n, nr = (i, j) => { const A = R[Math.max(0, i - 1)][j], B = R[Math.min(R.length - 1, i + 1)][j], C = R[i][Math.max(0, j - 1)], D = R[i][Math.min(n - 1, j + 1)]; const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - C[0], D[1] - C[1], D[2] - C[2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q) || 1; return q.map(e => e / l); };
  R.forEach((r, i) => r.forEach((p, j) => G.v({ p, n: nr(i, j), aC: c, aP: [P] })));
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = v0 + i * n + j; G.quad(a, a + n, a + n + 1, a + 1); }
  if (cap) for (const [r, s] of [[R[0], -1], [R[R.length - 1], 1]]) { const v = G.n;
    if (cap === 2) { // give the nose and boot some crown instead of a flat cut
      const [x, y, z] = r[0], h = r[n >> 1][1] - y;
      G.v({ p: [0, y + h * .39, z + s * .035], n: [0, 0, s], aC: c, aP: [P] });
      r.forEach(p => G.v({ p, n: [p[0] * .17, ((p[1] - y) / h - .4) * .33, s * .98], aC: c, aP: [P] }));
      for (let j = 0; j < n; j++) { const a = v + 1 + j, b = v + 1 + (j + 1) % n; s > 0 ? G.tri(v, b, a) : G.tri(v, a, b); }
      continue;
    } r.forEach(p => G.v({ p, n: [0, 0, s], aC: c, aP: [P] })); for (let j = 1; j < n - 1; j++) s > 0 ? G.tri(v, v + j + 1, v + j) : G.tri(v, v + j, v + j + 1); }
}
function loft(G, st, c, P) { skin(G, st.map(([z, w, a, b, k = .12]) => { const m = a + (b - a) * .55; return [[-w * .9, a], [-w, a + .1], [-w, m], [-w * .97, b - k * .6], [-w + k * 1.5, b], [0, b + k * .18], [w - k * 1.5, b], [w * .97, b - k * .6], [w, m], [w, a + .1], [w * .9, a]].map(p => [p[0], p[1], z]); }), c, P); }
const both = h => [...h.map(p => [-p[0], p[1], p[2]]), ...h.slice(0, -1).reverse()];
// the body: stations [z, half width, bottom, top] with a smooth line through them, wider at the wheels
function body(G, st, k, hi) {
  const N = hi ? 34 : 13, R = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), z0 = st[0][0], z1 = st[st.length - 1][0];
  for (let i = 0; i <= N; i++) {
    const u = i / N, e = .5 - .5 * Math.cos(Math.PI * u), z = z0 + (z1 - z0) * (e * .55 + u * .45); let s = 0; while (s < st.length - 2 && z > st[s + 1][0]) s++; const B = st[s], C = st[s + 1], A = st[s - 1] || B, D = st[s + 2] || C, t = (z - B[0]) / (C[0] - B[0]), q = m => cr(A[m], B[m], C[m], D[m], t);
    const w = q(1), a = q(2), b = q(3), H = b - a, f = k.wz.reduce((m, c) => Math.max(m, 1 - ((z - c) / (k.r * 1.7)) ** 2), 0) * .028, cw = .035 * Math.min(1, w);
    const hood = k.g && !k.flat ? Math.min(1, Math.max(0, (z - k.g[1]) / .26), (z1 - z) * 7) : 0;
    const lip = k.bar && z < z0 + .33 ? .025 * Math.exp(-(((z - z0 - .125) * 14) ** 2)) : 0;
    const h = hi ? [[.88, a], [.97, a + .04], [.995, a + .19 * H, 1], [.988, a + .29 * H, 1], [1, Math.min(a + .55 * H, b - .201), 1], [1.005, b - .19, .86], [.982, b - .115, .3], [.956, b - .055], [.90, b - .018], [.80, b + .002], [.69, b + .009 + .004 * hood], [.61, b + .015 + .013 * hood], [.47, b + .025 + .012 * hood], [0, b + cw]] : [[.88, a], [.985, a + .05], [1.003, a + .46 * H, 1], [.99, b - .15, .4], [.93, b - .035], [.70, b + .012 + .015 * hood], [0, b + cw]];
    R.push(both(h.map(([x, y, g = 0]) => [x * w + g * f, y + lip * Math.max(0, 1 - x ** 6), z])));
  }
  skin(G, R, W, 1, hi ? 2 : true); const n = hi ? 16 : 7, K = [.006, .006, .007]; for (const z of k.wz) for (const s of [-1, 1]) { const v = G.n, X = s * (k.w * .70 + .01), R = k.r * 1.15; for (let i = 0; i <= n; i++) { const q = -.22 + i / n * 3.58, S = Math.sin(q), C = Math.cos(q), y = k.r + S * R, Z = z + C * R; G.v({ p: [X, y, Z], n: [s, 0, 0], aC: K, aP: [0] }); G.v({ p: [X, y, Z], n: [0, -S, -C], aC: K, aP: [0] }); G.v({ p: [s * k.w * (.951 + .058 * Math.max(0, S)), y, Z], n: [0, -S, -C], aC: K, aP: [0] }); } for (let i = 0; i < n; i++) { const a = v + i * 3; if (i) s > 0 ? G.tri(v, a + 3, a) : G.tri(v, a, a + 3); s > 0 ? G.quad(a + 1, a + 4, a + 5, a + 2) : G.quad(a + 1, a + 2, a + 5, a + 4); } } // dark behind the wheels
}
// the part with the windows: base from b0 to b1, roof from t0 to t1; mats.js draws glass and pillars on it
function cabin(G, [b0, b1, t0, t1, y0, y1, wb, wt], hi) {
  const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); }, Z = [], put = (a, b, n) => { for (let i = 0; i < n; i++) Z.push(a + (b - a) * i / n); }, m = hi ? 2 : 1;
  put(b0, t0 - .12, 2 * m); put(t0 - .12, t0 + .16, 2 * m); put(t0 + .16, t1 - .16, 2 * m); put(t1 - .16, t1 + .12, 2 * m); put(t1 + .12, b1, 2 * m); Z.push(b1);
  skin(G, Z.map(z => { const mid = (t0 + t1) / 2, e = (z - (b0 + b1) / 2) / ((b1 - b0) / 2), h = Math.max(0, smin(smin((z - b0) / (t0 - b0), (b1 - z) / (b1 - t1), .10), 1.02 - .05 * ((z - mid) / ((t1 - t0) / 2 + .3)) ** 2, .16)), B = wb * (1 - .05 * e * e), X = t => B + (wt - B) * h * t, Y = y0 + (y1 - y0) * h;
    return both([[X(0), y0 - .03, z], [X(.45) + .014 * h, y0 + (Y - y0) * .45, z], [X(.82) + .012 * h, y0 + (Y - y0) * .82, z], ...(hi ? [[X(.95) - .012, Y - .035 * h, z]] : []), [X(1) - .06, Y - .004, z], [X(1) * .55, Y + .018 * h, z], [0, Y + .026 * h, z]]); }), W, 5, false);
}
function wheels(G, w, zs, r, t = .13, hi) { for (const z of zs) for (const s of [-1, 1]) wheel(G, s * w, r, z, r, t, hi); }
function wheel(G, x, y, z, r, t, hi) { // a tyre with round shoulders and a rim that lies deeper; mats.js draws the spokes
  const N = hi ? 28 : 12, ring = (e, L, flip, cap) => { const v = G.n; for (const [xx, rr, nx] of L) for (let i = 0; i <= N; i++) { const q = i / N * 6.2832, s = Math.sin(q), c = Math.cos(q), k = Math.sqrt(1 - nx * nx); G.v({ p: [x + e * xx, y + s * rr, z + c * rr], n: [e * nx, s * k, c * k], aC: RUB, aP: [6] }); } for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < N; i++) { const a = v + j * (N + 1) + i, b = a + N + 1; flip ? G.quad(a, a + 1, b + 1, b) : G.quad(a, b, b + 1, a + 1); }
    if (cap != null) { const c = G.v({ p: [x + e * cap, y, z], n: [e, 0, 0], aC: RUB, aP: [6] }); for (let i = c - N - 1; i < c - 1; i++) flip ? G.tri(i, i + 1, c) : G.tri(i, c, i + 1); }
  };
  ring(1, [[-t * .84, r, 0], [t * .84, r, 0]], false);
  for (const e of x ? [Math.sign(x)] : [-1, 1]) { const L = hi ? [[t * .84, r, .3], [t, r * .93, .75], [t * 1.03, r * .80, .98], [t * .98, r * .70, .9], [t - .03, r * .66, .96], [t - .045, r * .40, .99], [t - .02, r * .14, .99]] : [[t * .84, r, .55], [t, r * .84, .94], [t - .024, r * .65, .99]]; ring(e, L, e < 0, t - .015); if (x) ring(-e, [[t * .84, r, .7]], e > 0, t * .6); }
}
// a round bar through points [x, y, z, half width, half height]
function pipe(G, L, c, P = 0, seg = 6) { const v = G.n, m = L.length; L.forEach((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(m - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; t.forEach((e, k) => t[k] = e / l); const u = Math.abs(t[0]) > .8 ? [0, 0, 1] : [1, 0, 0], d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2], s = u.map((e, k) => e - t[k] * d), sl = Math.hypot(...s); s.forEach((e, k) => s[k] = e / sl); const w = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], rx = p[3], ry = p[4] ?? rx, sp = i && i < m - 1 ? (a[3] - b[3]) / l : (i ? 1 : -1) * (rx < .4 * (i ? a[3] : b[3]) ? 2 : .2);
    for (let j = 0; j <= seg; j++) { const q = j / seg * 6.2832, C = Math.cos(q), S = Math.sin(q), n = [0, 1, 2].map(k => s[k] * C * ry + w[k] * S * rx), nl = Math.hypot(...n) || 1, N = n.map((e, k) => e / nl + t[k] * sp), Nl = Math.hypot(...N) || 1; G.v({ p: [0, 1, 2].map(k => p[k] + s[k] * C * rx + w[k] * S * ry), n: N.map(e => e / Nl), aC: c, aP: [P] }); } });
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) { const a = v + i * (seg + 1) + j, b = a + seg + 1; G.quad(a, a + 1, b + 1, b); } }
const ball = (G, x, y, z, r, h, c, P, seg = 10, rows = 6) => pipe(G, Array.from({ length: rows + 1 }, (_, i) => { const q = i / rows * Math.PI, k = Math.max(.001, Math.sin(q)) * r; return [x, y - Math.cos(q) * h, z, k, k]; }), c, P, seg);
const tips = (G, x, y, z) => { for (const s of [-1, 1]) { pipe(G, [[s * x, y, z + .16, .036, .030], [s * x, y, z - .03, .042, .034], [s * x, y, z - .035, .034, .027], [s * x, y, z + .02, .030, .024]], CHR, 0, 10); pipe(G, [[s * x, y, z, .031, .025], [s * x, y, z + .01, .001, .001]], [.01, .01, .01], 0, 8); } }, fin = (G, y, z) => pipe(G, [[0, y, z - .10, .020, .004], [0, y + .028, z - .05, .012, .032], [0, y + .012, z + .03, .014, .016], [0, y, z + .10, .003, .003]], W, 1, 8);
// Cross-sections facing along the road. Each ring gives depth, size and the z of its normal.
function oval(G, x, y, z, w, h, N, L, c, P, tilt = 0) {
  let from, m;
  for (const [d, r, nz] of L) {
    const v = G.n, n = r ? N : 1, k = Math.sqrt(1 - nz * nz);
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n, u = Math.cos(a), t = Math.sin(a);
      G.v({ p: [x + w * r * u, y + h * r * t, z + d - tilt * r * u * w], n: [k * u + tilt * nz, k * t, nz], aC: c, aP: [P] });
    }
    if (m) for (let i = 0; i < N; i++) { const j = (i + 1) % N; if (m === 1) G.tri(from, v + j, v + i); else if (n === 1) G.tri(from + i, from + j, v); else G.quad(from + i, from + j, v + j, v + i); }
    from = v; m = n;
  }
}
function mirrors(G, x, y, z, hi) {
  for (const s of [-1, 1]) {
    const X = s * x, n = hi ? 16 : 7, Y = y + .066;
    if (hi) pipe(G, [[X - s * .23, y - .014, z + .06, .054, .024], [X - s * .10, y + .01, z + .04, .037, .019], [X, y + .043, z, .026, .018]], DARK);
    else pbox(G, X - s * .11, y - .01, z + .03, .115, .042, .036, DARK);
    const lens = [-.061, .83, -.98];
    oval(G, X, Y, z, .112, .066, n, [[-.071, 0, -1], lens], DARK, 7, s * .17);
    oval(G, X, Y, z, .112, .066, n, [lens, [-.048, 1, -.51], [.016, .98, .26], ...(hi ? [[.078, .53, .81]] : []), [.094, 0, 1]], W, 1, s * .17);
  }
}
function rack(G, x, y, z, l, hi) {
  for (const s of [-1, 1]) {
    if (hi) pipe(G, [[s * x, y - .067, z - l, .034, .045], [s * x, y + .018, z - l + .17, .024, .023], [s * x, y + .022, z, .024, .023], [s * x, y + .014, z + l - .19, .024, .023], [s * x, y - .07, z + l, .036, .044]], [.19, .20, .21]);
    else pbox(G, s * x, y - .022, z, .025, .065, l, [.18, .19, .20]);
  }
  for (const e of [-.55, .55]) pbox(G, 0, y + .012, z + e * l, x, .025, .03, [.055, .060, .065]);
}
function spare(G, hi) {
  oval(G, 0, 1.11, -2.56, .35, .35, hi ? 28 : 12, [[.004, 0, -1], [.016, .64, -1], [-.02, .83, -.96], [.008, 1, -.32], [.17, 1, 0]], RUB, 10);
}
function trim(G, S, i) { // on the one close car, still in its body mesh
  const { 2: z, 5: y, 7: w } = S.g;
  for (const s of [-1, 1]) for (const d of S.d.slice(1)) {
    const x = S.w * .985, b = S.belt - .114;
    pipe(G, [[s * (x - .025), b, d + .068, .022, .014], [s * (x + .022), b, d + .092, .011, .013], [s * (x + .025), b, d + .20, .011, .013], [s * (x - .025), b, d + .23, .022, .014]], CHR);
  }
  if (i === 1 || i === 4) { // shade the top of the steep rear glass
    skin(G, [[z - .145, -.018, .86], [z - .077, .011, .96], [z + .16, -.006, .96]].map(([a, b, r]) => both([[w * r, y + b - .056, a], [w * r - .03, y + b, a], [0, y + b + .029, a]])), W, 1);
  }
}
function bed(G, hi) {
  pbox(G, 0, .66, -1.56, .84, .03, 1.0, [.042, .047, .053], 11);
  pbox(G, 0, .62, -2.61, .93, .45, .035, W, 1);
  pbox(G, 0, .66, -.56, .9, .42, .05, W, 1);
  pbox(G, 0, 1.07, -2.61, .85, .025, .038, DARK);
  pbox(G, 0, .44, -2.66, .908, .135, .076, [.042, .047, .054]);
  for (const s of [-1, 1]) {
    pbox(G, s * .895, .62, -1.58, .055, .45, 1.06, W, 1);
    pbox(G, s * .895, 1.07, -1.58, .06, .025, 1.06, DARK);
    pbox(G, s * .605, .449, -2.67, .305, .096, .069, [.27, .28, .30]);
    const K = [.054, .062, .065];
    if (hi) {
      skin(G, [[-.48, 0], [-.34, .119], [0, .177], [.34, .119], [.48, 0]].map(([u, y]) => [[-.13, 0], [-.125, y * .73], [-.097, y], [.097, y], [.125, y * .73], [.13, 0]].map(([x, h]) => [s * .725 + x, .687 + h, -1.6 + u])), K, 11, false);
      pbox(G, s * .832, .692, -1.59, .012, .329, .97, K, 11);
      pbox(G, s * .154, .54, -2.734, .157, .012, .042, DARK);
    } else pbox(G, s * .72, .69, -1.6, .12, .16, .42, K, 11);
  }
  if (hi) { pbox(G, 0, .69, -2.563, .822, .325, .015, DARK, 11); pbox(G, 0, .69, -.625, .822, .325, .02, DARK, 11); }
}
// d: door gaps from the front, belt: where the windows begin, g: windows and roof, F and B: lamps [from the middle, to, half height, how far round the corner], gr: grille [half width, y, half height]
export const SHAPES = [
  { name: 'Sedan', L: 4.6, w: .92, wz: [-1.38, 1.42], r: .33, wb: 2.8, d: [.74, -.20, -1.02], belt: .955, sill: .27, zf: 2.33, zr: -2.33, yf: .645, yr: .79, bar: 1, g: [-1.80, 1.02, -.98, .10, .93, 1.43, .79, .60], F: [.42, .90, .056, .50], B: [.42, .90, .070, .34], gr: [.34, .605, .070], pl: [.40, .60], sun: 1, f(G, wh, hi) { body(G, [[-2.33, .74, .40, .88], [-2.25, .84, .33, .975], [-2.0, .895, .28, 1.0], [-1.2, .92, .24, .98], [0, .92, .23, .955], [1.0, .915, .23, .935], [1.75, .90, .25, .875], [2.12, .865, .27, .815], [2.27, .79, .30, .765], [2.33, .68, .35, .70]], this, hi); cabin(G, this.g, hi); mirrors(G, 1.0, .93, .66, hi); if (hi) { tips(G, .56, .385, -2.30); fin(G, 1.45, -.86); } if (wh) wheels(G, .81, this.wz, this.r, .115); } },
  { name: 'SUV', L: 4.9, w: 1.0, wz: [-1.45, 1.48], r: .42, wb: 2.93, rim: 3, d: [.80, -.20, -1.12], belt: 1.17, sill: .42, zf: 2.42, zr: -2.41, yf: .86, yr: .98, g: [-2.34, 1.04, -2.12, .34, 1.14, 1.83, .88, .75], F: [.46, .94, .075, .34], B: [.70, .97, .17, .22], gr: [.42, .84, .085], pl: [.61, .655], sun: 1, clad: .13, qp: 1, f(G, wh, hi) { body(G, [[-2.41, .84, .50, 1.06], [-2.35, .93, .45, 1.15], [-2.0, .985, .40, 1.18], [-1, 1.0, .38, 1.18], [.9, 1.0, .38, 1.16], [1.7, .985, .39, 1.12], [2.2, .945, .42, 1.05], [2.37, .87, .46, .98], [2.42, .78, .52, .92]], this, hi); cabin(G, this.g, hi); mirrors(G, 1.09, 1.16, .78, hi); rack(G, .64, 1.86, -.85, 1.05, hi); spare(G, hi); if (hi) { tips(G, .66, .50, -2.40); fin(G, 1.85, -1.75); } if (wh) wheels(G, .87, this.wz, this.r, .145); } },
  { name: 'Taxi', L: 4.6, bar: 2, rim: 1, w: .92, wz: [-1.38, 1.42], r: .33, wb: 2.8, f(G, wh, hi) { SHAPES[0].f(G, wh, hi); pbox(G, 0, 1.47, -.42, .31, .15, .09, [1, .85, .3], 2); pbox(G, 0, 1.44, -.42, .33, .035, .12, DARK); const K = [.02, .02, .02]; for (const e of [-1, 1]) { const q = (x, y, w, h) => { const v = G.n; for (const [u, t] of [[-w, 0], [w, 0], [w, h], [-w, h]]) G.v({ p: [e * (x + u), y + t, -.42 + e * .093], n: [0, 0, e], aC: K, aP: [0] }); G.quad(v, v + 1, v + 2, v + 3); }; q(-.20, 1.58, .045, .015); q(-.20, 1.505, .010, .075); for (const x of [-.10, -.04]) q(x, 1.505, .009, .075); q(-.07, 1.58, .035, .015); q(-.07, 1.535, .03, .013); for (const d of [-1, 1]) for (const k of [-1, 0, 1]) q(.07 + d * k * .024, 1.54 + k * .027, .012, .026); q(.18, 1.505, .010, .09); } } },
  { name: 'Pickup', L: 5.2, w: .95, wz: [-1.6, 1.62], r: .4, wb: 3.22, rim: 3, d: [.98, .24, -.34], belt: 1.075, sill: .42, zf: 2.60, zr: -2.64, yf: .78, yr: .86, g: [-.64, 1.20, -.52, .46, 1.04, 1.68, .83, .69], F: [.44, .88, .07, .36], B: [.76, .97, .15, .12], gr: [.40, .765, .085], pl: [.605, .715], clad: .05, f(G, wh, hi) { body(G, [[-.52, .945, .42, 1.06], [-.40, .95, .40, 1.075], [.9, .95, .40, 1.07], [1.8, .935, .41, 1.02], [2.35, .90, .44, .95], [2.54, .82, .47, .88], [2.60, .72, .53, .82]], this, hi); cabin(G, this.g, hi); pbox(G, 0, .42, -1.56, .93, .24, 1.02, W, 1); bed(G, hi); mirrors(G, 1.04, 1.08, .92, hi); if (wh) wheels(G, .83, this.wz, this.r, .14); } },
  { name: 'Hatchback', L: 3.9, w: .86, wz: [-1.18, 1.22], r: .31, wb: 2.4, d: [.68, -.26, -.98], belt: .965, sill: .27, zf: 1.96, zr: -1.93, rim: 2, yf: .65, yr: .86, g: [-1.84, .96, -1.46, .10, .94, 1.48, .75, .60], F: [.38, .84, .066, .50], B: [.52, .84, .10, .24], gr: [.30, .61, .058], pl: [.40, .62], sun: 1, f(G, wh, hi) { if (hi) { tips(G, .50, .37, -1.90); fin(G, 1.50, -1.28); } body(G, [[-1.93, .70, .40, .92], [-1.87, .80, .32, .98], [-1.6, .85, .26, .99], [-.8, .87, .23, .985], [.7, .87, .23, .95], [1.35, .85, .25, .89], [1.75, .81, .27, .82], [1.90, .73, .31, .765], [1.96, .62, .36, .70]], this, hi); cabin(G, this.g, hi); mirrors(G, .95, .94, .62, hi); if (wh) wheels(G, .765, this.wz, this.r, .11); } },
  { name: 'Minibus', L: 5.4, w: .98, wz: [-1.7, 1.7], r: .36, wb: 3.4, rim: 1, d: [1.55, .55, -.75], belt: 1.13, sill: .33, zf: 2.69, zr: -2.71, yf: .70, yr: .84, g: [-2.66, 2.36, -2.52, 1.52, 1.10, 2.02, .93, .82], F: [.48, .92, .075, .34], B: [.74, .96, .16, .14], gr: [.36, .66, .06], pl: [.46, .56], pil: 1.02, f(G, wh, hi) { body(G, [[-2.71, .90, .36, 1.10], [-2.62, .965, .32, 1.15], [-2.2, .98, .30, 1.15], [1.6, .98, .30, 1.13], [2.2, .955, .32, 1.06], [2.55, .88, .37, .95], [2.69, .76, .43, .86]], this, hi); cabin(G, this.g, hi); mirrors(G, 1.08, 1.16, 1.95); wheels(G, .86, this.wz, this.r); } },
  { name: 'Bus', L: 11, w: 1.25, wz: [-3.2, 3.6], r: .5, wb: 6.8, rim: 1, d: [4.95, 3.95, 99], belt: 1.38, sill: .36, zf: 5.52, zr: -5.52, yf: .74, yr: .98, g: [-5.50, 5.50, -5.40, 5.26, 1.36, 3.02, 1.235, 1.19], F: [.78, 1.16, .09, .22], B: [.98, 1.22, .24, .12], gr: [.44, .74, .07], pl: [.50, .62], pil: 1.42, flat: 1, band: .42, f(G) { body(G, [[-5.52, 1.17, .42, 1.34], [-5.42, 1.235, .37, 1.38], [-4.6, 1.25, .35, 1.38], [4.6, 1.25, .35, 1.38], [5.36, 1.225, .37, 1.37], [5.52, 1.14, .42, 1.32]], this, false); cabin(G, this.g, false); for (const z of [-3, .2, 3.1]) loft(G, [[z - .95, .66, 3.0, 3.18, .06], [z - .8, .78, 3.0, 3.26, .08], [z + .8, .78, 3.0, 3.26, .08], [z + .95, .66, 3.0, 3.18, .06]], [.66, .67, .68], 0); for (const s of [-1, 1]) pbox(G, s * 1.248, .98, 0, .012, .11, 4.7, [.16, .36, .62]); mirrors(G, 1.36, 1.9, 5.42); wheels(G, 1.1, this.wz, this.r, .17); } },
  { name: 'Truck', L: 8, w: 1.2, wz: [-2.4, -1.3, 2.8], r: .5, wb: 4.6, rim: 1, belt: 1.57, sill: .5, d: [3.16, 2.24, 99], zf: 3.98, zr: -19, yf: .84, yr: 0, g: [2.0, 3.92, 2.14, 3.62, 1.52, 2.46, 1.14, 1.02], F: [.66, 1.06, .08, .22], gr: [.56, 1.06, .16], pl: [.62, -9], flat: 1, f(G) { pbox(G, 0, .5, 0, .5, .4, 3.9, DARK); body(G, [[2.0, 1.14, .55, 1.55], [2.1, 1.16, .55, 1.57], [3.6, 1.16, .55, 1.57], [3.88, 1.12, .57, 1.52], [3.96, 1.04, .62, 1.46]], { wz: [2.8], r: .5, w: 1.2 }, false); cabin(G, this.g, false); pbox(G, 0, .95, -1.1, 1.22, .25, 2.9, [.30, .17, .10]); for (const s of [-1, 1]) { pipe(G, [[s * .92, .74, .1, .001], [s * .92, .74, .11, .25], [s * .92, .74, 1.15, .25], [s * .92, .74, 1.16, .001]], [.42, .43, .45], 0, 10); pbox(G, s * 1.0, .32, -3.05, .24, .55, .015, DARK); pbox(G, s * 1.22, .90, -1.1, .015, .05, 2.8, [.75, .55, .08]); for (const z of [-3.4, -1.9, .6]) pbox(G, s * 1.236, .98, z, .012, .05, .07, [1, .45, .05], 3); } pbox(G, 0, 2.40, 3.66, 1.0, .05, .16, W, 1); pbox(G, 0, .56, 3.94, 1.14, .22, .07, [.30, .31, .32]); for (const x of [-.7, -.35, 0, .35, .7]) pbox(G, x, 2.50, 3.3, .05, .05, .05, [1, .55, .08], 3); pipe(G, [[-1.06, .9, 1.88, .05], [-1.06, 2.75, 1.88, .05], [-1.06, 2.85, 1.80, .045]], CHR, 0, 8); for (const s of [-1, 1]) { pbox(G, s * 1.2, 1.2, -1.1, .05, .9, 2.9, [.42, .24, .14], 8); for (let i = 0; i < 6; i++) pbox(G, s * 1.245, .95, -3.8 + i * 1.08, .03, 1.18, .06, [.27, .15, .09]); } pbox(G, 0, 1.2, -3.98, 1.2, .9, .05, [.42, .24, .14], 8); pbox(G, 0, 1.2, 1.75, 1.2, 1.1, .05, [.42, .24, .14], 8); loft(G, [[-3.8, 1.0, 1.2, 1.55, .3], [-2.6, 1.12, 1.2, 1.88, .5], [-.8, 1.12, 1.2, 1.98, .55], [.9, 1.12, 1.2, 1.86, .5], [1.65, 1.0, 1.2, 1.55, .3]], [.62, .5, .36], 9); for (const s of [-1, 1]) pbox(G, s * .95, .72, -4.02, .17, .14, .04, [.85, .03, .02], 3); pbox(G, 0, .70, -4.02, .26, .12, .03, [.9, .9, .88]); mirrors(G, 1.3, 1.7, 3.5); wheels(G, 1.08, this.wz, this.r, .2); } },
  { name: 'Motorbike', L: 2.1, w: .4, wz: [-.68, .7], r: .3, wb: 1.38, rim: 4, f(G) { const IRON = [.20, .205, .21], CLO = [.10, .13, .20], JEAN = [.055, .065, .09], BOX = [.88, .30, .05];
    for (const z of this.wz) wheel(G, 0, .3, z, .3, .05); const arc = (z, a, b, c, P) => pipe(G, Array.from({ length: 6 }, (_, i) => { const q = a + (b - a) * i / 5; return [0, .3 + Math.sin(q) * .335, z + Math.cos(q) * .335, .060, .010]; }), c, P, 6); arc(.7, .15, 2.3, W, 1); arc(-.68, .5, 2.9, DARK, 0);
    for (const s of [-1, 1]) { pipe(G, [[s * .075, .30, .70, .026], [s * .075, .60, .60, .024], [s * .075, .98, .46, .018]], CHR, 0, 6); pipe(G, [[s * .085, .32, -.66, .022], [s * .09, .40, -.30, .024], [s * .09, .45, -.05, .022]], DARK, 0, 5); pipe(G, [[s * .10, .36, -.60, .034], [s * .10, .70, -.48, .030]], CHR, 0, 6); pipe(G, [[s * .30, 1.0, .40, .008], [s * .36, 1.16, .40, .008]], DARK, 0, 4); pipe(G, [[s * .38, 1.18, .42, .001], [s * .38, 1.18, .41, .058, .038], [s * .38, 1.18, .385, .055, .036], [s * .38, 1.18, .38, .001]], DARK, 0, 8); pbox(G, s * .14, .80, .56, .035, .04, .025, [1, .45, .05], 3); }
    pipe(G, [[0, .92, .46, .035], [0, .55, .32, .03], [0, .30, .22, .03], [0, .28, -.12, .03], [0, .55, -.30, .03]], DARK, 0, 6); pbox(G, 0, .28, .02, .11, .20, .15, IRON); for (let i = 0; i < 4; i++) pbox(G, 0, .49 + i * .038, .11, .095, .018, .085, [.27, .275, .28]); pbox(G, 0, .49, .11, .07, .16, .065, IRON); pipe(G, [[-.115, .38, -.02, .001], [-.12, .38, -.02, .08], [-.135, .38, -.02, .07], [-.136, .38, -.02, .001]], CHR, 0, 8);
    pipe(G, [[-.05, .56, .20, .022], [-.09, .40, .27, .022], [-.13, .25, .16, .022], [-.15, .25, -.15, .024], [-.16, .30, -.30, .042], [-.16, .39, -.82, .046], [-.16, .39, -.825, .02]], CHR, 0, 8);
    pipe(G, [[0, .80, .45, .03, .02], [0, .84, .38, .10, .07], [0, .86, .24, .145, .105], [0, .84, .08, .135, .10], [0, .78, -.04, .08, .05]], W, 1, 10); pipe(G, [[0, .80, .02, .09, .03], [0, .79, -.10, .13, .05], [0, .79, -.40, .14, .05], [0, .83, -.62, .11, .04], [0, .84, -.68, .02, .01]], DARK, 0, 8); pipe(G, [[0, .66, .0, .10, .05], [0, .70, -.30, .115, .06], [0, .76, -.70, .075, .04], [0, .77, -.80, .02, .01]], W, 1, 8);
    pipe(G, [[-.36, 1.0, .30, .018], [-.24, 1.01, .37, .018], [-.11, 1.0, .46, .013], [.11, 1.0, .46, .013], [.24, 1.01, .37, .018], [.36, 1.0, .30, .018]], DARK, 0, 6); pipe(G, [[0, .88, .48, .03], [0, .88, .54, .085], [0, .88, .61, .092], [0, .88, .615, .08]], CHR, 0, 10); pipe(G, [[0, .88, .61, .08], [0, .88, .64, .055], [0, .88, .645, .001]], [1, .96, .84], 2, 10); pbox(G, 0, .97, .50, .08, .05, .04, DARK); pbox(G, 0, .68, -.86, .08, .06, .025, [.85, .03, .02], 3); pbox(G, 0, .52, -.90, .10, .13, .01, [.85, .85, .82]);
    loft(G, [[-1.04, .20, .90, 1.28, .05], [-1.02, .225, .88, 1.31, .05], [-.56, .225, .88, 1.31, .05], [-.54, .20, .90, 1.28, .05]], BOX, 0); pbox(G, 0, 1.19, -.79, .232, .018, .257, DARK); pbox(G, 0, 1.0, -1.043, .13, .10, .004, [.92, .92, .9]); for (const s of [-1, 1]) pbox(G, s * .228, 1.0, -.79, .004, .10, .14, [.92, .92, .9]);
    for (const s of [-1, 1]) { pipe(G, [[s * .07, .90, -.28, .10], [s * .13, .92, -.10, .095], [s * .20, .86, .14, .070], [s * .205, .78, .17, .066], [s * .18, .55, .06, .058], [s * .165, .40, .0, .045]], JEAN, 0, 8); pipe(G, [[s * .165, .44, .0, .052], [s * .165, .34, .0, .055, .055], [s * .17, .315, .08, .048, .042], [s * .17, .31, .17, .042, .032], [s * .17, .31, .20, .01, .01]], DARK, 0, 7); pipe(G, [[s * .15, 1.36, -.12, .05], [s * .23, 1.31, -.09, .068], [s * .33, 1.10, .04, .052], [s * .315, 1.04, .22, .040]], CLO, 0, 8); ball(G, s * .30, 1.02, .31, .045, .042, DARK, 0, 6, 4); }
    pipe(G, [[0, .84, -.26, .12, .10], [0, .92, -.27, .165, .125], [0, 1.08, -.24, .155, .115], [0, 1.26, -.16, .20, .12], [0, 1.36, -.12, .165, .095], [0, 1.41, -.10, .07, .06], [0, 1.46, -.08, .055, .055]], CLO, 0, 10); ball(G, 0, 1.575, -.05, .128, .138, W, 1, 12, 7); ball(G, 0, 1.565, -.012, .108, .072, DARK, 7, 12, 6);
  } }
];
SHAPES[2] = { ...SHAPES[0], ...SHAPES[2] };
const V4 = (...a) => ({ value: new T.Vector4(...a) });
function lines(S, wheel) { // the measures mats.js draws a car by; wheel: a loose wheel, its middle at 0,0
  const g = S.g || [0, 0, 0, 0, 0, 0, 0, 0], d = S.d || [99, 99, 99], F = S.F || [9, 9, 0, 0], B = S.B || [9, 9, 0, 0], q = S.gr || [0, -9, 0], z = S.wz;
  return { uK0: V4(z[0], z[z.length - 1], S.r, S.w), uK1: V4(...d, S.belt || 99), uK2: V4(S.sill || -9, S.flat ? 0 : 1, S.g && !S.flat && S.name !== 'Pickup' ? 1 : 0, S.flat || S.pil ? 0 : 1), uK3: V4(...g.slice(0, 4)), uK4: V4(...g.slice(4)), uK5: V4(S.zf || 99, S.zr || -99, S.yf || 0, S.yr || 0), uK6: V4(S.sun || 0, S.qp || 0, S.clad || 0, S.pil || 0), uK7: V4(...(S.pl || [-9, -9]), S.band || .085, S.bar || 0), uKf: V4(...F), uKb: V4(...B), uKg: V4(...q, S.rim || 0), uWh: wheel ? V4(0, 0, 99, 0) : V4(z[0], z[z.length - 1], z.length > 2 ? z[1] : 99, S.r) };
}

// ---------------------------------------------------------------- the player's car
export const player = {
  x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, steer: 0, vf: 0, vr: 0, pitch: 0, roll: 0, slip: 0, edge: -1, s: 0, road: true, hit: 0, shape: 0, paint: '#c22231', gas: 0, rev: 0, gear: 1, brake: false, extra: 0, bumped: 0, g: new T.Group()
};
const pm = {}; let headL, fx;
// A pair of dipped beams from one light. The cut-off rises a little on the right.
function dipped() {
  const n = 64, p = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) * 2 / n - 1, y = (j + .5) * 2 / n - 1, r = Math.abs(x);
    const cutoff = 1 - T.MathUtils.smoothstep(y + .13 * Math.min(x, 0), .065, .175);
    const hot = Math.exp(-(((r - .22) * 5) ** 2 + ((y + .07) * 3.2) ** 2));
    const v = .063 + cutoff * (.38 + .54 * hot), k = (j * n + i) * 4;
    p[k] = p[k + 1] = p[k + 2] = Math.round(v * 255); p[k + 3] = 255;
  }
  const map = new T.DataTexture(p, n, n); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true; return map;
}
export function initCars() {
  world.carSize = SHAPES.map(s => ({ l: s.L * .48, w: s.w * .93 }));
  world.carGeo = SHAPES.map(s => propGeo(G => s.f(G, true, false))); world.carMat = SHAPES.map(s => propMat({ car: lines(s), snow: .7 }));
  pm.mats = [0, 1, 2, 3, 4].map(i => propMat({ std: true, car: lines(SHAPES[i]), snow: .10, roughness: .3, metalness: .15 })); pm.wheel = [0, 1, 2, 3, 4].map(i => propMat({ car: lines(SHAPES[i], true), snow: .3 }));
  pm.bodies = [0, 1, 2, 3, 4].map(i => { const m = new T.InstancedMesh(braked(propGeo(G => { SHAPES[i].f(G, false, true); trim(G, SHAPES[i], i); }), 1), pm.mats[i], 1); m.setMatrixAt(0, new T.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; return m; });
  pm.wheels = [0, 1, 2, 3].map(() => { const o = new T.Group(), m = new T.Mesh(world.carGeo[0], pm.wheel[0]); m.castShadow = true; o.add(m); o.rotation.order = 'YXZ'; return o; });
  pm.body = new T.Group(); pm.body.add(...pm.bodies); player.g.add(pm.body, ...pm.wheels); player.g.rotation.order = 'YXZ'; world.scene.add(player.g);
  // seen through whatever hides it (underpasses)
  pm.ghost = new T.Mesh(world.carGeo[0], new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthFunc: T.GreaterDepth, depthWrite: false })); pm.ghost.renderOrder = 20; pm.ghost.scale.setScalar(.98); player.g.add(pm.ghost);
  // Keep the light in the scene even when the model is hidden. Otherwise
  // three.js recompiles the whole city's lighting between the title and Drive.
  const lamps = new T.Group(); world.scene.add(lamps);
  headL = new T.SpotLight(0xfff3e4, 0, 74, .54, .69, 1.13); headL.map = dipped(); headL.target.position.set(0, -.63, 24); lamps.add(headL, headL.target);
  setCar(player.shape, player.paint); fx = initFx(); initTraffic();
}
export function showCar(on) {
  const g = player.g, k = on ? Math.max(world.night, world.shade * .55) : 0;
  g.visible = on; headL.intensity = k > .25 ? (k - .25) * 139 : 0;
  if (headL.intensity) { headL.parent.position.copy(g.position); headL.parent.quaternion.copy(g.quaternion); }
}
export function setCar(i, paint) {
  player.shape = i; player.paint = paint; gloss(); const s = SHAPES[i]; pm.bodies.forEach((b, k) => { b.visible = k === i; b.setColorAt(0, new T.Color(paint)); b.instanceColor.needsUpdate = true; }); pm.ghost.material.color.set(paint).lerp(new T.Color(1, 1, 1), .25); pm.ghost.geometry = world.carGeo[i];
  headL.position.set(0, s.yf + .095, s.zf - .34);
  const wx = [.82, .88, .82, .84, .77][i], g = pm.wheelGeo?.[i] || propGeo(G => wheel(G, 0, 0, 0, s.r, i === 1 || i === 3 ? .145 : .115, true)); (pm.wheelGeo ||= {})[i] = g;
  pm.wheels.forEach((o, k) => { o.position.set(k & 1 ? wx : -wx, s.r, s.wz[k >> 1]); o.children[0].geometry = g; o.children[0].material = pm.wheel[i]; });
}
export function placePlayer(x, z, h, y) { Object.assign(player, { x, z, h, vx: 0, vz: 0, steer: 0, y: y ?? ground(x, z), pitch: 0, roll: 0 }); sync(0); }
export function toRoad(x, z, major) { // put the car on the nearest street, on the right-hand side, facing along it
  const ok = e => city.street[e] && !(major && city.cls[e] > 6 && city.cls[e] !== 11), n = nearest(x, z, 90, ok), m = n.e >= 0 ? n : nearest(x, z, 1500, ok); if (m.e < 0) return placePlayer(x, z, player.h);
  let h = Math.atan2(m.dx, m.dz); const o = city.one[m.e] ? 0 : Math.min(2, city.w[m.e] * .45); const rx = -m.dz * o, rz = m.dx * o; placePlayer(m.x + rx, m.z + rz, h, m.h);
}

const near_ = [], pk_ = [], CAR_R = .98;
function pushOut(nx, nz, d, px, pz, res) { // resolve a contact: normal pushes the car, depth d, contact offset px,pz from centre
  const p = player; p.x += nx * d; p.z += nz * d; const vn = p.vx * nx + p.vz * nz; if (vn < 0) { const j = -vn * (1 + res); p.vx += nx * j; p.vz += nz * j; p.vx *= .992; p.vz *= .992; const tq = pz * nx - px * nz; p.h += Math.max(-.06, Math.min(.06, tq * j * .006)); if (-vn > 2.2) { p.hit = Math.max(p.hit, -vn); fx.sparks(p.x + px, p.y + .5, p.z + pz, -vn); } }
}
function collide() {
  const p = player, L = SHAPES[p.shape].L / 2 - .9; buildingsNear(p.x, p.z, 5, near_); parkedNear(p.x, p.z, 8, pk_);
  for (const o of [L, 0, -L]) {
    for (const b of near_) {
      if (Math.abs(b.y - p.y) > 3 && p.y > b.y + 2) continue; const cx = p.x + Math.sin(p.h) * o, cz = p.z + Math.cos(p.h) * o; if (cx < b.x0 - 1 || cx > b.x1 + 1 || cz < b.z0 - 1 || cz > b.z1 + 1) continue;
      let bd = 1e9, bx = 0, bz = 0, ins = false; const { X, Z, n } = b; for (let a = 0, q = n - 1; a < n; q = a++) { const ex = X[q] - X[a], ez = Z[q] - Z[a]; let t = ((cx - X[a]) * ex + (cz - Z[a]) * ez) / (ex * ex + ez * ez || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = X[a] + ex * t, qz = Z[a] + ez * t, d = Math.hypot(cx - qx, cz - qz); if (d < bd) { bd = d; bx = qx; bz = qz; } if ((Z[a] > cz) !== (Z[q] > cz) && cx < ex * (cz - Z[a]) / ez + X[a]) ins = !ins; }
      if (!ins && bd >= CAR_R) continue; let nx = cx - bx, nz = cz - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (ins) { nx = -nx; nz = -nz; } pushOut(nx, nz, ins ? Math.min(1.2, bd + CAR_R) : CAR_R - bd, bx - p.x, bz - p.z, .22);
    }
    for (const c of pk_) for (const q of [1.25, -1.25]) { const cx = p.x + Math.sin(p.h) * o, cz = p.z + Math.cos(p.h) * o, dx = cx - c.x - Math.sin(c.r) * q, dz = cz - c.z - Math.cos(c.r) * q, d = Math.hypot(dx, dz); if (d < 1.85 && Math.abs(c.y - p.y) < 2) pushOut(dx / (d || 1), dz / (d || 1), 1.85 - d, cx - p.x, cz - p.z, .15); }
  }
}
const TOP = [47, 43, 45, 44, 43];
export function stepPlayer(dt, inp) {
  const p = player, S = surface(p.x, p.z, p.y), sh = SHAPES[p.shape]; p.edge = S.road ? S.e : -1; p.s = S.s; p.road = S.road && !S.dirt;
  const fx_ = Math.sin(p.h), fz = Math.cos(p.h), rx = -fz, rz = fx_; let vf = p.vx * fx_ + p.vz * fz, vr = p.vx * rx + p.vz * rz; const top = TOP[p.shape] * (p.road ? 1 : .5);
  let a = 0; p.brake = false; const gas = inp.gas, br = inp.brake;
  if (gas > 0) a += vf < -.5 ? 15 * gas : 10.5 * gas * Math.max(0, 1 - Math.pow(Math.max(0, vf) / top, 1.7));
  if (br > 0) { if (vf > .6) { a -= 17 * br * (.35 + .65 * weather.grip); p.brake = true; } else a -= 6.5 * br * Math.max(0, 1 + vf / 9); }
  if (inp.hand) { a -= Math.sign(vf) * Math.min(7, Math.abs(vf) / dt * .5); p.brake = true; }
  const hill = wild.on && p.tilt ? -Math.sin(p.tilt) : 0; if (hill) { if (!p.road && hill > .3 && a > 0) a *= Math.max(0, 1 - (hill - .3) * 2.6); if (gas || br || Math.abs(vf) > .4 || !p.road) a -= 9.8 * hill * (p.road ? .34 : 1); } // up is work, down is not
  a -= vf * Math.abs(vf) * .0012 + Math.sign(vf) * Math.min(Math.abs(vf) / dt * .2, p.road ? .55 : 2.1) * (gas ? .4 : 1.6); if (!p.road && Math.abs(vf) > top) a -= Math.sign(vf) * 9;
  vf += a * dt;
  const av = Math.abs(vf), max = .60 / (1 + Math.pow(av / 15, 1.55)); const tgt = inp.steer * max, rate = (Math.abs(tgt) < Math.abs(p.steer) ? 5.5 : 3.2) * dt; p.steer += Math.max(-rate, Math.min(rate, tgt - p.steer));
  let yaw = -vf / sh.wb * Math.tan(p.steer) * (inp.hand && av > 5 ? 1.75 : 1.12); p.h += yaw * dt;
  const grip = (inp.hand ? 5.5 : p.road ? 19 : 10) * weather.grip; const dv = Math.max(-grip * dt, Math.min(grip * dt, vr * (1 - Math.exp(-13 * dt)))); vr -= dv; if (wild.on && !p.road) { const l = (ground(p.x + rx * 1.3, p.z + rz * 1.3) - ground(p.x - rx * 1.3, p.z - rz * 1.3)) / 2.6; if (Math.abs(l) > .32) vr -= 9.8 * dt * l / Math.hypot(1, l); } p.slip = Math.abs(vr);
  const f2 = Math.sin(p.h), z2 = Math.cos(p.h); p.vx = f2 * vf - fz * vr; p.vz = z2 * vf + fx_ * vr; p.vf = vf; p.vr = vr; p.gas = gas;
  const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; collide();
  // edges of bridges, trenches and embankments
  const F = sh.wb * .5; let blocked = false; for (const o of [F, -F]) { const q = surface(p.x + f2 * o, p.z + z2 * o, p.y); if (q.blocked) { blocked = true; break; } }
  if (blocked) {
    const N = nearest(ox, oz, 16, e => city.hot[e] || ground(ox, oz) > 2); const c = surface(ox + f2 * F, oz + z2 * F, p.y).blocked && surface(ox - f2 * F, oz - z2 * F, p.y).blocked;
    if (!c) { p.x = ox; p.z = oz; } const spd = Math.hypot(p.vx, p.vz);
    if (N.e >= 0) { const t = p.vx * N.dx + p.vz * N.dz, lx = p.vx - N.dx * t, lz = p.vz - N.dz * t, ln = Math.hypot(lx, lz); p.vx = N.dx * t * .985; p.vz = N.dz * t * .985; const want = Math.atan2(N.dx * Math.sign(t || 1), N.dz * Math.sign(t || 1)) + (vf < 0 ? Math.PI : 0); let d = want - p.h; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.1) p.h += d * Math.min(1, dt * 6); const inn = Math.hypot(N.x - ox, N.z - oz) || 1, on = Math.abs(N.h - p.y) < 1.6 ? 1 : -1; p.x += (N.x - ox) / inn * on * .05; p.z += (N.z - oz) / inn * on * .05; if (ln > 2.5) { p.hit = Math.max(p.hit, ln * .7); fx.sparks(p.x, p.y + .6, p.z, ln); } }
    else { p.vx *= -.2; p.vz *= -.2; } if (spd < .4 && c) { p.y += (ground(p.x, p.z) - p.y) * .2; }
  }
  const B = city.box, mx = B[0] + 40, Mx = B[2] - 40, mz = -B[3] + 40, Mz = -B[1] - 40, may = (x, z) => x >= mx && x <= Mx && z >= mz && z <= Mz || roomFor(x, z);
  if (!may(p.x, p.z)) { p.edgeOfMap = !wild.ready && inWild(p.x, p.z) ? 2 : 1; if (may(ox, oz)) { p.x = ox; p.z = oz; } else { p.x = Math.max(mx, Math.min(Mx, p.x)); p.z = Math.max(mz, Math.min(Mz, p.z)); } p.vx *= -.3; p.vz *= -.3; }
  const yf = surface(p.x + f2 * F, p.z + z2 * F, p.y).y, yr = surface(p.x - f2 * F, p.z - z2 * F, p.y).y, ty = (yf + yr) / 2; p.y += (ty - p.y) * Math.min(1, dt * 14); const bump = p.road ? 0 : Math.min(1, av / 14) * .012 * Math.sin(p.x * 1.7 + p.z * 1.1);
  p.tilt = (p.tilt || 0) + (-Math.atan2(yf - yr, F * 2) - (p.tilt || 0)) * Math.min(1, dt * 12); p.pitch += (-a * .0035 + bump - p.pitch) * Math.min(1, dt * 9); p.roll += (yaw * vf * .0048 + bump - p.roll) * Math.min(1, dt * 8);
  // gearbox for sound and dial
  const G = [0, 9, 16, 24, 33, 60]; while (p.gear < 5 && vf > G[p.gear]) p.gear++; while (p.gear > 1 && vf < G[p.gear - 1] - 1.8) p.gear--; const lo = G[p.gear - 1], r = vf < 0 ? -vf / 9 : (vf - lo * .55) / (Math.min(48, G[p.gear]) - lo * .55); p.rev += (Math.min(1.05, .16 + .84 * Math.max(0, r) + (gas && av < 2 ? .25 * gas : 0)) - p.rev) * Math.min(1, dt * 9);
  if ((p.slip > 3.4 || (inp.hand && av > 4) || (p.brake && av > 16 && br > .9)) && p.road) fx.skid(p); else if (world.white > .35 && av > .5) fx.skid(p, 1); else fx.lift(); if (world.wet > .35 && p.road && av > 7) fx.spray(p, dt * (av - 5) * world.wet * 1.3); if (!p.road && av > 5) fx.dust(p, dt * av * .5); else if (p.slip > 5) fx.smoke(p, dt * 22);
}
let spin = 0;
export function sync(dt) {
  const p = player; p.g.position.set(p.x, p.y + .07, p.z); p.g.rotation.set(p.tilt || 0, p.h, 0); pm.body.rotation.set(p.pitch, 0, p.roll); spin += p.vf * dt / SHAPES[p.shape].r; pm.wheels.forEach((o, k) => { o.rotation.set(spin, k > 1 ? -p.steer : 0, 0); }); { const b = pm.bodies[p.shape].geometry.attributes.iB, on = p.brake ? 1 : .002; if (Math.abs(b.array[0] - on) > .001) { b.array[0] = on; b.needsUpdate = true; } } p.under = false; for (const b of [0, 3.4]) { const X = p.x - (p.cx || 0) * b, Z = p.z - (p.cz || 0) * b; near(X, Z, 8, (e, k) => { if (p.under || !city.hot[e] && ground(p.x, p.z) - p.y < 1.2) return; const ex = city.X[k + 1] - city.X[k], ez = city.Z[k + 1] - city.Z[k]; let t = ((X - city.X[k]) * ex + (Z - city.Z[k]) * ez) / (ex * ex + ez * ez || 1e-6); t = t < 0 ? 0 : t > 1 ? 1 : t; if (city.H[k] + (city.H[k + 1] - city.H[k]) * t - p.y > 2.4 && Math.hypot(X - city.X[k] - ex * t, Z - city.Z[k] - ez * t) < city.w[e]) p.under = true; }); } pm.ghost.visible = p.under;
  U.uCar.value.set(p.x, p.y + .8, p.z);
}

// ---------------------------------------------------------------- tyre marks, dust, sparks
function initFx() {
  const N = 900, pos = new Float32Array(N * 12), al = new Float32Array(N * 4), ix = []; for (let i = 0; i < N; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('al', new T.BufferAttribute(al, 1)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uNight: U.uNight }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uNight;varying float a;void main(){gl_FragColor=a<0.?vec4(vec3(.30,.33,.38)*(1.-.75*uNight),-a):vec4(.03,.028,.026,a);}' })); m.frustumCulled = false; m.renderOrder = 1; world.scene.add(m);
  let head = 0, last = [null, null]; const PN = 420, P = { p: new Float32Array(PN * 3), v: new Float32Array(PN * 3), l: new Float32Array(PN), d: new Float32Array(PN), c: new Float32Array(PN * 4), s: new Float32Array(PN) }; let ph = 0, acc = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(P.p, 3)); pg.setAttribute('c', new T.BufferAttribute(P.c, 4)); pg.setAttribute('s', new T.BufferAttribute(P.s, 1));
  const pts = new T.Points(pg, new T.ShaderMaterial({ uniforms: { k: { value: 1 }, uNight: U.uNight }, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 c;attribute float s;uniform float k;varying vec4 q;void main(){q=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=s*k/-m.z;}', fragmentShader: 'varying vec4 q;uniform float uNight;void main(){float d=length(gl_PointCoord-.5)*2.;float a=q.a*smoothstep(1.,.2,d);if(a<.01)discard;gl_FragColor=vec4(q.rgb*(q.r>1.5?1.:1.-.62*uNight),a);}' })); pts.frustumCulled = false; pts.renderOrder = 5; world.scene.add(pts);
  const emit = (x, y, z, vx, vy, vz, life, s, r, g_, b, a) => { const i = ph++ % PN; P.p.set([x, y, z], i * 3); P.v.set([vx, vy, vz], i * 3); P.l[i] = P.d[i] = life; P.s[i] = s; P.c.set([r, g_, b, a], i * 4); };
  const wheelPos = (p, s) => { const S = SHAPES[p.shape], o = S.wz[0], w = S.w * .86 * s; return [p.x + Math.sin(p.h) * o - Math.cos(p.h) * w, p.z + Math.cos(p.h) * o + Math.sin(p.h) * w]; };
  return {
    pts, skid(p, snow) { for (const k of [0, 1]) { const [x, z] = wheelPos(p, k ? 1 : -1), q = last[k]; if (q && Math.hypot(x - q[0], z - q[1]) < (snow ? .9 : .35)) continue; if (q && Math.hypot(x - q[0], z - q[1]) < 4) { const i = head++ % N, dx = x - q[0], dz = z - q[1], l = Math.hypot(dx, dz), hw = snow ? .15 : .11, nx = -dz / l * hw, nz = dx / l * hw, y = p.y + .1; pos.set([q[0] - nx, q[2], q[1] - nz, q[0] + nx, q[2], q[1] + nz, x - nx, y, z - nz, x + nx, y, z + nz], i * 12); al.fill(snow ? -.34 : .42, i * 4, i * 4 + 4); g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true; } last[k] = [x, z, p.y + .1]; } },
    lift() { last = [null, null]; },
    dust(p, n) { acc += n; while (acc > 1) { acc--; const [x, z] = wheelPos(p, Math.random() < .5 ? 1 : -1); emit(x, p.y + .3, z, p.vx * .15 + (Math.random() - .5) * 2, .8 + Math.random(), p.vz * .15 + (Math.random() - .5) * 2, 1.3, 1.6 + Math.random(), .66, .54, .38, .34); } },
    spray(p, n) { acc += n; while (acc > 1) { acc--; const [x, z] = wheelPos(p, Math.random() < .5 ? 1 : -1); emit(x, p.y + .25, z, p.vx * .45 + (Math.random() - .5) * 2.4, 1.1 + Math.random() * 1.2, p.vz * .45 + (Math.random() - .5) * 2.4, .55, .7 + Math.random() * .8, .80, .86, .92, .15); } },
    smoke(p, n) { acc += n; while (acc > 1) { acc--; const [x, z] = wheelPos(p, Math.random() < .5 ? 1 : -1); emit(x, p.y + .3, z, p.vx * .1, .7, p.vz * .1, 1, 1.2 + Math.random(), .85, .85, .85, .2); } },
    puff(x, y, z) { emit(x + (Math.random() - .5) * .8, y, z + (Math.random() - .5) * .3, .5 + Math.random() * .4, 1.1 + Math.random() * .6, .2, 2.4, .5 + Math.random() * .4, .82, .8, .78, .2); },
    sparks(x, y, z, v) { for (let i = 0; i < Math.min(16, v * 1.6); i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * v * .5; emit(x, y, z, Math.cos(a) * s, 2 + Math.random() * 3, Math.sin(a) * s, .35 + Math.random() * .3, .16, 2.4, 1.6, .7, 1); } },
    mist: emit, step(dt, k) { pts.material.uniforms.k.value = k; for (let i = 0; i < PN; i++) { if (P.l[i] <= 0) { P.c[i * 4 + 3] = 0; continue; } P.l[i] -= dt; const f = Math.max(0, P.l[i] / P.d[i]), sp = P.c[i * 4] > 1.5; for (let j = 0; j < 3; j++) P.p[i * 3 + j] += P.v[i * 3 + j] * dt; if (sp) P.v[i * 3 + 1] -= 12 * dt; else P.s[i] += dt * 2.6; P.c[i * 4 + 3] = sp ? f : Math.min(P.c[i * 4 + 3], f * .4); } for (const a of ['position', 'c', 's']) pg.attributes[a].needsUpdate = true; }
  };
}
export const puff = (x, y, z) => fx.puff(x, y, z), mist = (...a) => fx.mist(...a);
export const GILT = '#e2a728'; let washed = false; const gloss = () => { const g = player.paint === GILT; for (const m of pm.mats) { m.roughness = washed ? .1 : g ? .2 : .26; m.metalness = g ? .75 : washed ? .3 : .15; } };
export function shine(on) { washed = on; gloss(); } // fresh from the car wash
export const stepFx = (dt, k) => fx.step(dt, k);

// ---------------------------------------------------------------- traffic
export const guests = []; // friends' cars, kept up to date by friends.js
export const traffic = { cars: [], target: 0, honk: null, bump: null };
const braked = (g, n) => { const o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(n), 1)); return o; };
const BLOTS = 220, POOLS = 300, TM = [], MAXI = 60; let glow, blot, sigM; const TYPES = [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 8], TW = [1.42, 2.6, 0, 0];
// Same stop light, arm and height. +X is the side that faces the approaching cars.
function signal(G) {
  const zinc = [.245, .251, .243], plate = [.082, .091, .096], shell = [.027, .030, .035];
  cyl(G, 0, 0, 0, .10, .068, 5.24, zinc, 8); cyl(G, 0, 0, 0, .10, .096, .52, plate, 8);
  pbox(G, 0, 5.105, 1.32, .055, .095, 1.38, zinc);
  for (const y of [5.06, 5.19]) cyl(G, 0, y, 0, .092, .092, .054, plate, 8);
  pbox(G, 0, 4.30, 2.6, .154, 1.18, .216, shell);
  pbox(G, .135, 4.30, 2.6, .036, 1.18, .235, [.526, .503, .408]);
  pbox(G, .172, 4.326, 2.6, .014, 1.126, .209, DARK);
  for (const y of [4.42, 4.85, 5.27]) pbox(G, -.16, y, 2.6, .018, .046, .17, plate);
  const colors = [[1, .008, .003], [1, .33, .004], [.003, .66, .119]], n = 12;
  for (let j = 0; j < 3; j++) {
    const y = 5.25 - j * .36, v = G.n, c = colors[j];
    G.v({ p: [.223, y, 2.6], n: [1, 0, 0], aC: c, aP: [61 + j] });
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n, h = Math.cos(a), z = Math.sin(a), p = v + 1 + 3 * i, q = v + 1 + 3 * ((i + 1) % n);
      G.v({ p: [.201, y + .126 * h, 2.6 + .126 * z], n: [.94, .32 * h, .32 * z], aC: c.map(x => x * .64), aP: [61 + j] });
      for (const [x, r] of [[.208, .127], [.184, .156]]) G.v({ p: [x, y + r * h, 2.6 + r * z], n: [.8, .6 * h, .6 * z], aC: plate, aP: [0] });
      G.tri(v, p, q); G.quad(p + 1, p + 2, q + 2, q + 1);
    }
    // Short visors shade each lens without obscuring it from the driving camera.
    for (let i = -3; i <= 3; i++) {
      const a = i * Math.PI / 6, h = Math.cos(a), z = Math.sin(a), t = G.n;
      for (const x of [.183, .243 + h * .045]) G.v({ p: [x, y + .155 * h, 2.6 + .155 * z], n: [0, h, z], aC: plate, aP: [0] });
      if (i > -3) { G.quad(t - 2, t, t + 1, t - 1); G.quad(t - 1, t + 1, t, t - 2); }
    }
  }
}
function initTraffic() {
  world.carGeo.forEach((g, i) => { const m = new T.InstancedMesh(braked(g, MAXI), world.carMat[i], MAXI); m.setColorAt(0, new T.Color(1, 1, 1)); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; world.scene.add(m); TM.push(m); });
  const g = poolGeo.clone(); g.setAttribute('iBeam', new T.InstancedBufferAttribute(new Float32Array(POOLS), 1)); g.setAttribute('aC', new T.BufferAttribute(new Float32Array(12).fill(1), 3)); glow = new T.InstancedMesh(g, poolMat, POOLS); glow.setColorAt(0, new T.Color(1, 1, 1)); glow.count = 0; glow.frustumCulled = false; glow.renderOrder = 3; world.scene.add(glow);
  blot = new T.InstancedMesh(shadeGeo, shadeMat, BLOTS); blot.count = 0; blot.frustumCulled = false; blot.renderOrder = 2; world.scene.add(blot);
  sigM = new T.InstancedMesh(propGeo(signal), propMat({}), 64); sigM.setColorAt(0, new T.Color(1, 1, 1)); sigM.count = 0; sigM.frustumCulled = false; sigM.castShadow = true; world.scene.add(sigM);
}
const A = {}, B2 = {}, C2 = {};
const laneOff = (e, dir, lane) => { const w = city.w[e]; if (!city.one[e]) { const n = Math.max(1, Math.floor((w - .3) / 3.2)); return (w - .4) / n * (n - 1 - Math.min(lane, n - 1) + .5) + .1; } const n = Math.max(1, Math.floor((2 * w - .6) / 3.2)), lw = (2 * w - .7) / n; return n === 1 ? 0 : (Math.min(lane, n - 1) - (n - 1) / 2) * -lw; };
function pose(e, dir, lane, s, o) { at(e, dir > 0 ? s : city.len[e] - s, o); if (dir < 0) { o.dx = -o.dx; o.dz = -o.dz; } const l = laneOff(e, dir, lane); o.x += -o.dz * l; o.z += o.dx * l; return o; }
const endN = (e, d) => d > 0 ? city.b[e] : city.a[e];
function choose(e, d) { // next edge at the end of this one: mostly straight on
  const n = endN(e, d), c = city; at(e, d > 0 ? c.len[e] : 0, A); const hx = A.dx * d, hz = A.dz * d; let tot = 0; const op = [];
  for (let k = c.ns[n]; k < c.ns[n + 1]; k++) { const f = c.ne[k]; if (f === e || !c.street[f] || c.cls[f] === 8) continue; const fd = c.a[f] === n ? 1 : -1; if (c.one[f] && fd < 0) continue; at(f, fd > 0 ? 0 : c.len[f], B2); const dot = hx * B2.dx * fd + hz * B2.dz * fd; if (dot < -.75) continue; const w = Math.pow(Math.max(.02, dot + .8), 2) * (c.cls[f] <= c.cls[e] ? 2 : c.cls[f] === 11 ? .8 : c.cls[e] <= 3 && c.cls[f] >= 6 ? .15 : .6) * (c.name[f] === c.name[e] ? 2.2 : 1); tot += w; op.push([f, fd, dot, w]); }
  if (!op.length) return null; let r = Math.random() * tot; for (const o of op) { r -= o[3]; if (r <= 0) return o; } return op[0];
}
function spawn(px, pz, r0, r1, vis) {
  for (let tr = 0; tr < 12; tr++) {
    const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, want = Math.random(); const n = nearest(x, z, 70, e => city.street[e] && city.cls[e] !== 8 && city.w[e] > 2.7 && (want < .72 ? city.cls[e] <= 4 : true)); if (n.e < 0) continue;
    if (Math.hypot(n.x - px, n.z - pz) < 22 || (vis && vis(n.x, n.z))) continue; const e = n.e, d = city.one[e] || Math.random() < .5 ? 1 : -1, s = d > 0 ? n.s : city.len[e] - n.s, lane = (Math.random() * 3) | 0; pose(e, d, lane, s, C2); if (traffic.cars.some(c => Math.hypot(c.x - C2.x, c.z - C2.z) < 11)) continue;
    let t = TYPES[(Math.random() * TYPES.length) | 0]; if (t > 5 && t < 8 && city.cls[e] > 4) t = 0; const S = SHAPES[t];
    const col = t === 2 ? '#e8d6a4' : t === 6 ? ['#f0efe9', '#3f7fb0', '#d9d9d4'][(Math.random() * 3) | 0] : t === 7 ? ['#d8772c', '#3a6fa8', '#c9c9c4', '#b8322c'][(Math.random() * 4) | 0] : CARCOL[(Math.random() * CARCOL.length) | 0];
    traffic.cars.push({ e, d, s, lane, prev: null, nx: choose(e, d), v: SPEED[city.cls[e]] * .6, k: .82 + Math.random() * .32, t, S, c: new T.Color(col), x: C2.x, z: C2.z, y: C2.h, h: Math.atan2(C2.dx, C2.dz), rx: C2.x - C2.dx * S.wb, rz: C2.z - C2.dz * S.wb, ox: 0, oz: 0, oh: 0, bx: 0, bz: 0, bh: 0, bt: 0, wait: 0, id: Math.random(), hold: -1 }); return true;
  } return false;
}
const holds = new Map(); let clock = 0;
const phase = (hx, hz) => { const g = Math.abs(hz) > Math.abs(hx) ? 0 : 1, t = clock % 22; return g ? (t >= 11 && t < 20 ? 2 : t >= 20 ? 1 : 0) : (t < 9 ? 2 : t < 11 ? 1 : 0); };
export function resetTraffic() { traffic.cars.length = 0; holds.clear(); traffic.fresh = true; }
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ'), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1);
export function stepTraffic(dt, R, vis) {
  const L = traffic.cars, p = player, o = traffic.at || p; clock += dt;
  if (traffic.fresh) { for (let i = 0; i < traffic.target; i++) spawn(o.x, o.z, 25, R, null); traffic.fresh = false; }
  for (let i = L.length - 1; i >= 0; i--) { const c = L[i], d = Math.hypot(c.x - o.x, c.z - o.z); if (d > R + 90 || c.dead || (c.wait > 9 && !vis(c.x, c.z)) || (L.length > traffic.target && (d > R * .7 || traffic.target === 0))) { if (c.hold >= 0) free(c); L.splice(i, 1); } }
  for (let k = 0; k < 2 && L.length < traffic.target; k++) spawn(o.x, o.z, R * .45, R, vis);
  const spd = Math.hypot(p.vx, p.vz);
  for (const c of L) {
    const len = city.len[c.e], cl = city.cls[c.e]; let want = SPEED[cl] * c.k; const rest = len - c.s, nd = endN(c.e, c.d), fx_ = Math.sin(c.h), fz = Math.cos(c.h);
    if (!c.nx && rest < 14) want = Math.min(want, Math.max(0, rest - 5) * .6); if (c.nx) { const turn = c.nx[2]; const vt = turn > .93 ? 99 : turn > .6 ? 9 : turn > .1 ? 6 : 4.4; if (rest < 26 && vt < want) want = Math.min(want, Math.sqrt(vt * vt + 2 * 3.2 * Math.max(0, rest - 5))); }
    const major = cl <= 1 && city.one[c.e] && c.nx && c.nx[2] > .8;
    if (c.nx && degree(nd) > 2 && !major) { // junctions: lights, or first come first served
      const stop = rest - 7.5, sig = city.sig[nd];
      if (sig && stop > -1) { const ph = phase(fx_, fz); if (ph < 2 && !(ph === 1 && stop < c.v * .9)) want = Math.min(want, Math.max(0, stop) * .75); }
      else if (rest < 10 + c.v * 1.3 && c.hold !== nd) { const H = holds.get(nd); if (!H || !H.length || H.every(o => o.e === c.e && o.d === c.d) || c.wait > 5) { if (c.hold >= 0) free(c); c.hold = nd; if (H) H.push(c); else holds.set(nd, [c]); c.hs = 0; } else want = Math.min(want, Math.max(0, stop) * .7); }
    }
    if (c.hold >= 0) { c.hs += dt; if (c.hs > 7 || (c.hold !== nd && c.s > 6)) free(c); }
    let gap = 99, who = null; const look = 7 + c.v * 1.9; // keep distance from whatever is ahead
    for (const Q of guests.length ? [L, guests] : [L]) for (const o of Q) { if (o === c) continue; const dx = o.x + o.ox - c.x, dz = o.z + o.oz - c.z; if (Math.abs(dx) > 45 || Math.abs(dz) > 45 || Math.abs(o.y - c.y) > 3) continue; const f = dx * fx_ + dz * fz, r = Math.abs(dx * -fz + dz * fx_), al = Math.cos(o.h - c.h); if (f > 0 && f < look + 6 && r < 1.55 + f * (al > .5 ? .02 : .0) && (al > -.4 || f < 6)) { const g = f - (c.S.L + o.S.L) / 2; if (g < gap) { gap = g; who = o; } } }
    if (Math.abs(p.y - c.y) < 3) { const dx = p.x - c.x, dz = p.z - c.z, f = dx * fx_ + dz * fz, r = Math.abs(dx * -fz + dz * fx_), pv = Math.max(0, p.vx * fx_ + p.vz * fz); if (f > 0 && f < look + 6 && r < 1.9 + Math.min(1.2, spd * .05)) { const g = f - (c.S.L + 4.6) / 2 + pv * .8; if (g < gap) { gap = g; who = p; } } }
    if (gap < 60) want = Math.min(want, Math.max(0, gap - 2.2) * .8 + (who === p ? 0 : Math.max(0, who.v * Math.cos(who.h - c.h)) * .55)); if (gap < 1.6 && who !== p && !who.guest && who.id < c.id === false && c.wait > 3) want = 1.5;
    if (c.bt > 0) { c.bt -= dt; want = 0; c.v *= Math.exp(-dt * 6); }
    c.brk = want < c.v - .9 || c.v < .3 ? 1 : 0; c.v += Math.max(-9 * dt, Math.min(2.8 * dt, want - c.v)); if (c.v < .02) c.v = 0; c.wait = c.v < .4 ? c.wait + dt : 0;
    if (who === p && c.wait > 2.2 && !c.hk) { c.hk = 1; traffic.honk?.(c); } if (c.v > 3) c.hk = 0;
    c.s += c.v * dt;
    if (c.s >= len) { if (!c.nx) { c.dead = true; continue; } const o = c.s - len; c.prev = [c.e, c.d, c.nx[2]]; c.e = c.nx[0]; c.d = c.nx[1]; c.s = o; c.nx = choose(c.e, c.d); }
    // front axle follows the lane, rounding corners; the rear trails behind
    const L2 = city.len[c.e], rr = Math.min(9, L2 * .45); let t = -1;
    if (c.nx && c.s > L2 - rr) { const r2 = Math.min(rr, city.len[c.nx[0]] * .45); pose(c.e, c.d, c.lane, L2 - rr, A); pose(c.nx[0], c.nx[1], c.lane, r2, B2); t = (c.s - L2 + rr) / (2 * rr); }
    else if (c.prev && c.s < rr) { const r0 = Math.min(9, city.len[c.prev[0]] * .45); const rq = Math.min(r0, rr); if (c.s < rq) { pose(c.prev[0], c.prev[1], c.lane, city.len[c.prev[0]] - rq, A); pose(c.e, c.d, c.lane, rq, B2); t = .5 + c.s / (2 * rq); } }
    if (t >= 0) { const dx = B2.x - A.x, dz = B2.z - A.z, dd = Math.hypot(dx, dz), cr = A.dx * B2.dz - A.dz * B2.dx; let mx = (A.x + B2.x) / 2, mz = (A.z + B2.z) / 2; if (Math.abs(cr) > .12) { const u = (dx * B2.dz - dz * B2.dx) / cr; if (u > 0 && u < dd * 1.5) { mx = A.x + A.dx * u; mz = A.z + A.dz * u; } } const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), q = t * t; C2.x = a * A.x + b * mx + q * B2.x; C2.z = a * A.z + b * mz + q * B2.z; C2.h = A.h + (B2.h - A.h) * t; } else pose(c.e, c.d, c.lane, c.s, C2);
    const wb = c.S.wb; let dx = C2.x - c.rx, dz = C2.z - c.rz, l = Math.hypot(dx, dz) || 1; if (l > wb * 3) { c.rx = C2.x - Math.sin(c.h) * wb; c.rz = C2.z - Math.cos(c.h) * wb; dx = C2.x - c.rx; dz = C2.z - c.rz; l = wb; } dx /= l; dz /= l; if (c.v > .05) { c.rx = C2.x - dx * wb; c.rz = C2.z - dz * wb; c.h = Math.atan2(dx, dz); }
    c.x = c.rx + dx * wb * .5; c.z = c.rz + dz * wb * .5; c.sl = -Math.atan2(C2.h - c.y, wb) * .0; const ny = C2.h; c.py = (c.py ?? 0) * .85 + (c.v > .3 ? (ny - c.y) / Math.max(.02, c.v * dt) : 0) * .15; c.y = ny;
    // knocked by the player
    if (c.bt > 0 || c.ox || c.oz) { c.ox += c.bx * dt; c.oz += c.bz * dt; c.oh += c.bh * dt; const f = Math.exp(-dt * 2.4); c.bx *= f; c.bz *= f; c.bh *= f; if (c.bt <= 0) { const m = Math.hypot(c.ox, c.oz), k = Math.max(0, 1 - 2.4 * dt / (m || 1)); c.ox *= k; c.oz *= k; c.oh *= k; if (m < .03) c.ox = c.oz = c.oh = 0; } }
    hitPlayer(c); for (const o of guests) shove(o, c);
  }
  for (const o of guests) if (o.solid) hitPlayer(o);
  draw(vis);
}
function free(c) { const H = holds.get(c.hold); if (H) { const i = H.indexOf(c); if (i >= 0) H.splice(i, 1); if (!H.length) holds.delete(c.hold); } c.hold = -1; }
function shove(o, c) { // a friend's car knocks traffic aside just as yours does
  const X = c.x + c.ox, Z = c.z + c.oz; if (Math.abs(o.x - X) > 8 || Math.abs(o.z - Z) > 8 || Math.abs(o.y - c.y) > 2 || Math.hypot(o.vx, o.vz) < 1) return; const L = o.S.L / 2 - .9, q = c.S.L / 2 - c.S.w, n = Math.max(1, Math.ceil(q / 1.4)), h = c.h + c.oh, heavy = c.t > 5 && c.t < 8 ? .3 : 1;
  for (const u of [L, 0, -L]) for (let i = -n; i <= n; i++) { let dx = X + Math.sin(h) * q * i / n - o.x - Math.sin(o.h) * u, dz = Z + Math.cos(h) * q * i / n - o.z - Math.cos(o.h) * u; const d = Math.hypot(dx, dz) || 1, m = .92 + c.S.w; if (d >= m) continue; dx /= d; dz /= d; c.ox += dx * (m - d); c.oz += dz * (m - d); const vn = (o.vx - Math.sin(c.h) * c.v - c.bx) * dx + (o.vz - Math.cos(c.h) * c.v - c.bz) * dz; if (vn > 0) { c.bx += dx * vn * .7 * heavy; c.bz += dz * vn * .7 * heavy; c.bt = Math.max(c.bt, 1.4); if (vn > 1.6) fx.sparks((o.x + X) / 2, o.y + .6, (o.z + Z) / 2, vn); } return; }
}
function hitPlayer(c) {
  const p = player; const X = c.x + c.ox, Z = c.z + c.oz; if (Math.abs(p.x - X) > 9 || Math.abs(p.z - Z) > 9 || Math.abs(p.y - c.y) > 2) return; const L = SHAPES[p.shape].L / 2 - .9, h = c.h + c.oh, r = c.S.w, q = c.S.L / 2 - r, n = Math.max(1, Math.ceil(q / 1.4)), cv = [Math.sin(c.h) * c.v + c.bx, Math.cos(c.h) * c.v + c.bz];
  for (const o of [L, 0, -L]) for (let i = -n; i <= n; i++) { const u = q * i / n, cx = p.x + Math.sin(p.h) * o, cz = p.z + Math.cos(p.h) * o, tx = X + Math.sin(h) * u, tz = Z + Math.cos(h) * u; let dx = cx - tx, dz = cz - tz; const d = Math.hypot(dx, dz) || 1, m = .92 + r; if (d >= m) continue; dx /= d; dz /= d; const heavy = c.t > 5 && c.t < 8 ? .2 : .5; p.x += dx * (m - d) * .7; p.z += dz * (m - d) * .7; const vn = (p.vx - cv[0]) * dx + (p.vz - cv[1]) * dz; if (vn < 0) { const j = -vn * 1.15; p.vx += dx * j * (1 - heavy); p.vz += dz * j * (1 - heavy); c.bx -= dx * j * heavy; c.bz -= dz * j * heavy; c.bh += Math.max(-1.6, Math.min(1.6, ((tz - Z) * dx - (tx - X) * dz) * j * -.12)); c.bt = Math.max(c.bt, 1.2 + Math.min(1.5, j * .2)); if (-vn > 1.6) { p.hit = Math.max(p.hit, -vn); if (c.guest) c.push?.(-dx * j * .6, -dz * j * .6); else traffic.bump?.(c, -vn); fx.sparks((cx + tx) / 2, p.y + .6, (cz + tz) / 2, -vn); } return; } }
}
const HEAD = new T.Color(.385, .37, .33), TAIL = new T.Color(.29, .018, .006); let pools = 0;
export function pool(x, y, z, h, w, l, c, t = 0, beam = 0) { if (pools >= POOLS) return; glow.geometry.attributes.iBeam.array[pools] = beam; _q.setFromEuler(_e.set(-Math.atan(t), h, 0)); glow.setMatrixAt(pools, _m.compose(_p.set(x, y, z), _q, _s.set(w, 1, l))); glow.setColorAt(pools++, c); } // light lying on the road, for this one picture
const _u = new T.Color(), _w = new T.Color(), under = (x, y, z, h, S, c) => { const m = Math.max(c.r, c.g, c.b, .02); _w.copy(c).multiplyScalar(3.4 / m); if (m < .06) _w.setRGB(.5, 1.6, 3.4); pool(x, y + .2, z, h, S.w * 2.1, S.L * .95, _w); }; // light under the car, in its own colour
function draw(vis) {
  const n = TM.map(() => 0), lit = world.night > .05; let dark = 0; const shade = (x, y, z, S) => { if (dark < BLOTS) blot.setMatrixAt(dark++, _m.compose(_p.set(x, y + .155, z), _q, _s.set(S.w / .95, 1, S.L / 4.6))); }; // _q still holds the way the car lies
  for (const Q of [guests, traffic.cars]) for (const c of Q) { const m = TM[c.t], i = n[c.t]; if (i >= MAXI) continue; n[c.t]++; const h = c.h + c.oh; _q.setFromEuler(_e.set(-Math.atan(Math.max(-.2, Math.min(.2, c.py || 0))), h, 0)); m.setMatrixAt(i, _m.compose(_p.set(c.x + c.ox, c.y + .06, c.z + c.oz), _q, _s.set(1, 1, 1))); shade(c.x + c.ox, c.y, c.z + c.oz, c.S); m.setColorAt(i, c.c); m.geometry.attributes.iB.array[i] = c.brk + .002; /* somebody drives */ if (lit) { const f = c.S.L / 2 + 5, b = c.S.L / 2 + 1.5, X = c.x + c.ox, Z = c.z + c.oz, sn = Math.sin(h), cs = Math.cos(h); const t = Math.max(-.2, Math.min(.2, c.py || 0)); pool(X + sn * f, c.y + .2 + t * f, Z + cs * f, h, 3, 7, HEAD, t, 1); pool(X - sn * b, c.y + .2 - t * b, Z - cs * b, h, 1.8, 2.4 + c.brk, TAIL, t, 2 + c.brk); if (c.extra & 2) under(X, c.y, Z, h, c.S, c.c); } if (c.extra & 1) flag({ x: c.x + c.ox, y: c.y, z: c.z + c.oz, h }, c.S, Math.abs(c.v)); }
  if (player.g.visible) { const p = player; _q.copy(p.g.quaternion); shade(p.x, p.y, p.z, SHAPES[p.shape]); }
  blot.count = dark; blot.visible = dark > 0; blot.instanceMatrix.needsUpdate = true;
  if (lit && player.g.visible) { const p = player, b = SHAPES[p.shape].L / 2 + 1.5; const t = Math.tan(-(p.tilt || 0)); const f = b + 4.2, sn = Math.sin(p.h), cs = Math.cos(p.h); pool(p.x + sn * f, p.y + .2 + t * f, p.z + cs * f, p.h, 3.22, 7.6, HEAD, t, 4); pool(p.x - sn * b, p.y + .2 - t * b, p.z - cs * b, p.h, 1.9, p.brake ? 3.6 : 2.4, TAIL, t, p.brake ? 3 : 2); if (p.extra & 2) under(p.x, p.y, p.z, p.h, SHAPES[p.shape], _u.set(p.paint)); }
  if (player.extra & 1 && player.g.visible) flag(player, SHAPES[player.shape], Math.abs(player.vf));
  TM.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.iB.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); 
  // signal posts near the car
  let k = 0; const me = traffic.at || player, wetL = lit && world.wet > .2, SC = [[1, .06, .04], [1, .62, .05], [.1, .95, .3]], col = new T.Color();
  for (const nd of city.signals) { const x = city.nx[nd], z = city.nz[nd]; if (Math.abs(x - me.x) > 350 || Math.abs(z - me.z) > 350) continue; for (let q = city.ns[nd]; q < city.ns[nd + 1] && k < 64; q++) { const e = city.ne[q]; if (!city.street[e] || city.cls[e] > 6) continue; const d = city.b[e] === nd ? 1 : -1; if (city.one[e] && d < 0) continue; at(e, d > 0 ? Math.max(0, city.len[e] - 8) : Math.min(8, city.len[e]), A); const hx = A.dx * d, hz = A.dz * d, w = city.w[e] + .7; _q.setFromEuler(_e.set(0, Math.atan2(hz, -hx), 0)); sigM.setMatrixAt(k, _m.compose(_p.set(A.x - hz * w, A.h, A.z + hx * w), _q, _s.set(1, 1, 1))); const s = SC[phase(hx, hz)]; sigM.setColorAt(k++, col.setRGB(s[0], s[1], s[2])); if (wetL) pool(A.x - hz * (w - 2.8), A.h + .2, A.z + hx * (w - 2.8), Math.atan2(hx, hz), 2.2, 5, col.multiplyScalar(.42)); } }
  glow.count = pools; glow.visible = pools > 0; if (pools) glow.geometry.attributes.iBeam.needsUpdate = glow.instanceMatrix.needsUpdate = glow.instanceColor.needsUpdate = true; pools = 0;
  sigM.count = k; sigM.instanceMatrix.needsUpdate = true; if (sigM.instanceColor) sigM.instanceColor.needsUpdate = true;
}
